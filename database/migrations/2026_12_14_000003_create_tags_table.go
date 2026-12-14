package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createTagsTable(ctx context.Context) error {
	return schema.Create(ctx, "tags", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("device_id").Constrained().CascadeOnDelete()
		table.String("key")
		table.String("name")
		table.String("unit").Default("")
		table.Integer("decimals").Default(1)
		table.Double("min").Nullable()
		table.Double("max").Nullable()
		table.Integer("register")
		table.String("reg_type").Default("uint16")
		table.String("word_order").Default("high_first")
		table.String("part").Nullable()
		table.String("scale").Default("1")
		table.Integer("interval_ms").Default(0)
		table.String("display_group").Default("default")
		table.Integer("sort").Default(0)
		table.Boolean("hidden").Default(false)
		table.Timestamps()

		table.Unique("device_id", "key")
		table.Index("device_id")
	})
}
