package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	Poller *Poller

	SampleRetentionDays int
}

func New(env *config.Env, app *laravel.App) Services {
	retention := env.Int("SAMPLE_RETENTION_DAYS", 7)
	if retention < 1 {
		retention = 7
	}

	return Services{
		Poller:              NewPoller(env),
		SampleRetentionDays: retention,
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
