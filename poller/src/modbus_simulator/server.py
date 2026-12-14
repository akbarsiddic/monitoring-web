"""An in-process Modbus RTU slave served over a PTY pair.

The responder runs synchronously in a background thread (no asyncio); a second
thread refreshes the register values from a ``ValueGenerator``.
"""

import threading
import time

from .responder import ModbusRTUResponder
from .values import ValueGenerator


class SimDevice:
    def __init__(self, profile, behavior="normal", unit_id=None, baud=9600, seed=None):
        self.profile = profile
        self.behavior = behavior
        self.unit_id = unit_id if unit_id is not None else profile.unit_id
        self.baud = baud
        self.generator = ValueGenerator(profile, behavior, seed=seed)
        self._min_reg, self._max_reg = self._register_range()
        self._values = [0] * (self._max_reg - self._min_reg + 1)
        self.responder = ModbusRTUResponder(self._read_values, self.unit_id, behavior)
        self._stop = threading.Event()
        self._thread = None

    @property
    def client_port(self):
        return self.responder.port

    def _register_range(self):
        regs = []
        for tag in self.profile.tags:
            regs.append(tag.register)
            regs.append(tag.register + tag.register_count() - 1)
        return min(regs), max(regs)

    def _read_values(self, address, count):
        index = address - self._min_reg
        if index < 0 or index + count > len(self._values):
            raise IndexError(address)
        return list(self._values[index : index + count])

    def start(self):
        self._apply()
        self.responder.start()
        self._thread = threading.Thread(target=self._update_loop, daemon=True)
        self._thread.start()

    def _update_loop(self):
        last = time.monotonic()
        while not self._stop.is_set():
            self._stop.wait(0.25)
            now = time.monotonic()
            self.generator.update(now - last)
            last = now
            self._apply()

    def _apply(self):
        self._values = [
            self.generator.registers.get(self._min_reg + i, 0)
            for i in range(len(self._values))
        ]

    def set_behavior(self, behavior):
        self.behavior = behavior
        self.generator.behavior = behavior
        self.responder.set_behavior(behavior)

    def stop(self):
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=1.0)
        self.responder.stop()


class _ProfileShim:
    def __init__(self, key, unit_id, tags):
        self.key = key
        self.unit_id = unit_id
        self.tags = tags


def sim_device_from_tags(key, unit_id, tags, behavior="normal", baud=9600, seed=None):
    """Build a ``SimDevice`` from duck-typed tag objects (e.g. the poller's
    ``TagConfig`` loaded from Postgres)."""
    from .profile import SimTag

    sim_tags = [
        SimTag(
            {
                "key": t.key,
                "name": getattr(t, "name", t.key),
                "register": t.register,
                "reg_type": getattr(t, "reg_type", "uint16"),
                "word_order": getattr(t, "word_order", "high_first"),
                "part": getattr(t, "part", None),
                "min": getattr(t, "min", None),
                "max": getattr(t, "max", None),
                "fallback": getattr(t, "fallback", None),
                "hidden": getattr(t, "hidden", False),
            }
        )
        for t in tags
    ]
    return SimDevice(
        _ProfileShim(key, unit_id, sim_tags),
        behavior=behavior,
        unit_id=unit_id,
        baud=baud,
        seed=seed,
    )
