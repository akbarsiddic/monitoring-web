package settings

import (
	"cmp"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type tariffView struct {
	ID          int64   `json:"id"`
	Name        string  `json:"name"`
	PricePerKwh float64 `json:"price_per_kwh"`
	Currency    string  `json:"currency"`
}

type TariffForm struct {
	Name        string  `json:"name"`
	PricePerKwh float64 `json:"price_per_kwh"`
	Currency    string  `json:"currency"`
}

func (f *TariffForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required),
		rule.Field(&f.PricePerKwh, rule.Required, rule.Min(0)),
	)
}

func Index(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageSettings()); err != nil {
		return web.Fail(err)
	}

	tariff, err := model.Query[models.Tariff]().Latest("created_at").First(r)
	if db.IsNotFound(err) {
		return inertia.Render("Settings/Index", inertia.Props{"tariff": nil})
	}
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Settings/Index", inertia.Props{
		"tariff": tariffView{
			ID:          tariff.ID,
			Name:        tariff.Name,
			PricePerKwh: tariff.PricePerKwh,
			Currency:    tariff.Currency,
		},
	})
}

func UpdateTariff(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageSettings()); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[TariffForm]()
	if err != nil {
		return web.Fail(err)
	}

	currency := cmp.Or(form.Currency, "IDR")

	tariff, err := model.Query[models.Tariff]().Latest("created_at").First(r)
	if db.IsNotFound(err) {
		tariff = models.Tariff{
			Name:        form.Name,
			PricePerKwh: form.PricePerKwh,
			Currency:    currency,
		}
		if err := model.Create(r, &tariff); err != nil {
			return web.Fail(err)
		}
	} else if err != nil {
		return web.Fail(err)
	} else {
		if err := model.Update(r, &tariff, db.Values{
			"name":          form.Name,
			"price_per_kwh": form.PricePerKwh,
			"currency":      currency,
		}); err != nil {
			return web.Fail(err)
		}
	}

	inertia.Flash(r, "toast", "Tariff saved.")

	return web.RedirectRoute("settings.index")
}
