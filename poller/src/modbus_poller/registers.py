"""Decode raw Modbus register words into tag values.

Register words are 16-bit unsigned integers. A tag may occupy one word
(uint16/int16) or two consecutive words (uint32), and a uint16 tag may expose
only the high or low byte of its word (``part``).
"""


def _u16(word):
    return int(word) & 0xFFFF


def _s16(word):
    w = int(word) & 0xFFFF
    if w & 0x8000:
        w -= 0x10000
    return w


def decode(reg_type, word_order, part, regs):
    """Decode ``regs`` (raw words starting at the tag's register) to a value.

    Returns an int (the RAW, pre-scale value) or raises ``ValueError`` when the
    register list is too short or the type is unknown.
    """
    reg_type = (reg_type or "uint16").lower()
    if not regs:
        raise ValueError("empty register list")

    if reg_type in ("uint16", "int16"):
        w = _u16(regs[0])
        if part == "high":
            w = (w >> 8) & 0xFF
        elif part == "low":
            w = w & 0xFF
        if reg_type == "int16":
            # A split int16 (part) is signed on the extracted byte.
            if part == "high":
                w = w - 0x100 if w & 0x80 else w
            elif part == "low":
                w = w - 0x100 if w & 0x80 else w
            else:
                w = _s16(regs[0])
        return w

    if reg_type == "uint32":
        if len(regs) < 2:
            raise ValueError("uint32 needs two registers")
        w0 = _u16(regs[0])
        w1 = _u16(regs[1])
        if word_order == "low_first":
            return (w1 << 16) | w0
        return (w0 << 16) | w1

    raise ValueError(f"unknown reg_type {reg_type!r}")


def register_count(reg_type):
    """Number of 16-bit words a tag occupies."""
    if reg_type == "uint32":
        return 2
    return 1
