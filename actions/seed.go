package actions

import (
	"context"
	"os"
	"path/filepath"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.yaml.in/yaml/v3"

	"app/models"
)

type deviceFile struct {
	Key            string                  `yaml:"key"`
	Name           string                  `yaml:"name"`
	Driver         string                  `yaml:"driver"`
	Transport      string                  `yaml:"transport"`
	Connection     models.DeviceConnection `yaml:"connection"`
	PollIntervalMs int                     `yaml:"poll_interval_ms"`
	Tags           []tagFile               `yaml:"tags"`
}

type tagFile struct {
	Key        string   `yaml:"key"`
	Name       string   `yaml:"name"`
	Register   int      `yaml:"register"`
	RegType    string   `yaml:"reg_type"`
	Part       string   `yaml:"part"`
	WordOrder  string   `yaml:"word_order"`
	Scale      string   `yaml:"scale"`
	Unit       string   `yaml:"unit"`
	Decimals   int      `yaml:"decimals"`
	Hidden     bool     `yaml:"hidden"`
	Min        *float64 `yaml:"min"`
	Max        *float64 `yaml:"max"`
	Fallback   *float64 `yaml:"fallback"`
	Group      string   `yaml:"group"`
	Sort       int      `yaml:"sort"`
	IntervalMs int      `yaml:"interval_ms"`
}

func SeedDevices(ctx context.Context) error {
	files, err := filepath.Glob(filepath.Join("config", "devices", "*.yaml"))
	if err != nil {
		return err
	}

	for _, path := range files {
		if err := seedDeviceFile(ctx, path); err != nil {
			return err
		}
	}

	return nil
}

func seedDeviceFile(ctx context.Context, path string) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}

	var file deviceFile
	if err := yaml.Unmarshal(data, &file); err != nil {
		return err
	}
	if file.Key == "" {
		return nil
	}

	device, err := upsertDevice(ctx, file)
	if err != nil {
		return err
	}

	for _, tag := range file.Tags {
		if err := upsertTag(ctx, device.ID, tag); err != nil {
			return err
		}
	}

	return nil
}

func upsertDevice(ctx context.Context, file deviceFile) (models.Device, error) {
	existing, err := model.Query[models.Device]().WhereEq("key", file.Key).First(ctx)

	transport := nonZero(file.Transport, "rtu")
	pollInterval := file.PollIntervalMs
	if pollInterval == 0 {
		pollInterval = 2000
	}

	if db.IsNotFound(err) {
		device := models.Device{
			Key:            file.Key,
			Name:           file.Name,
			Driver:         file.Driver,
			Transport:      transport,
			Connection:     db.NewJSON(file.Connection),
			PollIntervalMs: pollInterval,
		}
		if err := model.Create(ctx, &device); err != nil {
			return models.Device{}, err
		}

		return device, nil
	}
	if err != nil {
		return models.Device{}, err
	}

	if err := model.Update(ctx, &existing, db.Values{
		"name":             file.Name,
		"driver":           file.Driver,
		"transport":        transport,
		"connection":       db.NewJSON(file.Connection),
		"poll_interval_ms": pollInterval,
	}); err != nil {
		return models.Device{}, err
	}

	return existing, nil
}

func upsertTag(ctx context.Context, deviceID int64, file tagFile) error {
	existing, err := model.Query[models.Tag]().
		WhereEq("device_id", deviceID).
		WhereEq("key", file.Key).
		First(ctx)

	values := db.Values{
		"name":          file.Name,
		"unit":          file.Unit,
		"decimals":      file.Decimals,
		"min":           file.Min,
		"max":           file.Max,
		"register":      file.Register,
		"reg_type":      nonZero(file.RegType, "uint16"),
		"word_order":    nonZero(file.WordOrder, "high_first"),
		"part":          nullableString(file.Part),
		"scale":         nonZero(file.Scale, "1"),
		"interval_ms":   file.IntervalMs,
		"display_group": nonZero(file.Group, "default"),
		"sort":          file.Sort,
		"hidden":        file.Hidden,
	}

	if db.IsNotFound(err) {
		tag := models.Tag{
			DeviceID:     deviceID,
			Key:          file.Key,
			Name:         file.Name,
			Unit:         file.Unit,
			Decimals:     file.Decimals,
			Min:          file.Min,
			Max:          file.Max,
			Fallback:     file.Fallback,
			Register:     file.Register,
			RegType:      nonZero(file.RegType, "uint16"),
			WordOrder:    nonZero(file.WordOrder, "high_first"),
			Part:         nullableString(file.Part),
			Scale:        nonZero(file.Scale, "1"),
			IntervalMs:   file.IntervalMs,
			DisplayGroup: nonZero(file.Group, "default"),
			Sort:         file.Sort,
			Hidden:       file.Hidden,
		}
		return model.Create(ctx, &tag)
	}
	if err != nil {
		return err
	}

	return model.Update(ctx, &existing, values)
}

func nullableString(s string) *string {
	if s == "" {
		return nil
	}

	return &s
}

func nonZero(value, fallback string) string {
	if value == "" {
		return fallback
	}

	return value
}
