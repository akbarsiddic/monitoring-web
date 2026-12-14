import pytest

from modbus_poller.registers import decode, register_count


def test_uint16():
    assert decode("uint16", "high_first", None, [0x1234]) == 0x1234
    assert decode("uint16", "high_first", None, [0xFFFF]) == 0xFFFF


def test_int16_signed():
    assert decode("int16", "high_first", None, [0x7FFF]) == 32767
    assert decode("int16", "high_first", None, [0x8000]) == -32768
    assert decode("int16", "high_first", None, [0xFFFF]) == -1
    assert decode("int16", "high_first", None, [0x0100]) == 256


def test_part_high_low():
    assert decode("uint16", "high_first", "high", [0xABCD]) == 0xAB
    assert decode("uint16", "high_first", "low", [0xABCD]) == 0xCD


def test_uint32_word_order():
    assert decode("uint32", "high_first", None, [0x0001, 0x0002]) == 0x00010002
    assert decode("uint32", "low_first", None, [0x0001, 0x0002]) == 0x00020001
    assert decode("uint32", "high_first", None, [0xFFFF, 0xFFFF]) == 0xFFFFFFFF


def test_uint32_needs_two_registers():
    with pytest.raises(ValueError):
        decode("uint32", "high_first", None, [0x0001])


def test_unknown_type_raises():
    with pytest.raises(ValueError):
        decode("float32", "high_first", None, [0x0001])


def test_register_count():
    assert register_count("uint16") == 1
    assert register_count("int16") == 1
    assert register_count("uint32") == 2
