"""A hand-rolled, synchronous Modbus RTU responder over a single PTY pair.

Uses pymodbus's CRC tables for framing but performs the request/response loop
synchronously (no asyncio), which makes fault injection deterministic:

* ``fault_silent``  — read the request, send no reply (client times out)
* ``fault_garbage`` — send the reply with the last 2 CRC bytes corrupted
* other behaviors   — normal reply
"""

import os
import pty
import select
import struct
import threading

from pymodbus.framer import FramerRTU

FC_READ_HOLDING = 0x03
FC_READ_INPUT = 0x04

EXC_ILLEGAL_FUNCTION = 0x01
EXC_ILLEGAL_ADDRESS = 0x02


class ModbusRTUResponder:
    def __init__(self, read_fn, unit_id=1, behavior="normal"):
        self.read_fn = read_fn  # (addr, count) -> list[int]
        self.unit_id = unit_id
        self.behavior = behavior
        self.master_fd, self.slave_fd = pty.openpty()
        self.port = os.ttyname(self.slave_fd)
        os.close(self.slave_fd)
        self._stop = threading.Event()
        self._thread = None

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def set_behavior(self, behavior):
        self.behavior = behavior

    def stop(self):
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=1.0)
        try:
            os.close(self.master_fd)
        except OSError:
            pass

    def _run(self):
        while not self._stop.is_set():
            readable, _, _ = select.select([self.master_fd], [], [], 0.1)
            if not readable:
                continue
            frame = self._read_frame()
            if frame:
                self._handle(frame)

    def _read_frame(self):
        try:
            data = os.read(self.master_fd, 256)
        except OSError:
            return b""
        if 0 < len(data) < 4:
            readable, _, _ = select.select([self.master_fd], [], [], 0.05)
            if readable:
                try:
                    data += os.read(self.master_fd, 256)
                except OSError:
                    pass
        return data

    def _handle(self, frame):
        if self.behavior == "fault_silent":
            return
        if len(frame) < 4 or frame[0] != self.unit_id:
            return
        check = frame[-2] | (frame[-1] << 8)
        if not FramerRTU.check_CRC(frame[:-2], check):
            return  # corrupt request -> ignore (client retries)

        func = frame[1]
        if func in (FC_READ_HOLDING, FC_READ_INPUT):
            address = (frame[2] << 8) | frame[3]
            count = (frame[4] << 8) | frame[5]
            response = self._read_response(func, address, count)
        else:
            response = self._exception(func, EXC_ILLEGAL_FUNCTION)

        if self.behavior == "fault_garbage" and len(response) >= 2:
            response = bytearray(response)
            response[-2] ^= 0xFF
            response[-1] ^= 0xFF
            response = bytes(response)
        self._write(response)

    def _read_response(self, func, address, count):
        if count < 1 or count > 125:
            return self._exception(func, EXC_ILLEGAL_ADDRESS)
        try:
            values = self.read_fn(address, count)
        except Exception:  # noqa: BLE001 - out-of-range read
            return self._exception(func, EXC_ILLEGAL_ADDRESS)
        if len(values) != count:
            return self._exception(func, EXC_ILLEGAL_ADDRESS)
        data = b"".join(struct.pack(">H", v & 0xFFFF) for v in values)
        body = bytes([self.unit_id, func, len(data)]) + data
        return body + struct.pack("<H", FramerRTU.compute_CRC(body))

    def _exception(self, func, code):
        body = bytes([self.unit_id, func | 0x80, code])
        return body + struct.pack("<H", FramerRTU.compute_CRC(body))

    def _write(self, frame):
        try:
            os.write(self.master_fd, frame)
        except OSError:
            pass
