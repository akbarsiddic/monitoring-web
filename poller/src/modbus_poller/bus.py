"""Contiguous-register block planning and serialized Modbus reads."""

import threading

from pymodbus.exceptions import ModbusIOException
from pymodbus.pdu import ExceptionResponse

from .registers import register_count


class BusError(Exception):
    def __init__(self, kind, message):
        super().__init__(message)
        self.kind = kind  # 'timeout' | 'exception' | 'error'
        self.message = message


def build_blocks(tags):
    """Group ``tags`` into contiguous FC03 register blocks.

    Returns a list of ``(start, count)`` reads ordered by address. Tags whose
    registers overlap are read once.
    """
    ranges = []
    for tag in tags:
        start = tag.register
        end = start + register_count(tag.reg_type) - 1
        ranges.append((start, end))
    ranges.sort()
    blocks = []
    for start, end in ranges:
        if blocks and start <= blocks[-1][1] + 1:
            blocks[-1][1] = max(blocks[-1][1], end)
        else:
            blocks.append([start, end])
    return [(s, e - s + 1) for s, e in blocks]


def read_registers(client, unit_id, blocks):
    """Read ``blocks`` via FC03 and return ``{register: raw_word}``.

    Raises ``BusError`` on the first failure. ``unit_id`` is the Modbus slave
    address.
    """
    registers = {}
    for start, count in blocks:
        try:
            result = client.read_holding_registers(
                start, count=count, slave=unit_id
            )
        except Exception as exc:  # noqa: BLE001 - transport error = timeout
            raise BusError("timeout", f"read {start}+{count}: {exc}") from exc

        if isinstance(result, ModbusIOException):
            raise BusError("timeout", f"read {start}+{count}: {result}")
        if isinstance(result, ExceptionResponse):
            raise BusError(
                "exception", f"read {start}+{count}: code {result.exception_code}"
            )
        if getattr(result, "isError", lambda: False)():
            raise BusError("error", f"read {start}+{count}: {result}")

        values = list(getattr(result, "registers", []))
        if len(values) != count:
            raise BusError(
                "error",
                f"read {start}+{count}: got {len(values)} registers",
            )
        for i, value in enumerate(values):
            registers[start + i] = int(value) & 0xFFFF
    return registers


class BusLock:
    """Serializes all Modbus bus access (poll loop vs. API test-read/scan)."""

    def __init__(self):
        self._lock = threading.Lock()

    def __enter__(self):
        self._lock.acquire()

    def __exit__(self, exc_type, exc, tb):
        self._lock.release()
