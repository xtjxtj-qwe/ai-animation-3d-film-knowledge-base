"""Minimal callable example for the phase-consistent polygon chain model."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from reusable import (  # noqa: E402
    PolygonChainDrive,
    make_polygon_chain_path,
    validate_polygon_chain,
)


def main() -> None:
    path = make_polygon_chain_path(0.0127, 15, 30, nominal_center_distance_m=0.30)
    drive = PolygonChainDrive(path, 2.0 * math.pi)
    state = drive.sample(0.25)
    print(f"links={path.link_count} length={path.length_m:.6f} m")
    print(f"C_fit={path.center_distance_m:.9f} m error={path.center_distance_error_m:.9f} m")
    print(f"s={state.chain_displacement_m:.9f} m v={state.chain_speed_m_s:.9f} m/s")
    print(f"theta_a={state.theta_a_rad:.6f} theta_b={state.theta_b_rad:.6f}")
    print("valid=", validate_polygon_chain(path, drive)["passes"])
    print("POLYGON_EXAMPLE_OK")


if __name__ == "__main__":
    main()
