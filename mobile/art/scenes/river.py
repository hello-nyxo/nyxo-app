"""One night, travelled as a river. Run in Blender 5.3 with --python river.py -- OUT.

A boat leaves a village at dusk, passes the forest and the high fells while
it is dark, and reaches open water as the sun comes up. The app moves the
camera along the same path, so River.glb and River.json belong together.
"""
import bpy, sys, json, math
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

out = Path(sys.argv[sys.argv.index('--')+1]).resolve(); out.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(23)
START, END, BEHIND = 6., 126., 6.4


def rgb(code):
    c = np.array([int(code[i:i+2], 16)/255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)


def unit(v):
    return v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)


def mix(a, b, t): return a+(b-a)*t


perm, grad = rng.permutation(1024), rng.uniform(0, 2*np.pi, 1024)


def noise(x, y):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int); xf, yf = x-xi, y-yi
    def g(i, j):
        a = grad[perm[(perm[(xi+i) & 1023]+yi+j) & 1023]]
        return np.cos(a)*(xf-i)+np.sin(a)*(yf-j)
    u, v = [t*t*t*(t*(t*6-15)+10) for t in (xf, yf)]
    return 1.5*mix(mix(g(0, 0), g(1, 0), u), mix(g(0, 1), g(1, 1), u), v)


def fbm(x, y, n=4): return sum(noise(x*2**i+9*i, y*2**i-5*i)*.5**i for i in range(n))


def river(y):
    """Centre line. It straightens at the end so the sunrise is dead ahead."""
    calm = 1-smooth(92, 122, y)
    return (3.6*np.sin(y/11.5)+1.7*np.sin(y/6.3+1))*calm*smooth(-12, 8, y)


def half(y): return 2.5+.5*np.sin(y/9)+1.1*np.exp(-((y-8)/9)**2)+34*smooth(112, 150, y)


def height(d, y):
    a = np.abs(d)-half(y)
    side = np.where(d < 0, 0, 40)
    forest = 3.2*smooth(0, 14, a)+1.3*fbm(d/7+side, y/7)*smooth(0, 6, a)
    fells = np.exp(-((y-76)/21)**2)
    crag = 1-np.abs(fbm(d/15+side, y/15, 5))
    high = fells*(19*smooth(2.2, 20, a)*(.35+.9*crag**2))
    flat = 1-.8*smooth(104, 128, y)
    return np.where(a < 0, -.55*smooth(0, -.8, a)-.02, .24*smooth(0, .5, a)+(forest+high)*flat+.12*fbm(d/1.4, y/1.4)*smooth(0, 1, a))


parts = {}


class Mesh:
    def __init__(self): self.v, self.f, self.c, self.n = [], [], [], 0
    def add(self, v, f, c):
        v = np.asarray(v, float); c = np.asarray(c, float)
        self.v.append(v); self.f.append(np.asarray(f)+self.n)
        self.c.append(np.tile(c, (len(v), 1)) if c.ndim == 1 else c); self.n += len(v)
    def done(self): return np.concatenate(self.v), np.concatenate(self.f), np.concatenate(self.c)


def box(m, p, s, tone, spin=0.):
    q = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)])*np.array(s)/2
    ca, sa = math.cos(spin), math.sin(spin)
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    for f in faces:                                        # split corners keep edges crisp
        w = q[list(f)]
        w = np.stack([w[:, 0]*ca-w[:, 1]*sa, w[:, 0]*sa+w[:, 1]*ca, w[:, 2]], -1)+p
        m.add(w, [(0, 1, 2), (0, 2, 3)], tone)


def ball(m, p, r, tone, a=14, b=8, squash=None):
    u, v = np.meshgrid(np.arange(a)*2*np.pi/a, np.linspace(-np.pi/2, np.pi/2, b))
    q = np.stack([np.cos(u)*np.cos(v)*r[0], np.sin(u)*np.cos(v)*r[1], np.sin(v)*r[2]], -1).reshape(-1, 3)
    if squash: q = squash(q)
    f = [t for j in range(b-1) for i in range(a) for t in
         ((j*a+i, j*a+(i+1) % a, (j+1)*a+(i+1) % a), (j*a+i, (j+1)*a+(i+1) % a, (j+1)*a+i))]
    m.add(q+np.array(p), f, tone)


def cone(m, p, r, h, tone, n=8, top=0., jag=0.):
    a = rng.uniform(0, 6)+np.arange(n)*2*np.pi/n
    rr = r*(1+rng.uniform(-jag, jag, n))
    lo = np.stack([np.cos(a)*rr, np.sin(a)*rr, -h*.05*rng.uniform(0, 1, n)*(jag > 0)], -1)
    k = np.arange(n); j = (k+1) % n
    if top:
        hi = np.stack([np.cos(a)*top, np.sin(a)*top, np.full(n, h)], -1)
        m.add(np.vstack([lo, hi, [[0, 0, h]]])+p, np.vstack([np.stack([k, j, j+n], -1), np.stack([k, j+n, k+n], -1), np.stack([k+n, j+n, 0*k+2*n], -1)]), tone)
    else:
        m.add(np.vstack([lo, [[0, 0, h]]])+p, np.stack([k, j, 0*k+n], -1), np.vstack([np.tile(np.asarray(tone)*.62, (n, 1)), [np.asarray(tone)*1.3]]))


# ------------------------------------------------------------ banks and fells
land = Mesh()
off = np.concatenate([np.linspace(0, 3.4, 15), 3.4+np.geomspace(.3, 60, 38)])
off = np.concatenate([-off[::-1], off[1:]])
ys = np.concatenate([np.linspace(-14, 130, 262), np.linspace(131, 176, 26)])
D, Y = np.meshgrid(off, ys)
wide = np.clip(half(Y)-3, 0, None)
D = D+np.sign(D)*wide*smooth(1.6, 3, np.abs(D))
Z = height(D, Y); X = D+river(Y)
gv = np.stack([X, Y, Z], -1).reshape(-1, 3)
w = len(off); i = (np.arange((len(ys)-1)*w).reshape(len(ys)-1, w)[:, :-1]).ravel()
gf = np.concatenate([np.stack([i, i+1, i+w+1], -1), np.stack([i, i+w+1, i+w], -1)])
gf = gf[(gv[gf][:, :, 2] > -.12).any(1)]                   # open water, so reflections show
dz = np.gradient(Z, axis=1)/np.maximum(np.gradient(D, axis=1), .01)
steep = smooth(.75, 1.7, np.abs(dz)).ravel()
p = np.clip(.5+fbm(gv[:, 0]/5, gv[:, 1]/5), 0, 1)[:, None]
gc = mix(rgb('4a5f4c'), rgb('78805a'), p)
gc = mix(gc, rgb('7d7c91'), np.clip(steep+smooth(7, 11, gv[:, 2]), 0, 1)[:, None])
gc = mix(gc, rgb('f0f3ff'), (smooth(9.5, 13, gv[:, 2]+2*fbm(gv[:, 0]/4, gv[:, 1]/4))*(1-.6*steep))[:, None])
gc = mix(gc, rgb('9b8b78'), smooth(.26, .04, gv[:, 2])[:, None]*.8)
land.add(gv, gf, gc)
# Distant range behind the lake. Two overlapping ridges.
for yy, hh, tone, seed in [(236, 23, '6c7299', 3), (205, 12, '56608a', 9)]:
    xs = np.linspace(-190, 190, 130)
    top = hh*(.45+.75*np.abs(fbm(xs/42+seed, 0*xs+seed, 5)))*(1-.62*np.exp(-(xs/30)**2))
    v = np.concatenate([np.stack([xs, 0*xs+yy, 0*xs-.1], -1), np.stack([xs, 0*xs+yy+top*.6, top], -1)])
    k = np.arange(129); land.add(v, np.concatenate([np.stack([k, k+1, k+131], -1), np.stack([k, k+131, k+130], -1)]), rgb(tone))

ground = lambda d, y: float(height(np.array([d]), np.array([float(y)]))[0])
place = lambda d, y: np.array([d+float(river(np.array([float(y)]))[0]), y, ground(d, y)])
H = lambda y: float(half(np.array([float(y)]))[0])

trees = Mesh()


def spruce(q, h, tone, tiers=4, n=8):
    cone(trees, q-(0, 0, .1), h*.03, h*.3, rgb('4a3a3c'), 5, h*.02)
    for k in range(tiers):
        f = k/tiers
        cone(trees, q+(0, 0, h*(.13+.8*f)), h*.20*(1-f)**.8+h*.02, h*(.36-.10*f), tone, n, 0, .16)


houses = [(-7.4, 13, .35), (6.6, 19, -.5), (-8.8, 24, .15)]
made = 0
while made < 760:
    y = rng.uniform(-6, 140); s = rng.choice([-1, 1]); a = 1.0+abs(rng.normal(0, 9))
    if a > 34: continue
    fell = math.exp(-((y-76)/19)**2); near = 1-smooth(8, 30, y)
    if rng.uniform() < .82*fell+.72*near+.55*smooth(104, 124, y): continue
    d = s*(H(y)+a); q = place(d, y)
    if q[2] > 8.5 or any(abs(d-hd) < 3.4 and abs(y-hy) < 4.4 for hd, hy, _ in houses): continue
    tall = rng.uniform(2.1, 4.7)*(1-.45*fell)*min(1, .55+a/7)
    spruce(q, tall, rgb('38584d')*rng.uniform(.75, 1.25), 4 if a < 12 else 3, 8 if a < 12 else 6)
    made += 1
for _ in range(120):                                       # boulders, mostly in the gorge
    y = rng.normal(74, 20); d = rng.choice([-1, 1])*(H(y)+rng.uniform(-.25, 1.6)); r = rng.uniform(.1, .5)
    if 0 < y < 128: ball(trees, place(d, y)+(0, 0, r*.1), (r*1.25, r, r*.7), rgb('77788c')*rng.uniform(.8, 1.15), 8, 5)
for _ in range(520):                                       # reeds where the river opens out
    y = rng.uniform(98, 128); d = rng.choice([-1, 1])*(H(y)+rng.uniform(-.9, .3)); q = place(d, y); q[2] = -.1
    cone(trees, q, .022, rng.uniform(.5, 1.05), rgb('8a8458'), 3)

glass = Mesh()
for d, y, spin in houses:
    q = place(d, y); q[2] = max(q[2], .3)
    ca, sa = math.cos(spin), math.sin(spin)
    at = lambda x, yy, z: q+np.array([x*ca-yy*sa, x*sa+yy*ca, z])
    wall = rgb('8f463f') if y != 19 else rgb('b8a07c')
    box(trees, at(0, 0, .75), (2.5, 1.9, 1.9), wall, spin)
    for s in (-1, 1):
        r = [at(-1.45, s*1.2, 1.55), at(1.45, s*1.2, 1.55), at(1.45, 0, 2.65), at(-1.45, 0, 2.65)]
        trees.add(r if s < 0 else r[::-1], [(0, 1, 2), (0, 2, 3)], rgb('43405a'))
        g = [at(s*1.25, -.95, 1.68), at(s*1.25, .95, 1.68), at(s*1.25, 0, 2.6)]
        trees.add(g if s > 0 else g[::-1], [(0, 1, 2)], wall)
    box(trees, at(.7, .3, 2.6), (.28, .28, .9), rgb('5a4a55'), spin)
    for x in (-.65, .62): box(glass, at(x, -.96, .95), (.5, .05, .62), rgb('ffcb78'), spin)
    s = -1 if d > 0 else 1
    box(glass, at(s*1.26, 0, .95), (.05, .52, .62), rgb('ffcb78'), spin)
for j in range(7):                                         # the jetty it leaves from
    box(trees, place(-H(8)-.3+j*.24, 8)*(1, 1, 0)+(0, 0, .2), (.2, .95, .06), rgb('a07a66'))
for x in (-.1, 1.2):
    for yy in (7.6, 8.4): cone(trees, place(-H(8)+x, yy)*(1, 1, 0)-(0, 0, .3), .06, .75, rgb('6b5560'), 6, .06)

# ------------------------------------------------------------ seven lantern posts
posts, spots = Mesh(), []
for j in range(7):
    y = START+(END-14-START)*j/6+5.2
    d = (1 if j % 2 else -1)*(min(H(y), 3.4)-.55)
    q = place(d, y); q[2] = -.35
    cone(posts, q, .055, 1.75, rgb('5d4a55'), 6, .045)
    inward = -np.sign(d)
    box(posts, q+(inward*.2, 0, 1.7), (.5, .055, .055), rgb('5d4a55'))
    tip = q+np.array([inward*.4, 0, 1.42])
    cone(posts, tip+(0, 0, .13), .15, .13, rgb('7a4a44'), 8)
    box(posts, tip-(0, 0, .15), (.2, .2, .04), rgb('7a4a44'))
    spots.append([round(float(t), 3) for t in tip])

# ------------------------------------------------------------ the boat, bow toward +y
boat, hull = Mesh(), rgb('b0604c')
st = np.linspace(-1, 1, 23); ribs = np.linspace(-1, 1, 11)
prof = lambda t: .47*(1-np.abs(t)**2.6)**.62+.015
rise = lambda t: .30+.16*np.abs(t)**3
outer = np.array([[(prof(t)*math.sin(r*1.45)/math.sin(1.45), t*1.28, rise(t)-(rise(t)+.10)*math.cos(r*1.45)**.8*(1-.35*abs(t)**4)) for r in ribs] for t in st])
i = np.arange(22*11).reshape(22, 11)[:, :-1].ravel()
f = np.concatenate([np.stack([i, i+1, i+12], -1), np.stack([i, i+12, i+11], -1)])
boat.add(outer.reshape(-1, 3), f[:, ::-1], hull)
boat.add(outer.reshape(-1, 3)*(.93, .96, 1)+(0, 0, .03), f, rgb('8a5a4c'))
for s in (0, 10):                                          # gunwale
    edge = outer[:, s]; q = np.concatenate([edge-(0, 0, .02), edge+(0, 0, .035), edge*(.88, .97, 1)+(0, 0, .035)]); k = np.arange(22)
    t = np.concatenate([np.stack([k, k+1, k+24], -1), np.stack([k, k+24, k+23], -1), np.stack([k+23, k+24, k+47], -1), np.stack([k+23, k+47, k+46], -1)])
    boat.add(q, np.concatenate([t, t[:, ::-1]]), rgb('f0c296'))
ball(boat, (0, -.72, .30), (.31, .19, .10), rgb('f6eee2'), 16, 8)                      # pillow
ball(boat, (0, -.66, .43), (.125, .14, .12), rgb('5b3b38'), 16, 10)                     # hair
ball(boat, (0, -.575, .435), (.10, .10, .095), rgb('f0bfa0'), 14, 8)                    # face
u, v = np.meshgrid(np.linspace(-1, 1, 21), np.linspace(-.52, .92, 25))                  # patchwork quilt
wq = .39*(1-np.clip(np.abs(v)-.35, 0, 1)**2*1.2)
body = np.exp(-(u/.5)**2)*(.15-.05*v)+.05*np.exp(-((v-.78)/.12)**2)*np.exp(-(u/.45)**2)
q = np.stack([u*wq, v, .30+body-.09*np.abs(u)**4+.008*np.sin(9*v+3*u)], -1).reshape(-1, 3)
i = np.arange(24*21).reshape(24, 21)[:, :-1].ravel()
f = np.concatenate([np.stack([i, i+1, i+22], -1), np.stack([i, i+22, i+21], -1)])
tones = [rgb(c) for c in ('6d62c4', '8f83e0', 'c9bdff', '4f4a9c')]
for a, b in [(0, 0)]:
    ij = np.stack([i // 21 // 4, (i % 21) // 4], -1); pick = (ij[:, 0]*3+ij[:, 1]*5) % 4
    for t in range(4):
        g = np.concatenate([f[:len(i)][pick == t], f[len(i):][pick == t]])
        boat.add(q, g, tones[t])
box(boat, (0, 1.02, .62), (.045, .045, .72), rgb('6b4b48'))
box(boat, (0, 1.12, .97), (.04, .26, .04), rgb('6b4b48'))
cone(boat, np.array((0, 1.22, .87)), .10, .085, rgb('7a4a44'), 8)
box(boat, (0, 1.22, .67), (.13, .13, .03), rgb('7a4a44'))
flame = Mesh(); cone(flame, np.array((0, 1.22, .69)), .055, .17, rgb('ffe2a0'), 8, .055)

# ------------------------------------------------------------ occlusion and export
lv, lf, lc = land.done(); tv, tf, tc = trees.done()
bvh = BVHTree.FromPolygons([Vector(a) for a in np.concatenate([lv, tv])], [tuple(map(int, a)) for a in np.concatenate([lf, tf+len(lv)])])
rays = unit(rng.normal(size=(12, 3))*(1, 1, .6)+(0, 0, .75))
used = np.unique(lf)
for j in used:
    if lv[j, 1] > 180: continue
    o = Vector(lv[j])+Vector((0, 0, .12))
    lc[j] = lc[j]*(1-.62*sum(bvh.ray_cast(o, Vector(r), 7)[0] is not None for r in rays)/12)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
sc = bpy.context.scene; sc.name = 'Night river'


def material(name, rough=.92, glow=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'
    nt.links.new(c.outputs[0], b.inputs['Base Color'])
    if glow: nt.links.new(c.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = glow
    return m


def build(name, data, mat, flat=False):
    v, f, c = data; keep = np.unique(f); index = np.zeros(len(v), int); index[keep] = np.arange(len(keep))
    me = bpy.data.meshes.new(name); me.from_pydata(v[keep].tolist(), [], index[f].tolist())
    a = me.color_attributes.new(name='Color', type='BYTE_COLOR', domain='POINT')
    a.data.foreach_set('color', np.append(np.clip(c[keep], 0, 1), np.ones((len(keep), 1)), 1).ravel())
    me.polygons.foreach_set('use_smooth', [not flat]*len(me.polygons)); me.materials.append(mat); me.update()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o


soft = material('Pigments')
objs = [build('Banks', (lv, lf, lc), soft), build('Forest', (tv, tf, tc), soft), build('Posts', posts.done(), soft),
        build('Windows', glass.done(), material('Window light', glow=1.2)), build('Boat', boat.done(), soft), build('Flame', flame.done(), material('Flame', glow=5))]
for o in objs: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'River.glb'), export_format='GLB', use_selection=True, export_animations=False, export_yup=True,
                          export_cameras=False, export_lights=False, export_texcoords=False, export_tangents=False, export_vertex_color='MATERIAL')
steps = np.arange(-6, 146, 2.)
json.dump({'start': START, 'end': END, 'behind': BEHIND, 'from': -6, 'step': 2,
           'x': [round(float(a), 3) for a in river(steps)],
           'lanterns': [[a, c, -b] for a, b, c in spots]}, open(out/'River.json', 'w'))
print('Night river:', sum(len(o.data.vertices) for o in objs), 'points', sum(len(o.data.polygons) for o in objs), 'triangles', (out/'River.glb').stat().st_size//1024, 'KB')

# ------------------------------------------------------------ an animated night for the .blend
rx = lambda y: float(river(np.array([float(y)]))[0])
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 90, 0)); water = bpy.context.object; water.name = 'Water (Blender only)'; water.scale = (420, 340, 1)
wm = bpy.data.materials.new('Still water'); wm.use_nodes = True; b = wm.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (*rgb('1c2350'), 1); b.inputs['Roughness'].default_value = .06
nz, bp = wm.node_tree.nodes.new('ShaderNodeTexNoise'), wm.node_tree.nodes.new('ShaderNodeBump')
nz.inputs['Scale'].default_value = 260; bp.inputs['Strength'].default_value = .035
wm.node_tree.links.new(nz.outputs[0], bp.inputs['Height']); wm.node_tree.links.new(bp.outputs[0], b.inputs['Normal']); water.data.materials.append(wm)
cam = bpy.data.cameras.new('Drift'); co = bpy.data.objects.new('Drift', cam); sc.collection.objects.link(co); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(44); cam.clip_end = 900; sc.camera = co
lamp = bpy.data.objects.new('Lantern', bpy.data.lights.new('Lantern', 'POINT')); lamp.data.energy = 26; lamp.data.color = rgb('ffb060'); lamp.data.shadow_soft_size = .1; sc.collection.objects.link(lamp)
key = bpy.data.objects.new('Sky light', bpy.data.lights.new('Sky light', 'SUN')); sc.collection.objects.link(key); key.data.angle = .06
sc.world = bpy.data.worlds.new('Night'); sc.world.use_nodes = True; nt = sc.world.node_tree; bg = nt.nodes['Background']
tc_, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc_.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
ramp.color_ramp.elements.new(.22); ramp.color_ramp.elements[2].position = .6
SKYS = [(0, 'f0987f', '7a4f94', '241e55', '9a86d6', 1.5, (.9, .1, .5)), (.22, '4a4a90', '262c68', '10143a', '93a5ff', 1.0, (.5, .2, .9)),
        (.72, '40508f', '1f2a63', '0e1236', '93a5ff', 1.0, (-.5, .2, .9)), (.88, 'e3a0a4', '6a6aae', '2b3a78', 'd6a6c8', 1.4, (-.2, .9, .35)), (1, 'ffd59a', 'f0a59a', '5f86c2', 'ffc78e', 3.2, (.05, 1, .25))]
sc.frame_start, sc.frame_end = 1, 301
for t, lo, mid, hi, sun, power, d in SKYS:
    fr = 1+round(300*t)
    for e, c in zip(ramp.color_ramp.elements, (lo, mid, hi)): e.color = (*rgb(c), 1); e.keyframe_insert('color', frame=fr)
    key.data.color = rgb(sun); key.data.energy = power; key.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    key.data.keyframe_insert('color', frame=fr); key.data.keyframe_insert('energy', frame=fr); key.keyframe_insert('rotation_euler', frame=fr)
boat_o, flame_o = objs[4], objs[5]
for fr in range(1, 302, 5):
    y = START+(END-START)*(fr-1)/300
    a = -math.atan2(rx(y+.8)-rx(y-.8), 1.6)
    for o in (boat_o, flame_o): o.location = (rx(y), y, 0); o.rotation_euler = (0, 0, a); o.keyframe_insert('location', frame=fr); o.keyframe_insert('rotation_euler', frame=fr)
    lamp.location = Vector((rx(y), y, 0))+Vector((-math.sin(a)*1.22, math.cos(a)*1.22, .8)); lamp.keyframe_insert('location', frame=fr)
    co.location = (rx(y-BEHIND)*.6+rx(y)*.4, y-BEHIND, 2.5); aim = Vector((rx(y+5), y+5, .75)); co.rotation_euler = (aim-co.location).to_track_quat('-Z', 'Y').to_euler()
    co.keyframe_insert('location', frame=fr); co.keyframe_insert('rotation_euler', frame=fr)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x, sc.render.resolution_y = 1180, 767
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Night River.blend'), compress=True)
for name, t in [('Dusk', .03), ('Forest', .3), ('River', .56), ('Dawn', .9), ('Sunrise', 1)]:
    sc.frame_set(1+round(300*t)); sc.render.filepath = str(out/(name+'.png')); bpy.ops.render.render(write_still=True)
