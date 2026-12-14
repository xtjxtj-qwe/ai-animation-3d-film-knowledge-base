"""Minimal runnable example of the assembly structure module (no Blender).

Run: python examples/assembly_minimal_example.py
Shows: build tree -> datum -> joints -> drive -> world transforms -> JSON round-trip.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "reusable" / "assembly_structure"))

from transform import Transform  # noqa: E402
from datum import Axis, Plane  # noqa: E402
from joint import Joint  # noqa: E402
from assembly_tree import Node, AssemblyTree  # noqa: E402
from assembly_solver import AssemblySolver  # noqa: E402


def main():
    tree = AssemblyTree.create("MiniMachine")
    base = tree.root.add(Node.subassembly("Base"))
    base.add(Node.part("Motor", local_transform=Transform.from_translation(0, 0, 0)))
    base.add(Node.part("Crank", local_transform=Transform.from_translation(0.2, 0, 0)))
    base.add(Node.part("Slider", local_transform=Transform.from_translation(0.4, 0, 0)))

    joints = [
        Joint("J_MOTOR_FIX", "fixed", "Base", "Motor", datum=Plane((0, 0, 0), (0, 1, 0))),
        Joint("J_CRANK_REV", "revolute", "Base", "Crank",
              datum=Axis((0.2, 0, 0), (0, 1, 0))),
        Joint("J_SLIDER_PRI", "prismatic", "Base", "Slider",
              datum=Axis((0.4, 0, 0), (1, 0, 0)), limits={"min_m": 0.0, "max_m": 0.1}),
    ]
    solver = AssemblySolver(tree, joints)
    print("structure issues:", solver.check_constraints())

    # drive crank 90 deg, slider 0.06 m
    result = solver.solve({"J_CRANK_REV": math.pi / 2, "J_SLIDER_PRI": 0.06})
    for name in ("Motor", "Crank", "Slider"):
        pos = result.world[name].position
        print(f"{name:8s} world pos = ({pos[0]:.4f}, {pos[1]:.4f}, {pos[2]:.4f})")

    # export -> rebuild -> re-solve
    doc = solver.export_json({"J_CRANK_REV": math.pi / 2, "J_SLIDER_PRI": 0.06})
    tree2, joints2 = AssemblyTree.from_dict(json.loads(json.dumps(doc)))
    solver2 = AssemblySolver(tree2, joints2)
    rebuilt = solver2.solve(doc["joint_states"])
    ok = all(rebuilt.world[k].approx_equal(result.world[k]) for k in result.world)
    print("JSON round-trip world transforms equal:", ok)
    print("ASSEMBLY_MINIMAL_EXAMPLE_OK" if ok else "ASSEMBLY_MINIMAL_EXAMPLE_FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
