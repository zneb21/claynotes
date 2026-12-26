"""The otter in a pose for every kind of screen.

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


UP = [[(-.55, -.05, 1.42), (-.95, -.2, 1.66), (-1.12, -.3, 2.2)], [(.55, -.05, 1.42), (.95, -.2, 1.66), (1.12, -.3, 2.2)]]
HOLD = [[(-.55, -.05, 1.38), (-.86, -.5, 1.1), (-.56, -.94, .98)], [(.55, -.05, 1.38), (.86, -.5, 1.1), (.56, -.94, .98)]]
CHIN = [[(-.55, -.05, 1.4), (-.84, -.4, 1.08), (-.4, -.76, .96)], [(.55, -.05, 1.38), (.92, -.5, 1.2), (.5, -.92, 1.5)]]
WAVE = [[(-.55, -.05, 1.42), (-.98, -.2, 1.68), (-1.12, -.3, 2.24)], [(.55, -.05, 1.4), (.86, -.35, 1.1), (.5, -.76, .94)]]
TAIL = ((.35, .5, .2), (1.0, .38, .16), (1.42, .02, .42))


def snap(name, z=1.35, wide=3.9, x=0):
    lights()
    shoot(name, 620, 620, (x, -16, z + 2.6), (x, 0, z), ortho=wide, alpha=True)


@shot
def cheer():
    place((0, 0, 0), .06)
    otter('happy', UP, 0, 0, -.06, TAIL)
    confetti(((-1.62, 2.55, 1), (-1.75, 1.45, .9), (-1.0, 3.12, .85), (1.7, 2.65, .95), (1.05, 3.2, 1), (1.85, 1.5, .85), (.05, 3.3, .8)))
    snap('cheer', 1.65, 4.3)


@shot
def oops():
    place((0, 0, 0), .06)
    otter('puzzled', CHIN, .12, .16, 0, TAIL, look=(.5, .6))
    snap('oops', 1.45)


@shot
def read():
    place((0, 0, 0), .04)
    otter('calm', HOLD, 0, 0, .1, TAIL, look=(0, -.6))
    tip((0, -1.16, .9), -.3, 0, 0, .68)
    book('5FA3B4')
    place((1.4, -.25, .02), -.25, 0, .5)
    for i, h in enumerate((SKY, PINK, 'F0C868')):
        clay(box((0, 0, .16 + i * .32), (1.35, .95, .28), .08, (0, 0, (-.1, .12, -.05)[i])), mat(h), .025, .03, 4)
    snap('read', 1.4, 3.9, .2)


@shot
def wave():
    place((0, 0, 0), .06)
    otter('happy', WAVE, .06, -.08, 0, TAIL)
    snap('wave', 1.4)


@shot
def rest():
    """Floating on its back with a favourite pebble."""
    tip((-.35, 0, .55), 0, .8, -.5)
    floating()
    snap('float', 1.3, 4.2)


@shot
def sleep():
    place((0, 0, .2))
    pillow('8CC8D6')
    tip((0, -.1, -1.02), 0, .1)
    otter('asleep', (), 0, 0, .1, None, None, bust=True)
    place((0, 0, 0))
    for s in (-1, 1):
        clay([ball((s * .62, -.92, .5), (.24, .17, .15))] + [ball((s * .62 + (k - 1) * .11, -1.08, .48), .065) for k in range(3)], mat(PAW), .02, .02, 3)
    dozing(1.05, 1.6)
    snap('sleep', 1.25, 3.9, .1)


@shot
def peek():
    """Paws over an edge. The page sets the picture on top of a card."""
    tip((0, 0, -1.42), 0, .05)
    otter('calm', (), 0, .05, 0, None, None, bust=True)
    place((0, 0, 0))
    for s in (-1, 1):
        clay([ball((s * .88, -.8, .06), (.2, .16, .17))] + [ball((s * .88 + (k - 1) * .13, -.9, -.06), (.07, .08, .13)) for k in range(3)], mat(PAW), .016, .015, 3)
    cut((0, -.7, -2), (8, .02, 4))
    lights()
    shoot('peek', 560, 420, (0, -16, 2.0), (0, 0, .62), ortho=3.4, alpha=True)


@shot
def app_icon():
    """The Home Screen icon. It is square and has no clear parts, because iPadOS rounds it."""
    stage('9ED3DC')
    place((0, 0, -1.3), .05)
    otter('calm', (), 0, .06, 0, None, None, bust=True)
    lights()
    shoot('app-icon', 512, 512, (0, -16, 1.91), (0, 0, 1.06), ortho=1.95)


def cut(p, s):
    """Hides whatever is behind it and stays invisible itself."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=p)
    o = bpy.context.object
    o.scale = s
    o.is_holdout = True


for n, f in SHOTS.items():
    if poses == 'all' or n in poses.split(','):
        fresh()
        random.seed(7)
        f()
