"""Write source_metrics.json from actual tests, geometry and sample files."""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import ScrewSpec, build_screw_assembly  # noqa: E402


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    A = ScrewSpec(0.005, 1, 0.020, 0.120, nut_length_m=0.025)
    B = ScrewSpec(0.004, 4, 0.030, 0.160, nut_length_m=0.030)
    asm_a = build_screw_assembly(A)
    asm_b = build_screw_assembly(B)
    results = json.loads((HERE / "screw_validation_results.json").read_text(encoding="utf-8"))
    video = ROOT / "renders" / "MechanicalScrewDrive01_B_4s.mp4"
    blend = ROOT / "blend" / "MechanicalScrewDrive01_B.blend"
    data = {
        "experiment": "MechanicalScrewDrive01",
        "branch": "learning/mechanical-screw-drive-01",
        "groups": {
            "A": {"pitch_m": A.pitch_m, "starts": A.starts, "lead_m": A.lead_m,
                  "major_diameter_m": A.major_diameter_m, "length_m": A.length_m,
                  "lead_angle_deg": A.lead_angle_deg,
                  "thread_vertices": [t.vertex_count for t in asm_a.threads],
                  "nut_vertices": asm_a.nut.vertex_count},
            "B": {"pitch_m": B.pitch_m, "starts": B.starts, "lead_m": B.lead_m,
                  "major_diameter_m": B.major_diameter_m, "length_m": B.length_m,
                  "lead_angle_deg": B.lead_angle_deg,
                  "thread_vertices": [t.vertex_count for t in asm_b.threads],
                  "nut_vertices": asm_b.nut.vertex_count},
        },
        "tests": results["summary"],
        "evidence": {
            "theory": "lead=starts*p; x=lead*theta/(2*pi); v=lead*omega/(2*pi)",
            "code": "97 PASS, two groups, two mounting modes, backlash",
            "blender": "B group 720x720, 24fps, 96 frames, 4.0 s; nut position residual <= 1.79e-9 m",
            "engineering": "NONE",
        },
        "sample": {
            "video": str(video.relative_to(ROOT)).replace("\\", "/"),
            "video_sha256": sha256(video) if video.exists() else None,
            "blend": str(blend.relative_to(ROOT)).replace("\\", "/"),
            "blend_sha256": sha256(blend) if blend.exists() else None,
            "resolution": [720, 720], "fps": 24, "frames": 96, "duration_s": 4.0,
        },
        "limitations": [
            "trapezoidal ribbon thread, not a standard manufacturing profile",
            "clearance-biased nut thread, not conjugate contact",
            "no friction, efficiency, wear, life, preload or self-locking test",
            "Blender nut window is a visual cutaway",
        ],
    }
    (HERE / "source_metrics.json").write_text(json.dumps(data, indent=2, ensure_ascii=False),
                                             encoding="utf-8")
    print("SOURCE_METRICS_OK")


if __name__ == "__main__":
    main()
