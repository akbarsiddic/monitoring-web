package commands

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/console"
	"go.laravel.com/db"

	"app/actions"
)

type PruneSamples struct{}

func (*PruneSamples) Name() string { return "samples:prune" }
func (*PruneSamples) Description() string {
	return "Delete raw samples older than the retention window (SAMPLE_RETENTION_DAYS, default 7)"
}

func (*PruneSamples) Run(ctx context.Context, c *console.Console) error {
	days := actions.SampleRetentionDays(ctx)
	cutoff := time.Now().UTC().AddDate(0, 0, -days)

	result, err := db.Exec(ctx, "delete from samples where ts < ?", cutoff)
	if err != nil {
		return err
	}

	removed, err := result.RowsAffected()
	if err != nil {
		return err
	}

	c.Line(fmt.Sprintf("Pruned %d samples older than %d days (before %s).", removed, days, cutoff.Format(time.RFC3339)))

	return nil
}
