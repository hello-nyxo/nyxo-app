"""Build the airliner and the cue tokens. Blender --python plane.py -- OUTPUT_DIR
The plane flies towards -Y with +Z up in Blender, which is +Z forward and +Y up in glTF."""
from math import cos, sin, pi, radians
from pathlib import Path
from mathutils import Vector, Matrix
import bpy, bmesh, sys
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'Plane and cues'

mats = {}
def material(name, color, rough=.5, glow=0):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = (*color, 1)
    s = m.node_tree.nodes['Principled BSDF']
    s.inputs['Base Color'].default_value = (*color, 1)
    s.inputs['Roughness'].default_value = rough
    if glow:
        s.inputs['Emission Color'].default_value = (*color, 1)
        s.inputs['Emission Strength'].default_value = glow
    mats[name] = m
    return m
BODY = material('Body', (.82, .79, .95), .35)
WING = material('Wing', (.56, .50, .80), .45)
ACCENT = material('Accent', (.95, .33, .16), .45)
DARK = material('Dark', (.05, .035, .13), .3)
WINDOW = material('Window', (1, .66, .28), .4, 1)

def mesh(name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    return ob

def loft(name, rings, mat, closed=True):
    n = len(rings[0]); verts = [v for r in rings for v in r]; faces = []
    for i in range(len(rings)-1):
        for j in range(n):
            k = (j+1) % n
            faces.append((i*n+j, i*n+k, (i+1)*n+k, (i+1)*n+j))
    if closed:
        faces += [tuple(range(n)), tuple(range((len(rings)-1)*n, len(rings)*n))]
    return mesh(name, verts, faces, mat)

def join(name, parts, sharp=40):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = ob.data.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_smooth_by_angle(angle=radians(sharp))
    bpy.ops.object.convert(target='MESH')
    return ob

# Fuselage: chubby toy proportions so that it still reads at 60 points wide.
def section(y, r, z=0, flat=1, n=24):
    return [(r*cos(2*pi*i/n), y, z+r*flat*sin(2*pi*i/n)) for i in range(n)]
profile = [(-1.02,.012,-.035),(-1.0,.045,-.032),(-.95,.085,-.022),(-.87,.122,-.01),(-.75,.148,0),(-.6,.157,0),
           (.3,.157,0),(.5,.146,.008),(.68,.118,.028),(.84,.078,.052),(.96,.04,.07),(1.0,.012,.075)]
parts = [loft('fuselage', [section(*p) for p in profile], BODY)]

def wing(root, tip, thick, mat, name, bend=0):
    """root and tip are (x, front y, back y, z). Lens section, five spans."""
    rings = []
    for s in range(7):
        t = s/6
        x, f, b, z = [a+(c-a)*t for a, c in zip(root, tip)]
        z += bend*t*t
        th = thick*(1-.62*t)
        if s == 6: f, b, th = f+(b-f)*.22, b-(b-f)*.06, th*.5
        row = []
        for u, h in [(0,0),(.12,.62),(.35,1),(.7,.6),(1,0),(.7,-.28),(.35,-.4),(.12,-.32)]:
            row.append((x, f+(b-f)*u, z+th*h))
        rings.append(row)
    return loft(name, rings, mat)
for side in (1, -1):
    parts.append(wing((side*.08,-.30,.17,-.05),(side*.98,.26,.42,.03),.042,WING,'wing',.05))
    parts.append(wing((side*.03,.68,.90,.06),(side*.38,.90,1.03,.09),.024,WING,'tailplane'))
    # Winglet
    parts.append(loft('winglet', [[(side*(.965+.05*t), .30+.08*t+c*(.115-.05*t), .075+.13*t) for c in (0,1)] +
                                  [(side*(.978+.05*t), .30+.08*t+c*(.115-.05*t), .075+.13*t) for c in (1,0)] for t in (0,.5,1)], ACCENT))
    # Engine: nacelle, dark intake, pylon
    ex, ey, ez = side*.38, -.13, -.115
    ring = lambda y, r: [(ex+r*cos(a*pi/10), ey+y, ez+r*sin(a*pi/10)) for a in range(20)]
    parts.append(loft('nacelle', [ring(-.13,.058),ring(-.145,.068),ring(-.12,.078),ring(.0,.078),ring(.1,.06),ring(.15,.042)], BODY, False))
    parts.append(loft('intake', [ring(-.11,.057),ring(-.105,.01)], DARK))
    parts.append(loft('exhaust', [ring(.145,.042),ring(.18,.012)], DARK))
    parts.append(loft('pylon', [[(ex-.012,ey-.06,z),(ex+.012,ey-.06,z),(ex+.012,ey+.16,z),(ex-.012,ey+.16,z)] for z in (ez+.05,ez+.13)], WING))
# Fin
fin = []
for t in (0,.25,.5,.75,1):
    f, b, z = .60+.30*t, .93+.12*t, .08+.36*t
    w = .02*(1-.5*t)
    fin.append([(0,f,z),(w,f+(b-f)*.35,z),(0,b,z),(-w,f+(b-f)*.35,z)])
parts.append(loft('fin', fin, ACCENT))
# Cockpit glass, a curved band standing just proud of the nose
glass = []
for y, r, z in [(-.935,.0965,-.018),(-.90,.114,-.012),(-.865,.127,-.008)]:
    glass.append([((r+.002)*cos(a), y, z+(r+.002)*sin(a)) for a in [radians(38+104*i/12) for i in range(13)]])
n = 13
parts.append(mesh('glass', [v for r in glass for v in r],
                  [(i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j) for i in range(2) for j in range(n-1)], DARK))
plane = join('Plane', parts)

# Cabin windows are their own object: the app dims them for sleep.
win = []
for side in (1,-1):
    for i in range(13):
        y = -.68+i*.088
        a0, a1, r = radians(13), radians(31), .1595
        quad = [(side*r*cos(a), y+d, r*sin(a)) for a, d in ((a0,-.021),(a1,-.021),(a1,.021),(a0,.021))]
        win.append(mesh('w', quad, [(0,1,2,3)], WINDOW))
join('Windows', win)

# Cue tokens, about one unit across, facing -Y (towards the viewer in glTF +Z).
def place(ob, loc=(0,0,0), rot=(0,0,0), scale=(1,1,1)):
    ob.location, ob.rotation_euler, ob.scale = loc, rot, scale
    return ob
def prim(kind, mat, loc=(0,0,0), rot=(0,0,0), scale=(1,1,1), **kw):
    getattr(bpy.ops.mesh, 'primitive_'+kind+'_add')(**kw)
    ob = bpy.context.object
    ob.data.materials.append(mat)
    return place(ob, loc, rot, scale)
def bevel(ob, width, segments=3):
    m = ob.modifiers.new('b','BEVEL'); m.width = width; m.segments = segments; m.limit_method='ANGLE'
    return ob
def slab(name, outline, depth, mat, width=.05):
    n = len(outline)
    ob = mesh(name, [(x,-depth/2,z) for x,z in outline]+[(x,depth/2,z) for x,z in outline],
              [tuple(range(n)), tuple(range(2*n-1,n-1,-1))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)], mat, False)
    return bevel(ob, width)
FACE = (pi/2,0,0)

# Moon: crescent plus two stars
violet = material('Moon', (.42,.32,.98), .4, .25)
pale = material('Star', (.93,.88,1), .4, .6)
a = [radians(d) for d in range(52,309,8)]
cres = [(.46*cos(t), .46*sin(t)) for t in a]
end, start = cres[-1], cres[0]
cx, r2 = .235, None
r2 = (Vector((start[0]-cx,start[1]))).length
b0 = Vector((end[0]-cx,end[1])); import math
t0 = math.atan2(end[1],end[0]-cx) % (2*pi); t1 = math.atan2(start[1],start[0]-cx) % (2*pi)
cres += [(cx+r2*cos(t0+(t1-t0)*i/26), r2*sin(t0+(t1-t0)*i/26)) for i in range(1,26)]
def star(x,z,r):
    return slab('star', [(x+(r if i%2==0 else r*.42)*cos(pi/2+i*pi/5), z+(r if i%2==0 else r*.42)*sin(pi/2+i*pi/5)) for i in range(10)], .07, pale, .012)
join('Sleep', [slab('crescent', cres, .17, violet, .045), star(.26,.16,.15), star(.42,-.16,.09)])

# Meal: plate with a fork and a knife
china = material('China', (.95,.90,.84), .35, .12)
amber = material('Food', (1,.42,.07), .5, .3)
steel = material('Steel', (.74,.72,.86), .3, .12)
green = material('Leaf', (.20,.62,.30), .6, .15)
meal = [prim('cylinder', china, (0,0,0), FACE, radius=.31, depth=.05, vertices=48),
        prim('torus', china, (0,-.025,0), FACE, major_radius=.275, minor_radius=.034, major_segments=48, minor_segments=8),
        prim('uv_sphere', amber, (-.05,-.05,.03), (0,0,0), (.13,.07,.11), segments=20, ring_count=12),
        prim('uv_sphere', green, (.10,-.05,-.05), (0,0,0), (.085,.06,.075), segments=16, ring_count=10)]
fork = [(-.025,-.42),(.025,-.42),(.03,.08),(.085,.17),(.085,.4),(.05,.4),(.05,.21),(.018,.21),(.018,.4),(-.018,.4),(-.018,.21),(-.05,.21),(-.05,.4),(-.085,.4),(-.085,.17),(-.03,.08)]
knife = [(-.03,-.42),(.03,-.42),(.03,.02),(.075,.04),(.075,.25),(.04,.37),(-.03,.42)]
meal += [slab('fork', [(x-.43,z) for x,z in fork], .035, steel, .008), slab('knife', [(x+.42,z) for x,z in knife], .035, steel, .008)]
join('Meal', meal)

# Light: sun with rounded rays
gold = material('Sun', (1,.62,.10), .45, .7)
rays = [prim('uv_sphere', gold, (0,0,0), (0,0,0), (.235,.16,.235), segments=32, ring_count=18)]
for i in range(8):
    t = i*pi/4
    rays.append(bevel(prim('cube', gold, (.385*cos(t),0,.385*sin(t)), (0,-t,0), (.16,.075,.07), size=1), .03))
join('Light', rays)

# Dim: sunglasses
frame = material('Frame', (.95,.52,.72), .35, .2)
lens = material('Lens', (.10,.06,.26), .15)
dim = []
for s in (1,-1):
    shape = [(s*.055,.13),(s*.42,.15),(s*.44,.02),(s*.37,-.13),(s*.24,-.18),(s*.12,-.13),(s*.06,.0)]
    if s < 0: shape.reverse()
    dim.append(slab('rim', shape, .07, frame, .025))
    c = (sum(p[0] for p in shape)/7, sum(p[1] for p in shape)/7)
    dim.append(place(slab('lens', [(c[0]+(x-c[0])*.78, c[1]+(z-c[1])*.76) for x,z in shape], .03, lens, .01), (0,-.04,0)))
dim.append(bevel(prim('cube', frame, (0,0,.095), scale=(.16,.06,.045), size=1), .015))
join('Dim', dim)

# Caffeine: mug with steam
mug = material('Mug', (.20,.62,.66), .4, .15)
coffee = material('Coffee', (.16,.065,.03), .4)
steam = material('Steam', (.90,.87,1), .6, .4)
TILT = radians(16)
cup = [bevel(prim('cylinder', mug, (-.05,0,-.14), radius=.25, depth=.42, vertices=40), .03),
       prim('cylinder', coffee, (-.05,0,.072), radius=.215, depth=.01, vertices=40),
       prim('torus', mug, (.22,0,-.13), FACE, major_radius=.12, minor_radius=.034, major_segments=28, minor_segments=8)]
for x in (-.13,.03):
    cu = bpy.data.curves.new('steam','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.024; cu.bevel_resolution=2; cu.use_fill_caps=True
    sp = cu.splines.new('NURBS'); pts=[(x,0,.16),(x+.05,0,.22),(x-.05,0,.31),(x+.05,0,.4),(x,0,.46)]
    sp.points.add(4)
    for p,c in zip(sp.points,pts): p.co=(*c,1)
    sp.use_endpoint_u=True
    ob = bpy.data.objects.new('steam',cu); sc.collection.objects.link(ob); cu.materials.append(steam)
    bpy.context.view_layer.update(); ob.select_set(True); bpy.context.view_layer.objects.active=ob
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.ops.object.convert(target='MESH')
    cup.append(bpy.context.object)
o = join('Caffeine', cup)
o.rotation_euler.x = TILT
bpy.ops.object.transform_apply(rotation=True)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'Plane.glb'), export_format='GLB', export_yup=True, export_animations=False, export_texcoords=False)

# Contact sheet for review
for i, name in enumerate(['Sleep','Meal','Light','Dim','Caffeine']):
    bpy.data.objects[name].location = (-2.2+i*1.1, 0, -1.25)
for name in ('Plane','Windows'):
    bpy.data.objects[name].matrix_world = Matrix.Translation((0,0,.35)) @ Matrix.Rotation(radians(35),4,'X') @ Matrix.Rotation(radians(40),4,'Z')
def aim(o, at=(0,0,-.1)): o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-9,0)); sc.camera=bpy.context.object; aim(sc.camera)
sc.camera.data.type='ORTHO'; sc.camera.data.ortho_scale=6
for pos,color,power in [((-3,-5,4),(1,.92,.86),500),((4,-1,2),(.55,.5,1),400)]:
    bpy.ops.object.light_add(type='AREA',location=pos); l=bpy.context.object; l.data.color=color; l.data.energy=power; l.data.size=3; aim(l)
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.013,.06,1)
sc.render.engine='CYCLES'; sc.cycles.samples=24
sc.render.resolution_x, sc.render.resolution_y = 1200, 800
sc.render.filepath=str(out/'Plane-sheet.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Plane.blend'),compress=True)
bpy.ops.render.render(write_still=True)
