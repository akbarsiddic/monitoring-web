package actions

import (
	"testing"
	"time"

	"app/models"
)

func fptr(v float64) *float64 { return &v }

func TestBreachesHighWithHysteresis(t *testing.T) {
	rule := models.AlarmRule{High: fptr(100), Hysteresis: 5}

	if !Breaches(101, rule, false) {
		t.Fatal("expected a breach above the high threshold")
	}
	if Breaches(99, rule, false) {
		t.Fatal("expected no breach below the high threshold on first crossing")
	}
	if !Breaches(99, rule, true) {
		t.Fatal("expected the deadband to keep the breach state")
	}
	if Breaches(94, rule, true) {
		t.Fatal("expected the breach to clear below high minus hysteresis")
	}
}

func TestBreachesLowWithHysteresis(t *testing.T) {
	rule := models.AlarmRule{Low: fptr(10), Hysteresis: 2}

	if !Breaches(9, rule, false) {
		t.Fatal("expected a breach below the low threshold")
	}
	if !Breaches(11, rule, true) {
		t.Fatal("expected the deadband to keep the breach state")
	}
	if Breaches(13, rule, true) {
		t.Fatal("expected the breach to clear above low plus hysteresis")
	}
}

func TestEvaluateRuleOnDelay(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	rule := models.AlarmRule{High: fptr(100), OnDelayS: 10}
	value := 101.0

	early := EvaluateRule(rule, RuleEval{
		Value: &value, Breaching: true, BreachSince: now.Add(-9 * time.Second), Now: now,
	})
	if early.Raise {
		t.Fatal("expected no raise before the on delay elapses")
	}

	late := EvaluateRule(rule, RuleEval{
		Value: &value, Breaching: true, BreachSince: now.Add(-11 * time.Second), Now: now,
	})
	if !late.Raise {
		t.Fatal("expected a raise once the on delay elapses")
	}
}

func TestEvaluateRuleResetsBreachSinceOnFlip(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	rule := models.AlarmRule{High: fptr(100), OnDelayS: 10}
	value := 101.0

	action := EvaluateRule(rule, RuleEval{
		Value: &value, Breaching: false, BreachSince: time.Time{}, Now: now,
	})
	if action.Raise {
		t.Fatal("expected no raise on the first breach with a positive on delay")
	}
	if !action.BreachSince.Equal(now) {
		t.Fatal("expected the breach timer to start at the flip")
	}
}

func TestEvaluateRuleOffDelay(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	rule := models.AlarmRule{High: fptr(100), OffDelayS: 5}

	early := EvaluateRule(rule, RuleEval{
		Value: nil, Breaching: false, BreachSince: now.Add(-3 * time.Second), Active: true, Now: now,
	})
	if early.Clear {
		t.Fatal("expected no clear before the off delay elapses")
	}

	late := EvaluateRule(rule, RuleEval{
		Value: nil, Breaching: false, BreachSince: now.Add(-6 * time.Second), Active: true, Now: now,
	})
	if !late.Clear {
		t.Fatal("expected a clear once the off delay elapses")
	}
}

func TestEvaluateRuleCooldown(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	rule := models.AlarmRule{High: fptr(100), CooldownS: 30}
	value := 101.0

	tooSoon := EvaluateRule(rule, RuleEval{
		Value: &value, Breaching: true, BreachSince: now, LastCleared: now.Add(-10 * time.Second), Now: now,
	})
	if tooSoon.Raise {
		t.Fatal("expected no raise inside the cooldown window")
	}

	after := EvaluateRule(rule, RuleEval{
		Value: &value, Breaching: true, BreachSince: now, LastCleared: now.Add(-40 * time.Second), Now: now,
	})
	if !after.Raise {
		t.Fatal("expected a raise after the cooldown window")
	}
}

func TestEvaluateRuleNoRepeatWhileActive(t *testing.T) {
	now := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	rule := models.AlarmRule{High: fptr(100)}
	value := 101.0

	action := EvaluateRule(rule, RuleEval{
		Value: &value, Breaching: true, BreachSince: now, Active: true, Now: now,
	})
	if action.Raise {
		t.Fatal("expected no duplicate raise while an alarm is already active")
	}
}

func TestRuleDedupeKeys(t *testing.T) {
	if ruleDedupe(7) != "rule:7" {
		t.Fatal("unexpected rule dedupe key")
	}
	if statusDedupe(3) != "device:3:status" {
		t.Fatal("unexpected status dedupe key")
	}
}
