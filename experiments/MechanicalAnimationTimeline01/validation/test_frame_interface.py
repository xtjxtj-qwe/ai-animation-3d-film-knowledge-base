"""Stage 10: deterministic frame interface tests."""

from __future__ import annotations

import json
import math
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "reusable"))

from frame_interface import DEFAULT_CONFIG, evaluate_frame  # noqa: E402

FPS = int(DEFAULT_CONFIG["fps"])
TOTAL = int(DEFAULT_CONFIG["total_frames"])
checks: list[dict] = []


def check(group: str, name: str, ok: bool, detail: str = "") -> None:
    checks.append({"group": group, "name": name, "verdict": "PASS" if ok else "FAIL", "detail": detail})


def clone_cfg(camera_enabled: bool = False) -> dict:
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    cfg["camera"]["enabled"] = camera_enabled
    return cfg


def main() -> None:
    cfg = clone_cfg(False)

    # 1. sequential 144 frames
    seq = []
    seq_ok = True
    for i in range(TOTAL):
        try:
            seq.append(evaluate_frame(i, FPS, cfg))
        except Exception as exc:  # noqa: BLE001
            seq_ok = False
            detail = f"frame {i}: {exc}"
            break
    check("sequential", "144 frames evaluated", seq_ok and len(seq) == TOTAL,
          "" if seq_ok else detail)

    if not seq_ok or len(seq) != TOTAL:
        _write_results()
        return

    # 2. schema / finite numbers / role classification
    required_top = {"frame_index", "time_s", "mechanism", "camera", "determinism"}
    schema_ok = all(required_top <= s.keys() for s in seq)
    finite_ok = True
    for s in seq:
        for role in ("input_angle_rad", "input_omega_rad_s"):
            finite_ok &= math.isfinite(s["mechanism"]["input_state"][role])
        for name, p in s["mechanism"]["parts"].items():
            finite_ok &= p["role"] in ("moving", "static")
            finite_ok &= all(math.isfinite(v) for v in p["position_m"] + p["rotation_rad"])
        finite_ok &= math.isfinite(s["mechanism"]["motion_parameters"]["output_omega_rad_s"])
    check("schema", "required fields present", schema_ok)
    check("schema", "all numeric fields finite", finite_ok)
    check("schema", "determinism flags asserted",
          all(all(s["determinism"][k] for k in ("history_free", "random_free", "wall_clock_free")) for s in seq))

    # 3. absolute time law
    from frame_interface import make_spec
    theta0 = -make_spec(cfg).crank_half_angle_rad
    omega = 2.0 * math.pi * cfg["revolutions"] / (TOTAL / FPS)
    law_ok = all(abs(s["mechanism"]["input_state"]["input_angle_rad"]
                     - (theta0 + omega * s["time_s"])) < 1e-8 for s in seq)
    check("time", "theta = theta0 + omega * (frame/fps)", law_ok)

    # 4. random order access (20 frames) must equal sequential
    rng = random.Random(20261214)
    random_frames = sorted(rng.sample(range(TOTAL), 20))
    random_results = [evaluate_frame(i, FPS, cfg) for i in random_frames]
    random_ok = all(r == seq[i] for r, i in zip(random_results, random_frames))
    check("random_access", "20 frames in random order identical", random_ok,
          f"frames={random_frames[:5]}...")

    # 5. repeated access (10 frames x3) including interleaving with other frames
    repeat_frames = sorted(rng.sample(range(TOTAL), 10))
    repeats_ok = True
    for i in repeat_frames:
        first = evaluate_frame(i, FPS, cfg)
        evaluate_frame((i + 37) % TOTAL, FPS, cfg)  # interference call
        again = evaluate_frame(i, FPS, cfg)
        third = evaluate_frame(i, FPS, clone_cfg(True))["mechanism"]
        repeats_ok &= (first == again) and (first["mechanism"] == third)
    check("repeat_access", "10 frames x3 identical (incl. camera toggle)", repeats_ok,
          f"frames={repeat_frames[:5]}...")

    # 6. real mechanical motion
    def span(values):
        return max(values) - min(values)

    pin_x = [s["mechanism"]["parts"]["drive_pin"]["position_m"][0] for s in seq]
    pin_y = [s["mechanism"]["parts"]["drive_pin"]["position_m"][1] for s in seq]
    crank_z = [s["mechanism"]["parts"]["drive_crank"]["rotation_rad"][2] for s in seq]
    wheel_z = [s["mechanism"]["parts"]["geneva_wheel"]["rotation_rad"][2] for s in seq]
    check("motion_reality", "input crank rotates", span(crank_z) > 1.0, f"span={span(crank_z):.4f} rad")
    check("motion_reality", "drive pin translates", span(pin_x) > 0.1 and span(pin_y) > 0.1,
          f"dx={span(pin_x):.4f} dy={span(pin_y):.4f} m")
    check("motion_reality", "output wheel rotates", span(wheel_z) > 1.0, f"span={span(wheel_z):.4f} rad")
    check("motion_reality", "output sign follows Geneva law", wheel_z[-1] < wheel_z[0],
          f"{wheel_z[0]:.4f} -> {wheel_z[-1]:.4f} rad")

    static_ok = True
    for name in ("base_frame", "drive_axis", "wheel_axis"):
        parts = [s["mechanism"]["parts"][name] for s in seq]
        static_ok &= all(p["role"] == "static" for p in parts)
        static_ok &= all(all(abs(v) < 1e-12 for v in p["rotation_rad"]) for p in parts)
        static_ok &= all(p["position_m"] == parts[0]["position_m"] for p in parts)
    check("motion_reality", "declared static parts never move", static_ok,
          "positions constant and rotations zero across 144 frames")

    dwells = [s for s in seq if s["mechanism"]["phase"] == "dwell"]
    dwell_static = all(abs(s["mechanism"]["motion_parameters"]["output_omega_rad_s"]) < 1e-12
                       for s in dwells)
    check("motion_reality", "dwell output angular velocity is zero", dwell_static,
          f"dwell_frames={len(dwells)}")

    # output wheel must be constant inside each contiguous dwell run
    runs, current = [], []
    for s in seq:
        if s["mechanism"]["phase"] == "dwell":
            current.append(s)
        elif current:
            runs.append(current)
            current = []
    if current:
        runs.append(current)
    run_ok = all(len({round(s["mechanism"]["parts"]["geneva_wheel"]["rotation_rad"][2], 9)
                      for s in run}) == 1 for run in runs)
    check("motion_reality", "output wheel constant within each dwell run", run_ok,
          f"runs={len(runs)}")

    jumps = [abs(b - a) for a, b in zip(wheel_z, wheel_z[1:])]
    check("motion_reality", "no unexpected output jump", max(jumps) < 0.30,
          f"max_step={max(jumps):.5f} rad")

    # 7. camera independence
    same_mech = all(
        evaluate_frame(i, FPS, clone_cfg(False))["mechanism"]
        == evaluate_frame(i, FPS, clone_cfg(True))["mechanism"]
        for i in range(0, TOTAL, 3)
    )
    cam_moves = span([evaluate_frame(i, FPS, clone_cfg(True))["camera"]["position_m"][0]
                      for i in range(TOTAL)]) > 0.1
    check("camera", "camera on/off leaves mechanism identical", same_mech)
    check("camera", "camera orbit can move independently", cam_moves)

    _write_results()


def _write_results() -> None:
    total = len(checks)
    passed = sum(1 for c in checks if c["verdict"] == "PASS")
    failed = total - passed
    report = {
        "artifact": "frame_interface_test_results.json",
        "mechanism": "external_geneva_4slot",
        "evidence_source": "experiments/MechanicalGenevaDrive01/validation/VALIDATION_REPORT.md (100 PASS)",
        "config_source": "reusable/frame_interface.py DEFAULT_CONFIG",
        "tests": checks,
        "summary": {"total": total, "pass": passed, "fail": failed},
        "known_limits": [
            "kinematics only: no contact, impact, clearance, friction or dynamics",
            "visual coordinates are APPROXIMATION, not measured CAD envelopes",
            "no official HyperFrames runtime was used (user declined installation)",
        ],
    }
    out = HERE / "frame_interface_test_results.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report["summary"], ensure_ascii=False))
    for c in checks:
        if c["verdict"] == "FAIL":
            print("FAIL", c["group"], c["name"], c["detail"])


if __name__ == "__main__":
    main()
