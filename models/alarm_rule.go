package models

import "time"

type AlarmRule struct {
	ID         int64     `json:"id"`
	TagID      int64     `json:"tag_id"`
	Name       string    `json:"name"`
	High       *float64  `json:"high"`
	Low        *float64  `json:"low"`
	Hysteresis float64   `json:"hysteresis" db:",default"`
	OnDelayS   int       `json:"on_delay_s" db:",default"`
	OffDelayS  int       `json:"off_delay_s" db:",default"`
	Severity   string    `json:"severity" db:",default"`
	CooldownS  int       `json:"cooldown_s" db:",default"`
	Enabled    bool      `json:"enabled" db:",default"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`

	Tag *Tag `json:"tag,omitzero" model:"belongs_to"`
}
