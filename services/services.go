package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	Poller *Poller
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Poller: NewPoller(env),
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
