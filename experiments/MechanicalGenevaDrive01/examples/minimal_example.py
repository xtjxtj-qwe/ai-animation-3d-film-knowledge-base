"""Minimal external Geneva example."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import GenevaDrive, GenevaSpec, validate_geneva  # noqa: E402


def main() -> None:
    for slots in (4, 6):
        spec = GenevaSpec(slots=slots)
        g = GenevaDrive(spec)
        beta = spec.crank_half_angle_rad
        print(f"{slots}-slot index={math.degrees(spec.index_angle_rad):.3f} deg "
              f"pin_r={spec.pin_orbit_radius_m:.6f} wheel_R={spec.wheel_radius_m:.6f}")
        for t in (-beta, 0.0, beta, math.pi):
            s = g.sample(t)
            print(f"  theta={t:+.3f} {s.phase:5s} wheel={math.degrees(s.wheel_angle_rad):8.3f} deg")
        result = validate_geneva(spec)
        assert result["summary"]["fail"] == 0
    print("GENEVA_EXAMPLE_OK")


if __name__ == "__main__":
    main()
