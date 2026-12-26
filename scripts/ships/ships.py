"""The fleet of the Foundry, and the Veil. Lengths are in the units of the
game, where a drone is about four long."""

import numpy as np
from kit import ARMOR, BONE, DARK, ENGINE, GLOW, HEAT, MIRROR, TAU, TRIM, WINDOW, Ship, blade, hull, rot, smooth


def eye(s, z, r, sides=40):
    """A lens deep inside an iris of overlapping leaves."""
    s.turned([[r * 0.98, z - 0.34 * r], [r * 1.22, z - 0.2 * r], [r * 1.24, z + 0.1 * r], [r * 1.18, z + 0.17 * r], [r * 1.06, z + 0.2 * r], [r * 0.94, z - 0.02 * r], [r * 0.9, z - 0.3 * r]], DARK, sides)
    for i in range(12):
        lug = s.box([0.3 * r, 0.13 * r, 0.3 * r], (0, 0, 0), ARMOR, 0.03 * r)
        lug["v"] = (lug["v"] + [0, 1.25 * r, z - 0.03 * r]) @ rot("z", i / 12 * TAU).T
    s.turned([[0.02, z - 0.42 * r], [r * 0.95, z - 0.4 * r]], DARK, sides)
    for i in range(9):
        a = i / 9 * TAU
        leaf = s.box([0.5 * r, 0.62 * r, 0.05 * r], (0, 0, 0), DARK, 0.012 * r, rot("x", 0.22))
        leaf["v"] = (leaf["v"] + [0.16 * r, 0.7 * r, z - 0.16 * r]) @ rot("z", a).T
    s.turned([[r * 0.52, z - 0.3 * r], [r * 0.55, z - 0.1 * r], [r * 0.51, z - 0.05 * r], [r * 0.46, z - 0.1 * r], [r * 0.45, z - 0.26 * r]], TRIM, sides)
    dome = [[r * 0.46 * np.cos(a), z - 0.2 * r + 0.16 * r * np.sin(a)] for a in np.linspace(0, np.pi / 2 - 0.01, 8)]
    s.turned(dome, GLOW, sides)


def thruster(s, at, r, length, turn=None):
    """Points aft, so the bell opens toward -z."""
    n = len(s.pieces)
    k = r
    s.turned([[0.34 * k, -length * 0.35], [0.86 * k, -length * 0.5], [0.98 * k, -length * 0.5], [k, -length * 0.42], [0.78 * k, -length * 0.1], [0.82 * k, length * 0.1], [0.7 * k, length * 0.4], [0.3 * k, length * 0.5]], DARK, 28)
    s.turned([[0.01, -length * 0.4], [0.62 * k, -length * 0.4], [0.5 * k, -length * 0.36]], ENGINE, 28)
    s.turned([[1.0 * k, -length * 0.3], [1.08 * k, -length * 0.28], [1.08 * k, -length * 0.2], [0.9 * k, -length * 0.18]], TRIM, 28)
    for i in range(10):
        b = s.box([0.05 * k, 0.16 * k, length * 0.5], (0, 0, 0), TRIM, 0.01)
        b["v"] = (b["v"] + [0, 0.84 * k, length * 0.12]) @ rot("z", i / 10 * TAU).T
    s.move(n, turn, at)


def drone():
    s = Ship(11)
    # A slim body that swells behind the eye.
    body = hull([[0, -2.1, 0.14, 0.14, 0, 0], [0.2, -1.6, 0.42, 0.38, 0, 0.02], [0.5, -0.4, 0.66, 0.58, 0, 0.03], [0.78, 0.5, 0.66, 0.62, 0, 0], [1, 1.1, 0.5, 0.5, 0, 0]], 2.2)
    s.skin(body, DARK, 26, 40)
    s.plating(body, [0.16, 0.42, 0.74, 0.985], np.linspace(0, 1, 9), 0.075, ARMOR, gap=0.045, skip=0.06, split=0.3, nu=6, nv=6, tone=(TRIM, 0.07))
    s.greebles(body, (0.08, 0.95), (0, 1), 80, 0.12)
    # Light runs in the seam behind the eye.
    s.skin(lambda u, v: body(0.732 + 0.016 * u, v) * [1.05, 1.05, 1], GLOW, 2, 48)
    eye(s, 1.24, 0.46)
    # Three arms curve out from the stern and close in front of the eye.
    rows = [
        [0, 0, 0.35, -1.25, 0.42, 0.16, 0, -0.2, 1],
        [0.22, 0, 1.05, -1.05, 0.5, 0.17, 0, -0.5, 1],
        [0.48, 0, 1.62, -0.1, 0.44, 0.14, 0, -1, 0.35],
        [0.74, 0, 1.55, 1.15, 0.32, 0.1, 0, -1, -0.1],
        [0.9, 0, 1.12, 2.1, 0.2, 0.065, 0, -1, -0.5],
        [1, 0, 0.62, 2.72, 0.03, 0.012, 0, -1, -0.7],
    ]
    arm = blade(rows)
    first = len(s.pieces)
    s.skin(arm, DARK, 44, 20)
    us = [0.1, 0.24, 0.38, 0.53, 0.67, 0.8, 0.91]
    for v0, v1 in ((0.13, 0.36), (0.38, 0.62), (0.64, 0.87)):
        s.plating(arm, us, [v0, v1], 0.05, ARMOR, gap=0.045, split=0.25, nu=6, nv=4, bevel=0.022, tone=(TRIM, 0.08))
    # The cutting edge is hot along its front half.
    edge = [arm(np.array([u]), np.array([0.0]))[0] for u in np.linspace(0.5, 0.965, 24)]
    s.pipe(edge, 0.022, GLOW, 8, 40)
    s.greebles(arm, (0.04, 0.5), (0.1, 0.9), 16, 0.1)
    s.turned([[0.01, -0.26], [0.2, -0.24], [0.26, -0.18], [0.26, 0.18], [0.2, 0.24], [0.01, 0.26]], TRIM, 24, (0, 0.92, -1.12), rot("y", np.pi / 2))
    s.pipe([[0.1, 0.5, -0.2], [0.14, 0.95, -0.35], [0.1, 1.42, -0.3]], 0.035, DARK)
    s.pipe([[-0.1, 0.55, -0.35], [-0.15, 1.0, -0.5], [-0.1, 1.3, -0.62]], 0.028, TRIM)
    last = len(s.pieces)
    s.copy(first, last, rot("z", TAU / 3))
    s.copy(first, last, rot("z", -TAU / 3))
    for i in range(3):
        a = i / 3 * TAU + TAU / 6
        thruster(s, (0.56 * -np.sin(a), 0.56 * np.cos(a), -1.5), 0.3, 1.1)
    return s


def dart():
    """A hunter: a needle with two thin wings that sweep forward."""
    s = Ship(23)
    body = hull([[0, -2.3, 0.2, 0.18, 0, 0], [0.18, -1.7, 0.4, 0.34, 0, 0], [0.42, -0.6, 0.42, 0.38, 0, 0.02], [0.7, 0.9, 0.27, 0.27, 0, 0], [0.9, 2.3, 0.13, 0.12, 0, -0.05], [1, 3.1, 0.02, 0.02, 0, -0.08]], 2.3)
    s.skin(body, DARK, 34, 32)
    s.plating(body, [0.1, 0.3, 0.52, 0.72, 0.88, 0.97], np.linspace(0, 1, 7), 0.05, ARMOR, gap=0.035, skip=0.04, split=0.25, nu=6, nv=6, tone=(TRIM, 0.08))
    s.greebles(body, (0.04, 0.6), (0, 1), 46, 0.09)
    s.skin(lambda u, v: body(0.51 + 0.012 * u, v) * [1.07, 1.07, 1], GLOW, 2, 36)
    # A slit of an eye on either side of the needle.
    for x in (0.03, 0.47):
        s.pipe([body(np.array([u]), np.array([x + (0.02 if x < 0.2 else 0)]))[0] * [1.06, 1, 1] + [0, 0.07, 0] for u in np.linspace(0.56, 0.84, 9)], 0.024, GLOW, 8, 26)
    rows = [
        [0, 0.22, 0.05, -1.25, 0.62, 0.11, 0, 0, 1],
        [0.2, 0.72, 0.2, -1.35, 0.58, 0.09, 0, 0, 1],
        [0.45, 1.4, 0.34, -1.0, 0.44, 0.07, -0.35, 0, 1],
        [0.72, 1.95, 0.3, 0.0, 0.3, 0.05, -0.9, 0, 0.5],
        [0.9, 2.12, 0.08, 1.15, 0.17, 0.034, -1, 0, 0.1],
        [1, 2.02, -0.12, 2.05, 0.02, 0.01, -1, 0, -0.1],
    ]
    wing = blade(rows)
    first = len(s.pieces)
    s.skin(wing, DARK, 40, 18)
    us = [0.09, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9]
    for a, b in ((0.1, 0.4), (0.6, 0.9)):
        s.plating(wing, us, [a, b], 0.036, ARMOR, gap=0.04, split=0.35, nu=6, nv=4, bevel=0.018, tone=(TRIM, 0.08))
    s.pipe([wing(np.array([u]), np.array([0.0]))[0] for u in np.linspace(0.42, 0.97, 24)], 0.02, GLOW, 8, 40)
    s.greebles(wing, (0.02, 0.25), (0.1, 0.9), 14, 0.08)
    thruster(s, (0.62, 0.17, -1.75), 0.27, 1.3)
    s.copy(first, len(s.pieces), MIRROR)
    # The fin carries a third engine.
    fin = blade([[0, 0, 0.2, -1.0, 0.5, 0.08, 0, 0, 1], [0.5, 0, 0.85, -1.6, 0.36, 0.05, 0, 0, 1], [1, 0, 1.4, -2.35, 0.08, 0.02, 0, 0, 1]])
    s.skin(fin, DARK, 16, 14)
    for a, b in ((0.1, 0.42), (0.58, 0.9)):
        s.plating(fin, [0.15, 0.5, 0.88], [a, b], 0.03, ARMOR, gap=0.035, split=0.3, bevel=0.016)
    thruster(s, (0, 0, -2.15), 0.24, 0.9)
    return s


def guardian():
    """It carries a shield generator behind six petals of armor."""
    s = Ship(37)
    body = hull([[0, -2.0, 0.3, 0.3, 0, 0], [0.25, -1.4, 0.68, 0.66, 0, 0], [0.6, -0.4, 0.86, 0.84, 0, 0], [1, 0.45, 0.6, 0.6, 0, 0]], 2.4)
    s.skin(body, DARK, 24, 44)
    s.plating(body, [0.08, 0.34, 0.62, 0.93], np.linspace(0, 1, 9), 0.09, ARMOR, gap=0.05, skip=0.05, split=0.45, nu=6, nv=6, tone=(TRIM, 0.08))
    s.greebles(body, (0.05, 0.95), (0, 1), 80, 0.14)
    # A dish: u runs outward, v around.
    def dish(u, v):
        a, r = v * TAU, 0.62 + 1.75 * u
        return np.stack([r * np.cos(a), r * np.sin(a), 0.5 - 0.1 * u + 0.62 * u * u], -1)

    def back(u, v):
        return dish(u, v) - np.stack([0 * u, 0 * u, 0.16 + 0 * u], -1)

    for k in range(6):
        a, b = k / 6 + 0.001, (k + 1) / 6 - 0.001
        # Every petal narrows at the root and ends in a blunt point.
        def petal(f):
            return lambda u, v: f(u * (1 - 0.07 * (2 * v - 1) ** 2), a + (b - a) * (0.5 + (v - 0.5) * (0.98 + 0.02 * np.sin(np.pi * np.clip(u, 0, 1)))))

        for f, side in ((petal(dish), -1), (petal(back), 1)):
            s.plate(f, 0.02, 0.3, 0.05, 0.95, 0.05, TRIM if k % 3 == 1 else ARMOR, nu=6, nv=7, bevel=0.03, sink=0.1, side=side)
            s.plate(f, 0.32, 0.78, 0.03, 0.48, 0.06, ARMOR, nu=6, nv=7, bevel=0.03, sink=0.1, side=side)
            s.plate(f, 0.32, 0.78, 0.52, 0.97, 0.06, ARMOR, nu=6, nv=7, bevel=0.03, sink=0.1, side=side)
            s.plate(f, 0.81, 1.0, 0.08, 0.92, 0.07, ARMOR, nu=6, nv=7, bevel=0.03, sink=0.1, side=side)
        q = petal(dish)
        s.pipe([q(np.array([u]), np.array([0.5]))[0] + [0, 0, 0.05] for u in np.linspace(0.3, 0.8, 8)], 0.035, GLOW, 8, 16)
        s.pipe([q(np.array([1.02]), np.array([v]))[0] for v in np.linspace(0.12, 0.88, 7)], 0.03, GLOW, 8, 14)
        c = (a + b) / 2 * TAU
        s.pipe([[0.6 * np.cos(c), 0.6 * np.sin(c), -0.9], [1.25 * np.cos(c), 1.25 * np.sin(c), -0.35], [1.6 * np.cos(c), 1.6 * np.sin(c), 0.45]], 0.07, DARK, 10, 14)
        s.box([0.3, 0.2, 0.55], (1.15 * np.cos(c), 1.15 * np.sin(c), -0.42), TRIM, 0.04, rot("z", c) @ rot("y", 0.7))
    # The generator: rings around a bright heart.
    for r, z in ((0.62, 0.6), (0.5, 0.82), (0.38, 1.04)):
        s.turned([[r - 0.07, z - 0.05], [r, z - 0.07], [r + 0.05, z - 0.02], [r + 0.04, z + 0.05], [r - 0.03, z + 0.07], [r - 0.08, z + 0.03]], TRIM, 44)
    s.turned([[0.5, 0.42], [0.46, 0.7], [0.34, 0.76], [0.3, 0.98], [0.2, 1.02]], DARK, 36)
    s.turned([[0.27 * np.cos(a), 1.02 + 0.3 * np.sin(a)] for a in np.linspace(0, np.pi / 2 - 0.02, 9)], GLOW, 32)
    for k in range(6):
        b = s.box([0.07, 0.1, 0.62], (0, 0.52, 0.8), DARK, 0.015, rot("x", 0.42))
        b["v"] = b["v"] @ rot("z", k / 6 * TAU + 0.26).T
    for i in range(4):
        a = i / 4 * TAU + TAU / 8
        thruster(s, (0.62 * np.cos(a), 0.62 * np.sin(a), -1.7), 0.32, 1.1)
    return s


def gunner():
    """A long rail gun with a ship built around its breech."""
    s = Ship(53)
    body = hull([[0, -2.5, 0.42, 0.36, 0, -0.1], [0.2, -1.9, 0.82, 0.62, 0, -0.08], [0.6, -0.5, 0.96, 0.72, 0, -0.06], [0.88, 0.45, 0.74, 0.58, 0, -0.04], [1, 0.8, 0.5, 0.42, 0, 0]], 3.4)
    s.skin(body, DARK, 26, 48)
    s.plating(body, [0.06, 0.26, 0.46, 0.68, 0.94], np.linspace(0.02, 1.02, 11), 0.1, ARMOR, gap=0.05, skip=0.06, split=0.45, nu=6, nv=6, tone=(TRIM, 0.09))
    s.greebles(body, (0.04, 0.95), (0, 1), 90, 0.15)
    # Two rails, stepped toward the muzzle, with the charge between them.
    for y in (-1, 1):
        rail = hull([[0, -0.6, 0.36, 0.17, 0, y * 0.36], [0.3, 0.9, 0.34, 0.17, 0, y * 0.35], [0.7, 2.6, 0.26, 0.13, 0, y * 0.29], [1, 3.9, 0.2, 0.1, 0, y * 0.25]], 5)
        s.skin(rail, DARK, 18, 24)
        for a, b in ((0.03, 0.22), (0.28, 0.47), (0.53, 0.72), (0.78, 0.97)):
            s.plating(rail, np.linspace(0.16, 0.985, 8), [a, b], 0.045, ARMOR, gap=0.035, split=0.2, bevel=0.018, tone=(TRIM, 0.12))
    for i, z in enumerate((1.0, 1.65, 2.3, 2.95)):
        k = 1 - 0.09 * i
        for x in (-1, 1):
            s.box([0.09 * k, 0.86 * k, 0.24], (x * 0.36 * k, 0, z), TRIM, 0.025)
            s.box([0.12 * k, 0.2 * k, 0.34], (x * 0.38 * k, 0, z), DARK, 0.03)
    s.box([0.13, 0.17, 3.3], (0, 0, 2.05), GLOW, 0.03, taper=0.7)
    s.box([0.62, 0.95, 0.3], (0, 0, 3.72), ARMOR, 0.06)
    s.box([0.7, 0.3, 0.2], (0, 0, 3.72), TRIM, 0.04)
    s.turned([[0.1, 3.86], [0.18, 3.88], [0.2, 3.98], [0.15, 4.04], [0.11, 3.98], [0.1, 3.88]], TRIM, 28)
    s.turned([[0.01, 3.9], [0.1, 3.89]], GLOW, 24)
    # The gunner aims with an eye of its own, under the barrel.
    n = len(s.pieces)
    eye(s, 0.35, 0.3, 32)
    s.turned([[0.2, -0.6], [0.32, -0.45], [0.34, 0.2]], ARMOR, 28)
    s.move(n, None, (0.55, -0.72, 0.5))
    # Heat sinks stand on its back, brackets hold the short wings.
    for x in (-1, 1):
        for i in range(6):
            s.box([0.05, 0.72 - 0.05 * i, 0.9 - 0.08 * i], (x * (0.2 + 0.12 * i), 0.85 - 0.06 * i, -1.25), ARMOR if i % 2 else TRIM, 0.015, rot("z", -x * 0.1 * i))
        first = len(s.pieces)
        rows = [[0, 0.7, -0.05, -1.0, 0.7, 0.16, 0, 0, 1], [0.4, 1.35, -0.3, -0.85, 0.62, 0.13, 0, 0, 1], [0.8, 1.85, -0.8, -0.2, 0.42, 0.08, 0, 0, 1], [1, 1.95, -1.2, 0.35, 0.12, 0.03, 0, 0, 1]]
        wing = blade(rows)
        s.skin(wing, DARK, 20, 18)
        for a, b in ((0.1, 0.4), (0.6, 0.9)):
            s.plating(wing, [0.1, 0.36, 0.62, 0.9], [a, b], 0.05, ARMOR, gap=0.045, split=0.4, nu=6, bevel=0.022)
        s.pipe([wing(np.array([u]), np.array([0.0]))[0] for u in np.linspace(0.3, 0.95, 12)], 0.022, GLOW, 8, 22)
        if x < 0:
            s.move(first, MIRROR, mirror=True)
        thruster(s, (x * 0.62, -0.08, -2.45), 0.44, 1.2)
        s.pipe([[x * 0.5, 0.45, -0.3], [x * 0.62, 0.62, 0.4], [x * 0.3, 0.5, 1.1]], 0.06, DARK)
        s.pipe([[x * 0.4, 0.5, -0.5], [x * 0.5, 0.75, 0.2], [x * 0.2, 0.52, 0.9]], 0.04, TRIM)
    return s


def veil():
    """A wide crescent without a straight line in it. It has no windows."""
    s = Ship(71)
    s.colors = {ARMOR: ((0.1, 0.08, 0.165), (0.23, 0.19, 0.34), 0.25, 0), TRIM: ((0.3, 0.28, 0.4), (0.46, 0.43, 0.58), 0.26, 0)}

    def surface(u, v):
        x = 2 * u - 1
        k = np.abs(x)
        a = v * TAU
        chord = 1.5 * (1 - k**2.2) ** 0.62 + 0.03
        thick = 0.86 * (1 - k**1.6) ** 1.15 + 0.12 * (1 - k) + 0.012
        c = np.cos(a)
        y = np.sin(a) * (1 - 0.55 * np.clip(c, 0, 1)) * np.where(np.sin(a) > 0, 1.0, 0.62)
        z = 0.7 * c * chord + 1.9 * k**2.1 - 0.5
        return np.stack([5.0 * np.sin(x * 1.24) / np.sin(1.24), 0.55 - 1.5 * k**2.4 + thick * y, z], -1)

    s.skin(surface, DARK, 90, 44)
    # Long scales run from the middle to the tips.
    us = np.concatenate([[0.03, 0.1, 0.18, 0.27, 0.36, 0.455], 1 - np.array([0.455, 0.36, 0.27, 0.18, 0.1, 0.03])])
    top, low = [0.035, 0.13, 0.25, 0.37, 0.48], [0.52, 0.63, 0.75, 0.87, 0.965]
    for vs in (top, low):
        s.plating(surface, us, vs, 0.05, ARMOR, gap=0.035, split=0.22, nu=8, nv=7, bevel=0.022, tone=(TRIM, 0.05))
    # A thin line of light follows the leading edge.
    s.pipe([surface(np.array([u]), np.array([0.0]))[0] for u in np.linspace(0.03, 0.44, 24)], 0.024, GLOW, 8, 50)
    s.pipe([surface(np.array([u]), np.array([0.0]))[0] for u in np.linspace(0.56, 0.97, 24)], 0.024, GLOW, 8, 50)
    # The lance sits in the bow, between two horns.
    n = len(s.pieces)
    eye(s, 0, 0.42, 44)
    s.turned([[0.3, -1.1], [0.52, -0.8], [0.56, -0.1]], ARMOR, 40)
    s.move(n, None, (0, 0.5, 0.98))
    for x in (-1, 1):
        horn = blade([[0, x * 0.5, 0.55, 0.2, 0.3, 0.15, -x, 0, 0], [0.5, x * 0.86, 0.45, 1.3, 0.22, 0.1, -x, 0, 0], [1, x * 0.5, 0.3, 2.5, 0.02, 0.012, -x, 0, 0]])
        s.skin(horn, ARMOR, 24, 16)
        # Four trailing feelers.
        for i, (a, l) in enumerate(((0.9, 3.0), (2.1, 2.3))):
            z0 = -1.25 + 0.5 * i
            f = blade([[0, x * a, 0.35 - 0.2 * i, z0, 0.2, 0.1, x, 0, 0], [0.45, x * (a + 0.25), -0.05 - 0.3 * i, z0 - l * 0.45, 0.13, 0.06, x, 0, 0], [1, x * (a + 0.1), -0.55 - 0.3 * i, z0 - l, 0.012, 0.01, x, 0, 0]])
            s.skin(f, ARMOR, 26, 12)
            s.pipe([f(np.array([u]), np.array([0.0]))[0] for u in np.linspace(0.12, 0.9, 10)], 0.014, GLOW, 6, 24)
    s.greebles(surface, (0.2, 0.8), (0.4, 0.6), 60, 0.12)
    return s


def foundry():
    """A shipyard that eats ships: two leaves of armor around a furnace."""
    s = Ship(97)
    s.colors = {ARMOR: ((0.06, 0.066, 0.076), (0.135, 0.14, 0.15), 0.42, 0)}
    R = 1.9

    def ball(r):
        return lambda u, v: np.stack([r * np.sin(u) * np.sin(v), r * np.cos(u), r * np.sin(u) * np.cos(v)], -1)

    # The wall behind and around the fire.
    inner, outer = ball(R * 0.97), ball(R * 1.22)
    s.skin(lambda u, v: ball(R * 1.12)(0.04 + (np.pi - 0.08) * u, 0.62 + (TAU - 1.24) * v), DARK, 36, 60, wrap=False)
    s.plating(outer, np.linspace(0.12, np.pi - 0.12, 8), np.linspace(0.95, TAU - 0.95, 13), 0.12, ARMOR, gap=0.07, skip=0.06, split=0.5, nu=6, nv=6, bevel=0.045, sink=0.2, side=-1, tone=(TRIM, 0.07))
    s.greebles(outer, (0.3, 2.8), (1.0, 5.2), 150, 0.24, side=-1)
    # Windows and work lights, by the hundred.
    for _ in range(260):
        u, v = s.random.uniform(0.35, 2.8), s.random.uniform(1.0, 5.3)
        p = ball(R * 1.285)(np.array([u]), np.array([v]))[0]
        n = p / np.linalg.norm(p)
        t = np.cross([0, 1, 0], n)
        t /= np.linalg.norm(t)
        m = np.stack([t, np.cross(n, t), n], 1)
        for i in range(int(s.random.integers(1, 5))):
            s.box([0.05, 0.028, 0.05], p + t * 0.075 * i, WINDOW, 0.006, m)
    # Two leaves close over the fire. The game swings them open.
    for x, first in ((1, None), (-1, None)):
        n = len(s.pieces)
        lid = ball(R * 1.24)
        s.plating(lid, np.linspace(0.42, np.pi - 0.42, 6), [0.03, 0.34, 0.66, 0.98], 0.13, ARMOR, gap=0.06, split=0.35, nu=7, nv=6, bevel=0.045, sink=0.16, side=-1, tone=(TRIM, 0.12), door=1)
        s.skin(lambda u, v: ball(R * 1.17)(0.4 + (np.pi - 0.8) * u, 0.02 + 0.98 * v), DARK, 24, 14, wrap=False, door=1)
        s.greebles(lid, (0.6, 2.5), (0.15, 0.9), 18, 0.2, side=-1, door=1)
        s.pipe([ball(R * 1.27)(np.array([u]), np.array([0.02]))[0] for u in np.linspace(0.5, 2.64, 16)], 0.05, TRIM, 10, 30, door=1)
        if x < 0:
            s.move(n, MIRROR, mirror=True)
            for p in s.pieces[n:]:
                p["door"] = -1
    # The spine: decks above and below, with the chimneys behind.
    for y in (-1, 1):
        s.turned([[1.5, -0.3], [1.72, -0.2], [1.74, 0.16], [1.55, 0.3], [0.9, 0.36], [0.84, 0.75], [0.7, 0.86], [0.25, 0.9]], ARMOR, 48, (0, y * 2.05, -0.1), rot("x", -y * np.pi / 2))
        s.turned([[1.76, -0.08], [1.8, -0.05], [1.8, 0.05], [1.76, 0.08]], GLOW, 60, (0, y * 2.05, -0.1), rot("x", -y * np.pi / 2))
        for i in range(56):
            a = i / 56 * TAU
            if s.random.random() < 0.7:
                s.box([0.07, 0.05, 0.05], (0.88 * np.sin(a), y * 2.62, -0.1 + 0.88 * np.cos(a)), WINDOW, 0.008, rot("y", a))
        for i in range(16):
            a = i / 16 * TAU + 0.1
            s.box([0.3, 0.16 + 0.2 * s.random.random(), 0.42], (1.25 * np.sin(a), y * 2.42, -0.1 + 1.25 * np.cos(a)), int(s.random.choice([DARK, ARMOR, TRIM])), 0.03, rot("y", a))
    for x, z, h in ((-0.8, -0.9, 3.7), (0.0, -1.1, 4.6), (0.8, -0.9, 3.3)):
        lean = rot("x", -np.pi / 2 - 0.85)
        s.turned([[0.4, 0], [0.44, 0.1], [0.36, 0.6], [0.32, h - 1.2], [0.4, h - 1.1], [0.4, h - 0.7], [0.27, h - 0.55], [0.24, h - 0.02], [0.2, h - 0.1]], ARMOR, 28, (x, 1.35, z), lean)
        s.turned([[0.01, h - 0.18], [0.2, h - 0.16]], GLOW, 24, (x, 1.35, z), lean)
        for k in range(4):
            s.turned([[0.33, -0.05 + 0.8 + 0.42 * k], [0.41, -0.04 + 0.8 + 0.42 * k], [0.41, 0.04 + 0.8 + 0.42 * k], [0.33, 0.05 + 0.8 + 0.42 * k]], TRIM, 28, (x, 1.35, z), lean)
    # Four claws reach around the fire, like those of the drones it builds.
    n = len(s.pieces)
    rows = [
        [0, 1.7, 0, -2.1, 0.95, 0.5, 0, 0, 1],
        [0.18, 2.7, 0, -2.15, 1.0, 0.46, 0.3, 0, 1],
        [0.42, 4.0, 0, -1.1, 0.95, 0.4, 0.85, 0, 0.5],
        [0.66, 4.45, 0, 0.8, 0.78, 0.3, 1, 0, -0.1],
        [0.86, 3.95, 0, 2.8, 0.46, 0.18, 0.9, 0, -0.45],
        [1, 2.9, 0, 4.3, 0.04, 0.03, 0.75, 0, -0.65],
    ]
    claw = blade(rows)
    s.skin(claw, DARK, 56, 22)
    for a, b in ((0.09, 0.25), (0.27, 0.43), (0.57, 0.73), (0.75, 0.91)):
        s.plating(claw, [0.05, 0.16, 0.27, 0.38, 0.49, 0.6, 0.71, 0.82, 0.93], [a, b], 0.09, ARMOR, gap=0.07, split=0.45, nu=7, nv=4, bevel=0.035, tone=(TRIM, 0.1))
    s.greebles(claw, (0.03, 0.7), (0.05, 0.95), 26, 0.2)
    inner_edge = np.array([0.5])
    s.pipe([claw(np.array([u]), inner_edge)[0] for u in np.linspace(0.28, 0.97, 34)], 0.045, GLOW, 8, 60)
    for u in np.linspace(0.12, 0.62, 12):
        p = claw(np.array([u]), np.array([0.25]))[0]
        s.box([0.1, 0.06, 0.06], p + [0, 0.12, 0], WINDOW, 0.01)
    s.pipe([[1.2, 0.3, -1.4], [2.2, 0.42, -1.6], [3.1, 0.34, -1.3]], 0.11, TRIM)
    s.pipe([[1.2, -0.3, -1.4], [2.2, -0.42, -1.6], [3.1, -0.34, -1.3]], 0.08, DARK)
    s.move(n, rot("z", 0.75))
    m = len(s.pieces)
    for a in (np.pi - 1.5, np.pi, TAU - 1.5):
        s.copy(n, m, rot("z", a))
    # The crane that pulls ships in, on the right hand side.
    def truss(a, b, w, n):
        a, b = np.array(a, float), np.array(b, float)
        d = b - a
        l = np.linalg.norm(d)
        d /= l
        side = np.cross(d, [0, 0, 1.0])
        side /= np.linalg.norm(side)
        up = np.cross(side, d)
        c = [(side * i + up * j) * w for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
        for q in c:
            s.pipe([a + q, (a + b) / 2 + q * 0.8, b + q * 0.55], 0.045, ARMOR, 8, 6)
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            for k in range(4):
                e, g = c[k], c[(k + 1) % 4]
                s.pipe([a + d * l * t0 + e * (1 - 0.45 * t0), a + d * l * (t0 + t1) / 2 + (e + g) * 0.5 * (1 - 0.45 * t0), a + d * l * t1 + g * (1 - 0.45 * t1)], 0.024, DARK, 6, 4)

    truss([2.0, 0.6, -0.3], [6.6, 1.7, 1.2], 0.3, 11)
    truss([2.0, -0.7, -0.4], [4.4, 1.0, 0.45], 0.2, 7)
    s.box([0.8, 0.62, 0.8], (6.7, 1.7, 1.25), ARMOR, 0.08)
    s.box([0.5, 0.16, 0.05], (6.7, 1.75, 1.67), WINDOW, 0.01)
    s.pipe([[6.8, 1.4, 1.3], [6.85, 0.9, 1.35], [6.8, 0.3, 1.4]], 0.05, DARK)
    n = len(s.pieces)
    s.turned([[0.2, -0.2], [0.46, -0.16], [0.5, 0.05], [0.3, 0.16], [0.1, 0.2]], TRIM, 30)
    s.turned([[0.01, -0.21], [0.34, -0.2], [0.36, -0.17]], GLOW, 30)
    for i in range(3):
        claw = blade([[0, 0.4, 0, 0, 0.16, 0.08, -1, 0, 0], [0.5, 0.72, 0, -0.5, 0.14, 0.06, -1, 0, 0], [1, 0.34, 0, -1.0, 0.02, 0.012, -1, 0, 0]])
        k = len(s.pieces)
        s.skin(claw, ARMOR, 16, 12)
        s.move(k, rot("z", i / 3 * TAU))
    s.move(n, rot("x", -np.pi / 2), (6.8, 0.15, 1.4))
    # On the left hang three drones that are not finished yet.
    truss([-2.0, 0.2, -0.4], [-7.0, 0.7, 0.3], 0.26, 12)
    for i in range(3):
        k = len(s.pieces)
        frame = hull([[0, -1.7, 0.2, 0.2, 0, 0], [0.4, -0.5, 0.5, 0.5, 0, 0], [0.75, 0.6, 0.46, 0.46, 0, 0], [1, 1.2, 0.3, 0.3, 0, 0]], 2.2)
        s.skin(frame, DARK, 16, 24)
        s.plating(frame, [0.1, 0.36, 0.64, 0.92], np.linspace(0, 1, 7), 0.05, ARMOR, gap=0.05, skip=[0.1, 0.45, 0.75][i], split=0.4, bevel=0.02, tone=(BONE, 0.15))
        s.turned([[0.3, 1.16], [0.36, 1.2], [0.34, 1.34], [0.22, 1.36]], TRIM, 28)
        if i == 0:
            s.turned([[0.01, 1.24], [0.2, 1.22]], GLOW, 24)
        arm = blade([[0, 0.3, 0, -0.5, 0.36, 0.14, 0, 0, 1], [0.4, 1.0, 0, -0.3, 0.32, 0.11, 0.6, 0, 0.8], [0.75, 1.2, 0, 0.7, 0.2, 0.07, 1, 0, 0], [1, 0.8, 0, 1.6, 0.02, 0.012, 0.8, 0, -0.6]])
        for q in range(3 - i):
            g = len(s.pieces)
            s.skin(arm, ARMOR, 22, 14)
            s.move(g, rot("z", q / 3 * TAU + np.pi / 2))
        x = -3.7 - i * 1.55
        s.move(k, rot("y", 0.1) * 0.92, (x, -0.95, 0.35 + 0.1 * i))
        for z in (-0.35, 0.35):
            s.pipe([[x, 0.5, 0.05], [x, 0.0, 0.2 + z], [x, -0.5, 0.35 + z]], 0.05, DARK, 8, 8)
        s.box([0.12, 0.06, 0.06], (x + 0.6, 0.86, 0.5), WINDOW, 0.01)
    # The grate in front of the fire, and the pool itself.
    s.turned([[R * 0.985 * np.sin(a), R * 0.985 * np.cos(a) - 0.12] for a in np.linspace(1.35, 0.01, 18)], HEAT, 56)
    for i in range(-2, 3):
        x = i * 0.52
        h = np.sqrt(max(0.1, (R * 1.02) ** 2 - x * x))
        s.pipe([[x, h * np.sin(a) * 0.98, h * np.cos(a)] for a in np.linspace(-1.1, 1.1, 9)], 0.05, DARK, 8, 18)
    for y in (-0.8, 0, 0.8):
        h = np.sqrt((R * 1.03) ** 2 - y * y)
        s.pipe([[h * np.sin(a), y, h * np.cos(a)] for a in np.linspace(-0.95, 0.95, 9)], 0.045, DARK, 8, 18)
    return s


def mine():
    s = Ship(5)

    def ball(u, v):
        return np.stack([1.0 * np.sin(u) * np.cos(v), 1.0 * np.cos(u), 1.0 * np.sin(u) * np.sin(v)], -1)

    s.skin(lambda u, v: ball(0.01 + (np.pi - 0.02) * u, v * TAU), DARK, 20, 32)
    s.plating(ball, [0.18, 0.62, 1.32, 1.82, 2.52, 2.96], np.linspace(0, TAU, 9), 0.1, ARMOR, gap=0.07, skip=0.1, split=0.3, nu=5, nv=5, bevel=0.03, tone=(TRIM, 0.2), side=1)
    s.skin(lambda u, v: ball(np.pi / 2 - 0.07 + 0.14 * u, v * TAU) * 1.03, GLOW, 2, 48)
    g = (1 + 5**0.5) / 2
    for a in (-1, 1):
        for b in (-1, 1):
            for p in ((0, a, b * g), (a, b * g, 0), (b * g, 0, a)):
                d = np.array(p, float) / np.linalg.norm(p)
                t = np.cross(d, [0.3, 0.9, 0.1])
                t /= np.linalg.norm(t)
                m = np.stack([t, np.cross(d, t), d], 1)
                s.turned([[0.2, 0.9], [0.22, 1.06], [0.14, 1.14], [0.1, 1.5], [0.02, 1.86]], ARMOR, 14, (0, 0, 0), m)
                s.turned([[0.11, 1.28], [0.15, 1.3], [0.15, 1.35], [0.1, 1.37]], GLOW, 14, (0, 0, 0), m)
    return s


ships = {"drone": (drone, 1024), "dart": (dart, 1024), "guardian": (guardian, 1024), "gunner": (gunner, 1024), "veil": (veil, 1024), "foundry": (foundry, 2048), "mine": (mine, 512)}
