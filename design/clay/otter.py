"""Models and renders the otter theme, using the tools in clay.py.

blender -b --factory-startup -P design/clay/otter.py -- <out dir> <shot,shot|all> [scale]
"""
import os
import sys

import numpy as np

args = sys.argv[sys.argv.index('--') + 1:]
wanted = args[1]
args[1] = sys.argv[sys.argv.index('--') + 2] = 'none'  # clay.py only lends its tools here
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clay.py'), encoding='utf8').read(), 'clay.py', 'exec'))
SHOTS.clear()

FUR, PAW, BELLY, NOSE = 'A2836D', '71564C', 'F8ECDD', '3A2B2B'
SAND, WATER, KELP, KELP2 = 'DDBD90', '8CC8D6', '7FA66A', '5F8A58'
STONES = ('B9BDBD', '9FA6A8', 'D2CDC2', '8E979B', 'C9B8A6')


def place(at, turn=0, lean=0, s=1):
    """Everything made next stands here: turned round z, then tipped sideways."""
    r = group((0, 0, 0))
    r.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(lean, 4, 'Y') @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(s, 4)
    return r


def painted():
    """Fur whose colour comes from the mesh, so cream melts into brown the way it does on a real otter."""
    m = mat(FUR, .66, .55).copy()
    t = m.node_tree
    c = t.nodes.new('ShaderNodeVertexColor')
    c.layer_name = 'paint'
    t.links.new(c.outputs[0], next(n for n in t.nodes if n.type == 'HUE_SAT').inputs['Color'])
    return m


def paint(o, zones):
    """zones: (colour, softness, [(matrix, centre, size)]). A point takes the colour inside any of the ovals."""
    n = len(o.data.vertices)
    v = np.empty(n * 3, 'f')
    o.data.vertices.foreach_get('co', v)
    v = v.reshape(n, 3)
    col = np.tile(np.array(lin(FUR), 'f'), (n, 1))
    for h, soft, ovals in zones:
        d = np.full(n, 9.)
        for m, c, s in ovals:
            i = np.array(m.inverted())
            q = (v @ i[:3, :3].T + i[:3, 3] - np.array(c)) / np.array(s)
            d = np.minimum(d, np.linalg.norm(q, axis=1))
        k = np.clip((1 + soft - d) / (2 * soft), 0, 1)
        k = (k * k * (3 - 2 * k))[:, None]
        col = col * (1 - k) + np.array(lin(h), 'f') * k
    o.data.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', col.astype('f').ravel())


def paw(end, d, side, r=.15):
    """A round hand with three short fingers."""
    return [ball(end + d * .04, r)] + [ball(end + d * r * 1.02 + side * (k - 1) * r * .62, r * .42) for k in range(3)]


def otter(mood='calm', arms=(), turn=0, tilt=0, nod=0, tail=None, feet='stand', look=(0, 0), bust=False):
    """One smooth body from nose to tail. It faces -y, stands about 2.7 tall, and its head turns on its own."""
    I = Matrix()
    H = Matrix.Translation((0, 0, 1.62)) @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'Y') @ Matrix.Rotation(nod, 4, 'X') @ Matrix.Translation((0, -.05, .44))
    q = H.to_euler()
    at = lambda p, s: ball(H @ Vector(p), s, q)
    skin = [at((0, .02, .06), (.76, .68, .58)), at((0, .04, -.2), (.74, .64, .46)), at((0, -.34, -.2), (.5, .34, .3)),
            at((-.17, -.6, -.15), (.21, .17, .17)), at((.17, -.6, -.15), (.21, .17, .17)), at((0, -.5, -.27), (.3, .2, .17)),
            ball((0, .02, 1.5), (.7, .6, .5))]
    if not bust:
        skin += [ball((0, .03 + .02 * k, 1.36 - .12 * k), (.71 + .024 * k, .61 + .021 * k, .56)) for k in range(7)]
    if tail:
        skin.append(tube([(0, .2, .5)] + list(tail), .36, .13))
    for s in (-1, 1):
        skin.append(at((s * .66, .1, .34), (.17, .1, .17)))
    o = clay(skin, painted(), .026, .035, 9)
    face = [(H, (s * .3, -.52, -.17), (.4, .44, .245)) for s in (-1, 1)] + [(H, (0, -.42, -.42), (.56, .56, .27))]
    front = [(I, (0, -.6, 1.42), (.44, .52, .5)), (I, (0, -.66, .9), (.58, .6, .74))]
    paint(o, [(BELLY, .09, face + front), (PAW, .12, [(H, (s * .68, -.02, .34), (.12, .1, .12)) for s in (-1, 1)])])
    bpy.context.view_layer.update()

    def on(x, z, out=0.):
        """The point on the face straight in front of (x, z)."""
        hit, p, _, _ = o.ray_cast(H @ Vector((x, -3, z)), H.to_3x3() @ Vector((0, 1, 0)))
        return (H.inverted() @ p if hit else Vector((x, -.5, z))) + Vector((0, -out, 0))

    def line(pts, r, m, out=.0):
        clay(tube([H @ on(x, z, out) for x, z in pts], r, r * .8), m, .008, 0, 1)

    dark = mat(NOSE, .3, .2)
    n = on(0, -.035)
    clay([ball(H @ (n + Vector((0, 0, .03))), (.155, .1, .075), q), ball(H @ (n + Vector((0, .0, -.035))), (.09, .09, .075), q)], dark, .012, .004, 4)
    clay(ball(H @ (n + Vector((-.05, -.095, .06))), (.04, .012, .018), q), mat('FFFFFF', .2, 0), .006, 0, 1)
    dip = {'happy': .1, 'puzzled': .0}.get(mood, .065)
    if mood == 'puzzled':
        line([(-.1, -.27), (-.03, -.245), (.05, -.265), (.12, -.24)], .017, dark)
    else:
        line([(0, -.1), (0, -.2)], .014, dark)
        line([(-.25, -.19), (-.16, -.21 - dip * .7), (-.07, -.215 - dip * .6), (0, -.2), (.07, -.215 - dip * .6), (.16, -.21 - dip * .7), (.25, -.19)], .017, dark)
    if mood == 'happy':
        p = on(0, -.29)
        clay(ball(H @ p, (.085, .03, .055), q), mat('C9736F', .5), .009, 0, 2)
    for s in (-1, 1):
        for k in range(3):
            a = on(s * .3, -.12 - k * .05)
            clay(tube([H @ a, H @ (a + Vector((s * .26, .02, .03 - k * .05))), H @ (a + Vector((s * .5, .14, .02 - k * .09)))], .0105, .006), mat('FFF6E6', .5, 0), .0055, 0, 1)
            clay(ball(H @ on(s * (.13 + k * .055), -.15 - (k % 2) * .05), .012), mat('8A6A56'), .005, 0, 1)
        x, z = s * .345, .085
        if mood in ('happy', 'asleep'):
            k = 1 if mood == 'happy' else -1
            line([(x - .115, z - .035 * k), (x - .055, z + .035 * k), (x + .055, z + .035 * k), (x + .115, z - .035 * k)], .027, dark, .005)
        else:
            e = on(x, z)
            clay(ball(H @ (e + Vector((0, .035, 0))), (.118, .085, .135), q), mat('4A2C22', .12, 0), .011, 0, 3)
            clay(ball(H @ (e + Vector((look[0] * .02, .012, look[1] * .02))), (.085, .072, .1), q), mat('1E1416', .1, 0), .009, 0, 2)
            for dx, dz, r in ((-.035, .05, .034), (.035, -.045, .017)):
                clay(ball(H @ (e + Vector((dx + look[0] * .02, -.055, dz + look[1] * .02))), (r, .014, r), q), mat('FFFFFF', .2, 0), .006, 0, 1)
        if mood == 'puzzled':
            up = .06 if s > 0 else 0
            line([(x - .09, z + .23 + (up if s < 0 else .02)), (x, z + .25 + up), (x + .09, z + .23 + (0 if s < 0 else up))], .02, mat(PAW), .0)
    if feet == 'stand':
        for s in (-1, 1):
            clay([ball((s * .37, -.3, .13), (.25, .36, .14))] + [ball((s * .37 + (k - 1) * .135, -.62, .115), (.08, .1, .085)) for k in range(3)], mat(PAW, .66, .55), .02, .02, 4)
    elif feet in ('up', 'one'):  # lying back, soles showing. In the pond the other foot is under water
        for s in (-1, 1)[:1 if feet == 'one' else 2]:
            clay(tube([(s * .42, -.35, .5), (s * .5, -.75, .42)], .23, .19), mat(FUR, .66, .55), .024, .02, 5)
            clay([ball((s * .52, -.95, .52), (.19, .14, .27))] + [ball((s * .52 + (k - 1) * .115, -.98, .78), (.068, .075, .085)) for k in range(3)], mat(PAW, .66, .55), .018, .015, 4)
    for a in arms:
        end, before = Vector(a[-1]), Vector(a[-2])
        d = (end - before).normalized()
        side = d.cross(Vector((0, 1, 0)))
        side = side.normalized() if side.length > .15 else Vector((1, 0, 0))
        arm = clay([tube(a, .205, .145)] + paw(end, d, side), painted(), .02, .02, 5)
        paint(arm, [(PAW, .22, [(I, tuple(end + d * .06), (.3, .3, .3))])])
    return o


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


FLOAT = [[(-.55, -.05, 1.42), (-.82, -.5, 1.22), (-.26, -.86, 1.17)], [(.55, -.05, 1.42), (.82, -.5, 1.16), (.24, -.88, 1.1)]]


def floating(mood='calm', hold=True, tail=((0, .1, .0), (-.1, .0, -.55), (-.62, -.1, -.85), (-1.2, -.15, -.55)), turn=.35, tilt=-.58, nod=.06):
    otter(mood, FLOAT, turn, tilt, nod, tail, 'up')
    if hold:
        clay([ball((0, -1.0, 1.16), (.2, .17, .19)), ball((.05, -1.0, 1.24), (.15, .14, .13))], mat('9DBBD3', .45, .5), .018, .02, 4)


@shot
def otter_hero():
    pond()
    rocks(2.36, 34, skip=((4.35, 5.3),))
    rings((-.05, -.25), 1.55, 1.9)
    place((-.72, .1, -.62), -.62, .84, 1.22)
    otter('calm', FLOAT, .5, -.5, .06, None, 'one')
    clay([ball((0, -1.0, 1.16), (.2, .17, .19)), ball((.05, -1.0, 1.24), (.15, .14, .13))], mat('9DBBD3', .45, .5), .018, .02, 4)
    place((0, 0, 0))
    clay(tube([(-1.1, -.1, -.15), (-1.55, -.2, .1), (-1.8, -.25, .5), (-1.72, -.3, .95)], .24, .12), mat(FUR, .66, .55), .028, .03, 6)
    place((0, 0, 0))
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


@shot
def otter_desk():
    """For Handmade: hugging a pencil beside its papers."""
    place((1.75, .5, 0), -.3, 0, .82)
    pile()
    place((0, 0, 0))
    pencil((-1.02, -.5, 0), 3.5, .25)
    place((0, 0, 0), .1)
    otter('calm', [[(-.55, -.05, 1.42), (-.95, -.3, 1.62), (-1.02, -.82, 1.78)], [(.55, -.05, 1.4), (.45, -.72, 1.12), (-.6, -.9, 1.06)]], -.16, -.08, .06, ((.3, .55, .2), (.95, .3, .16), (1.35, -.35, .16)))
    lights()
    shoot('otter-desk', 1100, 1100, (.45, -16, 3.6), (.45, 0, 1.62), ortho=5.1, alpha=True)


@shot
def otter_pair():
    """For Handmade: two friends hand in hand, with their books and a plant."""
    place((-.98, 0, 0), .2)
    otter('happy', [[(-.55, -.05, 1.42), (-.92, -.2, 1.7), (-1.08, -.32, 2.2)], [(.55, -.05, 1.4), (.86, -.2, 1.12), (.96, -.24, .9)]], .1, .06, 0, ((-.35, .5, .2), (-1.0, .4, .16), (-1.4, .1, .42)))
    place((1.0, -.05, 0), -.2, 0, .9)
    otter('calm', [[(-.55, -.05, 1.42), (-.88, -.2, 1.2), (-1.08, -.2, 1.02)], [(.55, -.05, 1.4), (.85, -.35, 1.12), (.6, -.78, .98)]], -.14, -.07, 0, ((.35, .5, .2), (1.0, .4, .16), (1.4, .05, .4)))
    place((2.35, .5, 0), -.15, 0, .8)
    for i, h in enumerate((ROSE, WHITE, 'F0C868', SKY)):
        clay(box((random.uniform(-.06, .06), 0, .2 + i * .38), (1.9 - i * .08, 1.35, .35), .11, (0, 0, (-.05, .07, -.08, .05)[i])), mat(h), .03, .05, 5)
    place((2.35, .5, 1.24), 0, 0, .5)
    plant()
    lights()
    shoot('otter-pair', 1250, 1000, (.4, -16, 4.2), (.4, 0, 1.45), ortho=6.1, alpha=True)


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
