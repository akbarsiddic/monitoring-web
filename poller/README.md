# poller

Modbus RTU poller and simulator for Web Monitoring.

One process per serial port. It reads the devices assigned to that port, decodes and scales the
raw registers, validates the result, and writes:

- `samples` rows to PostgreSQL (batched, one transaction per cycle)
- `dev:live:{device_id}` and `dev:status:{device_id}` hashes to Redis
- `live` / `status` pub/sub messages

It also serves a small HTTP API on `127.0.0.1:8001` used by the app's **test read**, **scan bus**
and **simulator** buttons.

The poller is **read-only by construction**: there is no FC05/06/15/16 code path.

## Install

```bash
python3 -m venv .venv
.venv/bin/pip install -r poller/requirements.txt     # + requirements-dev.txt for tests
```

## Run

```bash
cd poller
PYTHONPATH=src ../.venv/bin/python -m modbus_poller \
  --api-port 8001
```

| Environment variable | Default |
| --- | --- |
| `DATABASE_URL` | `postgres://postgres:postgres@127.0.0.1:5432/monitoring` |
| `REDIS_URL` | `redis://127.0.0.1:6379` |
| `POLLER_API_PORT` | `8001` (via `--api-port`) |

Configuration comes from the `devices` and `tags` tables, not from files — the app owns it. The
poller reloads it every 30 seconds.

## Simulator

A real Modbus RTU slave on a PTY pair, so the poller and the register maps are exercised end to
end without hardware:

```bash
cd poller
PYTHONPATH=src ../.venv/bin/python -m modbus_simulator \
  --profile ../config/devices/amc72l-bench.yaml --behavior normal
```

The first line it prints is the PTY path. Set a device's **Transport = RTU** and **Port** to that
path, or set **Transport = Simulator** to have the poller spawn the simulator in-process.

Behaviours: `normal`, `load_steps`, `fault_stuck`, `fault_silent`, `fault_garbage`,
`fault_scaling`.

## Tests

```bash
cd poller
../.venv/bin/python -m pytest tests -q
../.venv/bin/ruff check .
```

The end-to-end tests start the simulator on a PTY and read it through a real Modbus client, so
they cover framing, CRC, decoding and scaling together.

## Layout

```text
src/modbus_poller/
├── config.py      devices + tags from Postgres, reloaded every 30 s
├── bus.py         contiguous block planning, serialized reads, FC03/FC04
├── registers.py   uint16 / int16 / uint32, word order, byte part
├── scaling.py     safe `ast` evaluation of scale expressions
├── quality.py     GOOD / STALE / OFFLINE / BAD, backoff
├── writer.py      Postgres batches, Redis last values, pub/sub
├── poller.py      the loop
└── api.py         health, test-read, scan, simulator behaviour

src/modbus_simulator/
├── responder.py   hand-rolled RTU responder (deterministic fault injection)
├── values.py      realistic register values
└── server.py      PTY-backed SimDevice
```
