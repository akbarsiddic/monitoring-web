package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createTariffsTable(ctx context.Context) error {
	return schema.Create(ctx, "tariffs", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.Double("price_per_kwh")
		table.String("currency").Default("IDR")
		table.Timestamp("active_from").Nullable()
		table.Timestamps()
	})
}
