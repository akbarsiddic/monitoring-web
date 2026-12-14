# PRD — Web Monitoring (Industrial IoT)

| | |
| --- | --- |
| Status | Draft v1 — for owner review |
| Owner | akbarsiddic |
| Origin | Training project / portfolio piece; Industrial IoT & Automation (IDN) |
| Audience | The owner + one non-technical viewer; later: operators and a lecturer |
| Diagram source | "WEB MONITORING": Device —modbus→ pymodbus → DB → Go —api→ Web, with pymodbus → Redis/MQTT |
| Language | English UI, English docs |
| Deadline | None. Sequenced milestones instead of dates |

---

## 1. Summary

A read-only web application that polls industrial Modbus devices (starting with the ACREL
AMC72L-E4/KC(II) power meter on the bench), stores every reading with a quality flag, shows live
values in under a second, keeps one week of raw history with charts and exports, and raises
alarms with hysteresis and device-offline detection. Multiple devices across multiple RS485
buses, up to 10 concurrent users, everything in one `docker compose up`.

It is deliberately read-only: the training's rule is that Modbus is for monitoring and a PLC is
for control, and this product enforces that rule in code, not in documentation.

## 2. Problem and goals

**Problem.** A Modbus meter's value is only useful if someone can see it, trust it, and be told
when it is wrong. Today that means a laptop, Modbus Poll, and a spreadsheet — nothing survives a
reboot, nothing is trended, and a stale register is indistinguishable from a stable process.

**Goals**

1. See every tag of every device live, with units and correct scaling taken from the device
   profile — never hardcoded.
2. Never present a false value: when data is stale, the number is missing *and* marked, not zero.
3. One week of raw history, queryable by range, aggregatable, exportable.
4. Alarms that behave like plant alarms: threshold + hysteresis + delay + ack + offline detection.
5. A non-technical viewer can answer "is this panel healthy right now?" in under 10 seconds.
6. Runs with the real meter unplugged: a simulator that speaks real Modbus RTU frames.

**Non-goals**

- No writes to devices. No coils, no register writes, no relay commands, no meter reconfiguration.
- No mobile app (responsive web only). No multi-tenant/SaaS. No ML, no forecasting.
- No OPC UA, no DLT645, no PLC programming. No high availability or clustering.
- Not a SCADA replacement: no interlocks, no operator control, no safety function.

## 3. Users and roles

Ten accounts, four roles, real authentication (no shared password).

| Role | Can |
| --- | --- |
| **Viewer** | see dashboard, live values, history, alarms. Nothing else. |
| **Operator** | + acknowledge/silence alarms, export reports |
| **Engineer** | + create/edit devices, tags, alarm rules, scaling, poll settings |
| **Admin** | + users, roles, audit log, system settings |

Personas: **The owner** (engineer/admin, builds and demos), **the viewer** (non-technical, opens
it once a day, must not need training), **the operator** (acknowledges alarms during a shift).

## 4. Scope — v1 feature set

Everything here is in scope for v1; "as sophisticated as possible" with a working demo is the
acceptance bar, not a minimal toy.

### 4.1 Live monitoring
- Fleet overview: every device as a card with health (online / stale / offline), key tags, and a
  sparkline of the last 5 minutes.
- Device detail: all tags with unit, decimals, timestamp, quality badge; grouped by block.
- Single-line / panel diagram (SVG) with live values positioned on it — at least one template.
- Three-phase view for power meters: phasors, phase-to-neutral and line-to-line voltage,
  per-phase current, PF, frequency. Auto-detects 3P4W vs 3P3W from the profile.
- Live update ≤ 1 s end-to-end; visible "last updated" and a pause button.

### 4.2 History
- Range presets (15m, 1h, 6h, 24h, 7d) + custom; multi-tag overlay; zoom; server-side
  aggregation (raw, 1m, 1h) chosen automatically by range.
- CSV export of any view; PNG export of a chart.
- Energy views: kWh counter with daily totals and a cost estimate from a configurable tariff.

### 4.3 Alarms
- Rules per tag: high/low threshold, hysteresis (deadband), on-delay, off-delay, severity
  (info/warning/critical), cooldown, enabled flag.
- Data-quality alarms per device: stale, offline, scaling-invalid, out-of-range.
- Alarm lifecycle: raised → acknowledged (user + time) → cleared; full history retained.
- Silence for N minutes; dedupe key so one flapping tag is one alarm, not 500.
- Notification channels: in-app, email, Telegram, generic webhook. Per-rule channel choice,
  per-user subscription to device groups.

### 4.4 Devices and tags (control plane)
- Add/edit device: transport (RTU over USB or RTU-over-TCP), port, baud/parity/stop bits/unit id,
  timeout, retries, poll interval, enabled.
- **Device profile**: YAML register map + scaling, versioned in DB, validated on save, with a
  live "test read" that shows raw → scaled for every tag before saving.
- Bus management: assign devices to a bus, set per-bus poll budget, see measured cycle time.
- Slave scan: probe a bus for unit ids 1–247 and report which answer.
- Simulator devices can be added from the same screen ("add simulated device").

### 4.5 Data quality (a first-class feature, not a flag)
Every stored sample carries a status: `GOOD`, `STALE`, `OFFLINE`, `BAD`, `UNCERTAIN`.
Rules: `STALE` after 2 missed poll intervals; `OFFLINE` after 3 consecutive timeouts; `BAD` when a
value fails validation (range, scaling register unavailable, CRC/exception response); values are
never silently zero-filled. UI shows grey/amber/red and the reason text.

### 4.6 Users, audit, reports
- Users + roles, password reset, optional TOTP 2FA, session management.
- Audit log: who changed which device/tag/rule, with before/after JSON.
- Daily PDF/Excel report: energy totals, alarm summary, device availability %.

## 5. Architecture (the recommended design)

```
                        ┌──────────────────────────── docker compose ────────────────────────────┐
  ┌────────────┐  RS485  ┌──────────────┐      ┌──────────┐      ┌─────────────────────────┐
  │ AMC72L     │◄───────►│  poller      │─────►│PostgreSQL│◄─────│ Go data-plane           │
  │ (real or   │  USB    │  (Python,    │      │+Timescale│      │  /ws  live fan-out      │
  │  simulated)│         │  pymodbus)   │─────►│          │      │  /api/series            │
  └────────────┘         │  1 proc/bus  │      └──────────┘      └───────────▲─────────────┘
                         └──────┬───────┘                                 │ JWT
                                │ Redis: last value (hash) + pub/sub       │
                                │ MQTT: status + alarm events              │
                         ┌──────▼────────────────────────────────┐        │
                         │ Laravel: auth, RBAC, devices, tags,   │◄───────┘
                         │ rules, notifications, reports, audit  │
                         │ UI: Inertia + React (Vue optional)    │
                         └───────┬───────────────────────────────┘
                                 │ Caddy/Traefik: /  → Laravel,  /ws → Go,  /api/series → Go
                                 ▼
                              Browser (10 users)
```

### 5.1 Component responsibilities

| Component | Owns | Why it exists here |
| --- | --- | --- |
| **poller** (Python 3.12, pymodbus) | one process per serial port; round-robin over unit ids; block reads; scaling; writes samples + last values + events | pymodbus is the only mature Modbus stack; serial port is owned by exactly one process |
| **Go data-plane** | WebSocket hub, series queries + aggregation API, Redis pub/sub subscriber | the two latency/broadcast-sensitive paths; also the diagram's `Go` |
| **Laravel** | the product: auth, RBAC, device/tag/rule CRUD, notifications, reports, audit, UI | the control plane is CRUD + queues + mail — Laravel's strongest ground |
| **PostgreSQL 16 + TimescaleDB** | history (hypertable), config tables, audit | time-series rollups/compression without a second database |
| **Redis 7** | last-value hashes, pub/sub, cache, sessions, queue | single fast store for "current" and fan-out |
| **Mosquitto 2** | MQTT events (`monitor/{device}/status`, `monitor/{device}/alarm`) | decoupling + the "MQTT" box in the diagram; future consumers (SCADA bridge, mobile) |
| **simulator** | virtual Modbus RTU slaves over a PTY pair; fault injection; load testing | develop/demo without hardware; prove scaling on demand |
| **Caddy** | reverse proxy, single origin, TLS | one origin for browser: no CORS, no mixed content |

### 5.2 Decisions taken (you asked me to pick)

| Decision | Choice | Why | Rejected alternative |
| --- | --- | --- | --- |
| Database | **Postgres 16 + TimescaleDB** | one DB for config + time-series; continuous aggregates for 1m/1h; compression; SQL joins to devices/tags | InfluxDB (second DB, weaker relational joins, more moving parts); SQLite (no concurrent writes at this rate, no rollups) |
| Live cache / bus | **Redis** (hash per device + pub/sub) | single-digit-ms reads; the poller's write is the same payload the browser needs | direct DB polling from UI (too many queries with 10 users) |
| Event bus | **MQTT (Mosquitto)** | matches the diagram and the course; QoS, retained status, easy to add consumers | Redis pub/sub only (no external consumers, no retained state) |
| Device profiles | **YAML, versioned in DB, validated** | the next meter is config, not code; reviewable in git; testable in the UI before save | hardcoded AMC72L map (won't survive device #2) |
| Stack split | **Laravel = control plane + UI, Go = data plane, Python = polling** | each language does what it is good at; matches the requested "laravel-go fullstack" and the diagram | Laravel-only (simpler, but no Go/WS craftsmanship); Go-only (auth/CRUD/queues slower to build) |
| Realtime transport | **WebSocket** (Go hub), JWT from Laravel, 15 min TTL | sub-second push, one connection per user | SSE (no client→server, fine but less flexible); 1 s polling (noisy, not "live") |
| Raw retention | **7 days raw**, 1 minute rollups 1 year, 1 hour rollups 5 years | 1 week was your number; aggregates are cheap | keep everything raw (unbounded growth) |
| Polling cadence | **per-bus budget**, default 2 s at 9600 baud (see §7) | measured framing math, not a guess | 1 s everywhere (does not fit the bus) |

**Honest note on the split:** at 10 users, Laravel alone could serve this product. Go earns its
place as the WebSocket/series service and as the diagram's `Go` component — that is a craft and
portfolio decision, not a scalability claim. Stated here so nobody repeats a myth later.

## 6. Domain model

### 6.1 Device profile (YAML) — example for the bench meter

```yaml
key: amc72l-bench-01
name: Panel A — incoming
driver: acrel_amc
transport:
  type: rtu            # rtu | rtu_over_tcp
  port: /dev/ttyUSB0
  baud: 9600
  bytesize: 8
  parity: N
  stopbits: 2
  unit_id: 6
  timeout_ms: 800
  retries: 2
poll:
  interval_ms: 2000            # see §7 budget
  energy_interval_ms: 10000    # slow tags read less often
scaling:                       # read once at startup, re-read hourly
  dpt: {register: 0x0023, part: high, fallback: 3}
  dct: {register: 0x0023, part: low,  fallback: 1}
  dpq: {register: 0x0024, part: high, fallback: 4}
  pt:  {register: 0x0003, fallback: 1}
  ct:  {register: 0x0004, fallback: 1}
blocks:                        # contiguous reads = fewer transactions
  - {fc: 3, start: 0x0025, count: 16}   # UAN..QC
  - {fc: 3, start: 0x0036, count: 8}    # PFA..Ssum
  - {fc: 3, start: 0x003E, count: 1}    # F
  - {fc: 3, start: 0x003F, count: 2, interval_ms: 10000}  # energy
tags:
  - {key: uan,  name: "Voltage A-N", register: 0x0025, type: uint16, scale: "10^(dpt-4)", unit: V,  decimals: 1, min: 0, max: 300}
  - {key: ubn,  name: "Voltage B-N", register: 0x0026, type: uint16, scale: "10^(dpt-4)", unit: V,  decimals: 1}
  - {key: ucn,  name: "Voltage C-N", register: 0x0027, type: uint16, scale: "10^(dpt-4)", unit: V,  decimals: 1}
  - {key: uab,  name: "Voltage A-B", register: 0x0028, type: uint16, scale: "10^(dpt-4)", unit: V,  decimals: 1}
  - {key: ia,   name: "Current A",   register: 0x002B, type: uint16, scale: "10^(dct-4)", unit: A,  decimals: 2}
  - {key: psum, name: "Active power",register: 0x0031, type: uint16, scale: "10^(dpq-4)", unit: W,  decimals: 1}
  - {key: f,    name: "Frequency",   register: 0x003E, type: uint16, scale: "0.01",       unit: Hz, decimals: 2, min: 45, max: 65}
  - {key: eimp, name: "Import energy", register: 0x003F, type: uint32, word_order: high_first,
     scale: "0.001*pt*ct", unit: kWh, decimals: 2, interval_ms: 10000}
```

Profile rules: `scale` is an expression evaluated per sample; a tag whose expression cannot be
evaluated becomes `BAD` (with reason), never `0`. `min`/`max` produce `BAD` on violation and one
`out-of-range` alarm per cooldown window.

### 6.2 Database tables

| Table | Key columns |
| --- | --- |
| `devices` | id, key, name, transport, connection json, profile_version, poll_interval_ms, enabled, last_seen_at, status |
| `device_profiles` | id, device_id, version, yaml, parsed json, created_by, created_at |
| `tags` | id, device_id, key, name, unit, decimals, min, max, scale_expr, register, type, interval_ms, display_group, sort |
| `samples` (hypertable, 1-day chunks) | ts (timestamptz), tag_id (int), value (double precision), status (smallint) — index (tag_id, ts desc) |
| `samples_1m` / `samples_1h` (continuous aggregates) | bucket, tag_id, avg, min, max, last, good_count, bad_count |
| `alarm_rules` | id, tag_id, high, low, hysteresis, on_delay_s, off_delay_s, severity, channels[], cooldown_s, enabled |
| `alarms` | id, rule_id, device_id, tag_id, state (raised/acked/cleared), severity, raised_at, acked_by, acked_at, cleared_at, value_at_raise, message, dedupe_key |
| `notifications` | id, alarm_id, channel, target, sent_at, result |
| `users`, `roles`, `role_user` | standard Laravel + role assignment |
| `audit_logs` | id, user_id, action, subject_type, subject_id, before json, after json, ip, created_at |
| `tariffs` | id, name, price_per_kwh, currency, active_from |
| `device_status_events` | id, device_id, from, to, reason, at |

Retention jobs: drop `samples` > 7 days; keep aggregates per §5.2.

## 7. Serial bus plan — the constraint that shapes everything

Modbus RTU is a single shared bus: one request at a time, one port owned by one process.
Framing cost at 8N2 (11 bits/byte) for a read of *n* registers:

```
t_txn ≈ (8 + 5 + 2n) × 11 / baud + 3.5 × 11 / baud
```

Measured with that formula (my calculation, not a vendor claim):

| Baud | Read 4 regs | Read 16 regs | Read 40 regs | 10 devices × 1 txn | 10 devices × 2 txn |
| --- | --- | --- | --- | --- | --- |
| 9600 | 25.8 ms | 53.3 ms | 108.3 ms | 533 ms (16 regs) | **1066 ms (does not fit 1 s)** |
| 19200 | 12.9 ms | 26.6 ms | 54.1 ms | 266 ms | 533 ms |

**Requirements derived from it:**

1. Default poll interval **2 s at 9600** for a 10-device bus; 1 s requires 19200 or ≤16-register
   blocks. The UI shows measured cycle time against the configured budget.
2. Poller uses **block reads** from the profile, never one register per transaction.
3. A missing slave must not stall the bus: timeout 800 ms, retries 2, then mark `OFFLINE` and
   **back off exponentially** (2× per failure, cap 60 s) before retrying.
4. Energy/32-bit tags read on a slow lane (10 s), not every cycle.
5. One poller process per `/dev/ttyUSB*`; more buses = more containers (`poller-usb0`, `poller-usb1`).

## 8. Data flow (write path and read path)

**Write:** poller → scale → per-tag validation → (a) `COPY` batch into `samples`, (b) `HSET`
`dev:live:{device_id}` with value+ts+status, (c) `PUBLISH live` for the Go hub, (d) MQTT status
event on change. Batches flush every poll cycle or 500 rows, whichever comes first.

**Read (live):** browser opens `wss://host/ws` with a 15 min JWT → Go subscribes to Redis `live`,
sends a snapshot from `dev:live:*` then deltas. Backpressure: drop deltas for a slow client, send a
fresh snapshot instead (never queue unbounded).

**Read (history):** browser → Caddy `/api/series?tags=…&from=…&to=…&agg=auto` → Go → Timescale
(continuous aggregate chosen by range) → JSON.

**Alarms:** poller publishes sample → Go evaluates *data-quality* rules (stale/offline);
Laravel's scheduler evaluates threshold rules every 5 s from Redis last-value (so threshold logic
lives in one place, next to the rules it belongs to) → raises/clears `alarms` → queue job sends
notifications → publishes MQTT `monitor/{key}/alarm`.

## 9. API sketch

### Laravel (control plane, Sanctum SPA auth, same origin)
```
POST   /api/auth/login | /api/auth/logout | /api/auth/refresh
GET    /api/me
GET    /api/devices                     POST /api/devices
GET    /api/devices/{id}                PATCH|DELETE /api/devices/{id}
POST   /api/devices/{id}/profile/validate     # raw→scaled preview, no save
POST   /api/devices/{id}/test-read            # one real read, returns per-tag raw/status
POST   /api/buses/{port}/scan                 # unit id discovery
GET    /api/tags?device_id=            POST /api/tags
GET    /api/alarm-rules                POST|PATCH|DELETE /api/alarm-rules/{id}
GET    /api/alarms?state=&from=&to=    POST /api/alarms/{id}/ack | /silence
GET    /api/reports/daily?date=        GET /api/reports/alarms.csv
GET    /api/users                      POST /api/users        PATCH /api/users/{id}
GET    /api/audit-logs
GET    /api/health
```

### Go (data plane, Bearer JWT)
```
GET  /api/series?tags=12,14&from=&to=&agg=auto|raw|1m|1h&format=json|csv
GET  /api/live/{device_key}            # snapshot of last values
WS   /ws?devices=all|1,2&token=…
GET  /healthz
```

### MQTT topic scheme
```
monitor/{device_key}/status      {"status":"OFFLINE","at":"...","reason":"3 timeouts"}
monitor/{device_key}/live        {tag_key:{"v":227.8,"s":"GOOD","ts":"..."}}  (rate-limited)
monitor/{device_key}/alarm       {"alarm_id":91,"severity":"critical","tag":"f","state":"raised"}
```

## 10. UX requirements (user-friendly is a requirement, not a wish)

Screens: **Overview · Device · History · Alarms · Devices (admin) · Tags/Profile (admin) ·
Users · Settings · Reports · Simulator control.**

Non-negotiables:

1. **Three clicks** from login to any device's live values.
2. Every number shows **unit + decimals** from tag config. No raw registers or hex in the operator
   UI (admin only).
3. **Never show a fake number.** Missing data renders as `—` with a status badge and hover reason.
4. Each screen has three states designed: loading (skeleton), empty ("no devices yet — add one"),
   error ("cannot reach poller: last data 4 min ago").
5. Timezone **Asia/Jakarta** everywhere, absolute + relative timestamps (`14:32:05 · 4 s ago`).
6. Field alarm state readable at a glance: colour + icon + text (not colour alone).
7. Works at 1280 px and 390 px (one-handed phone check of alarms), dark mode default.
8. Charts: axis labels with units, gaps for `STALE`/`OFFLINE` periods (no interpolated line
   across missing data), `now` marker, brush-zoom.
9. Keyboard: `g o` overview, `g a` alarms, `/` search — optional, never required.
10. Onboarding: first run with no devices shows "Start with the simulator" button.

## 11. Simulator

- **Virtual RTU slave** on a PTY pair (`socat`), speaking real Modbus RTU frames so the poller and
  profiles are exercised end to end — not a fake inside the poller.
- Implements FC03/FC04 over the AMC72L register map, including `0023H`/`0024H` decimal points,
  `PT`/`CT`, and the `003EH` frequency value. Responds with correct exception codes for bad
  addresses (`02 ILLEGAL DATA ADDRESS`).
- Behaviours: `normal` (sine + noise around 227.8 V / 50 Hz), `load_steps` (current ramps and
  steps), `fault_stuck` (register frozen), `fault_garbage` (bad CRC), `fault_silent` (timeout),
  `fault_scaling` (DPT changes mid-run to test live rescaling).
- Load mode: N virtual devices on one bus (to measure real cycle time vs the §7 table).
- Controllable from the UI ("Simulator" screen) and from the CLI (`docker compose exec sim …`).

## 12. Operations

`docker compose` services: `caddy`, `laravel-app`, `laravel-horizon`, `go-live`, `poller-usb0`
(scale via `--scale`), `mosquitto`, `redis`, `postgres`, `simulator`. Healthchecks on every
service; `restart: unless-stopped`; named volumes for Postgres/Redis/Mosquitto; `.env` outside git;
`make up|down|logs|seed|sim-fault`.

Backups: nightly `pg_dump` of config tables; time-series considered reconstructable. Logs: JSON to
stdout, `poller` logs every timeout/exception at `warning` with unit id and function code.

Security posture: LAN only, Caddy TLS with internal CA, Sanitised secrets, rate-limited login,
CSRF on SPA, Go verifies JWT signature + `aud`, poller has **no write code path at all** (no
FC05/06/15/16 in the codebase, checked in review). Audit log on every config mutation.

## 13. Capacity (targets, to be measured)

| Dimension | Target | Basis |
| --- | --- | --- |
| Devices per bus | 10 | §7 budget at 2 s / 9600 |
| Buses | 2 (one poller each) | 2 USB adapters |
| Tags per device | 12–30 | AMC72L profile |
| Raw rows/week | 29 M (48 tags) → 3.5 GB raw → ~0.35 GB compressed | calculation above, 48 B/row, ~10× compression — *estimate* |
| Users | 10 concurrent | your number |
| Live latency | ≤ 1 s poll-to-pixel | to be measured |
| Series query | p95 < 300 ms for 24 h × 4 tags (1m agg) | target, unverified |
| Alarm delivery | ≤ 3 s from threshold breach to in-app + channel | to be measured |

## 14. How we will know it works (not a unit-test plan)

Per your instruction: verified by actually operating the app. Five checks, done by hand, written
into the demo notes with screenshots:

1. `docker compose up` from a clean machine → login as admin → add the simulator device → live
   values appear within one poll interval.
2. Simulator `fault_silent` → device goes `OFFLINE` within 3 timeouts, UI shows the reason, one
   alarm raised, bus keeps polling other devices.
3. Simulator `fault_stuck` → history shows a flat line, quality badge shows `GOOD` but a
   stuck-value alarm fires (the "reassuring failure" case).
4. Kill the poller container → after 2 intervals everything turns `STALE`; restart → recovers
   without duplicates in `samples`.
5. Plug the real AMC72L in → `test-read` matches its front display (`227.8 V`, `49.98 Hz`) within
   ±0.1; CSV export of 1 h contains 3600 rows per tag at the configured interval.

## 15. Milestones (sequential, no dates)

| # | Milestone | Deliverable |
| --- | --- | --- |
| M0 | Skeleton | compose runs: Caddy + Postgres/Timescale + Redis + Mosquitto + Laravel shell |
| M1 | Data path | poller + simulator + schema + `samples` filling from the virtual device |
| M2 | Live | Redis last-value, Go WS hub + `/api/series`, minimal React live page |
| M3 | Control plane | Laravel auth/RBAC, device + profile + tag CRUD, `test-read`, bus scan |
| M4 | Alarms | rules engine, lifecycle, channels, in-app + email/Telegram pick |
| M5 | Product polish | history charts, exports, energy/cost, reports, audit, simulator screen |
| M6 | Hardening | retention jobs, backoff, backpressure, TLS, docs, demo script |

## 16. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Bus timing reality differs from §7 math | missed polls | measure cycle time in UI from day one; per-bus interval configurable; 19200 option |
| One dead slave blocking the bus | data loss on all devices | timeout + retry + exponential backoff (M1 requirement, not later) |
| Scaling register changes mid-run | wrong values | re-read `0023H`/`0024H` hourly + on value anomaly; `BAD` when unresolvable |
| Three languages = three ways to break | complexity | one compose, one DB, shared profile YAML; each service has one job |
| Browser needs 2 auth schemes | security holes | one origin via Caddy, JWT only for Go, short TTL, validated `aud` |
| Scope ("as sophisticated as possible") | never ships | milestones are vertical slices; every M is demoable |

## 17. Open questions (none blocking — defaults below apply)

1. **First notification channel**: in-app + email for M4, Telegram next. *Default: yes.*
2. **Tariff** for cost view: single flat Rp/kWh entered in Settings. *Default: flat, editable.*
3. **Panel diagram** template: one generic 3-phase panel SVG for v1, editable labels only.
   *Default: generic.*
4. **Second bus**: buy a second USB-RS485 adapter for the multi-bus demo, or simulate it?
   *Default: simulate (`poller-usb1` against the simulator).*
5. **Real meter on the demo**: plugged in when available; simulator otherwise. *Default: both.*
