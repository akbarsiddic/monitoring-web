package models

import "time"

type Tariff struct {
	ID          int64      `json:"id"`
	Name        string     `json:"name"`
	PricePerKwh float64    `json:"price_per_kwh"`
	Currency    string     `json:"currency" db:",default"`
	ActiveFrom  *time.Time `json:"active_from"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}
