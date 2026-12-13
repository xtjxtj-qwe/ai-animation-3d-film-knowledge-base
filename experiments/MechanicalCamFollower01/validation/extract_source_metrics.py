#!/usr/bin/env python3
"""Re-read the audited MechanicalCamFollower01 data and emit source metrics.

This script reads the original CSVs/JSON in place.  It does not rewrite,
recompute or replace the audited experiment outputs.  Its output is the
evidence file used by validation/VALIDATION_REPORT.md.
"""

from __future__ import annotations

import csv
import hashlib
import json
import math
from datetime import datetime
from pathlib import Path

EXP_ROOT = Path(__file__).resolve().parents[1]
DOCS = EXP_ROOT / "docs"
SOURCE_BASE_COMMIT = "8251d1a4c85f40d30c2254233a11cc77c404fea4"

SOURCE_FILES = [
    "docs/mechanism_summary.json",
    "docs/mechanism_data.csv",
    "docs/contact_analysis.csv",
    "docs/cam_profile.csv",
    "docs/pressure_angle_analysis.csv",
    "docs/ratio_comparison.csv",
    "docs/law_comparison.csv",
    "docs/video_info.txt",
]


def read_rows(name: str) -> list[dict]:
    with (EXP_ROOT / name).open("r", encoding="utf-8", newline="") as fp:
        return list(csv.DictReader(fp))


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fp:
        for chunk in iter(lambda: fp.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> None:
    summary = json.loads((DOCS / "mechanism_summary.json").read_text(encoding="utf-8"))
    frames = read_rows("docs/mechanism_data.csv")
    contacts = read_rows("docs/contact_analysis.csv")
    profile = read_rows("docs/cam_profile.csv")
    pressure = read_rows("docs/pressure_angle_analysis.csv")
    ratio = read_rows("docs/ratio_comparison.csv")
    law = read_rows("docs/law_comparison.csv")

    max_analytic = max(pressure, key=lambda r: float(r["pressure_angle_deg"]))
    max_actual = max(frames, key=lambda r: float(r["pressure_angle_actual_deg"]))
    max_b = max(ratio, key=lambda r: float(r["pressure_B_deg"]))
    min_curvature = min(float(r["curvature_radius_m"]) for r in profile)

    metrics = {
        "source_base_commit": SOURCE_BASE_COMMIT,
        "read_at_local": datetime.now().astimezone().isoformat(timespec="seconds"),
        "parameters": summary["parameters"],
        "row_counts": {
            "mechanism_data": len(frames),
            "contact_analysis": len(contacts),
            "cam_profile": len(profile),
            "pressure_angle_analysis": len(pressure),
            "ratio_comparison": len(ratio),
            "law_comparison": len(law),
        },
        "profile": {
            "samples": summary["profile_samples"],
            "self_intersections": summary["profile_self_intersections"],
            "min_curvature_radius_m": min_curvature,
            "profile_radius_min_m": min(float(r["profile_radius_m"]) for r in profile),
            "profile_radius_max_m": max(float(r["profile_radius_m"]) for r in profile),
            "pitch_radius_min_m": min(float(r["R_pitch_m"]) for r in profile),
            "pitch_radius_max_m": max(float(r["R_pitch_m"]) for r in profile),
        },
        "contact": {
            "min_gap_m": min(float(r["gap_m"]) for r in contacts),
            "max_gap_m": max(float(r["gap_m"]) for r in contacts),
            "max_penetration_m": max(float(r["penetration_m"]) for r in contacts),
            "max_separation_m": max(float(r["separation_m"]) for r in contacts),
            "max_penetration_frame": max(contacts, key=lambda r: float(r["penetration_m"]))["frame"],
            "max_separation_frame": max(contacts, key=lambda r: float(r["separation_m"]))["frame"],
        },
        "pressure_angle": {
            "max_analytic_deg": float(max_analytic["pressure_angle_deg"]),
            "max_analytic_at_theta_deg": float(max_analytic["theta_deg"]),
            "max_actual_deg": float(max_actual["pressure_angle_actual_deg"]),
            "max_actual_frame": int(max_actual["frame"]),
            "max_actual_at_theta_deg": float(max_actual["theta_deg"]),
            "max_analytic_actual_delta_deg": summary["max_pressure_analytic_actual_delta_deg"],
        },
        "comparison_b": {
            "max_pressure_deg": float(max_b["pressure_B_deg"]),
            "max_pressure_at_theta_deg": float(max_b["theta_deg"]),
            "min_curvature_radius_m": summary["B_min_curvature_radius_m"],
            "self_intersections": summary["B_self_intersections"],
        },
        "motion": {
            "s_min_m": min(float(r["s_m"]) for r in frames),
            "s_max_m": max(float(r["s_m"]) for r in frames),
            "v_min_m_s": min(float(r["v_m_s"]) for r in frames),
            "v_max_m_s": max(float(r["v_m_s"]) for r in frames),
            "a_min_m_s2": min(float(r["a_m_s2"]) for r in frames),
            "a_max_m_s2": max(float(r["a_m_s2"]) for r in frames),
            "a345_min_analytic_m_s2": min(float(r["a_345"]) for r in law),
            "a345_max_analytic_m_s2": max(float(r["a_345"]) for r in law),
            "a_harmonic_min_m_s2": min(float(r["a_harmonic"]) for r in law),
            "a_harmonic_max_m_s2": max(float(r["a_harmonic"]) for r in law),
            "v_harmonic_min_m_s": min(float(r["v_harmonic"]) for r in law),
            "v_harmonic_max_m_s": max(float(r["v_harmonic"]) for r in law),
        },
        "acceptance": {
            "profile_self_intersections_zero": summary["profile_self_intersections"] == 0,
            "b_self_intersections_zero": summary["B_self_intersections"] == 0,
            "contact_max_abs_below_0_001_m": max(
                abs(float(r["gap_m"])) for r in contacts
            ) < 0.001,
            "frame_count_192": len(frames) == 192,
            "profile_count_1440": len(profile) == 1440,
        },
        "source_files": {
            name: {
                "sha256": sha256(EXP_ROOT / name),
                "bytes": (EXP_ROOT / name).stat().st_size,
            }
            for name in SOURCE_FILES
        },
    }

    out = EXP_ROOT / "validation" / "source_metrics.json"
    out.write_text(json.dumps(metrics, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(metrics, indent=2, ensure_ascii=False))
    print(f"\nWROTE {out}")


if __name__ == "__main__":
    main()
