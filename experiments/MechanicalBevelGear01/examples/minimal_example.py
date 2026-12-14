"""Minimal straight bevel gear example (group A)."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import BevelPair, BevelSpec, build_bevel_pair, validate_bevel_pair  # noqa: E402


def main() -> None:
    spec = BevelSpec(module_m=0.02, pinion_teeth=20, wheel_teeth=40)
    asm = build_bevel_pair(spec)
    pair = BevelPair(spec, omega_pinion_rad_s=3.141592653589793)
    state = pair.sample(1.0)
    print(f"delta1={spec.pinion_cone_angle_deg:.3f} deg delta2={spec.wheel_cone_angle_deg:.3f} deg")
    print(f"R={spec.cone_distance_m:.6f} m ratio={spec.ratio:.3f}")
    print(f"theta_pinion={state.theta_pinion_rad:.6f} theta_wheel={state.theta_wheel_rad:.6f}")
    print(f"pinion_vertices={asm.pinion.vertex_count} wheel_vertices={asm.wheel.vertex_count}")
    result = validate_bevel_pair(spec, asm)
    print(f"valid={result['summary']['fail'] == 0}")
    assert result["summary"]["fail"] == 0
    print("BEVEL_EXAMPLE_OK")


if __name__ == "__main__":
    main()
