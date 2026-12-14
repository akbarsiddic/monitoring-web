package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAlarmsTable(ctx context.Context) error {
	return schema.Create(ctx, "alarms", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("rule_id").Nullable().References("alarm_rules").NullOnDelete()
		table.ForeignID("device_id").Constrained().CascadeOnDelete()
		table.ForeignID("tag_id").Nullable().Constrained().NullOnDelete()
		table.String("state").Default("raised")
		table.String("severity").Default("warning")
		table.Timestamp("raised_at")
		table.ForeignID("acked_by").Nullable().References("users").NullOnDelete()
		table.Timestamp("acked_at").Nullable()
		table.Timestamp("cleared_at").Nullable()
		table.Double("value_at_raise").Nullable()
		table.Text("message")
		table.String("dedupe_key")
		table.Timestamps()

		table.Index("dedupe_key")
		table.Index("state")
		table.Index("device_id", "raised_at")
	})
}
