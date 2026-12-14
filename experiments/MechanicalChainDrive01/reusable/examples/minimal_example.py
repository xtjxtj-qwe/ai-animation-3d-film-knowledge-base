"""Minimal standalone example: one two-sprocket integer-link chain drive."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))  # experiment root, for package import

from reusable import (  # noqa: E402
    ChainDrive, make_chain_path, validate_chain_pair,
)


def main() -> int:
    pitch_m = 0.0127
    z1, z2 = 15, 30
    path = make_chain_path(pitch_m, z1, z2, nominal_center_distance_m=0.30)
    drive = ChainDrive(path, 2.0 * math.pi)
    result = validate_chain_pair(path, drive, samples=24)
    out = {
        "pitch_m": path.pitch_m,
        "z1": z1,
        "z2": z2,
        "link_count": path.link_count,
        "length_m": path.length_m,
        "center_distance_m": path.center_distance_m,
        "nominal_center_distance_m": path.nominal_center_distance_m,
        "center_distance_error_m": path.center_distance_error_m,
        "omega_a_rad_s": drive.omega_a,
        "omega_b_rad_s": drive.omega_b,
        "speed_ratio": drive.speed_ratio,
        "chain_speed_m_s": drive.chain_speed_avg,
        "polygon": drive.polygon_metrics,
        "validation_passes": result["passes"],
    }
    print(json.dumps(out, indent=2, ensure_ascii=False))
    (HERE / "minimal_example_result.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print("MINIMAL_EXAMPLE_OK")
    return 0 if result["passes"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
