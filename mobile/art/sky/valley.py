"""Nyxo's lake valley, lit for six moments of the day.

Run in Blender 5.3:  Blender -b --factory-startup --python art/sky/valley.py -- OUT [--ship]
Terrain, forest, reflections and shadows are computed here and stored as six
point-colour layers. The app blends those layers from the sun's real height.
"""
import bpy, sys, struct, math
from pathlib import Path
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index('--')+1:]
out = Path(args[0]).resolve(); out.mkdir(parents=True, exist_ok=True)
root = Path(__file__).resolve().parents[2]
rng = np.random.default_rng(61)

# The card is 360 x 204 points. F is the focal length in the same unit.
F, HORIZON, EYE = 404., 147., 14.
KEYS = ['Night', 'Dawn', 'Sunrise', 'Day', 'Sunset', 'Dusk']
LAND, SKY, STAR, WATER, GLOW = 0, 1, 2, 5, 7


def rgb(code):
    c = np.array([int(code[i:i+2], 16)/255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c*12.92, 1.055*c**(1/2.4)-.055)


def unit(v):
    v = np.asarray(v, float)
    return v/np.linalg.norm(v, axis=-1, keepdims=True)


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def mix(a, b, t):
    return a+(b-a)*t


# light direction, light colour, strength, ambient from above, ambient from
# the horizon, haze colour, haze amount, low mist, lit windows
LIGHT = [
    dict(sun=(.55, -.35, .75), col='a9b9ff', k=.36, up='39427f', side='2a2a5c', haze='34386e', amount=.62, mist=.12, lamp=1.),
    dict(sun=(-.8, .3, .32), col='ffb4b8', k=.42, up='6f7ab8', side='a184b0', haze='b795bd', amount=.80, mist=.62, lamp=.8),
    dict(sun=(-.86, -.1, .36), col='ffc58e', k=2.0, up='7f8fc4', side='d1a2a0', haze='efb8a0', amount=.72, mist=.55, lamp=.2),
    dict(sun=(-.42, -.55, .78), col='fff0d2', k=2.5, up='7fabdf', side='a9c3dc', haze='a5c8e6', amount=.62, mist=.05, lamp=0.),
    dict(sun=(.86, -.18, .30), col='ff9d5c', k=2.2, up='7d78b8', side='cf8c8e', haze='f0a183', amount=.70, mist=.12, lamp=.6),
    dict(sun=(.75, .3, .34), col='e48fae', k=.46, up='544f97', side='76568f', haze='99679f', amount=.74, mist=.22, lamp=1.),
]
# Height above the horizon in points, from the top of the card down.
SKIES = [
    [(-150, '0d1030'), (-95, '171c4a'), (-45, '2b3270'), (0, '4b4c8c')],
    [(-150, '27305f'), (-95, '4c5491'), (-52, '9a7fb0'), (-20, 'eba6a5'), (0, 'ffd0a6')],
    [(-150, '35568f'), (-95, '6d8abb'), (-52, 'c9adb8'), (-20, 'ffc697'), (0, 'ffe2b0')],
    [(-150, '2b69ae'), (-95, '4c8fcd'), (-45, '8bbfe4'), (0, 'd2e8f2')],
    [(-150, '34396f'), (-95, '725a97'), (-52, 'd9788a'), (-20, 'ff9d68'), (0, 'ffcb84')],
    [(-150, '191a42'), (-95, '3a2f6b'), (-52, '7a4f8d'), (-20, 'cf7690'), (0, 'f7a487')],
]
SHADE = ['12143a', '2b2f60', '2f4a7d', '245b99', '353468', '1e1a45']


def sky(k, x, y):
    """Linear colour at a card position, kept dark behind the schedule text."""
    h = np.asarray(y, float)-HORIZON
    stops = SKIES[k]
    pos = [s[0] for s in stops]
    cols = np.array([rgb(s[1]) for s in stops])
    c = np.stack([np.interp(h, pos, cols[:, i]) for i in range(3)], -1)
    veil = 1-smooth(120, 285, np.asarray(x, float))
    veil = veil*(1-.55*smooth(-42, -8, h))
    return mix(c, rgb(SHADE[k]), (.86*veil)[..., None])


# ---------------------------------------------------------------- terrain
_perm = rng.permutation(4096)
_grad = rng.uniform(0, 2*np.pi, 4096)


def noise(x, y):
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    xf, yf = x-xi, y-yi
    def corner(i, j):
        a = _grad[_perm[(_perm[(xi+i) & 4095]+yi+j) & 4095]]
        return np.cos(a)*(xf-i)+np.sin(a)*(yf-j)
    u, v = [t*t*t*(t*(t*6-15)+10) for t in (xf, yf)]
    return 1.5*mix(mix(corner(0, 0), corner(1, 0), u), mix(corner(0, 1), corner(1, 1), u), v)


def fbm(x, y, octaves=5, gain=.5):
    s = 0; a = 1
    for i in range(octaves):
        s = s+a*noise(x*2**i+17*i, y*2**i-31*i); a *= gain
    return s


def ridged(x, y, octaves=6):
    s = 0; a = .5; w = 1
    for i in range(octaves):
        n = (1-np.abs(noise(x*2**i+7*i, y*2**i+13*i)))**2
        s = s+a*n*w; w = np.clip(n*1.6, 0, 1); a *= .5
    return s


def height(X, Y):
    ang = X/Y*F+180                                     # card x of a column
    wob = fbm(X/420+3, Y/420, 4)
    # Near bank, higher at the left and curling round the right-hand corner.
    edge = mix(172, 108, smooth(60, 262, ang))+74*smooth(300, 352, ang)+13*fbm(X/26, Y/26, 3)
    rise = mix(9.6, 4.4, smooth(20, 230, ang))+3.2*smooth(290, 350, ang)
    near = rise*(1-smooth(edge*.55, edge, Y))-2.2*smooth(edge*.9, edge*1.06, Y)+.55*fbm(X/9, Y/9, 4)*(Y < edge*1.02)
    # Headlands that come into the lake from either side.
    west = 26*np.exp(-((Y-560)/150)**2)*(1-smooth(70, 176, ang+16*wob))
    east = 30*np.exp(-((Y-760)/190)**2)*smooth(262, 330, ang+14*wob)
    shore = 1500+260*wob
    hills = smooth(shore, shore+900, Y)*(46+95*np.clip(fbm(X/900, Y/900+5, 5)+.36, 0, 2))
    # Three big fells. The left stays low so the text sits on open sky.
    fell = 0
    for cx, cy, wx, wy, h in [(96, 5200, 82, 1300, 390), (226, 6900, 62, 1700, 830), (322, 5300, 54, 1500, 900),
                              (176, 8300, 66, 1200, 700), (404, 4700, 70, 1500, 900), (-20, 5600, 80, 1500, 560), (278, 8600, 60, 1200, 900)]:
        fell = np.maximum(fell, h*np.exp(-((ang-cx)/wx)**2-((Y-cy)/wy)**2))
    rough = ridged(X/2100+9, Y/2100+2)
    fell = fell*(.42+.86*rough)+60*fbm(X/260, Y/260, 4)*smooth(120, 420, fell)
    far = np.maximum(hills, fell*smooth(1900, 3400, Y))
    lake = -4+0*X
    h = np.where(Y < 330, near, lake)
    h = np.maximum(h, np.where(Y > 330, np.maximum(west, east)-6+4*fbm(X/60, Y/60, 4), -9))
    return np.maximum(h, np.where(Y > 1100, far-3, -9))


cols = np.linspace(-34, 394, 330)
rows = np.concatenate([np.geomspace(58, 330, 62), np.geomspace(340, 1500, 44), np.geomspace(1530, 9800, 104)])
A, Yg = np.meshgrid(cols, rows)
Xg = (A-180)/F*Yg
Zg = height(Xg, Yg)
nr, nc = Zg.shape
verts = np.stack([Xg, Yg, Zg], -1).reshape(-1, 3)
i = np.arange((nr-1)*nc).reshape(nr-1, nc)[:, :-1].ravel()
quads = np.stack([i, i+1, i+nc+1, i+nc], -1)
quads = quads[(verts[quads][:, :, 2] > -1.).any(1)]
tri = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])


def normals(v, t):
    n = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]])
    s = np.zeros_like(v)
    for k in range(3):
        np.add.at(s, t[:, k], n)
    s[np.linalg.norm(s, axis=1) == 0] = (0, 0, 1)
    return unit(s)


N = normals(verts, tri)
dist = verts[:, 1]
snow = smooth(330, 520, verts[:, 2]+150*fbm(verts[:, 0]/330, dist/330, 4))*smooth(.50, .80, N[:, 2]+.12)
rock = smooth(.86, .62, N[:, 2])*smooth(120, 330, verts[:, 2])
patch = np.clip(.5+.7*fbm(verts[:, 0]/90+4, dist/90, 4), 0, 1)[:, None]
alb = mix(rgb('43583f'), rgb('71804c'), patch)
alb = np.where((dist < 330)[:, None], mix(rgb('3c5236'), rgb('66703f'), patch), alb)
alb = mix(alb, rgb('6d6f80'), (rock*.9)[:, None])
alb = mix(alb, rgb('eef2fb'), snow[:, None])
sand = smooth(1.3, .1, verts[:, 2])*(dist < 1400)
alb = mix(alb, rgb('9c8c74'), (.7*sand)[:, None])

# ---------------------------------------------------------------- forest
tv, tf, tn, ta, tao = [], [], [], [], []
count = 0


def spruce(x, y, z, h, tiers, sides, tone):
    global count
    spin = rng.uniform(0, 6.28)
    for k in range(tiers):
        f = k/tiers
        base = z+h*(.10+.84*f)
        top = z+h*min(1, .10+.84*f+(1.55/tiers+.05))
        r = h*.185*(1-f)**.85+h*.018
        a = spin+k*.7+np.arange(sides)*2*np.pi/sides
        jag = r*(1+rng.uniform(-.2, .16, sides))
        ring = np.stack([x+np.cos(a)*jag, y+np.sin(a)*jag, base-h*.02*rng.uniform(0, 1.6, sides)], -1)
        tv.append(np.vstack([ring, [[x, y, top]]]))
        tn.append(np.vstack([np.stack([np.cos(a), np.sin(a), np.full(sides, .55)], -1), [[0, -.3, 1]]]))
        ta.append(np.vstack([np.tile(tone*.74, (sides, 1)), [tone*1.35]]))
        tao.append(np.append(np.full(sides, .55+.45*f), .75+.25*f))
        s = np.arange(sides)
        tf.append(np.stack([count+s, count+(s+1) % sides, np.full(sides, count+sides)], -1))
        count += sides+1


def ground(x, y):
    return float(height(np.array([x]), np.array([y]))[0])


for a, y, h in [(2, 93, 19), (11, 99, 23), (25, 106, 15), (40, 118, 13), (-12, 90, 25), (54, 128, 9.5), (71, 124, 7),
                (356, 112, 23), (344, 121, 16), (366, 105, 28), (333, 130, 10.5), (378, 101, 22), (24, 96, 9), (350, 104, 9)]:
    x = (a-180)/F*y
    spruce(x, y, ground(x, y)-.4, h, 9, 11, rgb('2f4b3c')*rng.uniform(.9, 1.15))
made = 0
HOUSE = (300, 640.)
while made < 2300:
    y = math.exp(rng.uniform(math.log(430), math.log(3300)))
    a = rng.uniform(-34, 394)
    x = (a-180)/F*y
    z = ground(x, y)
    if z < 1.2 or z > 210 or noise(np.array([x/150]), np.array([y/150]))[0] < rng.uniform(-.55, .22):
        continue
    if abs(a-HOUSE[0]) < 15 and y < HOUSE[1]+25: continue   # an open view of the house
    spruce(x, y, z-1, rng.uniform(11, 21)*(1.0+.32*(y > 1300)), 2, 5, rgb('33513f')*rng.uniform(.75, 1.25))
    made += 1
tv, tf, tn, ta, tao = map(np.concatenate, (tv, tf, tn, ta, tao))

# ---------------------------------------------------------------- a small house on the east headland
hv, hf, ha, hg = [], [], [], []


def facet(points, tone, glow=False):
    k = len(hv)
    hv.extend(points); hf.append((k, k+1, k+2))
    if len(points) == 4: hf.append((k, k+2, k+3))
    ha.extend([tone]*len(points)); hg.extend([glow]*len(points))


hx, hy = (HOUSE[0]-180)/F*HOUSE[1], HOUSE[1]
hz = max(ground(hx, hy), 1.5)-.5
W, D, H, R = 9.5, 6., 6.2, 5.
c = lambda x, y, z: (hx+x, hy+y, hz+z)
red, roof = rgb('8c3f38'), rgb('3c3a48')
facet([c(-W, -D, 0), c(W, -D, 0), c(W, -D, H), c(-W, -D, H)], red)
facet([c(-W, D, 0), c(-W, -D, 0), c(-W, -D, H), c(-W, D, H)], red*.8)
facet([c(-W, -D, H), c(-W, 0, H+R), c(-W, D, H)], red*.8)
facet([c(-W-1, -D-1, H-.7), c(W+1, -D-1, H-.7), c(W+1, 0, H+R), c(-W-1, 0, H+R)], roof)
facet([c(4, -1.5, H+1), c(6.4, -1.5, H+1), c(6.4, -1.5, H+R+3), c(4, -1.5, H+R+3)], roof)
for x in (-5.4, -.8, 4):
    facet([c(x-1.25, -D-.1, 1.7), c(x+1.25, -D-.1, 1.7), c(x+1.25, -D-.1, 4.3), c(x-1.25, -D-.1, 4.3)], rgb('46566f'), True)
hv, hf, ha, hg = np.array(hv, float), np.array(hf), np.array(ha), np.array(hg)
hn = normals(hv, hf); hn[hn[:, 1] > 0] *= -1

# ---------------------------------------------------------------- light
land_v = np.concatenate([verts, tv, hv])
land_t = np.concatenate([tri, tf+len(verts), hf+len(verts)+len(tv)])
land_n = unit(np.concatenate([N, tn, hn]))
land_a = np.concatenate([alb, ta, ha])
glow = np.concatenate([np.zeros(len(verts)+len(tv), bool), hg])
used = np.zeros(len(land_v), bool); used[land_t.ravel()] = True
print('land', used.sum(), 'points', len(land_t), 'triangles')
tree = BVHTree.FromPolygons([Vector(v) for v in land_v], [tuple(map(int, t)) for t in land_t])


def blocked(p, n, d, reach):
    o = Vector(p)+Vector(n)*max(.12, p[1]*.0012)+Vector(d)*max(.1, p[1]*.001)
    return tree.ray_cast(o, Vector(d), reach)[0] is not None


fan = unit(rng.normal(size=(14, 3)))
ao = np.ones(len(land_v))
for j in np.flatnonzero(used):
    if len(verts) <= j < len(verts)+len(tv):
        ao[j] = tao[j-len(verts)]; continue
    n = land_n[j]
    p = land_v[j]
    ao[j] = 1-sum(blocked(p, n, unit(d+n*1.05), 14+p[1]*.16) for d in fan)/len(fan)*.88
shadow = np.ones((6, len(land_v)))
for k, L in enumerate(LIGHT):
    d = unit(L['sun'])
    side = unit(np.cross(d, (0, 0, 1)))
    rays = [unit(d+side*s*.05) for s in (-1, 0, 1)]
    for j in np.flatnonzero(used):
        if land_n[j]@d > -.1:
            shadow[k, j] = 1-sum(blocked(land_v[j], land_n[j], r, 6000) for r in rays)/3
print('light traced')


def shade(k, p, n, a, occl, lit, lamp):
    L = LIGHT[k]
    d = unit(L['sun'])
    nl = np.clip((n@d+.12)/1.12, 0, 1)
    up = .5+.5*n[:, 2]
    amb = mix(rgb(L['side']), rgb(L['up']), up[:, None])*1.35
    c = a*(amb*occl[:, None]+rgb(L['col'])*(L['k']*nl*lit)[:, None])
    far = p[:, 1]
    x = p[:, 0]/far*F+180
    horizon = mix(sky(k, x, np.full(len(p), HORIZON-10)), rgb(L['haze']), .5)
    fog = 1-np.exp(-far*L['amount']/3600)
    low = L['mist']*np.exp(-np.clip(p[:, 2], 0, None)/34)*smooth(300, 1500, far)
    fog = np.clip(fog*(1-.36*smooth(150, 900, p[:, 2]))+low*(1-fog), 0, 1)
    c = mix(c, horizon, fog[:, None])
    return np.where(lamp[:, None], mix(c, rgb('ffc873')*1.1, L['lamp']), c)


land_c = np.stack([shade(k, land_v, land_n, land_a, ao, shadow[k], glow) for k in range(6)])

# ---------------------------------------------------------------- water with traced reflections
wy = np.concatenate([np.linspace(148.6, 158, 26), np.linspace(158.7, 206, 62)])
wa = np.linspace(-34, 394, 215)
WA, WYc = np.meshgrid(wa, wy)
WY = F*EYE/(WYc-HORIZON)
WX = (WA-180)/F*WY
wv = np.stack([WX, WY, 0*WX], -1).reshape(-1, 3)
i = np.arange((len(wy)-1)*len(wa)).reshape(len(wy)-1, -1)[:, :-1].ravel()
m = len(wa)
wt = np.concatenate([np.stack([i, i+m, i+m+1], -1), np.stack([i, i+m+1, i+1], -1)])
wc = np.zeros((6, len(wv), 3))
eye = np.array([0, 0, EYE])
view = unit(wv-eye)
tilt = .020*fbm(wv[:, 0]/14, wv[:, 1]/50, 3)*smooth(2600, 150, wv[:, 1])
refl = unit(np.stack([view[:, 0]+tilt, view[:, 1], np.abs(view[:, 2])+np.abs(tilt)*.6], -1))
hit_i = np.full(len(wv), -1)
for j in range(len(wv)):
    loc, _, face, _ = tree.ray_cast(Vector(wv[j]+(0, 0, .05)), Vector(refl[j]), 20000)
    if face is not None:
        hit_i[j] = face
for k in range(6):
    rx = 180+F*refl[:, 0]/refl[:, 1]
    ry = HORIZON-F*refl[:, 2]/refl[:, 1]
    c = sky(k, rx, ry)
    seen = hit_i >= 0
    c[seen] = land_c[k][land_t[hit_i[seen]]].mean(1)*.86
    fres = mix(.93, .60, smooth(151, 200, WYc.ravel()))
    deep = rgb(['0b0e2c', '27294f', '2b456b', '1d5a83', '312a56', '171538'][k])
    c = mix(deep, c, fres[:, None])
    mist = LIGHT[k]['mist']*smooth(500, 2600, wv[:, 1])*.7
    wc[k] = mix(c, rgb(LIGHT[k]['haze']), mist[:, None])
wc = wc.reshape(6, len(wy), m, 3)
wc[:, :, 1:-1] = (wc[:, :, :-2]+2*wc[:, :, 1:-1]+wc[:, :, 2:])/4      # calm, not noisy
wc = wc.reshape(6, -1, 3)

# ---------------------------------------------------------------- sky and stars (card coordinates)
sx, sy = np.linspace(-6, 366, 48), np.linspace(-4, 160, 66)
SX, SY = np.meshgrid(sx, sy)
sv = np.stack([SX, SY, np.full_like(SX, 20000)], -1).reshape(-1, 3)
i = np.arange((len(sy)-1)*len(sx)).reshape(len(sy)-1, -1)[:, :-1].ravel()
st = np.concatenate([np.stack([i, i+48, i+49], -1), np.stack([i, i+49, i+1], -1)])
sc_ = np.stack([sky(k, sv[:, 0], sv[:, 1]) for k in range(6)])
pv, pt, pc = [], [], [[] for _ in KEYS]
strength = [1, .16, 0, 0, .04, .55]
for j in range(230):
    x, y = rng.uniform(0, 360), 140*rng.uniform(0, 1)**1.25
    r = .28+.55*rng.uniform()**4+.22*rng.uniform()
    if x < 235 and 40 < y < 112: r *= .55              # quieter behind the numerals
    b = len(pv)
    pv.append((x, y, 19990)); pv.extend((x+r*math.cos(t), y+r*math.sin(t), 19990) for t in np.arange(6)*math.pi/3)
    pt.extend((b, b+1+q, b+1+(q+1) % 6) for q in range(6))
    tint = rgb(['fff4e2', 'dfe6ff', 'ffffff'][j % 3])
    for k in range(6):
        s = strength[k]*min(1, .35+r)*(1-.75*smooth(95, 140, y))
        pc[k].extend([mix(sky(k, np.array([x]), np.array([y]))[0], tint, s)]*7)
pv, pt, pc = np.array(pv), np.array(pt), np.array(pc)

parts = [('Sky', SKY, sv, st, sc_), ('Stars', STAR, pv, pt, pc)]
keep = np.cumsum(used)-1
n1, n2 = len(verts), len(verts)+len(tv)


def section(name, lo, hi):
    pick = used.copy(); pick[:lo] = False; pick[hi:] = False
    index = np.cumsum(pick)-1
    faces = land_t[(land_t[:, 0] >= lo) & (land_t[:, 0] < hi)]
    parts.append((name, LAND, land_v[pick], index[faces], land_c[:, pick]))


section('Fells and shore', 0, n1); section('Spruce forest', n1, n2); section('Lake house', n2, len(land_v))
parts.append(('Lake', WATER, wv, wt, wc))

# ---------------------------------------------------------------- ship the mesh
verts_b, tris_b, base = [], [], 0
for name, layer, v, t, c in parts:
    rec = np.zeros(len(v), dtype=[('p', '<f4', 3), ('c', 'u1', (6, 3)), ('layer', 'u1'), ('pad', 'u1')])
    rec['p'] = v
    rec['c'] = np.round(srgb(c)*255).transpose(1, 0, 2)
    rec['layer'] = layer
    if name == 'Lake house': rec['layer'] = np.where(hg, GLOW, LAND)
    verts_b.append(rec.tobytes()); tris_b.append((t+base).astype('<u4').tobytes()); base += len(v)
count_i = sum(len(b) for b in tris_b)//4
blob = struct.pack('<4sII', b'NYX2', base, count_i)+b''.join(verts_b)+b''.join(tris_b)
(out/'Valley.bin').write_bytes(blob)
if '--ship' in args: (root/'modules/nyxo-sky/ios/Valley.bin').write_bytes(blob)
print('Nyxo valley:', base, 'points,', count_i//3, 'triangles,', len(blob)//1024, 'KB')

# ---------------------------------------------------------------- the Blender file
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
sc = bpy.context.scene
sc.name = 'A day at the lake'
FR = 40
sc.frame_start, sc.frame_end = 1, FR*6
mat = bpy.data.materials.new('Six moments of light')
mat.use_nodes = True
nt = mat.node_tree; nt.nodes.clear()
total = None
for k, key in enumerate(KEYS):
    attr = nt.nodes.new('ShaderNodeVertexColor'); attr.layer_name = key; attr.location = (-700, -k*170)
    scale = nt.nodes.new('ShaderNodeVectorMath'); scale.operation = 'SCALE'; scale.location = (-460, -k*170); scale.label = key
    nt.links.new(attr.outputs[0], scale.inputs[0])
    for f in range(-1, 8):
        scale.inputs['Scale'].default_value = float(f % 6 == k)
        scale.inputs['Scale'].keyframe_insert('default_value', frame=1+f*FR)
    if total is None: total = scale
    else:
        add = nt.nodes.new('ShaderNodeVectorMath'); add.location = (-220, -k*170)
        nt.links.new(total.outputs[0], add.inputs[0]); nt.links.new(scale.outputs[0], add.inputs[1]); total = add
em = nt.nodes.new('ShaderNodeEmission'); em.location = (0, 0)
end = nt.nodes.new('ShaderNodeOutputMaterial'); end.location = (200, 0)
nt.links.new(total.outputs[0], em.inputs[0]); nt.links.new(em.outputs[0], end.inputs[0])


def world(v):
    return np.stack([(v[:, 0]-180)/F*v[:, 2], v[:, 2], EYE+(HORIZON-v[:, 1])/F*v[:, 2]], -1)


for name, layer, v, t, c in parts:
    me = bpy.data.meshes.new(name)
    me.from_pydata((world(v) if layer in (SKY, STAR) else v).tolist(), [], t.tolist())
    for k, key in enumerate(KEYS):
        layer_c = me.color_attributes.new(name=key, type='BYTE_COLOR', domain='POINT')
        layer_c.data.foreach_set('color_srgb', np.append(srgb(c[k]), np.ones((len(v), 1)), 1).ravel())
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    ob['sky_layer'] = layer
for f, key in enumerate(KEYS): sc.timeline_markers.new(key, frame=1+f*FR)


def disc(name, color, radius, path):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear()
    e = m.node_tree.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*rgb(color), 1)
    m.node_tree.links.new(e.outputs[0], m.node_tree.nodes.new('ShaderNodeOutputMaterial').inputs[0])
    bpy.ops.mesh.primitive_circle_add(vertices=96, fill_type='NGON', radius=radius/F*19000, rotation=(math.pi/2, 0, 0))
    o = bpy.context.object; o.name = name; o.data.materials.append(m)
    for f, x, y in path:
        o.location = world(np.array([[x, y, 19000.]]))[0]; o.keyframe_insert('location', frame=1+f*FR)


disc('Sun', 'fff0c4', 13, [(0, 236, 185), (1, 240, 158), (2, 252, 112), (3, 284, 38), (4, 322, 104), (5, 332, 158), (6, 336, 185)])
disc('Moon', 'f5efff', 13, [(-1, 252, 118), (0, 284, 46), (1, 330, 128), (2, 336, 175), (4, 236, 178), (5, 252, 118), (6, 284, 46)])
cam = bpy.data.cameras.new('Card'); co = bpy.data.objects.new('Card • 360 × 204', cam); sc.collection.objects.link(co)
co.location = (0, 0, EYE); co.rotation_euler = (math.pi/2, 0, 0)
cam.lens = 36*F/360; cam.shift_y = (HORIZON-102)/360; cam.clip_end = 60000
sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = False
sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x, sc.render.resolution_y = 1440, 816
sc.render.fps = 30
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_perspective = 'CAMERA'
            area.spaces.active.shading.type = 'MATERIAL'
            area.spaces.active.overlay.show_overlays = False
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Nyxo Valley.blend'), compress=True)
for k, key in enumerate(KEYS):
    sc.frame_set(1+k*FR)
    sc.render.filepath = str(out/(key+'.png'))
    bpy.ops.render.render(write_still=True)
