package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createAlarmRulesTable(ctx context.Context) error {
	return schema.Create(ctx, "alarm_rules", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("tag_id").Constrained().CascadeOnDelete()
		table.String("name")
		table.Double("high").Nullable()
		table.Double("low").Nullable()
		table.Double("hysteresis").Default(0)
		table.Integer("on_delay_s").Default(0)
		table.Integer("off_delay_s").Default(0)
		table.String("severity").Default("warning")
		table.Integer("cooldown_s").Default(0)
		table.Boolean("enabled").Default(true)
		table.Timestamps()

		table.Index("tag_id")
	})
}
