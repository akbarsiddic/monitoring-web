package commands

import (
	"context"

	"go.laravel.com/console"

	"app/actions"
)

type SeedDevices struct{}

func (*SeedDevices) Name() string        { return "devices:seed" }
func (*SeedDevices) Description() string { return "Import devices and tags from config/devices" }

func (*SeedDevices) Run(ctx context.Context, c *console.Console) error {
	if err := actions.SeedDevices(ctx); err != nil {
		return err
	}

	c.Success("Devices seeded.")

	return nil
}
