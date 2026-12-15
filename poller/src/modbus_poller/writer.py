"""Batch Postgres sample writes and Redis last-value / status / pub-sub."""

import json
from datetime import datetime, timezone

BATCH_SIZE = 500


def utc_now():
    return datetime.now(timezone.utc)


def iso_ts(dt=None):
    dt = dt or utc_now()
    return dt.isoformat(timespec="milliseconds").replace("+00:00", "Z")


class Writer:
    def __init__(self, redis_client, pg_conn):
        self.redis = redis_client
        self.pg = pg_conn
        self._buffer = []

    def add_sample(self, ts, tag_id, value, status):
        self._buffer.append((ts, tag_id, float(value), int(status)))
        if len(self._buffer) >= BATCH_SIZE:
            self.flush()

    def flush(self):
        if not self._buffer:
            return
        rows = self._buffer
        self._buffer = []
        with self.pg.cursor() as cur:
            cur.executemany(
                "INSERT INTO samples (ts, tag_id, value, status) "
                "VALUES (%s, %s, %s, %s)",
                rows,
            )
        self.pg.commit()

    def write_live(self, device_id, tag_key, value, status, ts):
        payload = json.dumps({"v": value, "s": status, "ts": ts})
        self.redis.hset(f"dev:live:{device_id}", tag_key, payload)

    def write_device_status(self, device_id, status, last_seen, reason):
        self.redis.hset(
            f"dev:status:{device_id}",
            mapping={"status": status, "last_seen": last_seen or "", "reason": reason or ""},
        )

    def publish_live(self, device_id, tags, ts):
        self.redis.publish(
            "live", json.dumps({"device_id": device_id, "tags": tags, "ts": ts})
        )

    def write_device_row(self, device_id, status, last_seen):
        with self.pg.cursor() as cur:
            cur.execute(
                "UPDATE devices SET status = %s, last_seen_at = %s, updated_at = now() "
                "WHERE id = %s",
                (status, last_seen or None, device_id),
            )
        self.pg.commit()

    def publish_status(self, device_id, status, reason, at):
        self.redis.publish(
            "status",
            json.dumps(
                {"device_id": device_id, "status": status, "reason": reason, "at": at}
            ),
        )
