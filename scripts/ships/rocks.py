"""The rocks that drift through Asterion and Umbra, and the ice at Neris. They
need no Blender: a rock is one formula for the distance of its surface from the middle, so its shape and
its textures come straight from that formula.

    python scripts/ships/rocks.py

Each rock is a cube blown up to a ball, with 6 tiles of the shared textures.
The game picks its own number of triangles from the regular grid of each tile
(src/mission/rocks.js), so GRID must match there."""

import gzip
import os
import sys

import numpy as np
from PIL import Image

GRID, TILE, PAD, EDGE = 24, 340, 6, 60
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/ships")


def hashed(p, seed):
    p = p.astype(np.int64)
    n = p[..., 0] * 374761393 + p[..., 1] * 668265263 + p[..., 2] * 2147483647 + seed * 1274126177
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFF) / 0xFFFFF


def noise(p, seed):
    i = np.floor(p)
    f = p - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                w = (f[..., 0] if x else 1 - f[..., 0]) * (f[..., 1] if y else 1 - f[..., 1]) * (f[..., 2] if z else 1 - f[..., 2])
                out = out + w * hashed(i + (x, y, z), seed)
    return out * 2 - 1


def layers(p, seed, count, rough=0.5, ridged=False):
    out, k, total = 0, 1.0, 0
    for i in range(count):
        n = noise(p * 2.03**i + i * 7.7, seed + i)
        out = out + k * (1 - 2 * np.abs(n) if ridged else n)
        total += k
        k *= rough
    return out / total


def soft(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Rock:
    worn = 18

    def __init__(self, seed):
        r = np.random.default_rng(seed)
        self.seed = seed * 100
        # Old breaks: planes that cut the ball into a boulder.
        n = r.normal(size=(15, 3))
        self.cuts = n / np.linalg.norm(n, axis=1)[:, None], r.uniform(0.66, 1.02, 15)
        self.shape = r.uniform((1.05, 0.68, 0.8), (1.4, 0.88, 1.05))
        c = r.normal(size=(46, 3))
        self.pits = c / np.linalg.norm(c, axis=1)[:, None], 0.045 + 0.36 * r.random(46) ** 3.2, r.uniform(0.5, 1, 46)

    def surface(self, d, fine=True):
        """The points of the surface, and how fresh the rock is there."""
        s = self.seed
        w = d + 0.16 * np.stack([layers(d * 2.1 + k * 9, s + 40 + k, 3) for k in range(3)], -1)
        w /= np.linalg.norm(w, axis=-1, keepdims=True)
        n, far = self.cuts
        reach = far / np.maximum(w @ n.T, 0.05)
        # A soft minimum leaves the edges between two breaks worn, not sharp.
        r = -np.log(np.exp(-self.worn * reach).sum(-1) + np.exp(-self.worn * 1.12)) / self.worn
        r = r + 0.075 * layers(d * 2.6, s, 4)
        fresh = np.zeros(r.shape)
        for c, size, depth in zip(*self.pits):
            q = np.arccos(np.clip(d @ c, -1, 1)) / size
            near = q < 2
            if not near.any():
                continue
            q = q[near] * (1 + 0.13 * noise(d[near] * 2.2 / size**0.5, s + 70))
            bowl = np.where(q < 1, q * q - 1, 0) * 0.3 + 0.1 * np.exp(-(((q - 1.03) / 0.2) ** 2))
            r[near] += bowl * size * depth
            fresh[near] = np.maximum(fresh[near], np.exp(-(((q - 1) / 0.16) ** 2)) * depth)
        if fine:
            ridge = layers(d * 5.5, s + 10, 5, 0.55, True)
            r = r + 0.022 * ridge + 0.016 * layers(d * 19, s + 20, 5, 0.62)
            # A few long cracks.
            line = np.abs(layers(d * 1.7 + 0.35 * layers(d * 5, s + 33, 3)[..., None], s + 30, 2))
            r = r - 0.045 * np.exp(-((line / 0.012) ** 2)) * soft(-0.1, 0.25, noise(d * 1.6, s + 35))
        return d * r[..., None] * self.shape, r, fresh

    def paint(self, d, hollow, fresh):
        """Color and roughness."""
        patch = soft(-0.35, 0.4, layers(d * 2.3, self.seed + 50, 4))
        grain = layers(d * 34, self.seed + 60, 3, 0.7)
        low, tan, pale = np.array([0.115, 0.095, 0.078]), np.array([0.27, 0.205, 0.145]), np.array([0.46, 0.41, 0.35])
        c = low + (tan - low) * patch[..., None]
        c = c + (pale - c) * np.clip(0.27 * fresh * soft(-0.5, 0.5, grain + 0.3) + 0.5 * np.clip(-hollow, 0, 1), 0, 0.8)[..., None]
        c = c * (1 + 0.28 * grain)[..., None] * (1 - 0.5 * np.clip(hollow, 0, 1))[..., None]
        return c, np.clip(0.86 - 0.12 * patch + 0.1 * grain, 0.5, 1)


class Ice(Rock):
    """Clear blocks with sharp breaks, white fractures inside and frost on top."""

    worn = 60

    def __init__(self, seed):
        super().__init__(seed)
        r = np.random.default_rng(seed + 500)
        n = r.normal(size=(26, 3))
        self.cuts = n / np.linalg.norm(n, axis=1)[:, None], r.uniform(0.68, 0.98, 26)
        self.shape = np.array([1.45, 0.78, 0.95])

    def fracture(self, d):
        bend = layers(d * 3, self.seed + 81, 3)[..., None]
        lines = [np.exp(-((layers(d * f + 0.3 * bend, self.seed + 83 + k, 2) / w) ** 2)) for k, (f, w) in enumerate(((1.6, 0.03), (3.1, 0.022)))]
        return np.maximum(*lines)

    def surface(self, d, fine=True):
        s = self.seed
        w = d + 0.07 * np.stack([layers(d * 1.6 + k * 9, s + 40 + k, 2) for k in range(3)], -1)
        w /= np.linalg.norm(w, axis=-1, keepdims=True)
        n, far = self.cuts
        reach = far / np.maximum(w @ n.T, 0.05)
        r = -np.log(np.exp(-self.worn * reach).sum(-1) + np.exp(-self.worn * 1.12)) / self.worn
        if fine:
            # Shallow scoops from slow melting, and the steps of old breaks.
            r = r + 0.012 * np.abs(layers(d * 7, s, 3)) + 0.007 * layers(d * 24, s + 20, 4, 0.6)
            step = layers(d * (2, 9, 2), s + 5, 2) * 5
            r = r + 0.012 * (np.floor(step) + soft(0, 0.12, step - np.floor(step))) * soft(0, 0.3, noise(d * 1.9, s + 6))
            r = r - 0.012 * self.fracture(d)
        return d * r[..., None] * self.shape, r, np.zeros(r.shape)

    def paint(self, d, hollow, fresh):
        deep = soft(-0.5, 0.5, layers(d * 1.9, self.seed + 50, 4))
        frost = soft(0.02, 0.5, layers(d * 3.2, self.seed + 55, 5, 0.6) + 0.45 * d[..., 1] - 0.05)
        grain = layers(d * 40, self.seed + 60, 3, 0.7)
        c = np.array([0.035, 0.17, 0.27]) + (np.array([0.16, 0.42, 0.52]) - np.array([0.035, 0.17, 0.27])) * deep[..., None]
        white = np.clip(0.75 * self.fracture(d) + 0.85 * frost * (1 + 0.3 * grain) + 0.6 * np.clip(-hollow, 0, 1), 0, 0.95)
        c = c + (np.array([0.74, 0.86, 0.9]) - c) * white[..., None]
        return c * (1 - 0.3 * np.clip(hollow, 0, 1))[..., None], np.clip(0.2 + 0.55 * frost + 0.08 * grain, 0.16, 1)


FACES = [((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (1, 0, 0), (0, 0, -1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0))]


def ways(face, u, v):
    """Directions on one side of the cube, spread evenly over the ball."""
    c, a, b = (np.array(k, float) for k in face)
    d = c + np.tan(u * np.pi / 4)[..., None] * a + np.tan(v * np.pi / 4)[..., None] * b
    return d / np.linalg.norm(d, axis=-1, keepdims=True)


def unit(x):
    return x / np.linalg.norm(x, axis=-1, keepdims=True)


def blur(x, k):
    """Three box blurs, close to a round one."""
    for _ in range(3):
        for axis in (0, 1):
            c = np.cumsum(np.pad(x, [(k + 1, k) if i == axis else (0, 0) for i in (0, 1)], "edge"), axis)
            n = x.shape[axis]
            x = (np.take(c, np.arange(n) + 2 * k, axis) - np.take(c, np.arange(n) - 0, axis)) / (2 * k)
    return x


def frame(rock, face, u, v):
    fine, e = False, 0.02
    p = rock.surface(ways(face, u, v), fine)[0]
    a = rock.surface(ways(face, u + e, v), fine)[0] - rock.surface(ways(face, u - e, v), fine)[0]
    b = rock.surface(ways(face, u, v + e), fine)[0] - rock.surface(ways(face, u, v - e), fine)[0]
    n = unit(np.cross(a, b))
    return p, n, unit(a - n * (a * n).sum(-1, keepdims=True))


def spread(x, u, v):
    """Values between the corners of the grid."""
    s, t = (np.clip((k + 1) / 2 * GRID, 0, GRID) for k in (u, v))
    i, j = (np.minimum(k.astype(int), GRID - 1) for k in (s, t))
    s, t = (s - i)[..., None], (t - j)[..., None]
    return (x[j, i] * (1 - s) + x[j, i + 1] * s) * (1 - t) + (x[j + 1, i] * (1 - s) + x[j + 1, i + 1] * s) * t


def make(file, rocks):
    wide, high = 6 * TILE, len(rocks) * TILE
    color, data, relief = (np.zeros((high, wide, 3)) for _ in range(3))
    place, normal, tangent, uv, index = [], [], [], [], []
    inner = TILE - 2 * PAD
    line = np.linspace(-1, 1, GRID + 1)
    for k, rock in enumerate(rocks):
        for j, face in enumerate(FACES):
            v, u = np.meshgrid(line, line, indexing="ij")
            p, n, a = frame(rock, face, u, v)
            corner = n, a
            base = sum(len(x) for x in place)
            place.append(p.reshape(-1, 3))
            normal.append(n.reshape(-1, 3))
            tangent.append(a.reshape(-1, 3))
            x = (j * TILE + PAD + (u + 1) / 2 * inner) / wide
            y = 1 - (k * TILE + PAD + (1 - v) / 2 * inner) / high
            uv.append(np.stack([x, y], -1).reshape(-1, 2))
            for r in range(GRID):
                for c in range(GRID):
                    o = base + r * (GRID + 1) + c
                    index += [o, o + 1, o + GRID + 2, o, o + GRID + 2, o + GRID + 1]
            # The picture, with a wide edge so that the shade fits its neighbors.
            line2 = (np.arange(-EDGE, TILE + EDGE) + 0.5 - PAD) / inner * 2 - 1
            v, u = np.meshgrid(-line2, line2, indexing="ij")
            d = ways(face, u, v)
            p, r, fresh = rock.surface(d)
            pu, pv = np.gradient(p, axis=1), -np.gradient(p, axis=0)
            n = unit(np.cross(pu, pv))
            # Relief is measured from the normals the game blends between corners.
            n0 = unit(spread(corner[0], u, v))
            a0 = spread(corner[1], u, v)
            a0 = unit(a0 - n0 * (a0 * n0).sum(-1, keepdims=True))
            b0 = np.cross(n0, a0)
            bump = np.stack([(n * a0).sum(-1), (n * b0).sum(-1), (n * n0).sum(-1)], -1)
            hollow = sum(w * np.clip((blur(r, s) - r) * f, -1, 1) for s, f, w in ((3, 130, 0.3), (9, 46, 0.4), (26, 17, 0.45)))
            shade = np.clip(0.86 - 0.62 * np.clip(hollow, 0, 1) + 0.2 * np.clip(-hollow, 0, 1), 0.12, 1)
            c, rough = rock.paint(d, hollow, fresh)
            cut = slice(EDGE, EDGE + TILE)
            box = slice(k * TILE, (k + 1) * TILE), slice(j * TILE, (j + 1) * TILE)
            color[box] = c[cut, cut]
            data[box] = np.stack([shade, rough, np.zeros_like(shade)], -1)[cut, cut]
            relief[box] = bump[cut, cut] * 0.5 + 0.5
    color = np.where(color < 0.0031308, color * 12.92, 1.055 * np.maximum(color, 1e-5) ** (1 / 2.4) - 0.055)
    for name, x, quality in (("color", color, 88), ("data", data, 86), ("normal", relief, 90)):
        Image.fromarray((np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{OUT}/{file}-{name}.webp", quality=quality, method=6)
    place, normal, tangent, uv = (np.concatenate(x) for x in (place, normal, tangent, uv))
    reach = float(np.abs(place).max())
    count = len(place)
    four = lambda x, w, top, kind: np.column_stack([np.round(x * top), np.full(count, w)]).astype(kind)
    blob = b"".join(
        [
            np.array([count, len(index)], np.uint32).tobytes(),
            np.array([reach], np.float32).tobytes(),
            four(place / reach, 0, 32767, np.int16).tobytes(),
            four(normal, 0, 127, np.int8).tobytes(),
            four(tangent, 127, 127, np.int8).tobytes(),
            np.round(uv * 65535).astype(np.uint16).tobytes(),
            np.zeros((count, 4), np.int8).tobytes(),
            np.array(index, np.uint16).tobytes(),
        ]
    )
    with open(f"{OUT}/{file}.bin", "wb") as f:
        f.write(gzip.compress(blob, 9, mtime=0))
    print(file, count, "vertices", len(index) // 3, "triangles")



sets = {"rocks": lambda: [Rock(k + 11) for k in range(4)], "ice": lambda: [Ice(3)]}
for name in sys.argv[1:] or sets:
    make(name, sets[name]())
