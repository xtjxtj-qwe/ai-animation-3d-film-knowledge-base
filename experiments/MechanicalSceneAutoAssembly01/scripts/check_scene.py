"""D-suite: read the built scene back out of Blender and prove it really moves.

Run with::

    blender -b -P scripts/check_scene.py            # opens the saved .blend itself

What it does
------------
1. re-opens ``blend/MechanicalSceneAutoAssembly01.blend`` from disk (a fresh
   file, so nothing in memory can fake the result);
2. walks every frame with ``frame_set`` and reads the *evaluated* ``matrix_world``
   of every animated object - the numbers the renderer actually saw;
3. re-runs the pure-Python runtime on ``validation/scene_plan.json`` and
   compares the two, frame by frame;
4. derives the physical quantities the plan promises (gear ratio, total indexing
   angle, push stroke, clamp gap, cycle repetition) *from the readback only*;
5. writes ``validation/blender_readback.json``.

Every check prints ``PASS``/``FAIL`` and carries the measured numbers, so the
report can quote values instead of adjectives.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Quaternion, Vector

STAGE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(STAGE))

from reusable.motion_runtime import MotionRuntime  # noqa: E402

BLEND = STAGE / "blend" / "MechanicalSceneAutoAssembly01.blend"
PLAN = STAGE / "validation" / "scene_plan.json"
OUT = STAGE / "validation" / "blender_readback.json"

# objects whose motion is quoted in the report
KEY_OBJECTS = [
    "motor_shaft", "driver_gear", "driven_gear", "geneva_crank_arm",
    "geneva_wheel", "index_table", "push_cam", "push_rod", "pusher_head",
    "clamp_link_in", "clamp_link_out", "clamp_pad",
    "workpiece_0", "workpiece_1", "workpiece_2", "workpiece_3",
]
POS_TOL = 5e-4      # 0.5 mm
QUAT_TOL = 5e-3     # ~0.6 deg


def dec(v, n=6):
    return round(float(v), n)


def yaw_of(q):
    """Signed rotation about +Y in radians, taken from a unit quaternion."""
    w, x, y, z = q
    return math.atan2(2.0 * (w * y - x * z), 1.0 - 2.0 * (y * y + z * z))


def unwrap(seq):
    """Accumulate yaw so multi-turn motion does not wrap back to zero."""
    out = []
    total = 0.0
    prev = None
    for a in seq:
        if prev is not None:
            d = (a - prev + math.pi) % (2.0 * math.pi) - math.pi
            total += d
        out.append(total)
        prev = a
    return out


def quat_angle_deg(qa, qb):
    """Angle between two orientations, numerically stable near 0 (no acos of ~1)."""
    d = math.sqrt(sum((a - b) ** 2 for a, b in zip(qa, qb)))
    s = math.sqrt(sum((a + b) ** 2 for a, b in zip(qa, qb)))
    lo, hi = (d, s) if d <= s else (s, d)     # q and -q are the same orientation
    if lo < 1e-12:
        return 0.0
    return math.degrees(2.0 * math.atan2(lo, hi))


def check(cid, ok, detail, extra=None):
    row = {"id": cid, "status": "PASS" if ok else "FAIL", "detail": detail}
    if extra:
        row.update(extra)
    print(f"[{row['status']}] {cid}: {detail}")
    return row


def main():
    if not BLEND.exists():
        raise SystemExit(f"missing {BLEND}; run scripts/build_scene.py first")
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    scene = bpy.context.scene
    frame_start, frame_end = scene.frame_start, scene.frame_end
    fps = scene.render.fps

    names = [o.name for o in bpy.data.objects if o.type == "MESH"]
    animated = [n for n in names if n in KEY_OBJECTS or
                any(n.startswith(p) for p in ("workpiece_", "table_pocket"))]
    missing = [n for n in KEY_OBJECTS if n not in names]

    records = []
    for frame in range(frame_start, frame_end + 1):
        scene.frame_set(frame)
        t = (frame - 1) / fps
        row = {"frame": frame, "time_s": dec(t, 4), "objects": {}}
        for name in animated:
            obj = bpy.data.objects.get(name)
            if obj is None:
                continue
            mw = obj.matrix_world
            loc = mw.to_translation()
            quat = mw.to_quaternion()
            row["objects"][name] = [dec(loc.x), dec(loc.y), dec(loc.z),
                                    dec(quat.x), dec(quat.y), dec(quat.z), dec(quat.w)]
        records.append(row)

    # ------------------------------------------------------------------ compare
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    runtime = MotionRuntime(plan, fps=fps)
    max_pos = 0.0
    max_rot = 0.0
    worst = None
    worst_rot = None
    rot_devs = {}
    for row in records:
        # sample at the exact frame time, not the rounded value stored for humans
        state = runtime.sample(runtime.frame_time(row["frame"]))
        for name, vals in row["objects"].items():
            pose = state.objects.get(name)
            if pose is None:
                continue
            exp = Vector(pose["position"])
            got = Vector(vals[0:3])
            d = (exp - got).length
            dr = quat_angle_deg(vals[3:7], pose["rotation"])
            rot_devs[name] = max(rot_devs.get(name, 0.0), dr)
            if d > max_pos:
                max_pos, worst = d, (row["frame"], name, "position")
            if dr > max_rot:
                max_rot, worst_rot = dr, (row["frame"], name)
    top_rot = sorted(rot_devs.items(), key=lambda kv: -kv[1])[:4]
    print(f"[readback] rotation deviation by object: "
          + ", ".join(f"{k}={v:.4f}deg" for k, v in top_rot))

    # ------------------------------------------------------- physical readback
    def series(name, index):
        return [row["objects"][name][index] for row in records if name in row["objects"]]

    def yaw_series(name):
        return unwrap([yaw_of(row["objects"][name][3:7]) for row in records
                       if name in row["objects"]])

    checks = []
    checks.append(check("D01_READBACK_FRAMES",
                        len(records) >= 96,
                        f"{len(records)} frames read back via matrix_world "
                        f"({frame_start}..{frame_end} @ {fps} fps, {len(animated)} objects each)",
                        {"frames": len(records), "objects": len(animated), "missing": missing}))

    checks.append(check("D02_MATCHES_RUNTIME",
                        (max_pos <= POS_TOL and max_rot <= QUAT_TOL) and not missing,
                        f"max |dpos| = {max_pos * 1000:.3f} mm, max dquat = {max_rot:.3f} deg "
                        f"against the same runtime that authored the keys"
                        + (f" (worst: {worst})" if worst else "")))

    driver = yaw_series("driver_gear")
    driven = yaw_series("driven_gear")
    ratio = (driven[-1] - driven[0]) / (driver[-1] - driver[0]) if driver[-1] != driver[0] else 0.0
    checks.append(check("D03_GEAR_RATIO_READBACK",
                        abs(ratio + 12.0 / 36.0) < 5e-3,
                        f"driver {math.degrees(driver[-1] - driver[0]):+.1f} deg, "
                        f"driven {math.degrees(driven[-1] - driven[0]):+.1f} deg, ratio {ratio:+.4f} "
                        f"(expected -0.3333 = -z1/z2)",
                        {"driver_deg": dec(math.degrees(driver[-1] - driver[0]), 2),
                         "driven_deg": dec(math.degrees(driven[-1] - driven[0]), 2),
                         "ratio": dec(ratio, 4)}))

    wheel = yaw_series("geneva_wheel")
    total = math.degrees(wheel[-1] - wheel[0])
    steps_n = int(round(abs(total) / 90.0))
    incs = [wheel[i] - wheel[i - 1] for i in range(1, len(wheel))]
    sign = 1 if total >= 0 else -1
    against = sum(1 for d in incs if d * sign < -1e-6)
    checks.append(check("D04_INDEX_TOTAL_ANGLE",
                        abs(steps_n * 90.0 - abs(total)) < 1.5 and steps_n >= 2 and against == 0,
                        f"wheel turned {total:+.2f} deg over {len(records) / fps:.2f} s "
                        f"= {steps_n} x {90 if sign > 0 else -90} deg indexing steps, "
                        f"{against} steps against the indexing direction",
                        {"total_deg": dec(total, 2), "steps": steps_n, "against_steps": against}))

    table = yaw_series("index_table")
    table_total = math.degrees(table[-1] - table[0])
    checks.append(check("D05_TABLE_FOLLOWS_WHEEL",
                        abs(table_total - total) < 1.0,
                        f"table turned {table_total:+.2f} deg, wheel {total:+.2f} deg "
                        f"(same shaft, difference {abs(table_total - total):.3f} deg)"))

    # dwell: during each dwell window the wheel must hold still
    hold_frames = 0
    for i in range(1, len(wheel)):
        if abs(wheel[i] - wheel[i - 1]) < 1e-4:
            hold_frames += 1
    duty = hold_frames / max(1, len(wheel) - 1)
    checks.append(check("D06_INDEX_DUTY",
                        0.55 <= duty <= 0.80,
                        f"{hold_frames}/{len(wheel) - 1} frame steps show no wheel rotation "
                        f"(dwell duty {duty * 100:.1f} %, 4-slot Geneva theory 75 %)",
                        {"dwell_duty": dec(duty, 4)}))

    rod_x = series("push_rod", 0)
    stroke = max(rod_x) - min(rod_x)
    checks.append(check("D07_PUSH_STROKE",
                        abs(stroke - 0.075) < 1e-3,
                        f"push rod travelled {stroke * 1000:.2f} mm across the cycle "
                        f"(x {min(rod_x):.4f} .. {max(rod_x):.4f}), cam lift 75.00 mm",
                        {"stroke_m": dec(stroke, 4)}))

    pad_z = series("clamp_pad", 2)
    pad_span = (max(pad_z) - min(pad_z)) * 1000.0
    checks.append(check("D08_CLAMP_TRAVEL",
                        2.0 <= pad_span <= 4.5,
                        f"clamp pad moved {pad_span:.2f} mm vertically "
                        f"(z {min(pad_z):.4f} .. {max(pad_z):.4f}); toggle geometry gives "
                        f"a short high-force stroke, not a long one",
                        {"travel_mm": dec(pad_span, 3)}))

    # every animated object must actually change pose - no frozen prop
    frozen = []
    for name in animated:
        xs = series(name, 0)
        ys = series(name, 1)
        zs = series(name, 2)
        span = max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs))
        rot_span = abs(yaw_series(name)[-1]) if name not in ("push_rod", "pusher_head") else 0.0
        if span < 1e-4 and rot_span < math.radians(1.0):
            frozen.append(name)
    checks.append(check("D09_NO_FROZEN_OBJECT",
                        not frozen,
                        f"{len(animated) - len(frozen)}/{len(animated)} animated objects change "
                        f"pose; frozen: {frozen or 'none'}"))

    # cycle repetition: pose at t and t + cycle_seconds must agree
    cycle_s = float(plan["timeline"]["cycle_seconds"])
    period = int(round(cycle_s * fps))
    rep_err = 0.0
    rep_name = None
    for row in records:
        j = row["frame"] - 1 + period
        if j >= len(records):
            break
        for name in ("geneva_wheel", "push_rod", "clamp_pad"):
            a = row["objects"][name][0:3]
            b = records[j]["objects"][name][0:3]
            d = math.dist(a, b)
            if d > rep_err:
                rep_err, rep_name = d, (row["frame"], name)
    checks.append(check("D10_CYCLE_REPEAT",
                        rep_err < 2e-3,
                        f"poses {cycle_s:.2f} s apart agree within {rep_err * 1000:.3f} mm "
                        f"over {len(records) // period} cycles (worst {rep_name})"))

    # workpieces must travel using the pusher + chute, not just sit there
    moved = {}
    for i in range(4):
        name = f"workpiece_{i}"
        if name not in records[0]["objects"]:
            continue
        first = records[0]["objects"][name]
        last = records[-1]["objects"][name]
        moved[name] = dec(math.dist(first[0:3], last[0:3]), 4)
    travelling = [n for n, d in moved.items() if d > 0.02]
    checks.append(check("D11_WORKPIECE_TRANSPORT",
                        len(travelling) >= 2,
                        f"{len(travelling)}/4 workpieces ended >20 mm from their start pose "
                        f"(displacements {moved})"))

    payload = {
        "stage": "MechanicalSceneAutoAssembly01",
        "blend": str(BLEND.relative_to(STAGE)),
        "fps": fps,
        "frames": len(records),
        "objects_per_frame": len(animated),
        "key_objects": KEY_OBJECTS,
        "tolerances": {"position_m": POS_TOL, "rotation_deg": QUAT_TOL},
        "max_deviation": {"position_m": dec(max_pos), "rotation_deg": dec(max_rot)},
        "checks": checks,
        "summary": {
            "pass": sum(1 for c in checks if c["status"] == "PASS"),
            "fail": sum(1 for c in checks if c["status"] == "FAIL"),
        },
        "records": records,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[readback] {payload['summary']['pass']} PASS / {payload['summary']['fail']} FAIL -> {OUT}")
    print(f"[readback] {len(records)} frames x {len(animated)} objects written")


if __name__ == "__main__":
    main()