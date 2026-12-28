"""A small reusable lake scene. Run in Blender 5.3 with --python cabin.py."""
from pathlib import Path
from math import pi, cos, sin, atan2, hypot
import bpy
from mathutils import Vector

import sys
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'Night replay'
bpy.context.preferences.filepaths.save_version = 0


def rgb(code):
    return [((int(code[i:i+2],16)/255 + .055)/1.055)**2.4 for i in (0,2,4)]


def pigment(name, code, glow=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb(code), 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = m.diffuse_color
    p.inputs['Roughness'].default_value = .88
    if glow:
        p.inputs['Emission Color'].default_value = m.diffuse_color
        p.inputs['Emission Strength'].default_value = glow
    return m


slate = pigment('Roof slate','494375')
cedar = pigment('Cedar','a77579')
edge = pigment('Birch trim','efb180')
glass = pigment('Lantern','ffac50',1)
orb = pigment('Moonlight','ffdb9c',.97)
ink = pigment('Indigo','332943')
stone = pigment('Granite','716292')
moss = pigment('Heather','8076a0')
fir = pigment('Spruce','38506e')
fir2 = pigment('Pine','546491')
brook = pigment('Lake','383364')
glints = pigment('Ripples','796fab',.23)
boat = pigment('Skiff','cb715a')


def form(obj, mat, bevel=0, smooth=False):
    obj.data.materials.append(mat)
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        mod = obj.modifiers.new('Chamfer','BEVEL')
        mod.width, mod.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def block(pos, size, mat, bevel=.012, tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.scale = size
    form(obj, mat, bevel)
    obj.rotation_euler.y = tilt
    return obj


def oval(pos, radius, mat, sides=18, rings=9):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=sides, ring_count=rings, location=pos)
    obj = bpy.context.object
    obj.scale = radius
    return form(obj,mat,smooth=True)


def tube(pos, height, r, top, mat, n=16, bevel=.01):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=top, depth=height, location=pos)
    return form(bpy.context.object,mat,bevel,True)


def join(name, parts):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = parts[0]
    for obj in parts:
        obj.select_set(True)
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


# The shoreline, house and dock share a stable origin. Group by material so
# the whole island needs one primitive per pigment in the exported model.
base = tube((0,0,-.099), .21, 2.64, 2.64, brook,96,.085)
base.scale.y = .79
rock = tube((-.28,.22,.059),.23,1.67,1.52,stone,60,.072)
rock.scale.y = .66
turf = tube((-.28,.22,.17),.125,1.53,1.39,moss,60,.053)
turf.scale.y = .66
for x,y,s in [(-1.83,-.2,.23),(-1.60,-.48,.13),(-1.47,-.6,.18),(-1.27,-.67,.08),
              (1.39,-.07,.2),(1.2,-.37,.17),(1.56,-.1,.07),(.84,-.63,.105)]:
    oval((x,y,.04),(s,s*.81,s*.70),stone,12,6)

# A pitched roof with a recessed, glazed gable facing the jetty.
x,y,z = -.11,-.36,.23
w,h,depth = .64,1.31,1.11
bottom = z+.045
block((x,y+.51,z), (1.38,1.29,.135),cedar,.028)
for offset in [-.135, -.26]:
    block((x,y+offset,.178 if offset>-.2 else .117),(.61,.155,.09),cedar)
for j in range(13):
    width = 2*w*(1-(j+1)/14)
    block((x,y+.55,bottom+.046+j*.091), (width,depth,.09),cedar,.006)
slope = atan2(w,h)
for sign in [-1,1]:
    def plank(dx,dy,thick,wide,length,mat):
        block((x+sign*(w/2+dx),y+depth/2+dy,bottom+h/2),
              (thick,wide,length),mat,.009,-sign*slope)
    plank(.006,0,.10,1.36,hypot(w,h)+.14,slate)
    plank(.002,-.689,.065,.044,hypot(w,h)+.14,edge)
    for i in range(5):
        plank(.061,-.536+.268*i,.022,.021,hypot(w,h)+.07,ink)
block((x,y+.54,bottom+h+.026),(.092,1.38,.054),edge)
block((x+.38,.42,1.2),(.155,.185,.88),ink)
block((x+.38,.42,1.65),(.20,.23,.055),slate)
block((x,y-.025,bottom+.327),(.37,.042,.655),ink)
for side in [-1,1]:
    for j in range(2):
        block((x+side*.079,y-.055,bottom+.163+.305*j),(.135,.025,.278),glass,.007)
for sign in [-1,1]:
    block((x+sign*.336,y-.028,.471),(.17,.043,.329),ink)
    block((x+sign*.336,y-.057,.471),(.134,.021,.293),glass)
loft = tube((x,y-.029,1.116), .032,.112,.112,ink,32)
loft.rotation_euler.x = pi/2
loft = tube((x,y-.054,1.116),.021,.085,.085,glass,32)
loft.rotation_euler.x = pi/2

for i in range(8):
    block((x,-.765-i*.134,.105),(.442,.12,.064),cedar)
for delta in [-.201,.201]:
    for yy in [-1.72,-1.09]:
        tube((x+delta,yy,.12),.249,.039,.039,ink,12)
        tube((x+delta,yy,.246),.026,.041,.041,edge,12,.003)

for i,(px,py,size) in enumerate([(-1.20,.50,1.47),(-1.33,-.08,.88),(-.935,-.21,.63),
                               (-.89,.835,1.82),(.78,.70,1.24),(1,.286,.90),(.926,-.22,.55)]):
    mat = fir2 if i in (1,3,4) else fir
    tube((px,py,.24+size*.12),size*.29,.036,.03,ink,10)
    for j in range(3):
        tube((px,py,.23+size*(.35+.215*j)),size*.49,
             size*(.205-.032*j),.009,mat,18,.018)

for xx,yy,length in [(-1.52,-1,.49),(-1.2,-1.135,.19),(-.69,-1.5,.37),
                     (-.95,-1.59,.13),(.67,-1.81,.22),(1.48,-1.14,.42),
                     (1.66,-.96,.21),(1.91,-.43,.30),(1.97,-.31,.13),
                     (1.73,.69,.52),(-2.07,.38,.48),(-1.96,.5,.24)]:
    oval((xx,yy,.008),(length/2,.021,.005),glints,12,4)
# Small moored rowing boat.
oval((.864,-1.037,.057),(.375,.146,.119),boat,24,8)
oval((.864,-1.037,.125),(.316,.115,.064),ink,24,8)
for xx in [.75,.983]:
    block((xx,-1.037,.182),(.066,.236,.031),edge,.006)

island = join('Cabin',list(sc.objects))
moon = oval((1.44,.35,2.25),(.361,)*3,orb,48,24)
moon.name = 'Moon'
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'Cabin.glb'), export_format='GLB', use_selection=True,
                          export_animations=False, export_yup=True, export_cameras=False,
                          export_lights=False, export_tangents=False,export_texcoords=False)
# Match the preview camera in the renderer. The lights stay in the .blend
# so the client can light the GLB with the selected time.
def point_at(o,center):
    o.rotation_euler=(Vector(center)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(4.5,-12,5.5))
cam = bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=6.03
point_at(cam,(0,0,1.045))
sc.camera = cam
for pos,color,power,radius in [((4,-4,6),'ffcba5',480,5),((-3,2,5),'9694ff',690,4),((-.1,-.72,.57),'ff9539',5,.5)]:
    bpy.ops.object.light_add(type='AREA' if radius>1 else 'POINT',location=pos)
    light=bpy.context.object
    light.data.color=rgb(color)
    light.data.energy=power
    if radius>1:
        light.data.shape='DISK'
        light.data.size=radius
        point_at(light,(0,0,.5))
    else:
        light.data.shadow_soft_size=radius
sc.world=bpy.data.worlds.new('Nightfall')
sc.world.color=rgb('201c40')
sc.render.engine='CYCLES'
sc.cycles.samples=12
sc.render.film_transparent=True
sc.view_settings.view_transform='Standard'
sc.render.resolution_x,sc.render.resolution_y=1180,795
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.render.filepath='//Cabin.png'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Cabin.blend'),compress=True)
bpy.ops.render.render(write_still=True)
