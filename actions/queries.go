package actions

import (
	"context"
	"slices"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/services"
)

func DeviceSummaries(ctx context.Context) ([]models.DeviceSummary, error) {
	devices, err := model.Query[models.Device]().OrderBy("key").With("tags").Get(ctx)
	if err != nil {
		return nil, err
	}

	out := make([]models.DeviceSummary, 0, len(devices))
	for _, device := range devices {
		out = append(out, device.Summary(sortedTags(device.Tags)))
	}

	return out, nil
}

func DeviceTags(ctx context.Context, deviceID int64) ([]models.Tag, error) {
	return model.Query[models.Tag]().
		WhereEq("device_id", deviceID).
		OrderBy("sort").
		OrderBy("key").
		Get(ctx)
}

func OpenAlarms(ctx context.Context) ([]models.AlarmView, error) {
	alarms, err := model.Query[models.Alarm]().
		WhereIn("state", []string{AlarmStateRaised, AlarmStateAcked}).
		With("device", "tag").
		Latest("raised_at").
		Get(ctx)
	if err != nil {
		return nil, err
	}

	out := make([]models.AlarmView, 0, len(alarms))
	for _, alarm := range alarms {
		out = append(out, alarm.View())
	}

	return out, nil
}

func Sparkline(ctx context.Context, deviceID int64, tags []models.Tag) (map[string][][2]any, error) {
	if len(tags) == 0 {
		return map[string][][2]any{}, nil
	}

	ids := make([]int64, len(tags))
	keyByID := make(map[int64]string, len(tags))
	for i, tag := range tags {
		ids[i] = tag.ID
		keyByID[tag.ID] = tag.Key
	}

	from := date.Now(ctx).Add(-5 * time.Minute)
	rows, err := db.Select[rawSample](ctx,
		"select tag_id, ts, value, status from samples where tag_id in (?) and ts >= ? order by tag_id, ts",
		db.In(ids), from)
	if err != nil {
		return nil, err
	}

	out := map[string][][2]any{}
	for _, tag := range tags {
		out[tag.Key] = [][2]any{}
	}
	for _, row := range rows {
		key := keyByID[row.TagID]
		var value any
		if row.Status == 0 {
			value = row.Value
		}
		out[key] = append(out[key], [2]any{row.Ts.UnixMilli(), value})
	}

	return out, nil
}

func sortedTags(tags []models.Tag) []models.Tag {
	slices.SortFunc(tags, func(a, b models.Tag) int {
		if a.Sort != b.Sort {
			return a.Sort - b.Sort
		}

		return strings.Compare(a.Key, b.Key)
	})

	return tags
}

func SampleRetentionDays(ctx context.Context) int {
	return services.From(ctx).SampleRetentionDays
}
