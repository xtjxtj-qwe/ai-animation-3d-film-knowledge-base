"""Minimal indexing-assembly example."""

from __future__ import annotations

import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT.parents[1]))

from reusable import IndexingSpec, IndexingAssemblyDrive, validate_assembly  # noqa: E402


def main() -> None:
    spec = IndexingSpec()
    drive = IndexingAssemblyDrive(spec)
    print(f"cycle={spec.cycle_seconds}s slots={spec.geneva.slots} table R={spec.table_radius_m}m")
    for t in (0.0, 0.4, 0.8, 1.4, 1.8, 2.4, 2.9, 3.0):
        st = drive.sample(t)
        wp = st.workpieces[0]
        print(f"t={t:.1f}s phase={st.phase:8s} table={math.degrees(st.table_angle_rad):7.2f} "
              f"pusher={st.pusher_x_m:.3f} block=({wp.x_m:.3f},{wp.z_m:.3f})")
    for c in range(3):
        end = drive.cycle_end_snapshot(c)
        print(f"cycle {c}: pushed x={end.x_m:.3f} z={end.z_m:.3f} released={end.released}")
    result = validate_assembly(spec)
    assert result["summary"]["fail"] == 0
    print("INDEXING_EXAMPLE_OK")


if __name__ == "__main__":
    main()
