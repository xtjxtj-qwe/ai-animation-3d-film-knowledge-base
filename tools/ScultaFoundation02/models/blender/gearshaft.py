"""TASK-SCULTA-02 Object B: gear shaft assembly, Blender 4.5 Python reference model.
Shaft axis = X. Shaft: journals D15x15 both ends, main D20x90, locating collar D24x12.
Spur gear: m=2, z=30, pressure_angle=20 deg, width=12, bore D20, true involute-derived tooth outline.
Retaining ring: OD30, ID15, thickness 4 at right shaft end.
Internal meter units; dimensions converted mm -> m.
"""
import bpy
import bmesh
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bl_common as C

MM = C.MM
out_dir, prefix = C.parse_out_dir()
C.reset_scene()
mat = C.make_material()


def build_stepped_shaft():
    # (x_mm, radius_mm) rings along X; duplicate x with different radius forms flat shoulders.
    profile = [
        (-60.0, 7.5), (-45.0, 7.5), (-45.0, 10.0), (-6.0, 10.0), (-6.0, 12.0),
        (6.0, 12.0), (6.0, 10.0), (45.0, 10.0), (45.0, 7.5), (60.0, 7.5),
    ]
    segs = 64
    verts = []
    rings = []
    for x_mm, r_mm in profile:
        ring = []
        for k in range(segs):
            a = 2 * math.pi * k / segs
            ring.append(len(verts))
            verts.append((x_mm * MM, r_mm * MM * math.cos(a), r_mm * MM * math.sin(a)))
        rings.append(ring)
    faces = []
    for ri in range(len(rings) - 1):
        a = rings[ri]; b = rings[ri + 1]
        for k in range(segs):
            k2 = (k + 1) % segs
            faces.append((a[k], a[k2], b[k2], b[k]))
    # end caps (centres)
    c0 = len(verts); verts.append((profile[0][0] * MM, 0, 0))
    c1 = len(verts); verts.append((profile[-1][0] * MM, 0, 0))
    for k in range(segs):
        k2 = (k + 1) % segs
        faces.append((c0, rings[0][k2], rings[0][k]))
        faces.append((c1, rings[-1][k], rings[-1][k2]))
    mesh = bpy.data.meshes.new('shaft_mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new('shaft', mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    C.recalc_normals(obj)
    obj.select_set(False)
    return obj


def build_involute_gear():
    z = 30
    m_scale = 2.0  # mm
    alpha_p = math.radians(20.0)
    r_pitch = m_scale * z / 2.0  # 30 mm
    r_tip = r_pitch + m_scale  # 32 mm
    r_root = r_pitch - 1.25 * m_scale  # 27.5 mm
    r_base = r_pitch * math.cos(alpha_p)  # 28.19 mm
    inv_p = math.tan(alpha_p) - alpha_p

    def inv(a):
        return math.tan(a) - a

    def half_angle(r):
        if r <= r_base:
            return math.pi / (2.0 * z) + inv_p
        a = math.acos(min(1.0, r_base / r))
        return math.pi / (2.0 * z) + inv_p - inv(a)

    # Involute sample radii between base and tip (mm)
    flank_r = [r_base]
    for frac in (0.25, 0.5, 0.75, 1.0):
        flank_r.append(r_base + frac * (r_tip - r_base))
    # Build 2D closed outline counter-clockwise per tooth
    pts = []
    pitch_ang = 2.0 * math.pi / z
    for i in range(z):
        c = i * pitch_ang
        # root left (slightly wider angular offset than base so outer & inner rings stay unique)
        root_half = half_angle(r_base) + 0.02
        pts.append((r_root, c - root_half))
        for r in flank_r:
            pts.append((r, c - half_angle(r)))
        # tip arc midpoint
        pts.append((r_tip, c))
        # down right flank
        for r in reversed(flank_r):
            pts.append((r, c + half_angle(r)))
        pts.append((r_root, c + root_half))
        # root valley midpoint to next tooth
        pts.append((r_root, c + pitch_ang / 2.0))

    width = 12.0 * MM
    x0 = -width / 2.0
    x1 = width / 2.0
    bore_r = 10.0 * MM
    n = len(pts)
    verts = []
    # outer front/back, inner front/back (same angular samples as outer profile)
    for r_mm, th in pts:
        verts.append((x0, r_mm * MM * math.cos(th), r_mm * MM * math.sin(th)))
    for r_mm, th in pts:
        verts.append((x1, r_mm * MM * math.cos(th), r_mm * MM * math.sin(th)))
    for r_mm, th in pts:
        verts.append((x0, bore_r * math.cos(th), bore_r * math.sin(th)))
    for r_mm, th in pts:
        verts.append((x1, bore_r * math.cos(th), bore_r * math.sin(th)))
    faces = []
    fo = 0; bo = n; fi = 2 * n; bi = 3 * n
    for i in range(n):
        j = (i + 1) % n
        faces.append((fo + i, fo + j, bo + j, bo + i))  # outer tooth side wall
        faces.append((fi + i, bi + i, bi + j, fi + j))  # inner bore wall
        faces.append((fo + i, fi + i, fi + j, fo + j))  # front annulus (x0)
        faces.append((bo + i, bo + j, bi + j, bi + i))  # back annulus (x1)
    mesh = bpy.data.meshes.new('gear_mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    gear = bpy.data.objects.new('gear', mesh)
    bpy.context.collection.objects.link(gear)
    # consistent outward normals via bmesh (no boolean needed; bore built directly)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    gear.select_set(False)
    # Move to assembly position x in [6,18] mm -> center x=12 mm
    gear.location = (12 * MM, 0, 0)
    return gear


shaft = build_stepped_shaft()
gear = build_involute_gear()

# Retaining ring OD30 / ID15 / width 4, axis X, at x in [56,60] mm
ring = C.add_cylinder('ring', 15 * MM, 4 * MM, axis='X', vertices=64)
C.boolean(ring, C.add_cylinder('cut_ring_bore', 7.5 * MM, 16 * MM, axis='X', vertices=64), 'DIFFERENCE')
C.recalc_normals(ring)
ring.location = (58 * MM, 0, 0)

for obj in (shaft, gear, ring):
    C.assign_material(obj, mat)
    C.report_object(obj)

C.export_outputs([shaft, gear, ring], out_dir, prefix)
print('[BLENDER_MODEL] exported', prefix, 'objects=3')