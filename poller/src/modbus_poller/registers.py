def _u16(word):
    return int(word) & 0xFFFF


def _s16(word):
    w = int(word) & 0xFFFF
    if w & 0x8000:
        w -= 0x10000
    return w


def _s8(byte):
    return byte - 0x100 if byte & 0x80 else byte


def decode(reg_type, word_order, part, regs):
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
            w = _s8(w) if part in ("high", "low") else _s16(regs[0])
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
    if reg_type == "uint32":
        return 2
    return 1
