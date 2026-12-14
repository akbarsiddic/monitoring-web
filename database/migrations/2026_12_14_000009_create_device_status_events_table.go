package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createDeviceStatusEventsTable(ctx context.Context) error {
	return schema.Create(ctx, "device_status_events", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("device_id").Constrained().CascadeOnDelete()
		table.String("from")
		table.String("to")
		table.Text("reason")
		table.Timestamp("at")

		table.Index("device_id", "at")
	})
}
