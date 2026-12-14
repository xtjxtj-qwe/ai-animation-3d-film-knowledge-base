"""Stage-07 task 4: reopen the .blend and prove the unit really runs.

Nothing in this file trusts the runtime, the plan or the render.  It re-opens
``blend/MechanicalSceneTransferValidation01.blend`` from disk, walks every frame
with ``frame_set`` and reads the evaluated ``matrix_world`` of every animated
object.  Every physical claim in ``MIGRATION_VALIDATION_REPORT.md`` is derived
from those numbers:

    D04 ram stroke           -> carriage x span
    D05 advance / return     -> per-cycle x profile
    D06 quick return         -> measured return/forward duration vs (pi-2b)/(pi+2b)
    D07 workpiece follows    -> workpiece x vs head x during the forward stroke
    D08 workpiece holds      -> workpiece x during the clamp-closed window
    D09 clamp actuates       -> pad z span and pad-to-block gap
    D10 event order          -> clamp close < clamp open < ejection, per cycle
    D13 no backtrack         -> workpiece x is monotone non-decreasing
    D14 clamp yoke           -> yoke really translates and tracks clamp_pad exactly

Every animated object declared by the plan must appear in KEY_OBJECTS.  An object
left out of the readback is *not* VERIFIED, so the list is checked against the
plan's animated objects before the frames are read.

Run with::

    blender -b -P scripts/check_transfer_scene.py
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
sys.path.insert(0, str(STAGE))

from transfer import bootstrap  # noqa: E402

bootstrap.register()

from motion_runtime import MotionRuntime  # noqa: E402

BLEND = STAGE / "blend" / "MechanicalSceneTransferValidation01.blend"
PLAN = STAGE / "validation" / "scene_plan.json"
OUT = STAGE / "validation" / "blender_readback.json"

KEY_OBJECTS = [
    "motor_shaft", "driver_gear", "driven_gear", "reduced_shaft",
    "wq_crank_disc", "wq_crank_pin", "wq_lever", "wq_link", "wq_slider_pin",
    "carriage_body", "carriage_head", "clamp_cam",
    "clamp_pad", "clamp_link_in", "clamp_link_out", "clamp_pin", "clamp_yoke",
    "workpiece_0", "workpiece_1", "workpiece_2", "workpiece_3",
]
POS_TOL = 5e-4      # 0.5 mm
QUAT_TOL = 5e-3     # ~0.6 deg


def dec(value, digits=6):
    return round(float(value), digits)


def yaw_of(q):
    w, x, y, z = q
    return math.atan2(2.0 * (w * y - x * z), 1.0 - 2.0 * (y * y + z * z))


def unwrap(seq):
    out, total, prev = [], 0.0, None
    for a in seq:
        if prev is not None:
            total += (a - prev + math.pi) % (2.0 * math.pi) - math.pi
        out.append(total)
        prev = a
    return out


def quat_angle_deg(qa, qb):
    d = math.sqrt(sum((a - b) ** 2 for a, b in zip(qa, qb)))
    s = math.sqrt(sum((a + b) ** 2 for a, b in zip(qa, qb)))
    lo, hi = (d, s) if d <= s else (s, d)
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
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    timeline = plan["timeline"]
    cycle = float(timeline["cycle_seconds"])

    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    scene = bpy.context.scene
    frame_start, frame_end = scene.frame_start, scene.frame_end
    fps = scene.render.fps

    names = [o.name for o in bpy.data.objects if o.type == "MESH"]
    missing = [n for n in KEY_OBJECTS if n not in names]
    animated = [n for n in names if n in KEY_OBJECTS or n.startswith("workpiece_")]
    # Coverage is a check, not a documentation claim: every object the plan marks
    # animated must be in the per-frame record.  clamp_yoke was omitted once and
    # was therefore *not* verified, even though the scene was correct.
    plan_animated = [o["name"] for o in plan["objects"] if o.get("animated")]
    uncovered = [n for n in plan_animated if n not in animated]

    records = []
    for frame in range(frame_start, frame_end + 1):
        scene.frame_set(frame)
        row = {"frame": frame, "time_s": dec((frame - 1) / fps, 4), "objects": {}}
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

    # ---------------------------------------------------- runtime agreement
    runtime = MotionRuntime(plan, fps=fps)
    max_pos = max_rot = 0.0
    worst = None
    for row in records:
        state = runtime.sample(runtime.frame_time(row["frame"]))
        for name, vals in row["objects"].items():
            pose = state.objects.get(name)
            if pose is None:
                continue
            d = (Vector(pose["position"]) - Vector(vals[0:3])).length
            dr = quat_angle_deg(vals[3:7], pose["rotation"])
            if d > max_pos:
                max_pos, worst = d, (row["frame"], name)
            max_rot = max(max_rot, dr)

    def series(name, index):
        return [row["objects"][name][index] for row in records if name in row["objects"]]

    def yaw_series(name):
        return unwrap([yaw_of(row["objects"][name][3:7]) for row in records
                       if name in row["objects"]])

    checks = []
    checks.append(check("D01_READBACK_FRAMES", len(records) >= 96 and not uncovered,
                        f"{len(records)} frames read back via matrix_world "
                        f"({frame_start}..{frame_end} @ {fps} fps, {len(animated)} objects each; "
                        f"plan coverage {len(plan_animated) - len(uncovered)}/{len(plan_animated)})",
                        {"frames": len(records), "objects": len(animated),
                         "plan_animated": len(plan_animated), "missing": missing,
                         "uncovered": uncovered}))

    checks.append(check("D02_MATCHES_RUNTIME",
                        max_pos <= POS_TOL and max_rot <= QUAT_TOL and not missing,
                        f"max |dpos| = {max_pos * 1000:.3f} mm, max dquat = {max_rot:.3f} deg "
                        f"against the runtime that authored the keys"
                        + (f" (worst {worst})" if worst else "")))

    driver, driven = yaw_series("driver_gear"), yaw_series("driven_gear")
    ratio = ((driven[-1] - driven[0]) / (driver[-1] - driver[0])) if driver[-1] != driver[0] else 0.0
    checks.append(check("D03_GEAR_RATIO",
                        abs(ratio + 12.0 / 24.0) < 5e-3,
                        f"driver {math.degrees(driver[-1] - driver[0]):+.1f} deg, "
                        f"driven {math.degrees(driven[-1] - driven[0]):+.1f} deg, "
                        f"ratio {ratio:+.4f} (expected -0.5000 = -z1/z2)",
                        {"ratio": dec(ratio, 4)}))

    # ------------------------------------------------------------ carriage
    car_x = series("carriage_body", 0)
    stroke = max(car_x) - min(car_x)
    checks.append(check("D04_RAM_STROKE", abs(stroke - 0.1201) < 1.5e-3,
                        f"carriage travelled {stroke * 1000:.2f} mm "
                        f"(x {min(car_x):.4f} .. {max(car_x):.4f}); Whitworth stroke 120.1 mm",
                        {"stroke_m": dec(stroke, 4)}))

    times = [row["time_s"] for row in records]
    period_frames = int(round(cycle * fps))
    reversals, fwd_times, ret_times = [], [], []
    for start in range(0, len(records) - period_frames, period_frames):
        window = car_x[start:start + period_frames + 1]
        if not window:
            continue
        peak = window.index(max(window))
        reversals.append((start + peak, times[start + peak]))
        fwd_times.append(times[start + peak] - times[start])
        ret_times.append(times[start + period_frames] - times[start + peak])
    cycles_seen = len(reversals)
    checks.append(check("D05_ADVANCE_AND_RETURN",
                        cycles_seen >= 2 and all(f > 0.3 and r > 0.3 for f, r in zip(fwd_times, ret_times)),
                        f"{cycles_seen} complete cycles; per cycle the carriage advances for "
                        f"{fwd_times[0]:.3f} s and returns for {ret_times[0]:.3f} s "
                        f"(reversal at t={reversals[0][1]:.3f} s)" if reversals else "no cycle found",
                        {"cycles": cycles_seen,
                         "forward_s": [dec(v, 4) for v in fwd_times],
                         "return_s": [dec(v, 4) for v in ret_times]}))

    cp = next(s for s in plan["selections"] if s["adapter"] == "whitworth")["params"]
    expected = cp["return_fraction"] / cp["forward_fraction"]
    measured = (sum(ret_times) / sum(fwd_times)) if fwd_times else 0.0
    checks.append(check("D06_QUICK_RETURN",
                        abs(measured - expected) < 0.06,
                        f"measured return/forward = {measured:.4f}, "
                        f"theory (pi-2b)/(pi+2b) = {expected:.4f} "
                        f"(beta = {math.degrees(cp['beta_rad']):.3f} deg, quick ratio "
                        f"{cp['quick_ratio']:.3f})",
                        {"measured": dec(measured, 4), "theory": dec(expected, 4)}))

    # ------------------------------------------------------------ workpiece
    head_off = float(cp["head_offset_m"])
    half_block = float(cp["block_size_m"]) / 2.0
    work_x = float(cp["work_x_m"])
    wp_x = series("workpiece_0", 0)
    # every per-cycle claim below is made on cycle 0 only: workpiece_0 is the one
    # being delivered then, so there is exactly one clamp window and one ejection
    eject_frame = None
    for i in range(1, period_frames):
        if wp_x[i] > wp_x[i - 1] + 1e-9 and wp_x[i - 1] >= work_x - 1e-6:
            eject_frame = i
            break
    follow_err = 0.0
    follow_frames = 0
    # only while the ram is still advancing: after the reversal min(head+b/2, work_x)
    # drops below the work position and the block is held by friction on the rails
    forward_limit = reversals[0][0] if reversals else period_frames
    for i in range(forward_limit):
        if eject_frame is not None and i >= eject_frame:
            break
        head = car_x[i] + head_off
        expected_x = min(head + half_block, work_x)
        if expected_x < work_x - 1e-9:      # still being pushed
            follow_err = max(follow_err, abs(wp_x[i] - expected_x))
            follow_frames += 1
    checks.append(check("D07_WORKPIECE_FOLLOWS_RAM",
                        follow_frames > 10 and follow_err < 1e-3,
                        f"over {follow_frames} frames of the forward stroke the block tracks "
                        f"head + b/2 within {follow_err * 1000:.4f} mm; it reached the work "
                        f"position x = {max(wp_x[:eject_frame or period_frames]):.4f} m "
                        f"(planned {work_x:.4f} m)",
                        {"max_follow_error_m": dec(follow_err, 6), "frames": follow_frames}))

    pad_z = series("clamp_pad", 2)
    block_top = float(plan["layout"]["rail"]["top_z"]) + float(cp["block_size_m"])
    gaps = [z - block_top for z in pad_z]
    closed_frames = [i for i, g in enumerate(gaps) if g < 5e-4]
    closed_cycle0 = [i for i in closed_frames if i < period_frames]
    span = (max(pad_z) - min(pad_z)) * 1000.0
    checks.append(check("D08_CLAMP_ACTUATES",
                        3.0 <= span <= 3.8 and len(closed_frames) >= 3,
                        f"pad moved {span:.2f} mm vertically (z {min(pad_z):.4f} .. {max(pad_z):.4f}), "
                        f"gap to block top {min(gaps) * 1000:.3f}..{max(gaps) * 1000:.3f} mm, "
                        f"closed for {len(closed_frames)} frames",
                        {"travel_mm": dec(span, 3), "closed_frames": len(closed_frames)}))

    hold_err = 0.0
    car_travel = 0.0
    if closed_cycle0:
        base = closed_cycle0[0]
        for i in closed_cycle0:
            hold_err = max(hold_err, abs(wp_x[i] - wp_x[base]))
            car_travel = max(car_travel, abs(car_x[i] - car_x[base]))
    checks.append(check("D09_HOLDS_WHILE_RAM_RETURNS",
                        bool(closed_cycle0) and hold_err < 1e-6 and car_travel > 5e-3,
                        f"while clamped the block moved {hold_err * 1000:.6f} mm "
                        f"({len(closed_cycle0)} frames) although the carriage moved "
                        f"{car_travel * 1000:.2f} mm - the clamp, not the ram, is holding it",
                        {"block_drift_m": dec(hold_err, 9), "ram_travel_m": dec(car_travel, 4)}))

    # event order per cycle, derived from the readback only
    first_closed = closed_cycle0[0] if closed_cycle0 else None
    last_closed = closed_cycle0[-1] if closed_cycle0 else None
    order_ok = (first_closed is not None and eject_frame is not None
                and first_closed < last_closed < eject_frame)
    checks.append(check("D10_EVENT_ORDER", order_ok,
                        f"clamp closes at frame {first_closed}, opens at {last_closed}, "
                        f"block starts leaving the work position at frame {eject_frame} "
                        f"(t = {times[eject_frame]:.3f} s)" if eject_frame else "no ejection found",
                        {"clamp_close_frame": first_closed, "clamp_open_frame": last_closed,
                         "eject_frame": eject_frame}))

    backtracks = [(i, wp_x[i - 1], wp_x[i]) for i in range(1, len(wp_x))
                  if wp_x[i] < wp_x[i - 1] - 1e-9]
    checks.append(check("D11_NO_BACKTRACK", not backtracks,
                        f"block x is monotone non-decreasing over {len(wp_x)} frames "
                        f"({len(backtracks)} pull-backs)",
                        {"pull_backs": len(backtracks)}))

    rep_err, rep_at = 0.0, None
    for i, row in enumerate(records):
        j = i + period_frames
        if j >= len(records):
            break
        for name in ("carriage_body", "clamp_pad", "clamp_yoke", "wq_lever"):
            d = math.dist(row["objects"][name][0:3], records[j]["objects"][name][0:3])
            if d > rep_err:
                rep_err, rep_at = d, (row["frame"], name)
    checks.append(check("D12_CYCLE_REPEAT", rep_err < 2e-3,
                        f"poses one cycle ({cycle:.2f} s) apart agree within "
                        f"{rep_err * 1000:.4f} mm (worst {rep_at})"))

    frozen = []
    for name in animated:
        xs, ys, zs = series(name, 0), series(name, 1), series(name, 2)
        span_xyz = max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs))
        rot_span = abs(yaw_series(name)[-1] - yaw_series(name)[0])
        if span_xyz < 1e-4 and rot_span < math.radians(1.0):
            frozen.append(name)
    checks.append(check("D13_NO_FROZEN_OBJECT", not frozen,
                        f"{len(animated) - len(frozen)}/{len(animated)} animated objects change "
                        f"pose; frozen: {frozen or 'none'}"))

    # --- clamp_yoke: omitted by the first readback, so it was unverified ------
    # Both the pad and the yoke bind to toggle.pad; the yoke is a different mesh
    # (it carries the linkage across the depth gap), so a plausible-looking render
    # is not evidence.  Read both from the file and compare their translations.
    pad_xyz = [[series("clamp_pad", axis)[i] for i in range(len(records))] for axis in range(3)]
    yoke_xyz = [[series("clamp_yoke", axis)[i] for i in range(len(records))] for axis in range(3)]
    yoke_spans = [max(v) - min(v) for v in yoke_xyz]
    pad_spans = [max(v) - min(v) for v in pad_xyz]
    relative = max(math.dist([pad_xyz[a][i] for a in range(3)],
                             [yoke_xyz[a][i] for a in range(3)])
                   for i in range(len(records)))
    phase_err = max(abs((yoke_xyz[2][i] - yoke_xyz[2][0])
                        - (pad_xyz[2][i] - pad_xyz[2][0]))
                    for i in range(len(records)))
    yoke_closed = [i for i in range(period_frames)
                   if yoke_xyz[2][i] - block_top < 5e-4]
    yoke_ok = (yoke_spans[2] >= 3.0e-3
               and abs(yoke_spans[2] - pad_spans[2]) < 1e-6
               and relative < 1e-6 and phase_err < 1e-6
               and yoke_closed == closed_cycle0 and len(closed_cycle0) >= 3)
    checks.append(check("D14_CLAMP_YOKE_TRACKS_PAD", yoke_ok,
                        f"clamp_yoke really moves: z {min(yoke_xyz[2]):.4f} .. "
                        f"{max(yoke_xyz[2]):.4f} m ({yoke_spans[2] * 1000:.2f} mm), "
                        f"pad z span {pad_spans[2] * 1000:.2f} mm; max relative translation "
                        f"{relative * 1000:.4f} mm, z-phase error {phase_err * 1000:.4f} mm; "
                        f"closed frames agree {len(yoke_closed)}/{len(closed_cycle0)} in cycle 0"
                        if yoke_closed else
                        f"clamp_yoke moved {yoke_spans[2] * 1000:.2f} mm but no closed frame found",
                        {"z_travel_mm": dec(yoke_spans[2] * 1000, 3),
                         "pad_z_travel_mm": dec(pad_spans[2] * 1000, 3),
                         "max_relative_translation_m": dec(relative, 9),
                         "yoke_closed_frames": len(yoke_closed),
                         "pad_closed_frames": len(closed_cycle0)}))

    payload = {
        "stage": "MechanicalSceneTransferValidation01",
        "blend": str(BLEND.relative_to(STAGE)).replace("\\", "/"),
        "fps": fps,
        "frames": len(records),
        "duration_s": dec(len(records) / fps, 4),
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


if __name__ == "__main__":
    main()
