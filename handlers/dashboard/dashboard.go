package dashboard

import (
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/actions"
)

func Show(r *web.Request) *web.Response {
	devices, err := actions.DeviceSummaries(r)
	if err != nil {
		return web.Fail(err)
	}

	alarms, err := actions.OpenAlarms(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Dashboard", inertia.Props{
		"devices": devices,
		"alarms":  alarms,
	})
}
