# Contributing

Thanks for taking a look. This is a small, deliberate codebase — the rules below are what keeps it
that way.

## Getting set up

```bash
make setup     # .venv + Python deps + npm install
make up        # Postgres + Redis
make migrate
make seed
make dev       # app + queue + scheduler + Vite
make poller    # terminal 2
```

No hardware needed: set a device's **Transport** to `Simulator` on its edit page, or
`make sim` for a standalone PTY-backed slave.

## Before you open a pull request

```bash
make test                 # go test ./... && pytest
make check                # tsc --noEmit && vp check
cd poller && ruff check . # Python lint
gofmt -l .                # must print nothing
```

CI runs the same gates. A pull request that does not pass them will not be reviewed.

## What a good change looks like

- **One concern per commit.** A bug fix and a refactor belong in different commits.
- **Tests for behaviour, not for coverage.** New parsing, scaling, alarm or API behaviour gets a
  test that would fail without the change.
- **No commented-out code, no TODOs without an issue.** Delete it or file it.
- **Comments explain *why*, never *what*.** If a comment restates the line below it, remove it. If
  it records a real constraint, try to encode that constraint as a type, an assertion or a test
  first.
- **Match the neighbours.** Read the adjacent handler, job or page before inventing a second way
  to do the same thing.

## Project layout

| Path | Owns |
| --- | --- |
| `handlers/`, `routes/`, `actions/` | HTTP surface, request validation, domain operations |
| `models/`, `database/migrations/` | schema and data access |
| `commands/`, `jobs/`, `listeners/` | background work and the scheduler |
| `resources/js/` | Inertia pages, components, design tokens |
| `poller/` | the Python Modbus poller and simulator |
| `config/devices/*.yaml` | device register maps (the seed format) |
| `docs/CONTRACT.md` | schema, Redis keys, HTTP surface, prop shapes |

When the contract and the code disagree, the migrations win — and the contract should be fixed in
the same pull request.

## Domain rules that are not negotiable

1. **The application never writes to a device.** No FC05/06/15/16. Monitoring only.
2. **Never present a fake value.** A missing, stale or invalid reading renders as `—` with a
   reason, never as `0`.
3. **Units and decimals come from tag configuration**, never from code.
4. **The serial port has exactly one owner.** One poller process per port.

## Reporting bugs

Use the issue template. The most useful bug report includes the device profile YAML, the
`test read` output, and what the device's own display shows.

## Security

Do not open a public issue for a vulnerability — see [SECURITY.md](SECURITY.md).
