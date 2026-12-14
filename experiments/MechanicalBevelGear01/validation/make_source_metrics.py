"""Write source_metrics.json for the bevel gear experiment."""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import BevelSpec, build_bevel_pair  # noqa: E402


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    A = BevelSpec(0.02, 20, 40)
    B = BevelSpec(0.025, 30, 30)
    asm_a = build_bevel_pair(A)
    asm_b = build_bevel_pair(B)
    tests = json.loads((HERE / "bevel_validation_results.json").read_text(encoding="utf-8"))
    video = ROOT / "renders" / "MechanicalBevelGear01_A_4s.mp4"
    blend = ROOT / "blend" / "MechanicalBevelGear01_A.blend"
    data = {
        "experiment": "MechanicalBevelGear01",
        "branch": "learning/mechanical-bevel-gear-01",
        "groups": {
            "A": {"m": A.module_m, "z1": A.pinion_teeth, "z2": A.wheel_teeth,
                  "delta1_deg": A.pinion_cone_angle_deg, "delta2_deg": A.wheel_cone_angle_deg,
                  "R_m": A.cone_distance_m, "ratio": A.ratio,
                  "pinion_vertices": asm_a.pinion.vertex_count,
                  "wheel_vertices": asm_a.wheel.vertex_count},
            "B": {"m": B.module_m, "z1": B.pinion_teeth, "z2": B.wheel_teeth,
                  "delta1_deg": B.pinion_cone_angle_deg, "delta2_deg": B.wheel_cone_angle_deg,
                  "R_m": B.cone_distance_m, "ratio": B.ratio,
                  "pinion_vertices": asm_b.pinion.vertex_count,
                  "wheel_vertices": asm_b.wheel.vertex_count},
        },
        "axes": {"pinion": "+X", "wheel": "+Z", "shaft_angle_deg": 90},
        "tests": tests["summary"],
        "evidence": {
            "theory": "tan(d1)=z1/z2, tan(d2)=z2/z1, d1+d2=90; R=m/2*hypot; i=z2/z1",
            "code": f"{tests['summary']['pass']} PASS, A/B plus parameter sweep",
            "blender": "A group 720x720, 24fps, 96 frames, 4.0 s; 2 pinion turns / -1 wheel turn; max angle error 3.81e-5 deg",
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
            "block teeth, not conjugate straight-bevel flanks",
            "no contact, load, stress, efficiency, noise or life study",
            "bounding-box overlap is a broad screen, not an interference proof",
            "only 90 degree shaft angle standard straight bevel gears",
        ],
    }
    (HERE / "source_metrics.json").write_text(json.dumps(data, indent=2, ensure_ascii=False),
                                              encoding="utf-8")
    print("SOURCE_METRICS_OK")


if __name__ == "__main__":
    main()
