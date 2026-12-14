package seeders

import (
	"context"

	"go.laravel.com/hash"
	"go.laravel.com/model"

	laravel "go.laravel.com"

	"app/models"
)

var All = []laravel.Seeder{
	{Name: "database", Run: database, WithoutEvents: true},
}

func database(ctx context.Context) error {
	return seedUsers(ctx)
}

func seedUsers(ctx context.Context) error {
	seed := []struct {
		Name     string
		Email    string
		Password string
		Role     string
	}{
		{"Admin", "admin@example.com", "password", "admin"},
		{"Engineer", "engineer@example.com", "password", "engineer"},
		{"Operator", "operator@example.com", "password", "operator"},
		{"Viewer", "viewer@example.com", "password", "viewer"},
	}

	for _, account := range seed {
		exists, err := model.Query[models.User]().WhereEq("email", account.Email).Exists(ctx)
		if err != nil {
			return err
		}
		if exists {
			continue
		}

		password, err := hash.Make(ctx, account.Password)
		if err != nil {
			return err
		}

		user := models.User{
			Name:     account.Name,
			Email:    account.Email,
			Password: password,
			Role:     account.Role,
		}
		if err := model.Create(ctx, &user); err != nil {
			return err
		}
	}

	return nil
}
