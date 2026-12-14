"""Read the stored Blender transforms back and compare with the model.

Nothing here trusts the values we keyframed: every number is taken from the
saved ``.blend`` by evaluating the scene at each frame and reading
``matrix_world`` off the objects.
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

from experiments.MechanicalOldhamCoupling01.reusable.oldham_geometry import OldhamSpec  # noqa: E402
from experiments.MechanicalOldhamCoupling01.reusable.oldham_motion import OldhamCoupling  # noqa: E402

SPEC = OldhamSpec(offset_m=0.010, disc_radius_m=0.048, disc_thickness_m=0.012,
                  tongue_width_m=0.014, tongue_thickness_m=0.006,
                  jaw_radius_m=0.060, jaw_thickness_m=0.010,
                  slot_clearance_m=0.0008, shaft_radius_m=0.013,
                  shaft_length_m=0.130)
COUP = OldhamCoupling(SPEC)
FRAMES = 108
TURNS = 2.0


def twist_x(matrix) -> float:
    """Rotation angle about X recovered from a 4x4 world matrix."""
    return math.atan2(matrix[2][1], matrix[1][1])


def wrap(a: float) -> float:
    return math.atan2(math.sin(a), math.cos(a))


def run() -> dict:
    bpy.ops.wm.open_mainfile(filepath=str(EXP / "blend" / "MechanicalOldhamCoupling01.blend"))
    scene = bpy.context.scene
    disc = bpy.data.objects["disc_root"]
    jaw_in = bpy.data.objects["input_root"]
    jaw_out = bpy.data.objects["output_root"]
    t_a = bpy.data.objects["disc_tongue_a"]
    t_b = bpy.data.objects["disc_tongue_b"]

    rows = []
    max_disc_angle = max_jaw_in = max_jaw_out = 0.0
    max_centre = 0.0
    max_orbit = 0.0
    max_slide_in = max_slide_out = 0.0
    max_tongue_a = max_tongue_b = 0.0
    min_phase = 9.0

    for frame in range(1, FRAMES + 1):
        scene.frame_set(frame)
        theta = TURNS * 2.0 * math.pi * (frame - 1) / (FRAMES - 1)
        state = COUP.sample(theta)
        ux, uy = math.cos(theta), math.sin(theta)
        vx, vy = -math.sin(theta), math.cos(theta)

        m_disc = disc.matrix_world
        cy, cz = m_disc.translation.y, m_disc.translation.z
        model_cy, model_cz = state.centre_xy

        disc_angle = twist_x(m_disc)
        jaw_in_angle = twist_x(jaw_in.matrix_world)
        jaw_out_angle = twist_x(jaw_out.matrix_world)

        err_disc = abs(wrap(disc_angle - theta))
        err_in = abs(wrap(jaw_in_angle - theta))
        err_out = abs(wrap(jaw_out_angle - theta))
        err_centre = math.hypot(cy - model_cy, cz - model_cz)
        radius = math.hypot(cy, cz)
        err_orbit = abs(radius - SPEC.orbit_radius_m)

        # slide recovered from the world position of the disc centre
        o1 = jaw_in.matrix_world.translation
        o2 = jaw_out.matrix_world.translation
        slide_in = (cy - o1.y) * ux + (cz - o1.z) * uy
        slide_out = (cy - o2.y) * vx + (cz - o2.z) * vy
        err_slide_in = abs(slide_in - state.slide_input_m)
        err_slide_out = abs(slide_out - state.slide_output_m)

        # tongue orientation against the slot it must ride in
        a_dir = (t_a.matrix_world.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
        b_dir = (t_b.matrix_world.to_3x3() @ Vector((0.0, 0.0, 1.0))).normalized()
        err_a = 1.0 - abs(a_dir.y * ux + a_dir.z * uy)
        err_b = 1.0 - abs(b_dir.y * vx + b_dir.z * vy)
        ortho = abs(a_dir.y * b_dir.y + a_dir.z * b_dir.z)

        max_disc_angle = max(max_disc_angle, err_disc)
        max_jaw_in = max(max_jaw_in, err_in)
        max_jaw_out = max(max_jaw_out, err_out)
        max_centre = max(max_centre, err_centre)
        max_orbit = max(max_orbit, err_orbit)
        max_slide_in = max(max_slide_in, err_slide_in)
        max_slide_out = max(max_slide_out, err_slide_out)
        max_tongue_a = max(max_tongue_a, err_a)
        max_tongue_b = max(max_tongue_b, err_b)
        min_phase = min(min_phase, ortho)

        if frame % 12 == 1 or frame == FRAMES:
            rows.append({
                "frame": frame,
                "theta_deg": round(math.degrees(theta), 3),
                "disc_angle_deg": round(math.degrees(disc_angle), 4),
                "disc_centre_y_mm": round(cy * 1000.0, 4),
                "disc_centre_z_mm": round(cz * 1000.0, 4),
                "orbit_radius_mm": round(radius * 1000.0, 4),
                "slide_input_mm": round(slide_in * 1000.0, 4),
                "slide_output_mm": round(slide_out * 1000.0, 4),
                "angle_err_deg": round(math.degrees(err_disc), 6),
                "centre_err_mm": round(err_centre * 1000.0, 6),
            })

    checks = [
        ("blender_disc_twist_tracks_theta", math.degrees(max_disc_angle) < 0.05),
        ("blender_input_jaw_tracks_theta", math.degrees(max_jaw_in) < 0.05),
        ("blender_output_jaw_tracks_theta", math.degrees(max_jaw_out) < 0.05),
        ("blender_disc_centre_on_model", max_centre < 5e-5),
        ("blender_orbit_radius_constant", max_orbit < 5e-5),
        ("blender_slide_input_matches", max_slide_in < 5e-5),
        ("blender_slide_output_matches", max_slide_out < 5e-5),
        ("blender_tongue_a_rides_input_slot", max_tongue_a < 1e-4),
        ("blender_tongue_b_rides_output_slot", max_tongue_b < 1e-4),
        ("blender_tongues_perpendicular", min_phase < 1e-4),
    ]

    summary = {
        "source": "Blender 4.5.10 LTS scene re-opened, matrix_world read per frame",
        "frames": FRAMES,
        "input_turns": TURNS,
        "spec": {"offset_mm": SPEC.offset_m * 1000.0,
                 "orbit_radius_mm": SPEC.orbit_radius_m * 1000.0,
                 "disc_radius_mm": SPEC.disc_radius_m * 1000.0,
                 "jaw_radius_mm": SPEC.jaw_radius_m * 1000.0,
                 "slot_width_mm": SPEC.slot_width_m * 1000.0},
        "max_errors": {
            "disc_twist_deg": round(math.degrees(max_disc_angle), 6),
            "input_jaw_twist_deg": round(math.degrees(max_jaw_in), 6),
            "output_jaw_twist_deg": round(math.degrees(max_jaw_out), 6),
            "disc_centre_mm": round(max_centre * 1000.0, 6),
            "orbit_radius_mm": round(max_orbit * 1000.0, 6),
            "slide_input_mm": round(max_slide_in * 1000.0, 6),
            "slide_output_mm": round(max_slide_out * 1000.0, 6),
            "tongue_a_slot_dot": round(max_tongue_a, 8),
            "tongue_b_slot_dot": round(max_tongue_b, 8),
            "tongue_orthogonality": round(min_phase, 8),
        },
        "checks": [{"name": n, "pass": bool(ok)} for n, ok in checks],
        "all_pass": all(ok for _, ok in checks),
        "samples": rows,
    }
    (EXP / "validation" / "blender_readback.json").write_text(json.dumps(summary, indent=2),
                                                             encoding="utf-8")

    lines = [
        f"[{'PASS' if ok else 'FAIL'}] {name}" for name, ok in checks
    ]
    lines.append("")
    for key, value in summary["max_errors"].items():
        lines.append(f"{key} = {value}")
    lines.append("")
    lines.append("BLENDER_READBACK_ALL_PASS" if summary["all_pass"] else "BLENDER_READBACK_HAS_FAILURES")
    text = "\n".join(lines)
    print(text)
    header = (EXP / "validation" / "test_results.txt")
    header.write_text(header.read_text(encoding="utf-8").rstrip() + "\n\n" + text + "\n",
                      encoding="utf-8")
    return summary


if __name__ == "__main__":
    result = run()
    sys.exit(0 if result["all_pass"] else 1)