"""Build the composite assembly tree and per-frame poses (pure Python).

Reads scenes/assembly_scene.json -> writes:
  validation/assembly.json          full tree + joints + base transforms
  validation/poses.json             per-frame world transforms (driven)
  validation/assembly_validation.json  structural + constraint checks
  validation/motion_samples.json    reuse-module outputs per sampled frame

Motion sources (all reused, none re-derived here):
  - ExternalGearPair.driven_angle()  (gear_motion.py)
  - slider_kinematics.solve()        (MechanicalSliderCrank01)
  - CamMotion.sample()               (cam_motion.py)

No world coordinate is hand-written: every part pose comes from the assembly
tree local transforms + joint states + mechanism-solved world targets.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
REPO = STAGE.parents[1]
OUT = STAGE / "validation"
OUT.mkdir(exist_ok=True)

for p in [
    str(STAGE / "reusable" / "assembly_structure"),
    str(REPO / "experiments" / "MechanicalGearPair01" / "reusable"),
    str(REPO / "experiments" / "MechanicalSliderCrank01" / "scripts"),
    str(REPO / "experiments" / "MechanicalCamFollower01" / "reusable"),
    str(REPO / "experiments" / "MechanicalCamFollower01" / "reusable"),
]:
    if p not in sys.path:
        sys.path.insert(0, p)

from transform import Transform, planar_quat  # noqa: E402
from datum import Axis, Plane  # noqa: E402
from joint import Joint  # noqa: E402
from assembly_tree import Node, AssemblyTree  # noqa: E402
from assembly_solver import AssemblySolver  # noqa: E402
from gear_motion import standard_external_pair  # noqa: E402
import slider_kinematics as sk  # noqa: E402
from cam_motion import CamMotion, PhaseConfig  # noqa: E402


def build_tree(scene: dict):
    """Assemble the full mechanical hierarchy.  No world constants are stored
    in part transforms; only *local* offsets relative to each parent."""
    m = scene["motion"]
    gear = m["gear"]
    sc = m["slider_crank"]
    clamp = m["clamp"]
    lay = scene["layout"]

    tree = AssemblyTree.create("Machine")
    root = tree.root

    # --- top-level structural groups ------------------------------------
    frame = root.add(Node.subassembly("Frame"))
    power = root.add(Node.subassembly("PowerUnit"))
    trans = root.add(Node.subassembly("Transmission"))
    recip = root.add(Node.subassembly("ReciprocatingUnit"))
    work = root.add(Node.subassembly("WorkUnit"))
    clamp_grp = root.add(Node.subassembly("ClampUnit"))

    # Fixed geometry: base + table as children of Frame, local = world-frame
    frame_cfg = lay["frame"]
    frame.add(Node.part("BasePlate", mesh={"recipe": "box", "params": frame_cfg},
                        local_transform=Transform.from_translation(*frame_cfg["center"])))
    table_cfg = lay["table"]
    frame.add(Node.part("Table", mesh={"recipe": "box", "params": table_cfg},
                        local_transform=Transform.from_translation(*table_cfg["center"])))

    frame.add(Node.part("BearingBlockDriver",
                        mesh={"recipe": "box", "params": {"size": [0.05, 0.05, 0.08]}},
                        local_transform=Transform.from_translation(
                            gear["driver_center_x"], 0.0, gear["driver_center_z"] - 0.04)))
    frame.add(Node.part("BearingBlockDriven",
                        mesh={"recipe": "box", "params": {"size": [0.05, 0.05, 0.08]}},
                        local_transform=Transform.from_translation(
                            sc["pivot_x"], 0.0, sc["pivot_z"] - 0.04)))
    frame.add(Node.part("GuideRail",
                        mesh={"recipe": "box", "params": {"size": [0.20, 0.03, 0.016]}},
                        local_transform=Transform.from_translation(
                            0.14, 0.0, sc["guide_z"] - 0.02)))

    # PowerUnit: motor + gear pair (local transforms relative to root origin)
    power.add(Node.part("Motor",
                        mesh={"recipe": "cylinder", "params": {"radius": 0.045, "depth": 0.09, "axis": "Y"}},
                        local_transform=Transform.from_translation(
                            gear["driver_center_x"], 0.0, gear["driver_center_z"])))
    power.add(Node.part("GearDriver",
                        mesh={"recipe": "spur_gear", "params": {
                            "module_m": gear["module_m"], "teeth": gear["driver_teeth"],
                            "thickness": gear["thickness_m"]}},
                        local_transform=Transform.from_translation(
                            gear["driver_center_x"], lay["gear_y_layers"]["driver"],
                            gear["driver_center_z"])))
    power.add(Node.part("GearDriven",
                        mesh={"recipe": "spur_gear", "params": {
                            "module_m": gear["module_m"], "teeth": gear["driven_teeth"],
                            "thickness": gear["thickness_m"]}},
                        local_transform=Transform.from_translation(
                            sc["pivot_x"], lay["gear_y_layers"]["driven"], sc["pivot_z"])))

    # Transmission: shaft coaxial with driven gear
    trans.add(Node.part("Shaft",
                        mesh={"recipe": "cylinder", "params": {"radius": 0.010, "depth": 0.10, "axis": "Y"}},
                        local_transform=Transform.from_translation(
                            sc["pivot_x"], 0.0, sc["pivot_z"])))

    # Reciprocating unit
    recip.add(Node.part("Crank",
                        mesh={"recipe": "bar", "params": {"length": sc["crank_radius_m"] * 2,
                                                           "section": [0.014, 0.030]}},
                        local_transform=Transform.from_translation(
                            sc["pivot_x"], lay["crank_y"], sc["pivot_z"])))
    recip.add(Node.part("ConnectingRod",
                        mesh={"recipe": "bar", "params": {"length": sc["rod_length_m"],
                                                           "section": [0.012, 0.024]}},
                        local_transform=Transform.from_translation(
                            sc["pivot_x"] + sc["crank_radius_m"], lay["rod_y"], sc["pivot_z"])))
    recip.add(Node.part("Slider",
                        mesh={"recipe": "box", "params": {"size": [0.05, 0.04, 0.04]}},
                        local_transform=Transform.from_translation(
                            0.14, lay["slider_y"], sc["guide_z"])))

    # Work unit
    work.add(Node.part("Workpiece",
                       mesh={"recipe": "box", "params": {"size": [0.032, 0.032, 0.024]}},
                       local_transform=Transform.from_translation(
                           clamp["pad_x"], 0.0, clamp["workpiece_top_z"] - 0.012)))

    # Clamp unit: arm + pad
    clamp_grp.add(Node.part("ClampArm",
                            mesh={"recipe": "bar", "params": {"length": 0.08, "section": [0.012, 0.018]}},
                            local_transform=Transform.from_translation(
                                clamp["pad_x"] + 0.05, 0.0, clamp["pad_rest_z"] + 0.03)))
    clamp_grp.add(Node.part("ClampPad",
                            mesh={"recipe": "box", "params": {"size": [0.040, 0.030, 0.014]}},
                            local_transform=Transform.from_translation(
                                clamp["pad_x"], 0.0, clamp["pad_rest_z"])))
    clamp_grp.add(Node.part("CamDisc",
                            mesh={"recipe": "cam_disc", "params": {
                                "base_radius": 0.024, "lift": clamp["lift_m"], "law": "345",
                                "rise_start_deg": clamp["rise_start_deg"],
                                "rise_end_deg": clamp["rise_end_deg"],
                                "high_dwell_end_deg": clamp["high_dwell_end_deg"],
                                "return_end_deg": clamp["return_end_deg"], "depth": 0.016}},
                            local_transform=Transform.from_translation(
                                sc["pivot_x"], lay["rod_y"] + 0.02, sc["pivot_z"])))

    # --- joints: independent mechanical constraints ----------------------
    joints = [
        Joint("J_FRAME_FIX", "fixed", "Frame", "BasePlate",
              datum=Plane((0.05, 0, -0.11), (0, 1, 0)), note="机架固定基准"),
        Joint("J_TABLE_FIX", "fixed", "Frame", "Table",
              datum=Plane((clamp["pad_x"], 0, 0.055), (0, 1, 0)), note="工作台固定"),
        Joint("J_MOTOR_FIX", "fixed", "PowerUnit", "Motor",
              datum=Plane((gear["driver_center_x"], 0, gear["driver_center_z"]), (0, 1, 0))),
        Joint("J_GEARDRIVER_REV", "revolute", "PowerUnit", "GearDriver",
              datum=Axis((gear["driver_center_x"], 0, gear["driver_center_z"]), (0, 1, 0))),
        Joint("J_GEARDRIVEN_REV", "revolute", "PowerUnit", "GearDriven",
              datum=Axis((sc["pivot_x"], 0, sc["pivot_z"]), (0, 1, 0))),
        Joint("J_SHAFT_REV", "revolute", "Transmission", "Shaft",
              datum=Axis((sc["pivot_x"], 0, sc["pivot_z"]), (0, 1, 0)),
              note="与从动齿轮同轴"),
        Joint("J_CRANK_REV", "revolute", "ReciprocatingUnit", "Crank",
              datum=Axis((sc["pivot_x"], lay["crank_y"], sc["pivot_z"]), (0, 1, 0))),
        Joint("J_SLIDER_PRI", "prismatic", "ReciprocatingUnit", "Slider",
              datum=Axis((0.14, lay["slider_y"], sc["guide_z"]), (1, 0, 0)),
              limits={"min_m": -0.09, "max_m": 0.09}),
        Joint("J_BEARING_D_FIX", "fixed", "Frame", "BearingBlockDriver",
              datum=Plane((gear["driver_center_x"], 0, gear["driver_center_z"] - 0.04), (0, 1, 0))),
        Joint("J_BEARING_N_FIX", "fixed", "Frame", "BearingBlockDriven",
              datum=Plane((sc["pivot_x"], 0, sc["pivot_z"] - 0.04), (0, 1, 0))),
        Joint("J_GUIDE_FIX", "fixed", "Frame", "GuideRail",
              datum=Plane((0.14, 0, sc["guide_z"] - 0.02), (0, 1, 0))),
        Joint("J_WORKPIECE_FIX", "fixed", "WorkUnit", "Workpiece",
              datum=Plane((clamp["pad_x"], 0, clamp["workpiece_top_z"] - 0.012), (0, 1, 0))),
        Joint("J_CLAMPPAD_PRI", "prismatic", "ClampUnit", "ClampPad",
              datum=Axis((clamp["pad_x"], 0, clamp["pad_rest_z"]), (0, 0, 1)),
              limits={"min_m": -clamp["lift_m"], "max_m": 0.0}),
        Joint("J_CAM_REV", "revolute", "ClampUnit", "CamDisc",
              datum=Axis((sc["pivot_x"], lay["rod_y"] + 0.02, sc["pivot_z"]), (0, 1, 0))),
    ]
    for j in joints:
        tree.joints[j.id] = j
    return tree, joints


def drive_frame(scene, frame_idx, pair, cam, solver, tree):
    """Compute one frame using reused mechanism modules; return states+targets."""
    m = scene["motion"]
    sc = m["slider_crank"]
    gear = m["gear"]
    clamp = m["clamp"]
    fps = scene["fps"]
    t = frame_idx / fps  # seconds

    omega = 2.0 * math.pi * m["motor_rpm"] / 60.0
    driver_angle = omega * t
    driven_angle = pair.driven_angle(driver_angle)  # REUSED gear module
    pair_state = pair.sample(driver_angle, omega)

    # REUSED slider-crank solve: theta in degrees, radii in metres.
    theta_deg = math.degrees(driven_angle)
    s = sk.solve(theta_deg, r=sc["crank_radius_m"], rod_l=sc["rod_length_m"])
    # slider-crank local frame: A=(0,0), guide along +X at z=0.  Map to world.
    cx, cz = s["C"]
    bx, bz = s["B"]
    slider_x_world = sc["pivot_x"] + cx
    slider_z_world = sc["guide_z"] + cz
    rod_angle = math.radians(s["rod_angle_deg"])

    # REUSED cam law for clamp lift, phase-locked to the driven shaft.
    cam_theta = (theta_deg + clamp["phase_offset_deg"]) % 360.0
    sample = cam.sample(cam_theta)

    states = {
        "J_GEARDRIVER_REV": driver_angle,
        "J_GEARDRIVEN_REV": driven_angle,
        "J_SHAFT_REV": driven_angle,
        "J_CRANK_REV": driven_angle,
        "J_CAM_REV": math.radians(cam_theta),
    }

    # Mechanism-solved world targets for closed-loop / follower members.
    crank_pin = (
        sc["pivot_x"] + sc["crank_radius_m"] * math.cos(driven_angle),
        sc["pivot_z"] + sc["crank_radius_m"] * math.sin(driven_angle),
    )
    rod_center = ((crank_pin[0] + slider_x_world) / 2.0,
                  (crank_pin[1] + slider_z_world) / 2.0)
    # planar angle -> Blender quat about +Y; rod local +X axis points pivot->slider
    rod_quat = planar_quat(rod_angle)
    world_targets = {
        "ConnectingRod": Transform(rod_center + (scene["layout"]["rod_y"],),
                                   rod_quat),
        "Slider": Transform((slider_x_world, scene["layout"]["slider_y"], slider_z_world)),
        "ClampPad": Transform((clamp["pad_x"], 0.0,
                               clamp["pad_rest_z"] - sample.s_m)),
        "ClampArm": Transform((clamp["pad_x"] + 0.05, 0.0,
                               clamp["pad_rest_z"] + 0.03 - sample.s_m * 0.5),
                              planar_quat(math.radians(-8.0 * sample.s_m / max(clamp["lift_m"], 1e-9)))),
    }
    result = solver.solve(states, world_targets=world_targets)
    return {
        "frame": frame_idx,
        "time_s": t,
        "states": states,
        "world_targets": {k: v.to_dict() for k, v in world_targets.items()},
        "poses": {k: v.to_dict() for k, v in result.world.items()},
        "violations": result.violations,
        "mechanism": {
            "gear": {k: pair_state[k] for k in ("driver_angle_rad", "driven_angle_rad",
                                                "ratio_abs", "center_distance_m")},
            "slider_crank": {"theta_deg": theta_deg, "x": cx, "z": cz,
                             "rod_angle_deg": s["rod_angle_deg"],
                             "closure_error_m": s["closure_error_m"]},
            "clamp": {"theta_deg": cam_theta, "phase": sample.phase, "lift_m": sample.s_m},
        },
    }


def main():
    scene = json.loads((STAGE / "scenes" / "assembly_scene.json").read_text(encoding="utf-8"))
    tree, joints = build_tree(scene)
    solver = AssemblySolver(tree, joints)
    # closed-loop / follower parts are driven by mechanism world targets
    solver.mark_world_driven(["ConnectingRod", "ClampArm"])

    struct_issues = solver.check_constraints()
    pair = standard_external_pair(
        module_m=scene["motion"]["gear"]["module_m"],
        driver_teeth=scene["motion"]["gear"]["driver_teeth"],
        driven_teeth=scene["motion"]["gear"]["driven_teeth"],
        pressure_angle_deg=scene["motion"]["gear"]["pressure_angle_deg"])
    clamp = scene["motion"]["clamp"]
    cam = CamMotion(law="345", lift_m=clamp["lift_m"], omega_rad_s=1.0,
                    phases=PhaseConfig(
                        rise_start_deg=clamp["rise_start_deg"],
                        rise_end_deg=clamp["rise_end_deg"],
                        high_dwell_end_deg=clamp["high_dwell_end_deg"],
                        return_end_deg=clamp["return_end_deg"]))

    nframes = int(scene["output"]["frames"])
    frames = [drive_frame(scene, i, pair, cam, solver, tree) for i in range(1, nframes + 1)]

    # export assembly.json from the tree (base transforms only)
    assembly_doc = tree.to_dict(joints)
    assembly_doc["metadata"] = {
        "scene": scene["scene_name"], "unit": "m",
        "note": "local transforms are base mounts; driven poses come from joints+mechanisms",
    }
    (OUT / "assembly.json").write_text(json.dumps(assembly_doc, indent=2, ensure_ascii=False),
                                       encoding="utf-8")
    (OUT / "poses.json").write_text(json.dumps(
        {"scene": scene["scene_name"], "fps": scene["fps"], "frames": frames},
        indent=2, ensure_ascii=False), encoding="utf-8")

    validation = {
        "structure": {
            "part_count": len(tree.root.parts()),
            "subassembly_count": len(tree.root.subassemblies()),
            "joint_count": len(joints),
            "issues": struct_issues,
            "world_transform_count": len(tree.world_transforms()),
        },
        "constraints": {
            "types": {t: sum(1 for j in joints if j.type == t)
                      for t in ("fixed", "revolute", "prismatic")},
            "all_issues": struct_issues,
        },
        "frames_driven": nframes,
        "frames_with_violations": sum(1 for f in frames if f["violations"]),
        "reuse": {
            "gear_pair_center_distance_m": pair.center_distance_m,
            "slider_closure_error_max_m": max(
                f["mechanism"]["slider_crank"]["closure_error_m"] for f in frames),
            "clamp_lift_max_m": max(f["mechanism"]["clamp"]["lift_m"] for f in frames),
        },
    }
    (OUT / "assembly_validation.json").write_text(
        json.dumps(validation, indent=2, ensure_ascii=False), encoding="utf-8")
    (OUT / "motion_samples.json").write_text(json.dumps(
        {"samples": [frames[i] for i in (0, 24, 48, 72, 96, 120, 144, 168, 191)]},
        indent=2, ensure_ascii=False), encoding="utf-8")

    print(json.dumps(validation, indent=2, ensure_ascii=False))
    print(f"[build_assembly] parts={validation['structure']['part_count']} "
          f"frames={nframes} violations={validation['frames_with_violations']}")


if __name__ == "__main__":
    main()
