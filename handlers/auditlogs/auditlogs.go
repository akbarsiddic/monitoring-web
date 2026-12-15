package auditlogs

import (
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type logView struct {
	ID          int64     `json:"id"`
	UserID      *int64    `json:"user_id"`
	Action      string    `json:"action"`
	SubjectType string    `json:"subject_type"`
	SubjectID   *int64    `json:"subject_id"`
	IP          *string   `json:"ip"`
	CreatedAt   time.Time `json:"created_at"`
}

func Index(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ViewAuditLogs()); err != nil {
		return web.Fail(err)
	}

	logs, err := model.Query[models.AuditLog]().Latest("created_at").Limit(200).Get(r)
	if err != nil {
		return web.Fail(err)
	}

	views := make([]logView, 0, len(logs))
	for _, log := range logs {
		views = append(views, logView{
			ID:          log.ID,
			UserID:      log.UserID,
			Action:      log.Action,
			SubjectType: log.SubjectType,
			SubjectID:   log.SubjectID,
			IP:          log.IP,
			CreatedAt:   log.CreatedAt,
		})
	}

	return inertia.Render("AuditLogs/Index", inertia.Props{"logs": views})
}
