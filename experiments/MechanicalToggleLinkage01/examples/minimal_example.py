"""Minimal toggle example."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import ToggleDrive, ToggleSpec, validate_toggle  # noqa: E402


def main() -> None:
    spec = ToggleSpec()
    a = ToggleDrive(spec, allow_over_center=False)
    b = ToggleDrive(spec, allow_over_center=True)
    print(f"fixed={spec.fixed_pivot} dead_joint={spec.dead_joint} stop={math.degrees(spec.over_center_stop_rad):.2f} deg")
    for phi in (-0.2, -0.1, -0.05, -0.01, 0.0, 0.04):
        s = b.sample(phi)
        print(f"phi={phi:+.3f} joint=({s.joint[0]:+.6f},{s.joint[1]:.6f}) gap={s.clamp_gap_m*1000:.3f} mm gain={s.mechanical_gain:.1f} over={s.over_center}")
    print(f"A stops at {a.sample(1.0).crank_angle_rad}, B stops at {b.sample(1.0).crank_angle_rad}")
    assert validate_toggle(spec)["summary"]["fail"] == 0
    print("TOGGLE_EXAMPLE_OK")


if __name__ == "__main__":
    main()
