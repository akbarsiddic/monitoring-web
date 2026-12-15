# Web Monitoring

[![CI](https://github.com/akbarsiddic/monitoring-web/actions/workflows/ci.yml/badge.svg)](https://github.com/akbarsiddic/monitoring-web/actions/workflows/ci.yml)

Read-only industrial IoT monitoring for Modbus RTU devices. Polls a power meter
(ACREL AMC72L) and a temperature/humidity sensor over USB-RS485, stores every reading with a
quality flag, shows live values in under a second, keeps history with charts and exports, and
raises alarms with hysteresis and offline detection.

**Deliberately read-only** — the poller has no write code path (no FC05/06/15/16). Monitoring is
Modbus; control is a PLC.

## Architecture

```
AMC72L ──┐                                   ┌─────────────────────────────┐
          │ RS485/USB                         │  PostgreSQL 16  (config +   │
humidity ─┘   ┌──────────────┐  samples       │   time-series)              │
              │ poller       ├───────────────►│                             │
(real or      │ (Python,     │  last-values   │  Redis 7     (live + pub/sub)│
 simulated)   │  pymodbus)   ├───────────────►│                             │
              └──────┬───────┘                └──────────────▲──────────────┘
                     │ HTTP 127.0.0.1:8001                    │
                     ▼                                        │
              ┌───────────────────────────────────────────────┴──────────────┐
              │  Laravel Go app (control plane + data plane + Inertia/React)  │
              │  auth/RBAC · devices/tags · series API · alarm engine · UI    │
              └───────────────────────────────────────────────────────────────┘
```

- **poller** (Python 3.9+, pymodbus) — owns the serial port, block-reads, scales, validates,
  writes samples to Postgres and last-values to Redis. Runs on the **host** (Docker on macOS
  cannot pass through USB serial).
- **app** (Laravel Go) — the product: auth/RBAC, device/tag CRUD, history aggregation, alarms,
  audit, and the Inertia + React UI.
- **simulator** (Python) — a virtual Modbus RTU slave over a PTY with fault injection, so the
  whole stack runs without hardware.

## Quickstart

```bash
make setup         # .venv + Python deps + npm install (once)
make up            # Postgres + Redis
make migrate
make seed          # users, devices/tags from config/devices/*.yaml
make dev           # app + queue + scheduler + Vite (terminal 1)
```

Open http://localhost:8000 and log in as `admin@example.com` / `password`.

### Then pick a data source

**A. Virtual devices (no hardware).** Start the poller, then set each device's transport to
`sim` on **Devices → edit → Transport = sim → Save**:

```bash
make poller        # terminal 2
```

**B. Standalone simulator over a real serial link** (closest to hardware, exercises the real
Modbus serial client + framing):

```bash
make sim             # defaults to the AMC72L profile; prints a PTY path on the first line
make sim ARGS="--profile ../config/devices/humidity-bench.yaml"
```

Then set that device's **Transport = rtu** and **Port = the printed path** in the UI, and run
`make poller`.

**C. Real hardware.**

1. Plug the USB-RS485 adapter into the Mac (CH340/FTDI/CP210x). Confirm with `ls /dev/cu.*`.
2. Wire A/B (and GND) to the device's RS485 A/B. Match the meter's panel settings (AMC72L
default: address 1, 9600 8N1).
3. Leave **Port** empty and the poller auto-detects the adapter — it only ever opens a known
USB-serial device, never a random `/dev/cu.*`.
4. `make poller` — live values appear within one poll interval. Use **Devices → test read** to
compare every tag against the meter's own display before trusting it.

The humidity sensor is a *generic* profile (temp `0x0000`÷10 signed, RH `0x0001`÷10, FC03) — edit
its registers/scale/unit-id in the UI if your model differs.

With no adapter attached, devices report `stale` with reason *no serial port* — never a fake value.

## Login & roles

| Role | Can |
| --- | --- |
| viewer | dashboard, live, history, alarms |
| operator | + ack/silence alarms, export |
| engineer | + device/tag/rule CRUD, test-read, bus scan, simulator |
| admin | + users, audit log, settings |

Seeded users: `admin@example.com`, `engineer@example.com`, `operator@example.com`,
`viewer@example.com` (password `password`).

## Production

The app, Postgres and Redis run in Docker; the poller runs on the host because it must own the
USB serial port.

```bash
cp .env.production.example .env      # set APP_KEY, APP_URL, POSTGRES_PASSWORD
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec app ./monitoring migrate --force
docker compose -f docker-compose.prod.yml exec app ./monitoring db:seed
```

Full runbook (service topology, reverse proxy, backups, upgrades, capacity), plus the poller's
systemd unit: **[docs/PRODUCTION.md](docs/PRODUCTION.md)**. Security posture and the deployment
checklist: **[SECURITY.md](SECURITY.md)**.

Configuration that matters in production:

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_URL` | — | The only host answered (and its subdomains); set it to the real hostname |
| `APP_KEY` | — | Sessions and cookies; generate once, back it up |
| `SAMPLE_RETENTION_DAYS` | `7` | Raw samples older than this are pruned nightly at 03:10 |
| `POLLER_API_PORT` | `8001` | Where the poller's HTTP API listens (loopback only) |

## Make targets

`setup` · `up`/`down` (infra) · `migrate` · `seed` · `dev` · `build` · `poller` · `sim` · `test` ·
`check` · `clean`.

## Tests

```bash
make test      # go test ./... && pytest
make check     # tsc --noEmit && vp check
```

CI runs the same three gates (Go, frontend, poller) on every push and pull request.

## Docs

- `PRD-WEB-MONITORING.md` — the full product spec.
- `docs/CONTRACT.md` — schema, Redis keys, API, and Inertia props (the integration contract).
- `docs/DEMO-SCRIPT.md` — step-by-step verification for the hardware demo.
- `docs/PRODUCTION.md` — deployment runbook.
- `SECURITY.md` — security posture and deployment checklist.
- `DECISIONS.md` — architecture decisions and why.
