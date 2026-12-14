package alarms

import (
	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
)

func Index(r *web.Request) *web.Response {
	alarms, err := actions.OpenAlarms(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Alarms/Index", inertia.Props{"alarms": alarms})
}

func Ack(r *web.Request) *web.Response {
	return acknowledge(r)
}

func Silence(r *web.Request) *web.Response {
	return acknowledge(r)
}

func acknowledge(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.AcknowledgeAlarms()); err != nil {
		return web.Fail(err)
	}

	alarm, err := model.FromRoute[models.Alarm](r, "alarm")
	if err != nil {
		return web.Fail(err)
	}

	user := models.CurrentUser(r)
	now := date.Now(r)

	if err := model.Update(r, &alarm, db.Values{
		"state":    actions.AlarmStateAcked,
		"acked_by": user.ID,
		"acked_at": now,
	}); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("alarms.index")
}
