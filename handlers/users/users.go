package users

import (
	"cmp"

	"go.laravel.com/auth"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type userView struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Role  string `json:"role"`
}

var roles = []string{"viewer", "operator", "engineer", "admin"}

type StoreUser struct {
	Name     string `json:"name"`
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
	Role     string `json:"role"`
}

func (f *StoreUser) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required),
		rule.Field(&f.Email, rule.Required, rule.Email, model.Unique[models.User]()),
		rule.Field(&f.Password, rule.Required, rule.Min(8), hash.Password),
		rule.Field(&f.Role, rule.Required, rule.In(roles...)),
	)
}

type UpdateUser struct {
	Name     *string `json:"name"`
	Email    *string `json:"email" transform:"lowercase"`
	Role     *string `json:"role"`
	Password *string `json:"password"`
}

func Index(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageUsers()); err != nil {
		return web.Fail(err)
	}

	users, err := model.Query[models.User]().OrderBy("name").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	views := make([]userView, 0, len(users))
	for _, user := range users {
		views = append(views, userView{ID: user.ID, Name: user.Name, Email: user.Email, Role: user.Role})
	}

	return inertia.Render("Users/Index", inertia.Props{"users": views})
}

func Store(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageUsers()); err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[StoreUser]()
	if err != nil {
		return web.Fail(err)
	}

	password, err := hash.Make(r, form.Password)
	if err != nil {
		return web.Fail(err)
	}

	user := models.User{
		Name:     form.Name,
		Email:    form.Email,
		Password: password,
		Role:     cmp.Or(form.Role, "viewer"),
	}
	if err := model.Create(r, &user); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("users.index")
}

func Update(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageUsers()); err != nil {
		return web.Fail(err)
	}

	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Bind[UpdateUser]()
	if err != nil {
		return web.Fail(err)
	}

	values := map[string]any{}
	if form.Name != nil {
		values["name"] = *form.Name
	}
	if form.Email != nil {
		values["email"] = *form.Email
	}
	if form.Role != nil {
		values["role"] = *form.Role
	}
	if form.Password != nil && *form.Password != "" {
		password, err := hash.Make(r, *form.Password)
		if err != nil {
			return web.Fail(err)
		}
		values["password"] = password
	}

	if len(values) > 0 {
		if err := model.Update(r, &user, values); err != nil {
			return web.Fail(err)
		}
	}

	return web.RedirectRoute("users.index")
}

func Destroy(r *web.Request) *web.Response {
	if err := auth.Authorize(r, models.ManageUsers()); err != nil {
		return web.Fail(err)
	}

	user, err := model.FromRoute[models.User](r, "user")
	if err != nil {
		return web.Fail(err)
	}

	current := models.CurrentUser(r)
	if current != nil && current.ID == user.ID {
		return web.Abort(400)
	}

	if err := model.Delete(r, &user); err != nil {
		return web.Fail(err)
	}

	return web.RedirectRoute("users.index")
}
