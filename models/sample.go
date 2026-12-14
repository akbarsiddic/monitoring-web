package models

import "time"

type Sample struct {
	Ts     time.Time `json:"ts"`
	TagID  int64     `json:"tag_id"`
	Value  float64   `json:"value"`
	Status int16     `json:"status" db:",default"`
}
