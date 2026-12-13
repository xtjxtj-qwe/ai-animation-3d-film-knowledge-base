import bpy, bmesh, math, json, os, sys
from mathutils import Vector, Euler

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
BLENDS = os.path.join(ROOT, "blend")
os.makedirs(BLENDS, exist_ok=True)

# ---------------------------------------------------------------- reset
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x = 1920
scene.render.resolution_y = 1080
scene.render.resolution_percentage = 100
scene.render.fps = 24
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0
try:
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    scene.view_settings.look = 'None'

# EEVEE quality knobs
for attr, val in [
    ('taa_render_samples', 64),
    ('taa_samples', 16),
    ('use_raytracing', True),
    ('use_shadows', True),
    ('shadow_ray_count', 2),
    ('shadow_step_count', 6),
]:
    if hasattr(scene.eevee, attr):
        try:
            setattr(scene.eevee, attr, val)
        except Exception:
            pass
if hasattr(scene.eevee, 'ray_tracing_options'):
    rto = scene.eevee.ray_tracing_options
    for attr, val in [('resolution_scale', '1'), ('use_denoise', True), ('trace_max_roughness', 0.5)]:
        if hasattr(rto, attr):
            try:
                setattr(rto, attr, val)
            except Exception:
                pass

# ---------------------------------------------------------------- helpers
def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()

def set_mat(obj, mat):
    if obj.data and hasattr(obj.data, 'materials'):
        obj.data.materials.clear()
        obj.data.materials.append(mat)

def bevel(obj, width=0.02, segments=2, angle=30):
    if width <= 0:
        return
    m = obj.modifiers.new("Bevel", 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(angle)

def cube(name, loc, dims, mat, rot=(0, 0, 0), bev=0.02, seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel(o, bev, seg)
    set_mat(o, mat)
    return o

def cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=32, bev=0.008, smooth=False):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    bevel(o, bev, 2)
    set_mat(o, mat)
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    return o

def sphere(name, loc, radius, mat, scale=(1, 1, 1), seg=24, ring=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=radius, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    set_mat(o, mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o

def torus(name, loc, major, minor, mat, rot=(0, 0, 0), maj_seg=48, min_seg=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=maj_seg, minor_segments=min_seg,
                                     location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    set_mat(o, mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o

def link_obj(o, col):
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col.objects.link(o)

# ---------------------------------------------------------------- materials
def base_mat(name, base, metallic=0.0, rough=0.5, emission=None, emission_strength=0.0,
             transmission=0.0, ior=1.45, alpha=1.0, coat=0.0, aniso=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    b = n.get("Principled BSDF")
    def put(key, val):
        s = b.inputs.get(key)
        if s is not None:
            s.default_value = val
    put("Base Color", (*base, 1.0))
    put("Metallic", metallic)
    put("Roughness", rough)
    put("IOR", ior)
    put("Alpha", alpha)
    put("Transmission Weight", transmission)
    if b.inputs.get("Transmission") is not None:
        b.inputs["Transmission"].default_value = transmission
    put("Coat Weight", coat)
    put("Anisotropic", aniso)
    if emission is not None:
        put("Emission Color", (*emission, 1.0))
        put("Emission Strength", emission_strength)
    return m

# A materials — deliberately simple / uniform
A = {}
A['paint'] = base_mat("A_PaintedSteel", (0.16, 0.20, 0.25), 0.20, 0.50)
A['dark'] = base_mat("A_DarkMetal", (0.045, 0.055, 0.065), 0.45, 0.45)
A['bare'] = base_mat("A_BareMetal", (0.42, 0.45, 0.48), 0.75, 0.34)
A['rubber'] = base_mat("A_Rubber", (0.012, 0.014, 0.016), 0.0, 0.88)
A['concrete'] = base_mat("A_Concrete", (0.12, 0.13, 0.14), 0.0, 0.82)
A['warning'] = base_mat("A_Warning", (0.55, 0.36, 0.025), 0.0, 0.50)
A['glass'] = base_mat("A_Glass", (0.25, 0.36, 0.38), 0.0, 0.16, transmission=0.30, ior=1.45)
A['warm'] = base_mat("A_EmissiveWarm", (0.02, 0.01, 0.005), 0.0, 0.5,
                     emission=(1.0, 0.48, 0.16), emission_strength=4.0)
A['cool'] = base_mat("A_EmissiveCool", (0.02, 0.02, 0.02), 0.0, 0.5,
                     emission=(0.55, 0.80, 1.0), emission_strength=3.0)
A['screen'] = base_mat("A_Screen", (0.02, 0.05, 0.06), 0.1, 0.25,
                       emission=(0.15, 0.65, 0.85), emission_strength=0.5)
A['seam'] = base_mat("A_SeamGlow", (0.02, 0.01, 0.005), 0.0, 0.5,
                     emission=(1.0, 0.55, 0.24), emission_strength=1.0)
A['red'] = base_mat("A_RedLamp", (0.05, 0.005, 0.003), 0.0, 0.4,
                    emission=(1.0, 0.05, 0.02), emission_strength=10.0)
A['green'] = base_mat("A_GreenLamp", (0.005, 0.04, 0.01), 0.0, 0.4,
                      emission=(0.05, 1.0, 0.25), emission_strength=6.0)

# C materials — procedural PBR
def pbr_node_mat(name, base_col, metallic, rough_lo, rough_hi, noise_scale=6.0,
                 bump_strength=0.20, bump_scale=18.0, aniso=0.0, coat=0.0,
                 transmission=0.0, ior=1.45, emission=None, emission_strength=0.0,
                 stretch=(1, 1, 1), grime=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    b = nodes.get("Principled BSDF")
    out = nodes.get("Material Output")

    tex = nodes.new("ShaderNodeTexCoord")
    tex.location = (-900, 200)
    mp = nodes.new("ShaderNodeMapping")
    mp.location = (-720, 200)
    mp.inputs['Scale'].default_value = stretch
    links.new(tex.outputs['Object'], mp.inputs['Vector'])

    noise = nodes.new("ShaderNodeTexNoise")
    noise.location = (-540, 260)
    noise.inputs['Scale'].default_value = noise_scale
    noise.inputs['Detail'].default_value = 8.0
    noise.inputs['Roughness'].default_value = 0.55
    links.new(mp.outputs['Vector'], noise.inputs['Vector'])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (-320, 260)
    ramp.color_ramp.elements[0].position = 0.30
    ramp.color_ramp.elements[0].color = (*[v * 0.82 for v in base_col], 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (*[min(1.0, v * 1.10 + 0.01) for v in base_col], 1.0)
    links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], b.inputs['Base Color'])

    # roughness variation
    rmap = nodes.new("ShaderNodeMapRange")
    rmap.location = (-320, 60)
    rmap.inputs['From Min'].default_value = 0.0
    rmap.inputs['From Max'].default_value = 1.0
    rmap.inputs['To Min'].default_value = rough_lo
    rmap.inputs['To Max'].default_value = rough_hi
    links.new(noise.outputs['Fac'], rmap.inputs['Value'])
    links.new(rmap.outputs['Result'], b.inputs['Roughness'])

    # bump: micro surface
    bnoise = nodes.new("ShaderNodeTexNoise")
    bnoise.location = (-540, -220)
    bnoise.inputs['Scale'].default_value = bump_scale
    bnoise.inputs['Detail'].default_value = 10.0
    bnoise.inputs['Roughness'].default_value = 0.6
    links.new(mp.outputs['Vector'], bnoise.inputs['Vector'])
    bump = nodes.new("ShaderNodeBump")
    bump.location = (-320, -220)
    bump.inputs['Strength'].default_value = bump_strength
    bump.inputs['Distance'].default_value = 0.015
    links.new(bnoise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], b.inputs['Normal'])

    b.inputs['Metallic'].default_value = metallic
    if b.inputs.get('Anisotropic') is not None:
        b.inputs['Anisotropic'].default_value = aniso
    if b.inputs.get('Coat Weight') is not None:
        b.inputs['Coat Weight'].default_value = coat
    if b.inputs.get('Coat Roughness') is not None:
        b.inputs['Coat Roughness'].default_value = 0.12
    if b.inputs.get('IOR') is not None:
        b.inputs['IOR'].default_value = ior
    if transmission:
        for key in ('Transmission Weight', 'Transmission'):
            if b.inputs.get(key) is not None:
                b.inputs[key].default_value = transmission

    if grime > 0:
        gnoise = nodes.new("ShaderNodeTexNoise")
        gnoise.location = (-540, 500)
        gnoise.inputs['Scale'].default_value = 2.2
        gnoise.inputs['Detail'].default_value = 6.0
        links.new(mp.outputs['Vector'], gnoise.inputs['Vector'])
        mix = nodes.new("ShaderNodeMixRGB")
        mix.location = (-120, 260)
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Fac'].default_value = grime
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        mix.inputs['Color2'].default_value = (0.060, 0.062, 0.058, 1.0)
        links.new(mix.outputs['Color'], b.inputs['Base Color'])

    if emission is not None:
        for key in ('Emission Color', 'Emission'):
            if b.inputs.get(key) is not None:
                b.inputs[key].default_value = (*emission, 1.0)
        if b.inputs.get('Emission Strength') is not None:
            b.inputs['Emission Strength'].default_value = emission_strength

    return m

C = {}
C['paint'] = pbr_node_mat("C_PaintedSteel", (0.100, 0.130, 0.160), 0.05, 0.32, 0.46,
                          noise_scale=5.5, bump_strength=0.06, bump_scale=50, coat=0.20, grime=0.15)
C['dark'] = pbr_node_mat("C_DarkMetal", (0.055, 0.060, 0.065), 0.80, 0.26, 0.38,
                         noise_scale=8, bump_strength=0.10, bump_scale=60, aniso=0.15, grime=0.08)
C['bare'] = pbr_node_mat("C_BareMetal", (0.48, 0.50, 0.53), 1.0, 0.18, 0.30,
                         noise_scale=7, bump_strength=0.10, bump_scale=50,
                         stretch=(40, 1, 1), aniso=0.50, grime=0.08)
C['rubber'] = pbr_node_mat("C_Rubber", (0.010, 0.011, 0.012), 0.0, 0.72, 0.88,
                           noise_scale=12, bump_strength=0.18, bump_scale=60)
C['concrete'] = pbr_node_mat("C_Concrete", (0.115, 0.122, 0.128), 0.0, 0.72, 0.90,
                             noise_scale=4.5, bump_strength=0.18, bump_scale=30, grime=0.25)
C['warning'] = pbr_node_mat("C_WarningPaint", (0.62, 0.40, 0.02), 0.05, 0.38, 0.52,
                            noise_scale=6, bump_strength=0.06, bump_scale=35, grime=0.0)
# warning stripes via wave texture, override base color link
m = C['warning']
nt = m.node_tree; nodes = nt.nodes; links = nt.links
b = nodes.get("Principled BSDF")
wave = nodes.new("ShaderNodeTexWave")
wave.location = (-560, 420)
wave.wave_type = 'BANDS'
wave.bands_direction = 'X'
wave.inputs['Scale'].default_value = 2.0
wave.inputs['Distortion'].default_value = 0.1
wave.inputs['Detail'].default_value = 1.0
ramp2 = nodes.new("ShaderNodeValToRGB")
ramp2.location = (-320, 420)
ramp2.color_ramp.interpolation = 'CONSTANT'
ramp2.color_ramp.elements[0].position = 0.0
ramp2.color_ramp.elements[0].color = (0.62, 0.40, 0.02, 1.0)
ramp2.color_ramp.elements[1].position = 0.48
ramp2.color_ramp.elements[1].color = (0.62, 0.40, 0.02, 1.0)
e = ramp2.color_ramp.elements.new(0.52)
e.color = (0.018, 0.018, 0.018, 1.0)
e2 = ramp2.color_ramp.elements.new(0.98)
e2.color = (0.018, 0.018, 0.018, 1.0)
last = ramp2.color_ramp.elements[-1]
last.position = 1.0
last.color = (0.018, 0.018, 0.018, 1.0)
mp = nodes.new("ShaderNodeMapping")
mp.location = (-760, 420)
mp.inputs['Scale'].default_value = (1, 1, 1)
mp.inputs['Rotation'].default_value = (0, 0, math.radians(45))
tco = nodes.new("ShaderNodeTexCoord")
tco.location = (-940, 420)
links.new(tco.outputs['Object'], mp.inputs['Vector'])
links.new(mp.outputs['Vector'], wave.inputs['Vector'])
links.new(wave.outputs['Color'], ramp2.inputs['Fac'])
links.new(ramp2.outputs['Color'], b.inputs['Base Color'])

C['glass'] = pbr_node_mat("C_Glass", (0.60, 0.72, 0.72), 0.0, 0.03, 0.07,
                          noise_scale=9, bump_strength=0.03, bump_scale=60,
                          transmission=0.55, ior=1.45, coat=0.2)
# thickness for glass
if hasattr(C['glass'], 'thickness'):
    C['glass'].thickness = 0.03
C['warm'] = pbr_node_mat("C_EmissiveWarm", (0.02, 0.01, 0.005), 0.0, 0.45, 0.55,
                         emission=(1.0, 0.46, 0.14), emission_strength=5.0)
# radial falloff on the porthole glow so it reads as depth, not a flat lamp
ntw = C['warm'].node_tree
bw = ntw.nodes.get("Principled BSDF")
tw = ntw.nodes.new("ShaderNodeTexCoord"); tw.location = (-760, -420)
mw = ntw.nodes.new("ShaderNodeMapping"); mw.location = (-580, -420)
mw.inputs['Scale'].default_value = (1.7, 1.7, 1.7)
ntw.links.new(tw.outputs['Object'], mw.inputs['Vector'])
gw = ntw.nodes.new("ShaderNodeTexGradient"); gw.location = (-400, -420)
gw.gradient_type = 'SPHERICAL'
ntw.links.new(mw.outputs['Vector'], gw.inputs['Vector'])
rw = ntw.nodes.new("ShaderNodeValToRGB"); rw.location = (-220, -420)
rw.color_ramp.elements[0].position = 0.0
rw.color_ramp.elements[0].color = (1.0, 0.62, 0.26, 1.0)
rw.color_ramp.elements[1].position = 0.58
rw.color_ramp.elements[1].color = (0.50, 0.13, 0.03, 1.0)
e = rw.color_ramp.elements.new(1.0)
e.color = (0.02, 0.005, 0.001, 1.0)
ntw.links.new(gw.outputs['Fac'], rw.inputs['Fac'])
if bw.inputs.get('Emission Color') is not None:
    ntw.links.new(rw.outputs['Color'], bw.inputs['Emission Color'])
C['cool'] = pbr_node_mat("C_EmissiveCool", (0.02, 0.02, 0.02), 0.0, 0.45, 0.55,
                         emission=(0.56, 0.82, 1.0), emission_strength=2.2)
C['screen'] = pbr_node_mat("C_Screen", (0.01, 0.03, 0.04), 0.2, 0.18, 0.25,
                           emission=(0.12, 0.62, 0.85), emission_strength=0.4)
C['seam'] = pbr_node_mat("C_SeamGlow", (0.02, 0.01, 0.005), 0.0, 0.45, 0.55,
                         emission=(1.0, 0.55, 0.24), emission_strength=1.1)
C['red'] = pbr_node_mat("C_RedLamp", (0.04, 0.004, 0.002), 0.0, 0.30, 0.42,
                        emission=(1.0, 0.035, 0.012), emission_strength=12.0)
C['green'] = pbr_node_mat("C_GreenLamp", (0.004, 0.03, 0.008), 0.0, 0.30, 0.42,
                          emission=(0.04, 1.0, 0.20), emission_strength=7.0)

# ---------------------------------------------------------------- collections
def new_col(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(c)
    return c

COL_ENV = new_col("ENV_Geometry")
COL_DOOR = new_col("Door_Geometry")
COL_PROPS = new_col("Props_Geometry")
COL_LIGHT_A = new_col("Lights_A")
COL_LIGHT_B = new_col("Lights_B")

# ---------------------------------------------------------------- environment
# floor / walls / ceiling
cube("Floor", (0, -5.5, -0.10), (6.2, 11.0, 0.20), A['concrete'], bev=0.01)
cube("Wall_L", (-3.15, -5.5, 2.25), (0.30, 11.0, 4.50), A['concrete'], bev=0.01)
cube("Wall_R", (3.15, -5.5, 2.25), (0.30, 11.0, 4.50), A['concrete'], bev=0.01)
cube("Ceiling", (0, -5.5, 4.55), (6.30, 11.0, 0.20), A['concrete'], bev=0.01)
cube("BackWall", (0, -11.0, 2.25), (6.30, 0.30, 4.50), A['concrete'], bev=0.01)

# door wall (four pieces around the opening 3.6 x 4.0)
cube("DoorWall_L", (-3.0, 0.0, 2.5), (2.4, 0.50, 5.2), A['concrete'], bev=0.01)
cube("DoorWall_R", (3.0, 0.0, 2.5), (2.4, 0.50, 5.2), A['concrete'], bev=0.01)
cube("DoorWall_Top", (0, 0.0, 4.55), (8.4, 0.50, 1.10), A['concrete'], bev=0.01)
cube("DoorWall_Bottom", (0, 0.0, 0.10), (3.6, 0.50, 0.20), A['concrete'], bev=0.01)

# wall ribs + panels
for y in (-9.2, -7.2, -5.2, -3.2, -1.2):
    cube(f"Rib_L_{y}", (-2.96, y, 2.20), (0.16, 0.18, 4.15), A['dark'], bev=0.012)
    cube(f"Rib_R_{y}", (2.96, y, 2.20), (0.16, 0.18, 4.15), A['dark'], bev=0.012)
for i, y in enumerate((-8.2, -6.2, -4.2, -2.2)):
    cube(f"Panel_L_{i}", (-2.94, y, 2.25), (0.05, 1.75, 3.55), A['paint'], bev=0.008)
    cube(f"Panel_R_{i}", (2.94, y, 2.25), (0.05, 1.75, 3.55), A['paint'], bev=0.008)
    # sparse bolts on panels
    for z in (0.75, 3.60):
        cyl(f"PanelBoltL_{i}_{z}", (-2.90, y, z), 0.025, 0.03, A['bare'], rot=(0, math.radians(90), 0), verts=6)
        cyl(f"PanelBoltR_{i}_{z}", (2.90, y, z), 0.025, 0.03, A['bare'], rot=(0, math.radians(90), 0), verts=6)

# ceiling beams
for y in (-8.8, -6.8, -4.8, -2.8):
    cube(f"Beam_{y}", (0, y, 4.32), (6.15, 0.18, 0.32), A['paint'], bev=0.012)

# floor details
for i in range(7):
    cube(f"Grate_{i}", (0, -1.10 - i * 0.22, 0.025), (3.15, 0.10, 0.03), A['dark'], bev=0.004)
cube("SafetyLine", (0, -1.55, 0.03), (3.2, 0.09, 0.02), A['warning'], bev=0.004)
cube("ThresholdPlate", (0, -0.35, 0.04), (3.55, 0.55, 0.06), A['bare'], bev=0.008)
# floor plate seams
for y in (-3.0, -5.0, -7.0, -9.0):
    cube(f"FloorSeam_{y}", (0, y, 0.005), (6.0, 0.03, 0.01), A['dark'], bev=0.002)

# ---------------------------------------------------------------- door frame
# jambs / head / threshold
cube("Frame_L", (-2.02, -0.32, 2.10), (0.34, 0.78, 4.30), A['bare'], bev=0.025)
cube("Frame_R", (2.02, -0.32, 2.10), (0.34, 0.78, 4.30), A['bare'], bev=0.025)
cube("Frame_Top", (0, -0.32, 4.16), (4.40, 0.78, 0.34), A['bare'], bev=0.025)
cube("Frame_Sill", (0, -0.32, 0.18), (4.40, 0.95, 0.18), A['bare'], bev=0.02)
# inner gasket
cube("Gasket_L", (-1.79, -0.55, 2.08), (0.06, 0.05, 3.80), A['rubber'], bev=0.01)
cube("Gasket_R", (1.79, -0.55, 2.08), (0.06, 0.05, 3.80), A['rubber'], bev=0.01)
cube("Gasket_T", (0, -0.55, 3.96), (3.62, 0.05, 0.06), A['rubber'], bev=0.01)
cube("Gasket_B", (0, -0.55, 0.22), (3.62, 0.05, 0.06), A['rubber'], bev=0.01)

# frame bolts
def bolt(name, loc, mat, r=0.035):
    cyl(name, loc, r, 0.04, mat, rot=(math.radians(90), 0, 0), verts=6, bev=0.004)

for i, x in enumerate([-1.85, -1.35, -0.85, -0.35, 0.35, 0.85, 1.35, 1.85]):
    bolt(f"BoltTop_{i}", (x, -0.72, 4.00), A['bare'])
    bolt(f"BoltBot_{i}", (x, -0.72, 0.30), A['bare'])
for i, z in enumerate([0.55, 1.05, 1.55, 2.05, 2.55, 3.05, 3.55]):
    bolt(f"BoltL_{i}", (-1.85, -0.72, z), A['bare'])
    bolt(f"BoltR_{i}", (1.85, -0.72, z), A['bare'])

# ---------------------------------------------------------------- door body
cube("DoorBody", (0, -0.30, 1.98), (3.22, 0.36, 3.52), A['paint'], bev=0.045, seg=3)
# layered front plates
plates = [
    ("Plate_TL", (-0.80, -0.505, 3.06), (1.42, 0.06, 0.90), A['paint']),
    ("Plate_TR", (0.80, -0.505, 3.06), (1.42, 0.06, 0.90), A['paint']),
    ("Plate_ML", (-0.80, -0.505, 1.98), (1.42, 0.06, 0.92), A['dark']),
    ("Plate_MR", (0.80, -0.505, 1.98), (1.42, 0.06, 0.92), A['dark']),
    ("Plate_B", (0, -0.505, 0.94), (2.95, 0.06, 0.88), A['paint']),
]
for nm, loc, dims, mat in plates:
    cube(nm, loc, dims, mat, bev=0.018, seg=2)
# vertical / horizontal ribs (vertical rib split around the porthole)
cube("Rib_H1", (0, -0.56, 1.38), (3.10, 0.08, 0.12), A['bare'], bev=0.010)
cube("Rib_H2", (0, -0.56, 2.30), (3.10, 0.08, 0.12), A['bare'], bev=0.010)
# warning stripe
cube("DoorWarning", (0, -0.575, 0.55), (2.90, 0.02, 0.24), A['warning'], bev=0.004)

# central locking hub
cyl("Hub_Outer", (0, -0.62, 1.98), 0.31, 0.16, A['bare'], rot=(math.radians(90), 0, 0), smooth=True)
cyl("Hub_Inner", (0, -0.72, 1.98), 0.19, 0.12, A['dark'], rot=(math.radians(90), 0, 0), smooth=True)
cyl("Hub_Center", (0, -0.79, 1.98), 0.075, 0.06, A['bare'], rot=(math.radians(90), 0, 0), verts=6)
# spokes (4 diagonals, leaving the porthole clear)
for i in range(4):
    a = math.radians(45 + 90 * i)
    x = math.sin(a) * 0.68
    z = 1.98 + math.cos(a) * 0.68
    cube(f"Spoke_{i}", (x, -0.585, z), (0.14, 0.08, 1.18), A['bare'], rot=(0, a, 0), bev=0.008)
# hydraulic bars
cyl("Bar_L", (-1.18, -0.60, 1.98), 0.07, 0.95, A['bare'], rot=(0, math.radians(90), 0), smooth=True)
cyl("Bar_R", (1.18, -0.60, 1.98), 0.07, 0.95, A['bare'], rot=(0, math.radians(90), 0), smooth=True)
cyl("Bar_B", (0, -0.60, 0.94), 0.07, 0.95, A['bare'], rot=(0, 0, 0), smooth=True)
# bar housings
for i, (loc, rot) in enumerate([
    ((-1.55, -0.60, 1.98), (0, math.radians(90), 0)),
    ((1.55, -0.60, 1.98), (0, math.radians(90), 0)),
    ((0, -0.60, 0.58), (0, 0, 0)),
]):
    cyl(f"BarHousing_{i}", loc, 0.13, 0.34, A['dark'], rot=rot, smooth=True)
# locking pins on frame
for i, (loc, rot) in enumerate([
    ((-1.80, -0.55, 1.98), (0, math.radians(90), 0)),
    ((1.80, -0.55, 1.98), (0, math.radians(90), 0)),
    ((0, -0.55, 3.95), (0, 0, 0)),
    ((0, -0.55, 0.25), (0, 0, 0)),
]):
    cyl(f"LockPin_{i}", loc, 0.11, 0.20, A['bare'], rot=rot, verts=12, smooth=True)

# hinges (right side)
for i, z in enumerate((0.62, 1.98, 3.34)):
    cube(f"HingeBlock_{i}", (1.68, -0.42, z), (0.28, 0.30, 0.55), A['dark'], bev=0.02)
    cyl(f"HingePin_{i}", (1.82, -0.42, z), 0.085, 0.78, A['bare'], rot=(0, 0, 0), smooth=True)

# porthole window
torus("WindowRing", (0, -0.62, 2.82), 0.44, 0.065, A['bare'], rot=(math.radians(90), 0, 0))
torus("WindowRingInner", (0, -0.66, 2.82), 0.385, 0.028, A['dark'], rot=(math.radians(90), 0, 0))
cyl("WindowGlass", (0, -0.61, 2.82), 0.365, 0.025, A['glass'], rot=(math.radians(90), 0, 0), smooth=True)
cyl("WindowWarm", (0, -0.57, 2.82), 0.35, 0.02, A['warm'], rot=(math.radians(90), 0, 0), smooth=True)
for i in range(8):
    a = math.radians(45 * i)
    bolt(f"WindowBolt_{i}", (math.sin(a) * 0.44, -0.70, 2.82 + math.cos(a) * 0.44), A['bare'], r=0.022)

# seam glow strips (thin emissive lines in the gasket gap)
cube("SeamGlow_L", (-1.80, -0.575, 2.08), (0.015, 0.015, 3.55), A['seam'], bev=0.002)
cube("SeamGlow_R", (1.80, -0.575, 2.08), (0.015, 0.015, 3.55), A['seam'], bev=0.002)
cube("SeamGlow_T", (0, -0.575, 3.97), (3.55, 0.015, 0.015), A['seam'], bev=0.002)
cyl("BeaconBase", (0, -0.48, 4.05), 0.13, 0.10, A['dark'], rot=(math.radians(90), 0, 0), smooth=True)
sphere("BeaconDome", (0, -0.56, 4.05), 0.115, A['red'], scale=(1, 0.55, 1))
cyl("BeaconGlow", (0, -0.56, 4.05), 0.07, 0.02, A['red'], rot=(math.radians(90), 0, 0), smooth=True)
# green status panel
cube("StatusPanel", (1.52, -0.55, 3.58), (0.07, 0.03, 0.22), A['green'], bev=0.004)
cube("StatusHousing", (1.52, -0.53, 3.58), (0.13, 0.06, 0.30), A['dark'], bev=0.006)

# wall conduits around door
cyl("Conduit_L", (-2.55, -0.20, 2.20), 0.055, 3.60, A['dark'], rot=(0, 0, 0), smooth=True)
cyl("Conduit_R", (2.55, -0.20, 2.20), 0.055, 3.60, A['dark'], rot=(0, 0, 0), smooth=True)
for z in (0.7, 1.7, 2.7, 3.7):
    cyl(f"ConduitClampL_{z}", (-2.55, -0.20, z), 0.085, 0.06, A['bare'], rot=(0, 0, 0), smooth=True)
    cyl(f"ConduitClampR_{z}", (2.55, -0.20, z), 0.085, 0.06, A['bare'], rot=(0, 0, 0), smooth=True)

# ---------------------------------------------------------------- props
# industrial ceiling lamps (2)
def ceiling_lamp(name, x, y, energy):
    cube(f"{name}_Housing", (x, y, 4.22), (1.75, 0.26, 0.12), A['dark'], bev=0.012)
    cube(f"{name}_Tube", (x, y, 4.14), (1.62, 0.09, 0.025), A['cool'], bev=0.004)
    cube(f"{name}_Diffuser", (x, y, 4.10), (1.66, 0.13, 0.015), A['cool'], bev=0.003)
    for i in range(7):
        cube(f"{name}_Cage_{i}", (x - 0.72 + i * 0.24, y, 4.03), (0.012, 0.015, 0.18), A['bare'], bev=0.002)

ceiling_lamp("Lamp_A", -1.25, -2.85, 130)
ceiling_lamp("Lamp_B", 1.25, -5.55, 110)

# left overhead pipes
for i, (r, z) in enumerate([(0.13, 3.55), (0.09, 3.90)]):
    cyl(f"Pipe_{i}", (-2.35 + i * 0.10, -5.0, z), r, 7.2, A['dark'], rot=(math.radians(90), 0, 0), smooth=True)
    for j, y in enumerate((-1.8, -3.8, -5.8, -7.8)):
        cyl(f"PipeFlange_{i}_{j}", (-2.35 + i * 0.10, y, z), r + 0.045, 0.07, A['bare'], rot=(math.radians(90), 0, 0), smooth=True)
# right cable tray + cables
cube("CableTray", (2.55, -5.4, 3.95), (0.32, 6.4, 0.06), A['dark'], bev=0.008)
for i in range(3):
    cyl(f"Cable_{i}", (2.52 + i * 0.06, -5.4, 3.99), 0.018, 6.2, A['rubber'], rot=(math.radians(90), 0, 0), smooth=True)

# control pedestal (right, midground)
cube("Pedestal", (2.05, -2.75, 0.50), (0.55, 0.42, 1.00), A['dark'], bev=0.015)
cube("PedestalTop", (2.05, -2.75, 1.04), (0.55, 0.48, 0.10), A['paint'], rot=(math.radians(-18), 0, 0), bev=0.012)
cube("PedestalScreenBezel", (2.02, -2.82, 1.075), (0.47, 0.035, 0.33), A['dark'], rot=(math.radians(-18), 0, 0), bev=0.006)
cube("PedestalScreen", (2.02, -2.82, 1.105), (0.40, 0.020, 0.26), A['dark'], rot=(math.radians(-18), 0, 0), bev=0.004)
cube("PedestalScreenFace", (2.02, -2.798, 1.105), (0.375, 0.0015, 0.235), A['screen'], rot=(math.radians(-18), 0, 0), bev=0.001)
for i, (dx, dy) in enumerate([(-0.15, 0.04), (-0.02, 0.04), (0.11, 0.04)]):
    cube(f"PedestalButton_{i}", (2.05 + dx, -2.86, 0.98 + dy), (0.06, 0.03, 0.04), A['bare'], bev=0.004)

# foreground vertical pipe (left edge, out of focus)
cyl("ForegroundPipe", (-2.62, -6.55, 2.20), 0.17, 4.05, A['dark'], rot=(0, 0, 0), smooth=True)
cyl("ForegroundPipeFlange", (-2.62, -6.55, 1.25), 0.21, 0.10, A['bare'], rot=(0, 0, 0), smooth=True)
# foreground right conduit
cyl("ForegroundConduit", (2.72, -5.95, 2.25), 0.075, 4.00, A['dark'], rot=(0, 0, 0), smooth=True)
# foreground floor cable (adds a near layer, out of focus)
cyl("ForegroundCable", (-0.9, -8.20, 0.07), 0.045, 4.20, A['rubber'], rot=(0, math.radians(90), 0), smooth=True)

# wall vent (right, near door)
for i in range(6):
    cube(f"VentSlat_{i}", (2.86, -1.35, 2.55 + i * 0.075), (0.04, 0.42, 0.025), A['dark'], bev=0.003)
cube("VentFrame", (2.88, -1.35, 2.90), (0.03, 0.52, 0.55), A['bare'], bev=0.006)

# ---------------------------------------------------------------- camera
cam_data = bpy.data.cameras.new("Camera")
cam_data.lens = 35
cam_data.sensor_width = 36
cam_data.sensor_fit = 'HORIZONTAL'
cam_data.clip_start = 0.1
cam_data.clip_end = 100
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = (1.35, -9.00, 1.55)

target = bpy.data.objects.new("CameraTarget", None)
scene.collection.objects.link(target)
target.location = (0.55, -0.15, 1.98)
tr = cam.constraints.new('TRACK_TO')
tr.target = target
tr.track_axis = 'TRACK_NEGATIVE_Z'
tr.up_axis = 'UP_Y'

cam_data.dof.use_dof = True
cam_data.dof.focus_object = target
cam_data.dof.aperture_fstop = 2.8
cam_data.dof.aperture_blades = 6
cam_data.dof.aperture_ratio = 1.0

# ---------------------------------------------------------------- worlds
def make_world(name, color, strength, volume_density=0.0):
    w = bpy.data.worlds.new(name)
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes.get("Background")
    bg.inputs[0].default_value = (*color, 1.0)
    bg.inputs[1].default_value = strength
    if volume_density > 0 and nt.nodes.get("World Output"):
        vol = nt.nodes.new("ShaderNodeVolumeScatter")
        vol.inputs['Density'].default_value = volume_density
        vol.inputs['Anisotropy'].default_value = 0.2
        nt.links.new(vol.outputs['Volume'], nt.nodes['World Output'].inputs['Volume'])
    return w

world_A = make_world("World_A_Uniform", (0.055, 0.062, 0.070), 0.40, 0.0)
world_B = make_world("World_B_Night", (0.006, 0.012, 0.022), 0.06, 0.0)

# ---------------------------------------------------------------- lights
def area_light(name, loc, target_pt, sx, sy, energy, color, col, shadow=True, spread=None):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size = sx
    ld.size_y = sy
    ld.energy = energy
    ld.color = color
    ld.use_shadow = shadow
    if spread is not None and hasattr(ld, 'spread'):
        ld.spread = spread
    o = bpy.data.objects.new(name, ld)
    col.objects.link(o)
    o.location = loc
    look_at(o, target_pt)
    return o

def point_light(name, loc, energy, color, radius, col, shadow=True):
    ld = bpy.data.lights.new(name, 'POINT')
    ld.energy = energy
    ld.color = color
    ld.shadow_soft_size = radius
    ld.use_shadow = shadow
    o = bpy.data.objects.new(name, ld)
    col.objects.link(o)
    o.location = loc
    return o

# A: uniform, front-lit, no shadows
area_light("A_Key_Soft", (-1.2, -4.2, 4.8), (0, -0.3, 1.9), 7.0, 5.0, 700, (0.86, 0.90, 0.96), COL_LIGHT_A, shadow=False, spread=math.radians(120))
area_light("A_Fill_Soft", (3.4, -2.0, 3.0), (0, -0.3, 1.8), 3.5, 3.5, 260, (0.72, 0.82, 0.92), COL_LIGHT_A, shadow=False, spread=math.radians(120))

# B: motivated night lighting
area_light("B_Key", (-2.9, -2.1, 5.35), (0.0, -0.4, 1.9), 3.6, 2.2, 800, (0.62, 0.72, 0.90), COL_LIGHT_B, shadow=True)
area_light("B_Fill", (3.5, -1.4, 3.7), (0.0, -0.4, 1.9), 2.4, 2.4, 360, (0.45, 0.58, 0.75), COL_LIGHT_B, shadow=True)
area_light("B_FrontFill", (0.4, -4.8, 3.2), (0.55, -0.2, 1.95), 3.0, 2.4, 110, (0.38, 0.50, 0.65), COL_LIGHT_B, shadow=False)
area_light("B_Rim", (2.35, -0.8, 3.9), (1.6, -0.5, 2.6), 0.35, 2.8, 320, (0.58, 0.80, 1.0), COL_LIGHT_B, shadow=True)
area_light("B_Practical_A", (-1.25, -2.85, 4.03), (-1.25, -2.85, 0.0), 1.55, 0.10, 160, (0.84, 0.91, 1.0), COL_LIGHT_B, shadow=True, spread=math.radians(110))
area_light("B_Practical_B", (1.25, -5.55, 4.03), (1.25, -5.55, 0.0), 1.55, 0.10, 120, (0.84, 0.91, 1.0), COL_LIGHT_B, shadow=True, spread=math.radians(110))
# door seam: emissive strips only, plus a tiny warm bounce
area_light("B_WindowWarm", (0, 0.30, 2.82), (0, -1.0, 2.82), 0.70, 0.70, 45, (1.0, 0.36, 0.10), COL_LIGHT_B, shadow=False)
# screen practical removed: emissive screen alone is enough and avoids a white specular bar
# area_light("B_Screen", (2.02, -3.15, 1.12), (1.95, -2.45, 1.18), 0.42, 0.26, 2, (0.15, 0.65, 0.95), COL_LIGHT_B, shadow=False)
area_light("B_WindowGlint", (-1.9, -5.2, 3.7), (0, -0.6, 2.82), 0.55, 0.35, 25, (0.60, 0.78, 1.0), COL_LIGHT_B, shadow=False)
point_light("B_WindowInner", (0, -0.68, 2.82), 2.5, (1.0, 0.30, 0.08), 0.18, COL_LIGHT_B, shadow=False)
point_light("B_DoorBounce", (0, -0.85, 2.00), 2.0, (1.0, 0.45, 0.15), 0.30, COL_LIGHT_B, shadow=False)
point_light("B_Beacon", (0, -0.72, 4.02), 4.0, (1.0, 0.08, 0.03), 0.12, COL_LIGHT_B, shadow=False)
point_light("B_StatusGreen", (1.52, -0.70, 3.58), 1.5, (0.10, 0.95, 0.22), 0.08, COL_LIGHT_B, shadow=False)

# hide B for A state
COL_LIGHT_B.hide_render = True
COL_LIGHT_B.hide_viewport = True
COL_LIGHT_A.hide_render = False
COL_LIGHT_A.hide_viewport = False
scene.world = world_A

# ---------------------------------------------------------------- compositor (subtle glare, same for all)
scene.use_nodes = True
nt = scene.node_tree
nt.nodes.clear()
rl = nt.nodes.new("CompositorNodeRLayers")
gl = nt.nodes.new("CompositorNodeGlare")
gl.glare_type = 'FOG_GLOW'
gl.quality = 'HIGH'
gl.threshold = 1.0
gl.size = 7
try:
    gl.mix = -0.82
except Exception:
    pass
comp = nt.nodes.new("CompositorNodeComposite")
nt.links.new(rl.outputs['Image'], gl.inputs['Image'])
nt.links.new(gl.outputs['Image'], comp.inputs['Image'])

# ---------------------------------------------------------------- animation camera (for C)
cam.keyframe_insert(data_path="location", frame=1)
cam.location = (1.25, -8.60, 1.62)
cam.keyframe_insert(data_path="location", frame=360)
if cam.animation_data and cam.animation_data.action:
    for fc in cam.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'

# ---------------------------------------------------------------- save states
def replace_materials(mapping):
    for o in bpy.data.objects:
        if not o.data or not hasattr(o.data, 'materials'):
            continue
        for slot in o.material_slots:
            if slot.material and slot.material.name in mapping:
                slot.material = bpy.data.materials[mapping[slot.material.name]]

mapping = {
    "A_PaintedSteel": "C_PaintedSteel",
    "A_DarkMetal": "C_DarkMetal",
    "A_BareMetal": "C_BareMetal",
    "A_Rubber": "C_Rubber",
    "A_Concrete": "C_Concrete",
    "A_Warning": "C_WarningPaint",
    "A_Glass": "C_Glass",
    "A_EmissiveWarm": "C_EmissiveWarm",
    "A_EmissiveCool": "C_EmissiveCool",
    "A_SeamGlow": "C_SeamGlow",
    "A_Screen": "C_Screen",
    "A_RedLamp": "C_RedLamp",
    "A_GreenLamp": "C_GreenLamp",
}

states = {}

def save_state(name, world, lights_a, lights_b, do_materials):
    scene.world = world
    COL_LIGHT_A.hide_render = not lights_a
    COL_LIGHT_A.hide_viewport = not lights_a
    COL_LIGHT_B.hide_render = not lights_b
    COL_LIGHT_B.hide_viewport = not lights_b
    if do_materials:
        replace_materials(mapping)
    path = os.path.join(BLENDS, f"airlock_{name}.blend")
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
    states[name] = path
    print("SAVED", path)

# A state: A materials + A lights
save_state("A_baseline", world_A, True, False, False)
# B state: A materials + B lights
save_state("B_lighting", world_B, False, True, False)
# C state: C materials + B lights
save_state("C_pbr", world_B, False, True, True)

# ---------------------------------------------------------------- manifest
def light_info(col):
    out = []
    for o in col.objects:
        if o.type != 'LIGHT':
            continue
        ld = o.data
        out.append({
            "name": o.name, "type": ld.type,
            "location": [round(v, 3) for v in o.location],
            "rotation": [round(v, 4) for v in o.rotation_euler],
            "energy": round(ld.energy, 2),
            "color": [round(v, 3) for v in ld.color],
            "size": round(ld.size, 3) if hasattr(ld, 'size') else None,
            "size_y": round(ld.size_y, 3) if hasattr(ld, 'size_y') else None,
            "use_shadow": ld.use_shadow,
        })
    return out

manifest = {
    "scene": "CinematicAirlock01",
    "render": {
        "engine": scene.render.engine, "resolution": [1920, 1080], "fps": 24,
        "frames": 360, "color_management": scene.view_settings.view_transform,
        "look": scene.view_settings.look, "exposure": scene.view_settings.exposure,
        "taa_render_samples": scene.eevee.taa_render_samples,
    },
    "camera": {
        "lens_mm": cam_data.lens, "sensor_width_mm": cam_data.sensor_width,
        "location_start": [1.35, -9.00, 1.55], "location_end": [1.25, -8.60, 1.62],
        "target": [0.55, -0.15, 1.98], "fstop": cam_data.dof.aperture_fstop,
    },
    "lights_A": light_info(COL_LIGHT_A),
    "lights_B": light_info(COL_LIGHT_B),
    "materials_A": [m.name for m in A.values()],
    "materials_C": [m.name for m in C.values()],
}
with open(os.path.join(ROOT, "docs", "scene_manifest.json"), "w", encoding="utf-8") as f:
    json.dump(manifest, f, ensure_ascii=False, indent=2)

print("DONE. States:", json.dumps(states, indent=1))
