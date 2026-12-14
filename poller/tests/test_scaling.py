import pytest

from modbus_poller.scaling import ScalingError, evaluate, extract_keys


def test_literals():
    assert evaluate("1", {}) == 1.0
    assert evaluate("0.1", {}) == pytest.approx(0.1)
    assert evaluate("0.01", {}) == pytest.approx(0.01)


def test_arithmetic_precedence():
    assert evaluate("2+3*4", {}) == 14.0
    assert evaluate("(2+3)*4", {}) == 20.0
    assert evaluate("10/4", {}) == 2.5
    assert evaluate("2^10", {}) == 1024.0
    assert evaluate("-2+5", {}) == 3.0


def test_placeholder_substitution():
    assert evaluate("10^({dpt}-4)", {"dpt": 3}) == pytest.approx(0.1)
    assert evaluate("0.001*{pt}*{ct}", {"pt": 1, "ct": 1}) == pytest.approx(0.001)
    assert evaluate("{a}+{b}", {"a": 2, "b": 3}) == 5.0


def test_fallback_used_when_key_missing():
    assert evaluate("10^({dpt}-4)", {}, {"dpt": 3}) == pytest.approx(0.1)
    assert evaluate("0.001*{pt}*{ct}", {}, {"pt": 1, "ct": 1}) == pytest.approx(0.001)


def test_missing_key_without_fallback_raises():
    with pytest.raises(ScalingError):
        evaluate("10^({dpt}-4)", {})


def test_division_by_zero_raises():
    with pytest.raises(ScalingError):
        evaluate("1/0", {})


def test_unsafe_expressions_rejected():
    for expr in (
        "__import__('os').system('id')",
        "open('/etc/passwd')",
        "True",
        "lambda: 1",
        "a = 1",
    ):
        with pytest.raises(ScalingError):
            evaluate(expr, {})


def test_extract_keys():
    assert extract_keys("10^({dpt}-4)") == ["dpt"]
    assert extract_keys("0.001*{pt}*{ct}") == ["pt", "ct"]
    assert extract_keys("0.1") == []
