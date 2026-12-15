"""Generate realistic register values for simulated devices."""

import math
import random

# RAW (pre-scale) base values for well-known tag keys.
_BASES = {
    "dpt": 3,
    "dct": 1,
    "dpq": 4,
    "pt": 1,
    "ct": 1,
    "uan": 2278.0,
    "ubn": 2278.0,
    "ucn": 2278.0,
    "uab": 3950.0,
    "ubc": 3950.0,
    "uca": 3950.0,
    "ia": 4500.0,
    "ib": 4500.0,
    "ic": 4500.0,
    "pa": 1000.0,
    "pb": 1000.0,
    "pc": 1000.0,
    "psum": 3000.0,
    "qsum": 600.0,
    "ssum": 3100.0,
    "pfa": 950.0,
    "pfb": 950.0,
    "pfc": 950.0,
    "pfsum": 950.0,
    "f": 5000.0,
    "temp": 256.0,
    "rh": 456.0,
}


class ValueGenerator:
    def __init__(self, profile, behavior="normal", seed=None):
        self.profile = profile
        self.behavior = behavior
        self.rng = random.Random(seed)
        self.registers = {}
        self.t = 0.0
        self._step_index = 0
        self._eimp = 12_345_678.0
        self._eexp = 234_567.0
        self.update(0.0)

    def _base(self, tag):
        key = tag.key.lower()
        if key in _BASES:
            return float(_BASES[key])
        if key.startswith("eimp"):
            return self._eimp
        if key.startswith("eexp"):
            return self._eexp
        if key.startswith("u") and len(key) == 3 and key[1] in "abcn":
            return 2278.0
        if key.startswith("i") and len(key) == 2 and key[1] in "abc":
            return 4500.0
        if tag.min is not None and tag.max is not None:
            return (float(tag.max) + float(tag.min)) / 2.0
        if tag.min is not None:
            return float(tag.min)
        return 1000.0

    def _noise(self, base):
        return self.rng.uniform(-0.005, 0.005) * max(abs(base), 1.0)

    def _current_scale(self):
        if self.behavior != "load_steps":
            return 1.0
        steps = [0.0, 0.25, 0.5, 0.75, 1.0, 0.75, 0.5, 0.25]
        return steps[self._step_index % len(steps)]

    def update(self, dt):
        if self.behavior == "fault_stuck" and self.t > 0.0:
            return  # frozen
        self.t += dt
        if self.behavior == "load_steps" and self.t > 0.0 and int(self.t) % 5 == 0:
            self._step_index += 1

        self._eimp += dt * 2.0
        self._eexp += dt * 0.3

        values = {}
        for tag in self.profile.tags:
            values[tag.key] = self._value_for(tag)
        self._compose(values)

    def _value_for(self, tag):
        key = tag.key.lower()
        base = self._base(tag)

        if key in ("dpt", "dct", "dpq"):
            return self._scaling_value(tag)
        if key in ("pt", "ct"):
            return base
        if key.startswith("eimp"):
            return self._eimp
        if key.startswith("eexp"):
            return self._eexp

        if tag.reg_type == "int16" or key == "temp":
            # smooth sine around base, clamped to a sane climate range
            value = base + 30.0 * math.sin(self.t / 30.0) + self._noise(base)
            return value
        if key in ("f", "pfa", "pfb", "pfc", "pfsum"):
            return base + (0.002 * base) * math.sin(self.t / 12.0) + self._noise(base)

        amp = 0.004 * base
        if key.startswith("i"):
            amp = 0.03 * base
        value = base + amp * math.sin(self.t / 6.0) + self._noise(base)
        if key.startswith("i"):
            value *= self._current_scale()
        return value

    def _scaling_value(self, tag):
        base = _BASES.get(tag.key.lower(), 1)
        if self.behavior != "fault_scaling":
            return base
        # Flip the decimal-point scaling registers mid-run so scaled values
        # jump 10x and trip min/max checks (e.g. uan 227.8 -> 2278.0).
        if int(self.t) % 8 < 4:
            return base
        return base + 1

    def _compose(self, values):
        regs = {}
        for tag in self.profile.tags:
            raw = int(round(values[tag.key]))
            if tag.reg_type == "uint32":
                w0 = (raw >> 16) & 0xFFFF
                w1 = raw & 0xFFFF
                if tag.word_order == "low_first":
                    regs[tag.register] = w1
                    regs[tag.register + 1] = w0
                else:
                    regs[tag.register] = w0
                    regs[tag.register + 1] = w1
            elif tag.part == "high":
                cur = regs.get(tag.register, 0)
                regs[tag.register] = (cur & 0x00FF) | ((raw & 0xFF) << 8)
            elif tag.part == "low":
                cur = regs.get(tag.register, 0)
                regs[tag.register] = (cur & 0xFF00) | (raw & 0xFF)
            else:
                regs[tag.register] = raw & 0xFFFF
        self.registers = regs
