# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] — 2026-12-15

First working release. Verified against real hardware: ACREL AMC72L-E4/KC(II) power meter and an
XY-MD02 temperature/humidity sensor, on separate USB-RS485 adapters.

### Added

- Modbus RTU poller (Python, pymodbus): block reads, uint16/int16/uint32 decoding, word order and
  byte-part extraction, per-device function code (FC03/FC04), scale expressions with `{tag}`
  references, min/max validation, `GOOD`/`STALE`/`OFFLINE`/`BAD`/`UNCERTAIN` quality, exponential
  backoff, and last-value/status publishing to Redis.
- Simulator: a real Modbus RTU slave over a PTY with `normal`, `load_steps`, `fault_stuck`,
  `fault_silent`, `fault_garbage` and `fault_scaling` behaviours.
- Laravel Go application: session auth with four roles, device and tag CRUD, `test read`, bus scan,
  series API with `auto`/`raw`/`1m`/`1h` aggregation and CSV export, alarm engine (thresholds,
  hysteresis, on/off delay, cooldown, dedupe, severity escalation), audit log, sample retention.
- Per-device insight: a derived verdict (`Energised, idle`, `Running normally`,
  `Abnormal supply`, `Offline`) with supply, phase balance, load, power factor, frequency,
  energy and data-quality facts.
- Inertia + React UI on shadcn/ui conventions: light theme, OKLCH tokens, Radix primitives.
- Deployment: multi-stage Dockerfile, `docker-compose.prod.yml`, healthchecks, CI for Go,
  frontend and poller.

### Security

- Login rate limiting (5 attempts/minute per email + IP).
- Read-only poller — no FC05/06/15/16 code path exists.
- Trusted-host enforcement in production; USB port auto-detection only accepts known adapters.
