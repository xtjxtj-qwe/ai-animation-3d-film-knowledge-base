"""Minimal example: phase of a single Cardan joint at three shaft angles.

Run from anywhere:

    python examples/minimal_example.py

The example only needs the Python standard library; no Blender, no absolute
paths inside the repository.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from reusable import UJSpec, UniversalJoint  # noqa: E402


def main() -> None:
    for angle_deg in (0.0, 15.0, 30.0):
        spec = UJSpec(angle_rad=math.radians(angle_deg))
        joint = UniversalJoint(spec)
        print(f"--- shaft angle {angle_deg:.0f} deg ---")
        print(f"  ratio range      : {joint.min_ratio():.6f} .. {joint.max_ratio():.6f}")
        print(f"  mean ratio over one input turn      : {joint.average_ratio():.6f}")
        print(f"  output turns per input turn         : {joint.output_turns(2.0 * math.pi):.6f}")
        for theta_deg in (0.0, 30.0, 60.0, 90.0):
            state = joint.sample(math.radians(theta_deg))
            print(f"  theta={theta_deg:5.1f} deg -> phi={math.degrees(state.phi_out_rad):8.3f} deg"
                  f"  ratio={state.ratio:.6f}")
        numeric = joint.numeric_ratio(math.radians(30.0), 1e-6)
        analytic = joint.ratio(math.radians(30.0))
        print(f"  check at 30 deg  : analytic={analytic:.9f} numeric={numeric:.9f}"
              f" diff={abs(analytic - numeric):.2e}")
        print()


if __name__ == "__main__":
    main()