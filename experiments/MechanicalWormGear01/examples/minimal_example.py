"""Minimal callable example for worm and worm-wheel modules."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import WormDrive, WormSpec, build_worm_assembly, validate_worm  # noqa: E402


def main() -> None:
    spec = WormSpec(0.012, 2, 0.022, 0.120, 40, 0.075, 0.020)
    asm = build_worm_assembly(spec)
    drive = WormDrive(spec, 2.0 * math.pi)
    state = drive.sample(1.0)
    print(f"lead={spec.lead_m:.6f} m starts={spec.starts} wheel={spec.wheel_teeth}")
    print(f"lead_angle={spec.lead_angle_deg:.3f} deg ratio={spec.ratio:.3f} "
          f"C={spec.center_distance_m:.6f} m")
    print(f"one worm turn -> wheel {math.degrees(state.theta_wheel_rad):.3f} deg")
    print(f"threads={len(asm.threads)} wheel_teeth_verts={asm.wheel_teeth.vertex_count}")
    print("valid=", validate_worm(spec, asm)["passes"])
    print("WORM_EXAMPLE_OK")


if __name__ == "__main__":
    main()
