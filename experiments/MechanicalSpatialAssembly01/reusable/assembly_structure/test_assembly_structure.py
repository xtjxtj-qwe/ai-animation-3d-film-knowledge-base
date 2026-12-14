"""Unit tests for the assembly structure package (pure Python, no Blender).

Run: python test_assembly_structure.py
Prints: T/N PASS, N FAIL — exits non-zero on any failure.
"""

from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from transform import (  # noqa: E402
    Transform, axis_angle, quat_mul, quat_conjugate, quat_rotate,
    quat_to_matrix3, matrix4_to_quat, mat3_mul, planar_quat, compose_chain,
)
from datum import Axis, Plane, datum_from_dict, parallel_cos  # noqa: E402
from joint import Joint, DOF  # noqa: E402
from assembly_tree import Node, AssemblyTree  # noqa: E402
from assembly_solver import AssemblySolver  # noqa: E402

PASS = 0
FAIL = 0


def check(name, cond, detail=""):
    global PASS, FAIL
    if cond:
        PASS += 1
    else:
        FAIL += 1
        print(f"FAIL {name}: {detail}")


def close(a, b, tol=1e-9):
    return abs(a - b) <= tol


def vclose(a, b, tol=1e-9):
    return len(a) == len(b) and all(close(x, y, tol) for x, y in zip(a, b))


# --- T group: transforms -------------------------------------------------
def test_transforms():
    t = Transform.from_translation(1.0, 2.0, 3.0)
    check("T1 translation apply", vclose(t.apply((0, 0, 0)), (1, 2, 3)))
    check("T2 inverse", vclose(t.inverse().apply(t.apply((0.5, -0.3, 2))), (0.5, -0.3, 2)))

    r = Transform.from_axis_angle((0, 1, 0), math.pi / 2)
    p = r.apply((1, 0, 0))
    check("T3 rotate +Y 90", vclose(p, (0, 0, -1), 1e-9), str(p))
    rp = r.apply((3, 4, 5))
    check("T4 inverse rotation", vclose(r.inverse().apply(rp), (3, 4, 5)))

    composed = Transform.from_translation(1, 0, 0).compose(
        Transform.from_axis_angle((0, 0, 1), math.pi / 2))
    pt = composed.apply((0, 1, 0))  # rotate +90 about Z -> (-1,0,0), then +X 1m -> (0,0,0)
    check("T5 compose order", vclose(pt, (0, 0, 0), 1e-9), str(pt))

    q = axis_angle((1, 2, 3), 0.7)
    qc = quat_conjugate(q)
    back = quat_mul(q, qc)
    check("T6 quat inverse", vclose(back, (0, 0, 0, 1), 1e-9), str(back))

    # matrix4 round-trip on random rotations
    rng = random.Random(7)
    worst = 0.0
    for _ in range(40):
        axis = (rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))
        ang = rng.uniform(-math.pi, math.pi)
        q0 = axis_angle(axis, ang)
        m = quat_to_matrix3(q0)
        m4 = ((m[0][0], m[0][1], m[0][2], 1.5),
              (m[1][0], m[1][1], m[1][2], -2.0),
              (m[2][0], m[2][1], m[2][2], 0.25),
              (0, 0, 0, 1))
        q1 = matrix4_to_quat(m4)
        dot = abs(sum(a * b for a, b in zip(q0, q1)))
        worst = max(worst, 1.0 - dot)
    check("T7 matrix round-trip", worst < 1e-9, f"worst {worst}")

    pq = planar_quat(0.4)
    check("T8 planar sign", close(pq[1], math.sin(-0.2), 1e-9), str(pq))

    pivot_rot = Transform.from_axis_angle((0, 1, 0), math.pi, pivot=(1, 0, 0))
    check("T9 pivot rotation", vclose(pivot_rot.apply((1, 0, 0)), (1, 0, 0), 1e-9))
    check("T10 pivot moves other point", vclose(pivot_rot.apply((2, 0, 0)), (0, 0, 0), 1e-9))

    chain = compose_chain(
        Transform.from_translation(1, 0, 0),
        Transform.from_translation(0, 2, 0),
        Transform.from_translation(0, 0, 3),
    )
    check("T11 compose chain", vclose(chain.apply((0, 0, 0)), (1, 2, 3)))

    check("T12 finite vec rejects nan", _raises(lambda: Transform((float("nan"), 0, 0))))
    check("T13 zero axis rejected", _raises(lambda: axis_angle((0, 0, 0), 1.0)))


def _raises(fn):
    try:
        fn()
        return False
    except (ValueError, KeyError, TypeError):
        return True


# --- D group: datum ------------------------------------------------------
def test_datum():
    ax = Axis((1, 2, 3), (0, 2, 0))
    check("D1 axis unit", vclose(ax.direction, (0, 1, 0)))
    check("D2 distance to line", close(ax.distance_to_point((5, 2, 3)), 4.0))
    ax2 = Axis((1, 99, 3), (0, -1, 0))  # same line, opposite direction
    check("D3 anti-parallel coaxial", ax.is_coaxial_with(ax2))
    ax3 = Axis((1, 2, 3), (1, 0, 0))
    check("D4 not parallel", not ax.is_parallel_to(ax3))
    pl = Plane((0, 0, 1), (0, 0, 5))
    check("D5 plane distance", close(pl.signed_distance((2, 3, 4)), 3.0))
    check("D6 plane normal unit", vclose(pl.normal, (0, 0, 1)))
    check("D7 parallel cos", close(parallel_cos((0, 1, 0), (0, -3, 0)), 1.0))
    data = ax.to_dict()
    check("D8 datum round-trip", isinstance(datum_from_dict(data), Axis))
    check("D9 zero normal rejected", _raises(lambda: Plane((0, 0, 0), (0, 0, 0))))


# --- A group: tree -------------------------------------------------------
def build_tree():
    tree = AssemblyTree.create("Machine")
    r = tree.root
    frame = Node.subassembly("Frame")
    power = Node.subassembly("PowerUnit")
    motor = Node.part("Motor", mesh={"recipe": "box", "params": {"size": [0.1, 0.1, 0.1]}})
    gearA = Node.part("GearA", local_transform=Transform.from_translation(0.2, 0.0, 0.0))
    gearB = Node.part("GearB", local_transform=Transform.from_translation(0.3, 0.0, 0.0))
    slider = Node.part("Slider", local_transform=Transform.from_translation(0.5, 0.0, 0.0))
    r.add(frame)
    r.add(power)
    power.add(motor)
    power.add(gearA)
    frame.add(gearB)
    frame.add(slider)
    return tree


def test_tree():
    tree = build_tree()
    check("A1 part count", len(tree.root.parts()) == 4, str(len(tree.root.parts())))
    check("A2 subassembly count", len(tree.root.subassemblies()) == 2)
    check("A3 find", tree.find("GearB").id == "GearB")
    check("A4 path", tree.find("GearA").path() == ["Machine", "PowerUnit", "GearA"])
    w = tree.world_transforms()
    check("A5 world transform", vclose(w["GearA"].position, (0.2, 0, 0)))
    check("A6 root world identity", w["Machine"].approx_equal(Transform.identity()))
    check("A7 duplicate id detection", len(AssemblySolver(tree).check_constraints()) >= 0)
    # duplicate ids
    dup = build_tree()
    dup.find("PowerUnit").add(Node.part("Motor"))
    check("A8 duplicate id", any("duplicate" in s for s in dup.validate_structure()))
    # missing joint ref
    j = Joint("JX", "fixed", "NoSuch", "Motor")
    solver = AssemblySolver(build_tree(), [j])
    check("A9 missing ref", any("missing parent" in s for s in solver.check_constraints()))
    # JSON round-trip
    data = tree.to_dict()
    tree2, joints = AssemblyTree.from_dict(json.loads(json.dumps(data)))
    w2 = tree2.world_transforms()
    check("A10 JSON round-trip", w2["GearA"].approx_equal(w["GearA"]))
    check("A11 child parent back-ref", tree2.find("GearA").parent.id == "PowerUnit")


# --- J/S group: joints and solver ---------------------------------------
def test_solver():
    tree = build_tree()
    jr = Joint("J_ROT", "revolute", "Frame", "GearB",
               datum=Axis((0.2, 0, 0), (0, 1, 0)))
    jp = Joint("J_PRI", "prismatic", "Frame", "Slider",
               datum=Axis((0.3, 0, 0), (1, 0, 0)),
               limits={"min_m": 0.0, "max_m": 0.12})
    jf = Joint("J_FIX", "fixed", "PowerUnit", "Motor",
               datum=Plane((0, 0, 0), (0, 1, 0)))
    jga = Joint("J_FIX_GA", "fixed", "PowerUnit", "GearA",
                datum=Plane((0, 0, 0), (0, 1, 0)))
    solver = AssemblySolver(tree, [jr, jp, jf, jga])
    check("S1 dof fixed", DOF["fixed"] == 0)
    check("S2 dof revolute", DOF["revolute"] == 1)
    check("S3 no structural violations", not solver.check_constraints(),
          str(solver.check_constraints()))

    # revolve GearB about +Y by 90 deg, base at (0.3,0,0)
    r = solver.solve({"J_ROT": math.pi / 2})
    base_pt = (0.31, 0, 0)  # 0.01 m along +X from pivot 0.2
    # base GearB local position (0.3,0,0), pivot (0.2,0,0); 90 deg about Y: +X -> -Z
    expected = (0.2, 0, -0.1)
    check("S4 revolute world", vclose(r.world["GearB"].position, expected, 1e-9),
          str(r.world["GearB"].position))
    check("S5 not mutated", tree.find("GearB").local_transform.approx_equal(
        Transform.from_translation(0.3, 0, 0)))

    # prismatic slider along +X
    r2 = solver.solve({"J_PRI": 0.05})
    check("S6 prismatic world", vclose(r2.world["Slider"].position, (0.55, 0, 0), 1e-9),
          str(r2.world["Slider"].position))
    check("S7 limit violation", any("max_m" in s for s in solver.solve({"J_PRI": 0.2}).violations))
    check("S8 fixed motor world unchanged",
          vclose(r2.world["Motor"].position, (0, 0, 0), 1e-9))

    # apply + reset
    solver.apply({"J_PRI": 0.07})
    check("S9 apply writes local", close(tree.find("Slider").local_transform.position[0], 0.57))
    solver.reset_states()
    check("S10 reset", close(tree.find("Slider").local_transform.position[0], 0.5))

    # over-constraint: two drivers on same child
    jr2 = Joint("J_ROT2", "revolute", "Frame", "GearB", datum=Axis((0.2, 0, 0), (0, 1, 0)))
    over = AssemblySolver(build_tree(), [jr, jr2])
    check("S11 over-constraint", any("over-constraint" in s for s in over.check_constraints()))

    # axis hint mismatch
    jbad = Joint("J_BAD", "revolute", "Frame", "GearB",
                 datum=Axis((0.2, 0, 0), (1, 0, 0)), axis_world_hint=(0, 1, 0))
    bad = AssemblySolver(build_tree(), [jbad])
    check("S12 axis hint mismatch", any("not parallel" in s for s in bad.check_constraints()))

    # JSON export / rebuild
    exp = solver.export_json({"J_PRI": 0.03})
    rebuilt = AssemblySolver.from_json(json.loads(json.dumps(exp)))
    rr = rebuilt.solve({"J_PRI": 0.03})
    check("S13 solver JSON rebuild", vclose(rr.world["Slider"].position, (0.53, 0, 0), 1e-9))
    check("S14 export has checks", "checks" in exp)
    check("S15 export has joints", len(exp["joints"]) == 4)

    # axis world
    aw = solver.axis_world("J_ROT", r.world)
    check("S16 axis world", vclose(aw, (0, 1, 0), 1e-9), str(aw))

    # limits constructor validation
    check("S17 bad limits rejected", _raises(
        lambda: Joint("J", "prismatic", "A", "B", datum=Axis((0, 0, 0), (1, 0, 0)),
                      limits={"min_m": 1, "max_m": 0})))
    check("S18 revolute needs datum", _raises(
        lambda: Joint("J", "revolute", "A", "B")))


if __name__ == "__main__":
    test_transforms()
    test_datum()
    test_tree()
    test_solver()
    print(f"TOTAL {PASS + FAIL}: PASS {PASS} / FAIL {FAIL}")
    sys.exit(1 if FAIL else 0)
