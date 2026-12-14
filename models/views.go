package models

import "time"

type TagSummary struct {
	ID           int64  `json:"id"`
	Key          string `json:"key"`
	Name         string `json:"name"`
	Unit         string `json:"unit"`
	Decimals     int    `json:"decimals"`
	DisplayGroup string `json:"display_group"`
	Sort         int    `json:"sort"`
	Hidden       bool   `json:"hidden"`
}

type DeviceSummary struct {
	ID             int64        `json:"id"`
	Key            string       `json:"key"`
	Name           string       `json:"name"`
	Driver         string       `json:"driver"`
	Transport      string       `json:"transport"`
	Status         string       `json:"status"`
	Enabled        bool         `json:"enabled"`
	LastSeenAt     *time.Time   `json:"last_seen_at"`
	PollIntervalMs int          `json:"poll_interval_ms"`
	Tags           []TagSummary `json:"tags"`
}

type AlarmView struct {
	ID           int64      `json:"id"`
	DeviceID     int64      `json:"device_id"`
	TagID        *int64     `json:"tag_id"`
	State        string     `json:"state"`
	Severity     string     `json:"severity"`
	RaisedAt     time.Time  `json:"raised_at"`
	AckedAt      *time.Time `json:"acked_at"`
	ClearedAt    *time.Time `json:"cleared_at"`
	ValueAtRaise *float64   `json:"value_at_raise"`
	Message      string     `json:"message"`
	DeviceKey    string     `json:"device_key"`
	TagKey       string     `json:"tag_key"`
	TagName      string     `json:"tag_name"`
}

func TagSummaries(tags []Tag) []TagSummary {
	out := make([]TagSummary, 0, len(tags))
	for _, tag := range tags {
		out = append(out, TagSummary{
			ID:           tag.ID,
			Key:          tag.Key,
			Name:         tag.Name,
			Unit:         tag.Unit,
			Decimals:     tag.Decimals,
			DisplayGroup: tag.DisplayGroup,
			Sort:         tag.Sort,
			Hidden:       tag.Hidden,
		})
	}

	return out
}

func (d Device) Summary(tags []Tag) DeviceSummary {
	return DeviceSummary{
		ID:             d.ID,
		Key:            d.Key,
		Name:           d.Name,
		Driver:         d.Driver,
		Transport:      d.Transport,
		Status:         d.Status,
		Enabled:        d.Enabled,
		LastSeenAt:     d.LastSeenAt,
		PollIntervalMs: d.PollIntervalMs,
		Tags:           TagSummaries(tags),
	}
}

func (a Alarm) View() AlarmView {
	view := AlarmView{
		ID:           a.ID,
		DeviceID:     a.DeviceID,
		TagID:        a.TagID,
		State:        a.State,
		Severity:     a.Severity,
		RaisedAt:     a.RaisedAt,
		AckedAt:      a.AckedAt,
		ClearedAt:    a.ClearedAt,
		ValueAtRaise: a.ValueAtRaise,
		Message:      a.Message,
	}
	if a.Device != nil {
		view.DeviceKey = a.Device.Key
	}
	if a.Tag != nil {
		view.TagKey = a.Tag.Key
		view.TagName = a.Tag.Name
	}

	return view
}
