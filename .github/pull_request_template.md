## What and why

<!-- What changes, and the problem it solves. Link the issue if there is one. -->

## How it was verified

<!-- Commands run, and what you observed. "Tests pass" is not verification of behaviour. -->

- [ ] `make test`
- [ ] `make check`
- [ ] `cd poller && ruff check .`
- [ ] `gofmt -l .` prints nothing

## Checklist

- [ ] No writes to a device were introduced (no FC05/06/15/16).
- [ ] Missing or invalid data still renders as `—`, never `0`.
- [ ] No new comments that restate the code.
- [ ] `docs/CONTRACT.md` updated if the schema, Redis keys, HTTP surface or props changed.
