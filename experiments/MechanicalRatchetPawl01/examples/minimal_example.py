"""Minimal ratchet example."""

from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import RatchetDrive, RatchetSpec, total_angle, validate_ratchet  # noqa: E402


def main() -> None:
    a = RatchetSpec(teeth=24)
    b = RatchetSpec(teeth=36)
    drive = RatchetDrive(a, teeth_per_step=1)
    print(f"24T tooth={a.tooth_angle_deg:.3f} deg 5 steps={total_angle(a, 5):.6f} rad")
    print(f"36T tooth={b.tooth_angle_deg:.3f} deg 2 teeth={b.step_angle(2):.6f} rad")
    for t in (0.0, 0.225, 0.45, 0.525):
        s = drive.sample(t)
        print(f"t={t:.3f} phase={s.phase} wheel={s.wheel_angle_rad:.6f} lift={s.lift_angle_rad:.6f}")
    result = validate_ratchet(a, 1)
    print(f"valid={result['summary']['fail'] == 0}")
    assert result["summary"]["fail"] == 0
    print("RATCHET_EXAMPLE_OK")


if __name__ == "__main__":
    main()
