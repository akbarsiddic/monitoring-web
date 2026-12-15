package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheLoginPageRenders(t *testing.T) {
	client := tests.New(t)

	client.Get("/login").AssertOK()
}
