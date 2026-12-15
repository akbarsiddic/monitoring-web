package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	apihandlers "app/handlers/api"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/live", apihandlers.Live)
	route.Get("/series", apihandlers.Series)
	route.Get("/health", apihandlers.Health)
}
