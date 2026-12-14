"""Read the stored transforms back out of the .blend and compare them with the model.

This is the E2 evidence step for the experiment: the numbers below come from
``matrix_world`` of the objects that Blender actually evaluates, not from the
values the builder wrote into the keyframes.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parents[1]))

from experiments.MechanicalUniversalJoint01.reusable.universal_joint_geometry import (  # noqa: E402
    UJSpec,
    cross_trunnion_axes,
)
from experiments.MechanicalUniversalJoint01.reusable.universal_joint_kinematics import (  # noqa: E402
    UniversalJoint,
)

BLEND = ROOT / "blend" / "MechanicalUniversalJoint01.blend"
SPEC = UJSpec(angle_rad=math.radians(30.0), fork_radius_m=0.050, cross_half_span_m=0.068,
              fork_arm_width_m=0.013, tube_radius_m=0.017,
              input_length_m=0.145, output_length_m=0.145)
UJ = UniversalJoint(SPEC)
FRAMES = 108
TURNS = 2.0


def wrap(x):
    return math.atan2(math.sin(x), math.cos(x))


def axis_angle(u: Vector, v: Vector) -> float:
    """Angle between two axes, sign-ambiguous (a trunnion axis is undirected)."""
    u, v = u.normalized(), v.normalized()
    c = abs(max(-1.0, min(1.0, u.dot(v))))
    return math.degrees(math.acos(c))


def main() -> int:
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    scene = bpy.context.scene
    in_yoke = bpy.data.objects["input_yoke"]
    out_yoke = bpy.data.objects["output_yoke"]
    cross = bpy.data.objects["cross"]
    out_shaft = bpy.data.objects["output_shaft"]

    records = []
    phi_meas_prev = None
    max_arm_err = 0.0
    max_perp = 0.0
    max_ratio_err = 0.0
    max_shaft_axis_err = 0.0
    for frame in range(1, FRAMES + 1):
        scene.frame_set(frame)
        theta_ref = TURNS * 2.0 * math.pi * (frame - 1) / (FRAMES - 1)
        state = UJ.sample(theta_ref)
        a_ref, b_ref = cross_trunnion_axes(SPEC, theta_ref, state.phi_out_rad)

        in_arm = (in_yoke.matrix_world.to_3x3() @ Vector((0.0, 0.0, 1.0))).normalized()
        out_arm = (out_yoke.matrix_world.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
        cr_z = (cross.matrix_world.to_3x3() @ Vector((0.0, 0.0, 1.0))).normalized()
        cr_y = (cross.matrix_world.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
        shaft_axis = (out_shaft.matrix_world.to_3x3() @ Vector((1.0, 0.0, 0.0))).normalized()

        arm_err = max(axis_angle(in_arm, Vector(a_ref)),
                      axis_angle(out_arm, Vector(b_ref)),
                      axis_angle(cr_z, Vector(a_ref)),
                      axis_angle(cr_y, Vector(b_ref)))
        perp = abs(90.0 - math.degrees(math.acos(max(-1.0, min(1.0, cr_z.dot(cr_y))))))
        shaft_err = axis_angle(shaft_axis, Vector(SPEC.output_axis))
        max_arm_err = max(max_arm_err, arm_err)
        max_perp = max(max_perp, perp)
        max_shaft_axis_err = max(max_shaft_axis_err, shaft_err)

        # Measured output angle: undo the fixed 30 deg axle rotation, then read phi.
        ca, sa = math.cos(SPEC.angle_rad), math.sin(SPEC.angle_rad)
        local = Vector((ca * out_arm.x + sa * out_arm.y, -sa * out_arm.x + ca * out_arm.y,
                        out_arm.z))
        phi_meas = math.atan2(local.z, local.y)
        if phi_meas_prev is not None:
            phi_meas += 2.0 * math.pi * round((phi_meas_prev - phi_meas) / (2.0 * math.pi))
            dphi = phi_meas - phi_meas_prev
            dtheta = 2.0 * math.pi * TURNS / (FRAMES - 1)
            ratio_meas = dphi / dtheta
            ratio_ref = UJ.ratio(theta_ref - dtheta / 2.0)
            max_ratio_err = max(max_ratio_err, abs(ratio_meas - ratio_ref))
        phi_meas_prev = phi_meas

        records.append({
            "frame": frame,
            "theta_deg": round(math.degrees(theta_ref), 4),
            "phi_measured_deg": round(math.degrees(phi_meas), 4),
            "phi_expected_deg": round(math.degrees(state.phi_out_rad), 4),
            "arm_direction_error_deg": round(arm_err, 6),
            "trunnion_perpendicularity_error_deg": round(perp, 6),
        })

    summary = {
        "evidence_level": "E2 - Blender transform readback of stored keyframes",
        "blend": str(BLEND.relative_to(ROOT)),
        "frames_measured": len(records),
        "max_arm_direction_error_deg": round(max_arm_err, 6),
        "max_trunnion_perpendicularity_error_deg": round(max_perp, 6),
        "max_ratio_error_between_readback_and_model": round(max_ratio_err, 6),
        "max_output_axis_deviation_deg": round(max_shaft_axis_err, 6),
        "angular_tolerance_deg": 0.05,
        "ratio_tolerance": 0.005,
        "passed": (max_arm_err < 0.05 and max_perp < 0.05 and max_ratio_err < 0.005
                   and max_shaft_axis_err < 0.05),
        "tolerance_note": "Residual is float32 quantisation of stored transforms (~1e-4 rad), not model error.",
        "records": records,
    }
    out = ROOT / "validation" / "blender_readback.json"
    out.write_text(json.dumps(summary, indent=2), encoding="utf-8")

    print(f"frames measured            : {len(records)}")
    print(f"max arm direction error    : {max_arm_err:.6f} deg")
    print(f"max trunnion perp. error   : {max_perp:.6f} deg")
    print(f"max ratio error vs model   : {max_ratio_err:.6f}")
    print(f"max output axis deviation  : {max_shaft_axis_err:.6f} deg")
    print(f"READBACK {'PASS' if summary['passed'] else 'FAIL'}")
    return 0 if summary["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())

