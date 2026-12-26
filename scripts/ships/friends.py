"""Everybody who does not shoot: haulers, a liner, a station and what drifts.
They are painted, cleaner than the opponents and full of lit windows."""

import numpy as np
from kit import ARMOR, BONE, DARK, ENGINE, GLASS, GLOW, GREEN, HEAT, MIRROR, PAINT, RED, SOLAR, TAU, TRIM, WINDOW, Ship as Bare, hull, rot

UP = rot("x", -np.pi / 2)  # turned shapes stand along y


class Ship(Bare):
    """Friendly yards fit their plates closely, with thin seams between them."""

    tight = 0.42

    def plating(self, f, us, vs, height, finish, gap=0.03, bevel=0.03, **kw):
        k = self.tight
        super().plating(f, us, vs, height * (0.35 + 0.65 * k), finish, gap=gap * k, bevel=bevel * (0.3 + 0.7 * k), **kw)

    def plate(self, *args, cut=0, **kw):
        # Cut corners would open dark wedges between plates this close.
        return super().plate(*args, cut=cut if self.tight > 0.8 else 0, **kw)


def paint(s, main, structure=None, trim=None, bone=None, extra=None, engine=(0.35, 0.72, 1.0)):
    """Each color is a pair of dark and light, which plates vary between."""
    s.colors = {ENGINE: (engine, engine, 0.5, 1)}
    for finish, c, rough in ((ARMOR, main, 0.42), (DARK, structure, 0.5), (TRIM, trim, 0.4), (BONE, bone, 0.42), (PAINT, extra, 0.42)):
        if c is not None:
            c = np.array(c, float)
            s.colors[finish] = (tuple(c * 0.74), tuple(c), rough, 0)
    s.grime = 0.45


WHITE, CREAM, GREY, SLATE, STEEL = (0.5, 0.53, 0.56), (0.46, 0.42, 0.34), (0.22, 0.245, 0.27), (0.13, 0.18, 0.22), (0.1, 0.11, 0.125)


def frame(f, u, v):
    e = 1e-3
    a, b = np.array([u]), np.array([v])
    p = f(a, b)[0]
    du, dv = (f(a + e, b) - f(a - e, b))[0], (f(a, b + e) - f(a, b - e))[0]
    du /= np.linalg.norm(du) + 1e-9
    n = np.cross(dv, du)
    n /= np.linalg.norm(n) + 1e-9
    return p, np.stack([np.cross(n, du), n, du], 1)


def windows(s, f, us, v, size=(0.1, 0.16), out=0.07, finish=WINDOW, dark=0.12):
    """A row of windows along u, each in a frame. A few are not lit."""
    for u in us:
        p, m = frame(f, u, v)
        s.box([size[0] * 1.5, 0.05, size[1] * 1.35], p + m[:, 1] * out, DARK, 0.012, m)
        if s.random.random() >= dark:
            s.box([size[0], 0.06, size[1]], p + m[:, 1] * (out + 0.006), finish, 0.01, m)


def panes(s, center, right, count, step, size, finish=WINDOW, turn=None):
    """A row of front windows between two mullions each."""
    c, r = np.array(center, float), np.array(right, float)
    for i in range(count):
        s.box([size[0], size[1], 0.05], c + r * (i - (count - 1) / 2) * step, finish, 0.012, turn)


def engine(s, at, r, length, color=ARMOR, band=TRIM):
    """A nacelle that points aft, with a ring of vanes and a bright throat."""
    n = len(s.pieces)
    body = hull([[0, -length * 0.5, r * 0.8, r * 0.8, 0, 0], [0.16, -length * 0.36, r * 0.98, r * 0.98, 0, 0], [0.62, length * 0.2, r, r, 0, 0], [0.88, length * 0.44, r * 0.6, r * 0.6, 0, 0], [1, length * 0.5, r * 0.2, r * 0.2, 0, 0]])
    s.skin(body, DARK, 22, 28)
    s.plating(body, [0.05, 0.24, 0.55, 0.8, 0.97], np.linspace(0, 1, 6), r * 0.09, color, gap=r * 0.07, split=0.25, bevel=r * 0.04, tone=(band, 0.12))
    s.turned([[0.92 * r, -0.3 * length], [1.14 * r, -0.29 * length], [1.14 * r, -0.21 * length], [0.92 * r, -0.2 * length]], band, 32)
    s.turned([[0.5 * r, -0.44 * length], [0.72 * r, -0.62 * length], [0.86 * r, -0.62 * length], [0.9 * r, -0.44 * length]], DARK, 32)
    s.turned([[0.01, -0.585 * length], [0.6 * r, -0.58 * length], [0.6 * r, -0.5 * length]], ENGINE, 28)
    for i in range(8):
        b = s.box([0.05 * r, 0.2 * r, 0.2 * length], (0, 0, 0), DARK, 0.008)
        b["v"] = (b["v"] + [0, 0.88 * r, -0.5 * length]) @ rot("z", i / 8 * TAU).T
    s.move(n, None, at)


def mast(s, at, height, lamp=RED, r=0.035):
    s.turned([[r * 2, 0], [r * 2, 0.1], [r, 0.14], [r * 0.7, height]], DARK, 10, at, UP)
    s.turned([[r * 1.6, height - 0.02], [r * 2, height + 0.03], [r * 1.6, height + 0.08]], TRIM, 12, at, UP)
    p = np.array(at) + [0, height + 0.12, 0]
    s.turned([[0.01, -0.07], [0.06, -0.04], [0.07, 0], [0.05, 0.05], [0.01, 0.07]], lamp, 14, p, UP)


def dish(s, at, r, turn):
    n = len(s.pieces)
    q = [[r * x, r * 0.55 * x * x] for x in np.linspace(0.02, 1, 12)]
    s.turned([[a, b - 0.05 * r] for a, b in q] + [[r * 1.02, r * 0.56]] + [[a, b] for a, b in q[::-1]], BONE, 40)
    s.turned([[r * 0.96, r * 0.52], [r * 1.05, r * 0.53], [r * 1.05, r * 0.6], [r * 0.97, r * 0.6]], TRIM, 40, caps=False)
    for i in range(3):
        a = i / 3 * TAU
        s.pipe([[0.8 * r * np.cos(a), 0.8 * r * np.sin(a), 0.36 * r], [0.4 * r * np.cos(a), 0.4 * r * np.sin(a), 0.7 * r], [0, 0, 0.9 * r]], 0.02 * r + 0.005, DARK, 6, 6)
    s.turned([[0.03 * r, 0.8 * r], [0.1 * r, 0.84 * r], [0.08 * r, 0.98 * r]], TRIM, 14)
    s.turned([[0.2 * r, -0.3 * r], [0.24 * r, -0.05 * r]], DARK, 18)
    s.move(n, turn, at)


def truss(s, a, b, w, count, finish=ARMOR, taper=1.0):
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    l = np.linalg.norm(d)
    d /= l
    side = np.cross(d, [0.02, 0.1, 1.0] if abs(d[2]) < 0.9 else [0, 1, 0])
    side /= np.linalg.norm(side)
    up = np.cross(side, d)
    c = [(side * i + up * j) * w for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
    for q in c:
        s.pipe([a + q, (a + b) / 2 + q * (1 + taper) / 2, b + q * taper], w * 0.16, finish, 8, 4)
    for i in range(count):
        t0, t1 = i / count, (i + 1) / count
        for k in range(4):
            e, g = (c[k], c[(k + 1) % 4]) if i % 2 else (c[(k + 1) % 4], c[k])
            p, q = a + d * l * t0 + e, a + d * l * t1 + g
            s.pipe([p, (p + q) / 2, q], w * 0.09, DARK, 6, 3)


def solar(s, at, w, h, nx, ny, turn=None):
    """A wing of blue cells in a metal frame, standing in the x-y plane."""
    n = len(s.pieces)
    s.box([w, h, 0.04], (0, 0, 0), DARK, 0.012)
    for i in range(nx):
        for j in range(ny):
            s.box([w / nx * 0.88, h / ny * 0.88, 0.075], ((i + 0.5) * w / nx - w / 2, (j + 0.5) * h / ny - h / 2, 0), SOLAR, 0.01)
    for x in (-1, 1):
        s.box([0.05, h + 0.08, 0.11], (x * w / 2, 0, 0), BONE, 0.014)
        s.box([w + 0.08, 0.05, 0.11], (0, x * h / 2, 0), BONE, 0.014)
    s.move(n, turn, at)


def body(s, rows, power, us, count, height=0.05, main=ARMOR, tone=None, split=0.35, skip=0.0, gap=0.035, nu=48, nv=52, bevel=0.022):
    f = hull(rows, power)
    s.skin(f, DARK, nu, nv)
    s.plating(f, us, np.linspace(0, 1, count + 1), height, main, gap=gap, skip=skip, split=split, nu=7, nv=6, bevel=bevel, tone=tone)
    return f


def buoy():
    s = Ship(3)
    paint(s, WHITE, STEEL, (0.55, 0.3, 0.08), (0.5, 0.52, 0.54), (0.65, 0.2, 0.05))

    def ring(u, v):
        a, b = u * TAU, v * TAU
        r = 2.0 + 0.17 * np.sign(np.cos(b)) * np.abs(np.cos(b)) ** 0.6
        return np.stack([r * np.cos(a), r * np.sin(a), 0.24 * np.sign(np.sin(b)) * np.abs(np.sin(b)) ** 0.6], -1)

    s.skin(ring, DARK, 97, 16, caps=False)
    s.plating(ring, np.linspace(0, 1, 19), [0.03, 0.25, 0.47], 0.04, ARMOR, gap=0.035, split=0.3, nu=6, nv=5, bevel=0.018, tone=(PAINT, 0.2))
    s.plating(ring, np.linspace(0, 1, 19), [0.53, 0.75, 0.97], 0.04, ARMOR, gap=0.035, split=0.3, nu=6, nv=5, bevel=0.018, tone=(PAINT, 0.2))
    s.greebles(ring, (0, 1), (0.3, 0.7), 30, 0.13)
    for i in range(24):
        a = i / 24 * TAU + 0.07
        s.box([0.12, 0.05, 0.08], (1.79 * np.cos(a), 1.79 * np.sin(a), 0), GLOW, 0.012, rot("z", a + np.pi / 2))
    # The heart: a drum of instruments that hangs on four struts.
    f = body(s, [[0, -0.95, 0.3, 0.3, 0, 0], [0.18, -0.72, 0.62, 0.62, 0, 0], [0.5, 0, 0.74, 0.74, 0, 0], [0.82, 0.66, 0.6, 0.6, 0, 0], [1, 0.9, 0.36, 0.36, 0, 0]], 2.4, [0.08, 0.36, 0.64, 0.94], 8, tone=(TRIM, 0.12))
    s.greebles(f, (0.05, 0.95), (0, 1), 34, 0.12)
    s.skin(lambda u, v: f(0.485 + 0.03 * u, v) * [1.09, 1.09, 1], GLOW, 2, 44)
    for i in range(4):
        m = rot("z", i / 4 * TAU + 0.4)
        n = len(s.pieces)
        s.pipe([[0.6, 0, 0.25], [1.2, 0, 0.14], [1.86, 0, 0.1]], 0.05, ARMOR)
        s.pipe([[0.6, 0, -0.25], [1.2, 0, -0.14], [1.86, 0, -0.1]], 0.05, ARMOR)
        s.pipe([[0.6, 0.08, 0], [1.2, 0.12, 0], [1.86, 0.06, 0]], 0.025, TRIM)
        s.move(n, m)
    dish(s, (0.15, 0.08, 0.95), 0.62, rot("y", 0.45) @ rot("x", -0.35))
    for y in (-1, 1):
        t = UP if y > 0 else rot("x", np.pi / 2)
        s.turned([[0.3, 2.1], [0.34, 2.2], [0.24, 2.5], [0.14, 2.56]], ARMOR, 28, (0, 0, 0), t)
        s.turned([[0.01, 2.55], [0.16, 2.57], [0.2, 2.68], [0.14, 2.82], [0.01, 2.88]], GREEN, 24, (0, 0, 0), t)
        for i in range(4):
            a = i / 4 * TAU
            s.pipe([[0.2 * np.cos(a), y * 2.5, 0.2 * np.sin(a)], [0.25 * np.cos(a), y * 2.7, 0.25 * np.sin(a)], [0.1 * np.cos(a), y * 2.95, 0.1 * np.sin(a)]], 0.018, DARK, 6, 8)
    for i in range(3):
        n = len(s.pieces)
        s.turned([[0.16, 2.1], [0.2, 2.16], [0.2, 2.34], [0.12, 2.4]], TRIM, 20, (0, 0, 0), UP)
        solar(s, (0, 3.85, 0), 1.15, 2.8, 3, 9, rot("y", 0.25))
        s.pipe([[0, 2.3, -0.05], [0, 3.8, -0.09], [0, 5.3, -0.05]], 0.04, ARMOR)
        s.move(n, rot("z", i / 3 * TAU + 0.5))
    return s


def freighter():
    """The Marigold: a yellow cab, six mismatched drums, one long keel."""
    s = Ship(8)
    paint(s, (0.5, 0.31, 0.085), STEEL, GREY, CREAM, (0.29, 0.115, 0.06), engine=(1.0, 0.62, 0.28))
    truss(s, (0, 0, -3.4), (0, 0, 3.4), 0.3, 14, BONE)
    s.box([0.34, 0.3, 6.6], (0, 0, 0), DARK, 0.04)
    cab = body(s, [[0, 3.05, 0.86, 0.6, 0, 0.36], [0.2, 3.3, 1.02, 0.74, 0, 0.4], [0.62, 4.4, 0.98, 0.7, 0, 0.36], [0.86, 5.0, 0.78, 0.5, 0, 0.2], [1, 5.25, 0.5, 0.32, 0, 0.1]], 4.2, [0.04, 0.28, 0.5, 0.74, 0.97], 12, 0.055, tone=(BONE, 0.16))
    s.greebles(cab, (0.05, 0.6), (0.55, 0.95), 26, 0.14)
    s.box([1.5, 0.5, 1.3], (0, 1.2, 3.9), BONE, 0.1)
    s.box([1.62, 0.09, 1.44], (0, 1.48, 3.88), ARMOR, 0.03)
    s.box([1.4, 0.3, 0.14], (0, 1.23, 4.53), DARK, 0.03)
    panes(s, (0, 1.24, 4.6), (1, 0, 0), 5, 0.27, (0.21, 0.2))
    for x in (-1, 1):
        n = 3
        for i in range(n):
            s.box([0.05, 0.18, 0.24], (x * 0.76, 1.24, 4.25 - 0.36 * i), WINDOW, 0.012)
        windows(s, cab, (0.3, 0.42, 0.54), 0.04 if x > 0 else 0.46, (0.13, 0.2), 0.09)
        s.turned([[0.01, 0], [0.13, 0.01], [0.15, 0.05]], WINDOW, 18, (x * 0.52, 0.16, 5.12))
    mast(s, (-0.5, 1.5, 3.6), 0.75)
    mast(s, (0.45, 1.5, 3.45), 0.45, GREEN)
    # Drums strapped to the keel, no two painted alike.
    for i in range(6):
        x, y, z = (1 if i % 2 else -1), 0.35 if i % 3 else 0.15, 2.05 - 2.0 * (i // 2)
        n = len(s.pieces)
        finish = [PAINT, ARMOR, TRIM, BONE, ARMOR, PAINT][i]
        drum = hull([[0, -0.96, 0.4, 0.4, 0, 0], [0.09, -0.86, 0.7, 0.7, 0, 0], [0.2, -0.66, 0.78, 0.78, 0, 0], [0.8, 0.66, 0.78, 0.78, 0, 0], [0.91, 0.86, 0.7, 0.7, 0, 0], [1, 0.96, 0.4, 0.4, 0, 0]])
        s.skin(drum, DARK, 20, 36)
        s.plating(drum, [0.03, 0.19, 0.5, 0.81, 0.97], np.linspace(0, 1, 9), 0.045, finish, gap=0.03, split=0.2, nu=6, nv=6, bevel=0.018, tone=(TRIM if finish != TRIM else BONE, 0.08))
        for dz in (-0.42, 0.42):
            s.turned([[0.8, dz - 0.05], [0.88, dz - 0.04], [0.88, dz + 0.04], [0.8, dz + 0.05]], DARK, 40)
        s.turned([[0.2, 0.93], [0.26, 0.97], [0.26, 1.04], [0.1, 1.06]], TRIM, 20)
        s.box([0.3, 0.14, 0.5], (0, 0.86, 0), TRIM, 0.03)
        s.move(n, rot("z", 0.3 * i), (x * 1.02, y, z))
        s.pipe([[x * 0.25, 0, z], [x * 0.4, -0.3, z], [x * 0.75, -0.4, z]], 0.06, BONE, 8, 8)
    stern = body(s, [[0, -4.4, 0.95, 0.36, 0, 0.05], [0.3, -4.1, 1.3, 0.5, 0, 0.08], [0.8, -3.4, 1.24, 0.46, 0, 0.05], [1, -3.1, 0.8, 0.3, 0, 0]], 4, [0.05, 0.5, 0.95], 12, 0.055, tone=(BONE, 0.15))
    s.greebles(stern, (0.1, 0.9), (0.1, 0.4), 22, 0.18)
    for x in (-0.86, 0.86):
        engine(s, (x, 0.02, -4.55), 0.46, 1.5, BONE)
        s.pipe([[x, 0.3, 3.1], [x * 2.25, 0.3, 1.6], [x * 2.3, 0.2, -1.6], [x, 0.2, -3.4]], 0.055, TRIM, 8, 26)
    return s


def post():
    """Halden Post: labs strung along a mast, no two of the same size."""
    s = Ship(14)
    paint(s, WHITE, STEEL, (0.32, 0.13, 0.085), CREAM, SLATE)

    def module(rows, us, count, finish, rings=(), tone=(BONE, 0.1), h=0.045):
        n = len(s.pieces)
        f = hull(rows)
        s.skin(f, DARK, 40, 60)
        s.plating(f, us, np.linspace(0, 1, count + 1), h, finish, gap=0.035, split=0.25, nu=6, nv=6, bevel=0.02, tone=tone)
        for u, k in rings:
            for i in range(k):
                windows(s, f, [u], i / k + 0.004, (0.13, 0.1), 0.055, dark=0.2)
        s.move(n, UP)
        return f

    s.turned([[0.13, -4.2], [0.13, 4.2]], ARMOR, 16, (0, 0, 0), UP)
    truss(s, (0, 2.3, 0), (0, 4.1, 0), 0.22, 7, ARMOR)
    truss(s, (0, -4.1, 0), (0, -2.8, 0), 0.2, 5, ARMOR)
    module([[0, 0.98, 0.3, 0.3, 0, 0], [0.18, 1.12, 1.15, 1.15, 0, 0], [0.38, 1.35, 1.5, 1.5, 0, 0], [0.62, 1.8, 1.5, 1.5, 0, 0], [0.82, 2.05, 1.1, 1.1, 0, 0], [1, 2.25, 0.3, 0.3, 0, 0]], [0.05, 0.24, 0.42, 0.58, 0.78, 0.96], 14, ARMOR, ((0.5, 36), (0.32, 24)))
    module([[0, -0.66, 0.6, 0.6, 0, 0], [0.12, -0.56, 0.9, 0.9, 0, 0], [0.8, 0.5, 0.93, 0.93, 0, 0], [1, 0.82, 0.5, 0.5, 0, 0]], [0.04, 0.2, 0.4, 0.6, 0.78, 0.96], 10, PAINT, ((0.3, 18), (0.68, 18)))
    module([[0, -1.56, 0.7, 0.7, 0, 0], [0.14, -1.5, 1.85, 1.85, 0, 0], [0.36, -1.38, 2.08, 2.08, 0, 0], [0.64, -1.2, 2.08, 2.08, 0, 0], [0.86, -1.08, 1.85, 1.85, 0, 0], [1, -1.0, 0.7, 0.7, 0, 0]], [0.05, 0.2, 0.36, 0.64, 0.8, 0.95], 18, TRIM, ((0.5, 44),), tone=(ARMOR, 0.2))
    module([[0, -2.85, 0.2, 0.2, 0, 0], [0.2, -2.6, 0.5, 0.5, 0, 0], [0.6, -2.0, 0.92, 0.92, 0, 0], [1, -1.5, 1.05, 1.05, 0, 0]], [0.05, 0.3, 0.55, 0.8, 0.98], 9, ARMOR, ((0.42, 14), (0.7, 18)))
    dish(s, (0.35, 3.1, 0.35), 0.85, rot("y", 0.4) @ rot("x", -0.45))
    # A dock with room for one shuttle.
    n = len(s.pieces)
    f = body(s, [[0, 0.8, 0.44, 0.44, 0, 0], [0.8, 2.0, 0.44, 0.44, 0, 0], [1, 2.15, 0.52, 0.52, 0, 0]], 2, [0.08, 0.4, 0.72, 0.98], 8, 0.04, BONE)
    s.turned([[0.36, 2.12], [0.5, 2.14], [0.56, 2.24], [0.5, 2.32], [0.38, 2.3], [0.36, 2.12]], TRIM, 32, caps=False)
    s.turned([[0.01, 2.17], [0.34, 2.18]], GLOW, 28)
    windows(s, f, (0.3, 0.5, 0.68), 0.2)
    s.move(n, rot("y", 0.9), (0, 0.15, 0))
    for x in (-1, 1):
        s.pipe([[0, 2.72, 0], [x * 1.5, 2.72, 0], [x * 3.7, 2.72, 0]], 0.06, ARMOR)
        for i in range(3):
            solar(s, (x * (1.35 + i * 0.86), 2.72, 0), 0.78, 1.7, 3, 7, rot("x", -0.95))
    for i in range(10):
        a = i / 10 * TAU
        s.box([0.24, 0.34, 0.3], (1.15 * np.sin(a), -0.88, 1.15 * np.cos(a)), int(s.random.choice([DARK, ARMOR, TRIM])), 0.03, rot("y", a))
    mast(s, (0, 4.1, 0), 0.4, GREEN)
    n = len(s.pieces)
    mast(s, (0, 4.05, 0), 0.4, RED)
    s.move(n, rot("x", np.pi))
    return s


def pod():
    s = Ship(6)
    paint(s, CREAM, STEEL, (0.5, 0.12, 0.04), WHITE, (0.62, 0.2, 0.05))
    n = len(s.pieces)
    f = hull([[0, -1.05, 0.62, 0.62, 0, 0], [0.12, -0.92, 0.92, 0.92, 0, 0], [0.24, -0.6, 0.97, 0.97, 0, 0], [0.62, 0.25, 0.78, 0.78, 0, 0], [0.86, 0.82, 0.54, 0.54, 0, 0], [1, 1.15, 0.24, 0.24, 0, 0]])
    s.skin(f, DARK, 26, 44)
    s.plating(f, [0.12, 0.25], np.linspace(0, 1, 13), 0.05, PAINT, gap=0.03, bevel=0.018, tone=(ARMOR, 0.3))
    s.plating(f, [0.26, 0.5, 0.74, 0.97], np.linspace(0, 1, 10), 0.045, ARMOR, gap=0.035, split=0.25, bevel=0.018, tone=(BONE, 0.15))
    s.turned([[0.4, -1.35], [0.52, -1.34], [0.5, -1.1], [0.36, -1.0]], DARK, 28)
    s.turned([[0.01, -1.26], [0.36, -1.24]], TRIM, 24)
    s.move(n, UP)
    # One window with a thick frame, and a handle beside it.
    n = len(s.pieces)
    s.turned([[0.27, -0.1], [0.4, -0.08], [0.42, 0.08], [0.34, 0.13], [0.27, 0.08], [0.27, -0.1]], TRIM, 36, caps=False)
    s.turned([[0.01, 0.06], [0.27, 0.05]], WINDOW, 30)
    for i in range(8):
        a = i / 8 * TAU
        s.turned([[0.03, 0.08], [0.03, 0.13], [0.01, 0.14]], BONE, 8, (0.37 * np.cos(a), 0.37 * np.sin(a), 0))
    s.move(n, rot("x", -0.3), (0, 0.22, 0.86))
    for a in (0.8, 2.4, 4.3, 5.4):
        n = len(s.pieces)
        s.turned([[0.06, -0.16], [0.13, -0.14], [0.1, 0.05], [0.1, 0.16]], DARK, 16, (0, -0.82, 0.98), UP)
        s.box([0.05, 0.05, 0.4], (0.2, -0.3, 0.98), BONE, 0.012, rot("x", 1.3))
        s.move(n, rot("y", a))
    mast(s, (0, 1.12, 0), 0.2, RED)
    # The drag sail is still folded, like a fan.
    s.pipe([[0.8, -0.8, 0], [1.6, -0.72, 0], [3.2, -0.5, 0]], 0.04, DARK)
    for i in range(5):
        s.box([0.5, 0.04, 0.8], (1.25 + 0.42 * i, -0.72 + 0.08 * (i % 2) + 0.06 * i, 0), PAINT if i % 2 else BONE, 0.012, rot("z", 0.1) @ rot("x", 0.28 * (1 if i % 2 else -1)))
        s.pipe([[1.02 + 0.42 * i, -0.72, -0.4], [1.02 + 0.42 * i, -0.68, 0], [1.02 + 0.42 * i, -0.72, 0.4]], 0.022, DARK, 6, 4)
    return s


def cache():
    s = Ship(9)
    paint(s, (0.2, 0.26, 0.15), STEEL, (0.46, 0.34, 0.12), GREY, (0.45, 0.2, 0.05))
    s.box([2.2, 1.36, 1.36], (0, 0, 0), DARK, 0.06)
    # Ribbed panels on every side but the corner that tore open.
    for i in range(9):
        x = -0.98 + i * 0.245
        top = 1.3 if i < 7 else 0.8
        for z in (-1, 1):
            h = top if z > 0 else 1.3
            s.box([0.17, h, 0.09], (x, (h - 1.3) / 2, z * 0.7), ARMOR, 0.025)
        for y in (-1, 1):
            w = 1.3 if y < 0 or i < 7 else 0.75
            s.box([0.17, 0.09, w], (x, y * 0.7, (w - 1.3) / 2), ARMOR, 0.025)
    for x in (-1, 1):
        for i in range(5):
            s.box([0.09, 0.2, 1.2 if not (x > 0 and i > 2) else 0.7], (x * 1.13, -0.5 + i * 0.25, 0 if not (x > 0 and i > 2) else -0.25), ARMOR, 0.025)
        for y in (-1, 1):
            for z in (-1, 1):
                if (x, y, z) != (1, 1, 1):
                    s.box([0.27, 0.27, 0.27], (x * 1.07, y * 0.65, z * 0.65), TRIM, 0.04)
                    s.turned([[0.05, 0], [0.08, 0.02], [0.05, 0.05]], DARK, 12, (x * 1.07, y * 0.65, z * 0.79), rot("y", 0 if z > 0 else np.pi))
    for x in (-0.62, 0.3):
        for y, z, a, b in ((0, 0.78, 1.6, 0.05), (0, -0.78, 1.6, 0.05), (0.78, 0, 0.05, 1.6), (-0.78, 0, 0.05, 1.6)):
            s.box([0.15, a, b], (x, y, z), PAINT, 0.012)
        s.box([0.28, 0.24, 0.12], (x, 0.12, 0.82), BONE, 0.03)
    s.box([0.52, 0.36, 0.1], (-0.16, 0.2, 0.76), DARK, 0.03)
    s.box([0.3, 0.1, 0.05], (-0.16, 0.28, 0.82), WINDOW, 0.01)
    for i in range(3):
        s.box([0.06, 0.05, 0.05], (-0.27 + 0.11 * i, 0.12, 0.82), [GREEN, RED, GREEN][i], 0.008)
    # Bent sheet metal and the parts that spill out of the hole.
    s.box([0.5, 0.05, 0.6], (1.32, 0.98, 0.42), ARMOR, 0.015, rot("z", 0.95) @ rot("x", 0.2))
    s.box([0.4, 0.05, 0.3], (0.9, 0.86, 0.86), ARMOR, 0.015, rot("x", -0.9) @ rot("z", 0.3))
    for i in range(7):
        s.box(s.random.uniform(0.14, 0.34, 3), (0.86 + 0.42 * s.random.random(), 0.42 + 0.34 * s.random.random(), 0.36 + 0.36 * s.random.random()), int(s.random.choice([TRIM, BONE, DARK])), 0.03, rot("z", s.random.random() * 2) @ rot("x", s.random.random() * 2))
    s.pipe([[0.8, 0.5, 0.5], [1.3, 0.8, 0.7], [1.6, 0.5, 0.9]], 0.03, TRIM, 8, 12)
    s.pipe([[0.7, 0.5, 0.6], [1.0, 0.95, 0.9], [1.5, 1.1, 0.7]], 0.022, PAINT, 8, 12)
    return s


def liner():
    """The Juniper: a slim passenger liner with three decks of cabins."""
    s = Ship(17)
    paint(s, (0.09, 0.14, 0.23), STEEL, (0.44, 0.32, 0.16), WHITE, (0.08, 0.19, 0.155))
    main = hull([[0, -4.5, 0.4, 0.36, 0, 0], [0.12, -3.7, 0.86, 0.74, 0, 0], [0.3, -2.3, 1.05, 0.88, 0, 0], [0.62, 1.6, 1.05, 0.88, 0, 0], [0.82, 3.9, 0.82, 0.68, 0, 0.02], [0.95, 5.3, 0.36, 0.3, 0, 0.05], [1, 5.8, 0.06, 0.05, 0, 0.06]], 2.3)
    s.skin(main, DARK, 70, 56)
    us = [0.03, 0.12, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.91, 0.985]
    s.plating(main, us, np.linspace(0.055, 0.445, 7), 0.045, BONE, gap=0.03, split=0.35, nu=7, nv=6, bevel=0.018)
    s.plating(main, us, np.linspace(0.555, 0.945, 7), 0.045, ARMOR, gap=0.03, split=0.35, nu=7, nv=6, bevel=0.018)
    # Two rows of cabins sit in the dark belt between the colors.
    for v in (0.0, 0.5):
        for dv in (-0.02, 0.02):
            windows(s, main, np.linspace(0.13, 0.86, 44), v + dv, (0.09, 0.12), 0.02, dark=0.08)
        for dv in (-0.05, 0.05):
            s.pipe([main(np.array([u]), np.array([v + dv]))[0] * [1.02, 1, 1] for u in np.linspace(0.06, 0.95, 24)], 0.022, TRIM, 8, 44)
    # The upper decks step back toward the stern.
    for w, h, y, a, b, k, fin in ((0.72, 0.2, 0.92, -3.0, 2.6, 24, BONE), (0.54, 0.17, 1.2, -2.7, 1.5, 18, PAINT), (0.36, 0.14, 1.43, -2.4, 0.3, 11, BONE)):
        deck = hull([[0, a - 0.25, w * 0.6, h * 0.7, 0, y], [0.08, a, w, h, 0, y], [0.86, b, w, h, 0, y], [1, b + 0.7, w * 0.3, h * 0.55, 0, y - 0.06]], 5)
        s.skin(deck, DARK, 26, 32)
        s.plating(deck, np.linspace(0.02, 0.97, 9), [0.1, 0.25, 0.4], 0.035, fin, gap=0.025, split=0.3, bevel=0.015)
        for v in (0.0, 0.5):
            windows(s, deck, np.linspace(0.08, 0.86, k), v, (0.1, 0.13), 0.01, dark=0.1)
        s.turned([[0.01, 0], [w * 0.2, 0.02]], WINDOW, 16, (0, y - 0.03, b + 0.68))
    # The lounge: a glass canopy in thin ribs.
    dome = hull([[0, 2.75, 0.3, 0.15, 0, 0.62], [0.2, 3.0, 0.52, 0.42, 0, 0.62], [0.55, 3.6, 0.52, 0.42, 0, 0.56], [0.85, 4.4, 0.34, 0.26, 0, 0.45], [1, 4.75, 0.1, 0.08, 0, 0.4]])
    s.skin(dome, GLASS, 26, 36)
    for u in np.linspace(0.1, 0.92, 8):
        s.pipe([dome(np.array([u]), np.array([v]))[0] * [1.01, 1.005, 1] for v in np.linspace(0.0, 0.5, 9)], 0.016, TRIM, 6, 16)
    for v in (0.12, 0.25, 0.38):
        s.pipe([dome(np.array([u]), np.array([v]))[0] * [1.01, 1.005, 1] for u in np.linspace(0.04, 0.98, 12)], 0.016, TRIM, 6, 26)
    for x in (-1, 1):
        wing = hull([[0, -3.7, 0.9, 0.08, x * 1.3, -0.32], [0.5, -3.1, 1.0, 0.13, x * 1.3, -0.32], [1, -2.3, 0.7, 0.05, x * 1.2, -0.32]], 3)
        s.skin(wing, DARK, 14, 24)
        s.plating(wing, [0.05, 0.5, 0.95], [0.08, 0.25, 0.42], 0.035, BONE, gap=0.03, bevel=0.015)
        engine(s, (x * 2.1, -0.32, -3.1), 0.5, 3.0, BONE)
        s.turned([[0.01, 0], [0.05, 0.03], [0.01, 0.07]], RED if x < 0 else GREEN, 12, (x * 2.1, 0.24, -2.6), UP)
    fin = hull([[0, 0, 0.09, 0.75, 0, -3.5], [0.6, 0.9, 0.06, 0.5, 0, -3.95], [1, 1.45, 0.03, 0.3, 0, -4.25]], 2.6)
    n = len(s.pieces)
    s.skin(fin, DARK, 12, 24)
    for v0 in (0.02, 0.52):
        s.plating(fin, [0.05, 0.5, 0.95], [v0 + 0.23, v0 + 0.46], 0.03, PAINT, gap=0.03, bevel=0.014)
        s.plating(fin, [0.05, 0.5, 0.95], [v0, v0 + 0.23], 0.03, PAINT, gap=0.03, bevel=0.014)
    s.move(n, np.array([[1.0, 0, 0], [0, 0, 1], [0, 1, 0]]), (0, 0.75, 0), mirror=True)
    s.box([0.5, 0.4, 0.8], (0, 1.6, -1.6), BONE, 0.07)
    mast(s, (0, 1.8, -1.6), 0.7)
    dish(s, (0, 1.82, -1.15), 0.3, rot("x", -0.9))
    return s


def trader():
    """The Osprey: a belly full of goods and a fan to catch starlight."""
    s = Ship(21)
    paint(s, (0.17, 0.075, 0.115), STEEL, (0.42, 0.28, 0.12), CREAM, (0.1, 0.2, 0.17), engine=(1.0, 0.55, 0.22))
    f = body(s, [[0, -2.85, 0.5, 0.42, 0, 0], [0.14, -2.3, 0.94, 0.8, 0, 0], [0.4, -0.7, 1.34, 1.14, 0, 0], [0.62, 0.7, 1.32, 1.1, 0, 0], [0.84, 2.3, 0.86, 0.7, 0, 0.05], [1, 3.25, 0.2, 0.16, 0, 0.1]], 2.2, [0.04, 0.16, 0.3, 0.45, 0.6, 0.74, 0.87, 0.98], 12, 0.06, tone=(BONE, 0.08))
    for u in (0.23, 0.45, 0.67):
        s.skin(lambda a, v, u=u: f(u - 0.012 + 0.024 * a, v) * [1.075, 1.075, 1], TRIM, 3, 52)
    s.greebles(f, (0.05, 0.6), (0.05, 0.45), 30, 0.18, (DARK, TRIM, BONE))
    s.box([1.15, 0.55, 1.5], (0, 1.12, 1.15), BONE, 0.1)
    s.box([1.36, 0.1, 1.75], (0, 1.44, 1.12), TRIM, 0.03)
    s.box([1.05, 0.3, 0.1], (0, 1.18, 1.9), DARK, 0.03)
    panes(s, (0, 1.18, 1.94), (1, 0, 0), 4, 0.25, (0.19, 0.2))
    for x in (-1, 1):
        for i in range(3):
            s.box([0.05, 0.2, 0.22], (x * 0.59, 1.18, 1.6 - 0.4 * i), WINDOW, 0.012)
    # Seven ribs carry the fan, with a gold edge around the cells.
    n = len(s.pieces)
    for i in range(-3, 4):
        k = len(s.pieces)
        for j in range(8):
            w = 0.2 + 0.062 * j
            s.box([w, 0.26, 0.05], (0, 0.62 + 0.29 * j, 0), SOLAR, 0.01)
        s.move(k, rot("z", i * 0.29))
    for i in range(-4, 4):
        k = len(s.pieces)
        s.pipe([[0, 0.1, -0.03], [0, 1.4, 0.03], [0, 2.95, 0]], 0.032, TRIM, 8, 12)
        s.turned([[0.01, -0.05], [0.05, 0], [0.01, 0.05]], GLOW, 10, (0, 3.0, 0))
        s.move(k, rot("z", (i + 0.5) * 0.29))
    s.pipe([[2.9 * np.sin(a), 2.9 * np.cos(a), 0] for a in np.linspace(-1.02, 1.02, 15)], 0.03, TRIM, 8, 40)
    s.turned([[0.3, -0.14], [0.36, -0.08], [0.36, 0.08], [0.3, 0.14]], TRIM, 30)
    s.move(n, rot("x", -0.1), (0, 1.75, -1.0))
    s.turned([[0.2, 0.7], [0.2, 1.2], [0.12, 1.75]], DARK, 16, (0, 0.2, -1.0), UP)
    # Bales, crates and barrels hang along both sides.
    for i in range(8):
        x, z = (1 if i % 2 else -1), 1.35 - (i // 2) * 0.95
        k = len(s.pieces)
        kind = i % 3
        fin = [PAINT, TRIM, BONE, ARMOR][(i * 3) % 4]
        if kind == 1:
            s.turned([[0.28, -0.46], [0.36, -0.4], [0.4, 0], [0.36, 0.4], [0.28, 0.46]], fin, 24)
            for dz in (-0.25, 0.25):
                s.turned([[0.37, dz - 0.03], [0.43, dz], [0.37, dz + 0.03]], DARK, 24)
        else:
            s.box([0.62, 0.7, 0.78], (0, 0, 0), fin, 0.06 if kind else 0.16)
            for d in (-0.2, 0.2):
                s.box([0.66, 0.74, 0.07], (0, 0, d), DARK, 0.02)
        s.move(k, rot("z", x * 0.14) @ rot("y", 0.12 * (i % 4 - 1.5)), (x * 1.62, -0.32, z))
        s.pipe([[x * 1.2, 0.5, z], [x * 1.55, 0.4, z], [x * 1.62, 0.05, z]], 0.035, DARK, 8, 8)
        s.turned([[0.01, -0.1], [0.075, -0.06], [0.09, 0], [0.06, 0.08], [0.01, 0.1]], WINDOW, 14, (x * 1.46, 0.6, z - 0.45), UP)
    for x in (-0.84, 0.84):
        engine(s, (x, -0.12, -2.6), 0.44, 2.0, TRIM, BONE)
    mast(s, (0.45, 1.46, 0.7), 0.8)
    return s


def tender(s, false=False):
    cab = body(s, [[0, 1.55, 0.88, 0.6, 0, 0.3], [0.16, 1.72, 1.02, 0.72, 0, 0.32], [0.7, 3.0, 1.0, 0.7, 0, 0.3], [0.9, 3.4, 0.84, 0.58, 0, 0.22], [1, 3.6, 0.66, 0.46, 0, 0.14]], 4.5, [0.04, 0.27, 0.5, 0.74, 0.97], 12, 0.055, tone=(PAINT, 0.12), skip=0.08 if false else 0)
    s.greebles(cab, (0.05, 0.7), (0.55, 0.95), 24, 0.15)
    s.box([1.35, 0.52, 1.1], (0, 1.2, 2.45), ARMOR, 0.1)
    s.box([1.46, 0.09, 1.24], (0, 1.49, 2.42), PAINT, 0.03)
    s.box([1.22, 0.32, 0.1], (0, 1.24, 3.0), DARK, 0.03)
    panes(s, (0, 1.24, 3.04), (1, 0, 0), 4, 0.29, (0.22, 0.21))
    s.turned([[0.5, 3.45], [0.7, 3.5], [0.74, 3.66], [0.68, 3.86], [0.56, 3.92], [0.48, 3.8], [0.5, 3.45]], TRIM, 44, (0, 0.1, 0), caps=False)
    s.turned([[0.01, 3.7], [0.46, 3.72], [0.5, 3.7]], GLOW, 36, (0, 0.1, 0))
    for i in range(8):
        b = s.box([0.12, 0.16, 0.3], (0, 0, 0), DARK, 0.02)
        b["v"] = (b["v"] + [0, 0.74, 3.68]) @ rot("z", i / 8 * TAU).T + [0, 0.1, 0]
    bed = body(s, [[0, -2.4, 1.1, 0.16, 0, -0.32], [0.5, -0.4, 1.18, 0.18, 0, -0.32], [1, 1.7, 1.1, 0.16, 0, -0.32]], 5, np.linspace(0.02, 0.98, 6), 10, 0.035, DARK, bevel=0.015)
    s.greebles(bed, (0.05, 0.95), (0.6, 0.9), 40, 0.2)
    stern = body(s, [[0, -3.5, 0.9, 0.4, 0, 0.08], [0.25, -3.25, 1.12, 0.52, 0, 0.1], [0.8, -2.4, 1.12, 0.52, 0, 0.1], [1, -2.2, 0.9, 0.4, 0, 0.08]], 4.5, [0.05, 0.5, 0.95], 12, 0.055, tone=(PAINT, 0.3))
    s.greebles(stern, (0.2, 0.8), (0.12, 0.38), 18, 0.2)
    for x in (-1, 1):
        engine(s, (x * 0.66, 0.1, -3.7), 0.46, 1.5, ARMOR)
        windows(s, cab, (0.3, 0.46, 0.6), 0.02 if x > 0 else 0.48, (0.13, 0.2), 0.08)
        for z in (1.2, 0, -1.2, -2.0):
            s.box([0.12, 1.15, 0.14], (x * 1.2, 0.3, z), TRIM, 0.03)
            s.box([0.17, 0.1, 0.2], (x * 1.2, 0.9, z), DARK, 0.02)
        for i in range(8):
            s.box([0.05, 0.07, 0.18], (x * 1.23, -0.32, 1.3 - i * 0.46), WINDOW, 0.01)
    mast(s, (0.45, 1.52, 2.2), 0.7)
    return cab


def supply():
    """The Linnet: a tug with a docking collar and a bed of hull plates."""
    s = Ship(33)
    paint(s, WHITE, STEEL, (0.46, 0.21, 0.06), GREY, (0.08, 0.17, 0.31))
    tender(s)
    for i in range(8):
        w, l = 1.9 - (i % 3) * 0.1, 2.85 - (i % 2) * 0.22
        x = ((i % 3) - 1) * 0.05
        s.box([w, 0.07, l], (x, -0.06 + i * 0.125, -0.35), BONE if i % 2 else ARMOR, 0.02)
        for dx in (-0.6, 0, 0.6):
            s.box([0.1, 0.06, l - 0.2], (x + dx, i * 0.125, -0.35), DARK, 0.012)
    for z in (0.5, -0.4, -1.3):
        s.box([2.4, 0.06, 0.12], (0, 1.0, z), TRIM, 0.02)
        s.box([0.24, 0.14, 0.2], (0.4, 1.05, z), DARK, 0.03)
    return s


def impostor():
    """The same paint, badly. Something folded waits under the tarpaulin."""
    s = Ship(34)
    s.tight = 0.9
    paint(s, (0.42, 0.42, 0.37), STEEL, (0.3, 0.11, 0.04), (0.34, 0.31, 0.24), (0.09, 0.17, 0.25), engine=(1.0, 0.45, 0.12))
    s.grime = 1.0
    cab = tender(s, True)

    def cloth(u, v):
        a = v * np.pi
        z = 1.35 - 3.3 * u
        r = 1 + 0.07 * np.sin(9 * z + 3 * np.sin(3 * a)) + 0.06 * np.sin(5 * a + 2.2 * z)
        return np.stack([1.24 * r * np.cos(a), -0.12 + (0.95 + 0.16 * np.sin(2.1 * z)) * r * np.abs(np.sin(a)) ** 0.6, z], -1)

    n = len(s.pieces)
    s.skin(cloth, BONE, 60, 40, wrap=False)
    s.skin(lambda u, v: cloth(u, 1 - v) * [0.97, 0.97, 1], DARK, 30, 24, wrap=False)
    for u in (0.12, 0.4, 0.68, 0.94):
        s.pipe([cloth(np.array([u]), np.array([v]))[0] * [1.02, 1.02, 1] for v in np.linspace(0.02, 0.98, 15)], 0.03, TRIM, 8, 36)
    # An eye looks out from the front of the bed, over the folded cutters.
    s.turned([[0.16, 1.2], [0.26, 1.24], [0.27, 1.4], [0.2, 1.44]], DARK, 28, (0.7, 0.62, 0.1))
    s.turned([[0.01, 1.42], [0.17, 1.4]], HEAT, 22, (0.7, 0.62, 0.1))
    from kit import blade

    for x in (-1, 1):
        for j, (y, l) in enumerate(((0.28, 1.0), (-0.02, 0.8))):
            c = blade([[0, x * 1.3, y, -1.7, 0.2, 0.09, 0, -1, 0], [0.4, x * 1.52, y + 0.12, -0.5, 0.2, 0.09, 0, -1, 0], [0.75, x * 1.5, y + 0.05, 0.8 * l, 0.15, 0.06, 0, -1, 0], [1, x * 1.32, y - 0.1, 1.9 * l, 0.02, 0.012, 0, -1, 0]])
            s.skin(c, DARK, 30, 14)
            s.plating(c, [0.08, 0.3, 0.52, 0.74, 0.92], [0.12, 0.4], 0.03, TRIM, gap=0.035, bevel=0.012)
            s.plating(c, [0.08, 0.3, 0.52, 0.74, 0.92], [0.6, 0.88], 0.03, TRIM, gap=0.035, bevel=0.012)
            s.pipe([c(np.array([u]), np.array([0.0]))[0] for u in np.linspace(0.6, 0.96, 10)], 0.016, HEAT, 6, 18)
    # Patches that do not match, held by large rivets.
    for u, v in ((0.35, 0.02), (0.6, 0.47), (0.5, 0.3), (0.3, 0.2), (0.62, 0.08)):
        p, m = frame(cab, u, v)
        s.box([0.5, 0.06, 0.6], p + m[:, 1] * 0.09, TRIM, 0.02, m @ rot("y", 0.3 * v * 9))
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            s.box([0.05, 0.05, 0.05], p + m @ np.array([a * 0.18, 0.13, b * 0.22]), DARK, 0.012, m)
    return s


def hospital():
    """The Avocet: a white hull inside a ring of wards, every window lit."""
    s = Ship(41)
    paint(s, WHITE, GREY, (0.08, 0.27, 0.21), (0.56, 0.57, 0.56), (0.12, 0.33, 0.27))
    f = body(s, [[0, -3.8, 0.42, 0.42, 0, 0], [0.12, -3.2, 0.72, 0.72, 0, 0], [0.3, -1.9, 0.86, 0.86, 0, 0], [0.68, 1.7, 0.84, 0.84, 0, 0], [0.87, 3.5, 0.6, 0.6, 0, 0], [1, 4.6, 0.14, 0.14, 0, 0]], 2, [0.04, 0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86, 0.97], 10, 0.045, tone=(BONE, 0.2))
    for u in (0.27, 0.71):
        s.skin(lambda a, v, u=u: f(u - 0.02 + 0.04 * a, v) * [1.085, 1.085, 1], TRIM, 3, 52)
    for v in (0.02, 0.48, 0.09, 0.41):
        windows(s, f, np.concatenate([np.linspace(0.31, 0.42, 5), np.linspace(0.57, 0.67, 5), np.linspace(0.75, 0.84, 4)]), v, (0.1, 0.16), 0.06, dark=0.03)

    def wards(u, v):
        a, b = u * TAU, v * TAU
        c, d = np.cos(b), np.sin(b)
        r = 2.42 + 0.36 * np.sign(c) * np.abs(c) ** 0.5
        return np.stack([r * np.cos(a), r * np.sin(a), 0.2 + 0.52 * np.sign(d) * np.abs(d) ** 0.5], -1)

    s.skin(wards, DARK, 113, 28, caps=False)
    around = np.linspace(0, 1, 25)
    for v0, v1, fin in ((0.03, 0.12, ARMOR), (0.13, 0.36, ARMOR), (0.38, 0.62, BONE), (0.64, 0.87, ARMOR), (0.88, 0.97, ARMOR)):
        s.plating(wards, around, [v0, v1], 0.04, fin, gap=0.03, split=0.15, nu=6, nv=4, bevel=0.018)
    s.skin(lambda u, v: wards(u, -0.018 + 0.036 * v) * [1.012, 1.012, 1], TRIM, 113, 3, wrap=False)
    # Two rows of lit rooms look forward, one looks aft.
    for v, r in ((0.2, 2.6), (0.29, 2.28)):
        for i in range(48):
            a = (i + 0.5) / 48 * TAU
            s.box([0.18, 0.12, 0.06], (r * np.cos(a), r * np.sin(a), 0.775), WINDOW, 0.012, rot("z", a + np.pi / 2))
    for i in range(36):
        a = (i + 0.5) / 36 * TAU
        s.box([0.2, 0.12, 0.06], (2.45 * np.cos(a), 2.45 * np.sin(a), -0.375), WINDOW, 0.012, rot("z", a + np.pi / 2))
    for i in range(4):
        n = len(s.pieces)
        spoke = hull([[0, 0.7, 0.2, 0.26, 0, 0], [0.5, 1.4, 0.15, 0.2, 0, 0], [1, 2.15, 0.2, 0.26, 0, 0]], 3)
        s.skin(spoke, DARK, 8, 20)
        s.plating(spoke, [0.05, 0.5, 0.95], np.linspace(0, 1, 5), 0.035, ARMOR, gap=0.03, bevel=0.015)
        s.move(n, np.array([[1.0, 0, 0], [0, 0, 1], [0, -1, 0]]), (0, 0, 0.2))
        s.turned([[0.01, -0.08], [0.09, -0.04], [0.1, 0.03], [0.01, 0.1]], GREEN, 16, (0, 2.86, 0.2), UP)
        s.move(n, rot("z", i / 4 * TAU + TAU / 8))
    dome = hull([[0, 2.3, 0.2, 0.1, 0, 0.6], [0.3, 2.7, 0.38, 0.32, 0, 0.6], [0.7, 3.3, 0.32, 0.27, 0, 0.5], [1, 3.8, 0.08, 0.06, 0, 0.38]])
    s.skin(dome, GLASS, 20, 32)
    for u in np.linspace(0.12, 0.88, 6):
        s.pipe([dome(np.array([u]), np.array([v]))[0] * [1.01, 1.005, 1] for v in np.linspace(0, 0.5, 9)], 0.015, BONE, 6, 14)
    for x in (-1, 1):
        arm = hull([[0, -3.3, 0.5, 0.08, x * 1.05, -0.05], [0.5, -2.8, 0.6, 0.12, x * 1.05, -0.05], [1, -2.2, 0.4, 0.06, x * 0.95, -0.05]], 3)
        s.skin(arm, DARK, 10, 20)
        s.plating(arm, [0.05, 0.5, 0.95], [0.08, 0.42], 0.03, ARMOR, gap=0.03, bevel=0.015)
        engine(s, (x * 1.6, -0.05, -2.9), 0.44, 2.2, ARMOR)
    mast(s, (0, 0.75, -2.6), 0.8, GREEN)
    return s


def convoy():
    """Convoy Heron: four small ships that keep close together."""
    s = Ship(55)
    paint(s, (0.16, 0.21, 0.28), STEEL, (0.4, 0.31, 0.15), CREAM, (0.27, 0.12, 0.07), engine=(0.6, 0.85, 1.0))

    def boat(main, second, long, size, at, tanks=0):
        n = len(s.pieces)
        f = body(s, [[0, -1.65 * long, 0.4, 0.32, 0, 0], [0.16, -1.25 * long, 0.66, 0.52, 0, 0], [0.5, 0, 0.72, 0.57, 0, 0], [0.8, 1.1 * long, 0.54, 0.42, 0, 0], [1, 2.0 * long, 0.1, 0.08, 0, 0.02]], 2.4, [0.05, 0.22, 0.4, 0.58, 0.76, 0.97], 9, 0.045, main, tone=(second, 0.15), nu=26, nv=32)
        s.greebles(f, (0.08, 0.5), (0.1, 0.4), 12, 0.14)
        s.box([0.62, 0.36, 0.85], (0, 0.62, 0.4 * long), second, 0.07)
        s.box([0.52, 0.18, 0.06], (0, 0.67, 0.4 * long + 0.42), DARK, 0.015)
        panes(s, (0, 0.67, 0.4 * long + 0.46), (1, 0, 0), 3, 0.16, (0.12, 0.12))
        for v in (0.02, 0.48):
            windows(s, f, np.linspace(0.36, 0.7, 6), v, (0.08, 0.12), 0.05)
        for x in (-1, 1):
            wing = hull([[0, -1.15 * long - 0.3, 0.42, 0.05, x * 0.86, -0.05], [0.6, -0.8 * long, 0.5, 0.08, x * 0.86, -0.05], [1, -0.3 * long, 0.3, 0.03, x * 0.76, -0.05]], 3)
            s.skin(wing, DARK, 10, 18)
            s.plating(wing, [0.06, 0.5, 0.94], [0.08, 0.42], 0.025, second, gap=0.03, bevel=0.012)
            s.turned([[0.01, -0.05], [0.055, 0], [0.01, 0.05]], RED if x < 0 else GREEN, 10, (x * 1.36, -0.02, -0.8 * long), UP)
            engine(s, (x * 0.42, -0.08, -1.6 * long), 0.27, 1.0, second)
        for i in range(tanks):
            s.turned([[0.12, -0.5], [0.32, -0.44], [0.4, -0.3], [0.4, 0.3], [0.32, 0.44], [0.12, 0.5]], PAINT, 28, (0, 0.78, -0.5 - 1.05 * i))
            for d in (-0.22, 0.22):
                s.turned([[0.4, d - 0.04], [0.45, d], [0.4, d + 0.04]], DARK, 28, (0, 0.78, -0.5 - 1.05 * i))
        s.move(n, np.eye(3) * size, at)

    boat(ARMOR, TRIM, 1.5, 1.05, (0, 0.5, 2.1), 2)
    boat(TRIM, BONE, 1.0, 0.95, (-2.6, -0.7, 0.2))
    boat(PAINT, BONE, 1.1, 0.9, (2.5, -0.2, -0.7))
    boat(BONE, ARMOR, 0.95, 0.85, (0.1, 1.4, -3.0))
    return s


def slag():
    """Molten metal under a crust of cooled plates."""
    s = Ship(61)
    s.colors = {ARMOR: ((0.02, 0.017, 0.016), (0.07, 0.05, 0.042), 0.75, 0)}

    def lump(r):
        def f(u, v):
            a, b = 0.02 + (np.pi - 0.04) * u, v * TAU
            k = r * (1 + 0.09 * np.sin(3 * a + 1) * np.cos(2 * b) + 0.07 * np.sin(5 * b + 2 * a) * np.sin(a))
            return np.stack([k * np.sin(a) * np.cos(b), k * np.cos(a), k * np.sin(a) * np.sin(b)], -1)

        return f

    s.skin(lump(0.86), HEAT, 40, 56)
    # Crusts lie at random, thick ones on top of thin ones.
    for i in range(150):
        k = 1 - i / 170
        a = np.arccos(1 - 2 * (i + 0.5) / 150)
        p, m = frame(lump(0.84 + 0.05 * s.random.random()), a / np.pi * 0.98 + 0.01, (i * 0.618) % 1)
        w = s.random.uniform(0.13, 0.36, 3) * (1, 0.5, 1)
        s.box(w, p, ARMOR, 0.03 + 0.03 * k, m @ rot("y", s.random.random() * 3) @ rot("x", s.random.uniform(-0.35, 0.35)), taper=s.random.uniform(0.45, 1))
    return s


def wreck():
    """A torn piece of somebody's hull."""
    s = Ship(77)
    s.tight = 1
    paint(s, (0.2, 0.23, 0.27), STEEL, (0.4, 0.2, 0.09), GREY, (0.3, 0.12, 0.05))
    s.grime = 1.0

    def shell(u, v):
        x, z = 3.0 * (u - 0.5), 2.0 * (v - 0.5)
        return np.stack([x, 0.5 - 0.2 * x * x - 0.24 * z * z + 0.06 * np.sin(4 * x + 3 * z), z], -1)

    for i in range(7):
        x = -1.35 + i * 0.45
        w = 0.5 + 0.45 * s.random.random()
        s.pipe([[x, shell(np.array([x / 3 + 0.5]), np.array([0.5 + z / 2]))[0][1] - 0.13, z] for z in np.linspace(-w, w * s.random.uniform(0.5, 1), 6)], 0.05, DARK, 8, 12)
    for z in (-0.6, 0.0, 0.55):
        s.pipe([[x, shell(np.array([x / 3 + 0.5]), np.array([0.5 + z / 2]))[0][1] - 0.2, z] for x in np.linspace(-1.5, 1.3 - z * 0.4, 9)], 0.055, BONE, 8, 20)
    s.plating(shell, np.linspace(0, 1, 7), np.linspace(0, 1, 5), 0.06, ARMOR, gap=0.05, skip=0.24, split=0.45, nu=5, nv=5, bevel=0.022, side=-1, tone=(TRIM, 0.18))
    for i in range(6):
        p = np.array([s.random.uniform(-1.3, 1.2), 0.1, s.random.uniform(-0.8, 0.8)])
        q = s.random.uniform(-0.45, 0.45, (3, 3)) * (1, 0.5, 1)
        s.pipe([p, p + q[0] + [0, -0.2, 0], p + q[1] + [0, -0.25, 0], p + q[2] + [0.2, 0.1, 0]], 0.022, int(s.random.choice([TRIM, DARK, PAINT])), 8, 20)
    # What is left of an engine hangs from a strut.
    n = len(s.pieces)
    engine(s, (0, 0, 0), 0.42, 1.5, BONE)
    s.pieces = [p for i, p in enumerate(s.pieces) if i < n or p["m"] != ENGINE]
    s.move(n, rot("y", 1.1) @ rot("x", 0.5), (-1.6, -0.55, -0.3))
    s.pipe([[-1.6, -0.4, -0.3], [-1.1, -0.1, -0.1], [-0.5, 0.2, 0]], 0.07, DARK)
    truss(s, (0.5, 0.1, 0.2), (2.4, 1.5, 0.5), 0.13, 9, BONE)
    return s


friends = {"buoy": (buoy, 1024), "freighter": (freighter, 1024), "post": (post, 1024), "pod": (pod, 512), "cache": (cache, 512), "liner": (liner, 1024), "trader": (trader, 1024), "supply": (supply, 1024), "impostor": (impostor, 1024), "hospital": (hospital, 1024), "convoy": (convoy, 1024), "slag": (slag, 512), "wreck": (wreck, 512)}
