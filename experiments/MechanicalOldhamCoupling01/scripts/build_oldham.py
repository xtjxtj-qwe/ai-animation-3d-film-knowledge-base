"""Build and render the Oldham coupling (C group, offset 10 mm for legibility).

Shafts run along X; the mechanism works in the Y-Z plane.  The floating disc
spins once per input turn while its centre orbits twice per turn -- that is the
signature of an Oldham coupling and the thing to look at in the sample.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

EXP = Path(__file__).resolve().parents[1]
REPO = EXP.parents[1]
sys.path.insert(0, str(REPO))

from experiments.MechanicalOldhamCoupling01.reusable.oldham_geometry import OldhamSpec  # noqa: E402
from experiments.MechanicalOldhamCoupling01.reusable.oldham_motion import OldhamCoupling  # noqa: E402

SPEC = OldhamSpec(offset_m=0.010, disc_radius_m=0.048, disc_thickness_m=0.012,
                  tongue_width_m=0.014, tongue_thickness_m=0.006,
                  jaw_radius_m=0.060, jaw_thickness_m=0.010,
                  slot_clearance_m=0.0008, shaft_radius_m=0.013,
                  shaft_length_m=0.130)
COUP = OldhamCoupling(SPEC)
FPS = 24
FRAMES = 108
TURNS = 2.0

# x layering.  The 3 mm air gap on each side of the disc is an intentional
# teaching-model exaggeration (see implementation guide) so the gold plate is
# visible from a 3/4 camera; the kinematic contact still happens in the slots.
X_IN_HUB = (-0.0265, -0.0215)
X_IN_SLAB = (-0.0215, -0.0095)
X_DISC = (-0.0060, 0.0060)
X_OUT_SLAB = (0.0095, 0.0215)
X_OUT_HUB = (0.0215, 0.0265)
X_TONGUE_IN = (-0.0180, -0.0062)
X_TONGUE_OUT = (0.0062, 0.0180)


def material(name, color, metallic=0.0, rough=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    mat.diffuse_color = (*color, 1.0)
    return mat


def mesh_object(name, parts, mat, smooth=False):
    verts, faces = [], []
    for v, f in parts:
        base = len(verts)
        verts.extend(v)
        faces.extend(tuple(i + base for i in face) for face in f)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    return obj


def cyl_x(radius, x0, x1, segments=28):
    verts = []
    for x in (x0, x1):
        for i in range(segments):
            a = 2.0 * math.pi * i / segments
            verts.append((x, radius * math.cos(a), radius * math.sin(a)))
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j))
        faces.append((i, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(range(segments, 2 * segments)))
    return verts, faces


def prism_x(points, x0, x1):
    """Extrude a convex polygon given in the (y, z) plane along X."""
    n = len(points)
    verts = [(x0, y, z) for y, z in points] + [(x1, y, z) for y, z in points]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    faces.append(tuple(range(n - 1, -1, -1)))
    faces.append(tuple(range(n, 2 * n)))
    return verts, faces


def slotted_disc_profile(radius, wall, sign):
    """Half of a disc with a chord slot removed: |z| > wall inside radius."""
    import math as _m
    y_edge = _m.sqrt(max(radius * radius - wall * wall, 0.0))
    a0 = _m.atan2(wall, y_edge)
    steps = 18
    pts = [(-y_edge, sign * wall), (y_edge, sign * wall)]
    if sign > 0:
        a_start, a_end = a0, _m.pi - a0
    else:
        a_start, a_end = -a0, -( _m.pi - a0)
    for i in range(1, steps + 1):
        a = a_start + (a_end - a_start) * i / steps
        pts.append((radius * _m.cos(a), radius * _m.sin(a)))
    return pts


def box(x0, x1, y0, y1, z0, z1):
    verts = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
             (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return verts, faces


def empty(name, loc=(0.0, 0.0, 0.0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    return obj


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    blue = material("input_blue", (0.13, 0.31, 0.62), 0.30, 0.34)
    steel = material("jaw_steel", (0.36, 0.39, 0.44), 0.55, 0.38)
    gold = material("disc_gold", (0.95, 0.60, 0.10), 0.45, 0.30)
    red = material("output_red", (0.68, 0.17, 0.13), 0.30, 0.34)
    floor_mat = material("floor", (0.062, 0.066, 0.076), 0.0, 0.85)

    bpy.ops.mesh.primitive_plane_add(size=3.0, location=(0.0, 0.0, -0.085))
    bpy.context.active_object.name = "floor"
    bpy.context.active_object.data.materials.append(floor_mat)

    half = 0.5 * SPEC.offset_m
    wall = 0.5 * SPEC.slot_width_m      # groove wall position across the tongue
    R = SPEC.jaw_radius_m

    # ---- input jaw: disc with a chord slot that runs along local Y ------
    in_root = empty("input_root", (0.0, -half, 0.0))
    prof_up = slotted_disc_profile(R, wall, 1.0)
    prof_dn = slotted_disc_profile(R, wall, -1.0)
    jaw_in = mesh_object("input_jaw", [
        prism_x(prof_up, X_IN_SLAB[0], X_IN_SLAB[1]),
        prism_x(prof_dn, X_IN_SLAB[0], X_IN_SLAB[1]),
        cyl_x(0.030, X_IN_HUB[0], X_IN_HUB[1]),
    ], steel)
    jaw_in.parent = in_root
    shaft_in = mesh_object("input_shaft", [cyl_x(SPEC.shaft_radius_m, -0.148, X_IN_HUB[0])],
                           blue, smooth=True)
    shaft_in.parent = in_root
    mark_in = mesh_object("input_marker", [box(-0.120, -0.100, 0.0, 0.011, -0.014, -0.003)], gold)
    mark_in.parent = in_root

    # ---- output jaw: same disc, slot turned 90 deg (runs along local Z) --
    out_root = empty("output_root", (0.0, half, 0.0))
    turn = lambda pts: [(z, -y) for y, z in pts]
    jaw_out = mesh_object("output_jaw", [
        prism_x(turn(prof_up), X_OUT_SLAB[0], X_OUT_SLAB[1]),
        prism_x(turn(prof_dn), X_OUT_SLAB[0], X_OUT_SLAB[1]),
        cyl_x(0.030, X_OUT_HUB[0], X_OUT_HUB[1]),
    ], steel)
    jaw_out.parent = out_root
    shaft_out = mesh_object("output_shaft", [cyl_x(SPEC.shaft_radius_m, X_OUT_HUB[1], 0.148)],
                            red, smooth=True)
    shaft_out.parent = out_root
    mark_out = mesh_object("output_marker", [box(0.100, 0.120, 0.0, 0.011, -0.014, -0.003)], gold)
    mark_out.parent = out_root

    # ---- floating disc: plate + two perpendicular tongues ---------------
    disc_root = empty("disc_root")
    plate = mesh_object("disc_plate", [cyl_x(SPEC.disc_radius_m, X_DISC[0], X_DISC[1])],
                        gold, smooth=True)
    plate.parent = disc_root
    tongue_a = mesh_object("disc_tongue_a", [box(X_TONGUE_IN[0], X_TONGUE_IN[1],
                                                 -SPEC.disc_radius_m, SPEC.disc_radius_m,
                                                 -0.5 * SPEC.tongue_width_m,
                                                 0.5 * SPEC.tongue_width_m)], gold)
    tongue_a.parent = disc_root
    tongue_b = mesh_object("disc_tongue_b", [box(X_TONGUE_OUT[0], X_TONGUE_OUT[1],
                                                 -0.5 * SPEC.tongue_width_m,
                                                 0.5 * SPEC.tongue_width_m,
                                                 -SPEC.disc_radius_m, SPEC.disc_radius_m)], gold)
    tongue_b.parent = disc_root

    cam_obj = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.238, -0.222, 0.196)
    cam_obj.data.lens = 42
    look_at(cam_obj, (0.0, 0.0, 0.0))
    bpy.context.scene.camera = cam_obj

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = FRAMES
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_shadows = True
    scene.display.shading.show_cavity = True
    scene.display.render_aa = "8"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")
    scene.world.color = (0.030, 0.035, 0.045)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(EXP / "renders" / "frames" / "oldham_")
    (EXP / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    (EXP / "blend").mkdir(parents=True, exist_ok=True)

    log = []
    for frame in range(1, FRAMES + 1):
        theta = TURNS * 2.0 * math.pi * (frame - 1) / (FRAMES - 1)
        state = COUP.sample(theta)
        cy, cz = state.centre_xy

        for root, loc in ((in_root, (0.0, -half, 0.0)), (out_root, (0.0, half, 0.0))):
            root.rotation_mode = "QUATERNION"
            root.rotation_quaternion = (math.cos(theta / 2.0), math.sin(theta / 2.0), 0.0, 0.0)
            root.location = loc
            root.keyframe_insert(data_path="rotation_quaternion", frame=frame)
            root.keyframe_insert(data_path="location", frame=frame)

        disc_root.rotation_mode = "QUATERNION"
        disc_root.rotation_quaternion = (math.cos(state.disc_twist_rad / 2.0),
                                         math.sin(state.disc_twist_rad / 2.0), 0.0, 0.0)
        disc_root.location = (0.0, cy, cz)
        disc_root.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        disc_root.keyframe_insert(data_path="location", frame=frame)

        if frame % 12 == 1 or frame == FRAMES:
            log.append({
                "frame": frame,
                "theta_deg": round(math.degrees(theta), 4),
                "centre_y_m": round(cy, 6),
                "centre_z_m": round(cz, 6),
                "centre_radius_m": round(math.hypot(cy, cz), 6),
                "disc_twist_deg": round(math.degrees(state.disc_twist_rad), 4),
                "slide_input_m": round(state.slide_input_m, 6),
                "slide_output_m": round(state.slide_output_m, 6),
            })

    bpy.ops.wm.save_as_mainfile(filepath=str(EXP / "blend" / "MechanicalOldhamCoupling01.blend"))
    (EXP / "validation" / "blender_motion.json").write_text(json.dumps({
        "source": "Blender 4.5.10 LTS keyframes generated from reusable modules",
        "spec": {"offset_m": SPEC.offset_m, "orbit_radius_m": SPEC.orbit_radius_m,
                 "disc_radius_m": SPEC.disc_radius_m, "jaw_radius_m": SPEC.jaw_radius_m,
                 "slot_width_m": SPEC.slot_width_m},
        "fps": FPS, "frames": FRAMES, "duration_s": FRAMES / FPS, "input_turns": TURNS,
        "samples": log,
        "note": "Model-side expectation only; check_oldham.py reads the stored transforms back.",
    }, indent=2), encoding="utf-8")
    print("OLDHAM_BUILD_OK")


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        bpy.ops.render.render(animation=True)
        print("OLDHAM_RENDER_OK")