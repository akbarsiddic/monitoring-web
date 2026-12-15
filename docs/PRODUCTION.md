# Production deployment

The web app, Postgres and Redis run in Docker. The **poller runs on the host** whenever the
RS485 adapter is a USB device: Docker on macOS cannot pass USB serial through to a container,
and the poller must own the serial port exclusively.

```
        host                          docker compose
 ┌───────────────┐            ┌──────────────────────────────┐
 │ poller        │──:5432────►│ postgres                     │
 │ (serial port) │──:6379────►│ redis                        │
 │  :8001 ◄──────┼────────────┤ app :8000 (proxy, queue,     │
 └───────────────┘            │      scheduler)              │
                              └──────────────────────────────┘
```

## 1. Prepare the environment

```bash
cp .env.production.example .env
```

Fill in:

| Variable | Why |
| --- | --- |
| `APP_KEY` | `laravel key:generate --force` — back it up, it encrypts cookies and sessions |
| `APP_URL` | The exact scheme + host users browse (e.g. `https://monitoring.lan`). This is also the only trusted Host |
| `POSTGRES_PASSWORD` | Used by both Postgres and the app's `DATABASE_URL` |
| `APP_PORT` | Host port to publish (behind a reverse proxy, bind it to loopback) |
| `SAMPLE_RETENTION_DAYS` | Raw samples older than this are pruned nightly (default 7) |
| `POLLER_API_PORT` | Where the poller's HTTP API listens (default 8001) |

## 2. Start the stack

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml exec app ./monitoring migrate --force
docker compose -f docker-compose.prod.yml exec app ./monitoring db:seed
docker compose -f docker-compose.prod.yml exec app ./monitoring devices:seed
```

`db:seed` creates the demo accounts (`admin@example.com` / `password`). **Change or delete
them** before exposing the app.

Health: `curl -fsS $APP_URL/up` and `curl -fsS $APP_URL/api/health`.

Compose runs three processes from the same image:

| Service | Command | Purpose |
| --- | --- | --- |
| `app` | `serve` | HTTP, sessions, UI, series API |
| `queue` | `queue:work` | queued work (notifications) |
| `scheduler` | `schedule:work` | alarm engine every 5 s, sample retention nightly |

## 3. Run the poller on the host

```bash
python3 -m venv .venv
.venv/bin/pip install -r poller/requirements.txt

cd poller
DATABASE_URL="postgres://postgres:$POSTGRES_PASSWORD@127.0.0.1:5432/monitoring" \
REDIS_URL="redis://127.0.0.1:6379" \
PYTHONPATH=src \
../.venv/bin/python -m modbus_poller --api-port 8001
```

Operate it under launchd, systemd, or `supervisord` so it restarts:

```ini
# /etc/systemd/system/modbus-poller.service
[Unit]
Description=Web Monitoring Modbus poller
After=network-online.target

[Service]
WorkingDirectory=/opt/monitoring/poller
Environment=DATABASE_URL=postgres://postgres:secret@127.0.0.1:5432/monitoring
Environment=REDIS_URL=redis://127.0.0.1:6379
Environment=PYTHONPATH=src
ExecStart=/opt/monitoring/.venv/bin/python -m modbus_poller --api-port 8001
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

`devices:seed` owns the register map (`tags`) and device identity. The UI owns `transport`,
`connection`, `poll_interval_ms` and `enabled` once a device row exists, so re-seeding never
clobbers a device you configured from the browser.

**Linux alternative:** if the adapter appears at a stable `/dev/ttyUSB0`, the optional
`poller` service in `docker-compose.prod.yml` can run it with the device mapped in:

```bash
SERIAL_PORT=/dev/ttyUSB0 docker compose -f docker-compose.prod.yml --profile poller up -d poller
```

## 4. Reverse proxy and TLS

Put Caddy or nginx in front of `app`; the app trusts only `APP_URL`'s host, so set it to the
public hostname and forward the original `Host` header.

```caddyfile
monitoring.lan {
    reverse_proxy 127.0.0.1:8000
}
```

## 5. Backups

Config lives in Postgres. Raw samples are regenerable from the bus.

```bash
# Nightly config-only dump
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U postgres -d monitoring -T 'samples' | gzip > backup-$(date +%F).sql.gz
```

Restore with `gunzip -c backup.sql.gz | docker compose ... exec -T postgres psql -U postgres -d monitoring`.

## 6. Upgrade

```bash
docker compose -f docker-compose.prod.yml pull        # or rebuild: up -d --build
docker compose -f docker-compose.prod.yml exec app ./monitoring migrate --force
docker compose -f docker-compose.prod.yml up -d
```

Migrations are forward-only. Never edit a migration that has already run in production.

## Capacity notes

- One poller per serial port. A second bus means a second poller process on another port and
  another RS485 adapter.
- Default 2 s poll interval at 9600 baud was derived from RTU framing time for a ~10-device
  bus. At 19200 baud, or with fewer/smaller register blocks, 1 s fits.
- Raw retention 7 days at 48 tags × 2 s ≈ 36 M rows/week; the nightly prune keeps this bounded.
