"""Migration probe: read stage-07 objects through the stage-08 assembly module.

This does NOT modify or re-render stage 07.  It demonstrates that the new
Part / SubAssembly / Assembly / Joint data layer can ingest an existing scene.

Only the portable constraint subset (fixed / revolute / prismatic) is mapped.
Stage-07-only bindings (point2d, orbit, point_link, workpiece) are listed as
unmapped and become an explicit GAP instead of being mislabelled as joints.
"""

from __future__ import annotations

import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
REPO = STAGE.parents[1]
sys.path.insert(0, str(STAGE / "reusable" / "assembly_structure"))

from transform import Transform  # noqa: E402
from datum import Axis, Plane  # noqa: E402
from joint import Joint  # noqa: E402
from assembly_tree import Node, AssemblyTree  # noqa: E402
from assembly_solver import AssemblySolver  # noqa: E402

S07 = REPO / "experiments" / "MechanicalSceneTransferValidation01"
AXIS = {"X": (1, 0, 0), "Y": (0, 1, 0), "Z": (0, 0, 1)}


def pose_from_readback(record, name, fallback=None):
    data = record.get("objects", {}).get(name)
    if data:
        pos = list(data[:3])
        quat = list(data[3:7])  # stage-07 stores [x, y, z, w]
        return Transform(pos, quat)
    if fallback:
        return Transform.from_translation(*fallback)
    return Transform.identity()


def main():
    plan = json.loads((S07 / "validation" / "scene_plan.json").read_text(encoding="utf-8"))
    readback = json.loads((S07 / "validation" / "blender_readback.json").read_text(encoding="utf-8"))
    first = readback["records"][0]

    tree = AssemblyTree.create("Stage07Imported")
    groups = {}
    joints = []
    unmapped = []
    part_count = 0

    items = ([("static", x) for x in plan["static_objects"]] +
             [("animated", x) for x in plan["objects"]])
    grouped = defaultdict(list)
    for kind, item in items:
        grouped[item.get("group", "ungrouped")].append((kind, item))

    for group, entries in grouped.items():
        groups[group] = tree.root.add(Node.subassembly(group))
        for kind, item in entries:
            name = item["name"]
            pose = pose_from_readback(first, name, item.get("position"))
            node = Node.part(
                name,
                mesh=item.get("mesh", {"recipe": "unknown", "params": {}}),
                local_transform=pose,
            )
            groups[group].add(node)
            part_count += 1

            binding = item.get("binding", {})
            btype = binding.get("type")
            if kind == "static":
                joints.append(Joint(f"IMP_FIX_{name}", "fixed", group, name,
                                    datum=Plane(pose.position, (0, 1, 0)),
                                    note="stage-07 static object imported"))
            elif btype == "revolute":
                center = binding.get("center", pose.position)
                axis = AXIS.get(binding.get("axis", "Y"), (0, 1, 0))
                joints.append(Joint(f"IMP_REV_{name}", "revolute", group, name,
                                    datum=Axis(center, axis),
                                    note="mapped from stage-07 revolute binding"))
            elif btype == "prismatic":
                base = binding.get("base", pose.position)
                axis = AXIS.get(binding.get("axis", "X"), (1, 0, 0))
                joints.append(Joint(f"IMP_PRI_{name}", "prismatic", group, name,
                                    datum=Axis(base, axis),
                                    note="mapped from stage-07 prismatic binding"))
            else:
                unmapped.append({"object": name, "group": group,
                                 "binding_type": btype,
                                 "reason": "no equivalent stage-08 mechanical joint"})

    for joint in joints:
        tree.joints[joint.id] = joint

    solver = AssemblySolver(tree, joints)
    issues = solver.check_constraints()
    world = tree.world_transforms()

    # Reconstructibility: imported local poses sit directly under identity
    # subassemblies, so world transforms must equal the original readback.
    max_err = 0.0
    for kind, item in items:
        name = item["name"]
        got = world[name].position
        want = pose_from_readback(first, name, item.get("position")).position
        max_err = max(max_err, max(abs(got[i] - want[i]) for i in range(3)))

    out = {
        "source": {
            "plan": "experiments/MechanicalSceneTransferValidation01/validation/scene_plan.json",
            "readback_frame_1": "experiments/MechanicalSceneTransferValidation01/validation/blender_readback.json",
        },
        "target_module": "experiments/MechanicalSpatialAssembly01/reusable/assembly_structure",
        "scope": "partial assembly import (structure + constraint subset), not stage-07 motion re-solve",
        "part_count": part_count,
        "subassembly_count": len(groups),
        "joint_count": len(joints),
        "mapped_joint_types": {t: sum(1 for j in joints if j.type == t)
                               for t in ("fixed", "revolute", "prismatic")},
        "unmapped_bindings": unmapped,
        "solver_issues": issues,
        "max_world_position_reconstruction_error_m": max_err,
        "assembly": tree.to_dict(joints),
    }
    dest = STAGE / "validation" / "stage07_assembly_import.json"
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print("[stage07_import] " + json.dumps(
        {k: out[k] for k in ("part_count", "subassembly_count", "joint_count",
                             "mapped_joint_types", "max_world_position_reconstruction_error_m")},
        indent=2, ensure_ascii=False))
    print(f"[stage07_import] unmapped={len(unmapped)} solver_issues={len(issues)}")


if __name__ == "__main__":
    main()
