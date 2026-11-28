"""
Market stalls in eight facings. The stall is modelled as a few solid parts (a counter of goods, four
posts, a striped sloping awning with a scalloped valance) and drawn from the game's viewpoint, turned
in 45 degree steps, so every facing is the same stall. Its front (the goods, where you shop) faces
the way it's named: down is toward you.

Facings, clockwise from the top of the screen: up, upright, right, downright, down, downleft, left,
upleft (one word each, so the editor can step through them: see world/turn.ts).
"""
import math

from core import Sprite
from sprites import _with_shadow

FACINGS = ['up', 'upright', 'right', 'downright', 'down', 'downleft', 'left', 'upleft']
# awning colours: red, then the custom stall's choices
STALL_COLOURS = {'red': 'R', 'blue': 'U', 'green': 'G', 'yellow': 'y', 'purple': 'v', 'orange': 'r', 'teal': 'T', 'pink': 'P'}
GOODS = ['R', 'G', 'y', 'r', 'P', 'G', 'y']


def _parts(stripe):
    """Surface points of the stall facing down: (x across, y toward you, z up, colour, normal (nx, ny, nz))."""
    pts = []
    step = 0.5

    def rng(a, b):
        n = int(round((b - a) / step))
        return [a + i * step for i in range(n + 1)]

    def box(x0, x1, y0, y1, z0, z1, side, top, front=None):
        for x in rng(x0, x1):
            for y in rng(y0, y1):
                pts.append((x, y, z1, top, (0, 0, 1)))
        for x in rng(x0, x1):
            for z in rng(z0, z1):
                pts.append((x, y1, z, front or side, (0, 1, 0)))
                pts.append((x, y0, z, side, (0, -1, 0)))
        for y in rng(y0, y1):
            for z in rng(z0, z1):
                pts.append((x0, y, z, side, (-1, 0, 0)))
                pts.append((x1, y, z, side, (1, 0, 0)))

    # posts, front and back
    for px in (-9.5, 8.5):
        for py in (-4.5, 3.5):
            box(px, px + 1, py, py + 1, 0, 16, 'B', 'B')
    # the counter, its front planked
    box(-11, 11, 0.5, 5, 0, 7, 'B', 't')
    for x in rng(-11, 11):
        if int((x + 11) / 2) % 2 == 0 and (x * 2) % 2 == 0:
            for z in rng(0.5, 6):
                pts.append((x, 5.01, z, 'b', (0, 1, 0)))
    # goods along the counter top
    for k, c in enumerate(GOODS):
        gx = -8 + k * 2.7
        for dx in (0, 0.5, 1):
            for dy in (2, 2.5, 3):
                pts.append((gx + dx, dy, 7.6, c, (0, 0, 1)))
                pts.append((gx + dx, dy, 8.1, 'W' if dx == 0 and dy == 2 else c, (0, 0, 1)))
    # the awning: sloping down toward the front, striped across
    for x in rng(-12, 12):
        for y in rng(-6, 6.5):
            z = 18 - (y + 6) * 0.25
            c = stripe if int((x + 12) // 2) % 2 == 0 else 'W'
            pts.append((x, y, z, c, (0, 0.3, 1)))
    # the valance at its front edge, scalloped
    for x in rng(-12, 12):
        drop = 2.5 if int((x + 12) // 2) % 2 == 0 else 1.5
        for z in rng(14.9 - drop, 14.9):
            pts.append((x, 6.6, z, stripe if int((x + 12) // 2) % 2 == 0 else 'W', (0, 1, 0)))
    return pts


# the colours a part darkens to on a face turned from the light
SHADE = {'t': 'B', 'B': 'b', 'b': 'O', 'W': 'k', 'k': 'k'}


def market_stall(stripe='R', facing='down'):
    """A market stall in colour `stripe`, its front facing `facing`."""
    turn = (FACINGS.index(facing) - FACINGS.index('down')) * math.pi / 4   # clockwise on screen
    ca, sa = math.cos(turn), math.sin(turn)
    s = Sprite()
    depth = {}
    for x, y, z, c, (nx, ny, nz) in _parts(stripe):
        # turn about the stall's centre (screen clockwise: down -> downleft -> left ...)
        rx = x * ca - y * sa
        ry = x * sa + y * ca
        rnx = nx * ca - ny * sa
        rny = nx * sa + ny * ca
        sx = int(round(16 + rx))
        sy = int(round(25 + ry * 0.5 - z))
        if not (0 <= sx < 32 and 0 <= sy < 32):
            continue
        d = ry * 0.8 + z * 0.6
        if depth.get((sx, sy), -1e9) >= d:
            continue
        depth[(sx, sy)] = d
        # the light comes from the upper left: faces turned right or away are shaded
        if nz < 0.5 and (rnx > 0.3 or rny < -0.3):
            c = SHADE.get(c, c)
        s.set(sx, sy, c)
    s.outline()
    return _with_shadow(s, 16, 26, 12, 1.5)


STALLS = [(f'market_stall_{name}_{f}', (lambda c=c, f=f: market_stall(c, f)))
          for name, c in STALL_COLOURS.items() for f in FACINGS]
