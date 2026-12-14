"""Write source_metrics.json for the differential experiment."""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import DifferentialSpec, OpenDifferential, build_differential  # noqa: E402


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    spec = DifferentialSpec()
    asm = build_differential(spec)
    tests = json.loads((HERE / "differential_validation_results.json").read_text(encoding="utf-8"))
    motion = json.loads((HERE / "blender_motion.json").read_text(encoding="utf-8"))
    video = ROOT / "renders" / "MechanicalDifferential01_4s.mp4"
    blend = ROOT / "blend" / "MechanicalDifferential01.blend"
    states = {}
    for name, k in (("straight", 0.0), ("left_turn", -0.5), ("right_turn", 0.5), ("left_fixed", -1.0)):
        s = OpenDifferential(spec, 2.0, k).sample(1.0)
        states[name] = {"k": k, "omega_left": s.omega_left_rad_s,
                        "omega_right": s.omega_right_rad_s, "omega_planet": s.omega_planet_rad_s}
    data = {
        "experiment": "MechanicalDifferential01",
        "branch": "learning/mechanical-differential-01",
        "reuse": "MechanicalBevelGear01/reusable/bevel_geometry.py",
        "spec": {"module_m": spec.module_m, "side_teeth": spec.side_teeth,
                 "planet_teeth": spec.planet_teeth,
                 "side_cone_distance_m": spec.side_cone_distance_m,
                 "carrier_radius_m": spec.carrier_radius_m,
                 "cone_angle_deg": spec.cone_angle_deg},
        "geometry": {"side_vertices": asm.right_side.vertex_count,
                     "planet_vertices": asm.top_planet.vertex_count,
                     "carrier_vertices": asm.carrier.vertex_count,
                     "cross_pin_vertices": asm.cross_pin.vertex_count},
        "cases": states,
        "tests": tests["summary"],
        "evidence": {
            "theory": "omega_L + omega_R = 2*omega_C; omega_planet = -omega_relative for equal pitch radii",
            "code": f"{tests['summary']['pass']} PASS, four cases plus k sweep",
            "blender": f"case B k=-0.5, 720x720, 24fps, 96 frames, 4.0 s, max residual {motion['max_residual_deg']:.3e} deg",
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
            "no torque, friction, backlash, elasticity or efficiency model",
            "block teeth, not conjugate flanks",
            "equal side/planet tooth counts chosen for teaching geometry",
            "colour difference between top and bottom planet is only visual",
        ],
    }
    (HERE / "source_metrics.json").write_text(json.dumps(data, indent=2, ensure_ascii=False),
                                              encoding="utf-8")
    print("SOURCE_METRICS_OK")


if __name__ == "__main__":
    main()
