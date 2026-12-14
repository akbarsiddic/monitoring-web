package models

import "time"

type Alarm struct {
	ID           int64      `json:"id"`
	RuleID       *int64     `json:"rule_id"`
	DeviceID     int64      `json:"device_id"`
	TagID        *int64     `json:"tag_id"`
	State        string     `json:"state" db:",default"`
	Severity     string     `json:"severity" db:",default"`
	RaisedAt     time.Time  `json:"raised_at"`
	AckedBy      *int64     `json:"acked_by"`
	AckedAt      *time.Time `json:"acked_at"`
	ClearedAt    *time.Time `json:"cleared_at"`
	ValueAtRaise *float64   `json:"value_at_raise"`
	Message      string     `json:"message"`
	DedupeKey    string     `json:"dedupe_key"`
	CreatedAt    time.Time  `json:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at"`

	Device *Device `json:"device,omitzero" model:"belongs_to"`
	Tag    *Tag    `json:"tag,omitzero" model:"belongs_to"`
}
