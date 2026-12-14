"""Reopen the .blend and read real transforms from ``matrix_world``.

Run with:
  blender -b blend/MechanicalSpatialAssembly01.blend \
      --python scripts/readback_blender.py -- --frames 192

The readback values come only from Blender objects.  The expected values from
poses.json are loaded afterwards for an error comparison; they are never copied
into the reported readback record.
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
    """Stable relative-rotation angle; avoids acos precision loss near 1."""
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    vx = aw * bx - bw * ax + (ay * bz - az * by)
    vy = aw * by - bw * ay + (az * bx - ax * bz)
    vz = aw * bz - bw * az + (ax * by - ay * bx)
    vw = aw * bw + ax * bx + ay * by + az * bz
    return math.degrees(2.0 * math.atan2(math.sqrt(vx * vx + vy * vy + vz * vz),
                                          abs(vw)))


def unwrap(values):
    out = []
    prev = None
    for value in values:
        if prev is not None:
            while value - prev > math.pi:
                value -= 2.0 * math.pi
            while value - prev < -math.pi:
                value += 2.0 * math.pi
        out.append(value)
        prev = value
    return out


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--frames", type=int, default=192)
    args = parser.parse_args(argv)

    expected_doc = json.loads((STAGE / "validation" / "poses.json").read_text(encoding="utf-8"))
    expected = {f["frame"]: f["poses"] for f in expected_doc["frames"]}

    scene = bpy.context.scene
    parts = sorted([o for o in scene.objects if o.get("assembly_kind") == "part"],
                   key=lambda o: o.name)
    if not parts:
        raise SystemExit("no assembly part objects found in reopened .blend")

    total = scene.frame_end
    step = max(1, math.ceil(total / max(args.frames, 1)))
    frame_numbers = list(range(scene.frame_start, total + 1, step))
    records = []
    for frame_no in frame_numbers:
        scene.frame_set(frame_no)
        poses = {}
        for obj in parts:
            mw = obj.matrix_world.copy()
            loc = mw.to_translation()
            q = mw.to_quaternion()
            poses[obj.name] = {
                "position": [float(loc.x), float(loc.y), float(loc.z)],
                "quaternion": [float(q.x), float(q.y), float(q.z), float(q.w)],
            }
        records.append({"frame": frame_no, "poses": poses})

    # --- compute error against solver output (comparison only) -------------
    max_pos_err = 0.0
    max_quat_err_deg = 0.0
    worst_pos = None
    worst_quat = None
    for rec in records:
        exp_frame = expected[min(rec["frame"], max(expected))]
        for name, got in rec["poses"].items():
            want = exp_frame[name]
            pe = math.sqrt(sum((got["position"][i] - want["position"][i]) ** 2
                               for i in range(3)))
            qe = quat_error_deg(got["quaternion"], want["quaternion"])
            if pe > max_pos_err:
                max_pos_err, worst_pos = pe, (rec["frame"], name)
            if qe > max_quat_err_deg:
                max_quat_err_deg, worst_quat = qe, (rec["frame"], name)

    # --- motion evidence from readback only -------------------------------
    def positions(name, axis):
        return [r["poses"][name]["position"][axis] for r in records]

    # Planar angles need the frame_set state for each frame; recompute from
    # the already-read quaternions without touching solver output.
    def planar_from_quat(q):
        x, y, z, w = q
        # rotate local +X by quaternion
        vx = 1.0 - 2.0 * (y * y + z * z)
        vz = 2.0 * (x * z + y * w)
        return math.atan2(vz, vx)

    def angle_series(name):
        return unwrap([planar_from_quat(r["poses"][name]["quaternion"]) for r in records])

    def span(values):
        return max(values) - min(values)

    def total_travel(values):
        return sum(abs(values[i + 1] - values[i]) for i in range(len(values) - 1))

    motion = {
        "BasePlate": {"position_span_m": [span(positions("BasePlate", i)) for i in range(3)]},
        "GearDriver": {"angle_total_rad": total_travel(angle_series("GearDriver"))},
        "GearDriven": {"angle_total_rad": total_travel(angle_series("GearDriven"))},
        "Crank": {"angle_total_rad": total_travel(angle_series("Crank"))},
        "ConnectingRod": {"angle_span_rad": span(angle_series("ConnectingRod"))},
        "Slider": {"x_span_m": span(positions("Slider", 0))},
        "ClampPad": {"z_span_m": span(positions("ClampPad", 2))},
        "ClampArm": {"angle_span_rad": span(angle_series("ClampArm"))},
    }

    checks = {
        "frames_read": len(records),
        "frames_required_min": 96,
        "part_objects": len(parts),
        "no_blender_parenting": all(o.parent is None for o in parts),
        "max_position_error_m": max_pos_err,
        "worst_position_error_at": worst_pos,
        "max_quaternion_error_deg": max_quat_err_deg,
        "worst_quaternion_error_at": worst_quat,
        "frame_fixed_m": span(positions("BasePlate", 0)),
        "gear_driver_rotated_rad": motion["GearDriver"]["angle_total_rad"],
        "gear_driven_rotated_rad": motion["GearDriven"]["angle_total_rad"],
        "crank_rotated_rad": motion["Crank"]["angle_total_rad"],
        "rod_swung_rad": motion["ConnectingRod"]["angle_span_rad"],
        "slider_reciprocated_m": motion["Slider"]["x_span_m"],
        "clamp_moved_m": motion["ClampPad"]["z_span_m"],
    }
    checks["all_pass"] = (
        checks["frames_read"] >= 96
        and checks["no_blender_parenting"]
        and max_pos_err < 1e-5
        and max_quat_err_deg < 0.1  # Blender keyframes store quaternion components as float32
        and checks["frame_fixed_m"] < 1e-6
        and checks["gear_driver_rotated_rad"] > 1.0
        and checks["gear_driven_rotated_rad"] > 0.5
        and checks["crank_rotated_rad"] > 0.5
        and checks["rod_swung_rad"] > 0.01
        and checks["slider_reciprocated_m"] > 0.05
        and checks["clamp_moved_m"] > 0.01
    )

    out = {
        "blend": bpy.data.filepath,
        "source_of_readback": "bpy.types.Object.matrix_world after reopening .blend",
        "comparison_source": "validation/poses.json (not used to fill readback records)",
        "unit": "m",
        "frames": records,
        "motion_from_readback": motion,
        "checks": checks,
    }
    dest = STAGE / "validation" / "blender_readback.json"
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print("[readback] " + json.dumps(checks, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
