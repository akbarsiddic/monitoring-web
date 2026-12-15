package models

import (
	"time"

	"go.laravel.com/db"
)

type AuditLog struct {
	ID          int64                    `json:"id"`
	UserID      *int64                   `json:"user_id"`
	Action      string                   `json:"action"`
	SubjectType string                   `json:"subject_type"`
	SubjectID   *int64                   `json:"subject_id"`
	Before      *db.JSON[map[string]any] `json:"before"`
	After       *db.JSON[map[string]any] `json:"after"`
	IP          *string                  `json:"ip"`
	CreatedAt   time.Time                `json:"created_at"`
}
