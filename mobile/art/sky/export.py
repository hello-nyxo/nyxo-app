"""Export the open Nyxo scene for Metal and WebGL. Use Blender --python."""
import pathlib,struct,bpy
root=pathlib.Path(__file__).resolve().parents[2]
def export():
    sc=bpy.data.scenes['Evening card']
    sc.frame_set(1)
    vertices=bytearray()
    indices=bytearray()
    for obj in sc.objects:
        if obj.type!='MESH' or 'sky_layer' not in obj:continue
        mesh=obj.data
        start=len(vertices)//20
        colors=[mesh.color_attributes[key].data for key in ('Dusk','Starlight')]
        for v in mesh.vertices:
            x,y,z=obj.matrix_world @ v.co
            data=[round(channel*255) for palette in colors for channel in palette[v.index].color_srgb[:3]]
            vertices.extend(struct.pack('<fff8B',x*20+180,102-z*20,-y*20,*data[:3],obj['sky_layer'],*data[3:],0))
        mesh.calc_loop_triangles()
        for t in mesh.loop_triangles:
            indices.extend(struct.pack('<3I',*(start+i for i in t.vertices)))
    print('Nyxo:',len(vertices)//20,'vertices,',len(indices)//12,'triangles')
    (root/'art/sky/Horizon.bin').write_bytes(struct.pack('<4sII',b'NYX1',len(vertices)//20,len(indices)//4)+vertices+indices)
export()
