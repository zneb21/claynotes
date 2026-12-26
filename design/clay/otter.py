"""Models and renders the otter theme, using the tools in clay.py.

blender -b --factory-startup -P design/clay/otter.py -- <out dir> <shot,shot|all> [scale]
"""
import os
import sys

args = sys.argv[sys.argv.index('--') + 1:]
wanted = args[1]
args[1] = sys.argv[sys.argv.index('--') + 2] = 'none'  # clay.py only lends its tools here
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clay.py'), encoding='utf8').read(), 'clay.py', 'exec'))
SHOTS.clear()

FUR, PAW, BELLY, NOSE = 'A98266', '76533F', 'F4E4CD', '35282B'
SAND, WATER, KELP, KELP2 = 'DDBD90', '8CC8D6', '7FA66A', '5F8A58'
STONES = ('B9BDBD', '9FA6A8', 'D2CDC2', '8E979B', 'C9B8A6')


def place(at, turn=0, lean=0, s=1):
    """Everything made next stands here: turned round z, then tipped sideways."""
    r = group((0, 0, 0))
    r.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(lean, 4, 'Y') @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(s, 4)
    return r


def head(mood='calm', look=(0, 0)):
    clay([ball((0, 0, 0), (.8, .68, .62)), ball((0, .06, .2), (.64, .56, .5))], mat(FUR), .032, .04, 9)
    clay([ball((0, -.2, -.25), (.63, .5, .35)), ball((-.19, -.6, -.16), (.26, .19, .19)), ball((.19, -.6, -.16), (.26, .19, .19)), ball((0, -.56, -.32), (.24, .16, .13))], mat(BELLY), .022, .025, 5)
    clay(ball((0, -.79, -.02), (.165, .1, .11)), mat(NOSE, .3, .3), .014, .008, 3)
    clay(tube([(0, -.8, -.1), (0, -.8, -.2)], .017), mat(NOSE), .009, 0, 1)
    dip = .1 if mood == 'happy' else .05
    clay(tube([(-.24, -.735, -.2), (-.12, -.79, -.2 - dip), (0, -.8, -.2), (.12, -.79, -.2 - dip), (.24, -.735, -.2)], .019), mat(NOSE), .009, 0, 1)
    for s in (-1, 1):
        clay(ball((s * .73, .06, .33), (.19, .11, .19)), mat(FUR), .018, .02, 4)
        clay(ball((s * .735, -.025, .33), (.11, .06, .11)), mat(PAW), .014, .01, 3)
        clay(ball((s * .56, -.49, -.07), (.12, .06, .075), (0, 0, s * .75)), mat('EFA9A0'), .012, .006, 3)
        for k in range(3):
            clay(tube([(s * .36, -.72, -.13 - k * .05), (s * .66, -.74, -.1 - k * .09), (s * .96, -.66, -.09 - k * .13)], .013, .008), mat('FFF8EA', .5, 0), .007, 0, 1)
        if mood == 'asleep':
            clay(tube([(s * .37 - .14, -.61, .15), (s * .37 - .06, -.645, .08), (s * .37 + .06, -.645, .08), (s * .37 + .14, -.61, .15)], .032), mat(NOSE), .012, 0, 1)
        elif mood == 'happy':
            clay(tube([(s * .37 - .14, -.61, .11), (s * .37 - .06, -.645, .2), (s * .37 + .06, -.645, .2), (s * .37 + .14, -.61, .11)], .032), mat(NOSE), .012, 0, 1)
        else:
            clay(ball((s * .36, -.565, .13), (.135, .085, .165)), mat(NOSE, .16, 0), .012, 0, 3)
            for dx, dz, r in ((-.045, .06, .042), (.04, -.055, .022)):
                clay(ball((s * .36 + dx + look[0] * .03, -.652, .13 + dz + look[1] * .03), (r, .02, r)), mat('FFFFFF', .2, 0), .007, 0, 1)
        lift = .06 if mood == 'puzzled' and s > 0 else 0
        clay(ball((s * .37, -.52, .37 + lift), (.09, .045, .03), (0, s * (.25 if mood != 'puzzled' else .5), 0)), mat(PAW), .012, 0, 2)


def body(arms, tail, feet=True):
    clay([ball((0, .02, 1.0), (.6, .52, .85)), ball((0, .02, .62), (.72, .6, .6))], mat(FUR), .035, .05, 10)
    clay(ball((0, -.2, .92), (.5, .46, .76)), mat(BELLY), .028, .035, 7)
    if feet:
        for s in (-1, 1):
            clay([ball((s * .36, -.42, .12), (.24, .33, .13))] + [ball((s * .36 + (k - 1) * .13, -.72, .12), (.075, .09, .08)) for k in range(3)], mat(PAW), .02, .02, 3)
    clay(tube(tail, .24, .1), mat(FUR), .028, .035, 6)
    for a in arms:
        clay(tube(a, .19, .145), mat(FUR), .025, .03, 5)
        end = Vector(a[-1])
        d = (end - Vector(a[-2])).normalized()
        side = d.cross(Vector((0, 1, 0))).normalized()
        clay([ball(end + d * .06, .16)] + [ball(end + d * .19 + side * (k - 1) * .085, .06) for k in range(3)], mat(PAW), .016, .012, 3)


def rocks(ring, n, z=0, skip=()):
    for i in range(n):
        a = i / n * math.tau + random.uniform(-.06, .06)
        if any(lo < a % math.tau < hi for lo, hi in skip):
            continue
        r = ring + random.uniform(-.09, .09)
        s = random.uniform(.13, .27)
        clay(ball((r * math.cos(a), r * math.sin(a), z + s * .3), (s, s * random.uniform(.75, 1), s * .68), (0, 0, random.uniform(0, 3))), mat(STONES[i % 5]), .02, .03, 4)


def blade(x, y, h, sway, w=.17, z=0, shade=KELP):
    """One broad leaf that waves as it climbs."""
    pts = [Vector((x + sway * math.sin(t * 4.2) * (.25 + t), y, z + h * t)) for t in [i / 9 for i in range(10)]]
    parts = []
    for i, p in enumerate(pts):
        t = i / 9
        wide = w * (math.sin(math.pi * min(1, .16 + t * .84)) ** .8 + .12)
        parts.append(ball(p, (wide, .055, h / 9 * .95), (0, sway * math.cos(t * 4.2) * 1.4, 0)))
    clay(parts, mat(shade), .02, .015, 7)
    clay(tube([p + Vector((0, -.055, 0)) for p in pts[:-1]], .02, .01), mat(KELP2), .01, 0, 1)


def shell(p, s=1):
    x, y, z = p
    for k in range(6):
        t = k / 5
        clay(ball((x + .05 * s * k, y, z + (.1 + t * .52) * s), (s * (.27 - t * .21), s * (.25 - t * .19), s * .1), (0, .16, 0)), mat('F3D9BD' if k % 2 else 'E8B9A0'), .014, .01, 2)


def star(p, s=1, h='EFA58E'):
    x, y, z = p
    clay([tube([(x, y, z), (x + s * math.cos(a), y + s * math.sin(a), z)], s * .3, s * .13) for a in [i * math.tau / 5 + .3 for i in range(5)]], mat(h), .014, .015, 4)


def pond(r=2.25):
    clay(cyl((0, 0, -.27), r + .32, .5, 96, .12), mat(SAND), .035, .03, 4)
    w = mat(WATER, .12, .35)
    clay(cyl((0, 0, .02), r, .12, 96, .03), w, .028, .0, 2)


def book(cover=ROSE):
    """Open, with its pages towards +y."""
    for s in (-1, 1):
        q = (0, 0, s * .32)
        c = Vector((s * .37, .12, 0))
        clay(box(c, (.78, .075, 1.02), .035, q), mat(cover), .016, .012, 2)
        clay(box(c + Vector((-s * .03, .075, .0)), (.7, .11, .92), .035, q), mat(WHITE), .016, .012, 2)
    clay(box((0, -.02, 0), (.13, .08, 1.02), .035), mat(DEEP), .014, .01, 2)
    clay(ball((.38, .06, .08), (.17, .05, .17), (0, 0, .32)), mat('F6D9A8'), .012, .008, 2)


def rings(at, *sizes):
    for r in sizes:
        clay(tube([(at[0] + r * math.cos(i * math.tau / 28), at[1] + r * .72 * math.sin(i * math.tau / 28), .085) for i in range(29)], .022), mat('C9E8EE', .25, .2), .014, 0, 2)


@shot
def otter_hero():
    pond()
    rocks(2.36, 34, skip=((4.35, 5.3),))
    rings((-.1, -.35), 1.62, 1.95)
    at, lean, turn = Vector((-.62, .05, -.1)), .86, -.72
    R = Matrix.Rotation(lean, 3, 'Y') @ Matrix.Rotation(turn, 3, 'Z')
    place(at, turn, lean)
    body([[(-.52, -.05, 1.45), (-.7, -.5, 1.12), (-.46, -.86, .98)], [(.52, -.05, 1.45), (.7, -.5, 1.12), (.46, -.86, .98)]],
         [(0, .2, .35), (0, .15, .2), (0, .1, .1)])
    top = at + R @ Vector((0, -.05, 2.08))
    place(top + Vector((0, -.05, .1)), -.42, .2, 1.06)
    head('calm', (-.6, -.6))
    b = place(at)
    b.matrix_world = Matrix.Translation(at + R @ Vector((0, -1.04, .98))) @ R.to_4x4() @ Matrix.Rotation(-.5, 4, 'X') @ Matrix.Scale(.78, 4)
    book()
    place((0, 0, 0))
    clay(tube([(-1.05, .1, -.1), (-1.5, .0, .12), (-1.8, -.1, .5), (-1.72, -.15, .92)], .2, .09), mat(FUR), .028, .035, 6)
    blade(-1.55, 1.35, 2.5, .22, .2)
    blade(-1.05, 1.62, 3.1, -.2, .22, shade='8DB374')
    blade(-1.98, .92, 1.6, -.18, .16, shade='8DB374')
    blade(2.12, .95, 1.5, .16, .15)
    blade(1.78, 1.35, 1.05, -.14, .13, shade='8DB374')
    shell((2.12, -.92, .06), 1.1)
    star((.62, -2.33, .06), .17)
    place((-1.15, -2.0, .03), .35, 0, .46)
    for i, h in enumerate((PINK, WHITE, SKY, 'F6D9A8')):
        card((0, 0, .08 + i * .13), (-.1, .12, -.03, .2)[i], h, t=.11)
    lights()
    shoot('otter-hero', 1200, 1000, (0, -16, 6.2), (0, 0, .98), 94, alpha=True)


def pair():
    place((-.86, 0, 0), .16)
    body([[(-.5, -.05, 1.5), (-.86, -.2, 1.62), (-1.04, -.3, 2.05)], [(.5, -.05, 1.45), (.78, -.22, 1.12), (.86, -.3, .92)]], [(0, .3, .35), (-.55, .55, .16), (-1.1, .35, .2), (-1.35, .05, .5)])
    place((-.86, -.06, 2.06), .16, .07)
    head('happy')
    place((.9, 0, 0), -.16, 0, .93)
    body([[(.5, -.05, 1.45), (.72, -.42, 1.24), (.42, -.72, 1.16)], [(-.5, -.05, 1.45), (-.8, -.22, 1.14), (-.93, -.24, .98)]], [(0, .3, .35), (.55, .55, .16), (1.1, .35, .2), (1.35, .05, .5)])
    place((.9, -.06, 1.92), -.2, -.07, .95)
    head('calm')
    place((1.22, -.98, 1.02), -.1, 0, .9)
    star((0, 0, 0), .01)


@shot
def otter_pair():
    clay(cyl((0, .1, -.16), 2.15, .3, 96, .1), mat(SAND), .035, .04, 4)
    pair()
    place((1.25, -.78, 1.16), 0, 0, 1)
    clay(ball((0, 0, 0), (.25, .2, .2)), mat('8FB9D2', .4), .016, .02, 3)
    place((0, 0, 0))
    for x, y, s, k in ((-1.75, -.5, .2, 0), (-1.5, -.85, .14, 2), (1.78, -.55, .19, 1), (1.6, -.86, .13, 4)):
        clay(ball((x, y, .06), (s, s * .85, s * .65)), mat(STONES[k]), .018, .02, 3)
    star((.05, -1.45, .06), .15)
    lights()
    shoot('otter-pair', 1100, 1000, (0, -16, 3.6), (0, 0, 1.32), 118, alpha=True)


@shot
def otter_faces():
    for name, h, mood in (('otter-yes', 'BBD9C4', 'happy'), ('otter-no', 'F0D3A9', 'puzzled')):
        fresh()
        stage(h)
        place((0, .1, 0), .12)
        body([], [(0, .4, .4), (.2, .6, .2), (.4, .6, .2)], False)
        place((0, 0, 2.02), .12, .0 if mood == 'happy' else .16)
        head(mood)
        lights()
        shoot(name, 360, 360, (0, -12, 2.6), (0, 0, 1.92), 178)


@shot
def otter_kelp():
    place((0, 0, 0))
    blade(-.42, .1, 1.7, .16, .19)
    blade(.02, .2, 2.35, -.17, .22, shade='8DB374')
    blade(.46, .05, 1.45, .15, .17)
    for x, y, s, k in ((-.62, -.15, .3, 0), (-.12, -.3, .34, 2), (.42, -.28, .29, 1), (.76, .02, .22, 4), (-.9, .1, .2, 3)):
        clay(ball((x, y, s * .55), (s, s * .85, s * .7)), mat(STONES[k]), .02, .04, 4)
    lights()
    shoot('otter-kelp', 720, 460, (0, -11, 4.2), (0, 0, 1.12), 92, alpha=True)


@shot
def otter_slabs():
    """Smooth like stones from a river: every corner is evenly round."""
    for name, h, w, r in (('btn', '7A4936', 4, .6), ('slab', 'FFF9EC', 4.8, .5), ('slab-water', '9CD0DB', 4.8, .5), ('slab-shell', 'F3C3BA', 4.8, .5), ('slab-sand', 'EBD2A6', 4.8, .5), ('slab-kelp', 'BFD6AE', 4.8, .5), ('slab-deep', '24505C', 4.8, .5), ('slab-yes', 'ACD4AE', 4.8, .5), ('slab-no', 'EFAE9F', 4.8, .5), ('stone', '9CD0DB', 1.3, .62), ('bead', 'DE8A72', 1.3, .62)):
        fresh()
        o = box((0, 0, .3), (w, 1.3, .6), .1)
        o.modifiers.remove(o.modifiers['b'])
        e = o.modifiers.new('corners', 'BEVEL')
        e.width, e.segments, e.limit_method = r, 24, 'WEIGHT'
        wt = o.data.attributes.new('bevel_weight_edge', 'FLOAT', 'EDGE')
        for i, ed in enumerate(o.data.edges):
            a, c = (o.data.vertices[v].co for v in ed.vertices)
            if abs(a.z - c.z) > .1:
                wt.data[i].value = 1
        e2 = o.modifiers.new('rim', 'BEVEL')
        e2.width, e2.segments, e2.limit_method, e2.angle_limit = .24, 14, 'ANGLE', 1
        m = mat(h, .5, .22)
        for n in m.node_tree.nodes:
            if n.type == 'MAP_RANGE' and n.inputs['To Max'].default_value > 1.05:
                n.inputs['To Min'].default_value, n.inputs['To Max'].default_value = .985, 1.015
        clay(o, m, .016, .01, 8)
        light((-4, 5, 7), (0, 0, 0), 3, 480, 'FFF9F0')
        light((4, -6, 6), (0, 0, 0), 6, 230, 'EEF4FF')
        shoot('o-' + name, (w + .2) * 160, 1.5 * 160, (0, 0, 10), (0, .0001, 0), ortho=w + .2, alpha=True)


for n, f in SHOTS.items():
    if wanted == 'all' or n in wanted.split(','):
        fresh()
        f()
