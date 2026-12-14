"""Web Monitoring poller entry point."""

import argparse
import os
import signal
import threading
import time

import psycopg
import redis

from .api import create_app, serve_in_thread
from .bus import BusLock
from .config import DEFAULT_DATABASE_URL, ConfigStore
from .poller import Poller
from .writer import Writer

DEFAULT_REDIS_URL = "redis://127.0.0.1:6379"
DEFAULT_API_PORT = 8001


def parse_args(argv=None):
    parser = argparse.ArgumentParser(prog="modbus_poller")
    parser.add_argument("--database-url", default=None)
    parser.add_argument("--redis-url", default=None)
    parser.add_argument("--api-host", default="127.0.0.1")
    parser.add_argument("--api-port", type=int, default=None)
    parser.add_argument(
        "--fallbacks",
        default=None,
        help="optional YAML file of (device_key, tag_key) -> fallback raw values",
    )
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    database_url = args.database_url or os.environ.get(
        "DATABASE_URL", DEFAULT_DATABASE_URL
    )
    redis_url = args.redis_url or os.environ.get("REDIS_URL", DEFAULT_REDIS_URL)
    api_port = args.api_port or int(os.environ.get("POLLER_API_PORT", DEFAULT_API_PORT))

    config = ConfigStore(database_url, fallbacks_path=args.fallbacks)
    redis_client = redis.Redis.from_url(redis_url, decode_responses=True)
    pg = psycopg.connect(database_url, connect_timeout=5)
    writer = Writer(redis_client, pg)
    bus_lock = BusLock()
    poller = Poller(config, writer, bus_lock)
    poller.start()

    app = create_app(config, poller, bus_lock, redis_client, database_url)
    stop_event = threading.Event()
    serve_in_thread(app, args.api_host, api_port, stop_event)

    def _shutdown(_signum, _frame):
        stop_event.set()

    signal.signal(signal.SIGINT, _shutdown)
    signal.signal(signal.SIGTERM, _shutdown)

    try:
        while not stop_event.is_set():
            time.sleep(0.2)
    finally:
        poller.stop()
        try:
            writer.flush()
        except Exception:  # noqa: BLE001
            pass
        try:
            pg.close()
        except Exception:  # noqa: BLE001
            pass
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
