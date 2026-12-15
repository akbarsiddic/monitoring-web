package models

import (
	"context"

	"go.laravel.com/auth"
)

func hasRole(user *User, roles ...string) bool {
	if user == nil {
		return false
	}

	for _, role := range roles {
		if user.Role == role {
			return true
		}
	}

	return false
}

func ManageDevices() auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return auth.Allow(hasRole(user, "engineer", "admin"))
	}
}

func AcknowledgeAlarms() auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return auth.Allow(hasRole(user, "operator", "engineer", "admin"))
	}
}

func ManageUsers() auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return auth.Allow(hasRole(user, "admin"))
	}
}

func ManageSettings() auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return auth.Allow(hasRole(user, "admin"))
	}
}

func ViewAuditLogs() auth.Ability[User] {
	return func(_ context.Context, user *User) error {
		return auth.Allow(hasRole(user, "admin"))
	}
}
