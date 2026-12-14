SHELL := /bin/bash
PY := .venv/bin

.PHONY: help infra up down dev build migrate seed poller sim test clean

help:
	@echo "Web Monitoring — dev commands"
	@echo "  make infra      start Postgres + Redis (Docker)"
	@echo "  make up         alias for infra"
	@echo "  make down       stop Postgres + Redis"
	@echo "  make migrate    run Laravel Go migrations"
	@echo "  make seed       seed users + devices/tags from config/devices"
	@echo "  make dev        run app server (hot reload) + vite"
	@echo "  make poller     run the Modbus poller (host, USB serial)"
	@echo "  make sim        run the Modbus simulator (PTY)"
	@echo "  make test       run Go + Python tests"

infra:
	docker compose up -d postgres redis
	@echo "waiting for Postgres..."
	@until docker compose exec -T postgres pg_isready -U postgres -d monitoring >/dev/null 2>&1; do sleep 1; done

up: infra

down:
	docker compose down

migrate:
	laravel migrate --force

seed:
	laravel db:seed

dev:
	npm run dev

build:
	npm run build && go build -o bin/monitoring .

poller:
	$(PY)/python -m modbus_poller

sim:
	$(PY)/python -m modbus_simulator

test:
	go test ./...
	cd poller && $(PY)/python -m pytest -q

clean:
	rm -rf bin public/build .venv poller/.venv
