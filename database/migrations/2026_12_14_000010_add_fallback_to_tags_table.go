package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addFallbackToTagsTable(ctx context.Context) error {
	return schema.Alter(ctx, "tags", func(table *schema.Blueprint) {
		table.Double("fallback").Nullable()
	})
}
