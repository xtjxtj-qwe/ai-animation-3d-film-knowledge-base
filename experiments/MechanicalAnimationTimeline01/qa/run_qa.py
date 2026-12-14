"""Stage 10 mechanical animation QA entry point.

Combines deterministic frame tests, browser seek tests, catalog tests and render checks.
Outputs qa_report.json (machine readable) and QA_SUMMARY.md (human readable).
Automatic QA does NOT replace manual viewing: a contact sheet must be delivered.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
KB_ROOT = PROJECT.parents[1]
TIMELINE = KB_ROOT / "experiments" / "MechanicalAnimationTimeline01"
SEEKABLE = KB_ROOT / "experiments" / "HyperFramesSeekableAnimation01"

FFPROBE = shutil.which("ffprobe") or "ffprobe"
VIDEO = SEEKABLE / "renders" / "seekable_geneva_6s.mp4"
KEYFRAMES = SEEKABLE / "renders" / "keyframes"
CONTACT = SEEKABLE / "renders" / "contact_sheet.png"

checks: list[dict] = []


def add(category: str, check_id: str, verdict: str, detail: str = "", source: str = "") -> None:
    checks.append({"category": category, "id": check_id, "verdict": verdict,
                   "detail": detail, "source": source})


def load_json(path: Path) -> dict | None:
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> None:
    # 1. mechanical + frame determinism
    fr = load_json(TIMELINE / "validation" / "frame_interface_test_results.json")
    if fr is None:
        add("frame", "FRAME_TESTS_EXIST", "FAIL", "missing results")
    else:
        for c in fr["tests"]:
            add("frame", "FRAME_" + c["name"].replace(" ", "_").upper(), c["verdict"],
                c.get("detail", ""), "frame_interface_test_results.json")

    # 2. browser seekable tests
    sk = load_json(SEEKABLE / "validation" / "seekable_frame_tests.json")
    if sk is None:
        add("timeline", "SEEK_TESTS_EXIST", "FAIL", "missing results")
    else:
        for c in sk["checks"]:
            category = c["name"].split("_")[0]
            cat = {"seekable": "timeline", "random": "timeline", "repeat": "timeline",
                   "camera": "motion", "motion": "motion", "render": "render",
                   "keyframes": "render", "fresh": "timeline"}.get(category, category)
            add(cat, "BROWSER_" + c["name"].replace(" ", "_").upper(), c["verdict"],
                c.get("detail", ""), "seekable_frame_tests.json")
        add("scope", "OFFICIAL_HYPERFRAMES_RUNTIME", "SKIPPED",
            "user declined installation; self-developed adapter only")

    # 3. catalog
    cat = load_json(TIMELINE / "validation" / "catalog_test_results.json")
    if cat is None:
        add("catalog", "CATALOG_TESTS_EXIST", "FAIL", "missing results")
    else:
        for c in cat["checks"]:
            add("catalog", "CATALOG_" + c["name"].replace(" ", "_").upper(), c["verdict"],
                c.get("detail", ""), "catalog_test_results.json")

    # 4. render checks
    add("render", "VIDEO_EXISTS", "PASS" if VIDEO.exists() else "FAIL", str(VIDEO))
    if VIDEO.exists():
        cmd = [FFPROBE, "-v", "error", "-select_streams", "v:0",
               "-show_entries", "stream=width,height,r_frame_rate,nb_frames,duration",
               "-of", "json", str(VIDEO)]
        try:
            info = json.loads(subprocess.run(cmd, capture_output=True, text=True,
                                             encoding="utf-8").stdout)["streams"][0]
        except Exception as exc:  # noqa: BLE001
            info = {}
            add("render", "VIDEO_READABLE", "FAIL", str(exc))
        else:
            add("render", "VIDEO_READABLE", "PASS")
            add("render", "RESOLUTION_1280x720",
                "PASS" if (info.get("width"), info.get("height")) == (1280, 720) else "FAIL",
                f"{info.get('width')}x{info.get('height')}")
            add("render", "FPS_24", "PASS" if info.get("r_frame_rate") == "24/1" else "FAIL",
                str(info.get("r_frame_rate")))
            add("render", "FRAME_COUNT_144", "PASS" if info.get("nb_frames") == "144" else "FAIL",
                str(info.get("nb_frames")))
            dur = float(info.get("duration", 0))
            add("render", "DURATION_6S", "PASS" if abs(dur - 6.0) < 0.1 else "FAIL", f"{dur:.3f}s")

    # blank / failed frames: sample 12 keyframes, require variance and non-black
    try:
        from PIL import Image, ImageStat  # type: ignore
        samples = sorted(KEYFRAMES.glob("frame_*.png")) if KEYFRAMES.exists() else []
        bad = []
        for p in samples:
            im = Image.open(p).convert("RGB")
            stat = ImageStat.Stat(im)
            if max(stat.stddev) < 3 or sum(stat.mean) / 3 < 5:
                bad.append(p.name)
        add("render", "NO_BLANK_KEYFRAMES", "PASS" if samples and not bad else "FAIL",
            f"checked={len(samples)} bad={bad}")
    except ImportError:
        add("render", "NO_BLANK_KEYFRAMES", "SKIPPED", "Pillow unavailable")

    add("render", "CONTACT_SHEET", "PASS" if CONTACT.exists() else "FAIL", str(CONTACT))
    add("scope", "MANUAL_VIEW_REQUIRED", "SKIPPED",
        "automatic QA cannot replace human watching; contact sheet must be reviewed")

    _write()


def _write() -> None:
    total = len(checks)
    passed = sum(1 for c in checks if c["verdict"] == "PASS")
    failed = sum(1 for c in checks if c["verdict"] == "FAIL")
    skipped = sum(1 for c in checks if c["verdict"] == "SKIPPED")
    report = {
        "artifact": "qa_report.json",
        "phase": "Stage 10 mechanical animation QA",
        "official_hyperframes_commands": "NOT_RUN (not installed by user decision)",
        "manual_review": "REQUIRED",
        "checks": checks,
        "summary": {"total": total, "pass": passed, "fail": failed, "skipped": skipped},
    }
    (HERE / "qa_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    lines = [
        "# Stage 10 机械动画自动 QA 摘要",
        "",
        f"- 总计 {total} / PASS {passed} / FAIL {failed} / SKIPPED {skipped}",
        "- 官方 HyperFrames `lint/check/snapshot/render`：**未运行**（用户决定不安装）",
        "- 自动 QA 不替代人工观看；须查看关键帧联系表。",
        "",
        "| category | id | verdict | detail |",
        "|---|---|---|---|",
    ]
    for c in checks:
        detail = c["detail"].replace("|", "/")[:120]
        lines.append(f"| {c['category']} | {c['id']} | {c['verdict']} | {detail} |")
    (HERE / "QA_SUMMARY.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps(report["summary"], ensure_ascii=False))
    for c in checks:
        if c["verdict"] == "FAIL":
            print("FAIL", c["id"], c["detail"][:160])


if __name__ == "__main__":
    main()
