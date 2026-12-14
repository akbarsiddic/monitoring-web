package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheHealthEndpointResponds(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/health").AssertOK()
}
