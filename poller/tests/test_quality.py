from modbus_poller.quality import (
    BAD,
    GOOD,
    OFFLINE,
    STALE,
    UNCERTAIN,
    DeviceState,
    status_name,
)


def test_status_codes():
    assert (GOOD, STALE, OFFLINE, BAD, UNCERTAIN) == (0, 1, 2, 3, 4)
    assert status_name(GOOD) == "GOOD"
    assert status_name(STALE) == "STALE"
    assert status_name(OFFLINE) == "OFFLINE"
    assert status_name(BAD) == "BAD"
    assert status_name(UNCERTAIN) == "UNCERTAIN"


def test_initial_due_and_success():
    state = DeviceState(2000)
    assert state.due(0.0) is True
    state.on_success(10.0)
    assert state.status == "online"
    assert state.consecutive_failures == 0
    assert state.next_attempt == 10.0 + 2.0


def test_stale_after_two_failures():
    state = DeviceState(2000)
    state.on_failure(timeout=False, now=0.0)
    assert state.status == "online"
    state.on_failure(timeout=False, now=1.0)
    assert state.status == "stale"


def test_offline_after_three_timeouts():
    state = DeviceState(2000)
    for i in range(3):
        state.on_failure(timeout=True, now=float(i))
    assert state.status == "offline"
    assert "3 timeouts" in state.failure_reason()


def test_non_timeout_does_not_count_toward_offline():
    state = DeviceState(2000)
    state.on_failure(timeout=False, now=0.0)
    state.on_failure(timeout=False, now=1.0)
    state.on_failure(timeout=False, now=2.0)
    state.on_failure(timeout=False, now=3.0)
    assert state.status == "stale"
    assert state.consecutive_timeouts == 0


def test_backoff_doubles_and_caps():
    state = DeviceState(2000)
    assert state.backoff_s == 2.0
    for expected in (4.0, 8.0, 16.0, 32.0, 60.0, 60.0):
        state.on_failure(timeout=True, now=0.0)
        assert state.backoff_s == expected


def test_success_resets_backoff():
    state = DeviceState(2000)
    for _ in range(3):
        state.on_failure(timeout=True, now=0.0)
    state.on_success(5.0)
    assert state.backoff_s == 2.0
    assert state.consecutive_failures == 0
    assert state.status == "online"
