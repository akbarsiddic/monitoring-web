package models

import "time"

type Tag struct {
	ID           int64     `json:"id"`
	DeviceID     int64     `json:"device_id"`
	Key          string    `json:"key"`
	Name         string    `json:"name"`
	Unit         string    `json:"unit" db:",default"`
	Decimals     int       `json:"decimals" db:",default"`
	Min          *float64  `json:"min"`
	Max          *float64  `json:"max"`
	Fallback     *float64  `json:"fallback"`
	Register     int       `json:"register"`
	RegType      string    `json:"reg_type" db:",default"`
	WordOrder    string    `json:"word_order" db:",default"`
	Part         *string   `json:"part"`
	Scale        string    `json:"scale" db:",default"`
	IntervalMs   int       `json:"interval_ms" db:",default"`
	DisplayGroup string    `json:"display_group" db:",default"`
	Sort         int       `json:"sort" db:",default"`
	Hidden       bool      `json:"hidden" db:",default"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}
