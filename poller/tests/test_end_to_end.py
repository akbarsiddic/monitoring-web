import time

import pytest
from pymodbus.client import ModbusSerialClient
from pymodbus.framer import FramerType

from modbus_poller.bus import BusError, build_blocks, read_registers
from modbus_poller.registers import decode
from modbus_poller.scaling import evaluate
from modbus_simulator.server import sim_device_from_tags


class _Tag:
    def __init__(
        self,
        key,
        register,
        reg_type="uint16",
        part=None,
        scale="1",
        fallback=None,
        min_=None,
        max_=None,
        word_order="high_first",
    ):
        self.key = key
        self.name = key
        self.register = register
        self.reg_type = reg_type
        self.part = part
        self.scale = scale
        self.fallback = fallback
        self.min = min_
        self.max = max_
        self.word_order = word_order
        self.hidden = False


def _read_scaled(sim, tags, unit_id=1):
    client = ModbusSerialClient(sim.client_port, framer=FramerType.RTU, baudrate=9600, timeout=0.8)
    try:
        assert client.connect()
        registers = read_registers(client, unit_id, build_blocks(tags))
    finally:
        client.close()
    raws = {}
    for tag in tags:
        words = [registers[tag.register + i] for i in range(2 if tag.reg_type == "uint32" else 1)]
        raws[tag.key] = decode(tag.reg_type, tag.word_order, tag.part, words)
    fallbacks = {t.key: t.fallback for t in tags}
    out = {}
    for tag in tags:
        value = raws[tag.key] * evaluate(tag.scale, raws, fallbacks)
        out[tag.key] = (raws[tag.key], value)
    return out


def test_humidity_end_to_end():
    tags = [
        _Tag("temp", 0x0000, "int16", scale="0.1", min_=-40, max_=85),
        _Tag("rh", 0x0001, "uint16", scale="0.1", min_=0, max_=100),
    ]
    sim = sim_device_from_tags("humidity-bench-01", 1, tags, behavior="normal")
    sim.start()
    try:
        time.sleep(0.3)
        raw_temp, temp = None, None
        for _ in range(10):
            out = _read_scaled(sim, tags)
            raw_temp, temp = out["temp"]
            _, rh = out["rh"]
            assert raw_temp is not None
            break
        assert 20.0 <= temp <= 30.0
        assert 40.0 <= rh <= 50.0
    finally:
        sim.stop()


def test_amc72l_voltage_end_to_end():
    tags = [
        _Tag("dpt", 0x0023, "uint16", part="high", scale="1", fallback=3),
        _Tag("dct", 0x0023, "uint16", part="low", scale="1", fallback=1),
        _Tag("uan", 0x0025, "uint16", scale="10^({dpt}-4)", min_=0, max_=300),
        _Tag("f", 0x003E, "uint16", scale="0.01", min_=45, max_=65),
    ]
    sim = sim_device_from_tags("amc72l-bench-01", 1, tags, behavior="normal")
    sim.start()
    try:
        time.sleep(0.3)
        out = _read_scaled(sim, tags)
        assert out["dpt"][0] == 3
        assert out["dct"][0] == 1
        assert 200.0 <= out["uan"][1] <= 300.0
        assert 45.0 <= out["f"][1] <= 65.0
    finally:
        sim.stop()


def test_fault_silent_times_out():
    tags = [_Tag("rh", 0x0001, "uint16", scale="0.1")]
    sim = sim_device_from_tags("humidity-bench-01", 1, tags, behavior="fault_silent")
    sim.start()
    client = ModbusSerialClient(sim.client_port, framer=FramerType.RTU, baudrate=9600, timeout=0.4)
    try:
        time.sleep(0.2)
        assert client.connect()
        with pytest.raises(BusError) as excinfo:
            read_registers(client, 1, build_blocks(tags))
        assert excinfo.value.kind == "timeout"
    finally:
        client.close()
        sim.stop()
