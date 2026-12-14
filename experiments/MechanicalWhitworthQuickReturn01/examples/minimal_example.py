"""Minimal Whitworth quick-return example."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import WhitworthDrive, WhitworthSpec, validate_whitworth  # noqa: E402


def main() -> None:
    a = WhitworthSpec()
    b = WhitworthSpec(crank_radius_m=0.065)
    g = WhitworthDrive(a)
    print(f"A K={a.quick_ratio:.4f} beta={math.degrees(a.beta_rad):.3f} deg stroke={g.slider_stroke():.4f} m")
    print(f"B K={b.quick_ratio:.4f} beta={math.degrees(b.beta_rad):.3f} deg stroke={WhitworthDrive(b).slider_stroke():.4f} m")
    for t in (0.0, a.beta_rad, math.pi / 2, math.pi - a.beta_rad):
        s = g.sample(t)
        print(f"theta={math.degrees(t):7.2f} {s.phase:6s} lever={math.degrees(s.lever_angle_rad):7.2f} slider={s.slider_x_m:+.4f}")
    assert validate_whitworth(a)["summary"]["fail"] == 0
    print("WHITWORTH_EXAMPLE_OK")


if __name__ == "__main__":
    main()
