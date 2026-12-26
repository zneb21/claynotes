"""Models and renders the clay artwork.

blender -b --factory-startup -P design/clay/clay.py -- <out dir> <shot,shot|all> [scale]
"""
import bpy, sys, math, random
from mathutils import Vector, Matrix

out, want, scale = (sys.argv[sys.argv.index('--') + 1:] + ['1'])[:3]
scale = float(scale)
random.seed(7)
SKY, CREAM, PINK, ROSE, DEEP, INK, GOLD, LEAF, WHITE = '9ED3DC', 'F7FFE0', 'FCB7C7', 'CA6180', '9C3D5C', '2E2A3B', 'F0C868', '6FA878', 'FFFBEF'


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c] + [1]


mats = {}


def mat(h, rough=.62, bump=1.0):
    key = (h, rough, bump)
    if key in mats:
        return mats[key]
    m = bpy.data.materials.new(h)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = .12
    b.inputs['Subsurface Radius'].default_value = (.12, .07, .06)
    b.inputs['Subsurface Scale'].default_value = .5
    co = t.nodes.new('ShaderNodeNewGeometry').outputs['Position']

    def noise(s, d=3):
        n = t.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = s
        n.inputs['Detail'].default_value = d
        t.links.new(co, n.inputs['Vector'])
        return n.outputs[0]

    mix = t.nodes.new('ShaderNodeMapRange')
    mix.inputs['To Min'].default_value = .88
    mix.inputs['To Max'].default_value = 1.1
    t.links.new(noise(1.7), mix.inputs['Value'])
    hsv = t.nodes.new('ShaderNodeHueSaturation')
    hsv.inputs['Color'].default_value = lin(h)
    t.links.new(mix.outputs[0], hsv.inputs['Value'])
    t.links.new(hsv.outputs[0], b.inputs['Base Color'])
    # thumb prints: fine ridges that only show in patches
    w = t.nodes.new('ShaderNodeTexWave')
    w.wave_type = 'RINGS'
    w.inputs['Scale'].default_value = 7
    w.inputs['Distortion'].default_value = 5
    w.inputs['Detail Scale'].default_value = .6
    t.links.new(co, w.inputs['Vector'])
    patch = t.nodes.new('ShaderNodeMapRange')
    patch.inputs['From Min'].default_value = .54
    patch.inputs['From Max'].default_value = .68
    t.links.new(noise(1.3, 1), patch.inputs['Value'])
    prev = None
    for src, dist, strength, mask in ((noise(5, 2), .05, .5 * bump, None), (noise(38, 4), .006, .4 * bump, None), (w.outputs[1], .006, .5 * bump, patch.outputs[0])):
        n = t.nodes.new('ShaderNodeBump')
        n.inputs['Distance'].default_value = dist
        n.inputs['Strength'].default_value = strength
        t.links.new(src, n.inputs['Height'])
        if mask:
            mul = t.nodes.new('ShaderNodeMath')
            mul.operation = 'MULTIPLY'
            mul.inputs[1].default_value = strength
            t.links.new(mask, mul.inputs[0])
            t.links.new(mul.outputs[0], n.inputs['Strength'])
        if prev:
            t.links.new(prev, n.inputs['Normal'])
        prev = n.outputs[0]
    t.links.new(prev, b.inputs['Normal'])
    mats[key] = m
    return m


lumps = bpy.data.textures.new('lumps', 'CLOUDS')
lumps.noise_scale = .55
root = None


def ball(p, s, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=1, location=p, rotation=rot)
    o = bpy.context.object
    o.scale = s if hasattr(s, '__len__') else (s, s, s)
    return o


def box(p, s, r=.1, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=rot)
    o = bpy.context.object
    o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = o.modifiers.new('b', 'BEVEL')
    m.width, m.segments = r, 8
    return o


def cyl(p, r, h, n=48, bev=.05, rot=(0, 0, 0), r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=p, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r2, depth=h, location=p, rotation=rot)
    o = bpy.context.object
    if bev:
        m = o.modifiers.new('b', 'BEVEL')
        m.width, m.segments = bev, 6
    return o


def tube(pts, r0, r1=None):
    """A rolled snake of clay through the points."""
    r1 = r0 if r1 is None else r1
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    path = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(12):
            t = k / 12
            path.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(P[-2])
    cu = bpy.data.curves.new('t', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = 1, 8, True
    s = cu.splines.new('POLY')
    s.points.add(len(path) - 1)
    for i, p in enumerate(path):
        s.points[i].co = (*p, 1)
        s.points[i].radius = r0 + (r1 - r0) * i / (len(path) - 1)
    o = bpy.data.objects.new('t', cu)
    bpy.context.collection.objects.link(o)
    return [o, ball(path[0], r0), ball(path[-1], r1)]


def clay(parts, m, vox=.03, lump=.05, smooth=6):
    """Fuses parts into one hand-shaped piece."""
    flat = []
    for p in parts if isinstance(parts, list) else [parts]:
        flat += p if isinstance(p, list) else [p]
    bpy.ops.object.select_all(action='DESELECT')
    for o in flat:
        o.select_set(True)
    bpy.context.view_layer.objects.active = flat[0]
    bpy.ops.object.convert(target='MESH')
    if len(flat) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply()
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size = 'VOXEL', vox
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor, s.iterations = .5, smooth
    d = o.modifiers.new('d', 'DISPLACE')
    d.texture, d.strength, d.mid_level, d.texture_coords = lumps, lump, .5, 'GLOBAL'
    if not lump:
        o.modifiers.remove(d)
    for x in ('r', 's', 'd')[:3 if lump else 2]:
        bpy.ops.object.modifier_apply(modifier=x)
    bpy.ops.object.shade_smooth()
    o.data.materials.clear()
    o.data.materials.append(m)
    if root:
        o.parent = root
    return o


def group(p, rot=0, s=1):
    global root
    bpy.ops.object.empty_add(location=p, rotation=(0, 0, rot))
    root = bpy.context.object
    root.scale = (s, s, s)
    return root


def grip(cx, cy, z, r, a0, a1, m):
    """Three padded fingers wrapped round a post."""
    for k in range(3):
        zz = z + (k - 1) * .125
        pts = [(cx + r * math.cos(a), cy + r * math.sin(a), zz) for a in [a0 + (a1 - a0) * i / 4 for i in range(5)]]
        clay([tube(pts, .055, .05), ball(pts[-1], .085)], m, .018, .015, 3)


def eye(x, z, y, look, shut):
    if shut:
        clay(tube([(x - .24, y - .27, z - .03), (x - .12, y - .34, z + .11), (x + .03, y - .36, z + .13), (x + .22, y - .3, z)], .045), mat(INK), .016, 0, 2)
        return
    c, d = Vector((x, y, z)), Vector(look).normalized()
    clay(ball(c, .37), mat(WHITE, .35, .3), .025, .01, 3)
    q = d.to_track_quat('Z', 'Y').to_euler()
    for h, rad, dist, thick in ((GOLD, .29, .29, .1), (INK, .195, .355, .075)):
        clay(ball(c + d * dist, (rad, rad, thick), q), mat(h, .25, .2), .016, 0, 3)
    clay(ball(c + d * .42 + Vector((-.09, -.02, .1)), .055), mat(WHITE, .3, 0), .012, 0, 1)


def tarsier(look=(-.25, -1, .05), shut=False, cling=True):
    fur, face = mat(ROSE), mat(PINK)
    clay([ball((.1, .05, 1.15), (.56, .5, .74)), ball((.36, -.02, .72), (.42, .46, .42)), ball((-.12, -.05, .72), (.38, .42, .4)), ball((.05, .02, 1.6), (.4, .38, .4))], fur, .035, .07, 10)
    clay(ball((-.02, -.33, 1.12), (.33, .2, .47)), face, .025, .05, 6)
    H = Vector((.05, -.12, 2.28))
    clay([ball(H, (.8, .6, .58)), ball(H + Vector((0, -.05, .2)), (.62, .5, .5))], fur, .035, .06, 9)
    for s in (-1, 1):
        clay(ball(H + Vector((s * .82, .1, .42)), (.34, .12, .47), (0, s * .55, s * -.15)), fur, .025, .04, 5)
        clay(ball(H + Vector((s * .84, -.02, .42)), (.21, .07, .33), (0, s * .55, s * -.15)), face, .02, .03, 4)
        eye(H.x + s * .36, H.z + .07, H.y - .37, look, shut)
    clay(ball(H + Vector((0, -.56, -.2)), (.27, .18, .17)), face, .02, .03, 5)
    clay(ball(H + Vector((0, -.75, -.11)), (.075, .05, .05)), mat(DEEP), .012, 0, 2)
    m = [(-.13, -.735, -.23), (-.05, -.755, -.27), (.05, -.755, -.27), (.13, -.735, -.23)] if not shut else [(-.17, -.71, -.19), (-.07, -.75, -.29), (.07, -.75, -.29), (.17, -.71, -.19)]
    clay(tube([H + Vector(p) for p in m], .022), mat(INK), .01, 0, 1)
    clay(tube([(.42, .3, .62), (.85, .4, .35), (1.15, .3, .14), (1.5, .05, .1), (1.6, -.4, .1), (1.25, -.62, .1), (1, -.42, .12)], .1, .06), fur, .025, .03, 5)
    clay(ball((1, -.42, .14), (.15, .15, .13)), mat(DEEP), .02, .03, 3)
    if cling:
        px, py = -.72, -.3
        clay(tube([(-.2, -.1, 1.62), (-.42, -.42, 1.7), (px + .1, py - .3, 1.72)], .15, .11), fur, .025, .04, 5)
        clay(tube([(.42, -.12, 1.5), (.3, -.6, 1.26), (-.2, -.74, 1.18), (px + .16, py - .32, 1.2)], .16, .11), fur, .025, .04, 5)
        clay(tube([(.35, -.3, .7), (.0, -.72, .62), (px + .12, py - .3, .52)], .19, .12), fur, .025, .04, 5)
        for z in (1.72, 1.2, .52):
            grip(px, py, z, .33, -.75, -2.55, face)
        pencil((px, py, 0), 4.05)
    return root


def pencil(p, h, r=.27):
    x, y, z = p
    clay(cyl((x, y, z + (h - .75) / 2), r, h - .75, 6, .05), mat(GOLD), .03, .035, 3)
    clay(cyl((x, y, z + h - .45), r * .97, .62, 32, .02, r2=.09), mat(WHITE), .02, .025, 2)
    clay(cyl((x, y, z + h - .13), .115, .26, 24, .02, r2=.035), mat(INK), .012, 0, 2)


def mound(p, s, h):
    clay(ball(p, s), mat(h), .035, .13, 6)


def card(p, rot, h, w=1.5, d=2.05, t=.085, tilt=(0, 0)):
    return clay(box(p, (w, d, t), .04, (tilt[0], tilt[1], rot)), mat(h), .022, .022, 2)


def pile(n=24):
    for i in range(n):
        card((random.uniform(-.05, .05), random.uniform(-.05, .05), .05 + i * .092), random.uniform(-.09, .09) + (.12 if i % 7 == 3 else 0), [CREAM, PINK, WHITE, CREAM, ROSE, WHITE, PINK][i % 7])
    top = .05 + n * .092
    clay([tube([(-.1, -.75, top + .02), (0, -.1, top + .04), (.06, .62, top + .03)], .045, .03)], mat(LEAF), .014, .01, 2)
    for k, (y, L) in enumerate(((-.35, .42), (-.05, .5), (.25, .4), (.5, .27))):
        for s in (-1, 1):
            a = s * .85
            clay(ball((s * L * .42, y + .12, top + .045), (L * .5, .12, .05), (0, 0, s * .5)), mat(LEAF), .016, .02, 3)


def leaf(base, tip, w):
    base, tip = Vector(base), Vector(tip)
    d = tip - base
    q = d.to_track_quat('Y', 'Z').to_euler()
    c = base.lerp(tip, .5)
    clay(ball(c, (w, d.length * .55, .07), q), mat(LEAF), .02, .05, 4)
    up = q.to_matrix() @ Vector((0, 0, 1))
    clay(tube([base + up * .05, c + up * .085, base.lerp(tip, .88) + up * .06], .028, .016), mat('4F8A5C'), .01, 0, 1)


def plant():
    clay([cyl((0, 0, .42), .4, .8, 40, .08, r2=.58), cyl((0, 0, .84), .66, .26, 40, .09)], mat(ROSE), .03, .06, 6)
    clay(ball((0, 0, .93), (.5, .5, .1)), mat('5B3A3F'), .025, .08, 2)
    for a, reach, h, w in ((-2.7, 1.05, 1.75, .3), (-.35, 1.1, 1.65, .31), (-1.9, .75, 1.3, .27), (-1.1, .7, 1.35, .26), (2.2, .6, 2.3, .3), (.9, .65, 2.45, .3), (-1.5, .16, 2.55, .29)):
        x, y = math.cos(a), math.sin(a)
        mid = Vector((x * reach * .4, y * reach * .4, .95 + (h - .95) * .62))
        clay(tube([(x * .08, y * .08, .9), (x * reach * .2, y * reach * .2, .95 + (h - .95) * .38), mid], .05, .04), mat('4F8A5C'), .016, .01, 2)
        leaf(mid, (x * reach * 1.15, y * reach * 1.15 - .1, h + (.35 if h > 2 else .05)), w)


def loose():
    for p, rot, h, t in (((-.55, .25, .1), .35, SKY, (0, 0)), ((.5, .3, .12), -.25, WHITE, (0, 0)), ((.02, -.15, .24), .12, PINK, (.05, .04))):
        card(p, rot, h, 1.35, 1.75, .1, t)
    for i, w in enumerate((.8, .62, .72)):
        y = .25 - i * .3
        clay(tube([(-.36 - y * .12, y, .325), (-.36 + w - y * .12, y + w * .12, .325)], .035), mat(DEEP), .012, .01, 1)


def chloroplast():
    rim = [(2.15 * math.cos(i * math.pi / 12), 1.32 * math.sin(i * math.pi / 12), .34) for i in range(25)]
    clay(tube(rim, .3), mat(LEAF), .03, .08, 6)
    clay(ball((0, 0, .1), (2.1, 1.28, .2)), mat('CFE3A0'), .03, .07, 5)
    dark = '3F7D55'
    spots = ((-1.25, .1, 4), (-.55, .55, 5), (-.35, -.45, 3), (.45, .3, 5), (1.2, .2, 4), (.75, -.6, 3))
    for i, j in ((0, 1), (1, 3), (3, 4), (2, 5), (0, 2)):
        a, b = spots[i], spots[j]
        clay(tube([(a[0], a[1], .42), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .06, .44), (b[0], b[1], .42)], .055), mat(dark), .018, .01, 2)
    for x, y, n in spots:
        for k in range(n):
            clay(cyl((x + random.uniform(-.03, .03), y + random.uniform(-.03, .03), .34 + k * .15), .3, .135, 40, .05), mat(dark if k % 2 else '5C9E6C'), .018, .02, 2)
    clay(ball((-1.05, -.55, .4), (.2, .16, .15)), mat(WHITE), .02, .03, 3)
    clay(ball((1.45, -.35, .38), (.16, .13, .12)), mat(WHITE), .02, .03, 3)
    clay(tube([(.02, -.95, .38), (.14, -.82, .4), (.0, -.7, .4), (.18, -.62, .4)], .045), mat(ROSE), .014, .01, 1)


def coins(p, s=1):
    group(p, 0, s)
    for x, y, n in ((-.42, .1, 7), (.52, .2, 4)):
        for i in range(n):
            clay(cyl((x + random.uniform(-.06, .06), y + random.uniform(-.05, .05), .1 + i * .19), .47, .17, 48, .06), mat(GOLD if i % 3 else 'E3B04B'), .022, .03, 3)
    c, q = Vector((.25, -.62, .5)), (1.25, 0, .25)
    clay(cyl(c, .52, .17, 48, .06, q), mat(GOLD), .02, .03, 3)
    n = Matrix.Rotation(.25, 3, 'Z') @ Matrix.Rotation(1.25, 3, 'X') @ Vector((0, 0, 1))
    clay(cyl(c + n * .085, .36, .07, 48, .03, q), mat('E3B04B'), .016, .02, 2)
    for r in ((.09, .36, .1), (.3, .09, .1)):
        clay(box(c + n * .135, r, .035, q), mat(WHITE), .014, .01, 2)


def computer(p, s=1):
    group(p, -.28, s)
    clay(box((0, 0, 1.12), (1.85, .95, 1.5), .24), mat(CREAM), .03, .06, 5)
    clay(box((0, -.47, 1.2), (1.42, .12, 1.02), .05), mat(INK), .02, .02, 3)
    clay(cyl((0, 0, .27), .5, .24, 40, .06), mat(PINK), .025, .04, 4)
    clay(box((0, -.95, .12), (1.9, .62, .2), .09), mat(PINK), .025, .04, 4)
    for r in range(3):
        for c in range(7 if r < 2 else 3):
            clay(box((-.72 + c * .24 + (.48 if r == 2 else 0), -.77 - r * .17, .25), (.17 if r < 2 else .2, .12, .09), .035), mat(WHITE), .014, .008, 2)
    for i, (x, z, w, h) in enumerate(((-.4, 1.5, .3, PINK), (-.02, 1.5, .26, SKY), (-.3, 1.26, .5, GOLD), (.26, 1.26, .3, PINK), (-.42, 1.02, .24, SKY))):
        clay(tube([(x - w / 2, -.56, z), (x + w / 2, -.56, z)], .045), mat(h), .014, .008, 1)


def stage(h, walls=True):
    if walls:
        me = bpy.data.meshes.new('bg')
        prof = [(-14, 0), (3.2, 0)] + [(3.2 + 3 * math.sin(a), 3 - 3 * math.cos(a)) for a in [i * math.pi / 24 for i in range(1, 13)]] + [(6.2, 16)]
        v = [(x, y, z) for y, z in prof for x in (-30, 30)]
        me.from_pydata(v, [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)])
        o = bpy.data.objects.new('bg', me)
        bpy.context.collection.objects.link(o)
        for f in me.polygons:
            f.use_smooth = True
        me.materials.append(mat(h, .8, .35))
    else:
        bpy.ops.mesh.primitive_plane_add(size=60)
        bpy.context.object.is_shadow_catcher = True


def light(p, target, size, power, h='FFFFFF'):
    bpy.ops.object.light_add(type='AREA', location=p)
    o = bpy.context.object
    o.data.size, o.data.energy, o.data.color = size, power, lin(h)[:3]
    o.rotation_euler = (Vector(target) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()


def fresh():
    global root
    root = None
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def shoot(name, w, h, cam, target, lens=60, ortho=None, alpha=False, samples=96):
    sc = bpy.context.scene
    bpy.ops.object.camera_add(location=cam)
    c = bpy.context.object
    c.rotation_euler = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y').to_euler()
    c.data.lens = lens
    if ortho:
        c.data.type, c.data.ortho_scale = 'ORTHO', ortho
    sc.camera = c
    sc.render.engine = 'CYCLES'
    pr = bpy.context.preferences.addons['cycles'].preferences
    pr.compute_device_type = 'OPTIX'
    pr.get_devices()
    for d in pr.devices:
        d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
    sc.cycles.samples = samples if scale >= 1 else 32
    sc.cycles.use_denoising = True
    sc.render.film_transparent = alpha
    sc.render.resolution_x, sc.render.resolution_y = int(w * scale), int(h * scale)
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background') or sc.world.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (1, .97, .93, 1)
    bg.inputs[1].default_value = .42
    sc.render.filepath = f'{out}/{name}.png'
    bpy.ops.render.render(write_still=True)
    print('SHOT', name, flush=True)


def lights(x=0, k=1):
    light((x - 6, -7, 9), (x, 0, 1), 5, 900 * k, 'FFF4E4')
    light((x + 8, -6, 5), (x, 0, 1.5), 7, 230 * k, 'E4F1FF')
    light((x + 5, 1.5, 7), (x, 0, 1.5), 3, 260 * k, 'FFFFFF')


SHOTS = {}


def shot(f):
    SHOTS[f.__name__] = f


@shot
def hero():
    stage(SKY)
    group((1.75, 0, 0), .06, 1.06)
    mound((-.72, -.3, .06), (.75, .6, .22), CREAM)
    tarsier((-.55, -1, -.02))
    group((4.35, -.1, 0), -.32, .92)
    pile()
    for p, r, h in (((3.05, -1.7, .13), .15, PINK), ((3.45, -1.95, .09), .1, GOLD), ((.15, -1.35, .11), .13, CREAM)):
        global root
        root = None
        clay(ball(p, r), mat(h), .02, .04, 3)
    lights(2)
    shoot('hero-wide', 2360, 1060, (0, -18, 3.7), (0, 0, 2.12), 54)
    shoot('hero-tall', 1500, 1660, (2.75, -14.2, 3.4), (2.75, 0, 3.15), 68)


@shot
def results():
    stage(PINK)
    group((0, 0, 0), .1)
    mound((-.72, -.3, .06), (.75, .6, .22), CREAM)
    tarsier(shut=True)
    lights()
    # the empty side of the set is where the page writes the score
    shoot('results', 2200, 780, (-3.6, -20, 3.4), (-3.6, 0, 2.02), 52)
    shoot('results-tall', 1500, 760, (-1.9, -14, 2.9), (-1.9, 0, 2.1), 47)


@shot
def faces():
    """Small portraits that only appear after a question is answered."""
    for name, h, mood in (('face-yes', 'BFE3B4', {'shut': True}), ('face-no', GOLD, {'look': (.7, -1, .1)})):
        fresh()
        stage(h)
        tarsier(cling=False, **mood)
        lights()
        shoot(name, 360, 360, (.05, -12, 2.5), (.05, 0, 2.3), 135)


@shot
def things():
    for name, f, h, z, lens in (('biology', plant, 'DFEBB6', 1.45, 70), ('economics', lambda: coins((0, 0, 0)), PINK, .72, 118), ('computing', lambda: computer((0, 0, 0)), SKY, .95, 92), ('unsorted', loose, 'F3DDA0', .3, 165)):
        fresh()
        stage(h)
        f()
        lights()
        shoot(name, 720, 460, (0, -11, 4.2 if name != 'unsorted' else 8), (0, 0, z), lens)


@shot
def cell():
    stage(SKY)
    chloroplast()
    lights()
    shoot('chloroplast', 1300, 975, (0, -9, 10), (0, .02, .25), 82)
    from bpy_extras.object_utils import world_to_camera_view as proj
    for n, p in (('stack', (.45, .3, 1.05)), ('stroma', (-.75, -.85, .25)), ('membrane', (1.6, -.95, .55))):
        v = proj(bpy.context.scene, bpy.context.scene.camera, Vector(p))
        print('AT', n, round(v.x * 100, 1), round(100 - v.y * 100, 1), flush=True)


@shot
def slabs():
    """Top-down pieces for buttons and answers. The page adds their shadows."""
    for name, h, w, d, r in (('btn', 'A8456A', 4, 1.3, .62), ('slab', WHITE, 4.8, 1.3, .44), ('slab-yes', '8FCB95', 4.8, 1.3, .44), ('slab-no', 'EE829D', 4.8, 1.3, .44), ('knob', SKY, 1.3, 1.3, .62), ('knob-w', WHITE, 1.3, 1.3, .62), ('bead', PINK, 1.3, 1.3, .62)):
        fresh()
        o = box((0, 0, .3), (w, d, .6), .1)
        o.modifiers.remove(o.modifiers['b'])
        e = o.modifiers.new('corners', 'BEVEL')
        e.width, e.segments, e.limit_method = r, 20, 'WEIGHT'
        wt = o.data.attributes.new('bevel_weight_edge', 'FLOAT', 'EDGE')
        for i, ed in enumerate(o.data.edges):
            a, c = (o.data.vertices[v].co for v in ed.vertices)
            wt.data[i].value = 1.0 if abs(a.z - c.z) > .1 else 0.0
        e2 = o.modifiers.new('rim', 'BEVEL')
        e2.width, e2.segments, e2.limit_method, e2.angle_limit = .27, 12, 'ANGLE', 1
        clay(o, mat(h, .5, .3), .016, .012, 8)
        light((-4, 5, 7), (0, 0, 0), 3, 620, 'FFF9F0')
        light((4, -6, 6), (0, 0, 0), 6, 200, 'EEF4FF')
        shoot(name, (w + .2) * 160, (d + .2) * 160, (0, 0, 10), (0, .0001, 0), ortho=max(w, d) + .2, alpha=True)


for n, f in SHOTS.items():
    if want == 'all' or n in want.split(','):
        fresh()
        f()
