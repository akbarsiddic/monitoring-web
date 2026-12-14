package history

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type deviceOption struct {
	ID   int64  `json:"id"`
	Key  string `json:"key"`
	Name string `json:"name"`
}

type tagOption struct {
	ID       int64  `json:"id"`
	DeviceID int64  `json:"device_id"`
	Key      string `json:"key"`
	Name     string `json:"name"`
	Unit     string `json:"unit"`
	Decimals int    `json:"decimals"`
}

func Index(r *web.Request) *web.Response {
	devices, err := model.Query[models.Device]().OrderBy("key").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	tags, err := model.Query[models.Tag]().OrderBy("device_id").OrderBy("sort").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	deviceOptions := make([]deviceOption, 0, len(devices))
	for _, device := range devices {
		deviceOptions = append(deviceOptions, deviceOption{ID: device.ID, Key: device.Key, Name: device.Name})
	}

	tagOptions := make([]tagOption, 0, len(tags))
	for _, tag := range tags {
		tagOptions = append(tagOptions, tagOption{
			ID:       tag.ID,
			DeviceID: tag.DeviceID,
			Key:      tag.Key,
			Name:     tag.Name,
			Unit:     tag.Unit,
			Decimals: tag.Decimals,
		})
	}

	return inertia.Render("History/Index", inertia.Props{
		"devices": deviceOptions,
		"tags":    tagOptions,
	})
}
