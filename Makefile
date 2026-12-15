SHELL := /bin/bash
PY := .venv/bin/python
POLLER_ENV := PYTHONPATH=poller/src
ARGS ?=

.PHONY: help infra up down setup dev build migrate seed poller sim test check lint clean prod-up prod-down prod-migrate

help:
	@echo "Web Monitoring — dev commands"
	@echo "  make infra      start Postgres + Redis (Docker)"
	@echo "  make up         alias for infra"
	@echo "  make down       stop Postgres + Redis"
	@echo "  make setup      create .venv and install Python deps"
	@echo "  make migrate    run Laravel Go migrations"
	@echo "  make seed       seed users + devices/tags from config/devices/*.yaml"
	@echo "  make dev        app server + queue + scheduler + Vite (hot reload)"
	@echo "  make poller     run the Modbus poller (host; owns the USB serial port)"
	@echo "  make sim        run a standalone simulator (prints its PTY port)"
	@echo "  make test       Go tests + Python tests"
	@echo "  make check      typecheck + lint frontend"
	@echo "  make lint       gofmt + go vet + ruff"
	@echo "  make prod-up    build + start the production stack (docker-compose.prod.yml)"
	@echo "  make prod-migrate  run migrations in the production app container"

infra:
	docker compose up -d postgres redis
	@echo "waiting for Postgres..."
	@until docker compose exec -T postgres pg_isready -U postgres -d monitoring >/dev/null 2>&1; do sleep 1; done
	@echo "ready: Postgres :5432, Redis :6379"

up: infra

down:
	docker compose down

setup:
	python3 -m venv --clear .venv
	$(PY) -m pip install -q -U pip
	$(PY) -m pip install -q -r poller/requirements-dev.txt
	npm install

migrate:
	laravel migrate --force

seed:
	laravel db:seed
	laravel devices:seed

dev:
	npm run dev

build:
	npm run build && go build -o bin/monitoring .

poller:
	cd poller && $(POLLER_ENV) ../$(PY) -m modbus_poller

sim:
	cd poller && $(POLLER_ENV) ../$(PY) -m modbus_simulator --profile ../config/devices/amc72l-bench.yaml $(ARGS)
test:
	go test ./...
	cd poller && ../$(PY) -m pytest tests -q

check:
	npm run types:check
	npm run check

lint:
	@test -z "$(shell gofmt -l . | grep -v node_modules)" || (echo "gofmt:"; gofmt -l .; exit 1)
	go vet ./...
	cd poller && ../$(PY) -m ruff check .
	cd poller && ../$(PY) -m ruff format --check .

prod-up:
	docker compose -f docker-compose.prod.yml up -d --build

prod-down:
	docker compose -f docker-compose.prod.yml down

prod-migrate:
	docker compose -f docker-compose.prod.yml exec app ./monitoring migrate --force
	docker compose -f docker-compose.prod.yml exec app ./monitoring devices:seed

clean:
	rm -rf bin public/build poller/.pytest_cache
	find poller -name __pycache__ -type d -prune -exec rm -rf {} +
