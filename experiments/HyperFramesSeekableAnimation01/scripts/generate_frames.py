"""Generate browser-ready frame data from the verified mechanical frame interface."""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[0]
KB_ROOT = HERE.parents[2]
sys.path.insert(0, str(KB_ROOT / "experiments" / "MechanicalAnimationTimeline01" / "reusable"))

from frame_interface import DEFAULT_CONFIG, evaluate_frame  # noqa: E402

SRC = PROJECT / "src"
VALIDATION = PROJECT / "validation"


def main() -> None:
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    cfg["camera"]["enabled"] = True
    frames = [evaluate_frame(i, int(cfg["fps"]), cfg) for i in range(int(cfg["total_frames"]))]

    bundle = {
        "schema_version": "stage10-frame-bundle-1.0",
        "source": "experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py",
        "mechanism_evidence": "experiments/MechanicalGenevaDrive01/validation/VALIDATION_REPORT.md",
        "note": "mechanism values are computed in Python by verified Geneva kinematics; browser only performs frame lookup and DOM state assignment",
        "fps": cfg["fps"],
        "total_frames": cfg["total_frames"],
        "width": 1280,
        "height": 720,
        "frames": frames,
    }
    (VALIDATION / "frames.json").write_text(
        json.dumps(bundle, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (SRC / "frames_data.js").write_text(
        "window.STAGE10_FRAMES=" + json.dumps(bundle, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8")
    print(json.dumps({
        "frames": len(frames),
        "bundle_bytes": (VALIDATION / "frames.json").stat().st_size,
        "js_bytes": (SRC / "frames_data.js").stat().st_size,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
