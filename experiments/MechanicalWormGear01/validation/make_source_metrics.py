"""Write source_metrics.json for the worm gear experiment."""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import WormSpec, build_worm_assembly  # noqa: E402


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    A = WormSpec(0.011, 1, 0.020, 0.100, 30, 0.065, 0.018)
    B = WormSpec(0.012, 2, 0.022, 0.120, 40, 0.075, 0.020)
    asm_a = build_worm_assembly(A)
    asm_b = build_worm_assembly(B)
    results = json.loads((HERE / "worm_validation_results.json").read_text(encoding="utf-8"))
    video = ROOT / "renders" / "MechanicalWormGear01_B_4s.mp4"
    blend = ROOT / "blend" / "MechanicalWormGear01_B.blend"
    data = {
        "experiment": "MechanicalWormGear01",
        "branch": "learning/mechanical-worm-gear-01",
        "groups": {
            "A": {"pitch_m": A.pitch_m, "starts": A.starts, "lead_m": A.lead_m,
                  "lead_angle_deg": A.lead_angle_deg, "ratio": A.ratio,
                  "center_distance_m": A.center_distance_m,
                  "thread_vertices": [t.vertex_count for t in asm_a.threads],
                  "wheel_teeth_vertices": asm_a.wheel_teeth.vertex_count},
            "B": {"pitch_m": B.pitch_m, "starts": B.starts, "lead_m": B.lead_m,
                  "lead_angle_deg": B.lead_angle_deg, "ratio": B.ratio,
                  "center_distance_m": B.center_distance_m,
                  "thread_vertices": [t.vertex_count for t in asm_b.threads],
                  "wheel_teeth_vertices": asm_b.wheel_teeth.vertex_count},
        },
        "axes": {"worm": "+X", "wheel": "+Y", "crossed_deg": 90},
        "tests": results["summary"],
        "evidence": {
            "theory": "i=z_wheel/starts; wheel angle per worm turn=360*starts/z; tan(lambda)=lead/(pi*d)",
            "code": "88 PASS, A/B, forward/reverse/left hand, geometry, simple locking indicator",
            "blender": "B group 720x720, 24fps, 96 frames, 4.0 s; 4 worm turns, wheel 72 deg; residual <= 2.05e-6 deg",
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
            "trapezoidal ribbon worm thread, not a standard worm profile",
            "rectangular/trapezoidal wheel teeth, not conjugate worm-wheel flanks",
            "no contact, friction, efficiency, wear, life or self-locking test",
            "input_member=wheel is geometric only",
        ],
    }
    (HERE / "source_metrics.json").write_text(json.dumps(data, indent=2, ensure_ascii=False),
                                             encoding="utf-8")
    print("SOURCE_METRICS_OK")


if __name__ == "__main__":
    main()
