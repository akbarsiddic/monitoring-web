package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createDevicesTable(ctx context.Context) error {
	return schema.Create(ctx, "devices", func(table *schema.Blueprint) {
		table.ID()
		table.String("key").Unique()
		table.String("name")
		table.String("driver")
		table.String("transport").Default("rtu")
		table.JSONB("connection").Default("{}")
		table.Integer("poll_interval_ms").Default(2000)
		table.Boolean("enabled").Default(true)
		table.Timestamp("last_seen_at").Nullable()
		table.String("status").Default("offline")
		table.Timestamps()
	})
}
