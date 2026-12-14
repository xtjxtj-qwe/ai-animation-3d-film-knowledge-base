"""Build the screw-drive Blender scene and optionally render 96 frames.

Run from the experiment directory:
  blender -b --python scripts/build_screw_drive.py -- --render

Geometry comes from reusable/screw_geometry.py; this script only creates
Blender objects, materials, camera and linear keyframes.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy  # type: ignore
from mathutils import Vector  # type: ignore

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import ScrewSpec, build_screw_assembly  # noqa: E402

SPEC = ScrewSpec(
    pitch_m=0.004, starts=4, major_diameter_m=0.030,
    length_m=0.160, nut_length_m=0.030, nut_wall_m=0.010,
    radial_clearance_m=0.0008, segments=72,
)
X0 = 0.045
TURNS = 2.0
FPS = 24
FRAMES = 96


def clear_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.meshes, bpy.data.materials):
        for item in list(collection):
            if item.users == 0:
                collection.remove(item)


def material(name: str, color, metallic: float = 0.0, roughness: float = 0.45):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1.0)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is not None:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def mesh_object(name: str, md, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(md.vertices, [], md.faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = True
    return obj


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def build() -> None:
    clear_scene()
    asm = build_screw_assembly(SPEC, steps_per_turn=48)
    steel = material("steel", (0.38, 0.42, 0.48), metallic=0.4)
    thread_mat = material("thread_blue", (0.08, 0.35, 0.72), metallic=0.15)
    nut_mat = material("nut_orange", (0.86, 0.38, 0.08), metallic=0.1)
    nut_thread_mat = material("nut_thread", (0.95, 0.62, 0.18), metallic=0.0)
    marker_mat = material("marker_red", (0.90, 0.05, 0.04), metallic=0.0)
    floor_mat = material("floor", (0.10, 0.11, 0.13), metallic=0.0, roughness=0.8)

    screw_root = bpy.data.objects.new("screw_root", None)
    bpy.context.collection.objects.link(screw_root)
    nut_root = bpy.data.objects.new("nut_root", None)
    nut_root.location = (X0, 0.0, 0.0)
    bpy.context.collection.objects.link(nut_root)

    mesh_object("screw_core", asm.core, steel).parent = screw_root
    for i, md in enumerate(asm.threads):
        if md.vertices:
            mesh_object(f"screw_thread_{i}", md, thread_mat).parent = screw_root
    nut_body = mesh_object("nut_body", asm.nut, nut_mat)
    nut_body.parent = nut_root
    mesh_object("nut_internal_thread", asm.nut_thread, nut_thread_mat).parent = nut_root

    # Cut a small front window in the nut body so the bore/thread is visible
    # without removing the whole nut.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(X0, -0.024, 0.0))
    cutter = bpy.context.active_object
    cutter.scale = (0.022, 0.040, 0.020)
    bpy.context.view_layer.update()
    mod = nut_body.modifiers.new("cutaway", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    bpy.context.view_layer.objects.active = nut_body
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.data.objects.remove(cutter, do_unlink=True)

    # A small marker on the screw surface makes rotation visible.
    bpy.ops.mesh.primitive_cube_add(size=0.004, location=(0.030, 0.0, SPEC.major_radius_m + 0.002))
    marker = bpy.context.active_object
    marker.name = "screw_marker"
    marker.data.materials.append(marker_mat)
    marker.parent = screw_root

    # Nut travel marker (local origin; nut_root supplies the world X position).
    bpy.ops.mesh.primitive_cube_add(size=0.005, location=(0.0, 0.0, SPEC.major_radius_m + SPEC.nut_wall_m + 0.004))
    nut_marker = bpy.context.active_object
    nut_marker.name = "nut_marker"
    nut_marker.data.materials.append(marker_mat)
    nut_marker.parent = nut_root

    # Floor.
    bpy.ops.mesh.primitive_plane_add(size=0.55, location=(0.0, 0.0, -0.036))
    floor = bpy.context.active_object
    floor.name = "floor"
    floor.data.materials.append(floor_mat)

    camera_data = bpy.data.cameras.new("Camera")
    camera = bpy.data.objects.new("Camera", camera_data)
    bpy.context.collection.objects.link(camera)
    camera.location = (0.085, -0.300, 0.145)
    camera_data.lens = 50
    look_at(camera, (0.082, 0.0, 0.005))
    bpy.context.scene.camera = camera

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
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
    scene.world.color = (0.035, 0.040, 0.050)

    # Linear animation: 2 screw turns in 4 s; nut advances 2 leads.
    for frame, theta in ((1, 0.0), (FRAMES, TURNS * 2.0 * math.pi)):
        screw_root.rotation_euler = (theta, 0.0, 0.0)
        screw_root.keyframe_insert(data_path="rotation_euler", frame=frame)
        nut_root.location = (X0 + SPEC.lead_m * theta / (2.0 * math.pi), 0.0, 0.0)
        nut_root.keyframe_insert(data_path="location", frame=frame)
    for obj in (screw_root, nut_root):
        if obj.animation_data and obj.animation_data.action:
            for fc in obj.animation_data.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"

    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(ROOT / "renders" / "frames" / "screw_")

    (ROOT / "blend").mkdir(parents=True, exist_ok=True)
    (ROOT / "renders" / "frames").mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "blend" / "MechanicalScrewDrive01_B.blend"))

    # Record actual scene transforms at five sample frames.
    samples = []
    for frame in (1, 24, 48, 72, 96):
        scene.frame_set(frame)
        samples.append({
            "frame": frame,
            "theta_deg": math.degrees(screw_root.rotation_euler[0]),
            "nut_x_m": nut_root.location[0],
            "screw_x_m": screw_root.location[0],
            "expected_nut_x_m": X0 + SPEC.lead_m * screw_root.rotation_euler[0] / (2.0 * math.pi),
            "lead_m": SPEC.lead_m,
        })
    (ROOT / "validation" / "blender_motion.json").write_text(
        json.dumps({"spec": {"pitch_m": SPEC.pitch_m, "starts": SPEC.starts,
                             "lead_m": SPEC.lead_m, "nut_length_m": SPEC.nut_length_m},
                    "fps": FPS, "frames": FRAMES, "samples": samples}, indent=2),
        encoding="utf-8",
    )


def render() -> None:
    bpy.ops.render.render(animation=True)


if __name__ == "__main__":
    build()
    if "--render" in sys.argv:
        render()
