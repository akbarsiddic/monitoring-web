# Security policy

## Reporting a vulnerability

Open a private security advisory on this repository (Security → Advisories → New draft
security advisory), or email the maintainer. Please do not open a public issue for a
vulnerability.

## Design posture

This application is **read-only by design**. The Modbus poller contains no write code path:
there is no FC05/06/15/16 (write coil, write register) anywhere in `poller/`. Monitoring
traffic may not be able to actuate plant equipment, and that property is enforced in code.

| Area | Measure |
| --- | --- |
| Authentication | Session based, bcrypt hashes, CSRF on every mutating request, login limited to 5 attempts/minute per email + IP, session ID regenerated on login |
| Authorization | Four roles (viewer, operator, engineer, admin) enforced with `auth.Authorize` policies in handlers — not only in the UI. Viewer writes return 403 |
| Host header | Only the host in `APP_URL` (and its subdomains) is answered in production; everything else is 400 |
| Secrets | `.env` is git-ignored. Never commit `APP_KEY`, database passwords, or channel credentials |
| Database | All queries parameterised (`?` placeholders). User-supplied sort/column names are allow-listed before they reach a query |
| Serial bus | The poller opens only known USB-serial adapters (VID 0x1A86/0x0403/0x10C4 or a matching device name), never a random `/dev/cu.*` |
| Audit | Every device/tag rule mutation is recorded in `audit_logs` with before/after JSON |

## Deployment checklist

1. `APP_ENV=production`, `APP_DEBUG=false` (a debug error page leaks source and config).
2. `APP_KEY` generated with `laravel key:generate` and backed up — rotating it without
   `APP_PREVIOUS_KEYS` invalidates every session and any encrypted column.
3. `APP_URL` set to the real hostname; use HTTPS (a reverse proxy with a real certificate).
4. Strong `POSTGRES_PASSWORD`; Postgres and Redis not published on a public interface.
5. Poller API (`127.0.0.1:8001`) bound to loopback only — it can trigger Modbus reads.
6. Change every seeded account password (`admin@example.com` etc. ship as `password`).
7. Keep `SAMPLE_RETENTION_DAYS` set so the database does not grow without bound.

## Known limitations

- The poller API has no authentication of its own: it is loopback-only by design, so treat
  host access as privileged.
- Notifications (email/Telegram/webhook) are configured but a channel's credentials are the
  operator's responsibility; in-app alarms work without any channel.
- No multi-tenancy: every signed-in user sees every device.
