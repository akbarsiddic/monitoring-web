package services

import (
	"context"

	"go.laravel.com/config"
	"go.laravel.com/httpclient"
)

type Poller struct {
	client *httpclient.Client
}

func NewPoller(env *config.Env) *Poller {
	port := env.String("POLLER_API_PORT", "8001")

	return &Poller{client: httpclient.BaseURL("http://127.0.0.1:" + port).EnsureSuccessful()}
}

func (p *Poller) TestRead(ctx context.Context, deviceKey string) (map[string]any, error) {
	return p.client.
		JSON(map[string]string{"device_key": deviceKey}).
		PostJSON[map[string]any](ctx, "/test-read")
}

func (p *Poller) Scan(ctx context.Context, port string, baud int) (map[string]any, error) {
	return p.client.
		JSON(map[string]any{"port": port, "baud": baud}).
		PostJSON[map[string]any](ctx, "/scan")
}

func (p *Poller) Behavior(ctx context.Context, deviceKey, behavior string) error {
	_, err := p.client.
		JSON(map[string]string{"device_key": deviceKey, "behavior": behavior}).
		Post(ctx, "/simulator/behavior")

	return err
}

func (p *Poller) Health(ctx context.Context) string {
	if _, err := p.client.Get(ctx, "/health"); err != nil {
		return "down"
	}

	return "ok"
}
