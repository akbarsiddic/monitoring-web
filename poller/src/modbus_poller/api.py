"""Small aiohttp HTTP API for health, test-read, scan, and sim behavior."""

import asyncio
import threading

from aiohttp import web
from pymodbus.client import ModbusSerialClient
from pymodbus.exceptions import ModbusIOException
from pymodbus.framer import FramerType
from pymodbus.pdu import ExceptionResponse

import psycopg

from .poller import auto_detect_port


def _check_db(database_url):
    try:
        with psycopg.connect(database_url, connect_timeout=3) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
                cur.fetchone()
        return True
    except Exception:  # noqa: BLE001
        return False


def _check_redis(redis_client):
    try:
        return bool(redis_client.ping())
    except Exception:  # noqa: BLE001
        return False


async def health(request):
    app = request.app
    db_ok = await asyncio.get_event_loop().run_in_executor(
        None, _check_db, app["database_url"]
    )
    redis_ok = _check_redis(app["redis"])
    ok = db_ok and redis_ok
    return web.json_response({"ok": ok, "db": db_ok, "redis": redis_ok, "poller": "running"})


async def test_read(request):
    app = request.app
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        raise web.HTTPBadRequest(text="invalid JSON body")
    device_key = body.get("device_key")
    if not device_key:
        raise web.HTTPBadRequest(text="missing device_key")

    def _run():
        return app["poller"].test_read(device_key)

    try:
        result = await asyncio.get_event_loop().run_in_executor(None, _run)
    except Exception as exc:  # noqa: BLE001
        return web.json_response({"error": str(exc)}, status=502)
    if result is None:
        return web.json_response({"error": "unknown device"}, status=404)
    return web.json_response({"device_key": device_key, "tags": result})


async def scan(request):
    app = request.app
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        raise web.HTTPBadRequest(text="invalid JSON body")
    port = body.get("port") or auto_detect_port()
    if not port:
        raise web.HTTPBadRequest(text="no serial port provided or detected")

    baud = int(body.get("baud", 9600))
    bytesize = int(body.get("bytesize", 8))
    parity = body.get("parity", "N")
    stopbits = int(body.get("stopbits", 1))

    def _run():
        return _probe_units(app["bus_lock"], port, baud, bytesize, parity, stopbits)

    found = await asyncio.get_event_loop().run_in_executor(None, _run)
    return web.json_response({"found": found})


def _probe_units(bus_lock, port, baud, bytesize, parity, stopbits):
    client = ModbusSerialClient(
        port,
        framer=FramerType.RTU,
        baudrate=baud,
        bytesize=bytesize,
        parity=parity,
        stopbits=stopbits,
        timeout=0.08,
        retries=0,
    )
    found = []
    try:
        with bus_lock:
            if not client.connect():
                return found
            for unit_id in range(1, 248):
                result = client.read_holding_registers(0, count=1, slave=unit_id)
                if isinstance(result, (ModbusIOException, ExceptionResponse)):
                    continue
                if getattr(result, "isError", lambda: False)():
                    continue
                found.append(unit_id)
    finally:
        try:
            client.close()
        except Exception:  # noqa: BLE001
            pass
    return found


async def sim_behavior(request):
    app = request.app
    device_key = request.match_info["device_key"]
    try:
        body = await request.json()
    except Exception:  # noqa: BLE001
        raise web.HTTPBadRequest(text="invalid JSON body")
    behavior = body.get("behavior")
    if behavior not in _BEHAVIORS:
        raise web.HTTPBadRequest(text=f"behavior must be one of {_BEHAVIORS}")
    app["poller"].set_sim_behavior(device_key, behavior)
    return web.json_response({"ok": True, "device_key": device_key, "behavior": behavior})


_BEHAVIORS = [
    "normal",
    "load_steps",
    "fault_stuck",
    "fault_silent",
    "fault_garbage",
    "fault_scaling",
]


def create_app(config, poller, bus_lock, redis_client, database_url):
    app = web.Application()
    app["config"] = config
    app["poller"] = poller
    app["bus_lock"] = bus_lock
    app["redis"] = redis_client
    app["database_url"] = database_url
    app.router.add_get("/health", health)
    app.router.add_post("/test-read", test_read)
    app.router.add_post("/scan", scan)
    app.router.add_post("/sim/{device_key}/behavior", sim_behavior)
    return app


def serve_in_thread(app, host, port, stop_event):
    """Run the aiohttp app in a background thread until ``stop_event`` fires."""

    def _run():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        runner = web.AppRunner(app)
        loop.run_until_complete(runner.setup())
        site = web.TCPSite(runner, host, port)
        loop.run_until_complete(site.start())
        try:
            while not stop_event.is_set():
                loop.run_until_complete(asyncio.sleep(0.1))
        finally:
            loop.run_until_complete(runner.cleanup())
            loop.close()

    thread = threading.Thread(target=_run, daemon=True)
    thread.start()
    return thread
