# Integration Contract

Authoritative sources: the Go migrations in `database/migrations/` (schema), the poller's
Postgres writer (write path), and the Go handlers (read path + Inertia props). This document is
the human-readable mirror that every build agent must follow. When this doc and the migrations
disagree, the migrations win.

## 1. Postgres schema

Timestamps are `timestamptz`. All `id` columns are `BIGSERIAL`.

### users (exists + role added)
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| name | varchar | |
| email | varchar unique | login key |
| password | varchar | bcrypt hash |
| remember_token | varchar null | |
| role | varchar default 'viewer' | `viewer` \| `operator` \| `engineer` \| `admin` |
| email_verified_at | timestamptz null | |
| created_at, updated_at | timestamptz | |

### devices
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| key | varchar unique | e.g. `amc72l-bench-01` |
| name | varchar | human label |
| driver | varchar | `acrel_amc` \| `generic_humidity` \| ... |
| transport | varchar default 'rtu' | `rtu` \| `rtu_over_tcp` \| `sim` |
| connection | jsonb default '{}' | see below |
| poll_interval_ms | int default 2000 | |
| enabled | bool default true | |
| last_seen_at | timestamptz null | |
| status | varchar default 'offline' | `online` \| `stale` \| `offline` |
| created_at, updated_at | timestamptz | |

`connection` jsonb shape by transport:
- `rtu`: `{"port":"/dev/tty.usbserial-0001","baud":9600,"bytesize":8,"parity":"N","stopbits":1,"unit_id":1,"timeout_ms":800,"retries":2}`
- `rtu_over_tcp`: `{"host":"127.0.0.1","port":5020,"unit_id":1,"timeout_ms":800,"retries":2}`
- `sim`: `{"pty":null}` (poller spawns a virtual slave; `pty` path optional)

### tags
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| device_id | bigint FK→devices cascade | |
| key | varchar | unique per device |
| name | varchar | |
| unit | varchar default '' | |
| decimals | int default 1 | |
| min | double null | BAD when outside |
| max | double null | BAD when outside |
| register | int | register address |
| reg_type | varchar default 'uint16' | `uint16` \| `uint32` \| `int16` |
| word_order | varchar default 'high_first' | for uint32 |
| part | varchar null | `high` \| `low` \| null (split uint16) |
| scale | varchar default '1' | expression, see §3 |
| interval_ms | int default 0 | 0 = fast lane |
| display_group | varchar default 'default' | |
| sort | int default 0 | |
| hidden | bool default false | scaling tags are hidden |
| fallback | double null | value used when a scaling register read fails (never 0) |

Add a `hidden` boolean column (migration 000010) — see §6 checklist. The seed writes it.

### samples (append-only time series, no PK)
| column | type | notes |
| --- | --- | --- |
| ts | timestamptz | sample time (UTC) |
| tag_id | bigint FK→tags cascade | |
| value | double | scaled value |
| status | smallint | 0 GOOD, 1 STALE, 2 OFFLINE, 3 BAD, 4 UNCERTAIN |

Indexes: `(tag_id, ts)`, `(ts)`.

### alarm_rules
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| tag_id | bigint FK→tags cascade | |
| name | varchar | |
| high | double null | upper threshold |
| low | double null | lower threshold |
| hysteresis | double default 0 | deadband |
| on_delay_s | int default 0 | |
| off_delay_s | int default 0 | |
| severity | varchar default 'warning' | `info` \| `warning` \| `critical` |
| cooldown_s | int default 0 | |
| enabled | bool default true | |
| created_at, updated_at | timestamptz | |

### alarms
| column | type | notes |
| --- | --- | --- |
| id | bigint PK | |
| rule_id | bigint null FK→alarm_rules set null | |
| device_id | bigint FK→devices cascade | |
| tag_id | bigint null FK→tags set null | |
| state | varchar default 'raised' | `raised` \| `acked` \| `cleared` |
| severity | varchar default 'warning' | |
| raised_at | timestamptz | |
| acked_by | bigint null FK→users set null | |
| acked_at | timestamptz null | |
| cleared_at | timestamptz null | |
| value_at_raise | double null | |
| message | text | |
| dedupe_key | varchar | unique flapping key |
| created_at, updated_at | timestamptz | |

Indexes: `(dedupe_key)`, `(state)`, `(device_id, raised_at)`.

### audit_logs
`id, user_id(null FK→users), action, subject_type, subject_id(null), before jsonb null, after jsonb null, ip null, created_at`

### tariffs
`id, name, price_per_kwh double, currency default 'IDR', active_from null, created_at, updated_at`

### device_status_events
`id, device_id FK→devices cascade, from varchar, to varchar, reason text, at timestamptz`

## 2. Redis

- Last values: `HSET dev:live:{device_id} {tag_key} {"v":227.8,"s":"GOOD","ts":"2026-12-14T..."}` (single JSON string per field).
- Device status: `HSET dev:status:{device_id} status {online|stale|offline} last_seen {ts} reason {text}`.
- Pub/sub channels (poller publishes, Go may subscribe):
  - `live` — `{"device_id":1,"tags":{"uan":{"v":227.8,"s":"GOOD","ts":"..."}},"ts":"..."}`
  - `status` — `{"device_id":1,"status":"offline","reason":"3 timeouts","at":"..."}`

The poller writes Postgres (`samples`) and Redis (last values) in the same cycle.

## 3. Scaling expressions

A tag's `scale` is an arithmetic expression over numeric literals, `+ - * / ^ ( )`, and
`{other_tag_key}` placeholders that resolve to that tag's RAW value (pre-scale, post part/word
decode). Examples: `10^({dpt}-4)`, `0.001*{pt}*{ct}`, `0.01`, `0.1`. `^` is exponentiation.

The poller: read all registers in the device's blocks → decode raw values (uint16/uint32/int16,
part, word order) → evaluate `scale` for each tag substituting `{key}` → validate min/max → set
status. A tag whose `{key}` is missing or whose scaling register read failed uses the scaling
tag's `fallback` value; a tag whose expression fails to evaluate becomes `BAD` (never 0).

## 4. HTTP surface

### Web pages (Inertia, session auth, all behind login except /login)
| Route | Name | Component | Props |
| --- | --- | --- | --- |
| GET `/` | dashboard | `Dashboard` | `devices` (list of device summary), `alarms` (open alarms) |
| GET `/login` | login | `Login` | — |
| POST `/login` | — | — | form: email, password, remember |
| POST `/logout` | — | — | |
| GET `/devices` | devices.index | `Devices/Index` | `devices` |
| GET `/devices/{device}` | devices.show | `Devices/Show` | `device` (+ tags), `tags`, `live` (snapshot), `sparkline` (5m) |
| GET `/devices/{device}/edit` | devices.edit | `Devices/Edit` | `device`, `tags` |
| POST `/devices` | — | — | form |
| PATCH `/devices/{device}` | — | — | form |
| DELETE `/devices/{device}` | — | — | |
| POST `/devices/{device}/test-read` | — | — | JSON: per-tag `{raw,scaled,status,reason}` |
| POST `/devices/{device}/scan` | — | — | JSON: `{found:[unit_id,...]}` |
| GET `/history` | history.index | `History/Index` | `devices`, `tags` |
| GET `/alarms` | alarms.index | `Alarms/Index` | `alarms` |
| POST `/alarms/{alarm}/ack` | — | — | |
| POST `/alarms/{alarm}/silence` | — | — | |
| GET `/simulator` | simulator.index | `Simulator/Index` | `devices` (sim), `behaviors` |
| POST `/simulator/behavior` | — | — | form: device_key, behavior |
| GET `/settings` | settings.index | `Settings/Index` | `tariff` |
| GET `/users` | users.index | `Users/Index` | `users` |
| GET `/audit-logs` | auditlogs.index | `AuditLogs/Index` | `logs` |

### JSON API (under `/api`, session auth same-origin)
| Route | Returns |
| --- | --- |
| GET `/api/live` | `{devices:{"{key}":{"status":"online","last_seen":"...","tags":{"uan":{"v":..,"s":"GOOD","ts":".."}}}}}` |
| GET `/api/series?tags=1,2&from=&to=&agg=auto&format=json` | `{series:[{tag_id,points:[[ts,v],...]}],...}` or CSV when `format=csv` |
| GET `/api/health` | `{ok:true, db:true, redis:true, poller:"..."}` |

Series `agg`: `raw` (return raw rows), `1m`, `1h` (date_trunc bucket, avg/min/max/last),
`auto` (raw < 2h, 1m < 24h, else 1h). Gaps: points with status != GOOD are emitted as `null`
value so the frontend draws gaps, not interpolated lines.

## 5. Live-value JSON shape (shared)

```json
{"v": 227.8, "s": "GOOD", "ts": "2026-12-14T14:00:00.000Z"}
```

`s` ∈ `GOOD | STALE | OFFLINE | BAD | UNCERTAIN`. UI renders missing/stale as `—` + status
badge, never a fake 0.

## 6. Device profile YAML (seed format)

Files under `config/devices/*.yaml`. The `seed` command upserts devices + tags from them (idempotent
by `devices.key`). One file = one device:

```yaml
key: amc72l-bench-01
name: Panel A — Incoming
driver: acrel_amc
transport: rtu
connection:
  port: /dev/tty.usbserial-0001   # auto-detected if omitted/empty
  baud: 9600
  bytesize: 8
  parity: N
  stopbits: 1
  unit_id: 1
  timeout_ms: 800
  retries: 2
poll_interval_ms: 2000
tags:
  - key: dpt
    name: "Voltage DP"
    register: 0x0023
    reg_type: uint16
    part: high
    scale: "1"
    unit: ""
    decimals: 0
    hidden: true
    fallback: 3
  - key: uan
    name: "Voltage A-N"
    register: 0x0025
    reg_type: uint16
    scale: "10^({dpt}-4)"
    unit: "V"
    decimals: 1
    min: 0
    max: 300
    group: "Voltage"
    sort: 0
```

## 7. Roles (RBAC)

`viewer` read-only; `operator` + ack/silence alarms, export; `engineer` + device/tag/rule CRUD,
test-read, scan, simulator; `admin` + users, audit, settings. Enforce via policies
(`auth.Authorize`) in handlers. Login page name must be `login`; dashboard name `dashboard`.

## 8. Timezone & timestamps

Store everything in UTC. Render in `Asia/Jakarta` on the frontend. Use `date.Now(ctx)` in Go, not
`time.Now()`.

## 9. Exact Inertia prop JSON shapes

Backend (Go) and frontend (TS) must agree on these. Timestamps serialize as RFC3339 (UTC).

```jsonc
// DeviceSummary (dashboard list, devices index, show)
{ "id": 1, "key": "amc72l-bench-01", "name": "Panel A — Incoming", "driver": "acrel_amc",
  "transport": "rtu", "status": "online", "enabled": true, "last_seen_at": "2026-12-14T14:00:00Z",
  "poll_interval_ms": 2000,
  "tags": [ { "id": 1, "key": "uan", "name": "Voltage A-N", "unit": "V", "decimals": 1,
              "display_group": "Voltage", "sort": 1, "hidden": false } ] }

// Tag (full, devices/edit + show)
{ "id": 1, "device_id": 1, "key": "uan", "name": "Voltage A-N", "unit": "V", "decimals": 1,
  "min": 0, "max": 300, "register": 37, "reg_type": "uint16", "word_order": "high_first",
  "part": null, "scale": "10^({dpt}-4)", "interval_ms": 0, "display_group": "Voltage",
  "sort": 1, "hidden": false }

// Live snapshot (devices/show initial + /api/live)
{ "devices": { "amc72l-bench-01": { "status": "online", "last_seen": "2026-12-14T14:00:00Z",
    "tags": { "uan": { "v": 227.8, "s": "GOOD", "ts": "2026-12-14T14:00:00Z" } } } } }

// Series point: [epochMs, value|null]. null marks non-GOOD gap.
// /api/series response
{ "series": [ { "tag_id": 1, "points": [ [1734181200000, 227.8], [1734181201000, null] ] } ] }

// Alarm
{ "id": 1, "device_id": 1, "tag_id": 1, "state": "raised", "severity": "critical",
  "raised_at": "2026-12-14T14:00:00Z", "acked_at": null, "cleared_at": null,
  "value_at_raise": 268.4, "message": "Frequency high", "device_key": "amc72l-bench-01",
  "tag_key": "f", "tag_name": "Frequency" }
```

Dashboard props: `{ devices: DeviceSummary[], alarms: Alarm[] }`.
Devices/Show props: `{ device: DeviceSummary, tags: Tag[], live: <snapshot for this device>,
sparkline: { "uan": [ [ts, v|null], ... ] } }` (sparkline = last 5 min raw, per tag key).
History/Index props: `{ devices: [{id,key,name}], tags: [{id,device_id,key,name,unit,decimals}] }`.
Alarms/Index props: `{ alarms: Alarm[] }`.
Simulator/Index props: `{ devices: [{id,key,name,transport}], behaviors: ["normal","load_steps","fault_stuck","fault_silent","fault_garbage","fault_scaling"] }`.
Settings/Index props: `{ tariff: {id,name,price_per_kwh,currency}|null }`.
Users/Index props: `{ users: [{id,name,email,role}] }`.
AuditLogs/Index props: `{ logs: [{id,user_id,action,subject_type,subject_id,ip,created_at}] }`.
