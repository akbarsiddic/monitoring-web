package models

import (
	"time"

	"go.laravel.com/db"
)

type DeviceConnection struct {
	Port      string  `json:"port,omitempty" yaml:"port,omitempty"`
	Baud      int     `json:"baud,omitempty" yaml:"baud,omitempty"`
	ByteSize  int     `json:"bytesize,omitempty" yaml:"bytesize,omitempty"`
	Parity    string  `json:"parity,omitempty" yaml:"parity,omitempty"`
	StopBits  int     `json:"stopbits,omitempty" yaml:"stopbits,omitempty"`
	UnitID    int     `json:"unit_id,omitempty" yaml:"unit_id,omitempty"`
	TimeoutMs int     `json:"timeout_ms,omitempty" yaml:"timeout_ms,omitempty"`
	Retries   int     `json:"retries,omitempty" yaml:"retries,omitempty"`
	Host      string  `json:"host,omitempty" yaml:"host,omitempty"`
	FC        int     `json:"fc,omitempty" yaml:"fc,omitempty"`
	Pty       *string `json:"pty,omitempty" yaml:"pty,omitempty"`
}

type Device struct {
	ID             int64                     `json:"id"`
	Key            string                    `json:"key"`
	Name           string                    `json:"name"`
	Driver         string                    `json:"driver"`
	Transport      string                    `json:"transport" db:",default"`
	Connection     db.JSON[DeviceConnection] `json:"connection"`
	PollIntervalMs int                       `json:"poll_interval_ms" db:",default"`
	Enabled        bool                      `json:"enabled" db:",default"`
	LastSeenAt     *time.Time                `json:"last_seen_at"`
	Status         string                    `json:"status" db:",default"`
	CreatedAt      time.Time                 `json:"created_at"`
	UpdatedAt      time.Time                 `json:"updated_at"`

	Tags []Tag `json:"tags,omitzero" model:"has_many"`
}
