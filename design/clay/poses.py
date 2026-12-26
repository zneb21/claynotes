"""Every theme's character in the same five poses, so each screen has someone in it.

blender -b --factory-startup -P design/clay/poses.py -- <out dir> <shot,shot|all> [scale]
Then: sh design/clay/pack-poses.sh <out dir> src/ui/poses
"""
import os
import sys

poses = sys.argv[sys.argv.index('--') + 2]
sys.argv[sys.argv.index('--') + 2] = 'none'  # otter.py only lends its tools here
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'otter.py'), encoding='utf8').read(), 'otter.py', 'exec'))
SHOTS.clear()
BITS = (PINK, 'F0C868', SKY, 'A9D6A0', 'F4A48C', 'CBBDEA')


def tip(at, x=0, y=0, z=0, s=1):
    r = place((0, 0, 0))
    r.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(z, 4, 'Z') @ Matrix.Rotation(y, 4, 'Y') @ Matrix.Rotation(x, 4, 'X') @ Matrix.Scale(s, 4)
    return r


def confetti(spots):
    """Clay crumbs and stars in the air."""
    for i, (x, z, s) in enumerate(spots):
        tip((x, -.3, z), math.pi / 2, i * .7, 0, s)
        if i % 3 == 0:
            star((0, 0, 0), .24, BITS[i % 6])
        elif i % 3 == 1:
            clay(ball((0, 0, 0), .13), mat(BITS[i % 6]), .014, .01, 3)
        else:
            clay(tube([(-.16, 0, 0), (0, .07, 0), (.16, 0, 0)], .055), mat(BITS[i % 6]), .012, .01, 2)


def pillow(h=SKY):
    clay([ball((0, .1, 0), (1.25, .8, .3)), ball((-.95, .1, .02), (.35, .7, .22)), ball((.95, .1, .02), (.35, .7, .22))], mat(h), .03, .06, 9)


def dozing(x, z):
    for k, s in enumerate((.17, .24, .32)):
        tip((x + k * .3, -.2, z + k * .42), 0, .12, 0, s)
        clay(tube([(-.5, 0, .5), (.5, 0, .5), (-.5, 0, -.5), (.5, 0, -.5)], .13), mat(WHITE), .02, 0, 2)


# ---- a round clay friend for the handmade theme
def dab(h, mood='calm', arms=(), leaf_h=LEAF, feet=True):
    m = mat(h)
    clay([ball((0, 0, 1.12), (.92, .74, 1.0)), ball((0, 0, .62), (1.0, .8, .56))], m, .035, .07, 10)
    for s in (-1, 1):
        if feet:
            clay(ball((s * .42, -.42, .1), (.3, .36, .17)), m, .025, .03, 5)
        clay(ball((s * .52, -.655, 1.08), (.16, .06, .1), (0, 0, s * .55)), mat('E98BA3'), .012, .006, 3)
        x, y, z = s * .3, -.69, 1.34
        if mood in ('happy', 'asleep'):
            k = 1 if mood == 'happy' else -1
            clay(tube([(x - .14, y, z - k * .045), (x - .06, y - .035, z + k * .05), (x + .06, y - .035, z + k * .05), (x + .14, y, z - k * .045)], .036), mat(INK), .012, 0, 1)
        else:
            clay(ball((x, y, z), (.095, .06, .135)), mat(INK, .16, 0), .011, 0, 2)
            clay(ball((x - .03, y - .055, z + .055), .03), mat('FFFFFF', .2, 0), .006, 0, 1)
        if mood == 'puzzled':
            clay(tube([(x - .1, y - .01, z + .24 + (.07 if s > 0 else 0)), (x + .1, y - .01, z + .24 + (.0 if s > 0 else .07))], .026), mat(INK), .01, 0, 1)
    if mood == 'happy':
        clay([ball((0, -.735, 1.1), (.16, .05, .1)), ball((0, -.74, 1.14), (.17, .045, .06))], mat(DEEP), .012, 0, 2)
    elif mood == 'puzzled':
        clay(tube([(-.09, -.75, 1.08), (0, -.76, 1.13), (.09, -.75, 1.08)], .026), mat(INK), .01, 0, 1)
    else:
        clay(tube([(-.1, -.745, 1.15), (0, -.76, 1.09), (.1, -.745, 1.15)], .026), mat(INK), .01, 0, 1)
    clay(tube([(0, 0, 2.02), (.02, 0, 2.2), (.0, 0, 2.36)], .05, .04), mat('4F8A5C'), .014, .01, 2)
    for s in (-1, 1):
        clay(ball((s * .2, -.02, 2.42), (.24, .1, .11), (0, s * -.42, 0)), mat(leaf_h), .016, .02, 3)
    for a in arms:
        clay(tube(a, .19, .17), m, .025, .04, 5)


# ---- the tarsier needs its own arms and feet when it lets go of the pencil
def tarsier_sits(arms, shut=False, look=(-.1, -1, .02), feet=True):
    tarsier(look, shut, cling=False)
    fur = mat(ROSE)
    if feet:
        for s in (-1, 1):
            clay([ball((.12 + s * .44, -.24, .42), (.34, .44, .36)), ball((.12 + s * .5, -.6, .16), (.2, .32, .15))], fur, .028, .04, 6)
            clay([ball((.12 + s * .5 + (k - 1) * .13, -.88, .13), (.08, .1, .08)) for k in range(3)], mat(PINK), .016, .01, 2)
    for a in arms:
        clay(tube(a, .15, .11), fur, .025, .03, 5)
        end = Vector(a[-1])
        d = (end - Vector(a[-2])).normalized()
        side = d.cross(Vector((0, 1, 0)))
        side = side.normalized() if side.length > .1 else Vector((1, 0, 0))
        clay([ball(end + d * .05, .13)] + [tube([end + d * .1 + side * (k - 1) * .06, end + d * .3 + side * (k - 1) * .15], .045) for k in range(3)], mat(PINK), .014, .008, 2)


UP = {'otter': [[(-.5, -.05, 1.45), (-.88, -.2, 1.7), (-1.05, -.3, 2.2)], [(.5, -.05, 1.45), (.88, -.2, 1.7), (1.05, -.3, 2.2)]],
      'dab': [[(-.75, -.1, 1.0), (-1.12, -.15, 1.25), (-1.22, -.2, 1.72)], [(.75, -.1, 1.0), (1.12, -.15, 1.25), (1.22, -.2, 1.72)]],
      'tarsier': [[(-.35, -.1, 1.5), (-.95, -.3, 1.5), (-1.25, -.35, 2.0)], [(.5, -.1, 1.5), (1.02, -.3, 1.5), (1.36, -.35, 2.0)]]}
HOLD = {'otter': [[(-.52, -.05, 1.4), (-.78, -.5, 1.1), (-.52, -.9, .98)], [(.52, -.05, 1.4), (.78, -.5, 1.1), (.52, -.9, .98)]],
        'dab': [[(-.8, -.1, .95), (-.98, -.6, .8), (-.6, -1.0, .72)], [(.8, -.1, .95), (.98, -.6, .8), (.6, -1.0, .72)]],
        'tarsier': [[(-.35, -.1, 1.5), (-.72, -.6, 1.2), (-.5, -.98, .95)], [(.5, -.1, 1.5), (.86, -.6, 1.2), (.66, -.98, .95)]]}
CHIN = {'otter': [[(-.5, -.05, 1.45), (-.75, -.35, 1.1), (-.55, -.62, .9)], [(.5, -.05, 1.4), (.85, -.5, 1.25), (.52, -.88, 1.62)]],
        'dab': [[(-.8, -.1, .95), (-1.05, -.35, .75), (-.85, -.6, .6)], [(.8, -.1, .9), (1.05, -.6, .75), (.62, -.86, .98)]],
        'tarsier': [[(-.35, -.1, 1.5), (-.7, -.4, 1.2), (-.5, -.6, .9)], [(.5, -.1, 1.45), (.92, -.6, 1.3), (.5, -.95, 1.72)]]}
TAIL = [(0, .3, .35), (.6, .5, .16), (1.15, .3, .2), (1.4, .02, .5)]


def someone(who, mood, arms, lean=0, feet=True):
    if who == 'otter':
        place((0, 0, 0), .06, lean)
        body(arms, TAIL, feet)
        place((lean * 1.6, -.06, 2.04), .06, lean * 1.6)
        head(mood, (0, 0))
    elif who == 'dab':
        place((0, 0, 0), .08, lean)
        dab(PINK, mood, arms, feet=feet)
    else:
        place((0, 0, 0), .06, lean)
        tarsier_sits(arms, mood in ('happy', 'asleep'), (.55, -1, .25) if mood == 'puzzled' else (-.05, -1, -.05), feet)


def snap(name, w=620, h=620, z=1.35, wide=3.9, x=0):
    lights()
    shoot(name, w, h, (x, -16, z + 3.2), (x, 0, z), ortho=wide, alpha=True)


for who in ('tarsier', 'dab', 'otter'):
    tall = 3.0 if who == 'tarsier' else 2.7

    def cheer(who=who):
        someone(who, 'happy', UP[who])
        confetti(((-1.62, 2.55, 1), (-1.75, 1.45, .9), (-1.0, 3.12, .85), (1.7, 2.65, .95), (1.05, 3.2, 1), (1.85, 1.5, .85), (.05, 3.3, .8)))
        snap(who + '-cheer', z=1.65, wide=4.3)

    def oops(who=who):
        someone(who, 'puzzled', CHIN[who], .07)
        snap(who + '-oops', z=1.5, wide=3.9)

    def read(who=who):
        someone(who, 'calm', HOLD[who])
        b = place((0, 0, 0))
        b.matrix_world = Matrix.Translation(((.1 if who == 'tarsier' else 0), -1.12, .86 if who != 'dab' else .62)) @ Matrix.Rotation(-.3, 4, 'X') @ Matrix.Scale(.68, 4)
        book('CA6180' if who == 'otter' else '5FA3B4')
        place((1.35, -.25, .02), -.25, 0, .5)
        for i, h in enumerate((SKY, PINK, 'F0C868')):
            clay(box((0, 0, .16 + i * .32), (1.35, .95, .28), .08, (0, 0, (-.1, .12, -.05)[i])), mat(h), .025, .03, 4)
        snap(who + '-read', z=1.4, wide=3.9, x=.2)

    def sleep(who=who):
        place((0, 0, .2))
        pillow({'tarsier': 'BFD9DE', 'dab': SKY, 'otter': '8CC8D6'}[who])
        if who == 'otter':
            tip((0, -.2, .88), -.12, .16)
            head('asleep')
            place((0, 0, 0))
            for s in (-1, 1):
                clay([ball((s * .62, -.86, .5), (.24, .17, .15))] + [ball((s * .62 + (k - 1) * .11, -1.02, .48), .065) for k in range(3)], mat(PAW), .02, .02, 3)
        elif who == 'dab':
            tip((0, -.1, .22), 0, .13, 0, .9)
            dab(PINK, 'asleep', (), feet=False)
        else:
            tip((-.05, 0, -.95), 0, .06)
            tarsier(shut=True, cling=False)
        dozing(1.05, 1.75 if who != 'otter' else 1.5)
        if who == 'tarsier':  # its long body stays behind the pillow
            cut((0, -.5, -1.3), (8, .02, 3))
        snap(who + '-sleep', z=1.25, wide=3.9, x=.1)

    def peek(who=who):
        """Paws over an edge. The page sets the picture on top of a card."""
        if who == 'otter':
            tip((0, 0, .62), .04, .05)
            head('happy')
            place((0, 0, 0))
            clay(ball((0, .15, -.3), (.62, .5, .7)), mat(FUR), .035, .04, 8)
            x, m, y = .92, PAW, -.74
        elif who == 'dab':
            tip((0, 0, -.62), 0, .05)
            dab(PINK, 'happy', (), feet=False)
            x, m, y = 1.02, PINK, -.92
        else:
            tip((-.05, 0, -1.62), 0, .04)
            tarsier((-.05, -1, .05), False, cling=False)
            x, m, y = .95, PINK, -1.0
        place((0, 0, 0))
        for s in (-1, 1):
            clay([ball((s * x, y, .06), (.2, .16, .17))] + [ball((s * x + (k - 1) * .13, y - .1, -.06), (.07, .08, .13)) for k in range(3)], mat(m), .016, .015, 3)
        cut((0, -.62 if who == 'otter' else -.82, -2), (8, .02, 4))
        lights()
        shoot(who + '-peek', 560, 420, (0, -16, 2.0), (0, 0, .75), ortho=3.4, alpha=True)

    for f in (cheer, oops, read, sleep, peek):
        SHOTS[f'{who}-{f.__name__}'] = f


def cut(p, s):
    """Hides whatever is behind it and stays invisible itself."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=p)
    o = bpy.context.object
    o.scale = s
    o.is_holdout = True


@shot
def dab_hero():
    """Two friends, a stack of books, a plant and a pencil."""
    place((-.1, .25, 0), .06)
    for i, h in enumerate((ROSE, WHITE, 'F0C868', 'A9D6A0', WHITE)):
        clay(box((random.uniform(-.06, .06), 0, .2 + i * .38), (2.5 - i * .1, 1.6, .35), .11, (0, 0, (-.05, .07, -.08, .05, -.03)[i])), mat(h), .03, .05, 5)
    place((-.15, .1, 1.98), .1, 0, .9)
    dab(PINK, 'happy', [[(-.75, -.1, 1.0), (-1.12, -.15, 1.25), (-1.22, -.2, 1.72)], [(.75, -.1, .95), (1.05, -.5, .8), (.9, -.8, .62)]])
    place((-1.95, -.55, 0), .25, 0, .86)
    dab('F6D27E', 'calm', [[(-.8, -.1, .95), (-1.05, -.35, .75), (-.85, -.6, .6)], [(.8, -.1, .9), (1.08, -.55, .95), (1.0, -.75, 1.35)]], leaf_h='F4A48C')
    place((1.95, -.25, 0), 0, 0, .82)
    plant()
    p = tip((.55, -1.05, .13), math.pi / 2, 0, 1.25, .62)
    pencil((0, 0, -1.4), 2.9)
    lights()
    shoot('dab-hero', 1150, 1000, (0, -16, 5), (0, 0, 1.95), ortho=6.1, alpha=True)


for n, f in SHOTS.items():
    if poses == 'all' or n in poses.split(','):
        fresh()
        random.seed(7)
        f()
