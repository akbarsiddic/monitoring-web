package routes

import (
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/alarms"
	"app/handlers/auditlogs"
	"app/handlers/dashboard"
	"app/handlers/devices"
	"app/handlers/history"
	"app/handlers/sessions"
	"app/handlers/settings"
	"app/handlers/simulator"
	"app/handlers/users"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/login", sessions.Create).Name("login").Middleware(auth.RedirectIfAuthenticated{})
	route.Post("/login", sessions.Store)
	route.Post("/logout", sessions.Destroy)

	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Get("/", dashboard.Show).Name("dashboard")

		route.Get("/devices", devices.Index).Name("devices.index")
		route.Get("/devices/create", devices.Create).Name("devices.create")
		route.Get("/devices/{device}", devices.Show).Name("devices.show")
		route.Get("/devices/{device}/edit", devices.Edit).Name("devices.edit")
		route.Post("/devices", devices.Store)
		route.Patch("/devices/{device}", devices.Update)
		route.Delete("/devices/{device}", devices.Destroy)
		route.Post("/devices/{device}/test-read", devices.TestRead)
		route.Post("/devices/{device}/scan", devices.Scan)

		route.Get("/history", history.Index).Name("history.index")

		route.Get("/alarms", alarms.Index).Name("alarms.index")
		route.Post("/alarms/{alarm}/ack", alarms.Ack)
		route.Post("/alarms/{alarm}/silence", alarms.Silence)

		route.Get("/simulator", simulator.Index).Name("simulator.index")
		route.Post("/simulator/behavior", simulator.Behavior)

		route.Get("/settings", settings.Index).Name("settings.index")
		route.Post("/settings/tariff", settings.UpdateTariff)

		route.Get("/users", users.Index).Name("users.index")
		route.Post("/users", users.Store)
		route.Patch("/users/{user}", users.Update)
		route.Delete("/users/{user}", users.Destroy)

		route.Get("/audit-logs", auditlogs.Index).Name("auditlogs.index")
	})
}
