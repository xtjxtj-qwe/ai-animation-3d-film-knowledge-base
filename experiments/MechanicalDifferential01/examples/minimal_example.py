"""Minimal open differential example."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import DifferentialSpec, OpenDifferential, build_differential, validate_differential  # noqa: E402


def main() -> None:
    spec = DifferentialSpec(module_m=0.020, side_teeth=16, planet_teeth=16)
    asm = build_differential(spec)
    print(f"side_R={spec.side_cone_distance_m:.6f} carrier_R={spec.carrier_radius_m:.6f}")
    for k, name in ((0.0, "straight"), (-0.5, "left turn"), (0.5, "right turn"), (-1.0, "left fixed")):
        state = OpenDifferential(spec, 2.0, k).sample(1.0)
        print(f"{name}: omega_left={state.omega_left_rad_s:.3f} "
              f"omega_right={state.omega_right_rad_s:.3f} "
              f"planet={state.omega_planet_rad_s:.3f}")
    result = validate_differential(spec, asm)
    print(f"valid={result['summary']['fail'] == 0} side_vertices={asm.right_side.vertex_count}")
    assert result["summary"]["fail"] == 0
    print("DIFFERENTIAL_EXAMPLE_OK")


if __name__ == "__main__":
    main()
