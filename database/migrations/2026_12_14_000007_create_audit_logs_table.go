package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAuditLogsTable(ctx context.Context) error {
	return schema.Create(ctx, "audit_logs", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").Nullable().Constrained().NullOnDelete()
		table.String("action")
		table.String("subject_type")
		table.BigInteger("subject_id").Nullable()
		table.JSONB("before").Nullable()
		table.JSONB("after").Nullable()
		table.String("ip").Nullable()
		table.Timestamp("created_at")

		table.Index("created_at")
	})
}
