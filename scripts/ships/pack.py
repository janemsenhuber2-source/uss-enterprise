"""The file format of the ships. Neighboring vertices resemble each other, so
only the steps between them are stored, low and high bytes apart. That is
lossless and a third smaller. src/mission/fleet.js reads it."""

import gzip
import struct

import numpy as np

columns = (("<i2", 4), ("i1", 4), ("i1", 4), ("<u2", 2), ("i1", 4))


def planes(values, width):
    """Steps, folded so that small negative ones stay small, one byte plane at a time."""
    bits = 8 * width
    steps = np.diff(values.astype("i8"), prepend=0) & ((1 << bits) - 1)
    steps = np.where(steps >> (bits - 1), steps - (1 << bits), steps)
    folded = ((steps << 1) ^ (steps >> 63)) & ((1 << bits) - 1)
    return b"".join(((folded >> (8 * i)) & 255).astype("u1").tobytes() for i in range(width))


def save(path, parts, index, reach):
    count = len(parts[0])
    with gzip.GzipFile(path, "wb", mtime=0) as f:
        f.write(struct.pack("<IIf", count, len(index), reach))
        for part, (kind, size) in zip(parts, columns):
            table = part.astype(kind)
            for c in range(size):
                f.write(planes(table[:, c], table.dtype.itemsize))
        f.write(planes(index, 4 if count > 65535 else 2))
