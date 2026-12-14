"""Reopen .blend and read REAL matrix_world values (stage 9).

Run:
  blender -b blend/CASE_A.blend --python scripts/readback_blender.py -- --case CASE_A --frames 144

The readback record is produced ONLY from Blender objects.  poses.json is
loaded afterwards for comparison and is never copied into the readback data.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent


def quat_error_deg(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    vx = aw * bx - bw * ax + (ay * bz - az * by)
    vy = aw * by - bw * ay + (az * bx - ax * bz)
    vz = aw * bz - bw * az + (ax * by - ay * bx)
    vw = aw * bw + ax * bx + ay * by + az * bz
    return math.degrees(2.0 * math.atan2(math.sqrt(vx * vx + vy * vy + vz * vz), abs(vw)))


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--case", required=True, choices=["CASE_A", "CASE_B"])
    parser.add_argument("--frames", type=int, default=96)
    args = parser.parse_args(argv)

    expected_doc = json.loads((STAGE / "validation" / f"{args.case}_poses.json").read_text(encoding="utf-8"))
    expected = {int(f["frame"]): f["poses"] for f in expected_doc["frames"]}

    scene = bpy.context.scene
    parts = sorted([o for o in scene.objects if o.get("planned_part")], key=lambda o: o.name)
    if not parts:
        raise SystemExit("no planned_part objects found in reopened .blend")

    total = scene.frame_end
    step = max(1, math.ceil(total / max(args.frames, 1)))
    frame_numbers = list(range(scene.frame_start, total + 1, step))
    records = []
    for frame_no in frame_numbers:
        scene.frame_set(frame_no)
        poses = {}
        for obj in parts:
            mw = obj.matrix_world.copy()          # REAL Blender readback
            loc = mw.to_translation()
            q = mw.to_quaternion()
            poses[obj.name] = {
                "position": [float(loc.x), float(loc.y), float(loc.z)],
                "quaternion": [float(q.x), float(q.y), float(q.z), float(q.w)],
            }
        records.append({"frame": frame_no, "poses": poses})

    max_pos_err = 0.0
    max_quat_err = 0.0
    worst_pos, worst_quat = None, None
    for rec in records:
        exp = expected[min(rec["frame"], max(expected))]
        for name, actual in rec["poses"].items():
            if name not in exp:
                continue
            e_pos = math.dist(actual["position"], exp[name]["position"])
            e_q = quat_error_deg(actual["quaternion"], exp[name]["quaternion"])
            if e_pos > max_pos_err:
                max_pos_err, worst_pos = e_pos, (rec["frame"], name)
            if e_q > max_quat_err:
                max_quat_err, worst_quat = e_q, (rec["frame"], name)

    tol_pos, tol_quat = 1e-5, 1e-3
    passed = max_pos_err <= tol_pos and max_quat_err <= tol_quat
    report = {
        "case": args.case,
        "source": "Blender matrix_world after reopening .blend",
        "reopened_file": str(bpy.data.filepath),
        "frame_count": len(records),
        "part_count": len(parts),
        "frames": records,
        "comparison": {
            "expected_source": f"validation/{args.case}_poses.json",
            "max_position_error_m": max_pos_err,
            "max_quaternion_error_deg": max_quat_err,
            "worst_position": worst_pos,
            "worst_quaternion": worst_quat,
            "tolerance_position_m": tol_pos,
            "tolerance_quaternion_deg": tol_quat,
        },
        "status": "PASS" if passed else "FAIL",
        "note": "Readback values come only from Blender objects; expected poses are comparison-only.",
    }
    out = STAGE / "validation" / f"{args.case}_blender_readback.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print("[stage9_readback] " + json.dumps({
        "case": args.case, "frames": report["frame_count"],
        "parts": report["part_count"], "status": report["status"],
        "max_position_error_m": max_pos_err, "max_quaternion_error_deg": max_quat_err,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
