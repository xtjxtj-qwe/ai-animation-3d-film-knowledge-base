"""Build two integrated cases: requirement -> plan -> layout -> assembly tree -> poses.

Run from repository root:
  python experiments/MechanicalScenePlanningLayout01/scripts/build_planning_scene.py

No mechanism name and no world coordinate in the requirement files.
Motion is produced by REUSED stage-1..8 modules, not re-derived here.
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
REPO = STAGE.parents[1]
VALID = STAGE / "validation"
SCENES = STAGE / "scenes"
VALID.mkdir(exist_ok=True)
SCENES.mkdir(exist_ok=True)

for p in [
    str(STAGE / "reusable"),
    str(REPO / "experiments" / "MechanicalSpatialAssembly01" / "reusable" / "assembly_structure"),
    str(REPO / "experiments" / "MechanicalSpatialAssembly01" / "reusable" / "spatial_validation"),
    str(REPO / "experiments" / "MechanicalSliderCrank01" / "scripts"),
]:
    if p not in sys.path:
        sys.path.insert(0, p)

from transform import Transform, axis_angle  # noqa: E402
from assembly_tree import AssemblyTree, Node  # noqa: E402
from assembly_solver import AssemblySolver  # noqa: E402
import slider_kinematics as sk  # noqa: E402

from requirement_parser import parse_requirement  # noqa: E402
from mechanism_planner import load_asset_registry, plan  # noqa: E402
from layout_solver import solve_layout  # noqa: E402
from layout_validation import validate_layout  # noqa: E402
from planning_iteration import iterate  # noqa: E402

FPS = 24
FRAMES = 144          # 6.0 s, >96 frames for real readback
IDENTITY = [0.0, 0.0, 0.0, 1.0]

CASES = [
    {
        "id": "CASE_A",
        "title": "旋转输入与往复输出设备",
        "text": ("设计一台设备：旋转输入，输出直线往复运动，目标行程 100mm，"
                 "目标速度 0.2 m/s，工作节拍 2 秒，空间 400×300×250mm。"),
        "kind": "slider_crank",
    },
    {
        "id": "CASE_B",
        "title": "搬运—定位—夹紧工作单元",
        "text": ("搬运—定位—夹紧工作单元：工件搬运，工件定位，工件夹紧，"
                 "设备空间边界 800×400×300mm，工作节拍 4 秒。"),
        "kind": "transfer_clamp",
    },
]


def part(node_id: str, recipe: str, params: dict, offset=(0.0, 0.0, 0.0)) -> Node:
    return Node.part(node_id,
                     mesh={"recipe": recipe, "params": params},
                     local_transform=Transform.from_translation(*offset),
                     metadata={"planning_generated": True})


def quat_y(angle_rad: float) -> list:
    q = axis_angle((0.0, 1.0, 0.0), angle_rad)
    return [float(q[0]), float(q[1]), float(q[2]), float(q[3])]


def pose(position, quaternion=IDENTITY):
    return {"position": [round(float(v), 6) for v in position],
            "quaternion": [round(float(v), 6) for v in quaternion]}


def build_tree(case: dict, plan_doc: dict, layout: dict) -> tuple[AssemblyTree, dict]:
    tree = AssemblyTree.create(case["id"])
    root = tree.root
    frame = root.add(Node.subassembly("Frame"))
    base_size = [0.46, 0.16, 0.02] if case["kind"] == "slider_crank" else [0.80, 0.36, 0.02]
    frame.add(part("BasePlate", "box", {"size": base_size}))

    placements = layout.get("placements", [])
    center = placements[0]["position"] if placements else [0.0, 0.0, 0.1]

    if case["kind"] == "slider_crank":
        power = root.add(Node.subassembly("PowerUnit"))
        recip = root.add(Node.subassembly("ReciprocatingUnit"))
        frame.add(part("GuideRail", "box", {"size": [0.30, 0.03, 0.016]}))
        power.add(part("Motor", "cylinder", {"radius": 0.035, "depth": 0.05, "axis": "Y"}))
        power.add(part("Crank", "cylinder", {"radius": 0.05, "depth": 0.018, "axis": "Y"}))
        recip.add(part("ConnectingRod", "bar", {"length": 0.15, "section": [0.016, 0.016]}))
        recip.add(part("Slider", "box", {"size": [0.05, 0.05, 0.035]}))
        recip.add(part("Workpiece", "box", {"size": [0.035, 0.035, 0.025]}))
    else:
        transfer = root.add(Node.subassembly("TransferUnit"))
        clamp = root.add(Node.subassembly("ClampUnit"))
        frame.add(part("Worktable", "box", {"size": [0.34, 0.22, 0.02]}))
        transfer.add(part("TransferRail", "box", {"size": [0.50, 0.03, 0.018]}))
        transfer.add(part("Workpiece", "box", {"size": [0.05, 0.05, 0.03]}))
        # NOTE: no Locator part is created. locating capability is missing.
        clamp.add(part("ClampBase", "box", {"size": [0.10, 0.08, 0.02]}))
        clamp.add(part("ClampArm", "bar", {"length": 0.14, "section": [0.014, 0.014]}))
        clamp.add(part("ClampPad", "toggle_pad", {"width": 0.04, "depth": 0.04, "height": 0.012}))
    return tree, {"base_center": center, "placement_count": len(placements)}


def generate_poses(case: dict, tree: AssemblyTree, layout: dict) -> dict:
    placements = layout.get("placements", [])
    c = placements[0]["position"] if placements else [0.0, 0.0, 0.1]
    by_mech = {p["mechanism_id"]: p["position"] for p in placements}
    c2 = (by_mech.get("MECH-TGL-001") or by_mech.get("MECH-IDX-001")
          or (placements[1]["position"] if len(placements) > 1 else [c[0] + 0.30, c[1], c[2]]))
    frames = []

    for f in range(1, FRAMES + 1):
        t = (f - 1) / FPS
        poses = {}
        if case["kind"] == "slider_crank":
            r, rod = 0.05, 0.15
            # 2 s period -> 48 frames per revolution; 3 revolutions in 144 frames.
            theta = 360.0 * ((f - 1) % 48) / 48.0
            state = sk.solve(theta, r=r, rod_l=rod)   # REUSED mechanism module
            bx, bz = state["B"]
            cx, cz = state["C"]
            bx_w, bz_w = c[0] + bx, c[2] + bz
            cx_w, cz_w = c[0] + cx, c[2] + cz
            poses["BasePlate"] = pose([c[0], c[1], 0.01])
            poses["GuideRail"] = pose([c[0] + 0.05, c[1], c[2] - 0.02])
            poses["Motor"] = pose([c[0] - 0.14, c[1], c[2]])
            poses["Crank"] = pose([c[0], c[1], c[2]], quat_y(math.radians(theta)))
            dx, dz = cx_w - bx_w, cz_w - bz_w
            poses["ConnectingRod"] = pose([(bx_w + cx_w) / 2, c[1], (bz_w + cz_w) / 2],
                                          quat_y(-math.atan2(dz, dx)))
            poses["Slider"] = pose([cx_w, c[1], cz_w])
            poses["Workpiece"] = pose([cx_w, c[1], cz_w + 0.03])
            state_note = {"theta_deg": theta, "closure_error_m": state["closure_error_m"],
                          "slider_x_m": cx, "source": "MechanicalSliderCrank01/scripts/slider_kinematics.py"}
        else:
            # 4 s cycle = 96 frames. Workpiece transfer + clamp; no locator motion.
            phase = 2.0 * math.pi * ((f - 1) % 96) / 96.0
            travel = 0.10 * (1.0 - math.cos(phase)) / 2.0
            ct = by_mech.get("MECH-IDX-001", c)
            poses["BasePlate"] = pose([c[0], c[1], 0.01])
            poses["Worktable"] = pose([ct[0], ct[1], ct[2] - 0.03])
            poses["TransferRail"] = pose([ct[0], ct[1], ct[2]])
            poses["Workpiece"] = pose([ct[0] - 0.18 + travel, ct[1], ct[2] + 0.025])
            clamp_angle = 0.35 * math.sin(phase + math.pi / 2)
            poses["ClampBase"] = pose([c2[0], c2[1], c2[2] - 0.04])
            poses["ClampArm"] = pose([c2[0], c2[1], c2[2] + 0.05], quat_y(clamp_angle))
            poses["ClampPad"] = pose([c2[0] + 0.06 * math.sin(clamp_angle),
                                      c2[1], c2[2] + 0.09 - 0.02 * math.cos(clamp_angle)])
            state_note = {"phase_rad": phase, "transfer_m": travel,
                          "locator_present": False,
                          "source": "planned incomplete方案; locating asset missing"}
        frames.append({"frame": f, "time_s": round(t, 6), "states": state_note, "poses": poses})
    return {"scene": case["id"], "fps": FPS, "frames": frames}


def node_dict(node: Node) -> dict:
    return {
        "id": node.id, "kind": node.kind,
        "local_transform": node.local_transform.to_dict(),
        "mesh": node.mesh,
        "children": [node_dict(c) for c in node.children],
        "metadata": node.metadata,
    }


def build_case(case: dict, registry) -> dict:
    requirement = parse_requirement(case["text"], case["id"] + "-REQ")
    (SCENES / (case["id"] + "_requirement.json")).write_text(
        json.dumps({"id": case["id"] + "-REQ", "text": case["text"],
                    "note": "functional requirement only; no mechanism names, no part coordinates"},
                   indent=2, ensure_ascii=False), encoding="utf-8")

    current = iterate(requirement, registry=registry, max_iterations=2)
    plan_doc = current["final_plan"]
    layout = current["final_layout"]
    validation = current["final_validation"]
    tree, info = build_tree(case, plan_doc, layout)
    poses = generate_poses(case, tree, layout)

    parts = [n.id for n in tree.root.walk() if n.kind == "part"]
    assembly_doc = {
        "assembly": node_dict(tree.root),
        "joints": [],
        "part_ids": parts,
        "planning_source": {
            "plan_status": plan_doc["status"],
            "mechanisms": [c["asset_id"] for c in (plan_doc["recommended"]["chain"]
                                                   if plan_doc["recommended"] else [])],
            "unmet": [u["capability"] for u in plan_doc["unmet_requirements"]],
            "layout_positions": {p["component_id"]: p["position"] for p in layout["placements"]},
            "note": "local transforms are offsets from computed datums; world poses come from poses.json",
        },
    }
    # Structural validation reuses stage-8 assembly solver API.
    solver = AssemblySolver(tree)
    # Poses are solved by reused mechanism modules and injected as world targets;
    # stage-8 API marks them world-driven to avoid false under-constraint hints.
    solver.mark_world_driven(parts)
    solve_result = solver.solve({})
    solver_report = {
        "ok": not solve_result.violations,
        "violations": list(solve_result.violations),
        "world_nodes": len(solve_result.world),
    }

    out = {
        "case": case["id"], "title": case["title"], "frames": FRAMES, "fps": FPS,
        "requirement": requirement, "plan": plan_doc, "layout": layout,
        "validation": validation, "assembly": assembly_doc, "poses": poses,
        "assembly_solver": solver_report, "tree_info": info,
    }
    (VALID / (case["id"] + "_planning.json")).write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    (VALID / (case["id"] + "_assembly.json")).write_text(
        json.dumps(assembly_doc, indent=2, ensure_ascii=False), encoding="utf-8")
    (VALID / (case["id"] + "_poses.json")).write_text(
        json.dumps(poses, indent=2, ensure_ascii=False), encoding="utf-8")
    (VALID / (case["id"] + "_layout.json")).write_text(
        json.dumps(layout, indent=2, ensure_ascii=False), encoding="utf-8")
    (SCENES / (case["id"] + "_scene.json")).write_text(json.dumps({
        "scene_name": case["id"], "title_zh": case["title"], "stage": "09",
        "unit": "m", "fps": FPS, "duration_s": FRAMES / FPS,
        "output": {"resolution": [1280, 720], "frames": FRAMES},
        "camera_rig": [{
            "name": "camera_main",
            "location": [-0.55, -1.35, 0.55] if case["kind"] == "slider_crank"
                        else [-0.65, -1.65, 0.65],
            "target": [0.05, 0.0, 0.10] if case["kind"] == "slider_crank"
                      else [0.10, 0.0, 0.10],
            "lens": 42.0, "main": True,
        }],
        "planning": True,
    }, indent=2, ensure_ascii=False), encoding="utf-8")

    return {
        "case": case["id"], "status": current["final_status"],
        "mechanisms": [c["asset_id"] for c in (plan_doc["recommended"]["chain"]
                                               if plan_doc["recommended"] else [])],
        "unmet": [u["capability"] for u in plan_doc["unmet_requirements"]],
        "parts": parts, "frames": FRAMES, "solver": solver_report,
        "layout_positions": info,
    }


def main():
    registry = load_asset_registry()
    summary = [build_case(case, registry) for case in CASES]
    (VALID / "integrated_cases_summary.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
