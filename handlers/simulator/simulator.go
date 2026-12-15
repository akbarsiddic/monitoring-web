package simulator

import (
	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
)

type simDevice struct {
	ID        int64  `json:"id"`
	Key       string `json:"key"`
	Name      string `json:"name"`
	Transport string `json:"transport"`
}

type BehaviorForm struct {
	DeviceKey string `json:"device_key"`
	Behavior  string `json:"behavior"`
}

func Index(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	devices, err := model.Query[models.Device]().
		WhereEq("transport", "sim").
		OrderBy("key").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	options := make([]simDevice, 0, len(devices))
	for _, device := range devices {
		options = append(options, simDevice{
			ID:        device.ID,
			Key:       device.Key,
			Name:      device.Name,
			Transport: device.Transport,
		})
	}

	return inertia.Render("Simulator/Index", inertia.Props{
		"devices":   options,
		"behaviors": []string{"normal", "load_steps", "fault_stuck", "fault_silent", "fault_garbage", "fault_scaling"},
	})
}

func Behavior(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[BehaviorForm]()
	if err != nil {
		return web.Fail(err)
	}

	if err := services.From(r).Poller.Behavior(r, form.DeviceKey, form.Behavior); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "Simulator behavior updated.")

	return web.RedirectRoute("simulator.index")
}
