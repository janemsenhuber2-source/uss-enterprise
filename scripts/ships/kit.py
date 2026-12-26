"""Shapes for the ships outside. Every ship is a set of pieces, and a piece is a
small closed mesh with one finish. Ships look along +z with y up, as in the
game. The surfaces come from formulas, so hull plates can follow any curve
with real gaps between them."""

import numpy as np

TAU = 2 * np.pi
ARMOR, DARK, TRIM, GLOW, ENGINE, BONE, WINDOW, HEAT, PAINT, SOLAR, GLASS, RED, GREEN = range(13)


def smooth(points, t):
    """A curve through [t, value...] rows that never overshoots between them."""
    p = np.asarray(points, float)
    x, y = p[:, 0], p[:, 1:]
    h = np.diff(x)
    d = np.diff(y, axis=0) / h[:, None]
    m = np.zeros_like(y)
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(x) - 1):
        same = d[i - 1] * d[i] > 0
        w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
        with np.errstate(divide="ignore", invalid="ignore"):
            m[i] = np.where(same, (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]), 0)
    t = np.clip(np.asarray(t, float), x[0], x[-1])
    i = np.clip(np.searchsorted(x, t, side="right") - 1, 0, len(h) - 1)
    s = (t - x[i]) / h[i]
    s, hh = s[..., None], h[i][..., None]
    return (
        (1 + 2 * s) * (1 - s) ** 2 * y[i]
        + s * (1 - s) ** 2 * hh * m[i]
        + s * s * (3 - 2 * s) * y[i + 1]
        + s * s * (s - 1) * hh * m[i + 1]
    )


def flow(points, t):
    """Like smooth, but round in every bend. For the lines of blades."""
    p = np.asarray(points, float)
    x, y = p[:, 0], p[:, 1:]
    h = np.diff(x)[:, None]
    d = np.diff(y, axis=0) / h
    m = np.concatenate([d[:1], (d[:-1] * h[1:] + d[1:] * h[:-1]) / (h[1:] + h[:-1]), d[-1:]])
    t = np.clip(np.asarray(t, float), x[0], x[-1])
    i = np.clip(np.searchsorted(x, t, side="right") - 1, 0, len(h) - 1)
    s = ((t - x[i]) / h[i, 0])[..., None]
    k = h[i, 0][..., None]
    return (1 + 2 * s) * (1 - s) ** 2 * y[i] + s * (1 - s) ** 2 * k * m[i] + s * s * (3 - 2 * s) * y[i + 1] + s * s * (s - 1) * k * m[i + 1]


class Ship:
    def __init__(self, seed):
        self.random = np.random.default_rng(seed)
        self.pieces = []

    def add(self, verts, faces, finish, door=0, flat=False):
        self.pieces.append(dict(v=np.asarray(verts, float), f=faces, m=finish, door=door, flat=flat))
        return self.pieces[-1]

    def move(self, start, matrix=None, offset=(0, 0, 0), mirror=False):
        """Transforms every piece added since `start`."""
        for p in self.pieces[start:]:
            if matrix is not None:
                p["v"] = p["v"] @ np.asarray(matrix).T
            p["v"] = p["v"] + np.asarray(offset, float)
            if mirror:
                p["f"] = [f[::-1] for f in p["f"]]

    def copy(self, start, end, matrix=None, offset=(0, 0, 0), door=None):
        mirror = matrix is not None and np.linalg.det(matrix) < 0
        first = len(self.pieces)
        for p in self.pieces[start:end]:
            q = dict(p, v=p["v"].copy(), f=[list(f) for f in p["f"]])
            if door is not None:
                q["door"] = door
            self.pieces.append(q)
        self.move(first, matrix, offset, mirror)

    # -- closed bodies -------------------------------------------------------
    def skin(self, f, finish, nu, nv, u=(0, 1), v=(0, 1), wrap=True, caps=True, **kw):
        """A surface f(u, v). v runs around when it wraps."""
        us = np.linspace(*u, nu)
        vs = np.linspace(*v, nv, endpoint=not wrap)
        U, V = np.meshgrid(us, vs, indexing="ij")
        P = f(U, V).reshape(-1, 3)
        faces = []
        n = nv if wrap else nv - 1
        for i in range(nu - 1):
            for j in range(n):
                k = (j + 1) % nv
                faces.append([i * nv + j, i * nv + k, (i + 1) * nv + k, (i + 1) * nv + j])
        if wrap and caps:
            faces.append([j for j in range(nv)][::-1])
            faces.append([(nu - 1) * nv + j for j in range(nv)])
        return self.add(P, faces, finish, **kw)

    def plate(self, f, u0, u1, v0, v1, height, finish, nu=5, nv=5, bevel=0.03, sink=0.05, cut=0, side=1, **kw):
        """One hull plate that floats over the surface with a rounded rim.
        `cut` takes off a corner so that no two rows look alike."""
        eps = 1e-3
        lu, lv = abs(u1 - u0), abs(v1 - v0)

        def normal(U, V):
            du = f(U + eps, V) - f(U - eps, V)
            dv = f(U, V + eps) - f(U, V - eps)
            n = np.cross(dv, du)
            return side * n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)

        mid = f(np.array([(u0 + u1) / 2]), np.array([(v0 + v1) / 2]))
        size_u = np.linalg.norm(f(np.array([u1]), np.array([(v0 + v1) / 2])) - f(np.array([u0]), np.array([(v0 + v1) / 2])))
        size_v = np.linalg.norm(f(np.array([(u0 + u1) / 2]), np.array([v1])) - f(np.array([(u0 + u1) / 2]), np.array([v0])))
        del mid
        # Flat plates need few faces, bent ones more.
        def bend(p):
            p = p.reshape(-1, 3)
            chord = np.linalg.norm(p[-1] - p[0])
            return np.linalg.norm(p[1] - (p[0] + p[2]) / 2) / max(chord, 1e-6)

        mu, mv = np.array([(u0 + u1) / 2] * 3), np.array([(v0 + v1) / 2] * 3)
        nu = int(np.clip(2 + round(24 * bend(f(np.linspace(u0, u1, 3), mv)) ** 0.5), 2, nu))
        nv = int(np.clip(2 + round(24 * bend(f(mu, np.linspace(v0, v1, 3))) ** 0.5), 2, nv))
        bu = min(0.3, bevel / max(size_u, 1e-6))
        bv = min(0.3, bevel / max(size_v, 1e-6))
        a = np.concatenate([[0], np.linspace(bu, 1 - bu, nu), [1]])
        b = np.concatenate([[0], np.linspace(bv, 1 - bv, nv), [1]])
        A, B = np.meshgrid(a, b, indexing="ij")
        # A cut corner slides the rows near one end inward.
        if cut:
            c = abs(cut)
            k = np.clip((A if cut > 0 else 1 - A) - (1 - c), 0, 1) / c
            B2 = B * (1 - 0.55 * k * min(1, c * size_u / max(size_v, 1e-6) * 1.6))
        else:
            B2 = B
        U, V = u0 + (u1 - u0) * A, v0 + (v1 - v0) * B2
        N = normal(U, V)
        rim = (A == 0) | (A == 1) | (B == 0) | (B == 1)
        P = f(U, V)
        # Between its corners a face cuts below the curve. Lift the plate until
        # the hull under it no longer shows through.
        um, vm = [(X[:-1, :-1] + X[1:, 1:] + X[1:, :-1] + X[:-1, 1:]) / 4 for X in (U, V)]
        over, out = f(um, vm), normal(um, vm)
        sag = max(((over - (P[i] + P[j]) / 2) * out).sum(-1).max() for i, j in ((np.s_[:-1, :-1], np.s_[1:, 1:]), (np.s_[1:, :-1], np.s_[:-1, 1:])))
        height = max(height, sag + 0.014)
        top = P + N * np.where(rim, height - bevel * 0.8, height)[..., None]
        low = P - N * sink
        n, m = A.shape
        idx = np.arange(n * m).reshape(n, m)
        faces = [[idx[i, j], idx[i, j + 1], idx[i + 1, j + 1], idx[i + 1, j]] for i in range(n - 1) for j in range(m - 1)]
        loop = [idx[i, 0] for i in range(n)] + [idx[-1, j] for j in range(1, m)] + [idx[i, -1] for i in range(n - 2, -1, -1)] + [idx[0, j] for j in range(m - 2, 0, -1)]
        verts = np.concatenate([top.reshape(-1, 3), low.reshape(-1, 3)[loop]])
        q = n * m
        for i in range(len(loop)):
            k = (i + 1) % len(loop)
            faces.append([loop[k], loop[i], q + i, q + k])
        if side < 0:
            faces = [x[::-1] for x in faces]
        del lu, lv
        piece = self.add(verts, [[int(x) for x in g] for g in faces], finish, **kw)
        # Lengths along the plate, for the panels drawn on it.
        grid = np.stack([A * size_u, B * size_v], -1).reshape(-1, 2)
        piece["grid"] = np.concatenate([grid, grid[loop]])
        return piece

    def plating(self, f, us, vs, height, finish, gap=0.03, skip=0.0, split=0.35, wrap=False, tone=None, **kw):
        """Rows of plates between the lines us and vs, some split, some gone."""
        for i in range(len(us) - 1):
            rows = [(us[i], us[i + 1])]
            for j in range(len(vs) - 1):
                if self.random.random() < skip:
                    continue
                cells = [(us[i], us[i + 1], vs[j], vs[j + 1])]
                if self.random.random() < split:
                    k = self.random.uniform(0.32, 0.68)
                    if self.random.random() < 0.6:
                        w = us[i] + (us[i + 1] - us[i]) * k
                        cells = [(us[i], w, vs[j], vs[j + 1]), (w, us[i + 1], vs[j], vs[j + 1])]
                    else:
                        w = vs[j] + (vs[j + 1] - vs[j]) * k
                        cells = [(us[i], us[i + 1], vs[j], w), (us[i], us[i + 1], w, vs[j + 1])]
                for a, b, c, d in cells:
                    m = 0.5 * np.array([a + b, c + d])
                    ku = np.linalg.norm(f(np.array([b]), m[1:]) - f(np.array([a]), m[1:]))
                    kv = np.linalg.norm(f(m[:1], np.array([d])) - f(m[:1], np.array([c])))
                    if ku < 2.2 * gap or kv < 2.2 * gap:
                        continue
                    gu, gv = gap * (b - a) / ku / 2, gap * (d - c) / kv / 2
                    h = height * self.random.uniform(0.6, 1.25)
                    cut = self.random.choice([0, 0, 0.35, -0.35, 0.5]) if ku > 5 * gap and kv > 5 * gap else 0
                    fin = finish if tone is None or self.random.random() > tone[1] else tone[0]
                    self.plate(f, a + gu, b - gu, c + gv, d - gv, h, fin, cut=cut, **kw)
            del rows

    def box(self, size, at=(0, 0, 0), finish=DARK, bevel=0.02, turn=None, taper=1.0, **kw):
        """A box with chamfered edges. It narrows toward +z with `taper`."""
        s = np.asarray(size, float) / 2
        b = min(bevel, 0.45 * s.min() * 2)
        v, f = [], []
        for ax in range(3):
            for sg in (-1, 1):
                o1, o2 = (ax + 1) % 3, (ax + 2) % 3
                quad = []
                for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    p = np.zeros(3)
                    p[ax] = sg * s[ax]
                    p[o1] = a * (s[o1] - b)
                    p[o2] = c * (s[o2] - b)
                    quad.append(len(v))
                    v.append(p)
                f.append(quad if sg > 0 else quad[::-1])
        v = np.array(v)

        def near(p):
            return int(np.argmin(np.abs(v - p).sum(1)))

        for ax in range(3):
            o1, o2 = (ax + 1) % 3, (ax + 2) % 3
            for a in (-1, 1):
                for c in (-1, 1):
                    q = []
                    for e in (-1, 1):
                        p1, p2 = np.zeros(3), np.zeros(3)
                        p1[ax] = p2[ax] = e * (s[ax] - b)
                        p1[o1], p1[o2] = a * s[o1], c * (s[o2] - b)
                        p2[o1], p2[o2] = a * (s[o1] - b), c * s[o2]
                        q.append((near(p1), near(p2)))
                    g = [q[0][0], q[1][0], q[1][1], q[0][1]]
                    f.append(g if a * c < 0 else g[::-1])
        for x in (-1, 1):
            for y in (-1, 1):
                for z in (-1, 1):
                    k = np.array([x, y, z])
                    g = []
                    for ax in range(3):
                        p = k * (s - b)
                        p[ax] = k[ax] * s[ax]
                        g.append(near(p))
                    f.append(g if x * y * z > 0 else g[::-1])
        if taper != 1.0:
            k = 1 + (taper - 1) * (v[:, 2] + s[2]) / (2 * s[2])
            v[:, 0] *= k
            v[:, 1] *= k
        if turn is not None:
            v = v @ np.asarray(turn).T
        return self.add(v + np.asarray(at, float), f, finish, flat=True, **kw)

    def turned(self, profile, finish, sides=32, at=(0, 0, 0), turn=None, scale=(1, 1), start=0.0, caps=True, **kw):
        """A profile of [radius, z] pairs turned around z. Sharp corners stay
        sharp because the shading splits there by angle."""
        p = np.asarray(profile, float)
        a = start + np.arange(sides) / sides * TAU
        v = np.stack([np.outer(p[:, 0], np.cos(a)) * scale[0], np.outer(p[:, 0], np.sin(a)) * scale[1], np.repeat(p[:, 1:2], sides, 1)], -1).reshape(-1, 3)
        f = []
        for i in range(len(p) - 1):
            for j in range(sides):
                k = (j + 1) % sides
                f.append([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j])
        # The profile runs from -z to +z when seen from outside.
        if caps and p[0, 0] > 1e-4:
            f.append([j for j in range(sides)][::-1])
        if caps and p[-1, 0] > 1e-4:
            f.append([(len(p) - 1) * sides + j for j in range(sides)])
        if turn is not None:
            v = v @ np.asarray(turn).T
        return self.add(v + np.asarray(at, float), f, finish, **kw)

    def pipe(self, points, radius, finish=DARK, sides=10, steps=20, **kw):
        p = np.asarray(points, float)
        t = np.linspace(0, 1, len(p))
        c = flow(np.column_stack([t, p]), np.linspace(0, 1, steps))
        return self.add(*tube(c, np.full(steps, radius), sides), finish, **kw)

    def greebles(self, f, u, v, count, size, finishes=(DARK, TRIM, DARK), side=1, **kw):
        """Housings, vents and ducts bolted onto a surface."""
        for _ in range(count):
            a = np.array([self.random.uniform(*u)])
            b = np.array([self.random.uniform(*v)])
            e = 1e-3
            p = f(a, b)[0]
            du = (f(a + e, b) - f(a - e, b))[0]
            dv = (f(a, b + e) - f(a, b - e))[0]
            du /= np.linalg.norm(du) + 1e-9
            n = side * np.cross(dv, du)
            n /= np.linalg.norm(n) + 1e-9
            w = np.cross(n, du)
            m = np.stack([w, n, du], 1)
            k = size * self.random.uniform(0.5, 1.4, 3) * (0.8, 0.45, 1.5)
            fin = int(self.random.choice(finishes))
            if self.random.random() < 0.3:
                self.turned([[k[0] * 0.4, -k[2] / 2], [k[0] * 0.5, -k[2] * 0.42], [k[0] * 0.5, k[2] * 0.42], [k[0] * 0.4, k[2] / 2]], fin, 12, p + n * k[1] * 0.3, m, **kw)
            else:
                self.box(k, p + n * k[1] * 0.3, fin, 0.14 * k.min(), m, **kw)


def tube(c, r, sides):
    """A tube along the points c with radii r, without twisting."""
    d = np.gradient(c, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    n = np.cross(d[0], [0, 1, 0.01])
    n /= np.linalg.norm(n)
    v = []
    a = np.arange(sides) / sides * TAU
    for p, t, q in zip(c, d, r):
        n = n - t * np.dot(n, t)
        n /= np.linalg.norm(n)
        b = np.cross(t, n)
        v.append(p + q * (np.outer(np.cos(a), n) + np.outer(np.sin(a), b)))
    s = sides
    f = [[i * s + j, i * s + (j + 1) % s, (i + 1) * s + (j + 1) % s, (i + 1) * s + j] for i in range(len(c) - 1) for j in range(s)]
    f += [list(range(s))[::-1], [(len(c) - 1) * s + j for j in range(s)]]
    return np.concatenate(v), f


def rot(axis, a):
    c, s = np.cos(a), np.sin(a)
    return np.array({"x": [[1, 0, 0], [0, c, -s], [0, s, c]], "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]], "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[axis])


MIRROR = np.diag([-1.0, 1, 1])


def hull(rows, power=2.0):
    """A body along z. Rows are [t, z, half width, half height, x, y]. v runs
    counterclockwise from +x, seen from the bow."""

    def f(u, v):
        r = smooth(rows, u)
        a = v * TAU
        c, s = np.cos(a), np.sin(a)
        e = 2 / power
        x = np.sign(c) * np.abs(c) ** e
        y = np.sign(s) * np.abs(s) ** e
        return np.stack([r[..., 3] + r[..., 1] * x, r[..., 4] + r[..., 2] * y, r[..., 0]], -1)

    return f


def blade(rows, lens=0.6):
    """A curved blade. Rows are [t, x, y, z, chord, thickness] and the chord
    points along `edge` rows [ex, ey, ez] that follow. v runs around the
    section: 0 is the cutting edge, 0.5 the spine."""

    def f(u, v):
        r = flow(rows, u)
        c, th, e = r[..., 3:4], r[..., 4:5], r[..., 5:8]
        eps = 1e-3
        d = flow(rows, np.clip(u + eps, 0, 1))[..., :3] - flow(rows, np.clip(u - eps, 0, 1))[..., :3]
        d = d / np.maximum(np.linalg.norm(d, axis=-1, keepdims=True), 1e-9)
        e = e - d * (e * d).sum(-1, keepdims=True)
        e = e / np.maximum(np.linalg.norm(e, axis=-1, keepdims=True), 1e-9)
        n = np.cross(d, e)
        a = (v * TAU)[..., None]
        x = np.cos(a)
        # Sharp toward the edge, round at the spine.
        y = np.sin(a) * (1 - lens * np.clip(x, 0, 1) ** 1.2)
        return r[..., :3] + e * c * x + n * th * y

    return f
