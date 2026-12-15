# Demo script — verification

Every step below was executed against this build. Run them in order; each check is observable in
the UI or with the `psql`/`redis-cli` one-liners.

## 0. Bring the stack up

```bash
make setup          # once: .venv + Python deps + npm install
make up             # Postgres + Redis
make migrate
make seed           # 4 users, 2 devices, 35 tags
make dev            # app + queue + scheduler + Vite  (terminal 1)
```

Log in at http://localhost:8000 as `admin@example.com` / `password`.

## 1. Virtual devices → live values

The seeded devices are `transport: rtu` (correct for tomorrow's hardware) with no port, so they
report **stale / "no serial port"** until they have a data source. Switch them to the built-in
simulator once, on **Devices → edit → Transport = sim → Save** for both devices.

```bash
make poller         # terminal 2
```

**Expect:** both cards flip **Online** within ~2 s. `Voltage A-N ≈ 227.8 V`,
`Frequency ≈ 50.0 Hz`, `Import energy ≈ 12,345 kWh`, `Temperature ≈ 26.6 °C`,
`Relative humidity ≈ 45.6 %`. The device page shows per-tag sparklines and the three-phase summary.

## 2. Fault injection → offline detection

**Simulator** page → `Panel A — Incoming` → `fault_silent`.

**Expect:** within ~6 s the card shows **Stale**, then **Offline** after 3 consecutive timeouts.
One alarm is raised (critical), the reason is the Modbus timeout text, and *Ambient humidity stays
Online* — one dead slave does not stall the bus.

```bash
docker compose exec -T postgres psql -U postgres -d monitoring \
  -c "select key,status from devices; select id,state,severity from alarms;"
```

Set it back to `normal` → **Online** again and the alarm row flips to `cleared` (history kept).

## 3. Stuck value

Simulator → `fault_stuck`. History shows a flat line while the quality badge stays **Good** — the
"reassuring failure" case: the value is valid but not moving.

## 4. Poller crash → STALE, then recovery

Kill `make poller` (Ctrl+C). After 2 intervals the values turn **STALE** and render as `—` with an
amber badge — never `0`. Restart `make poller` → recovers with no duplicate samples.

## 5. History and export

**History** → pick `Voltage A-N` and `Frequency` → range `1h` → chart renders (one `/api/series`
request per selection) → **Export CSV** downloads the same points.

## 6. Real AMC72L + humidity sensor (tomorrow)

1. Plug the USB-RS485 adapter in. `ls /dev/cu.*` should show `usbserial` / `wchusbserial` /
   `SLAB_USBtoUART`.
2. Read the meter's **communication address** and **baud** off its front panel (AMC72L default:
   address 1, 9600 8N1). If they differ, edit `config/devices/amc72l-bench.yaml` and `make seed`,
   or change them in the UI.
3. **Devices → edit** → Transport `rtu`, Port **empty** (the poller auto-detects the adapter).
4. `make poller`, then **Devices → Panel A → test read**.
5. Compare against the meter's display: `Voltage A-N`, `Frequency`, `Active power total`,
   `Import energy` (expect ±0.1 on V and Hz).

If `test read` shows plausible-looking but wrong values, the register offset is off by one — that
is the classic vendor-datasheet bug and exactly what test read is for. Every register, scale
expression, unit id and baud is editable per tag in **Devices → edit**.

## 7. Roles

Log out and sign in as `viewer@example.com` → no Devices/Simulator/Settings/Users/Audit nav.
`operator@example.com` → can acknowledge alarms. `engineer@example.com` → full device editing.
All passwords are `password`.
