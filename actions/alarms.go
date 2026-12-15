package actions

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/redis"

	"app/models"
	"app/services"
)

const (
	AlarmStateRaised  = "raised"
	AlarmStateAcked   = "acked"
	AlarmStateCleared = "cleared"
)

type EvalState struct {
	Breaching bool      `json:"breaching"`
	Since     time.Time `json:"since"`
}

type RuleEval struct {
	Value       *float64
	Breaching   bool
	BreachSince time.Time
	Active      bool
	LastCleared time.Time
	Now         time.Time
}

type RuleAction struct {
	Breaching   bool
	BreachSince time.Time
	Raise       bool
	Clear       bool
}

func Breaches(value float64, rule models.AlarmRule, previously bool) bool {
	breached := false
	if rule.High != nil && value > *rule.High {
		breached = true
	}
	if rule.Low != nil && value < *rule.Low {
		breached = true
	}

	if !breached && previously {
		if rule.High != nil && value > *rule.High-rule.Hysteresis {
			breached = true
		}
		if rule.Low != nil && value < *rule.Low+rule.Hysteresis {
			breached = true
		}
	}

	return breached
}

func EvaluateRule(rule models.AlarmRule, in RuleEval) RuleAction {
	breaching := in.Value != nil && Breaches(*in.Value, rule, in.Breaching)

	action := RuleAction{Breaching: breaching, BreachSince: in.BreachSince}
	if in.BreachSince.IsZero() || breaching != in.Breaching {
		action.BreachSince = in.Now
	}

	if breaching && !in.Active {
		onDelay := time.Duration(rule.OnDelayS) * time.Second
		if in.Now.Sub(action.BreachSince) >= onDelay {
			if rule.CooldownS == 0 || in.LastCleared.IsZero() || in.Now.Sub(in.LastCleared) >= time.Duration(rule.CooldownS)*time.Second {
				action.Raise = true
			}
		}
	}

	if !breaching && in.Active {
		offDelay := time.Duration(rule.OffDelayS) * time.Second
		if in.Now.Sub(action.BreachSince) >= offDelay {
			action.Clear = true
		}
	}

	return action
}

func RunAlarmEngine(ctx context.Context) error {
	rules, err := model.Query[models.AlarmRule]().
		WhereEq("enabled", true).
		With("tag").
		Get(ctx)
	if err != nil {
		return err
	}

	for _, rule := range rules {
		if err := evaluateRule(ctx, rule); err != nil {
			return err
		}
	}

	return evaluateDeviceStatuses(ctx)
}

func ruleDedupe(ruleID int64) string     { return fmt.Sprintf("rule:%d", ruleID) }
func statusDedupe(deviceID int64) string { return fmt.Sprintf("device:%d:status", deviceID) }

func evaluateRule(ctx context.Context, rule models.AlarmRule) error {
	if rule.Tag == nil {
		return nil
	}

	live, err := services.LastValue(ctx, rule.Tag.DeviceID, rule.Tag.Key)
	if err != nil {
		return nil
	}

	now := date.Now(ctx)
	dedupe := ruleDedupe(rule.ID)

	active, err := activeAlarm(ctx, dedupe)
	if err != nil {
		return err
	}

	lastCleared, err := lastClearedAt(ctx, dedupe)
	if err != nil {
		return err
	}

	state := loadEvalState(ctx, dedupe)

	action := EvaluateRule(rule, RuleEval{
		Value:       &live.V,
		Breaching:   state.Breaching,
		BreachSince: state.Since,
		Active:      active != nil,
		LastCleared: lastCleared,
		Now:         now,
	})

	saveEvalState(ctx, dedupe, EvalState{Breaching: action.Breaching, Since: action.BreachSince})

	switch {
	case action.Raise:
		return raiseRuleAlarm(ctx, rule, live.V, now, dedupe)
	case action.Clear && active != nil:
		return model.Update(ctx, active, db.Values{"state": AlarmStateCleared, "cleared_at": now})
	}

	return nil
}

func raiseRuleAlarm(ctx context.Context, rule models.AlarmRule, value float64, now time.Time, dedupe string) error {
	message := rule.Name
	if rule.Tag != nil && rule.Tag.Name != "" {
		message = fmt.Sprintf("%s %s", rule.Tag.Name, rule.Name)
	}

	alarm := models.Alarm{
		RuleID:       &rule.ID,
		DeviceID:     rule.Tag.DeviceID,
		TagID:        &rule.TagID,
		State:        AlarmStateRaised,
		Severity:     rule.Severity,
		RaisedAt:     now,
		ValueAtRaise: &value,
		Message:      message,
		DedupeKey:    dedupe,
	}

	return model.Create(ctx, &alarm)
}

func evaluateDeviceStatuses(ctx context.Context) error {
	devices, err := model.Query[models.Device]().Get(ctx)
	if err != nil {
		return err
	}

	for _, device := range devices {
		if err := evaluateDeviceStatus(ctx, device); err != nil {
			return err
		}
	}

	return nil
}

func evaluateDeviceStatus(ctx context.Context, device models.Device) error {
	status, err := services.DeviceStatus(ctx, device.ID)
	if err != nil {
		return nil
	}

	current := status["status"]
	if current == "" {
		current = "offline"
	}

	now := date.Now(ctx)
	from := device.Status

	updates := db.Values{}
	if seen := status["last_seen"]; seen != "" {
		if parsed, err := time.Parse(time.RFC3339, seen); err == nil {
			updates["last_seen_at"] = parsed
		}
	}

	statusChanged := from != current
	if statusChanged {
		updates["status"] = current
	}

	if len(updates) > 0 {
		if err := model.Update(ctx, &device, updates); err != nil {
			return err
		}
	}

	if statusChanged {
		event := models.DeviceStatusEvent{
			DeviceID: device.ID,
			From:     from,
			To:       current,
			Reason:   status["reason"],
			At:       now,
		}
		if err := model.Create(ctx, &event); err != nil {
			return err
		}
	}

	dedupe := statusDedupe(device.ID)
	active, err := activeAlarm(ctx, dedupe)
	if err != nil {
		return err
	}

	switch current {
	case "offline", "stale":
		severity := "warning"
		if current == "offline" {
			severity = "critical"
		}
		if active == nil {
			alarm := models.Alarm{
				DeviceID:  device.ID,
				State:     AlarmStateRaised,
				Severity:  severity,
				RaisedAt:  now,
				Message:   statusMessage(current, status["reason"]),
				DedupeKey: dedupe,
			}
			return model.Create(ctx, &alarm)
		}
		if active.Severity != severity {
			return model.Update(ctx, active, db.Values{
				"severity": severity,
				"message":  statusMessage(current, status["reason"]),
			})
		}
	case "online":
		if active != nil {
			return model.Update(ctx, active, db.Values{"state": AlarmStateCleared, "cleared_at": now})
		}
	}

	return nil
}

func statusMessage(status, reason string) string {
	label := "Device stale"
	if status == "offline" {
		label = "Device offline"
	}
	if reason == "" {
		return label
	}
	if len(reason) > 160 {
		reason = reason[:157] + "..."
	}

	return label + " — " + reason
}

func activeAlarm(ctx context.Context, dedupe string) (*models.Alarm, error) {
	alarm, err := model.Query[models.Alarm]().
		WhereEq("dedupe_key", dedupe).
		WhereIn("state", []string{AlarmStateRaised, AlarmStateAcked}).
		First(ctx)
	if db.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}

	return &alarm, nil
}

func lastClearedAt(ctx context.Context, dedupe string) (time.Time, error) {
	alarm, err := model.Query[models.Alarm]().
		WhereEq("dedupe_key", dedupe).
		WhereEq("state", AlarmStateCleared).
		Latest("cleared_at").
		First(ctx)
	if db.IsNotFound(err) {
		return time.Time{}, nil
	}
	if err != nil {
		return time.Time{}, err
	}
	if alarm.ClearedAt == nil {
		return time.Time{}, nil
	}

	return *alarm.ClearedAt, nil
}

func evalStateKey(dedupe string) string { return "dev:alarm:state:" + dedupe }

func loadEvalState(ctx context.Context, dedupe string) EvalState {
	raw, err := redis.From(ctx).Get(ctx, evalStateKey(dedupe)).Result()
	if err != nil {
		return EvalState{}
	}

	var state EvalState
	if json.Unmarshal([]byte(raw), &state) != nil {
		return EvalState{}
	}

	return state
}

func saveEvalState(ctx context.Context, dedupe string, state EvalState) {
	raw, err := json.Marshal(state)
	if err != nil {
		return
	}

	_ = redis.From(ctx).Set(ctx, evalStateKey(dedupe), raw, 0).Err()
}
