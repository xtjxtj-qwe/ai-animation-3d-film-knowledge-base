"""Read the clutch/brake transforms back out of the saved .blend.

Parameters and the engagement/brake schedules are imported from the build
script, so the two can never drift apart; every *number* compared against them
comes from evaluating the scene at each frame.

Angles are compared **incrementally**: once the clutch locks, the output keeps a
constant offset from the input (it slipped through some angle on the way up), so
"locked" must be checked as "same angular increment per frame", never as
"same absolute angle".
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy

EXP = Path(__file__).resolve().parents[1]
REPO = EXP.parents[1]
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(EXP / "scripts"))

from build_clutch_brake import (  # noqa: E402
    BRAKE,
    CLUTCH,
    DISC_X,
    DT,
    DURATION,
    FPS,
    FRAMES,
    INERTIA,
    OMEGA_IN,
    PACK_X0,
    braking,
    engagement,
)
from experiments.MechanicalClutchBrake01.reusable.clutch_brake_drive import CombinedDrive  # noqa: E402
from experiments.MechanicalClutchBrake01.reusable.clutch_geometry import (  # noqa: E402
    clutch_stack_offsets,
)


def twist_x(matrix) -> float:
    return math.atan2(matrix[2][1], matrix[1][1])


def wrap(a: float) -> float:
    return math.atan2(math.sin(a), math.cos(a))


def run() -> dict:
    bpy.ops.wm.open_mainfile(filepath=str(EXP / "blend" / "MechanicalClutchBrake01.blend"))
    scene = bpy.context.scene
    in_root = bpy.data.objects["input_root"]
    out_root = bpy.data.objects["output_root"]
    pressure = bpy.data.objects["pressure_plate"]
    pad_up = bpy.data.objects["pad_pos"]

    drive = CombinedDrive(CLUTCH, BRAKE, inertia_kgm2=INERTIA)
    result = drive.run(DURATION, DT, lambda t: OMEGA_IN, engagement, braking)

    max_in = max_out = max_pack = max_pad = 0.0
    locked_errs, stalled_errs = [], []
    slip_frames, stalled_frames, locked_frames = [], [], []
    rows = []
    prev = None

    for frame in range(1, FRAMES + 1):
        scene.frame_set(frame)
        t = (frame - 1) / FPS
        st = result.at(t)

        a_in = twist_x(in_root.matrix_world)
        a_out = twist_x(out_root.matrix_world)
        max_in = max(max_in, abs(wrap(a_in - OMEGA_IN * t)))
        max_out = max(max_out, abs(wrap(a_out - st.theta)))

        offsets_now = clutch_stack_offsets(CLUTCH, st.engagement)
        max_pack = max(max_pack, abs(pressure.matrix_world.translation.x
                                     - (PACK_X0 + offsets_now[-1])))

        gap_exp = 0.008 * (0.0 if st.braking else 1.0)
        max_pad = max(max_pad, abs(-pad_up.matrix_world.translation.x + DISC_X - gap_exp))

        if abs(st.slip) > 1e-6:
            slip_frames.append(frame)
        stalled = abs(st.omega) < 1e-9
        if stalled:
            stalled_frames.append(frame)
        if st.locked:
            locked_frames.append(frame)

        if prev is not None:
            d_in = wrap(a_in - prev["a_in"])
            d_out = wrap(a_out - prev["a_out"])
            d_model = wrap(st.theta - prev["theta"])
            if st.locked and prev["locked"]:
                locked_errs.append(math.degrees(abs(wrap(d_out - d_in))))
            if stalled and prev["stalled"]:
                stalled_errs.append(math.degrees(abs(d_out)))
            if abs(wrap(d_out - d_model)) > 1e-6:
                # model and scene disagree on how far the output turned
                max_out = max(max_out, abs(wrap(d_out - d_model)))

        prev = {"a_in": a_in, "a_out": a_out, "theta": st.theta,
                "locked": st.locked, "stalled": stalled}

        if frame % 12 == 1 or frame == FRAMES:
            rows.append({
                "frame": frame,
                "t": round(t, 4),
                "input_deg": round(math.degrees(a_in), 3),
                "output_deg": round(math.degrees(a_out), 3),
                "model_output_deg": round(math.degrees(st.theta), 3),
                "omega_out_rad_s": round(st.omega, 5),
                "slip_rad_s": round(st.slip, 5),
                "engagement": round(st.engagement, 4),
                "braking": st.braking,
                "pressure_plate_x_mm": round(pressure.matrix_world.translation.x * 1000.0, 3),
                "pad_gap_mm": round((-pad_up.matrix_world.translation.x + DISC_X) * 1000.0, 3),
            })

    pack_travel = (clutch_stack_offsets(CLUTCH, 0.0)[-1] - clutch_stack_offsets(CLUTCH, 0.0)[0]) \
        - (clutch_stack_offsets(CLUTCH, 1.0)[-1] - clutch_stack_offsets(CLUTCH, 1.0)[0])

    checks = [
        ("blender_input_angle_tracks_model", math.degrees(max_in) < 0.05,
         round(math.degrees(max_in), 6)),
        ("blender_output_angle_tracks_model", math.degrees(max_out) < 0.05,
         round(math.degrees(max_out), 6)),
        ("blender_pressure_plate_closes", max_pack < 5e-5, round(max_pack * 1000.0, 6)),
        ("blender_pad_gap_follows_brake_state", max_pad < 5e-5, round(max_pad * 1000.0, 6)),
        ("blender_locked_frames_turn_together",
         len(locked_errs) > 10 and max(locked_errs) < 0.05,
         round(max(locked_errs) if locked_errs else 999.0, 6)),
        ("blender_stalled_frames_hold_still",
         len(stalled_errs) > 5 and max(stalled_errs) < 0.05,
         round(max(stalled_errs) if stalled_errs else 999.0, 6)),
        ("blender_has_slip_frames", len(slip_frames) > 0, len(slip_frames)),
        ("pack_closes_by_designed_travel", pack_travel > 0.01,
         round(pack_travel * 1000.0, 3)),
    ]

    summary = {
        "source": "Blender 4.5.10 LTS scene re-opened, matrix_world read per frame",
        "frames": FRAMES,
        "duration_s": DURATION,
        "spec": {
            "clutch": CLUTCH.summary,
            "brake": BRAKE.summary,
            "inertia_kgm2": INERTIA,
            "omega_in_rad_s": OMEGA_IN,
        },
        "max_errors": {
            "input_angle_deg": round(math.degrees(max_in), 6),
            "output_angle_deg": round(math.degrees(max_out), 6),
            "pressure_plate_mm": round(max_pack * 1000.0, 6),
            "pad_gap_mm": round(max_pad * 1000.0, 6),
            "locked_increment_deg": round(max(locked_errs) if locked_errs else -1.0, 6),
            "stalled_increment_deg": round(max(stalled_errs) if stalled_errs else -1.0, 6),
        },
        "counts": {
            "locked_frames": len(locked_frames),
            "slipping_frames": len(slip_frames),
            "stalled_frames": len(stalled_frames),
            "locked_pairs": len(locked_errs),
            "stalled_pairs": len(stalled_errs),
        },
        "checks": [{"name": n, "pass": bool(ok), "value": v} for n, ok, v in checks],
        "all_pass": all(ok for _, ok, _ in checks),
        "samples": rows,
    }
    (EXP / "validation" / "blender_readback.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8")

    lines = [f"[{'PASS' if ok else 'FAIL'}] {n}  ({v})" for n, ok, v in checks]
    lines.append("")
    for k, v in summary["max_errors"].items():
        lines.append(f"{k} = {v}")
    lines.append(f"locked={len(locked_frames)} slipping={len(slip_frames)} "
                 f"stalled={len(stalled_frames)}")
    lines.append("")
    lines.append("BLENDER_READBACK_ALL_PASS" if summary["all_pass"]
                 else "BLENDER_READBACK_HAS_FAILURES")
    text = "\n".join(lines)
    print(text)
    path = EXP / "validation" / "test_results.txt"
    path.write_text(path.read_text(encoding="utf-8").rstrip() + "\n\n" + text + "\n",
                    encoding="utf-8")
    return summary


if __name__ == "__main__":
    out = run()
    sys.exit(0 if out["all_pass"] else 1)