package actions

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/db"
)

type SeriesTag struct {
	TagID  int64    `json:"tag_id"`
	Points [][2]any `json:"points"`
}

type rawSample struct {
	TagID  int64     `json:"tag_id"`
	Ts     time.Time `json:"ts"`
	Value  float64   `json:"value"`
	Status int16     `json:"status"`
}

type aggSample struct {
	TagID     int64     `json:"tag_id"`
	Bucket    time.Time `json:"bucket"`
	Avg       *float64  `json:"avg"`
	GoodCount int64     `json:"good_count"`
}

func ResolveAgg(agg string, from, to time.Time) string {
	if agg != "auto" {
		return agg
	}

	span := to.Sub(from)
	switch {
	case span < 2*time.Hour:
		return "raw"
	case span < 24*time.Hour:
		return "1m"
	default:
		return "1h"
	}
}

func FetchSeries(ctx context.Context, tagIDs []int64, from, to time.Time, agg string) ([]SeriesTag, error) {
	if len(tagIDs) == 0 {
		return []SeriesTag{}, nil
	}

	switch ResolveAgg(agg, from, to) {
	case "raw":
		return fetchRawSeries(ctx, tagIDs, from, to)
	default:
		return fetchAggSeries(ctx, tagIDs, from, to, ResolveAgg(agg, from, to))
	}
}

func fetchRawSeries(ctx context.Context, tagIDs []int64, from, to time.Time) ([]SeriesTag, error) {
	rows, err := db.Select[rawSample](ctx,
		"select tag_id, ts, value, status from samples where tag_id in (?) and ts between ? and ? order by tag_id, ts",
		db.In(tagIDs), from, to)
	if err != nil {
		return nil, err
	}

	points := map[int64][][2]any{}
	order := []int64{}
	seen := map[int64]bool{}
	for _, row := range rows {
		var value any
		if row.Status == 0 {
			value = row.Value
		}
		if !seen[row.TagID] {
			seen[row.TagID] = true
			order = append(order, row.TagID)
		}
		points[row.TagID] = append(points[row.TagID], [2]any{row.Ts.UnixMilli(), value})
	}

	return seriesTags(order, points), nil
}

func fetchAggSeries(ctx context.Context, tagIDs []int64, from, to time.Time, agg string) ([]SeriesTag, error) {
	unit := "minute"
	if agg == "1h" {
		unit = "hour"
	}

	query := fmt.Sprintf(
		"select tag_id, date_trunc('%s', ts) as bucket, avg(value) as avg, count(*) filter (where status = 0) as good_count from samples where tag_id in (?) and ts between ? and ? group by tag_id, bucket order by tag_id, bucket",
		unit)

	rows, err := db.Select[aggSample](ctx, query, db.In(tagIDs), from, to)
	if err != nil {
		return nil, err
	}

	points := map[int64][][2]any{}
	order := []int64{}
	seen := map[int64]bool{}
	for _, row := range rows {
		var value any
		if row.GoodCount > 0 && row.Avg != nil {
			value = *row.Avg
		}
		if !seen[row.TagID] {
			seen[row.TagID] = true
			order = append(order, row.TagID)
		}
		points[row.TagID] = append(points[row.TagID], [2]any{row.Bucket.UnixMilli(), value})
	}

	return seriesTags(order, points), nil
}

func seriesTags(order []int64, points map[int64][][2]any) []SeriesTag {
	out := make([]SeriesTag, 0, len(order))
	for _, tagID := range order {
		tagPoints := points[tagID]
		if tagPoints == nil {
			tagPoints = [][2]any{}
		}
		out = append(out, SeriesTag{TagID: tagID, Points: tagPoints})
	}

	return out
}
