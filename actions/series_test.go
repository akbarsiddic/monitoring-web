package actions

import (
	"testing"
	"time"
)

func TestResolveAggAuto(t *testing.T) {
	from := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)

	cases := []struct {
		span time.Duration
		want string
	}{
		{90 * time.Minute, "raw"},
		{5 * time.Hour, "1m"},
		{23 * time.Hour, "1m"},
		{48 * time.Hour, "1h"},
	}

	for _, tc := range cases {
		if got := ResolveAgg("auto", from, from.Add(tc.span)); got != tc.want {
			t.Errorf("ResolveAgg(auto, span=%s) = %q, want %q", tc.span, got, tc.want)
		}
	}
}

func TestResolveAggExplicit(t *testing.T) {
	from := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	to := from.Add(24 * time.Hour)

	for _, agg := range []string{"raw", "1m", "1h"} {
		if got := ResolveAgg(agg, from, to); got != agg {
			t.Errorf("ResolveAgg(%q) = %q, want %q", agg, got, agg)
		}
	}
}
