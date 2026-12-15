package devices

import (
	"cmp"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
	"app/services"
)

type StoreDevice struct {
	Key            string                   `json:"key"`
	Name           string                   `json:"name"`
	Driver         string                   `json:"driver"`
	Transport      string                   `json:"transport"`
	Connection     *models.DeviceConnection `json:"connection"`
	PollIntervalMs *int                     `json:"poll_interval_ms"`
	Enabled        *bool                    `json:"enabled"`
}

func (f *StoreDevice) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Key, rule.Required),
		rule.Field(&f.Name, rule.Required),
		rule.Field(&f.Driver, rule.Required),
	)
}

type UpdateDevice struct {
	Key            *string                  `json:"key"`
	Name           *string                  `json:"name"`
	Driver         *string                  `json:"driver"`
	Transport      *string                  `json:"transport"`
	Connection     *models.DeviceConnection `json:"connection"`
	PollIntervalMs *int                     `json:"poll_interval_ms"`
	Enabled        *bool                    `json:"enabled"`
}

func Index(r *web.Request) *web.Response {
	devices, err := actions.DeviceSummaries(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Devices/Index", inertia.Props{"devices": devices})
}

func Show(r *web.Request) *web.Response {
	device, err := model.FromRoute[models.Device](r, "device")
	if err != nil {
		return web.Fail(err)
	}

	tags, err := actions.DeviceTags(r, device.ID)
	if err != nil {
		return web.Fail(err)
	}

	summary := device.Summary(tags)

	snapshot, err := services.LiveSnapshot(r, []models.Device{device})
	if err != nil {
		return web.Fail(err)
	}

	sparkline, err := actions.Sparkline(r, device.ID, tags)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Devices/Show", inertia.Props{
		"device":    summary,
		"tags":      tags,
		"live":      map[string]any{"devices": snapshot},
		"sparkline": sparkline,
	})
}

func Create(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Devices/Edit", inertia.Props{
		"device": nil,
		"tags":   []models.Tag{},
	})
}

func Edit(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	device, err := model.FromRoute[models.Device](r, "device")
	if err != nil {
		return web.Fail(err)
	}

	tags, err := actions.DeviceTags(r, device.ID)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Devices/Edit", inertia.Props{
		"device": device,
		"tags":   tags,
	})
}

func Store(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreDevice]()
	if err != nil {
		return web.Fail(err)
	}

	device := models.Device{
		Key:            form.Key,
		Name:           form.Name,
		Driver:         form.Driver,
		Transport:      cmp.Or(form.Transport, "rtu"),
		PollIntervalMs: 2000,
		Enabled:        true,
	}
	if form.Connection != nil {
		device.Connection = db.NewJSON(*form.Connection)
	}
	if form.PollIntervalMs != nil {
		device.PollIntervalMs = *form.PollIntervalMs
	}
	if form.Enabled != nil {
		device.Enabled = *form.Enabled
	}

	if err := model.Create(r, &device); err != nil {
		return web.Fail(err)
	}

	if err := actions.RecordAudit(r, models.CurrentUser(r), r.IP(), "create", "device", &device.ID, nil, deviceAudit(device)); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "Device created.")

	return web.RedirectRoute("devices.show", "device", device.ID)
}

func Update(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	device, err := model.FromRoute[models.Device](r, "device")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[UpdateDevice]()
	if err != nil {
		return web.Fail(err)
	}

	values := db.Values{}
	if form.Key != nil {
		values["key"] = *form.Key
	}
	if form.Name != nil {
		values["name"] = *form.Name
	}
	if form.Driver != nil {
		values["driver"] = *form.Driver
	}
	if form.Transport != nil {
		values["transport"] = *form.Transport
	}
	if form.Connection != nil {
		values["connection"] = db.NewJSON(*form.Connection)
	}
	if form.PollIntervalMs != nil {
		values["poll_interval_ms"] = *form.PollIntervalMs
	}
	if form.Enabled != nil {
		values["enabled"] = *form.Enabled
	}

	if len(values) > 0 {
		if err := model.Update(r, &device, values); err != nil {
			return web.Fail(err)
		}
	}

	if err := actions.RecordAudit(r, models.CurrentUser(r), r.IP(), "update", "device", &device.ID, nil, deviceAudit(device)); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", "Device updated.")

	return web.RedirectRoute("devices.edit", "device", device.ID)
}

func Destroy(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	device, err := model.FromRoute[models.Device](r, "device")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &device); err != nil {
		return web.Fail(err)
	}

	if err := actions.RecordAudit(r, models.CurrentUser(r), r.IP(), "delete", "device", &device.ID, deviceAudit(device), nil); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("devices.index")
}

func TestRead(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	device, err := model.FromRoute[models.Device](r, "device")
	if err != nil {
		return web.Fail(err)
	}

	result, err := services.From(r).Poller.TestRead(r, device.Key)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(result)
}

func Scan(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageDevices()); err != nil {
		return web.Fail(err)
	}

	device, err := model.FromRoute[models.Device](r, "device")
	if err != nil {
		return web.Fail(err)
	}

	connection := device.Connection.V
	result, err := services.From(r).Poller.Scan(r, connection.Port, connection.Baud)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(result)
}

func deviceAudit(device models.Device) map[string]any {
	return map[string]any{
		"id":               device.ID,
		"key":              device.Key,
		"name":             device.Name,
		"driver":           device.Driver,
		"transport":        device.Transport,
		"poll_interval_ms": device.PollIntervalMs,
		"enabled":          device.Enabled,
	}
}
