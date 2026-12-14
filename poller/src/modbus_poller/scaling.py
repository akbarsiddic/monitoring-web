"""Safe evaluation of scale expressions.

Expressions use numeric literals, ``+ - * / ^ ( )`` and ``{tag_key}``
placeholders that resolve to another tag's RAW value. ``^`` is exponentiation.

We parse with ``ast`` and evaluate only a whitelist of nodes — never ``eval``.
"""

import ast
import re

_PLACEHOLDER = re.compile(r"\{([A-Za-z_][A-Za-z0-9_]*)\}")

_BINOPS = {
    ast.Add: lambda a, b: a + b,
    ast.Sub: lambda a, b: a - b,
    ast.Mult: lambda a, b: a * b,
    ast.Div: lambda a, b: a / b,
    ast.Pow: lambda a, b: a ** b,
}
_UNARYOPS = {
    ast.UAdd: lambda a: +a,
    ast.USub: lambda a: -a,
}


class ScalingError(Exception):
    """Raised when a scale expression cannot be evaluated safely."""


def extract_keys(expr):
    """Return the ``{key}`` placeholder names referenced by ``expr``."""
    return list(_PLACEHOLDER.findall(expr or ""))


def evaluate(expr, raw_values, fallbacks=None):
    """Evaluate ``expr`` to a float.

    ``raw_values`` maps tag keys to their raw (pre-scale) numeric value.
    ``fallbacks`` maps tag keys to a fallback raw value used when the key is
    missing from ``raw_values``. Raises ``ScalingError`` on any failure.
    """
    fallbacks = fallbacks or {}
    if expr is None:
        raise ScalingError("no expression")
    expr = str(expr).strip()
    if not expr:
        raise ScalingError("empty expression")

    def substitute(match):
        key = match.group(1)
        value = raw_values.get(key)
        if value is None:
            value = fallbacks.get(key)
        if value is None:
            raise ScalingError(f"missing {key}")
        return repr(float(value))

    try:
        # Substitute placeholders first (values never contain '^'), then map
        # the contract's '^' to Python exponentiation.
        substituted = _PLACEHOLDER.sub(substitute, expr)
        substituted = substituted.replace("^", "**")
        tree = ast.parse(substituted, mode="eval")
    except ScalingError:
        raise
    except Exception as exc:  # noqa: BLE001 - any parse error is a bad expr
        raise ScalingError(f"unparseable expression: {exc}") from exc

    try:
        return float(_eval_node(tree.body))
    except ScalingError:
        raise
    except Exception as exc:  # noqa: BLE001 - div by zero, overflow, etc.
        raise ScalingError(f"evaluation failed: {exc}") from exc


def _eval_node(node):
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
            return float(node.value)
        raise ScalingError(f"unsupported literal {node.value!r}")
    if isinstance(node, ast.Num):  # py3.7 compat; removed in 3.12
        return float(node.n)
    if isinstance(node, ast.UnaryOp):
        op = _UNARYOPS.get(type(node.op))
        if op is None:
            raise ScalingError("unsupported unary operator")
        return op(_eval_node(node.operand))
    if isinstance(node, ast.BinOp):
        op = _BINOPS.get(type(node.op))
        if op is None:
            raise ScalingError("unsupported binary operator")
        return op(_eval_node(node.left), _eval_node(node.right))
    raise ScalingError(f"unsupported node {type(node).__name__}")
