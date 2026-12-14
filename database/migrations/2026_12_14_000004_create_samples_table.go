package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createSamplesTable(ctx context.Context) error {
	return schema.Create(ctx, "samples", func(table *schema.Blueprint) {
		table.Timestamp("ts")
		table.ForeignID("tag_id").Constrained().CascadeOnDelete()
		table.Double("value")
		table.SmallInteger("status").Default(0)

		table.Index("tag_id", "ts")
		table.Index("ts")
	})
}
