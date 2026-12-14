package services

import (
	"context"
	"encoding/json"
	"fmt"

	"go.laravel.com/redis"

	"app/models"
)

type LiveValue struct {
	V  float64 `json:"v"`
	S  string  `json:"s"`
	Ts string  `json:"ts"`
}

func LiveValueKey(deviceID int64) string { return fmt.Sprintf("dev:live:%d", deviceID) }
func StatusKey(deviceID int64) string    { return fmt.Sprintf("dev:status:%d", deviceID) }

func DeviceLive(ctx context.Context, device models.Device) (map[string]any, error) {
	status, err := redis.From(ctx).HGetAll(ctx, StatusKey(device.ID)).Result()
	if err != nil {
		return nil, err
	}

	fields, err := redis.From(ctx).HGetAll(ctx, LiveValueKey(device.ID)).Result()
	if err != nil {
		return nil, err
	}

	tags := map[string]any{}
	for key, raw := range fields {
		var value LiveValue
		if json.Unmarshal([]byte(raw), &value) != nil {
			continue
		}
		tags[key] = value
	}

	current := status["status"]
	if current == "" {
		current = "offline"
	}

	return map[string]any{
		"status":    current,
		"last_seen": status["last_seen"],
		"tags":      tags,
	}, nil
}

func LiveSnapshot(ctx context.Context, devices []models.Device) (map[string]any, error) {
	out := map[string]any{}
	for _, device := range devices {
		live, err := DeviceLive(ctx, device)
		if err != nil {
			return nil, err
		}
		out[device.Key] = live
	}

	return out, nil
}

func LastValue(ctx context.Context, deviceID int64, tagKey string) (*LiveValue, error) {
	raw, err := redis.From(ctx).HGet(ctx, LiveValueKey(deviceID), tagKey).Result()
	if err != nil {
		return nil, err
	}

	var value LiveValue
	if err := json.Unmarshal([]byte(raw), &value); err != nil {
		return nil, err
	}

	return &value, nil
}

func DeviceStatus(ctx context.Context, deviceID int64) (map[string]string, error) {
	return redis.From(ctx).HGetAll(ctx, StatusKey(deviceID)).Result()
}
