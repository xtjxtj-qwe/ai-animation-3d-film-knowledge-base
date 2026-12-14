"""Self-developed frame-by-frame sample for the Stage 13 multi-mechanism station.

Evidence class 2 of 3 (see STAGE13_REPORT.md):
  * NOT the official HyperFrames render (that is renders/official_multi_mechanism_scene_6s.mp4,
    produced by `npx hyperframes render` from official_multi_mechanism_scene/).
  * This script drives the real page in headless Chrome once per ABSOLUTE frame index
    (scene/index.html?frame=N), which is random access, not a playback loop, then:
        ffmpeg  -> 24 fps MP4 (144 frames = 6.000 s, 1280x720)
        PIL     -> contact sheet of 12 key frames spanning the full process cycle
        stills  -> wide / index_closeup / feed_closeup / top at chosen master frames
        ffprobe -> resolution / fps / frame count / duration + blank-frame screen
    Everything is recorded in validation/render_results.json.

Usage:
  python scripts/render_samples.py [--workers 4] [--skip-capture]
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import shutil
import subprocess
import time
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]
SCENE = HERE / "scene" / "index.html"
RENDERS = HERE / "renders"
FRAMES = RENDERS / "multi_mechanism" / "frames"
KEYS = RENDERS / "multi_mechanism" / "keyframes"
STILLS = RENDERS / "stills"
MP4 = RENDERS / "multi_mechanism_scene_6s.mp4"
SHEET = RENDERS / "multi_mechanism_scene_contact_sheet.png"
CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]

FPS = 24
TOTAL = 144
# 12 frames covering: index 1 (start/mid/end), dwell, feed start/contact, retract, index 2 mid,
# dwell, feed 2, index 3 mid -> shows the coordination, not just pretty poses.
KEYFRAMES = [0, 7, 14, 24, 36, 41, 44, 50, 58, 65, 95, 122]
STILL_PLAN = [
    ("wide_master044.png", 44, "wide", "全景：两机构 + 工件 + 互锁状态（送料到达帧 44）"),
    ("wide_index_master007.png", 7, "wide", "全景：第一次分度中段（停歇期外，推料面已退回）"),
    ("index_closeup_master065.png", 65, "index_closeup", "分度特写：第二次分度中段，驱动销入槽"),
    ("feed_closeup_master040.png", 40, "feed_closeup", "送料特写：推料面推工件（FEEDING）"),
    ("top_master065.png", 65, "top", "诊断视图：俯视正交检查布局与间隙"),
]


def chrome_path() -> str:
    for c in CHROME_CANDIDATES:
        if Path(c).exists():
            return c
    raise SystemExit("Chrome/Edge not found")


def file_url(frame: int, view: str, mode: str = "frame") -> str:
    q = {"mode": mode, "frame": str(frame), "view": view, "camera": "view"}
    return SCENE.resolve().as_uri() + "?" + "&".join(f"{k}={v}" for k, v in q.items())


def shoot(chrome: str, url: str, out: Path) -> bool:
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        chrome, "--headless=new", "--disable-gpu-sandbox", "--no-sandbox",
        "--hide-scrollbars", "--enable-unsafe-swiftshader", "--use-gl=angle",
        "--use-angle=swiftshader", "--window-size=1280,720",
        "--force-device-scale-factor=1", "--virtual-time-budget=6000",
        f"--screenshot={out}", url,
    ]
    subprocess.run(cmd, capture_output=True, timeout=120)
    return out.exists() and out.stat().st_size > 0


def contact_sheet(out_png: Path) -> list[int]:
    KEYS.mkdir(parents=True, exist_ok=True)
    tiles = []
    for f in KEYFRAMES:
        src = FRAMES / f"frame_{f:04d}.png"
        if not src.exists():
            continue
        dst = KEYS / f"frame_{f:04d}.png"
        shutil.copyfile(src, dst)
        tiles.append((f, Image.open(dst).convert("RGB").resize((320, 180))))
    cols = 4
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 320, rows * 180), "#0b1020")
    draw = ImageDraw.Draw(sheet)
    for i, (f, im) in enumerate(tiles):
        x, y = (i % cols) * 320, (i // cols) * 180
        sheet.paste(im, (x, y))
        draw.rectangle([x, y + 160, x + 118, y + 180], fill=(8, 14, 28))
        draw.text((x + 6, y + 163), f"master {f:03d}", fill="#ffffff")
    sheet.save(out_png)
    return [f for f, _ in tiles]


def ffprobe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height,nb_frames,r_frame_rate,duration",
         "-of", "json", str(path)],
        capture_output=True, text=True,
    )
    try:
        st = json.loads(out.stdout)["streams"][0]
    except Exception:
        return {"error": out.stderr.strip()[:300]}
    return {
        "width": st.get("width"), "height": st.get("height"),
        "nb_frames": int(st.get("nb_frames", 0) or 0),
        "r_frame_rate": st.get("r_frame_rate"),
        "duration_s": float(st.get("duration", 0) or 0),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--skip-capture", action="store_true")
    args = ap.parse_args()

    chrome = chrome_path()
    FRAMES.mkdir(parents=True, exist_ok=True)
    STILLS.mkdir(parents=True, exist_ok=True)
    t0 = time.time()

    if not args.skip_capture:
        jobs = [(f, file_url(f, "wide"), FRAMES / f"frame_{f:04d}.png") for f in range(TOTAL)]
        with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
            results = list(ex.map(lambda j: (j[0], shoot(chrome, j[1], j[2])), jobs))
        failed = [f for f, ok in results if not ok]
    else:
        failed = [f for f in range(TOTAL) if not (FRAMES / f"frame_{f:04d}.png").exists()]
    capture_s = time.time() - t0

    present = [f for f in range(TOTAL) if (FRAMES / f"frame_{f:04d}.png").exists()]
    sizes = [(FRAMES / f"frame_{f:04d}.png").stat().st_size for f in present]
    blank = [f for f, s in zip(present, sizes) if s < 8000]

    subprocess.run(
        ["ffmpeg", "-y", "-framerate", str(FPS),
         "-i", str(FRAMES / "frame_%04d.png"),
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", str(MP4)],
        capture_output=True,
    )
    sheet_frames = contact_sheet(SHEET)

    # stills (also absolute-frame random access, different camera presets)
    stills = []
    for name, frame, view, note in STILL_PLAN:
        out = STILLS / name
        if not args.skip_capture or not out.exists():
            shoot(chrome, file_url(frame, view), out)
        stills.append({"file": str(out.relative_to(HERE)).replace("\\", "/"),
                       "master_frame": frame, "view": view, "note": note,
                       "bytes": out.stat().st_size if out.exists() else 0})

    info = ffprobe(MP4)
    official = RENDERS / "official_multi_mechanism_scene_6s.mp4"
    result = {
        "generated_by": "scripts/render_samples.py",
        "evidence_class": "self-developed frame-by-frame test render (NOT official HyperFrames)",
        "capture": {
            "engine": "headless Chrome (real WebGL via SwiftShader/ANGLE)",
            "per_frame_process": True,
            "absolute_frame_index": True,
            "frames_requested": TOTAL,
            "frames_captured": len(present),
            "failed": failed,
            "workers": args.workers,
            "capture_seconds": round(capture_s, 2),
            "blank_frames": blank,
            "png_bytes_min": min(sizes) if sizes else 0,
            "png_bytes_max": max(sizes) if sizes else 0,
        },
        "video": {"file": str(MP4.relative_to(HERE)).replace("\\", "/"), "ffprobe": info,
                  "bytes": MP4.stat().st_size, "expected_fps": FPS,
                  "expected_frames": TOTAL, "expected_duration_s": TOTAL / FPS},
        "contact_sheet": {"file": str(SHEET.relative_to(HERE)).replace("\\", "/"),
                          "frames": sheet_frames, "tiles": len(sheet_frames)},
        "stills": stills,
        "official_render": {
            "mp4": str(official.relative_to(HERE)).replace("\\", "/") if official.exists() else None,
            "ffprobe": ffprobe(official) if official.exists() else None,
            "render_log": "validation/official_render_multi_mechanism.log",
            "check_json": "validation/official_check_multi_mechanism.json",
            "note": "produced separately by `npx hyperframes render` on official_multi_mechanism_scene/",
        },
        "derived_frames": {
            "first_index_window": [0, 14],
            "feed_start": 36, "delivered_frame": 44, "retract_start": 46,
            "ready_from": 54, "second_index_window": [58, 72],
            "third_index_window": [116, 129],
            "source": "validation/interlock_results.json + manager.carrier",
        },
    }
    out = HERE / "validation" / "render_results.json"
    out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "frames": len(present), "failed": failed, "blank": blank,
        "mp4": result["video"], "sheet_frames": sheet_frames,
        "stills": [(s["file"], s["bytes"]) for s in stills],
        "capture_seconds": result["capture"]["capture_seconds"],
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
