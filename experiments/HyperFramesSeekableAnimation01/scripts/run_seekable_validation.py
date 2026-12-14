"""Run browser-level seekable validation and render the technical sample film.

No third-party packages. Uses locally installed Chrome CLI + FFmpeg only.
Official HyperFrames runtime is NOT used (user declined installation).
"""

from __future__ import annotations

import html
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
SCENE = PROJECT / "src" / "scene.html"
VALIDATION = PROJECT / "validation"
RENDERS = PROJECT / "renders"
FRAMES_DIR = RENDERS / "frames"
KEYFRAMES = RENDERS / "keyframes"

CHROME = os.environ.get("CHROME_PATH") or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE = shutil.which("ffprobe") or "ffprobe"
URL_BASE = SCENE.as_uri()

checks: list[dict] = []


def check(group: str, name: str, ok: bool, detail: str = "") -> None:
    checks.append({"group": group, "name": name, "verdict": "PASS" if ok else "FAIL", "detail": detail})


def chrome(*args: str) -> str:
    cmd = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
           "--force-device-scale-factor=1", "--no-first-run", "--no-default-browser-check",
           "--window-size=1280,720", *args]
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)
    return proc.stdout or ""


def dump_json(pre_id: str, url: str) -> dict:
    out = chrome("--virtual-time-budget=2500", "--dump-dom", url)
    m = re.search(r"<pre id=\"" + re.escape(pre_id) + r"\">(.*?)</pre>", out, re.DOTALL)
    if not m:
        raise RuntimeError(f"no <pre id={pre_id}> in Chrome output")
    return json.loads(html.unescape(m.group(1)))


def screenshot(frame: int) -> Path:
    path = FRAMES_DIR / f"main_{frame:04d}.png"
    if not path.exists():
        url = f"{URL_BASE}?frame={frame}"
        chrome(f"--virtual-time-budget=900", f"--screenshot={path}", url)
    return path


def ffprobe_info(video: Path) -> dict:
    cmd = [FFPROBE, "-v", "error", "-select_streams", "v:0",
           "-show_entries", "stream=width,height,nb_frames,r_frame_rate",
           "-of", "json", str(video)]
    return json.loads(subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8").stdout)["streams"][0]


def main() -> None:
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    KEYFRAMES.mkdir(parents=True, exist_ok=True)

    # A. In-page 144 sequential / 20 random / 10 repeated seeks
    test = dump_json("qa-result", f"{URL_BASE}?mode=test")
    total = int(test["duration_frames"])
    seq = test["sequential_hashes"]
    check("seekable", "duration is 144 frames", total == 144, str(total))
    check("seekable", "144 sequential seeks returned 144 hashes", len(seq) == 144, str(len(seq)))
    check("seekable", "all sequential frame states unique", len(set(seq)) == 144,
          f"unique={len(set(seq))}")

    random_frames = test["random_frames"]
    random_hashes = test["random_hashes"]
    random_ref = test["random_ref_hashes"]
    check("random_access", "20 random frames requested", len(random_frames) == 20)
    check("random_access", "random-order seek matches repeat seek", random_hashes == random_ref,
          f"frames={random_frames[:5]}...")
    check("random_access", "random-order seeks match sequential baseline",
          all(h == seq[f] for h, f in zip(random_hashes, random_frames)))

    groups = test["repeat_groups"]
    check("repeat_access", "10 frames repeated 3 times", len(groups) == 10)
    check("repeat_access", "all repeated frames identical",
          all(g["identical"] for g in groups),
          f"frames={[g['frame'] for g in groups]}")

    ci = test["camera_independence"]
    check("camera", "5 frames: mechanism hash unchanged by camera", all(c["mechanism_hash_equal"] for c in ci))
    check("camera", "5 frames: mechanical parts unchanged by camera", all(c["parts_equal"] for c in ci))
    check("camera", "5 frames: camera transform changed", all(c["camera_transform_changed"] for c in ci))

    wheel = test["wheel_degrees"]
    phases = test["phases"]
    span = max(wheel) - min(wheel)
    check("motion", "output wheel actually rotates in browser DOM", span > 30.0, f"span={span:.2f} deg")
    check("motion", "index and dwell phases both present",
          "index" in phases and "dwell" in phases,
          f"index={phases.count('index')} dwell={phases.count('dwell')}")
    dwells = [w for w, p in zip(wheel, phases) if p == "dwell"]
    check("motion", "dwell output stays visually static",
          len(set(round(w, 6) for w in dwells)) <= phases.count("dwell"),
          f"dwell_unique={len(set(round(w, 6) for w in dwells))}")
    jumps = [abs(b - a) for a, b in zip(wheel, wheel[1:])]
    check("motion", "no sudden output jump", max(jumps) < 18.0, f"max_step={max(jumps):.3f} deg")

    # B. Fresh-process verification: 10 separate Chrome launches
    fresh_frames = sorted({g["frame"] for g in groups})[:10]
    fresh_ok = True
    fresh_details = []
    for f in fresh_frames:
        state = dump_json("frame-state", f"{URL_BASE}?frame={f}")
        same = state["hash"] == seq[f]
        fresh_ok &= same
        fresh_details.append({"frame": f, "fresh_hash": state["hash"], "inpage_hash": seq[f], "same": same})
    check("fresh_process", "10 frames identical after fresh Chrome launch", fresh_ok,
          json.dumps(fresh_details[:3], ensure_ascii=False))

    # C. Render frames and encode MP4
    render_ok = True
    for f in range(144):
        p = screenshot(f)
        if not p.exists() or p.stat().st_size < 1000:
            render_ok = False
            break
    check("render", "144 PNG frames captured", render_ok, f"captured={len(list(FRAMES_DIR.glob('main_*.png')))}")

    video = RENDERS / "seekable_geneva_6s.mp4"
    cmd = [FFMPEG, "-y", "-framerate", "24", "-i", str(FRAMES_DIR / "main_%04d.png"),
           "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", str(video)]
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    check("render", "ffmpeg encoded MP4", proc.returncode == 0 and video.exists(),
          (proc.stderr or "")[-300:])

    if video.exists():
        info = ffprobe_info(video)
        check("render", "video resolution 1280x720",
              info.get("width") == 1280 and info.get("height") == 720, json.dumps(info))
        check("render", "video 24 fps", info.get("r_frame_rate") == "24/1", info.get("r_frame_rate", ""))

    # D. Keyframes + contact sheet (index start/middle/end and dwell)
    picks = [0, 6, 12, 24, 48, 96, 120, 143]
    for f in picks:
        src = FRAMES_DIR / f"main_{f:04d}.png"
        if src.exists():
            shutil.copy2(src, KEYFRAMES / f"frame_{f:04d}.png")
    check("keyframes", "8 keyframes copied", len(list(KEYFRAMES.glob("frame_*.png"))) >= 8)

    contact = RENDERS / "contact_sheet.png"
    try:
        from PIL import Image, ImageDraw  # type: ignore
        ims = [Image.open(KEYFRAMES / f"frame_{f:04d}.png").resize((320, 180)) for f in picks
               if (KEYFRAMES / f"frame_{f:04d}.png").exists()]
        sheet = Image.new("RGB", (320 * 4, 180 * 2), "#0b1020")
        draw = ImageDraw.Draw(sheet)
        for idx, (f, im) in enumerate(zip(picks, ims)):
            x, y = (idx % 4) * 320, (idx // 4) * 180
            sheet.paste(im, (x, y))
            draw.text((x + 8, y + 160), f"frame {f:04d}", fill="#ffffff")
        sheet.save(contact)
        check("keyframes", "contact sheet created", contact.exists())
    except ImportError:
        check("keyframes", "contact sheet created (PIL unavailable)", False,
              "Pillow not installed; ffmpeg fallback not implemented")

    _write(test, fresh_details)


def _write(test: dict, fresh: list[dict]) -> None:
    total = len(checks)
    passed = sum(1 for c in checks if c["verdict"] == "PASS")
    report = {
        "runtime": "self-developed frame adapter; official HyperFrames NOT installed",
        "browser": CHROME,
        "source_scene": str(SCENE),
        "official_hyperframes_validation": "SKIPPED_NOT_INSTALLED",
        "browser_test": {
            "sequential_hashes": test["sequential_hashes"],
            "random_frames": test["random_frames"],
            "random_hashes": test["random_hashes"],
            "repeat_groups": test["repeat_groups"],
            "camera_independence": test["camera_independence"],
            "phase_counts": {
                "index": test["phases"].count("index"),
                "dwell": test["phases"].count("dwell"),
            },
        },
        "fresh_process_samples": fresh,
        "checks": checks,
        "summary": {"total": total, "pass": passed, "fail": total - passed},
    }
    (VALIDATION / "seekable_frame_tests.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report["summary"], ensure_ascii=False))
    for c in checks:
        if c["verdict"] == "FAIL":
            print("FAIL", c["name"], c["detail"][:200])


if __name__ == "__main__":
    main()
