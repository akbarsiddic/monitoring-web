"""Load device + tag configuration from PostgreSQL.

Devices and tags are read from the ``devices`` and ``tags`` tables (enabled
devices only). The config is reloaded every 30 seconds so UI edits are picked
up without a poller restart.
"""

import os
import threading
import time

import psycopg

DEFAULT_DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:5432/monitoring"
RELOAD_SECONDS = 30

DEVICE_COLUMNS = [
    "id",
    "key",
    "name",
    "driver",
    "transport",
    "connection",
    "poll_interval_ms",
    "enabled",
]

TAG_COLUMNS = [
    "id",
    "device_id",
    "key",
    "name",
    "unit",
    "decimals",
    "min",
    "max",
    "register",
    "reg_type",
    "word_order",
    "part",
    "scale",
    "interval_ms",
    "display_group",
    "sort",
    "hidden",
]


class DeviceConfig:
    def __init__(self, row, tags):
        self.id = row["id"]
        self.key = row["key"]
        self.name = row["name"]
        self.driver = row["driver"]
        self.transport = row["transport"]
        self.connection = row["connection"] or {}
        self.poll_interval_ms = int(row["poll_interval_ms"] or 2000)
        self.enabled = bool(row["enabled"])
        self.tags = tags

    def tag_by_key(self):
        return {t.key: t for t in self.tags}


class TagConfig:
    def __init__(self, row):
        self.id = row["id"]
        self.device_id = row["device_id"]
        self.key = row["key"]
        self.name = row["name"]
        self.unit = row["unit"] or ""
        self.decimals = int(row["decimals"] or 1)
        self.min = row["min"]
        self.max = row["max"]
        self.register = int(row["register"])
        self.reg_type = (row["reg_type"] or "uint16").lower()
        self.word_order = (row["word_order"] or "high_first").lower()
        self.part = row["part"]
        self.scale = row["scale"] if row["scale"] is not None else "1"
        self.interval_ms = int(row["interval_ms"] or 0)
        self.display_group = row["display_group"] or "default"
        self.sort = int(row["sort"] or 0)
        self.hidden = bool(row["hidden"])
        self.fallback = _as_float(row.get("fallback"))


def _as_float(value):
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _discover_fallbacks_path():
    for candidate in ("poller/fallbacks.yaml", "fallbacks.yaml"):
        if os.path.exists(candidate):
            return candidate
    return None


class ConfigStore:
    def __init__(self, database_url=None, fallbacks_path=None):
        self.database_url = database_url or os.environ.get(
            "DATABASE_URL", DEFAULT_DATABASE_URL
        )
        self.fallbacks_path = fallbacks_path or _discover_fallbacks_path()
        self._lock = threading.Lock()
        self._devices = []
        # monotonic() starts near zero on macOS, not at boot: "never loaded"
        # must be -inf or the first refresh throttles itself out.
        self._last_load = float("-inf")
        self._fallbacks = {}
        self.load_fallbacks()

    def load_fallbacks(self):
        """Optional (device_key, tag_key) -> fallback overrides.

        Bridges the gap until the ``tags`` table carries a ``fallback`` column;
        when the column exists it takes precedence.
        """
        path = self.fallbacks_path
        if not path or not os.path.exists(path):
            return
        try:
            import yaml  # optional; profiles use it too
        except ImportError:
            return
        try:
            with open(path, "r", encoding="utf-8") as fh:
                data = yaml.safe_load(fh) or {}
        except Exception:  # noqa: BLE001 - a broken override file must not crash
            return
        for device_key, tags in (data or {}).items():
            for tag_key, value in (tags or {}).items():
                self._fallbacks[(device_key, tag_key)] = _as_float(value)

    def refresh(self, force=False):
        now = time.monotonic()
        if not force and now - self._last_load < RELOAD_SECONDS:
            return
        devices = load_devices(self.database_url, self._fallbacks)
        with self._lock:
            self._devices = devices
            self._last_load = now
        return devices

    def get_devices(self):
        with self._lock:
            return list(self._devices)

    def get_device(self, key):
        with self._lock:
            for device in self._devices:
                if device.key == key:
                    return device
        return None


def load_devices(database_url, fallbacks=None):
    fallbacks = fallbacks or {}
    with psycopg.connect(database_url, connect_timeout=5) as conn:
        tag_cols = _tag_columns(conn)
        devices = _load_devices(conn)
        tags_by_device = _load_tags(conn, tag_cols)

    result = []
    for row in devices:
        tags = [
            TagConfig(t)
            for t in tags_by_device.get(row["id"], [])
            if t["device_id"] == row["id"]
        ]
        for tag in tags:
            if tag.fallback is None:
                tag.fallback = fallbacks.get((row["key"], tag.key))
        result.append(DeviceConfig(row, tags))
    return result


def _load_devices(conn):
    cols = ", ".join(DEVICE_COLUMNS)
    with conn.cursor() as cur:
        cur.execute(f"SELECT {cols} FROM devices WHERE enabled = TRUE ORDER BY id")
        return [dict(zip(DEVICE_COLUMNS, row)) for row in cur.fetchall()]


def _tag_columns(conn):
    cols = list(TAG_COLUMNS)
    with conn.cursor() as cur:
        cur.execute(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_name = 'tags' AND column_name = 'fallback'"
        )
        if cur.fetchone():
            cols.append("fallback")
    return cols


def _load_tags(conn, columns):
    cols = ", ".join(columns)
    with conn.cursor() as cur:
        cur.execute(f"SELECT {cols} FROM tags ORDER BY device_id, sort, id")
        rows = [dict(zip(columns, row)) for row in cur.fetchall()]

    by_device = {}
    for row in rows:
        by_device.setdefault(row["device_id"], []).append(row)
    return by_device
