"""A two-PTY relay that bridges a pymodbus serial server to a client.

Each relay owns two PTY pairs. The Modbus server opens ``server_port`` (slave A)
and the poller/client opens ``client_port`` (slave B). Bytes are forwarded
between the two master file descriptors. Fault injection lives here:

* ``fault_silent``  — drop every frame (client sees a timeout)
* ``fault_garbage`` — corrupt the last 2 CRC bytes of each response frame
* everything else   — transparent passthrough
"""

import os
import pty
import select
import threading
import time

GAP_FACTOR = 4.0  # > 3.5 char times marks an RTU frame boundary


class PtyRelay:
    def __init__(self, behavior="normal", baud=9600):
        self.ma, self.sa = pty.openpty()
        self.mb, self.sb = pty.openpty()
        self.server_port = os.ttyname(self.sa)
        self.client_port = os.ttyname(self.sb)
        os.close(self.sa)
        os.close(self.sb)
        self.behavior = behavior
        self.gap_s = (GAP_FACTOR * 11.0 / baud) if baud else 0.005
        self._stop = threading.Event()
        self._thread = None
        self._pending = bytearray()
        self._last_byte = 0.0

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def stop(self):
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=1.0)
        for fd in (self.ma, self.mb):
            try:
                os.close(fd)
            except OSError:
                pass

    def set_behavior(self, behavior):
        self.behavior = behavior

    def _run(self):
        while not self._stop.is_set():
            try:
                readable, _, _ = select.select([self.ma, self.mb], [], [], 0.05)
            except OSError:
                return
            now = time.monotonic()
            for fd in readable:
                try:
                    data = os.read(fd, 4096)
                except OSError:
                    continue
                if not data:
                    continue
                if fd == self.ma:
                    self._server_to_client(data, now)
                else:
                    self._client_to_server(data)
            self._maybe_flush(now)

    def _server_to_client(self, data, now):
        if self.behavior == "fault_silent":
            return
        if self.behavior == "fault_garbage":
            if self._pending and (now - self._last_byte) >= self.gap_s:
                self._flush_frame()
            self._pending.extend(data)
            self._last_byte = now
            return
        self._write(self.mb, data)

    def _client_to_server(self, data):
        if self.behavior == "fault_silent":
            return
        self._write(self.ma, data)

    def _maybe_flush(self, now):
        if (
            self.behavior == "fault_garbage"
            and self._pending
            and (now - self._last_byte) >= self.gap_s
        ):
            self._flush_frame()

    def _flush_frame(self):
        frame = self._pending
        self._pending = bytearray()
        if len(frame) >= 2:
            frame[-2] ^= 0xFF
            frame[-1] ^= 0xFF
        self._write(self.mb, bytes(frame))

    @staticmethod
    def _write(fd, data):
        try:
            os.write(fd, data)
        except OSError:
            pass
