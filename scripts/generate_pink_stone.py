import bpy
import bmesh
import math
import random
import os
from mathutils import Vector, noise

# ── Cleanup ────────────────────────────────────────────────────────────────────
bpy.ops.wm.read_factory_settings(use_empty=True)

# Output path
OUTPUT_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_PATH = os.path.join(os.path.dirname(OUTPUT_DIR), "public", "pink_stone.glb")

def create_stone_material(name="PinkStone"):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    nodes.clear()
    output = nodes.new('ShaderNodeOutputMaterial')
    bsdf = nodes.new('ShaderNodeBsdfPrincipled')
    links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
    
    # Creamy pink base
    bsdf.inputs['Base Color'].default_value = (0.85, 0.77, 0.74, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.8
    bsdf.inputs['Specular IOR Level'].default_value = 0.3
    
    # Noise displacement for bump mapping
    tex_coord = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (5.0, 5.0, 5.0)
    links.new(tex_coord.outputs['Object'], mapping.inputs['Vector'])

    noise_tex = nodes.new('ShaderNodeTexNoise')
    noise_tex.inputs['Scale'].default_value = 15.0
    noise_tex.inputs['Detail'].default_value = 12.0
    links.new(mapping.outputs['Vector'], noise_tex.inputs['Vector'])

    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.4
    bump.inputs['Distance'].default_value = 0.05
    links.new(noise_tex.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    return mat

def create_rough_slab():
    random.seed(42)
    # 1. Add flat cube
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -0.2))
    obj = bpy.context.active_object
    obj.scale = (3.4, 2.8, 0.4) 
    bpy.ops.object.transform_apply(scale=True)
    
    # 2. Subdivide heavily for rough edges
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.subdivide(number_cuts=25)
    bpy.ops.object.mode_set(mode='OBJECT')

    # 3. Displace edges specifically
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()

    for v in bm.verts:
        co = v.co.copy()
        
        # Calculate distance from center to find edges
        dx = abs(co.x) / 1.7
        dy = abs(co.y) / 1.4
        
        # We want the top surface perfectly smooth, so we only modify sides
        is_top = (co.z > 0.18)
        
        if not is_top:
            if dx > 0.8 or dy > 0.8: # We are near the edge
                n_val = noise.noise_vector(co * 3.5 + Vector((42, 10, 8)))
                n2_val = noise.noise_vector(co * 8.0 + Vector((1, 2, 3)))
                
                v.co.x += n_val.x * 0.15 + n2_val.x * 0.05
                v.co.y += n_val.y * 0.15 + n2_val.y * 0.05
                v.co.z += n_val.z * 0.1 + n2_val.z * 0.05

    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    
    bpy.ops.object.shade_smooth()
    return obj

slab = create_rough_slab()
slab.data.materials.append(create_stone_material())

os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUTPUT_PATH,
    export_format='GLB',
    use_selection=False,
    export_apply=True,
    export_materials='EXPORT',
    export_cameras=False,
    export_lights=False,
    export_yup=True,
)
print(f"✅ Exported to {OUTPUT_PATH}")
