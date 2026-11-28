"""Foliage and the land's odds and ends, for outdoor maps: big trees (48x64), and bushes, shrubs, ferns,
flowers, stumps, logs and rocks (32x32). In the town's style: clumped leaves in three greens, a dark
outline, a soft shadow at the foot.

  TREES    oak, pine, birch, willow, autumn maple, a bare dead tree, a young sapling
  FOLIAGE  round bush, flowering bush, berry-less shrub, hedge, fern, tall grass, reeds, wildflowers,
           mushrooms ring, stump, fallen log, small rock, big rock, mossy boulder
"""
from core import Sprite


def _shadow(s, cx, cy, rx, ry):
    """A soft dark oval under it, where nothing else is drawn."""
    sh = Sprite(s.w, s.h)
    sh.ellipse(cx, cy, rx, ry, 'K')
    for y in range(s.h):
        for x in range(s.w):
            if s.px[y][x] is None and sh.px[y][x]: s.px[y][x] = 'K'
    return s


def _leaves(s, clumps, dark='g', mid='G', light='L'):
    """Clumps of leaves: dark under, mid over, a light patch up and left on the bigger clumps."""
    for cx, cy, r in clumps: s.ellipse(cx, cy, r, r, dark)
    for cx, cy, r in clumps: s.ellipse(cx - 1, cy - 1, r - 1.2, r - 1.2, mid)
    for cx, cy, r in clumps:
        if r >= 3: s.ellipse(cx - 2, cy - 2, max(1.0, r - 3.2), max(1.0, r - 3.2), light)


def _trunk(s, x0, y0, x1, y1, bark='B', dark='b', lit='t'):
    s.rect(x0, y0, x1, y1, bark); s.rect(x1 - 1, y0, x1, y1, dark); s.rect(x0 + 1, y0 + 2, x0 + 1, y1 - 2, lit)
    s.set(x0 - 1, y1, bark); s.set(x1 + 1, y1, dark)                       # roots


def _speckle(s, points, c):
    for x, y in points: s.set(x, y, c)


# ------------------------------------------------------------------ trees (48 x 64)

def oak():
    s = Sprite(48, 64)
    _trunk(s, 21, 40, 27, 59)
    s.rect(18, 44, 20, 45, 'B'); s.rect(28, 42, 30, 43, 'b')               # branch stubs
    _leaves(s, [(24, 24, 13), (12, 30, 8), (36, 30, 8), (16, 15, 8), (32, 15, 8), (24, 9, 8), (24, 36, 8)])
    _speckle(s, [(14, 24), (31, 22), (22, 31), (27, 13), (18, 35), (34, 34)], 'g')
    s.outline()
    return _shadow(s, 24, 60, 14, 3)


def pine():
    s = Sprite(48, 64)
    _trunk(s, 22, 50, 26, 59)
    for i, (y, half) in enumerate([(8, 4), (16, 8), (24, 11), (32, 14), (41, 17)]):   # tiers, widening down
        for k in range(9):
            w = half * (k + 2) // 10
            s.rect(24 - w, y + k, 24 + w, y + k, 'T' if k < 7 else 'g')
        for x in range(24 - half + 2, 24 + half - 1, 3): s.set(x, y + 8, 'g')         # ragged hem
        s.rect(24 - half // 3, y + 2, 24 - half // 3 + 1, y + 5, 'G')                   # lit side
    s.set(24, 6, 'T'); s.set(24, 7, 'T')
    s.outline()
    return _shadow(s, 24, 60, 12, 3)


def birch():
    s = Sprite(48, 64)
    s.rect(22, 34, 25, 59, 'W'); s.rect(25, 34, 25, 59, 's')
    for y in (38, 43, 47, 52, 56): s.rect(22, y, 23 + (y % 2), y, 'K')     # bark marks
    s.set(21, 59, 'W'); s.set(26, 59, 's')
    _leaves(s, [(24, 20, 10), (14, 26, 6), (34, 26, 6), (19, 12, 6), (30, 13, 6), (24, 30, 6)], 'g', 'L', 'y')
    _speckle(s, [(17, 22), (29, 19), (23, 27), (26, 11)], 'G')
    s.outline()
    return _shadow(s, 24, 60, 11, 3)


def willow():
    s = Sprite(48, 64)
    _trunk(s, 21, 38, 27, 59)
    _leaves(s, [(24, 18, 12), (13, 22, 7), (35, 22, 7), (24, 10, 8)], 'g', 'G', 'L')
    for x in range(9, 40, 2):                                                # long hanging fronds
        top = 20 + abs(24 - x) // 3
        for y in range(top, top + 18 + (x * 7) % 9):
            s.set(x, y, 'G' if (x + y) % 5 else 'L')
        s.set(x, top + 18 + (x * 7) % 9, 'g')
    s.outline()
    return _shadow(s, 24, 60, 15, 3)


def maple():
    """An autumn maple: orange and red leaves, a few gold."""
    s = Sprite(48, 64)
    _trunk(s, 21, 40, 27, 59)
    _leaves(s, [(24, 24, 13), (12, 30, 8), (36, 30, 8), (16, 15, 8), (32, 15, 8), (24, 9, 8)], 'R', 'r', 'y')
    _speckle(s, [(14, 24), (31, 22), (22, 31), (27, 13), (35, 33)], 'R')
    for x, y in ((10, 50), (34, 54), (16, 57), (30, 47)): s.set(x, y, 'r')    # fallen leaves
    s.outline()
    return _shadow(s, 24, 60, 14, 3)


def dead_tree():
    s = Sprite(48, 64)
    _trunk(s, 21, 22, 26, 59, 'H', 'b', 'k')
    for x0, y0, dx, n in ((21, 30, -1, 9), (26, 26, 1, 10), (22, 22, -1, 6), (25, 20, 1, 7), (23, 16, 0, 6)):
        x, y = x0, y0
        for k in range(n):
            s.set(x, y, 'H'); s.set(x, y + 1, 'b')
            x += dx
            y -= 1 if k % 2 == 0 else 0
    s.outline()
    return _shadow(s, 24, 60, 10, 2.5)


def sapling():
    s = Sprite(48, 64)
    s.rect(23, 46, 24, 59, 'B'); s.rect(24, 46, 24, 59, 'b')
    _leaves(s, [(24, 40, 7), (19, 44, 4), (29, 44, 4), (24, 34, 4)])
    s.outline()
    return _shadow(s, 24, 60, 8, 2)


TREES = [('oak_tree', oak), ('pine_tree', pine), ('birch_tree', birch), ('willow_tree', willow), ('maple_tree', maple),
         ('dead_tree', dead_tree), ('sapling', sapling)]


# ------------------------------------------------------------------ foliage and the like (32 x 32)

def round_bush():
    s = Sprite()
    _leaves(s, [(16, 20, 7), (10, 23, 5), (22, 23, 5), (16, 15, 5)])
    _speckle(s, [(12, 19), (20, 18), (16, 23)], 'g')
    s.outline()
    return _shadow(s, 16, 28, 10, 2)


def flower_bush():
    s = round_bush()
    for x, y in ((11, 18), (18, 15), (21, 21), (14, 23), (17, 19), (9, 22)):
        s.set(x, y, 'y'); s.set(x + 1, y, 'W'); s.set(x, y + 1, 'W')
    return s


def shrub():
    s = Sprite()
    _leaves(s, [(16, 22, 5), (11, 24, 3), (21, 24, 3)], 'g', 'T', 'G')
    s.outline()
    return _shadow(s, 16, 28, 8, 1.6)


def hedge():
    s = Sprite()
    s.rect(2, 12, 29, 27, 'g'); s.rect(3, 12, 28, 24, 'G'); s.rect(3, 12, 28, 14, 'L')
    for x in range(3, 29, 3): s.set(x, 16 + x % 4, 'g'); s.set(x + 1, 20 + x % 3, 'L')
    s.outline()
    return _shadow(s, 16, 28, 15, 1.5)


def fern():
    s = Sprite()
    for ang, (dx, dy) in enumerate(((-6, -7), (6, -7), (-9, -2), (9, -2), (0, -10))):
        for k in range(8):
            x = 16 + dx * k // 8
            y = 26 + dy * k // 8
            s.set(x, y, 'T')
            if k % 2: s.set(x - 1, y, 'G'); s.set(x + 1, y, 'G')
    s.outline()
    return _shadow(s, 16, 28, 7, 1.4)


def tall_grass():
    s = Sprite()
    for i, x in enumerate(range(9, 24, 2)):
        h = 8 + (i * 5) % 6
        for k in range(h): s.set(x + (1 if k > h - 3 and i % 2 else 0), 26 - k, 'G' if k < h - 3 else 'L')
    s.outline()
    return s


def reeds():
    s = Sprite()
    for i, x in enumerate(range(10, 23, 3)):
        h = 13 + (i * 4) % 5
        for k in range(h): s.set(x, 26 - k, 'h' if k < h - 4 else 'G')
        s.rect(x, 26 - h, x, 26 - h + 3, 'b')                                # cattail heads
    s.outline()
    return s


def wildflowers():
    s = Sprite()
    for i, (x, y, c) in enumerate(((9, 22, 'y'), (14, 25, 'P'), (19, 21, 'W'), (23, 25, 'c'), (12, 18, 'v'), (21, 17, 'y'))):
        s.rect(x, y + 1, x, y + 4, 'G')
        s.set(x, y, c); s.set(x - 1, y, c); s.set(x + 1, y, c); s.set(x, y - 1, c); s.set(x, y, 'y' if c != 'y' else 'r')
    return s


def mushroom_ring():
    s = Sprite()
    for x, y in ((10, 22), (16, 25), (22, 22), (13, 18), (20, 18)):
        s.rect(x, y, x, y + 2, 'k'); s.rect(x - 2, y - 1, x + 2, y, 'R'); s.set(x - 1, y - 1, 'W')
    s.outline()
    return s


def stump():
    s = Sprite()
    s.rect(10, 18, 21, 26, 'B'); s.rect(19, 18, 21, 26, 'b')
    s.ellipse(15.5, 18, 6, 2.5, 't'); s.ellipse(15.5, 18, 3.5, 1.4, 'H'); s.set(15, 18, 't')
    s.set(9, 26, 'B'); s.set(22, 26, 'b')
    s.outline()
    return _shadow(s, 16, 28, 9, 1.6)


def log():
    s = Sprite()
    s.rect(4, 18, 25, 25, 'B'); s.rect(4, 23, 25, 25, 'b'); s.rect(4, 18, 25, 18, 't')
    for x in range(7, 24, 5): s.set(x, 21, 'b')
    s.ellipse(27, 21.5, 3, 4, 't'); s.ellipse(27, 21.5, 1.6, 2.2, 'H')
    s.rect(12, 16, 13, 17, 'G')                                              # a sprig on it
    s.outline()
    return _shadow(s, 16, 28, 13, 1.6)


def rock(big=False, moss=False):
    s = Sprite()
    if big:
        s.ellipse(16, 20, 10, 7, 'd'); s.ellipse(15, 18, 8, 5, 'S'); s.ellipse(13, 16, 4, 2, 's')
        s.rect(18, 22, 23, 23, 'e')
    else:
        s.ellipse(16, 23, 5, 3.5, 'd'); s.ellipse(15, 22, 4, 2.4, 'S'); s.set(13, 21, 's'); s.set(14, 21, 's')
    if moss:
        for x in range(8, 24, 2): s.set(x, 13 + (x % 3), 'G'); s.set(x + 1, 14 + (x % 3), 'g')
    s.outline()
    return _shadow(s, 16, 28 if big else 27, 11 if big else 7, 1.6)


FOLIAGE = [('round_bush', round_bush), ('flower_bush', flower_bush), ('shrub', shrub), ('hedge', hedge), ('fern', fern),
           ('tall_grass', tall_grass), ('reeds', reeds), ('wildflowers', wildflowers), ('mushroom_ring', mushroom_ring),
           ('stump', stump), ('log', log), ('rock_small', rock), ('rock_big', lambda: rock(True)),
           ('mossy_boulder', lambda: rock(True, True))]


# ------------------------------------------------------------------ bridges (32 x 32 pieces)

def _planks_ew(s, x0, x1):
    """A deck of planks laid across an east-west bridge (each plank runs north-south)."""
    s.rect(x0, 10, x1, 25, 't')
    for x in range(x0, x1 + 1):
        if (x - x0) % 4 == 3: s.rect(x, 10, x, 25, 'B')
        elif (x * 7) % 11 == 0: s.set(x, 14 + x % 8, 'H')
    s.rect(x0, 25, x1, 26, 'b')                                              # the deck's edge below


def _rail_ew(s, x0, x1, y):
    s.rect(x0, y, x1, y + 1, 'B'); s.rect(x0, y, x1, y, 't')
    for x in range(x0 + 3, x1, 8): s.rect(x, y + 2, x + 1, y + 4, 'b')       # balusters


def _post(s, x, y0, y1):
    s.rect(x, y0, x + 2, y1, 'b'); s.rect(x, y0, x + 1, y1, 'B'); s.rect(x, y0, x + 2, y0, 't')


def bridge_ew(part):
    """An east-west bridge piece: 'left' end, 'mid', or 'right' end. Rails along both sides; posts at the ends."""
    s = Sprite()
    _planks_ew(s, 0, 31)
    _rail_ew(s, 0, 31, 5)                                                    # north rail (behind)
    _rail_ew(s, 0, 31, 24)                                                   # south rail (in front)
    if part == 'left':
        _post(s, 1, 2, 9); _post(s, 1, 21, 29)
    if part == 'right':
        _post(s, 28, 2, 9); _post(s, 28, 21, 29)
    return s


def _planks_ns(s, y0, y1):
    """A deck of planks laid across a north-south bridge (each plank runs east-west)."""
    s.rect(9, y0, 22, y1, 't')
    for y in range(y0, y1 + 1):
        if (y - y0) % 4 == 3: s.rect(9, y, 22, y, 'B')
        elif (y * 7) % 11 == 0: s.set(11 + y % 9, y, 'H')
    s.rect(22, y0, 23, y1, 'b')                                              # the deck's shaded side


def _rail_ns(s, x, y0, y1):
    s.rect(x, y0, x + 1, y1, 'B'); s.rect(x, y0, x, y1, 't')
    for y in range(y0 + 3, y1, 8): s.rect(x - (2 if x < 16 else -2), y, x - (1 if x < 16 else -3), y + 1, 'b')


def bridge_ns(part):
    """A north-south bridge piece: 'top' end, 'mid', or 'bottom' end. Rails along both sides; posts at the ends."""
    s = Sprite()
    _planks_ns(s, 0, 31)
    _rail_ns(s, 6, 0, 31)
    _rail_ns(s, 24, 0, 31)
    if part == 'top':
        _post(s, 5, 0, 6); _post(s, 23, 0, 6)
    if part == 'bottom':
        _post(s, 5, 24, 31); _post(s, 23, 24, 31)
    return s


BRIDGES = [('bridge_ew_left', lambda: bridge_ew('left')), ('bridge_ew_mid', lambda: bridge_ew('mid')),
           ('bridge_ew_right', lambda: bridge_ew('right')), ('bridge_ns_top', lambda: bridge_ns('top')),
           ('bridge_ns_mid', lambda: bridge_ns('mid')), ('bridge_ns_bottom', lambda: bridge_ns('bottom'))]
# where you can walk on each piece (x, y, w, h within its 32px cell): over water there, the bridge carries you
BRIDGE_DECKS = {
    'bridge_ew_left': [0, 11, 32, 13], 'bridge_ew_mid': [0, 11, 32, 13], 'bridge_ew_right': [0, 11, 32, 13],
    'bridge_ns_top': [8, 0, 16, 32], 'bridge_ns_mid': [8, 0, 16, 32], 'bridge_ns_bottom': [8, 0, 16, 32],
}
