"""Presses flat icons into thick clay pieces for subject pictures, using the tools in clay.py.

blender -b --factory-startup -P design/clay/icons.py -- <out dir> <name,name|all> [scale]
blender -b --factory-startup -P design/clay/icons.py -- <out dir> ui   (plain white, the app tints them)
Shapes: Phosphor Icons (MIT, see icons/LICENSE).
"""
import os
import sys

import addon_utils

args = sys.argv[sys.argv.index('--') + 1:]
wanted = args[1]
sys.argv[sys.argv.index('--') + 2] = 'none'  # clay.py only lends its tools here
here = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(here, 'clay.py'), encoding='utf8').read(), 'clay.py', 'exec'))
addon_utils.enable('io_curve_svg')

BLUE, LILAC, CLAY, CORAL, STONE, SUN, CREAMY = '5FA9B8', 'A48FC8', 'B97B52', 'E88468', '8D97A5', 'EDBB4E', 'F6EBD2'
PIECES = {
    LEAF: 'leaf tree backpack boat money cube map-trifold flask bug first-aid-kit shopping-cart',
    PINK: 'flower brain piggy-bank heart cake mask-happy chat-circle baby puzzle-piece',
    ROSE: 'heartbeat book-open palette game-controller storefront medal gavel hand-heart microphone',
    DEEP: 'books cooking-pot guitar notebook graduation-cap scroll',
    BLUE: 'dna globe-hemisphere-east drop pill calculator robot fish airplane test-tube stethoscope translate wrench bird student',
    LILAC: 'butterfly planet atom moon headphones music-notes database feather castle-turret syringe',
    CLAY: 'paw-print dog coffee church mountains house briefcase bicycle',
    CORAL: 'fire rocket orange megaphone car basketball paint-brush magnet target chart-pie-slice virus cat',
    STONE: 'gear cpu scales sword barbell buildings camera film-slate microscope',
    SUN: 'lightning lightbulb star sun crown trophy key pencil ruler chart-bar hourglass bank triangle',
    CREAMY: 'tooth cloud soccer-ball newspaper piano-keys flag',
    INK: 'code pi math-operations trend-up fork-knife person-simple-run',
}


# Icons inside the app. They are one plain clay, so a theme can give them all the same colour.
UI = '''house book-open cards chart-bar gear target puzzle-piece books folder-simple star graduation-cap palette backpack cloud
heartbeat robot microphone key brain leaf first-aid-kit fire trophy medal notebook newspaper chart-pie-slice pencil camera headphones
film-slate scales lightbulb question hand-tap'''.split()


def backing(made):
    """A thinner second colour behind every cut-out: the same outlines without their holes."""
    out = []
    for o in made:
        lines = list(o.data.splines)
        box = [[f(q.co[i] for q in line.bezier_points) for f in (min, max) for i in (0, 1)] for line in lines]
        inside = [any(j != i and b[0] < a[0] and b[1] < a[1] and b[2] > a[2] and b[3] > a[3] for j, b in enumerate(box)) for i, a in enumerate(box)]
        if not any(inside):
            continue
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.collection.objects.link(c)
        for line in [line for line, drop in zip(list(c.data.splines), inside) if drop]:
            c.data.splines.remove(line)
        c.data.extrude, c.data.bevel_depth, c.data.offset = .06, .03, -.07
        c.matrix_world = Matrix.Translation((0, 0, -.07))
        out.append(c)
    return out


def icon(name, h, ui=False):
    fresh()
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=os.path.join(here, 'icons', f'{name}.svg'))
    made = [o for o in bpy.data.objects if o not in before and o.type == 'CURVE']
    for o in made:
        o.data.dimensions, o.data.fill_mode, o.data.resolution_u = '2D', 'BOTH', 10
    bpy.context.view_layer.update()
    corners = [o.matrix_world @ Vector(c) for o in made for c in o.bound_box]
    lo, hi = ([f(c[i] for c in corners) for i in (0, 1)] for f in (min, max))
    k = 2.3 / max(hi[0] - lo[0], hi[1] - lo[1])
    for o in made:
        o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, 0)) @ o.matrix_world)
        o.matrix_world = Matrix()
        for line in o.data.splines:  # resizing also scaled the thickness
            for q in line.bezier_points:
                q.radius = 1
        # a rounded edge turns these outlines inside out, so smoothing rounds them instead
        plain = name in ('game-controller', 'planet', 'soccer-ball', 'test-tube', 'tree')
        o.data.extrude, o.data.bevel_depth, o.data.bevel_resolution, o.data.offset = (.21, 0, 0, 0) if plain else (.17, .06, 4, -.035)
    back = backing(made)
    pieces = [clay(made, mat(h, .6, .5 if ui else 1), .022, .02 if ui else .035, 5)]
    if back:
        pieces.append(clay(back, mat('B9B2AE' if ui else '4A4658' if h == CREAMY else 'FBF3DF', .6), .03, .02, 5))
    for o in pieces:
        o.matrix_world = Matrix.Translation((0, 0, 1.2)) @ Matrix.Rotation(math.radians(9 if ui else 17), 4, 'Z') @ Matrix.Rotation(math.radians(84), 4, 'X') @ o.matrix_world
    lights()
    shoot(name, 260, 260, (0, -11, 3.4), (0, 0, 1.2), ortho=2.75, alpha=True, samples=64)


if wanted == 'ui':
    for n in UI:
        icon(n, 'F6F3F0', True)
for h, names in PIECES.items():
    for n in names.split():
        if wanted == 'all' or n in wanted.split(','):
            icon(n, h)
