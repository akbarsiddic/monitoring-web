package actions

import (
	"context"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

func RecordAudit(ctx context.Context, user *models.User, ip, action, subjectType string, subjectID *int64, before, after map[string]any) error {
	var beforeJSON, afterJSON *db.JSON[map[string]any]
	if before != nil {
		value := db.NewJSON(before)
		beforeJSON = &value
	}
	if after != nil {
		value := db.NewJSON(after)
		afterJSON = &value
	}

	var userID *int64
	if user != nil {
		userID = &user.ID
	}

	var ipPtr *string
	if ip != "" {
		ipPtr = &ip
	}

	log := models.AuditLog{
		UserID:      userID,
		Action:      action,
		SubjectType: subjectType,
		SubjectID:   subjectID,
		Before:      beforeJSON,
		After:       afterJSON,
		IP:          ipPtr,
		CreatedAt:   date.Now(ctx),
	}

	return model.Create(ctx, &log)
}
