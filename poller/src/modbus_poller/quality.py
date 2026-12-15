"""Sample status codes and the per-device health state machine."""

import time

GOOD = 0
STALE = 1
OFFLINE = 2
BAD = 3
UNCERTAIN = 4

STATUS_NAMES = {
    GOOD: "GOOD",
    STALE: "STALE",
    OFFLINE: "OFFLINE",
    BAD: "BAD",
    UNCERTAIN: "UNCERTAIN",
}

_BACKOFF_CAP_S = 60.0


def status_name(code):
    return STATUS_NAMES.get(code, "UNCERTAIN")


class DeviceState:
    """Tracks one device's health and retry backoff.

    * 2 missed poll intervals -> ``stale``
    * 3 consecutive timeouts -> ``offline``
    * exponential backoff (2x per failure, capped at 60s) before retrying.
    """

    def __init__(self, poll_interval_ms):
        self.poll_interval_s = max(poll_interval_ms, 50) / 1000.0
        self.consecutive_failures = 0
        self.consecutive_timeouts = 0
        self.backoff_s = self.poll_interval_s
        self.next_attempt = 0.0
        self.last_success = None
        self.status = "offline"
        self._last_published = None

    def due(self, now=None):
        now = time.monotonic() if now is None else now
        return now >= self.next_attempt

    def on_success(self, now=None):
        now = time.monotonic() if now is None else now
        self.consecutive_failures = 0
        self.consecutive_timeouts = 0
        self.backoff_s = self.poll_interval_s
        self.next_attempt = now + self.poll_interval_s
        self.last_success = now
        self.status = "online"

    def on_failure(self, timeout, now=None):
        """Record a failed poll. ``timeout`` is True for a no-reply/timeout."""
        now = time.monotonic() if now is None else now
        self.consecutive_failures += 1
        if timeout:
            self.consecutive_timeouts += 1
        else:
            self.consecutive_timeouts = 0
        self.backoff_s = min(self.backoff_s * 2.0, _BACKOFF_CAP_S)
        self.next_attempt = now + self.backoff_s
        if self.consecutive_timeouts >= 3:
            self.status = "offline"
        elif self.consecutive_failures >= 2:
            self.status = "stale"
        else:
            self.status = "online"

    def failure_reason(self):
        if self.consecutive_timeouts >= 3:
            return f"{self.consecutive_timeouts} timeouts"
        return f"{self.consecutive_failures} failures"
