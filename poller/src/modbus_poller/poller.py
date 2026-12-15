import threading
import time
from datetime import datetime, timezone

import serial.tools.list_ports
from pymodbus.client import ModbusSerialClient, ModbusTcpClient
from pymodbus.framer import FramerType

from modbus_simulator.server import sim_device_from_tags

from .bus import BusError, BusLock, build_blocks, read_registers
from .quality import BAD, GOOD, OFFLINE, STALE, DeviceState, status_name
from .registers import decode, register_count
from .scaling import ScalingError, evaluate
from .writer import Writer, iso_ts

_USB_VENDORS = {0x1A86, 0x0403, 0x10C4}
_DEFAULT_TIMEOUT_MS = 800

_USB_NAME_HINTS = ("usbserial", "wchusbserial", "usbmodem", "SLAB_USBtoUART")


def auto_detect_port():
    """Return the USB-RS485 adapter's ``/dev/cu.*`` path, or None.

    Only known USB-serial adapters qualify: guessing any ``/dev/cu.*`` can open
    a Bluetooth or debug console port instead of the bus.
    """
    candidates = [
        p
        for p in serial.tools.list_ports.comports()
        if (p.vid or 0) in _USB_VENDORS
        or any(h in p.device for h in _USB_NAME_HINTS)
    ]
    cu = [p.device for p in candidates if p.device.startswith("/dev/cu.")]
    devices = cu or [p.device for p in candidates]
    if len(devices) > 1:
        return None
    return devices[0] if devices else None


def _function_code(device):
    return 4 if int((device.connection or {}).get("fc", 3)) == 4 else 3


def _conn_timeout_ms(device):
    return (device.connection or {}).get("timeout_ms", _DEFAULT_TIMEOUT_MS)


def _naive_utc():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Poller:
    def __init__(self, config_store, writer, bus_lock=None):
        self.config = config_store
        self.writer = writer
        self.bus_lock = bus_lock or BusLock()
        self._clients = {}
        self._sims = {}
        self._sim_behavior = {}
        self._states = {}
        self._slow_due = {}
        self._raw_cache = {}
        self._last_value = {}
        self._last_status = {}
        self._stop = threading.Event()
        self._thread = None

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        self._thread = threading.Thread(target=self._loop, daemon=True)
        self._thread.start()

    def stop(self):
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=2.0)
        for _, client in self._clients.values():
            self._close_client(client)
        for sim in self._sims.values():
            sim.stop()

    def _loop(self):
        while not self._stop.is_set():
            try:
                self.config.refresh()
                for device in self.config.get_devices():
                    if self._stop.is_set():
                        break
                    try:
                        self._poll_device(device)
                    except Exception:  # noqa: BLE001 - never kill the loop
                        state = self._state_for(device)
                        state.on_failure(timeout=False)
            finally:
                try:
                    self.writer.flush()
                except Exception:  # noqa: BLE001
                    pass
            self._stop.wait(0.1)

    def _state_for(self, device):
        state = self._states.get(device.id)
        if state is None:
            state = DeviceState(device.poll_interval_ms)
            self._states[device.id] = state
        return state

    def _select_tags(self, device, now):
        fast = []
        slow = []
        due_map = self._slow_due.setdefault(device.id, {})
        for tag in device.tags:
            if tag.interval_ms <= 0:
                fast.append(tag)
            elif now >= due_map.get(tag.key, 0.0):
                slow.append(tag)
                due_map[tag.key] = now + tag.interval_ms / 1000.0
        return fast + slow

    def _conn_signature(self, device):
        conn = device.connection or {}
        return (
            device.transport,
            tuple(sorted(conn.items())),
        )

    def _get_client(self, device):
        cached = self._clients.get(device.id)
        signature = self._conn_signature(device)
        if cached and cached[0] == signature:
            return cached[1]
        if cached:
            self._close_client(cached[1])
        client, sim = self._make_client(device)
        self._clients[device.id] = (signature, client)
        if sim is not None:
            self._sims[device.key] = sim
        return client

    def _make_client(self, device):
        conn = device.connection or {}
        transport = device.transport
        timeout = _conn_timeout_ms(device) / 1000.0
        retries = int(conn.get("retries", 2))

        if transport == "sim":
            unit_id = int(conn.get("unit_id", 1))
            behavior = self._sim_behavior.get(device.key, "normal")
            sim = sim_device_from_tags(
                device.key,
                unit_id,
                device.tags,
                behavior=behavior,
                baud=int(conn.get("baud", 9600)),
            )
            sim.start()
            client = ModbusSerialClient(
                sim.client_port,
                framer=FramerType.RTU,
                baudrate=int(conn.get("baud", 9600)),
                timeout=timeout,
                retries=0,
            )
            return client, sim

        if transport == "rtu_over_tcp":
            client = ModbusTcpClient(
                conn.get("host", "127.0.0.1"),
                port=int(conn.get("port", 5020)),
                framer=FramerType.RTU,
                timeout=timeout,
                retries=retries,
            )
            return client, None

        port = conn.get("port") or auto_detect_port()
        if not port:
            return None, None
        client = ModbusSerialClient(
            port,
            framer=FramerType.RTU,
            baudrate=int(conn.get("baud", 9600)),
            bytesize=int(conn.get("bytesize", 8)),
            parity=conn.get("parity", "N"),
            stopbits=int(conn.get("stopbits", 1)),
            timeout=timeout,
            retries=retries,
        )
        return client, None

    @staticmethod
    def _close_client(client):
        try:
            client.close()
        except Exception:  # noqa: BLE001
            pass

    def _connect(self, client):
        if client is None:
            return False
        try:
            return bool(client.connect())
        except Exception:  # noqa: BLE001
            return False

    def _poll_device(self, device):
        state = self._state_for(device)
        now = time.monotonic()
        if not state.due(now):
            return
        tags = self._select_tags(device, now)
        if not tags:
            state.on_success(now)
            return
        blocks = build_blocks(tags)
        unit_id = int((device.connection or {}).get("unit_id", 1))
        fc = _function_code(device)

        client = self._get_client(device)
        if client is None or not self._connect(client):
            self._on_failure(device, state, now, timeout=True, reason="no serial port")
            return

        try:
            with self.bus_lock:
                registers = read_registers(client, unit_id, blocks, fc)
        except BusError as exc:
            self._on_failure(
                device, state, now, timeout=exc.kind == "timeout", reason=exc.message
            )
            return

        self._on_success(device, state, now, tags, registers)

    def _drop_client(self, device):
        # A re-plugged USB adapter is a new device node; the cached pyserial handle
        # still points at the old one and every read times out.
        if device.transport == "sim":
            return
        cached = self._clients.pop(device.id, None)
        if cached:
            self._close_client(cached[1])

    def _on_failure(self, device, state, now, timeout, reason):
        state.on_failure(timeout, now)
        self._drop_client(device)
        self._write_device_status(device, state, reason)
        self._mark_tags(device, state)

    def _on_success(self, device, state, now, tags, registers):
        state.on_success(now)
        results = self._compute(device, tags, registers)
        ts_iso = iso_ts()
        self._write_results(device, results, ts_iso)
        self._write_device_status(device, state, "")

    def _compute(self, device, tags, registers):
        raw_by_key = {}
        for tag in tags:
            regs = [
                registers.get(tag.register + i)
                for i in range(register_count(tag.reg_type))
            ]
            if any(v is None for v in regs):
                raw = None
            else:
                try:
                    raw = decode(tag.reg_type, tag.word_order, tag.part, regs)
                except ValueError:
                    raw = None
            raw_by_key[tag.key] = raw

        cache = self._raw_cache.setdefault(device.id, {})
        for key, value in raw_by_key.items():
            if value is not None:
                cache[key] = value

        fallbacks = {t.key: t.fallback for t in device.tags}
        raw_values = {}
        for t in device.tags:
            if t.key in raw_by_key:
                raw_values[t.key] = raw_by_key[t.key]
            else:
                raw_values[t.key] = cache.get(t.key)

        results = []
        for tag in tags:
            raw = raw_by_key.get(tag.key)
            value, status, reason = self._scale(tag, raw_values, fallbacks, raw)
            results.append((tag, raw, value, status, reason))
        return results

    def _scale(self, tag, raw_values, fallbacks, raw):
        if raw is None:
            raw = tag.fallback
            if raw is None:
                return None, BAD, "register read failed"
        try:
            factor = evaluate(tag.scale, raw_values, fallbacks)
            value = float(raw) * factor
        except ScalingError as exc:
            return None, BAD, f"scale failed: {exc}"
        except Exception as exc:  # noqa: BLE001 - overflow/domain errors
            return None, BAD, f"scale failed: {exc}"
        if tag.min is not None and value < tag.min:
            return value, BAD, f"below min {tag.min}"
        if tag.max is not None and value > tag.max:
            return value, BAD, f"above max {tag.max}"
        return value, GOOD, ""

    # -- writes ---------------------------------------------------------
    def _write_results(self, device, results, ts_iso):
        live_tags = {}
        last = self._last_value.setdefault(device.id, {})
        for tag, raw, value, status, reason in results:
            s = status_name(status)
            live_tags[tag.key] = {"v": value, "s": s, "ts": ts_iso}
            self.writer.write_live(device.id, tag.key, value, s, ts_iso)
            if value is not None:
                self.writer.add_sample(_naive_utc(), tag.id, value, status)
            last[tag.key] = (value, s, ts_iso)
        self.writer.publish_live(device.id, live_tags, ts_iso)

    def _mark_tags(self, device, state):
        device_status = status_name(OFFLINE if state.status == "offline" else STALE)
        last = self._last_value.setdefault(device.id, {})
        for tag in device.tags:
            prev = last.get(tag.key)
            value = prev[0] if prev else None
            ts = prev[2] if prev else iso_ts()
            self.writer.write_live(device.id, tag.key, value, device_status, ts)
            if prev:
                last[tag.key] = (value, device_status, ts)

    def _write_device_status(self, device, state, reason):
        now_iso = iso_ts()
        self.writer.write_device_status(device.id, state.status, now_iso, reason)
        self.writer.write_device_row(device.id, state.status, now_iso)
        if self._last_status.get(device.id) != state.status:
            self.writer.publish_status(device.id, state.status, reason, now_iso)
            self._last_status[device.id] = state.status

    def set_sim_behavior(self, device_key, behavior):
        self._sim_behavior[device_key] = behavior
        sim = self._sims.get(device_key)
        if sim is not None:
            sim.set_behavior(behavior)
        return True

    def test_read(self, device_key):
        device = self.config.get_device(device_key)
        if device is None:
            return None
        tags = list(device.tags)
        blocks = build_blocks(tags)
        unit_id = int((device.connection or {}).get("unit_id", 1))
        client = self._get_client(device)
        if client is None or not self._connect(client):
            raise BusError("timeout", "no serial port / connect failed")
        with self.bus_lock:
            registers = read_registers(client, unit_id, blocks, _function_code(device))
        results = self._compute(device, tags, registers)
        out = {}
        for tag, raw, value, status, reason in results:
            out[tag.key] = {
                "raw": raw,
                "scaled": value,
                "status": status_name(status),
                "reason": reason,
            }
        return out
