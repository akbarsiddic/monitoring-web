package models

import "time"

type DeviceStatusEvent struct {
	ID       int64     `json:"id"`
	DeviceID int64     `json:"device_id"`
	From     string    `json:"from"`
	To       string    `json:"to"`
	Reason   string    `json:"reason"`
	At       time.Time `json:"at"`
}
