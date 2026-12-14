"""Automated tests for the chain-drive geometry, motion and validation modules."""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import (  # noqa: E402
    ChainDrive,
    average_chain_speed,
    fit_center_distance_for_links,
    make_chain_path,
    pitch_radius,
    polygon_effect_metrics,
    polygon_instantaneous_speed,
    validate_chain_pair,
)

PASS = 0
FAIL = 0
LINES = []


def check(name: str, condition: bool, detail: object = "") -> None:
    global PASS, FAIL
    if condition:
        PASS += 1
        LINES.append(f"PASS | {name}")
    else:
        FAIL += 1
        LINES.append(f"FAIL | {name} | {detail}")


def close(a: float, b: float, tol: float = 1e-9) -> bool:
    return abs(a - b) <= tol


def main() -> int:
    p1, z1, z2 = 0.0127, 15, 30
    a = make_chain_path(p1, z1, z2, nominal_center_distance_m=0.30)
    da = ChainDrive(a, 2.0 * math.pi)
    ra = validate_chain_pair(a, da, samples=24)

    check("A integer link count", a.link_count == 70, a.link_count)
    check("A link count even", a.link_count % 2 == 0)
    check("A center distance fit close to nominal", abs(a.center_distance_error_m) < 0.003, a.center_distance_error_m)
    check("A path length equals N*p", close(a.length_m, a.link_count * p1), a.length_m)
    check("A path closure", a.closure_error_m() < 1e-9, a.closure_error_m())
    check("A pitch radius formula", close(a.sprocket_a.pitch_radius_m, p1 / (2 * math.sin(math.pi / z1))))
    check("A driven pitch radius formula", close(a.sprocket_b.pitch_radius_m, p1 / (2 * math.sin(math.pi / z2))))
    check("A pitch polygon side equals pitch", close(a.sprocket_a.polygon_side_m, p1), a.sprocket_a.polygon_side_m)
    check("A wrap angles sum to 360", close(math.degrees(a.wrap_a_rad + a.wrap_b_rad), 360.0, 1e-9))
    check("A center distance > sum of radii", a.center_distance_m > a.sprocket_a.pitch_radius_m + a.sprocket_b.pitch_radius_m)
    check("A speed ratio z1/z2", close(da.speed_ratio, 0.5), da.speed_ratio)
    check("A omega_b half omega_a", close(da.omega_b, da.omega_a / 2), da.omega_b)
    check("A sprockets rotate same direction", da.omega_a * da.omega_b > 0)
    check("A average chain speed formula", close(da.chain_speed_avg, p1 * z1 * da.omega_a / (2 * math.pi)), da.chain_speed_avg)
    check("A link count positions", len(a.link_centres()) == a.link_count)
    gaps = [
        math.hypot(a.link_centres()[i][0] - a.link_centres()[(i + 1) % a.link_count][0],
                   a.link_centres()[i][1] - a.link_centres()[(i + 1) % a.link_count][1])
        for i in range(a.link_count)
    ]
    check("A chord gap at least 97% pitch", min(gaps) >= 0.97 * p1, min(gaps))
    check("A chord gap at most pitch", max(gaps) <= p1 + 1e-9, max(gaps))
    pm = da.polygon_metrics
    check("A polygon average speed theoretical", pm["avg_error_m_s"] < 1e-6, pm["avg_error_m_s"])
    check("A polygon max speed omega*R", close(pm["v_max_m_s"], da.omega_a * a.sprocket_a.pitch_radius_m))
    check("A polygon min speed omega*R*cos(pi/z)", close(pm["v_min_m_s"], da.omega_a * a.sprocket_a.pitch_radius_m * math.cos(math.pi / z1)))
    check("A polygon max/avg factor", close(pm["max_over_avg"], pm["v_max_m_s"] / average_chain_speed(da.omega_a, p1, z1)))
    check("A polygon min/avg factor", close(pm["min_over_avg"], pm["v_min_m_s"] / average_chain_speed(da.omega_a, p1, z1)))
    check("A instant speed at phase 0 is vmax", close(polygon_instantaneous_speed(da.omega_a, p1, z1, 0.0), pm["v_max_m_s"]))
    check("A instant speed at phase pi/z is vmin", close(polygon_instantaneous_speed(da.omega_a, p1, z1, math.pi / z1), pm["v_min_m_s"]))
    check("A instant speed wraps one tooth pitch", close(polygon_instantaneous_speed(da.omega_a, p1, z1, 2 * math.pi / z1), pm["v_max_m_s"]))
    check("A validation passes", ra["passes"], [c for c in ra["checks"] if not c["passed"]])
    check("A 24 motion samples", len(ra["samples"]) == 24)
    check("A first sample offset zero", close(ra["samples"][0]["offset_m"], 0.0))
    check("A frame one theta A zero", close(ra["samples"][0]["theta_a_deg"], 0.0))
    check("A frame one theta B zero", close(ra["samples"][0]["theta_b_deg"], 0.0))
    s1 = da.sample(1.0)
    check("A t=1 theta A one turn", close(math.degrees(s1.theta_a_rad), 360.0), math.degrees(s1.theta_a_rad))
    check("A t=1 theta B half turn", close(math.degrees(s1.theta_b_rad), 180.0), math.degrees(s1.theta_b_rad))
    check("A t=1 offset equals average speed", close(s1.chain_offset_m, da.chain_speed_avg), s1.chain_offset_m)
    check("A chain link 0 follows path offset",
          close(s1.link_centres[0][0], a.point_at(da.chain_offset(1.0))[0], 1e-12)
          and close(s1.link_centres[0][1], a.point_at(da.chain_offset(1.0))[1], 1e-12))
    check("A link 0 moved a finite distance",
          math.hypot(s1.link_centres[0][0] - a.link_centres()[0][0],
                     s1.link_centres[0][1] - a.link_centres()[0][1]) > 0.05)

    # B group
    p2, z3, z4 = 0.015875, 18, 36
    b = make_chain_path(p2, z3, z4, nominal_center_distance_m=0.40)
    db = ChainDrive(b, 2.0 * math.pi)
    rb = validate_chain_pair(b, db, samples=24)
    check("B integer link count", b.link_count == 78, b.link_count)
    check("B link count even", b.link_count % 2 == 0)
    check("B length equals N*p", close(b.length_m, b.link_count * p2), b.length_m)
    check("B closure", b.closure_error_m() < 1e-9, b.closure_error_m())
    check("B pitch radius formula", close(b.sprocket_a.pitch_radius_m, p2 / (2 * math.sin(math.pi / z3))))
    check("B pitch polygon side equals pitch", close(b.sprocket_a.polygon_side_m, p2))
    check("B speed ratio", close(db.speed_ratio, 0.5), db.speed_ratio)
    check("B average speed formula", close(db.chain_speed_avg, p2 * z3 * db.omega_a / (2 * math.pi)), db.chain_speed_avg)
    check("B polygon average speed", db.polygon_metrics["avg_error_m_s"] < 1e-6)
    check("B validation passes", rb["passes"], [c for c in rb["checks"] if not c["passed"]])
    check("B center distance close nominal", abs(b.center_distance_error_m) < 0.003, b.center_distance_error_m)

    # Negative direction
    dneg = ChainDrive(a, -2.0 * math.pi)
    check("negative omega_b negative", dneg.omega_b < 0)
    check("negative chain speed negative", dneg.chain_speed_avg < 0)
    check("negative ratio remains positive", dneg.omega_a * dneg.omega_b > 0)
    check("negative direction string", dneg.sample(0.5).chain_speed_m_s < 0)
    check("negative validation passes", validate_chain_pair(a, dneg, 12)["passes"])

    # Exact fitted center distance helper
    c70 = fit_center_distance_for_links(p1, z1, z2, 70)
    check("fit center helper matches path", close(c70, a.center_distance_m, 1e-10), (c70, a.center_distance_m))

    # Rejection cases
    rejected = 0
    for name, fn in [
        ("teeth below 6", lambda: make_chain_path(p1, 5, 30, 0.30)),
        ("non-positive pitch", lambda: make_chain_path(-0.01, 15, 30, 0.30)),
        ("odd link count", lambda: make_chain_path(p1, z1, z2, 0.30, link_count=9)),
        ("center too small", lambda: make_chain_path(p1, z1, z2, 0.09)),
    ]:
        try:
            fn()
        except ValueError:
            rejected += 1
    check("invalid geometry rejected", rejected == 4, rejected)
    try:
        ChainDrive(a, 0.0)
        zero_rejected = False
    except ValueError:
        zero_rejected = True
    check("zero omega rejected", zero_rejected)

    out = {
        "A": ra,
        "B": rb,
        "summary": {"pass": PASS, "fail": FAIL},
    }
    (HERE / "chain_validation_results.json").write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (HERE / "test_results.txt").write_text("\n".join(LINES) + f"\nSUMMARY: {PASS} PASS, {FAIL} FAIL\n",
                                            encoding="utf-8")
    print(f"SUMMARY: {PASS} PASS, {FAIL} FAIL")
    print(f"wrote {HERE / 'chain_validation_results.json'}")
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
