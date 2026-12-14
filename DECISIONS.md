# Decisions

Append-only. One line per entry, newest at the bottom. Never edit or delete an existing line.

- 2026-12-14 — Stack for v1: Laravel Go (control plane + data plane + Inertia/React UI) + a Python pymodbus poller + simulator, Postgres 16 + Redis 7 (Docker). This collapses the PRD's Laravel+Go+Python 3-way split into Go+Python: the user explicitly requested laravel-go (laravel.com/go), and one Go process serves the UI, series API, live API and alarm engine while the poller stays Python because pymodbus is the only mature Modbus stack.
- 2026-12-14 — Docker on macOS cannot pass through USB serial (/dev/tty.usbserial-*), so the poller and simulator run on the HOST (venv), never in a container. Postgres and Redis run in Docker (no USB needed).
- 2026-12-14 — Postgres plain tables + server-side date_trunc aggregation instead of Timescale continuous aggregates for v1; Timescale is a drop-in later. One less moving part for the hardware test.
- 2026-12-14 — Live updates use 1s polling of /api/live (reads Redis last-values) as the reliable baseline; Reverb/Echo WebSocket push is a documented enhancement, not a v1 dependency, so the demo works with just app+poller+postgres+redis.
- 2026-12-14 — Single source of truth for device config is the Postgres `devices`/`tags` tables; YAML files under config/devices are the SEED format (imported by the poller's seed command). The poller reads device/tag config from Postgres, so UI CRUD and the poller never diverge.
- 2026-12-14 — Scaling expressions are evaluated per-sample with `{tag_key}` substitution into other tags' RAW values (e.g. 10^({dpt}-4)); a scaling register whose read fails uses its `fallback` value, never 0.
- 2026-12-14 — Humidity/temp sensors report no-data as raw 0xFFFF or 0x8000 (not a real reading); the poller must treat these as missing (BAD/UNCERTAIN with reason), never 6553.5. min/max is the backstop; `test-read` is how an unknown unit's off-by-one register offset gets surfaced.
