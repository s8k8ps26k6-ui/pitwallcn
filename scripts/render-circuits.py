"""Bake the homepage reliefs from the same centerlines as the interactive map.

From repo root, Blender 4.3: blender -b -t 8 -P scripts/render-circuits.py -- [circuit-id ...]
No custom assets or add-ons. This is a perspective illustration, not a survey map.
"""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

root = Path.cwd()
outlines = (root / "src/lib/atlas/circuit-outlines-2026.ts").read_text()
tracks = json.loads(outlines.split("> = ")[1].split(";")[0])
dest = root / "public/circuits"
dest.mkdir(exist_ok=True)
args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 18
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 1440, 990
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 82
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (0.08, 0.09, 0.1)

def face_origin(obj):
    obj.rotation_euler = (-obj.location).to_track_quat('-Z', 'Y').to_euler()

bpy.ops.object.camera_add(location=(0,-15,10.6))
cam = bpy.context.object
face_origin(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 13.7
scene.camera = cam

def softbox(pos, watts, size, color):
    bpy.ops.object.light_add(type='AREA', location=pos)
    lamp = bpy.context.object
    lamp.data.energy = watts
    lamp.data.size = size
    lamp.data.color = color
    face_origin(lamp)

softbox((2,6,6), 1850, 6, (0.83,0.9,1))
softbox((3,-1,9), 680, 7, (1,0.98,0.95))
softbox((-6,1,3), 390, 3, (1,0.84,0.72))

def material(name,color,metal,rough):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    return mat

base = material("Graphite", (0.006,0.0065,0.0075),0.64,0.7)
rim = material("Titanium", (0.21,0.225,0.25),0.88,0.22)
edge = material("Anodized", (0.026,0.029,0.036),0.76,0.25)
paint = material("Vermilion", (1.0,0.062,0.004),0.05,0.47)
enamel = material("Porcelain",(0.86,0.87,0.9),0.18,0.28)
bpy.ops.mesh.primitive_plane_add(size=32)
ground = bpy.context.object
ground.data.materials.append(base)
nodes,links = base.node_tree.nodes, base.node_tree.links
noise = nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value = 1050
noise.inputs['Detail'].default_value = 3
bump = nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value = 0.14
bump.inputs['Distance'].default_value = 0.032
links.new(noise.outputs['Fac'], bump.inputs['Height'])
links.new(bump.outputs['Normal'], nodes.get('Principled BSDF').inputs['Normal'])

# A rounded rectangular cross section swept along the registered loop.
# Slight rounding of tight mitres keeps the model readable at phone scale.
def sweep(path):
    profile = [(.144,.001,edge),(.144,.064,rim),(.141,.083,rim),(.125,.098,edge),
               (.111,.1,edge),(.111,.277,rim),(.108,.293,rim),(.096,.304,paint),
               (.084,.304,paint),(.079,.319,paint),(.068,.324,paint)]
    cross = [(-x,z,m) for x,z,m in profile] + [(x,z,m) for x,z,m in reversed(profile)]
    verts,faces,indices = [],[],[]
    for i,p in enumerate(path):
        before = (p - path[i-1]).normalized()
        after = (path[(i+1)%len(path)] - p).normalized()
        along = (before + after).normalized()
        normal = Vector((-along.y,along.x)) / max(0.56,along.dot(before))
        for k,(x,z,_) in enumerate(cross):
            pt = p+normal*x
            verts.append((pt.x,pt.y,z))
            if k:
                a,b = i*len(cross)+k, ((i+1)%len(path))*len(cross)+k
                faces.append((a-1,b-1,b,a))
                indices.append(min(k-1,len(cross)-1-k))
    mesh = bpy.data.meshes.new('Ribbon')
    mesh.from_pydata(verts,[],faces)
    for _,_,mat in profile:
        mesh.materials.append(mat)
    for f,index in zip(mesh.polygons,indices):
        f.material_index = index
    obj = bpy.data.objects.new('Circuit',mesh)
    scene.collection.objects.link(obj)
    return obj

for key in args or tracks:
    theta = math.radians(13)
    c,s = math.cos(theta),math.sin(theta)
    raw = [Vector((x*c-y*s,x*s+y*c)) for x,y in tracks[key][:-1]]
    lo,hi = (Vector([fn(p[i] for p in raw) for i in (0,1)]) for fn in (min,max))
    scale = min(10.8/(hi.x-lo.x),11.65/(hi.y-lo.y))
    path = [(p-(lo+hi)*0.5)*scale for p in raw]
    start = path[0]
    angle = math.atan2((path[1]-start).y,(path[1]-start).x)
    for _ in range(3):
        smoothed = []
        for i,p in enumerate(path):
            for neighbor in (path[i-1],path[(i+1)%len(path)]):
                delta = neighbor-p
                smoothed.append(p + delta.normalized()*min(0.055,delta.length*.24))
        path = smoothed
    obj = sweep(path)
    checks = []
    for i in range(4):
        for j in range(4):
            dx,dy=(i-1.5)*.042,(j-1.5)*.042
            center = start + Vector((dx*math.cos(angle)-dy*math.sin(angle),
                                     dy*math.cos(angle)+dx*math.sin(angle)))
            bpy.ops.mesh.primitive_cube_add(location=(*center,.325))
            line = bpy.context.object
            line.scale=(.021,.021,.003)
            line.rotation_euler.z=angle
            line.data.materials.append(enamel if (i+j)%2 else base)
            checks.append(line)
    scene.render.filepath=str(dest / (key+'.webp'))
    bpy.ops.render.render(write_still=True)
    for item in [obj,*checks]:
        bpy.data.meshes.remove(item.data,do_unlink=True)
