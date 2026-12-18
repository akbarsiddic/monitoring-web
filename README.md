# Web Monitoring
<img width="2048" height="1334" alt="Web Monitoring" src="https://github.com/user-attachments/assets/c16ca8c3-5371-4fa2-a616-9b4b23ede234" />


[![CI](https://github.com/akbarsiddic/monitoring-web/actions/workflows/ci.yml/badge.svg)](https://github.com/akbarsiddic/monitoring-web/actions/workflows/ci.yml)

Read-only industrial IoT monitoring for Modbus RTU devices. It polls a power meter and a
temperature/humidity sensor over USB-RS485, stores every reading with a quality flag, shows live
values in under a second, keeps history with charts and CSV export, and raises alarms with
hysteresis, deadband and offline detection.

**Read-only by design.** The poller has no write code path — no FC05/06/15/16 anywhere in the
tree. Monitoring is Modbus; control is a PLC.

```mermaid
flowchart LR
    subgraph field["Field bus — one port, one owner"]
        METER["ACREL AMC72L<br/>power meter"]
        CLIMATE["temp / humidity<br/>sensor"]
    end

    POLLER["poller<br/><i>Python · pymodbus</i><br/>:8001"]

    subgraph data["Data"]
        PG[("PostgreSQL 16<br/>config + samples")]
        RD[("Redis 7<br/>last value + pub/sub")]
    end

    subgraph app["Application"]
        GO["Laravel Go<br/>:8000"]
        SCHED["alarm engine<br/>every 5 s"]
    end

    METER -- "RS485 / USB" --> POLLER
    CLIMATE -- "RS485 / USB" --> POLLER
    POLLER -- "samples + status" --> PG
    POLLER -- "live values" --> RD
    GO -- "live · series · audit" --> PG
    GO -- "read" --> RD
    SCHED --> PG
    GO -- "Inertia + /api/live" --> UI["Browser"]
```

## How a reading becomes a number you can trust

```mermaid
sequenceDiagram
    autonumber
    participant Bus as RS485 bus
    participant P as poller
    participant PG as Postgres
    participant R as Redis
    participant E as alarm engine
    participant U as UI

    P->>Bus: FC03 block read (contiguous registers)
    Bus-->>P: raw words
    P->>P: decode (uint16 / int16 / uint32, word order, byte part)
    P->>P: scale — 10^({dpt}-4), 0.001*{pt}*{ct}
    P->>P: validate min/max + quality
    P->>PG: INSERT samples (value, status)
    P->>R: HSET dev:live (value, status, ts)
    U->>R: GET /api/live every 1 s
    E->>PG: threshold + hysteresis + delay → alarms
```

Scale expressions are evaluated per sample with `{tag}` placeholders resolving to another tag's
**raw** value, so a meter that changes its decimal-point register is rescaled live instead of
reporting wrong numbers. A value that cannot be computed is marked `BAD` — never zero-filled.

## What you get

| | |
| --- | --- |
| **Live** | fleet overview, per-device detail with a derived verdict, 1 s updates, pause |
| **Insight** | each device gets a derived status: *Energised, idle* · *Running normally* · *Abnormal supply* · *Offline*, with supply, phase balance, load, PF, frequency, energy and data-quality facts |
| **History** | one chart per unit, range presets, server-side `auto`/`raw`/`1m`/`1h` aggregation, CSV export, energy deltas |
| **Alarms** | high/low + hysteresis + on/off delay + cooldown + dedupe, ack/silence, severity escalation, full history |
| **Data quality** | `GOOD` / `STALE` / `OFFLINE` / `BAD` / `UNCERTAIN` on every sample, surfaced as `—` + reason, never a fake number |
| **Control plane** | device + tag CRUD, profile testing (`test read`), bus scan, simulator behaviours, users/roles, audit log |
| **Simulator** | a real Modbus RTU slave over a PTY with fault injection — the stack runs with no hardware |

## Quickstart

```bash
make setup          # .venv + Python deps + npm install
make up             # Postgres + Redis
make migrate
make seed           # users, devices and tags from config/devices/*.yaml
make dev            # app + queue + scheduler + Vite   (terminal 1)
make poller         # the Modbus poller                (terminal 2)
```

Open http://localhost:8000 — `admin@example.com` / `password`.

Then give the devices a data source: **Devices → edit → Transport = Simulator → Save** to run
against the built-in simulator, or leave `Transport = RTU` with **Port** empty to auto-detect a
USB adapter.

```bash
make sim            # standalone simulator; prints a PTY path you can point a device at
make test           # go test ./... && pytest
make check          # tsc --noEmit && vp check
```

## Real hardware

1. Plug the USB-RS485 adapter in. `ls /dev/cu.*` should show `usbserial` / `wchusbserial` /
   `SLAB_USBtoUART`. The poller only ever opens a known USB-serial adapter, never a random port.
2. Read the meter's address and baud from its front panel (ACREL AMC72L default: **1, 9600 8N1**).
3. Leave **Port** empty so it auto-detects, or set it explicitly.
4. **Devices → Panel A → test read** prints `raw → scaled → status` for every tag. Compare
   against the meter's own display before trusting the values.

`config/devices/*.yaml` holds the register maps (the AMC72L profile is verified against the ACREL
AMC series manual §6.1/§6.2.2). `devices:seed` owns the register map and device identity; once a
device exists the UI owns `transport`, `connection`, `poll_interval_ms` and `enabled`, so
re-seeding never clobbers what you configured.

## Roles

| Role | Can |
| --- | --- |
| `viewer` | overview, live values, history, alarms (read-only) |
| `operator` | + acknowledge and silence alarms, export |
| `engineer` | + device/tag editing, test read, bus scan, simulator, settings |
| `admin` | + users, roles, audit log |

Seeded accounts: `admin@`, `engineer@`, `operator@`, `viewer@example.com` — password `password`.
Change them before exposing the app.

## Stack

| Component | Role |
| --- | --- |
| **Laravel Go** (`go.laravel.com`) | control plane, series API, alarm engine, Inertia + React UI |
| **poller** (Python 3.9+, pymodbus 3.8) | owns the serial port: block reads, decode, scale, validate, write |
| **PostgreSQL 16** | devices, tags, rules, alarms, audit, samples |
| **Redis 7** | last values, device status, pub/sub |
| **Tailwind v4 + shadcn/ui tokens** | light theme, OKLCH tokens, Radix primitives |

## Production

```bash
cp .env.production.example .env      # APP_KEY, APP_URL, POSTGRES_PASSWORD
make prod-up
make prod-migrate
```

The app, Postgres and Redis run in Docker; the poller runs on the host because it must own the
USB serial port. Full runbook: **[docs/PRODUCTION.md](docs/PRODUCTION.md)**. Posture and
deployment checklist: **[SECURITY.md](SECURITY.md)**.

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_URL` | — | the only host answered in production |
| `SAMPLE_RETENTION_DAYS` | `7` | raw samples pruned nightly at 03:10 |
| `POLLER_API_PORT` | `8001` | poller HTTP API (loopback only) |

## Contributing

Issues and pull requests are welcome — see **[CONTRIBUTING.md](CONTRIBUTING.md)** for the setup,
the gates a change must pass, and the four domain rules the project does not bend
(no device writes, no fake values, units from config, one owner per serial port).

```bash
make test     # go test ./... && pytest
make check    # tsc --noEmit && vp check
make lint     # gofmt + go vet + ruff
```

By participating you agree to the [code of conduct](CODE_OF_CONDUCT.md). Release history lives in
[CHANGELOG.md](CHANGELOG.md).

## Licence

MIT — see [LICENSE.md](LICENSE.md).

## Docs

- `PRD-WEB-MONITORING.md` — the product spec
- `docs/CONTRACT.md` — schema, Redis keys, HTTP surface, exact Inertia props
- `docs/PRODUCTION.md` — deploy, reverse proxy, backups, upgrades, capacity
- `docs/DEMO-SCRIPT.md` — step-by-step verification, including the hardware checks
- `SECURITY.md` — security posture
- `DECISIONS.md` — decisions and corrections, append-only
