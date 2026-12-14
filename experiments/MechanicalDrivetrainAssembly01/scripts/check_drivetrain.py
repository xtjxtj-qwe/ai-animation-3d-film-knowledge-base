"""Read the drivetrain transforms back out of the saved .blend.

Parameters, schedule and the motion model all come from the build script, so
nothing here can drift from what was rendered; every number compared is read
from the scene at each frame.

Angles are read as "twist about the shaft axis": take the object's local +Y in
world space and project it onto the plane perpendicular to its shaft axis.  For
a placement ``T * Rz(alpha) * Rx(psi)`` this returns exactly ``psi`` regardless
of how many turns have accumulated, which is what makes multi-turn shafts
comparable without unwrapping.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

EXP = Path(__file__).resolve().parents[1]
REPO = EXP.parents[1]
sys.path.insert(0, str(REPO))
sys.path.insert(0, str(EXP / "scripts"))

from build_drivetrain import (  # noqa: E402
    DT,
    DURATION,
    FPS,
    FRAMES,
    MOTOR_SPEED,
    PAD_TRAVEL,
    SCHEDULE,
    SPEC,
)
from experiments.MechanicalDrivetrainAssembly01.reusable.drivetrain_geometry import (  # noqa: E402
    DrivetrainSpec,
)
from experiments.MechanicalDrivetrainAssembly01.reusable.drivetrain_motion import (  # noqa: E402
    Drivetrain,
)

AXIS = Vector(SPEC.axis)
PERP = Vector(SPEC.perp)
UP = Vector((0.0, 0.0, 1.0))
ORIGIN = Vector(SPEC.origin)


def wrap(a: float) -> float:
    return math.atan2(math.sin(a), math.cos(a))


def twist(obj, perp=PERP, up=UP) -> float:
    y = Vector((obj.matrix_world[0][1], obj.matrix_world[1][1], obj.matrix_world[2][1]))
    return math.atan2(y.dot(up), y.dot(perp))


def run() -> dict:
    bpy.ops.wm.open_mainfile(filepath=str(EXP / "blend" / "MechanicalDrivetrainAssembly01.blend"))
    scene = bpy.context.scene
    motor_root = bpy.data.objects["motor_root"]
    uj_out = bpy.data.objects["uj_out_root"]
    clutch_in = bpy.data.objects["clutch_in_root"]
    load_root = bpy.data.objects["load_root"]
    disc_oldham = bpy.data.objects["oldham_disc"]
    brake_disc = bpy.data.objects["brake_disc"]
    flywheel = bpy.data.objects["flywheel"]
    pressure = bpy.data.objects["pressure_plate"]
    pad_pos = bpy.data.objects["pad_pos"]
    cross = bpy.data.objects["uj_cross"]

    train = Drivetrain(SPEC, SCHEDULE)
    run_model = train.run(DURATION, DT, motor_profile=lambda t: MOTOR_SPEED)

    max_motor = max_uj = max_clutch_in = max_load = 0.0
    max_flywheel_vs_disc = 0.0
    max_disc_centre = 0.0
    max_disc_spin = 0.0
    max_pressure = 0.0
    max_pad = 0.0
    cross_align = 0.0
    locked_errs, stalled_errs = [], []
    slip_frames, stalled_frames, locked_frames = [], [], []
    cycles_seen = set()
    prev = None

    for frame in range(1, FRAMES + 1):
        scene.frame_set(frame)
        t = (frame - 1) / FPS
        st = run_model.at(t)

        a_motor = twist(motor_root, Vector((0.0, 1.0, 0.0)), Vector((0.0, 0.0, 1.0)))
        a_uj = twist(uj_out)
        a_in = twist(clutch_in)
        a_load = twist(load_root)

        max_motor = max(max_motor, abs(wrap(a_motor - st.theta_motor)))
        max_uj = max(max_uj, abs(wrap(a_uj - st.phi_uj)))
        max_clutch_in = max(max_clutch_in, abs(wrap(a_in - st.phi_uj)))
        max_load = max(max_load, abs(wrap(a_load - st.theta_load)))
        max_flywheel_vs_disc = max(max_flywheel_vs_disc,
                                   abs(wrap(twist(flywheel) - twist(brake_disc))))

        # oldham disc: centre and spin
        cx, cy = train.oldham.centre(st.phi_uj)
        expected = (ORIGIN + AXIS * SPEC.oldham_s_m
                    + PERP * (SPEC.offset_m * 0.5 + cx)
                    + Vector((0.0, 0.0, cy)))
        actual = disc_oldham.matrix_world.translation
        max_disc_centre = max(max_disc_centre, (actual - expected).length)
        max_disc_spin = max(max_disc_spin, abs(wrap(twist(disc_oldham) - st.phi_uj)))

        # plate stack
        from experiments.MechanicalClutchBrake01.reusable.clutch_geometry import (
            clutch_stack_offsets,
        )
        offs = clutch_stack_offsets(SPEC.clutch, st.engagement)
        max_pressure = max(max_pressure, abs(pressure.location.x - offs[-1]))

        gap_expected = PAD_TRAVEL * (0.0 if st.braking else 1.0)
        max_pad = max(max_pad, abs(-pad_pos.location.x - gap_expected))

        # cross: its local Y must be the second trunnion axis
        from experiments.MechanicalUniversalJoint01.reusable.universal_joint_geometry import (
            cross_trunnion_axes,
        )
        a_axis, b_axis = cross_trunnion_axes(SPEC.uj, st.theta_motor,
                                             train.uj.phi_raw(st.theta_motor))
        y_cross = Vector((cross.matrix_world[0][1], cross.matrix_world[1][1],
                          cross.matrix_world[2][1]))
        cross_align = max(cross_align, 1.0 - abs(y_cross.dot(Vector(b_axis))))

        if abs(st.slip) > 1e-6:
            slip_frames.append(frame)
        stalled = abs(st.omega_load) < 1e-9
        if stalled:
            stalled_frames.append(frame)
        if st.locked:
            locked_frames.append(frame)
        cycles_seen.add(st.cycle)

        if prev is not None:
            d_in = wrap(a_in - prev["a_in"])
            d_load = wrap(a_load - prev["a_load"])
            d_model = wrap(st.theta_load - prev["theta_load"])
            if st.locked and prev["locked"]:
                locked_errs.append(math.degrees(abs(wrap(d_load - d_in))))
            if stalled and prev["stalled"]:
                stalled_errs.append(math.degrees(abs(d_load)))
            max_load = max(max_load, abs(wrap(d_load - d_model)))

        prev = {"a_in": a_in, "a_load": a_load, "theta_load": st.theta_load,
                "locked": st.locked, "stalled": stalled}

    checks = [
        ("blender_motor_angle_tracks_model", math.degrees(max_motor) < 0.05,
         round(math.degrees(max_motor), 6)),
        ("blender_joint_output_tracks_model", math.degrees(max_uj) < 0.05,
         round(math.degrees(max_uj), 6)),
        ("blender_clutch_input_tracks_joint_output", math.degrees(max_clutch_in) < 0.05,
         round(math.degrees(max_clutch_in), 6)),
        ("blender_load_tracks_model", math.degrees(max_load) < 0.05,
         round(math.degrees(max_load), 6)),
        ("blender_load_is_rigid_across_disc_and_flywheel",
         math.degrees(max_flywheel_vs_disc) < 0.02,
         round(math.degrees(max_flywheel_vs_disc), 6)),
        ("blender_oldham_disc_centre_matches_model", max_disc_centre * 1000.0 < 0.05,
         round(max_disc_centre * 1000.0, 6)),
        ("blender_oldham_disc_spin_matches_shaft", math.degrees(max_disc_spin) < 0.05,
         round(math.degrees(max_disc_spin), 6)),
        ("blender_pressure_plate_follows_stack", max_pressure * 1000.0 < 0.05,
         round(max_pressure * 1000.0, 6)),
        ("blender_pad_gap_follows_brake", max_pad * 1000.0 < 0.05,
         round(max_pad * 1000.0, 6)),
        ("blender_cross_matches_trunnion_axes", cross_align < 1e-4, round(cross_align, 9)),
        ("blender_locked_frames_turn_together",
         len(locked_errs) > 20 and max(locked_errs) < 0.05,
         round(max(locked_errs) if locked_errs else 999.0, 6)),
        ("blender_stalled_frames_hold_still",
         len(stalled_errs) > 10 and max(stalled_errs) < 0.05,
         round(max(stalled_errs) if stalled_errs else 999.0, 6)),
        ("blender_has_slip_frames", len(slip_frames) > 0, len(slip_frames)),
        ("blender_has_three_cycles", cycles_seen >= {0, 1, 2}, sorted(cycles_seen)),
    ]

    summary = {
        "source": "Blender 4.5.10 LTS scene re-opened, matrix_world read per frame",
        "frames": FRAMES,
        "duration_s": round(DURATION, 6),
        "spec": SPEC.summary,
        "max_errors": {
            "motor_angle_deg": round(math.degrees(max_motor), 6),
            "joint_output_deg": round(math.degrees(max_uj), 6),
            "clutch_input_deg": round(math.degrees(max_clutch_in), 6),
            "load_angle_deg": round(math.degrees(max_load), 6),
            "flywheel_vs_disc_deg": round(math.degrees(max_flywheel_vs_disc), 6),
            "oldham_disc_centre_mm": round(max_disc_centre * 1000.0, 6),
            "oldham_disc_spin_deg": round(math.degrees(max_disc_spin), 6),
            "pressure_plate_mm": round(max_pressure * 1000.0, 6),
            "pad_gap_mm": round(max_pad * 1000.0, 6),
            "cross_axis_residual": round(cross_align, 9),
            "locked_increment_deg": round(max(locked_errs) if locked_errs else -1.0, 6),
            "stalled_increment_deg": round(max(stalled_errs) if stalled_errs else -1.0, 6),
        },
        "counts": {
            "locked_frames": len(locked_frames),
            "slipping_frames": len(slip_frames),
            "stalled_frames": len(stalled_frames),
            "locked_pairs": len(locked_errs),
            "stalled_pairs": len(stalled_errs),
            "cycles": len(cycles_seen),
        },
        "checks": [{"name": n, "pass": bool(ok), "value": v} for n, ok, v in checks],
        "all_pass": all(ok for _, ok, _ in checks),
    }
    (EXP / "validation" / "blender_readback.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8")

    lines = [f"[{'PASS' if ok else 'FAIL'}] {n}  ({v})" for n, ok, v in checks]
    lines.append("")
    for k, v in summary["max_errors"].items():
        lines.append(f"{k} = {v}")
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