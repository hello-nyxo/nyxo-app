"""Build the globe mesh and the still fallback. Blender --python globe.py -- DATA_DIR OUTPUT_DIR
Run plane.py into the same OUTPUT_DIR first: the still shows the plane."""
from math import cos,sin,radians
from pathlib import Path
from mathutils import Matrix,Vector
import bpy,sys,json
data,out = [Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name = 'Time zones'
def finish(obj,name,color):
    obj.name=name
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*color,1)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=mat.diffuse_color
    shader.inputs['Roughness'].default_value=.84
    obj.data.materials.append(mat)
    for p in obj.data.polygons:p.use_smooth=True
bpy.ops.mesh.primitive_uv_sphere_add(segments=80,ring_count=48)
finish(bpy.context.object,'Ocean',(.034,.050,.30))
verts,indices,faces=[],{},[]
for tri in json.loads((data/'coast.json').read_text()):
    face=[]
    for lon,lat in tri:
        a,b=radians(lon),radians(lat)
        key=tuple(round(1.007*n,6) for n in (cos(b)*sin(a),-cos(b)*cos(a),sin(b)))
        if key not in indices:
            indices[key]=len(verts)
            verts.append(key)
        face.append(indices[key])
    if len(set(face))<3:continue
    a,b,c=[Vector(verts[i]) for i in face]
    if (b-a).cross(c-a).dot(a)<0:face.reverse()
    faces.append(face)
mesh=bpy.data.meshes.new('Natural Earth')
mesh.from_pydata(verts,[],faces)
mesh.update()
obj=bpy.data.objects.new('Continents',mesh)
sc.collection.objects.link(obj)
finish(obj,'Continents',(.40,.33,.72))
# One small quad per town. The app lights them up as night passes over.
verts,faces=[],[]
places=json.loads((data/'50m_populated_places_simple.geojson').read_text())['features']
for f in places:
    lon,lat=f['geometry']['coordinates']
    people=max(1e4,f['properties']['pop_max'] or 0)
    a,b=radians(lon),radians(lat)
    up=Vector((cos(b)*sin(a),-cos(b)*cos(a),sin(b)))
    east=Vector((cos(a),sin(a),0))
    north=up.cross(east)
    r=.0035+.0085*min(1,(people/2e7)**.45)
    first=len(verts)
    verts+=[up*1.0095+east*x*r+north*y*r for x,y in ((-1,0),(0,-1),(1,0),(0,1))]
    faces.append([first+i for i in range(4)])
mesh=bpy.data.meshes.new('Towns')
mesh.from_pydata(verts,[],faces)
mesh.update()
towns=bpy.data.objects.new('Towns',mesh)
sc.collection.objects.link(towns)
finish(towns,'Towns',(1,.72,.38))
for p in mesh.polygons:p.use_smooth=False
bpy.ops.export_scene.gltf(filepath=str(out/'Globe.glb'),export_format='GLB',export_yup=True,
                          export_animations=False,export_texcoords=False)
before=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(out/'Plane.glb'))
for o in set(bpy.data.objects)-before:
    if o.name not in ('Plane','Windows'):
        bpy.data.objects.remove(o)
        continue
    up=Vector((.28,-.80,.53)).normalized()
    fly=up.cross(Vector((.35,.2,1))).normalized()
    turn=Matrix((up.cross(-fly).normalized()*-1,-fly,up)).transposed()
    o.matrix_world=Matrix.Translation(up*1.13)@turn.to_4x4()@Matrix.Scale(.24,4)
towns.hide_render=True
def point(o):
    o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1.5,-4,2.4))
sc.camera=bpy.context.object
point(sc.camera)
sc.camera.data.type='ORTHO'
sc.camera.data.ortho_scale=2.24
for pos,color,power in [((-2,-4,4),(1,.87,.84),310),((3,1,1),(.48,.52,1),290)]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    light=bpy.context.object
    light.data.color=color
    light.data.energy=power
    light.data.size=4
    point(light)
sc.render.engine='CYCLES'
sc.cycles.samples=32
sc.render.film_transparent=True
sc.render.resolution_x=sc.render.resolution_y=602
sc.render.filepath='//Globe.png'
sc.render.image_settings.color_mode='RGBA'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Globe.blend'),compress=True)
bpy.ops.render.render(write_still=True)
