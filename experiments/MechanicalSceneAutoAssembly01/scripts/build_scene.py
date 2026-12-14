"""Blender builder: turn scene_plan.json into real objects and keyframes.

The builder is deliberately *dumb*.  It does not compute any motion: every frame
it asks ``MotionRuntime`` for the pose of each object and writes that pose as a
keyframe.  If the runtime is wrong, the scene is wrong - which is exactly what
the readback check is there to catch.

Usage
-----
    blender -b -P scripts/build_scene.py -- [--render] [--frames N] [--detail]
                                        [--plan P] [--spec S] [--stage DIR]
                                        [--blend-name NAME] [--bootstrap MODULE]

``--stage`` points the builder at another experiment directory, which is how
stage 07 reuses it verbatim: same builder, different plan, different blend.
``--bootstrap`` imports that stage's registration module first, so a scene that
adds an adapter or a workpiece model plugs in without editing this file.
Cameras come from ``plan["camera_rig"]`` when the scene profile publishes one.

Outputs
-------
    blend/<blend-name>.blend     (default MechanicalSceneAutoAssembly01)
    renders/main_####.png        (only with --render)
    renders/detail_####.png      (only with --render --detail)

Geometry note
-------------
Boxes are illustrative machine parts, not manufactured geometry.  Two recipes
reuse the original module code instead of re-deriving it:
``spur_gear`` (MechanicalGearPair01.profile_points) and ``geneva_*``
(MechanicalGenevaDrive01.build_*).  Cam profile comes from
MechanicalCamFollower01.CamMotion so the drawn lobe and the driven lift are the
same function.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
REPO = STAGE.parents[1]
sys.path.insert(0, str(STAGE / "reusable"))
sys.path.insert(0, str(REPO))

from asset_registry import load_registry  # noqa: E402
from scene_planner import plan_scene, load_spec  # noqa: E402
from motion_runtime import MotionRuntime  # noqa: E402


# ---------------------------------------------------------------------------
# geometry helpers (object-local coordinates, no bpy.ops)
# ---------------------------------------------------------------------------
def _quad(v, i, j, k, l):
    return (v + i, v + j, v + k, v + l)


def box_mesh(size, offset=(0.0, 0.0, 0.0), anchor="center"):
    sx, sy, sz = (float(v) for v in size)
    ox, oy, oz = (float(v) for v in offset)
    z0 = 0.0 if anchor == "bottom" else -sz / 2.0
    z1 = z0 + sz
    verts = [
        (ox - sx / 2, oy - sy / 2, oz + z0), (ox + sx / 2, oy - sy / 2, oz + z0),
        (ox + sx / 2, oy + sy / 2, oz + z0), (ox - sx / 2, oy + sy / 2, oz + z0),
        (ox - sx / 2, oy - sy / 2, oz + z1), (ox + sx / 2, oy - sy / 2, oz + z1),
        (ox + sx / 2, oy + sy / 2, oz + z1), (ox - sx / 2, oy + sy / 2, oz + z1),
    ]
    faces = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return verts, faces


def cylinder_mesh(radius, depth, axis="Y", segments=32, offset=(0.0, 0.0, 0.0)):
    r = float(radius)
    d = float(depth)
    ox, oy, oz = offset
    verts = []
    for k in (-d / 2, d / 2):
        for i in range(segments):
            a = 2 * math.pi * i / segments
            x, z = r * math.cos(a), r * math.sin(a)
            if axis == "Y":
                verts.append((ox + x, oy + k, oz + z))
            elif axis == "Z":
                verts.append((ox + x, oy + z, oz + k))
            else:
                verts.append((ox + k, oy + x, oz + z))
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(range(segments, 2 * segments)))
    return verts, faces


def disc_mesh(radius, z0, z1, segments=64, offset=(0.0, 0.0, 0.0)):
    """Flat disc in the XZ plane, thickness along Y (scene convention)."""
    ox, oy, oz = offset
    verts = []
    for z in (z0, z1):
        for i in range(segments):
            a = 2 * math.pi * i / segments
            verts.append((ox + radius * math.cos(a), oy + z, oz + radius * math.sin(a)))
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((i, j, segments + j, segments + i))
    faces.append(tuple(range(segments - 1, -1, -1)))
    faces.append(tuple(range(segments, 2 * segments)))
    return verts, faces


def annulus_mesh(r_in, r_out, z0, z1, segments=72):
    verts = []
    for r, z in ((r_out, z0), (r_in, z0), (r_out, z1), (r_in, z1)):
        for i in range(segments):
            a = 2 * math.pi * i / segments
            verts.append((r * math.cos(a), z, r * math.sin(a)))
    s = segments
    ob, ib, ot, it = 0, s, 2 * s, 3 * s
    faces = []
    for i in range(segments):
        j = (i + 1) % segments
        faces.append((ot + i, ot + j, it + j, it + i))   # top band
        faces.append((ob + i, ib + i, ib + j, ob + j))   # bottom band
        faces.append((ob + i, ob + j, ot + j, ot + i))   # outer wall
        faces.append((ib + j, ib + i, it + i, it + j))   # inner wall
    return verts, faces


def merge(parts):
    verts, faces = [], []
    for v, f in parts:
        base = len(verts)
        verts.extend(v)
        faces.extend(tuple(base + i for i in face) for face in f)
    return verts, faces


def profile_solid(points, y0, y1):
    """Extrude a closed XZ polygon between two Y planes."""
    n = len(points)
    verts = [(x, y0, z) for x, z in points] + [(x, y1, z) for x, z in points]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    faces.append(tuple(range(n - 1, -1, -1)))
    faces.append(tuple(range(n, 2 * n)))
    return verts, faces


def _cam_radius_table(base_radius, lift, law, phases):
    from experiments.MechanicalCamFollower01.reusable.cam_motion import CamMotion, PhaseConfig

    cam = CamMotion(law=law, lift_m=lift, phases=PhaseConfig(**phases))
    return cam


# ---------------------------------------------------------------------------
# recipes
# ---------------------------------------------------------------------------
def recipe_mesh(recipe: str, params: dict):
    p = params
    if recipe == "box":
        return box_mesh(p["size"], p.get("offset", (0, 0, 0)), p.get("anchor", "center"))
    if recipe == "bar":
        length = float(p.get("length", 1.0))
        section = p.get("section", [0.016, 0.016])
        return box_mesh([length, section[0], section[1]], p.get("offset", (0, 0, 0)))
    if recipe == "link_unit":
        return box_mesh([1.0, 0.016, 0.016])
    if recipe == "cylinder":
        return cylinder_mesh(p["radius"], p["depth"], p.get("axis", "Y"), offset=p.get("offset", (0, 0, 0)))
    if recipe == "toggle_pad":
        return box_mesh([p["width"], p["depth"], p["height"]], p.get("offset", (0, 0, 0)), anchor="bottom")
    if recipe == "spur_gear":
        from experiments.MechanicalGearPair01.reusable.gear_motion import SpurGear

        gear = SpurGear(module_m=float(p["module_m"]), teeth=int(p["teeth"]),
                        pressure_angle_deg=float(p.get("pressure_angle_deg", 20.0)))
        pts = gear.profile_points()
        t = float(p.get("thickness", 0.024)) / 2.0
        return profile_solid(pts, -t, t)
    if recipe in ("geneva_wheel", "lock_cam", "crank_arm"):
        from experiments.MechanicalGenevaDrive01.reusable.geneva_geometry import (
            GenevaSpec, build_crank_arm, build_geneva_wheel, build_lock_cam,
        )

        spec = GenevaSpec(slots=int(p["slots"]), center_distance_m=float(p["center_distance_m"]),
                          thickness_m=float(p.get("thickness_m", 0.022)))
        builder = {"geneva_wheel": build_geneva_wheel, "lock_cam": build_lock_cam,
                   "crank_arm": build_crank_arm}[recipe]
        md = builder(spec)
        return md.vertices, md.faces
    if recipe == "cam_disc":
        cam = _cam_radius_table(p["base_radius"], p["lift"], p.get("law", "345"), {
            "rise_start_deg": p["rise_start_deg"], "rise_end_deg": p["rise_end_deg"],
            "high_dwell_end_deg": p["high_dwell_end_deg"], "return_end_deg": p["return_end_deg"],
        })
        segments = 180
        pts = []
        for i in range(segments):
            alpha = 360.0 * i / segments
            # radius at body angle alpha must present lift(phi=alpha) at the +X contact
            s = cam.sample((-alpha) % 360.0).s_m
            r = float(p["base_radius"]) + s
            a = math.radians(alpha)
            pts.append((r * math.cos(a), r * math.sin(a)))
        d = float(p.get("depth", 0.016)) / 2.0
        return profile_solid(pts, -d, d)
    if recipe == "whitworth_lever":
        # reuse the mechanism module's own mesh builder instead of re-deriving the
        # slotted lever: local origin at the pivot, extending to -Z
        from experiments.MechanicalWhitworthQuickReturn01.reusable.whitworth_geometry import (
            WhitworthSpec, build_slotted_lever,
        )

        spec = WhitworthSpec(
            crank_radius_m=float(p["crank_radius_m"]),
            pivot_height_m=float(p["pivot_height_m"]),
            lever_length_m=float(p["lever_length_m"]),
            slider_y_m=float(p["slider_y_m"]),
            slot_width_m=float(p.get("slot_width_m", 0.016)),
            rail_width_m=float(p.get("rail_width_m", 0.010)),
            thickness_m=float(p.get("thickness_m", 0.018)),
        )
        md = build_slotted_lever(spec)
        return md.vertices, md.faces
    if recipe == "table":
        r_out = float(p["radius"])
        r_in = float(p.get("inner_radius", 0.0))
        t = float(p["thickness"])
        if r_in <= 0.0:
            parts = [disc_mesh(r_out, -t, 0.0)]
        else:
            parts = [annulus_mesh(r_in, r_out, -t, 0.0)]
        station_r = float(p.get("station_radius", 0.16))
        stations = int(p.get("stations", 4))
        block = float(p.get("block_size", 0.028))
        for k in range(stations):
            a = math.pi / 2 - k * 2 * math.pi / stations
            cx, cz = station_r * math.cos(a), station_r * math.sin(a)
            tangent = (-math.sin(a), math.cos(a))
            for side in (-1, 1):
                off = (block / 2 + 0.006) * side
                px = cx + tangent[0] * off
                pz = cz + tangent[1] * off
                parts.append(box_mesh([0.012, 0.052, 0.026], (px, 0.0, 0.013)))
        return merge(parts)
    raise SystemExit(f"unknown mesh recipe {recipe!r}")


# ---------------------------------------------------------------------------
# scene assembly
# ---------------------------------------------------------------------------
MATERIALS = {
    "steel": ((0.72, 0.74, 0.78, 1.0), 0.35, 1.0),
    "dark": ((0.28, 0.30, 0.33, 1.0), 0.55, 1.0),
    "brass": ((0.78, 0.62, 0.28, 1.0), 0.30, 1.0),
    "accent": ((0.86, 0.36, 0.18, 1.0), 0.40, 1.0),
    "work": ((0.92, 0.72, 0.24, 1.0), 0.45, 1.0),
    "blank": ((1.00, 0.92, 0.18, 1.0), 0.35, 0.9),
    "frame": ((0.42, 0.45, 0.50, 1.0), 0.70, 1.0),
}

GROUP_MATERIAL = {
    "motor": "dark", "gear_pair": "steel", "geneva": "brass", "push": "steel",
    "clamp": "accent", "workpiece_flow": "work", "frame": "frame", "feed": "dark", "exit": "dark",
    "table": "dark",
    # stage-07 groups (additive: stage-06 scenes never use them)
    "whitworth": "brass", "carriage": "steel", "locate": "dark",
    "workpiece_transfer": "blank",
}


def material(name):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    color, rough, metal = MATERIALS[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
    mat.diffuse_color = color
    return mat


def make_object(name, verts, faces, mat_name, location=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(material(mat_name))
    obj.location = location
    obj.rotation_mode = "QUATERNION"
    return obj


def binding_origin(binding: dict) -> Vector:
    btype = binding["type"]
    if btype in ("revolute", "orbit"):
        c = binding["center"]
        return Vector((c[0], c[1], c[2]))
    if btype == "prismatic":
        base = binding["base"]
        return Vector((base[0], base[1], base[2]))
    if btype in ("point2d", "point_link"):
        return Vector((0.0, float(binding.get("y", 0.0)), 0.0))
    return Vector((0.0, 0.0, 0.0))


def build(plan: dict, runtime: MotionRuntime, render=False, detail=False, max_frames=None,
          blend_name="MechanicalSceneAutoAssembly01"):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = int(plan["source_spec"]["output"].get("resolution", [1280, 720])[0])
    scene.render.resolution_y = int(plan["source_spec"]["output"].get("resolution", [1280, 720])[1])
    scene.render.fps = runtime.fps
    scene.frame_start = 1
    scene.frame_end = max_frames or runtime.frame_count
    scene.render.image_settings.file_format = "PNG"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = "BOTH"
    scene.display.shading.show_shadows = True
    scene.display.render_aa = "8"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("World")
    world.color = (0.86, 0.87, 0.89)
    scene.world = world

    # --- static parts ---------------------------------------------------
    for item in plan["static_objects"]:
        verts, faces = recipe_mesh(item["mesh"]["recipe"], item["mesh"]["params"])
        obj = make_object(item["name"], verts, faces,
                          GROUP_MATERIAL.get(item["group"], "frame"), item["position"])
        rot = item.get("rotation_euler_deg", [0, 0, 0])
        obj.rotation_mode = "XYZ"
        obj.rotation_euler = [math.radians(v) for v in rot]

    # --- animated parts --------------------------------------------------
    animated = {}
    for item in plan["objects"]:
        if not item.get("animated"):
            continue
        verts, faces = recipe_mesh(item["mesh"]["recipe"], item["mesh"]["params"])
        obj = make_object(item["name"], verts, faces,
                          GROUP_MATERIAL.get(item["group"], "steel"),
                          binding_origin(item["binding"]))
        animated[item["name"]] = obj

    # --- camera ----------------------------------------------------------
    def add_camera(name, location, target, lens=50.0):
        cam_data = bpy.data.cameras.new(name)
        cam_data.lens = lens
        cam = bpy.data.objects.new(name, cam_data)
        scene.collection.objects.link(cam)
        cam.location = Vector(location)
        direction = Vector(target) - cam.location
        cam.rotation_mode = "QUATERNION"
        cam.rotation_quaternion = direction.to_track_quat("-Z", "Y")
        return cam

    # the rig comes from the plan when the scene profile supplies one, so the
    # same builder frames a different machine without editing this file
    rig = plan.get("camera_rig") or [
        {"name": "camera_main", "location": [-0.72, -1.95, 0.55],
         "target": [0.235, 0.00, -0.010], "lens": 45.0, "main": True},
        {"name": "camera_detail", "location": [0.395, -0.98, 0.150],
         "target": [0.468, -0.10, 0.012], "lens": 50.0},
    ]
    cams = {}
    for item in rig:
        cams[item["name"]] = add_camera(item["name"], item["location"], item["target"],
                                        float(item.get("lens", 50.0)))
    main_cam = next((cams[i["name"]] for i in rig if i.get("main")), next(iter(cams.values())))
    fine_cam = next((cams[i["name"]] for i in rig if not i.get("main")), main_cam)
    scene.camera = main_cam

    # --- keyframes -------------------------------------------------------
    last_quat: dict = {}
    for frame, t, state in runtime.frames(1, scene.frame_end):
        for name, pose in state.objects.items():
            obj = animated.get(name)
            if obj is None:
                continue
            obj.location = Vector(pose["position"])
            q = Quaternion((pose["rotation"][3], pose["rotation"][0],
                            pose["rotation"][1], pose["rotation"][2]))
            prev = last_quat.get(name)
            if prev is not None and prev.dot(q) < 0.0:
                q = Quaternion((-q.w, -q.x, -q.y, -q.z))
            last_quat[name] = q
            obj.rotation_quaternion = q
            obj.scale = Vector(pose.get("scale", (1.0, 1.0, 1.0)))
            obj.keyframe_insert("location", frame=frame)
            obj.keyframe_insert("rotation_quaternion", frame=frame)
            obj.keyframe_insert("scale", frame=frame)

    # linear interpolation: the runtime already sampled every frame
    for action in bpy.data.actions:
        for curve in action.fcurves:
            for kp in curve.keyframe_points:
                kp.interpolation = "LINEAR"

    out_blend = STAGE / "blend" / f"{blend_name}.blend"
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[build] saved {out_blend}")

    if render:
        render_passes(plan, scene, main_cam, fine_cam, detail, scene.frame_end)


def render_passes(plan, scene, main_cam, fine_cam, detail, frame_end):
    out_dir = STAGE / "renders"
    out_dir.mkdir(parents=True, exist_ok=True)
    scene.camera = main_cam
    for frame in range(1, frame_end + 1):
        scene.frame_set(frame)
        scene.render.filepath = str(out_dir / f"main_{frame:04d}.png")
        bpy.ops.render.render(write_still=True)
    print(f"[build] rendered {frame_end} main frames")
    if detail:
        scene.camera = fine_cam
        scene.render.resolution_x = 640
        scene.render.resolution_y = 360
        for frame in range(1, frame_end + 1):
            scene.frame_set(frame)
            scene.render.filepath = str(out_dir / f"detail_{frame:04d}.png")
            bpy.ops.render.render(write_still=True)
        print(f"[build] rendered {frame_end} detail frames")


def main():
    global STAGE
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--render", action="store_true")
    parser.add_argument("--detail", action="store_true")
    parser.add_argument("--frames", type=int, default=None)
    parser.add_argument("--plan", default=None)
    parser.add_argument("--spec", default=None,
                        help="scene spec used when --plan does not exist")
    parser.add_argument("--stage", default=None,
                        help="experiment directory to read/write (default: this script's stage)")
    parser.add_argument("--blend-name", default="MechanicalSceneAutoAssembly01")
    parser.add_argument("--bootstrap", default=None,
                        help="dotted module whose register() adds adapters / scene "
                             "profiles / workpiece models before the runtime is built")
    args = parser.parse_args(argv)

    if args.stage:
        STAGE = Path(args.stage).resolve()
        sys.path.insert(0, str(STAGE / "reusable"))
        sys.path.insert(0, str(STAGE))
    if args.bootstrap:
        import importlib

        module = importlib.import_module(args.bootstrap)
        if hasattr(module, "register"):
            module.register()
            print(f"[build] bootstrapped {args.bootstrap}")

    plan_path = Path(args.plan) if args.plan else STAGE / "validation" / "scene_plan.json"
    spec_path = Path(args.spec) if args.spec else STAGE / "scenes" / "intermittent_feeding_machine.json"
    if plan_path.exists():
        plan = json.loads(plan_path.read_text(encoding="utf-8"))
        print(f"[build] plan from {plan_path}")
    else:
        plan = plan_scene(load_spec(spec_path),
                          load_registry(STAGE / "reusable" / "asset_registry.json"))
        print(f"[build] plan generated on the fly from {spec_path}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    runtime = MotionRuntime(plan)
    build(plan, runtime, render=args.render, detail=args.detail, max_frames=args.frames,
          blend_name=args.blend_name)


if __name__ == "__main__":
    main()