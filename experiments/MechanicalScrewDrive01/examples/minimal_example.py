"""Minimal callable example for screw geometry and kinematics."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import ScrewDrive, ScrewSpec, build_screw_assembly, validate_screw  # noqa: E402


def main() -> None:
    spec = ScrewSpec(pitch_m=0.004, starts=4, major_diameter_m=0.030,
                     length_m=0.160, nut_length_m=0.030)
    asm = build_screw_assembly(spec)
    drive = ScrewDrive(spec, 2.0 * math.pi)
    state = drive.sample(0.5)
    print(f"lead={spec.lead_m:.6f} m starts={spec.starts} angle={spec.lead_angle_deg:.3f} deg")
    print(f"threads={len(asm.threads)} screw_verts={asm.core.vertex_count}")
    print(f"t=0.5 s theta={state.theta_rad:.6f} x={state.nut_displacement_m:.6f} m "
          f"v={state.nut_speed_m_s:.6f} m/s")
    print("valid=", validate_screw(spec, asm)["passes"])
    print("SCREW_EXAMPLE_OK")


if __name__ == "__main__":
    main()
