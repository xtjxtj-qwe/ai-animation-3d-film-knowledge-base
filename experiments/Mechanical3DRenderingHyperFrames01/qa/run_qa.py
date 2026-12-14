"""Stage-11 3D animation QA. Aggregates machine-readable results into one report.

Outputs: qa/qa_report.json, qa/QA_SUMMARY.md
Does NOT replace human viewing: contact sheet + keyframes are retained separately.
"""
from __future__ import annotations

import json
import subprocess
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
V = HERE / "validation"
R = HERE / "renders"


def load(name: str, default=None):
    p = V / name
    if not p.exists():
        return default
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return default


def probe_video(path: Path) -> dict:
    if not path.exists():
        return {"exists": False}
    cmd = ["ffprobe", "-v", "error", "-select_streams", "v:0",
           "-show_entries", "stream=width,height,nb_frames,r_frame_rate,duration",
           "-of", "json", str(path)]
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        d = json.loads(out.stdout)
        s = d.get("streams", [{}])[0]
        return {"exists": True, "width": int(s.get("width", 0)),
                "height": int(s.get("height", 0)),
                "nb_frames": int(s.get("nb_frames", 0)),
                "r_frame_rate": s.get("r_frame_rate", ""),
                "duration": s.get("duration", ""), "bytes": path.stat().st_size}
    except Exception as exc:  # noqa: BLE001 - QA must record failure, not crash
        return {"exists": True, "error": str(exc)}


def add(rows, group, name, verdict, detail=""):
    rows.append({"group": group, "name": name, "verdict": verdict, "detail": str(detail)})


def main() -> None:
    rows = []
    browser = load("3d_determinism_results.json", {})
    indep = load("independent_process_results.json", {})
    coord = load("coordinate_adapter_results.json", {})

    # --- mechanical structure (from in-browser geometry report + registry) ---
    g = {}
    for c in browser.get("checks", []):
        if c["name"] == "geometry_real_slots":
            try:
                g = json.loads(c["detail"])
            except json.JSONDecodeError:
                pass
    add(rows, "structure", "required_object_count", "PASS" if
        any(c["name"] == "geometry_object_count" and c["verdict"] == "PASS"
            for c in browser.get("checks", [])) else "FAIL", "7 registered objects")
    add(rows, "structure", "real_slot_geometry", "PASS" if
        g.get("slots_have_real_depth") and
        g.get("slot_bottom_count") == g.get("expected_slot_bottom_count") else "FAIL",
        json.dumps({k: g.get(k) for k in ("profile_point_count", "slot_bottom_count",
                                          "expected_slot_bottom_count", "min_radius_m",
                                          "max_radius_m")}, ensure_ascii=False))
    add(rows, "structure", "rotation_center_at_wheel_center", "PASS" if
        abs(g.get("wheel_center_m", [0])[0] - g.get("center_distance_m", -1)) < 1e-9 else
        ("SKIPPED" if not g else "FAIL"), "wheel local origin = wheel center")

    # --- kinematics / determinism ---
    wanted = ["geometry_real_slots", "144_sequential_unique_states",
              "transform_matches_frame_state", "20_random_access_matches_sequential",
              "10_repeat_access_identical", "dwell_output_stationary_within_cycle",
              "static_parts_never_move", "input_output_relation",
              "camera_independent_of_mechanism", "matrix_world_finite"]
    by_name = {c["name"]: c for c in browser.get("checks", [])}
    for name in wanted:
        c = by_name.get(name)
        add(rows, "motion_3d", name,
            "PASS" if c and c["verdict"] == "PASS" else ("SKIPPED" if not c else "FAIL"),
            c.get("detail", "") if c else "no browser result")
    add(rows, "motion_3d", "independent_browser_processes", "PASS" if
        indep.get("identical") == indep.get("frames") and indep.get("frames", 0) >= 10
        else ("SKIPPED" if not indep else "FAIL"),
        f"{indep.get('identical', '?')}/{indep.get('frames', '?')} identical")
    add(rows, "motion_3d", "coordinate_adapter_unit_tests", "PASS" if
        coord.get("pass") == coord.get("total") else ("SKIPPED" if not coord else "FAIL"),
        f"{coord.get('pass', '?')}/{coord.get('total', '?')}")

    # --- rendering ---
    video = probe_video(R / "geneva_3d_6s.mp4")
    add(rows, "render", "video_exists", "PASS" if video.get("exists") else "FAIL",
        json.dumps(video, ensure_ascii=False))
    add(rows, "render", "resolution_1280x720", "PASS" if
        (video.get("width"), video.get("height")) == (1280, 720) else "FAIL",
        f"{video.get('width')}x{video.get('height')}")
    add(rows, "render", "fps_24", "PASS" if video.get("r_frame_rate") in ("24/1", "24") else "FAIL",
        video.get("r_frame_rate", ""))
    add(rows, "render", "frame_count_144", "PASS" if video.get("nb_frames") == 144 else "FAIL",
        video.get("nb_frames", ""))
    frames_dir = R / "frames"
    nframes = len(list(frames_dir.glob("frame_*.png"))) if frames_dir.exists() else 0
    add(rows, "render", "rendered_frame_sequence", "PASS" if nframes >= 144 else
        ("SKIPPED" if nframes == 0 else "FAIL"), f"{nframes} PNG")
    pick_frames = [0, 12, 24, 48, 72, 96, 120, 143]
    kf = [frames_dir / f"frame_{f:04d}.png" for f in pick_frames]
    missing = [str(p.name) for p in kf if not p.exists() or p.stat().st_size < 10000]
    add(rows, "render", "keyframes_present", "PASS" if not missing else "FAIL",
        "all 8 present" if not missing else "missing " + ",".join(missing))
    add(rows, "render", "contact_sheet", "PASS" if
        (R / "contact_sheet.png").exists() else "FAIL", str(R / "contact_sheet.png"))
    views = ["front", "side", "iso"]
    missing_views = [v for v in views if not (R / "views" / f"{v}_frame0048.png").exists()]
    add(rows, "render", "three_check_views", "PASS" if not missing_views else "FAIL",
        "front/side/iso" if not missing_views else "missing " + ",".join(missing_views))

    pass_n = sum(1 for r in rows if r["verdict"] == "PASS")
    fail_n = sum(1 for r in rows if r["verdict"] == "FAIL")
    skip_n = sum(1 for r in rows if r["verdict"] == "SKIPPED")
    report = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "stage": 11, "total": len(rows), "pass": pass_n, "fail": fail_n, "skipped": skip_n,
        "note": "Automated QA does not replace human viewing. See MANUAL_VISUAL_REVIEW.md and contact_sheet.png.",
        "rows": rows, "video_probe": video,
    }
    (HERE / "qa" / "qa_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    lines = [
        "# Stage 11 · 三维机械动画自动 QA",
        "",
        f"- 生成时间：{report['generated_at']}",
        f"- 检查总数：{len(rows)} ｜ PASS {pass_n} ｜ FAIL {fail_n} ｜ SKIPPED {skip_n}",
        "- 自动 QA 不能替代人工观看；见 `MANUAL_VISUAL_REVIEW.md` 与 `renders/contact_sheet.png`。",
        "",
        "| 分组 | 检查 | 结果 | 说明 |",
        "|---|---|---|---|",
    ]
    for r in rows:
        detail = r["detail"].replace("|", "\\|")
        if len(detail) > 100:
            detail = detail[:100] + "…"
        lines.append(f"| {r['group']} | {r['name']} | {r['verdict']} | {detail} |")
    lines.append("")
    (HERE / "qa" / "QA_SUMMARY.md").write_text("\n".join(lines), encoding="utf-8")
    print(json.dumps({"total": len(rows), "pass": pass_n, "fail": fail_n,
                      "skipped": skip_n}, ensure_ascii=False))


if __name__ == "__main__":
    main()
