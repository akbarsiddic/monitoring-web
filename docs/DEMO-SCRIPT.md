# Demo script — hardware verification

Run these in order. Every check is observable in the UI or the CLI. This is the "does it actually
work" list from the PRD (§14), adapted to the Laravel Go + Python stack.

## 0. Bring the stack up (no hardware)

```bash
make up
make migrate
make seed
make dev        # terminal 1
make sim        # terminal 2  (virtual AMC72L + humidity)
make poller     # terminal 3
```

Log in at http://localhost:8000 as `admin@example.com` / `password`.

## 1. Simulator → live values

Overview shows two device cards (`Panel A — Incoming`, `Ambient humidity`) that flip to **online**
within ~2 s, with live `Voltage A-N ≈ 227.8 V`, `Frequency ≈ 50.00 Hz`, `Temperature ≈ 25.6 °C`,
`Relative humidity ≈ 45.6 %`.

## 2. Fault injection → offline detection

Simulator → set `Panel A — Incoming` behavior to `fault_silent`. Within 3 timeouts the device goes
**offline**, the Overview shows the reason, one alarm is raised, and the bus keeps polling the
humidity device (it stays online).

Set behavior back to `normal` → recovers without duplicate samples.

## 3. Fault injection → stuck value

Set behavior to `fault_stuck`. History shows a flat line with `GOOD` quality. (A stuck-value alarm
is the "reassuring failure" case — the value is valid but not moving.)

## 4. Poller crash → STALE

Kill the poller (`Ctrl+C` in terminal 3). After 2 intervals every value turns **STALE** (shown as
`—` with an amber badge, never 0). Restart `make poller` → recovers cleanly.

## 5. Real AMC72L + humidity device

1. Plug the USB-RS485 adapter. `ls /dev/cu.*` should show `usbserial`/`wchusbserial`/`SLAB_USBtoUART`.
2. Confirm the meter's **Communication address** and **baud** on its front panel (default 1 / 9600)
   and update `config/devices/amc72l-bench.yaml` + `config/devices/humidity-bench.yaml` if they differ.
3. `make poller`, then **Devices → Panel A → test read**: compare `Voltage A-N`, `Frequency`,
   `Active power total`, `Import energy` against the meter's display (within ±0.1 on V and Hz).
4. History → select `Voltage A-N` + `Frequency`, range `1h`: expect ~1800 points/tag at 2 s
   interval; **Export CSV** should match.

## Acceptance

- `docker compose up`/`make up` from a clean machine → login → add simulator device → live values.
- `fault_silent` → OFFLINE within 3 timeouts, reason shown, one alarm, other devices unaffected.
- Kill poller → STALE everywhere; restart → recovery, no duplicate samples.
- Real meter `test-read` matches the front display; CSV export has ~1800 rows/tag/hour.
