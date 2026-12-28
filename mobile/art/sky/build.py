"""Blender background authoring tool for Nyxo's evening landscape."""
import bpy, pathlib, sys, runpy, shutil
from math import sin, cos, exp, pi
from mathutils import Vector
root = pathlib.Path(__file__).resolve().parents[2]
out = pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.name="Evening card"
bpy.context.preferences.filepaths.save_version=0
def rgb(code):
    return tuple(int(code[i:i+2],16)/255 for i in [0,2,4])
def clip(n):return max(0,min(1,n))
def blend(a,b,t):
    t=clip(t)
    return tuple(p+(q-p)*t for p,q in zip(a,b))
def ramp(stops,t):
    for (a,l),(b,r) in zip(stops,stops[1:]):
        if t<=b:return blend(rgb(l),rgb(r),(t-a)/(b-a))
    return rgb(stops[-1][1])
def world(x,y,z):return ((x-180)/20,-z/20,(102-y)/20)
mat=bpy.data.materials.new('Twilight • vertex pigments')
mat.use_nodes=True
nodes=mat.node_tree.nodes
nodes.clear()
def node(type,x,y):
    n=nodes.new(type);n.location=(x,y);return n
day=node('ShaderNodeVertexColor',-650,80);day.layer_name='Dusk'
night=node('ShaderNodeVertexColor',-650,-160);night.layer_name='Starlight'
mix=node('ShaderNodeMixRGB',-360,0)
mix.label='Starlight • 0–1'
emit=node('ShaderNodeEmission',-100,0)
output=node('ShaderNodeOutputMaterial',150,0)
link=mat.node_tree.links.new
link(day.outputs[0],mix.inputs[1]);link(night.outputs[0],mix.inputs[2])
link(mix.outputs[0],emit.inputs[0]);link(emit.outputs[0],output.inputs['Surface'])
for f,t in [(1,0),(44,0),(85,1),(125,1),(160,0)]:
    mix.inputs[0].default_value=t;mix.inputs[0].keyframe_insert('default_value',frame=f)
sc.frame_end=160
sc.render.fps=30
for f,l in [(1,'Dusk'),(44,'Overlook'),(85,'Starlight'),(125,'Lakeshore')]:sc.timeline_markers.new(l,frame=f)
def collection(name):
    c=bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c
sky=collection('01 • Afterglow')
orb=collection('02 • Moon')
mountains=collection('03 • Fells')
lake=collection('04 • Still water')
bank=collection('05 • Spruce shore')
camgroup=collection('06 • View')

class Mesh:
    def __init__(self,name,collection,kind=0,pivot=(180,102,0)):
        self.name=name;self.collection=collection;self.kind=kind;self.pivot=pivot;self.v=[];self.f=[];self.colors=[]
    def point(self,p,c):
        self.v.append(p)
        self.colors.append(c)
        return len(self.v)-1
    def tri(self,a,b,c,col):
        self.f.append(tuple(self.point(p,col) for p in (a,b,c)))
    def rect(self,x,y,z,w,h,col):
        a,b,c,d=[self.point((x+u*w,y+v*h,z),col) for u,v in [(0,0),(1,0),(1,1),(0,1)]]
        self.f.extend([(a,b,c),(a,c,d)])
    def build(self):
        base=Vector(world(*self.pivot))
        m=bpy.data.meshes.new(self.name)
        m.from_pydata([Vector(world(*v))-base for v in self.v],[],self.f)
        m.update()
        for k,label in enumerate(['Dusk','Starlight']):
            c=m.color_attributes.new(name=label,type='BYTE_COLOR',domain='POINT')
            c.data.foreach_set('color_srgb',[x for pair in self.colors for x in pair[k]+(1,)])
        obj=bpy.data.objects.new(self.name,m)
        self.collection.objects.link(obj)
        obj.location=base
        obj.data.materials.append(mat)
        obj['sky_layer']=self.kind

        return obj


# Camera coordinates are in points. The two compositions share materials and
# the same design for the lake, but the launch screen has its own skyline.
def grid(name,coll,kind,fn,xs,ys,pivot=(180,102,0)):
    m=Mesh(name,coll,kind,pivot)
    for j,y in enumerate(ys):
        for i,x in enumerate(xs):
            d=m.point(*fn(x,y))
            if i and j:
                a=d-len(xs)-1
                m.f.extend([(a,a+1,d),(a,d,d-1)])
    return m.build()

def pair(a,b):
    return rgb(a),rgb(b)

def horizon(x,y):
    # A single broad warm band at the horizon, shaded for text on the card.
    height=(y-line)/scale
    dusk=ramp([(-375,'17132d'),(-249,'221c46'),(-154,'302656'),
               (-100,'53417d'),(-62,'86609c'),(-26,'d38a9c'),(1,'ffbe8e')],height)
    dark=ramp([(-160,'14132e'),(-85,'232051'),(-43,'454582'),(0,'9374a7')],height)
    if not tall:
        mask=clip((x-95)/215)
        mask=.13+.87*mask*mask*(3-2*mask)
        dusk=blend(rgb('261f4b'),dusk,mask)
        dark=blend(rgb('19163a'),dark,mask)
    glow=exp(-((x-mx)**2+(y-my)**2)/(radius*2.15)**2)
    return (x,y,-220),(blend(dusk,rgb('ffcd9b'),glow*.23),blend(dark,rgb('c8cdff'),glow*.11))

def stars(points):
    m=Mesh('Evening stars',sky,2)
    for i,(x,y,r) in enumerate(points):
        a,b=horizon(x,y)[1]
        colors=blend(a,rgb('fff6ea'),min(.88,.7*r)),blend(b,rgb('fff6ea'),min(1,r))
        for k in range(12):
            def tip(j):
                return x+cos(j*pi/6)*r,y+sin(j*pi/6)*r,-202
            m.tri((x,y,-202),tip(k),tip(k+1),colors)
    m.build()

def lunar(u,v):
    # A quiet, almost flat disc in camera view, with a slight warm lower edge.
    x,y,z=sin(u)*cos(v),sin(v),cos(u)*cos(v)
    t=clip(.48+.42*y+.08*x)
    return (mx+radius*x,my+radius*y,-140+radius*z),(
        blend(rgb('fff0cd'),rgb('ffd79b'),t),
        blend(rgb('fff9e6'),rgb('ddd9ff'),t))

def sky_objects(points):
    grid('Horizon',sky,1,horizon,range(-80,451,10),range(-24,line+36,6))
    stars(points)
    moon=grid('Moon',orb,3,lunar,[i*pi/40 for i in range(81)],
              [-pi/2+j*pi/36 for j in range(37)],(mx,my,-140))
    if not tall:
        for f,h,angle in [(1,0,0),(44,0,.54),(85,19,0),(125,19,-.54),(160,0,0)]:
            moon.location.z=(102-my+h)/20
            moon.rotation_euler.z=angle
            moon.keyframe_insert('location',frame=f)
            moon.keyframe_insert('rotation_euler',frame=f)

def contour(path):
    # Connected cubic silhouettes, with no triangulation visible on a face.
    points=[path[0]]
    for i in range(1,len(path),3):
        a,b,c,d=path[i-1:i+3]
        for j in range(1,33):
            t=j/32
            s=1-t
            points.append(tuple(s**3*a[k]+3*s*s*t*b[k]+3*s*t*t*c[k]+t**3*d[k] for k in (0,1)))
    return points

def ridge(name,path,z,colors,coll=None,base=None):
    if base is None:base=height+30
    mesh=Mesh(name,coll or mountains)
    for i,(x,y) in enumerate(contour(path)):
        top=mesh.point((x,y,z),colors)
        mesh.point((x,base,z+2),colors)
        if i:mesh.f.extend([(top-2,top-1,top),(top,top-1,top+1)])
    mesh.build()

def water(x,y):
    t=clip((y-line)/(height-line))
    reflection=exp(-((x-mx)/(radius*2))**2)*(1-t)**3
    a=blend(rgb('795f9c'),rgb('211b41'),min(1,3.8*t))
    b=blend(rgb('4e4984'),rgb('171433'),min(1,3.8*t))
    return (x,y,30),(blend(a,rgb('f6ab99'),reflection*.88),
                     blend(b,rgb('d8d1ff'),reflection*.51))
def lake_objects():
    grid('Lake',lake,5,water,range(-80,451,10),range(line,height+16,3))
    m=Mesh('Moon path',lake,6)
    for i,(offset,down,w) in enumerate([(0,2,14),(-6,4.7,9),(5,5.6,13),
            (0,8,19),(-12,10.5,6),(4,12,16),(-5,15,12),(7,18,8),
            (1,21,14),(-5,26,6),(7,30,8),(2,36,4)]):
        x=mx+offset*scale
        y=line+down*scale
        a,b=water(x,y)[1]
        power=.97-.062*i
        color=blend(a,rgb('ffdeaa'),power),blend(b,rgb('e3dbff'),power)
        m.rect(x-w*scale/2,y,34,w*scale,(.55 if i%2 else .8)*scale,color)
    m.build()

def pines(trees,z,colors):
    m=Mesh('Lakeside pines',bank)
    for x,y,h in trees:
        m.tri((x-.155*h,y,z),(x,y-h,z),(x+.155*h,y,z),colors)
    m.build()

def cabin(x,y,s):
    m=Mesh('Cabin',bank,7)
    wall=pair('2e234b','1d1938')
    roof=pair('231c3d','14102d')
    m.rect(x-6*s,y-5*s,106,12*s,6*s,wall)
    m.tri((x-6*s,y-5*s,106),(x-2*s,y-9*s,106),(x+2*s,y-5*s,106),wall)
    m.tri((x-2*s,y-9*s,107),(x+3*s,y-9*s,107),(x+7*s,y-5*s,107),roof)
    m.tri((x-2*s,y-9*s,107),(x+7*s,y-5*s,107),(x+2*s,y-5*s,107),roof)
    m.rect(x+1.5*s,y-10.7*s,106,s,3*s,roof)
    for dx in [-4,1]:
        m.rect(x+dx*s,y-3.8*s,108,1.9*s,2.1*s,pair('ffca87','ffe2a1'))
    m.build()

def camera(title,center,extent,w,h):
    data=bpy.data.cameras.new(title)
    data.type='ORTHO'
    data.ortho_scale=extent/20
    cam=bpy.data.objects.new(title,data)
    camgroup.objects.link(cam)
    cam.rotation_euler=(pi/2,0,0)
    cam.location=(0,-25,(102-center)/20)
    sc.camera=cam
    sc.render.engine='CYCLES'
    sc.cycles.samples=12
    sc.cycles.use_denoising=False
    sc.view_settings.view_transform='Standard'
    sc.render.resolution_x=w
    sc.render.resolution_y=h
    sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_mode='RGB'
    sc.render.image_settings.compression=95
    sc.render.dither_intensity=.45
    return cam

tall=False
mx,my,radius,line,height,scale=281,78,27.5,154,204,1
sky_objects([(31,19,.65),(102,35,.6),(151,18,.73),(185,45,.8),(209,28,.62),
    (204,83,.57),(234,60,.93),(249,24,.75),(269,35,.54),(294,16,1.05),
    (307,37,.58),(331,29,.7),(338,62,.94),(353,76,.6),(315,88,.75),
    (240,96,.55),(226,39,.51),(167,73,.56),(365,42,.61),(110,8,.5)])
ridge('Distant fells',[(-80,127),(55,95),(99,157),(179,131),
      (232,110),(236,121),(267,129),(303,139),(329,86),(440,99)],-86,pair('8667a2','51477d'))
ridge('Blue fell',[(-80,123),(54,118),(174,156),(220,138),
      (287,112),(292,164),(368,122),(387,116),(402,110),(440,120)],-39,pair('5c4d88','393567'))
ridge('West ridge',[(-80,128),(34,117),(90,147),(126,140),
      (193,120),(229,153),(266,149),(317,146),(381,126),(440,133)],-8,pair('423768','2d2850'))
lake_objects()
ridge('East shore',[(298,167),(319,149),(351,157),(380,136),
       (402,128),(421,127),(440,120)],84,pair('352950','242042'),bank,167)
ridge('West shore',[(-80,143),(49,113),(128,160),(196,155),
       (221,154),(239,165),(265,166)],88,pair('322957','242044'),bank,166)
cabin(328,156.5,1.04)
pines([(337,156,11),(341,156,16),(346,155,8),(218,159,9),(212,159,14),(207,159,10)],96,pair('332850','221d3e'))
ridge('Left headland',[(-80,141),(23,159),(74,136),(147,163),
       (191,178),(231,162),(246,177)],125,pair('261f47','1c1936'),bank,177)
ridge('Spruce bank',[(-80,177),(30,124),(122,189),(194,183),
       (261,180),(304,202),(347,166),(377,144),(407,144),(440,143)],174,pair('19152f','13112a'),bank)
pines([(2,165,33),(12,166,45),(21,170,26),(30,168,18),
       (65,172,26),(70,172,18),(350,176,27),(359,173,39),(367,166,30)],183,pair('19152f','13112a'))
cam=camera('Card • 360 × 204',102,360,1440,816)
for f,a in [(1,0),(44,-.115),(85,0),(125,.115),(160,0)]:
    cam.rotation_euler=(pi/2,0,a)
    cam.location=(25*sin(a),-25*cos(a),0)
    cam.keyframe_insert('location',frame=f)
    cam.keyframe_insert('rotation_euler',frame=f)
card=sc
card.frame_set(1)

# Separate native portrait artboard, including a safe central area for wider
# tablet crops. The same warm horizon occupies much less of this frame.
sc=bpy.data.scenes.new('Portrait launch')
sky=collection('Launch • Sky')
orb=collection('Launch • Moon')
mountains=collection('Launch • Fells')
lake=collection('Launch • Water')
bank=collection('Launch • Foreground')
camgroup=collection('Launch • Camera')
tall=True
mx,my,radius,line,height,scale=180,371,39,503,780,1.63
sky_objects([(15,156,.7),(49,72,.72),(68,119,1.12),(92,96,.58),
    (136,52,.65),(154,149,.64),(172,103,.71),(235,90,.78),(273,114,1.03),
    (261,127,.51),(300,70,.59),(335,174,.87),(278,192,.64),(49,222,.67),
    (83,259,.91),(38,322,.91),(66,345,.65),(107,365,.73),(137,306,.55),
    (196,278,.98),(239,325,.74),(276,282,1.15),(308,317,.58),(333,232,.55),
    (317,375,.87),(303,400,.56),(227,419,.65),(10,384,.71),(103,161,.62)])
ridge('Island chain',[(-80,427),(-8,378),(35,398),(75,424),
    (117,451),(164,445),(190,458),(241,483),(307,367),(443,402)],-84,pair('8768a3','51477d'))
ridge('Far headland',[(-80,444),(-9,475),(43,474),(102,452),
    (163,427),(210,484),(250,472),(312,451),(333,431),(440,450)],-42,pair('5c4c89','393567'))
ridge('Near headland',[(-80,409),(10,402),(95,489),(164,479),
    (253,466),(274,502),(336,468),(368,455),(403,439),(440,447)],-7,pair('433769','2d2850'))
lake_objects()
ridge('East island',[(217,520),(251,515),(264,495),(298,493),
      (334,490),(387,471),(440,475)],85,pair('332852','242042'),bank,520)
ridge('West island',[(-80,445),(-15,449),(36,485),(80,492),
      (113,497),(132,510),(160,513)],87,pair('312858','242044'),bank,513)
cabin(278,497,1.63)
pines([(295,497,24),(303,497,34),(309,497,17),(336,490,28),(344,490,18),
       (69,495,22),(77,496,31),(85,501,20),(90,499,11)],97,pair('332852','221d3e'))
ridge('Near island',[(-80,461),(9,454),(35,518),(86,522),
       (98,523),(112,538),(131,540)],119,pair('251f46','1c1936'),bank,540)
ridge('Foreground',[(-80,486),(13,493),(68,554),(129,572),
       (227,601),(271,538),(339,532),(383,530),(397,479),(440,490)],167,pair('17132d','130f29'),bank)
pines([(3,533,57),(17,537,82),(32,540,50),(42,552,39),(75,567,42),(84,561,26),
       (316,550,37),(327,547,26),(355,543,71),(340,543,51)],177,pair('17132d','130f29'))
wordmark=bpy.data.curves.new('Nyxo • lettering','FONT')
wordmark.body='Nyxo'
wordmark.align_x='CENTER'
wordmark.align_y='CENTER'
wordmark.space_character=.94
wordmark.font=bpy.data.fonts.load(str(root/'assets/fonts/Montserrat-SemiBold.ttf'))
wordmark.size=1.94
letter=bpy.data.objects.new('Nyxo',wordmark)
sky.objects.link(letter)
letter.rotation_euler=(pi/2,0,0)
letter.location=world(180,212,190)
ink=bpy.data.materials.new('Moon white')
ink.use_nodes=True
ink.node_tree.nodes.clear()
white=ink.node_tree.nodes.new('ShaderNodeEmission')
white.inputs[0].default_value=(.94,.92,1,1)
ink.node_tree.links.new(white.outputs[0],ink.node_tree.nodes.new('ShaderNodeOutputMaterial').inputs[0])
wordmark.materials.append(ink)
camera('Portrait • 360 × 780',390,780,1440,3120)
sc.frame_set(1)
sc.frame_end=1
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.type='MATERIAL'
            area.spaces.active.overlay.show_overlays=False
note=bpy.data.texts.new('Read me')
note.write('Nyxo  /  Evening light\n\nPlay frames 1–160 in Camera View. Switch to Portrait launch in the scene menu to edit the iPhone splash. The card uses two vertex palettes, Dusk and Starlight.\n')
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Nyxo Sky.blend'),compress=True)
runpy.run_path(str(root/'art/sky/export.py'))
def render(scene,f,name):
    scene.frame_set(f)
    scene.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(scene=scene.name,write_still=True)
for f,name in [(1,'Dusk'),(85,'Starlight'),(44,'Overlook')]:
    render(card,f,name)
render(sc,1,'Portrait')
shutil.copyfile(out/'Portrait.png',root/'assets/nyxo-portrait.png')

# Android's system splash uses an icon cutout. Render just the same disc
# with a transparent surround at the system mask's safe size.
for obj in sc.objects:
    if obj.type!='CAMERA' and obj.get('sky_layer')!=3:
        obj.hide_render=True
sc.camera.location.z=(102-my)/20
sc.camera.data.ortho_scale=122/20
sc.render.film_transparent=True
sc.render.resolution_x=sc.render.resolution_y=480
sc.render.image_settings.color_mode='RGBA'
render(sc,1,'Moon')
shutil.copyfile(out/'Moon.png',root/'assets/nyxo-moon.png')
