# Frontend type decisions (CONTRACT §9 reconciliation)

Append-only record of how the frontend interpreted ambiguous CONTRACT §9
shapes. The orchestrator / backend-builder should reconcile these with the Go
handlers.

- **Shared auth user** — read from `usePage().props.auth.user`, typed
  `{ id, name, email, role } | null` with `role` ∈ `viewer | operator | engineer | admin`.
  The Go `share()` should publish `inertia.Props{"auth.user": models.CurrentUser(r)}`.
  App name is `props.name`; session flash is `props.status`.
- **Devices/Show `live` prop** — typed as the full `LiveSnapshot`
  (`{ devices: { "<device key>": { status, last_seen, tags } } }`), identical to
  `/api/live`. The Show page reads `live.devices[device.key]`.
- **Series `from` / `to` query params** — sent as epoch **milliseconds** (numbers),
  matching the `SeriesPoint` `[epochMs, value]` encoding. `tags` is a comma-separated
  list of tag ids; `agg` ∈ `auto | raw | 1m | 1h`; `format` ∈ `json | csv`.
- **test-read response** — interpreted as `{ tags: { "<tag key>": { raw, scaled, status, reason } } }`.
  `raw`/`scaled` may be `null`; `status` is a `SampleStatus`; `reason` is `string | null`.
- **scan response** — `{ found: number[] }` (unit ids).
- **ack / silence** — issued as Inertia `POST` (`<Link method="post">`) to
  `/alarms/{id}/ack` and `/alarms/{id}/silence`, expecting a redirect back to `/alarms`.
- **Dashboard 5-minute sparkline** — not present in CONTRACT dashboard props
  (`{ devices, alarms }`), so `useLive` accumulates `/api/live` GOOD values into a
  client-side rolling 5-minute buffer keyed `"<deviceKey>:<tagKey>"`.
- **Energy/kWh summary (History)** — computed client-side: a tag is an energy counter
  when its `unit` matches `/wh$/i` (Wh, kWh, MWh…). The summary shows `last − first`
  non-null value over the selected range per such tag.
- **Tag editor (Devices/Edit)** — no tag endpoint exists in CONTRACT §4, so tag edits
  are submitted inside the device `PATCH`/`POST` payload as a `tags` array
  (`{ id?, key, name, unit, decimals, min, max, register, reg_type, word_order, part,
  scale, interval_ms, display_group, sort, hidden }`). Backend should reconcile.
- **Add device** — links to `/devices/create`; the backend should render `Devices/Edit`
  with `device: null` there. In create mode the page `POST`s to `/devices`; in edit mode
  it `PATCH`es `/devices/{id}`.
- **User role change** — submitted as `PATCH /users/{id}` with body `{ role }`
  (no route exists in CONTRACT §4; backend should add it).
- **Tariff save** — submitted as `POST /settings` with body
  `{ name, price_per_kwh, currency }` (no route exists in CONTRACT §4; backend should add it).
- **Nav gating** — follows the deliverable: Users/Audit Logs → `admin`;
  Devices/Simulator/Settings → `engineer` or `admin`. (CONTRACT §7 lists settings under
  admin; the deliverable explicitly groups it with engineer — kept the deliverable.)
