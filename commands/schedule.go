package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/actions"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	s.Call("alarm-engine", actions.RunAlarmEngine).EveryFiveSeconds()
}
