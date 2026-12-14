# Web Monitoring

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
# 1. infrastructure (Postgres + Redis)
make up

# 2. database
make migrate
make seed          # admin + demo users, devices/tags from config/devices/*.yaml

# 3. app (terminal 1) — hot reload + Vite
make dev

# 4. simulator (terminal 2) — a virtual AMC72L + humidity sensor
make sim

# 5. poller (terminal 3)
make poller
```

Open http://localhost:8000 and log in as `admin@example.com` / `password`.

### Real devices (USB-RS485)

1. Plug the USB-RS485 adapter into the Mac. The poller auto-detects `/dev/cu.usbserial-*`
   (CH340/FTDI/CP210x). Confirm with `ls /dev/cu.*`.
2. Wire A/B (and GND if present) to the device's RS485 A/B. Match baud/parity/unit id in
   `config/devices/*.yaml` (AMC72L default: 9600 8N1, unit id 1; see the device's front panel).
3. `make poller` — live values appear within one poll interval. Use **Devices → test read** to
   compare every tag against the meter's own display before trusting it.

The humidity sensor is a *generic* profile (temp `0x0000`÷10, RH `0x0001`÷10, FC03) — edit its
registers/scale/unit-id in the UI if your model differs.

## Login & roles

| Role | Can |
| --- | --- |
| viewer | dashboard, live, history, alarms |
| operator | + ack/silence alarms, export |
| engineer | + device/tag/rule CRUD, test-read, bus scan, simulator |
| admin | + users, audit log, settings |

Seeded users: `admin@example.com`, `engineer@example.com`, `operator@example.com`,
`viewer@example.com` (password `password`).

## Make targets

`up`/`down` (infra) · `migrate` · `seed` · `dev` · `build` · `poller` · `sim` · `test` · `clean`.

## Docs

- `PRD-WEB-MONITORING.md` — the full product spec.
- `docs/CONTRACT.md` — schema, Redis keys, API, and Inertia props (the integration contract).
- `docs/DEMO-SCRIPT.md` — step-by-step verification for the hardware demo.
- `DECISIONS.md` — architecture decisions and why.
