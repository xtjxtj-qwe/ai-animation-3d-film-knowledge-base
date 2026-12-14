"""Build a two-sprocket chain-drive scene and export motion evidence.

Run with Blender:
  blender -b --python scripts/build_chain_drive.py -- --variant B
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import ChainDrive, make_chain_path  # noqa: E402

VARIANTS = {
    "A": dict(pitch_m=0.0127, z1=15, z2=30, c_nominal=0.30),
    "B": dict(pitch_m=0.015875, z1=18, z2=36, c_nominal=0.40),
}


def reset_scene() -> None:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def material(name: str, color: tuple[float, float, float], metallic=0.0, roughness=0.45):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    m.diffuse_color = (*color, 1.0)
    return m


def add_mesh_object(name: str, verts, faces, mats=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mats:
        for m in mats:
            obj.data.materials.append(m)
    return obj


def make_sprocket_object(name: str, sprocket, thickness: float, mats):
    pts = sprocket.profile_points()
    if len(pts) > 1 and abs(pts[0][0] - pts[-1][0]) < 1e-12 and abs(pts[0][1] - pts[-1][1]) < 1e-12:
        pts = pts[:-1]
    n = len(pts)
    cx, cy = sprocket.center_m
    pts = [(x - cx, y - cy) for x, y in pts]
    half = thickness / 2.0
    verts = [(0.0, 0.0, half), (0.0, 0.0, -half)]
    for x, y in pts:
        verts.append((x, y, half))
    for x, y in pts:
        verts.append((x, y, -half))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((0, 2 + i, 2 + j))
        faces.append((1, 2 + n + j, 2 + n + i))
        faces.append((2 + i, 2 + n + i, 2 + n + j, 2 + j))
    obj = add_mesh_object(name, verts, faces, mats)
    obj.location = (sprocket.center_m[0], sprocket.center_m[1], 0.0)
    return obj


def make_marker_bar(name: str, radius: float, thickness: float, mat, parent=None):
    verts = [
        (radius * 0.12, -0.0015, thickness / 2 + 0.002),
        (radius * 0.96, -0.0015, thickness / 2 + 0.002),
        (radius * 0.96, 0.0015, thickness / 2 + 0.002),
        (radius * 0.12, 0.0015, thickness / 2 + 0.002),
    ]
    faces = [(0, 1, 2, 3)]
    obj = add_mesh_object(name, verts, faces, [mat])
    if parent is not None:
        obj.parent = parent
    return obj


def make_link_mesh(name: str, pitch: float, plate_mat, pin_mat):
    lx = pitch * 0.84
    ly = pitch * 0.34
    h = 0.004
    verts = [
        (-lx / 2, -ly / 2, 0.0), (lx / 2, -ly / 2, 0.0),
        (lx / 2, ly / 2, 0.0), (-lx / 2, ly / 2, 0.0),
        (-lx / 2, -ly / 2, h), (lx / 2, -ly / 2, h),
        (lx / 2, ly / 2, h), (-lx / 2, ly / 2, h),
    ]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
             (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.materials.append(plate_mat)
    mesh.materials.append(pin_mat)
    # Pin cylinders at local x = +/- pitch*0.32, z above plate.
    pin_r = pitch * 0.06
    sides = 8
    top = h + 0.003
    for sx in (-pitch * 0.32, pitch * 0.32):
        base = len(verts)
        for k in range(sides):
            a = 2 * math.pi * k / sides
            verts.append((sx + pin_r * math.cos(a), pin_r * math.sin(a), h))
        for k in range(sides):
            a = 2 * math.pi * k / sides
            verts.append((sx + pin_r * math.cos(a), pin_r * math.sin(a), top))
        for k in range(sides):
            nk = (k + 1) % sides
            faces.append((base + k, base + nk, base + sides + nk, base + sides + k))
        faces.append(tuple(base + k for k in range(sides)))
        faces.append(tuple(base + sides + k for k in range(sides)))
    mesh.clear_geometry()
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.material_index = 1 if poly.index >= 6 else 0

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def make_text(body: str, loc: tuple[float, float, float], size: float, mat, align="CENTER"):
    bpy.ops.object.text_add(location=loc)
    obj = bpy.context.object
    obj.data.body = body
    obj.data.size = size
    obj.data.align_x = align
    obj.data.align_y = "CENTER"
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.data.materials.append(mat)
    return obj


def linearize(obj):
    if obj.animation_data and obj.animation_data.action:
        for fc in obj.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"


def setup_scene(variant: str, cfg: dict, path, drive):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_shadows = False
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = "BOTH"
    scene.display.shading.curvature_ridge_factor = 1.0
    scene.display.shading.curvature_valley_factor = 1.0
    scene.display.shading.background_type = "WORLD"
    scene.render.resolution_x = 1080
    scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 96
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0

    world = bpy.data.worlds.new("ChainWorld")
    world.use_nodes = False
    world.color = (0.92, 0.93, 0.95)
    scene.world = world

    outer = material("Bg", (0.90, 0.92, 0.94))
    steel = material("Steel", (0.18, 0.22, 0.27), metallic=0.55, roughness=0.34)
    steel2 = material("SteelDriven", (0.15, 0.18, 0.23), metallic=0.55, roughness=0.36)
    dark = material("ChainPlate", (0.035, 0.045, 0.055), metallic=0.25, roughness=0.5)
    gold = material("PinGold", (0.78, 0.48, 0.12), metallic=0.75, roughness=0.25)
    orange = material("ChainMarker", (0.92, 0.35, 0.06), metallic=0.1, roughness=0.4)
    orange_sp = material("SprocketMarker", (0.96, 0.42, 0.08), metallic=0.1, roughness=0.4)
    text_mat = material("Text", (0.01, 0.02, 0.03))

    # No floor plane: a Workbench shadow catcher would duplicate the chain
    # silhouette and confuse the motion reading.

    sa = make_sprocket_object("Sprocket_A", path.sprocket_a, 0.018, [steel])
    sb = make_sprocket_object("Sprocket_B", path.sprocket_b, 0.018, [steel2])
    make_marker_bar("Sprocket_A_marker", path.sprocket_a.pitch_radius_m, 0.018, orange_sp, sa)
    make_marker_bar("Sprocket_B_marker", path.sprocket_b.pitch_radius_m, 0.018, orange_sp, sb)

    link_mesh = make_link_mesh("LinkRegular", path.pitch_m, dark, gold)
    marker_mesh = make_link_mesh("LinkMarker", path.pitch_m, orange, gold)
    links = []
    n = path.link_count
    prev_angle = {}
    for i in range(n):
        mesh_obj = marker_mesh if i % 6 == 0 else link_mesh
        obj = bpy.data.objects.new(f"ChainLink_{i:02d}", mesh_obj.data)
        bpy.context.collection.objects.link(obj)
        links.append(obj)
        prev_angle[i] = None
        for f in list(range(1, 97, 2)) + [96]:
            scene.frame_set(f)
            t = (f - 1) / 24.0
            s = (i / n) * path.length_m + drive.chain_offset(t)
            pt = path.point_at(s)
            tan = path.tangent_at(s)
            ang = math.atan2(tan[1], tan[0])
            if prev_angle[i] is not None:
                while ang - prev_angle[i] > math.pi:
                    ang -= 2.0 * math.pi
                while ang - prev_angle[i] < -math.pi:
                    ang += 2.0 * math.pi
            prev_angle[i] = ang
            obj.location = (pt[0], pt[1], 0.036)
            obj.rotation_euler[2] = ang
            obj.keyframe_insert(data_path="location", frame=f)
            obj.keyframe_insert(data_path="rotation_euler", index=2, frame=f)

    # Explicit sprocket rotation.
    for obj, omega in ((sa, drive.omega_a), (sb, drive.omega_b)):
        obj.rotation_mode = "XYZ"
        for f in (1, 49, 96):
            t = (f - 1) / 24.0
            obj.rotation_euler[2] = omega * t
            obj.keyframe_insert(data_path="rotation_euler", index=2, frame=f)
        linearize(obj)
    for obj in links:
        linearize(obj)

    # Fixed labels.
    y_text = max(0.120, path.center_distance_m * 0.34)
    make_text(f"A  z={path.sprocket_a.teeth}", (0.0, y_text, 0.12), 0.016, text_mat)
    make_text(f"B  z={path.sprocket_b.teeth}", (path.center_distance_m, y_text, 0.12), 0.016, text_mat)
    make_text(f"p={path.pitch_m*1000:.2f} mm   N={path.link_count}", (path.center_distance_m * 0.5, -0.110, 0.12), 0.014, text_mat)
    make_text(f"C={path.center_distance_m:.4f} m   i={drive.speed_ratio:.2f}", (path.center_distance_m * 0.5, -0.140, 0.12), 0.012, text_mat)
    make_text(f"{variant} group    omega1=2pi rad/s   same direction", (path.center_distance_m * 0.5, -0.170, 0.12), 0.011, text_mat)

    # Camera, orthographic top view.
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = max(0.62, path.center_distance_m * 1.55)
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (path.center_distance_m * 0.5, 0.0, 1.0)
    cam.rotation_euler = (0.0, 0.0, 0.0)
    scene.camera = cam

    # Soft top light.
    light_data = bpy.data.lights.new("Area", "AREA")
    light_data.energy = 55
    light_data.size = 1.0
    light = bpy.data.objects.new("Area", light_data)
    bpy.context.collection.objects.link(light)
    light.location = (path.center_distance_m * 0.5, 0.15, 1.0)
    light.rotation_euler = (0.0, 0.0, 0.0)

    return sa, sb, links


def write_blender_metrics(variant: str, path, drive, sa, sb, links, out_dir: Path) -> dict:
    scene = bpy.context.scene
    rows = []
    link_indices = [0, 10, 20, 30, 40, 50, 60, 69] if path.link_count >= 70 else [0, 10, 20, 30, 40, 50, 60, 77]
    link_indices = [i for i in link_indices if i < len(links)]
    max_link_err = 0.0
    max_angle_err = 0.0
    frames = [1, 25, 49, 73, 96]
    for f in frames:
        scene.frame_set(f)
        bpy.context.view_layer.update()
        t = (f - 1) / 24.0
        for i in link_indices:
            obj = links[i]
            s = (i / path.link_count) * path.length_m + drive.chain_offset(t)
            exp = path.point_at(s)
            tan = path.tangent_at(s)
            pos = obj.matrix_world.translation
            err = math.hypot(pos.x - exp[0], pos.y - exp[1])
            max_link_err = max(max_link_err, err)
            exp_ang = math.atan2(tan[1], tan[0])
            act_ang = obj.rotation_euler[2]
            d = (act_ang - exp_ang + math.pi) % (2 * math.pi) - math.pi
            max_angle_err = max(max_angle_err, abs(math.degrees(d)))
            rows.append({
                "frame": f, "time_s": t, "link": i,
                "x_actual": pos.x, "y_actual": pos.y,
                "x_expected": exp[0], "y_expected": exp[1],
                "position_error_m": err,
                "angle_error_deg": math.degrees(d),
            })
        # Sprocket angles
        a_ang = math.degrees(sa.rotation_euler[2])
        b_ang = math.degrees(sb.rotation_euler[2])
        rows.append({"frame": f, "time_s": t, "sprocket": "A",
                     "actual_deg": a_ang, "expected_deg": math.degrees(drive.omega_a * t)})
        rows.append({"frame": f, "time_s": t, "sprocket": "B",
                     "actual_deg": b_ang, "expected_deg": math.degrees(drive.omega_b * t)})

    # Write CSV without pandas.
    import csv
    csv_path = out_dir / "blender_motion.csv"
    cols = sorted({k for r in rows for k in r})
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols)
        w.writeheader()
        w.writerows(rows)
    metrics = {
        "variant": variant,
        "frame_start": 1, "frame_end": 96, "fps": 24,
        "duration_s": 95.0 / 24.0,
        "link_count": path.link_count,
        "center_distance_m": path.center_distance_m,
        "center_distance_error_m": path.center_distance_error_m,
        "max_link_position_error_m": max_link_err,
        "max_link_angle_error_deg": max_angle_err,
        "sprocket_A_end_deg": math.degrees(sa.rotation_euler[2]),
        "sprocket_B_end_deg": math.degrees(sb.rotation_euler[2]),
        "rows": len(rows),
    }
    (out_dir / "blender_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    return metrics


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--variant", choices=["A", "B"], default="B")
    parser.add_argument("--render", action="store_true")
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = parser.parse_args(argv)
    cfg = VARIANTS[args.variant]

    reset_scene()
    pitch = cfg["pitch_m"]
    path = make_chain_path(pitch, cfg["z1"], cfg["z2"], cfg["c_nominal"])
    drive = ChainDrive(path, 2.0 * math.pi)
    sa, sb, links = setup_scene(args.variant, cfg, path, drive)

    out_dir = ROOT / "validation"
    out_dir.mkdir(exist_ok=True)
    metrics = write_blender_metrics(args.variant, path, drive, sa, sb, links, out_dir)
    print("METRICS", json.dumps(metrics))

    blend_dir = ROOT / "blend"
    blend_dir.mkdir(exist_ok=True)
    blend_path = blend_dir / f"MechanicalChainDrive01_{args.variant}.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    print("SAVED", blend_path)

    if args.render:
        frames_dir = ROOT / "frames" / f"variant_{args.variant}"
        frames_dir.mkdir(parents=True, exist_ok=True)
        bpy.context.scene.render.filepath = str(frames_dir / "chain_")
        bpy.ops.render.render(animation=True)
        print("RENDERED", frames_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
