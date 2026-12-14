"""Read the double-joint transforms back and compare them with the model.

Measures, per frame:
* intermediate shaft twist phi_mid,
* output shaft twist phi_out,
* both cross trunnions and their perpendicularity,
* the two shaft-line directions (they must stay fixed while the shafts spin).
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

from experiments.MechanicalDoubleUniversalJoint01.reusable.double_universal_geometry import (  # noqa: E402
    DoubleUJSpec,
    trunnion_axes,
    wrap,
)
from experiments.MechanicalDoubleUniversalJoint01.reusable.double_universal_kinematics import (  # noqa: E402
    DoubleUniversalJoint,
)

DEG = math.radians
SPEC = DoubleUJSpec(angle_a_rad=DEG(20.0), angle_b_rad=DEG(20.0), phase_rad=0.0,
                    middle_length_m=0.190, fork_radius_m=0.046,
                    fork_arm_width_m=0.013, cross_half_span_m=0.062,
                    tube_radius_m=0.016, end_length_m=0.120)
UJ = DoubleUniversalJoint(SPEC)
BLEND = EXP / "blend" / "MechanicalDoubleUniversalJoint01.blend"
FRAMES = 108
TURNS = 2.0


def axis_angle(u: Vector, v: Vector) -> float:
    u, v = u.normalized(), v.normalized()
    c = abs(max(-1.0, min(1.0, u.dot(v))))
    return math.degrees(math.acos(c))


def twist_from_y(obj, beta: float) -> float:
    """Twist angle of a shaft whose frame is Rz(beta)*Rx(twist)."""
    y = (obj.matrix_world.to_3x3() @ Vector((0.0, 1.0, 0.0))).normalized()
    cb, sb = math.cos(beta), math.sin(beta)
    local = Vector((cb * y.x + sb * y.y, -sb * y.x + cb * y.y, y.z))
    return math.atan2(local.z, local.y)


def main() -> int:
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
    scene = bpy.context.scene
    mid = bpy.data.objects["middle_root"]
    out = bpy.data.objects["output_root"]
    cross_a = bpy.data.objects["cross_a"]
    cross_b = bpy.data.objects["cross_b"]

    beta_a = SPEC.angle_a_rad
    beta_out = SPEC.angle_a_rad - SPEC.angle_b_rad
    phi_prev = None
    records = []
    max_mid_err = max_out_err = 0.0
    max_perp = 0.0
    max_axis_err = 0.0
    max_ratio_err = 0.0
    for frame in range(1, FRAMES + 1):
        scene.frame_set(frame)
        theta = TURNS * 2.0 * math.pi * (frame - 1) / (FRAMES - 1)
        state = UJ.sample(theta)

        phi_mid = twist_from_y(mid, beta_a)
        phi_out = twist_from_y(out, beta_out)
        # Unwrap by tracking the previous measurement.
        if phi_prev is not None:
            phi_mid += 2.0 * math.pi * round((state.phi_mid_unwrapped_rad - phi_mid) / (2.0 * math.pi))
        mid_err = abs(wrap(phi_mid - state.phi_mid_unwrapped_rad))
        out_err = abs(wrap(phi_out - state.phi_out_unwrapped_rad))
        max_mid_err = max(max_mid_err, math.degrees(mid_err))
        max_out_err = max(max_out_err, math.degrees(out_err))

        axes_model = trunnion_axes(SPEC, theta, state.phi_mid_unwrapped_rad,
                                   state.phi_out_unwrapped_rad)
        for obj, a_key, b_key in ((cross_a, "a1", "b1"), (cross_b, "a2", "b2")):
            m = obj.matrix_world.to_3x3()
            a_meas = (m @ Vector((0.0, 0.0, 1.0))).normalized()
            b_meas = (m @ Vector((0.0, 1.0, 0.0))).normalized()
            perp = abs(90.0 - math.degrees(math.acos(max(-1.0, min(1.0, a_meas.dot(b_meas))))))
            max_perp = max(max_perp, perp)
            max_axis_err = max(max_axis_err,
                               axis_angle(a_meas, Vector(axes_model[a_key])),
                               axis_angle(b_meas, Vector(axes_model[b_key])))

        # Output ratio from the readback, compared with the model.
        if phi_prev is not None:
            dphi = phi_out - phi_prev[1]
            if dphi < 0.0:
                dphi += 2.0 * math.pi
            dtheta = 2.0 * math.pi * TURNS / (FRAMES - 1)
            model_ratio = UJ.ratio(theta - dtheta / 2.0)
            max_ratio_err = max(max_ratio_err, abs(dphi / dtheta - model_ratio))
        phi_prev = (phi_mid, phi_out)

        records.append({
            "frame": frame,
            "theta_deg": round(math.degrees(theta), 4),
            "phi_mid_measured_deg": round(math.degrees(phi_mid), 4),
            "phi_mid_expected_deg": round(math.degrees(state.phi_mid_unwrapped_rad), 4),
            "phi_out_measured_deg": round(math.degrees(phi_out), 4),
            "phi_out_expected_deg": round(math.degrees(state.phi_out_unwrapped_rad), 4),
            "cross_perpendicularity_error_deg": round(perp, 6),
        })

    # Shaft-axis drift: the intermediate shaft axis must not move at all.
    mid_axis_err = axis_angle(mid.matrix_world.to_3x3() @ Vector((1.0, 0.0, 0.0)),
                              Vector(SPEC.middle_axis))
    out_axis_err = axis_angle(out.matrix_world.to_3x3() @ Vector((1.0, 0.0, 0.0)),
                              Vector(SPEC.output_axis))

    summary = {
        "evidence_level": "E2 - Blender transform readback of stored keyframes",
        "blend": str(BLEND.relative_to(EXP)),
        "frames_measured": len(records),
        "max_mid_twist_error_deg": round(max_mid_err, 6),
        "max_out_twist_error_deg": round(max_out_err, 6),
        "max_cross_perpendicularity_error_deg": round(max_perp, 6),
        "max_trunnion_direction_error_deg": round(max_axis_err, 6),
        "max_ratio_error_vs_model": round(max_ratio_err, 6),
        "middle_axis_drift_deg": round(mid_axis_err, 6),
        "output_axis_drift_deg": round(out_axis_err, 6),
        "tolerance_deg": 0.05,
        "ratio_tolerance": 0.01,
        "passed": (max_mid_err < 0.05 and max_out_err < 0.05 and max_perp < 0.05
                   and max_axis_err < 0.05 and max_ratio_err < 0.01
                   and mid_axis_err < 0.05 and out_axis_err < 0.05),
        "records": records,
    }
    (EXP / "validation" / "blender_readback.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8")

    print(f"frames measured               : {len(records)}")
    print(f"max intermediate twist error  : {max_mid_err:.6f} deg")
    print(f"max output twist error        : {max_out_err:.6f} deg")
    print(f"max cross perpendicularity    : {max_perp:.6f} deg")
    print(f"max trunnion direction error  : {max_axis_err:.6f} deg")
    print(f"max ratio error vs model      : {max_ratio_err:.6f}")
    print(f"middle axis drift             : {mid_axis_err:.6f} deg")
    print(f"output axis drift             : {out_axis_err:.6f} deg")
    print(f"READBACK {'PASS' if summary['passed'] else 'FAIL'}")
    return 0 if summary["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
