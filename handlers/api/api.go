package api

import (
	"cmp"
	"encoding/csv"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/redis"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
)

type SeriesQuery struct {
	Tags   string `json:"tags"`
	From   string `json:"from"`
	To     string `json:"to"`
	Agg    string `json:"agg"`
	Format string `json:"format"`
}

func Live(r *web.Request) *web.Response {
	devices, err := model.Query[models.Device]().OrderBy("key").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	snapshot, err := services.LiveSnapshot(r, devices)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"devices": snapshot})
}

func Series(r *web.Request) *web.Response {
	var query SeriesQuery
	if err := r.QueryInto(&query); err != nil {
		return web.Fail(err)
	}

	tagIDs := parseTagIDs(query.Tags)
	from, to := parseRange(r, query.From, query.To)
	agg := cmp.Or(query.Agg, "auto")

	series, err := actions.FetchSeries(r, tagIDs, from, to, agg)
	if err != nil {
		return web.Fail(err)
	}

	if query.Format == "csv" {
		return web.Attachment("series.csv", strings.NewReader(seriesCSV(series)))
	}

	return web.JSON(map[string]any{"series": series})
}

func Health(r *web.Request) *web.Response {
	dbOK := true
	if _, err := db.SelectOne[int](r, "select 1"); err != nil {
		dbOK = false
	}

	redisOK := true
	if err := redis.From(r).Ping(r).Err(); err != nil {
		redisOK = false
	}

	return web.JSON(map[string]any{
		"ok":     dbOK && redisOK,
		"db":     dbOK,
		"redis":  redisOK,
		"poller": services.From(r).Poller.Health(r),
	})
}

func parseTagIDs(raw string) []int64 {
	if raw == "" {
		return nil
	}

	var ids []int64
	for _, part := range strings.Split(raw, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		id, err := strconv.ParseInt(part, 10, 64)
		if err != nil {
			continue
		}
		ids = append(ids, id)
	}

	return ids
}

func parseRange(r *web.Request, from, to string) (time.Time, time.Time) {
	now := date.Now(r)

	var start, end time.Time
	if parsed, err := time.Parse(time.RFC3339, from); err == nil {
		start = parsed
	} else {
		start = now.Add(-2 * time.Hour)
	}

	if parsed, err := time.Parse(time.RFC3339, to); err == nil {
		end = parsed
	} else {
		end = now
	}

	return start, end
}

func seriesCSV(series []actions.SeriesTag) string {
	var builder strings.Builder
	writer := csv.NewWriter(&builder)

	_ = writer.Write([]string{"tag_id", "ts", "value"})
	for _, tag := range series {
		for _, point := range tag.Points {
			row := []string{
				strconv.FormatInt(tag.TagID, 10),
				strconv.FormatInt(point[0].(int64), 10),
				formatValue(point[1]),
			}
			_ = writer.Write(row)
		}
	}
	writer.Flush()

	return builder.String()
}

func formatValue(value any) string {
	if value == nil {
		return ""
	}
	if number, ok := value.(float64); ok {
		return strconv.FormatFloat(number, 'f', -1, 64)
	}

	return ""
}
