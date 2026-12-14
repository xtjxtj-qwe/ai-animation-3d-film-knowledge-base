"""Minimal example: does a double Cardan joint cancel the speed fluctuation?

    python examples/minimal_example.py

Three cases from the stage-5 brief. Only the standard library is used.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1].parents[1]))

from experiments.MechanicalDoubleUniversalJoint01.reusable.double_universal_geometry import (  # noqa: E402
    DoubleUJSpec,
)
from experiments.MechanicalDoubleUniversalJoint01.reusable.double_universal_kinematics import (  # noqa: E402
    DoubleUniversalJoint,
)

DEG = math.radians


def report(label: str, spec: DoubleUJSpec) -> None:
    joint = DoubleUniversalJoint(spec)
    scan = joint.ratio_scan()
    print(f"--- {label} ---")
    print(f"  angles            : A={spec.angle_a_deg:.1f} deg  B={spec.angle_b_deg:.1f} deg")
    print(f"  yoke phase        : {spec.phase_deg:.1f} deg   in_phase={spec.is_in_phase}")
    print(f"  output ratio range: {scan['ratio_min']:.6f} .. {scan['ratio_max']:.6f}")
    print(f"  fluctuation       : {scan['fluctuation']:.6f}")
    print(f"  uniformity error  : {joint.output_uniformity_error():.3e}")
    print(f"  constant offset   : {math.degrees(joint.total_phase_offset()):.3f} deg")
    for theta_deg in (0.0, 30.0, 60.0, 90.0):
        state = joint.sample(DEG(theta_deg))
        print(f"  theta={theta_deg:5.1f} -> phi_mid={math.degrees(state.phi_mid_rad):8.3f}"
              f"  phi_out={math.degrees(state.phi_out_rad):8.3f}"
              f"  mid_ratio={state.mid_ratio:.4f}  total={state.out_ratio:.6f}")
    print()


def main() -> None:
    report("A  equal angles, yokes in phase (constant velocity)",
           DoubleUJSpec(angle_a_rad=DEG(20.0), angle_b_rad=DEG(20.0), phase_rad=0.0))
    report("B  equal angles, yokes 90 deg apart (no cancellation)",
           DoubleUJSpec(angle_a_rad=DEG(20.0), angle_b_rad=DEG(20.0), phase_rad=DEG(90.0)))
    report("C  unequal angles 15/25, yokes in phase (residual fluctuation)",
           DoubleUJSpec(angle_a_rad=DEG(15.0), angle_b_rad=DEG(25.0), phase_rad=0.0))


if __name__ == "__main__":
    main()