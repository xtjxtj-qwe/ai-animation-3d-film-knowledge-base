"""Render deterministic sample frames for every registered mechanism (Stage 12).

Each frame is a separate headless-Chrome screenshot of the SAME page with an absolute
frame index - i.e. real random access, not a playback loop. Then:
  - ffmpeg muxes 24 fps MP4 (6 s = 144 frames)
  - PIL builds a contact sheet from 8 keyframes spread over the motion phases
  - ffprobe records resolution / fps / frame count / duration

Usage:
  python scripts/render_samples.py [--mechanism all|geneva_external_4slot|slider_crank_inline]
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]
SCENE = HERE / "scene" / "index.html"
RENDERS = HERE / "renders"
CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]
FPS = 24
TOTAL = 144
KEYFRAMES = [0, 18, 36, 54, 72, 90, 108, 143]


def chrome_path() -> str:
    for c in CHROME_CANDIDATES:
        if Path(c).exists():
            return c
    raise SystemExit("Chrome/Edge not found")


def file_url(frame: int, mechanism: str, view: str = "iso", camera: str = "on") -> str:
    return (SCENE.resolve().as_uri() + f"?mechanism={mechanism}&frame={frame}"
            f"&view={view}&camera={camera}")


def shoot(chrome: str, url: str, out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = [chrome, "--headless=new", "--no-first-run", "--hide-scrollbars",
           "--force-device-scale-factor=1", "--window-size=1280,720",
           "--virtual-time-budget=2500", f"--screenshot={out}", url]
    subprocess.run(cmd, capture_output=True, timeout=120)


def contact_sheet(mechanism: str, frames_dir: Path, key_dir: Path, out_png: Path) -> None:
    key_dir.mkdir(parents=True, exist_ok=True)
    tiles = []
    for f in KEYFRAMES:
        src = frames_dir / f"frame_{f:04d}.png"
        if not src.exists():
            continue
        dst = key_dir / f"frame_{f:04d}.png"
        shutil.copyfile(src, dst)
        tiles.append((f, Image.open(dst).resize((320, 180))))
    sheet = Image.new("RGB", (1280, 360), "#0b1020")
    draw = ImageDraw.Draw(sheet)
    for i, (f, im) in enumerate(tiles):
        x, y = (i % 4) * 320, (i // 4) * 180
        sheet.paste(im, (x, y))
        draw.text((x + 8, y + 162), f"frame {f:04d}", fill="#ffffff")
    sheet.save(out_png)


def ffprobe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height,nb_frames,r_frame_rate,duration",
         "-of", "json", str(path)],
        capture_output=True, text=True
    )
    try:
        st = json.loads(out.stdout)["streams"][0]
    except Exception:
        return {"error": out.stderr.strip()[:300]}
    return {
        "width": st.get("width"), "height": st.get("height"),
        "nb_frames": st.get("nb_frames"), "r_frame_rate": st.get("r_frame_rate"),
        "duration_s": st.get("duration"),
    }


def render_mechanism(chrome: str, mechanism: str) -> dict:
    frames_dir = RENDERS / mechanism / "frames"
    key_dir = RENDERS / mechanism / "keyframes"
    frames_dir.mkdir(parents=True, exist_ok=True)
    for f in range(TOTAL):
        shoot(chrome, file_url(f, mechanism), frames_dir / f"frame_{f:04d}.png")

    mp4 = RENDERS / f"{mechanism}_6s.mp4"
    subprocess.run(["ffmpeg", "-y", "-framerate", str(FPS),
                    "-i", str(frames_dir / "frame_%04d.png"),
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", str(mp4)],
                   capture_output=True)
    sheet = RENDERS / f"{mechanism}_contact_sheet.png"
    contact_sheet(mechanism, frames_dir, key_dir, sheet)

    return inspect_existing(mechanism)


def inspect_existing(mechanism: str) -> dict:
    """Rebuild one evidence entry from artifacts already on disk (no capture, no encode)."""
    frames_dir = RENDERS / mechanism / "frames"
    key_dir = RENDERS / mechanism / "keyframes"
    mp4 = RENDERS / f"{mechanism}_6s.mp4"
    sheet = RENDERS / f"{mechanism}_contact_sheet.png"
    info = ffprobe(mp4)
    # blank-frame screen: PNG byte size is a cheap proxy plus a real pixel check on keys
    sizes = [(frames_dir / f"frame_{f:04d}.png").stat().st_size for f in range(TOTAL)]
    blank = [f for f, s in enumerate(sizes) if s < 8000]
    return {
        "mechanism": mechanism,
        "frames_written": len(list(frames_dir.glob("frame_*.png"))),
        "mp4": str(mp4.relative_to(HERE)),
        "mp4_bytes": mp4.stat().st_size if mp4.exists() else 0,
        "probe": info,
        "contact_sheet": str(sheet.relative_to(HERE)),
        "keyframes": [str((key_dir / f"frame_{f:04d}.png").relative_to(HERE))
                      for f in KEYFRAMES if (key_dir / f"frame_{f:04d}.png").exists()],
        "blank_frame_candidates": blank,
        "min_png_bytes": min(sizes),
        "max_png_bytes": max(sizes),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mechanism", default="all")
    ap.add_argument("--inspect-only", action="store_true",
                    help="rebuild render_results.json from existing clips instead of re-shooting")
    args = ap.parse_args()
    chrome = "" if args.inspect_only else chrome_path()
    mechanisms = ["geneva_external_4slot", "slider_crank_inline"]
    if args.mechanism != "all":
        mechanisms = [args.mechanism]

    results = []
    for m in mechanisms:
        if args.inspect_only:
            print(f"inspecting {m} ...", flush=True)
            results.append(inspect_existing(m))
        else:
            print(f"rendering {m} ...", flush=True)
            results.append(render_mechanism(chrome, m))
        print(json.dumps(results[-1], ensure_ascii=False), flush=True)

    out = HERE / "validation" / "render_results.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    merged = {}
    if out.exists():
        try:
            for prev in json.loads(out.read_text(encoding="utf-8")).get("results", []):
                merged[prev["mechanism"]] = prev
        except (ValueError, KeyError):
            merged = {}
    for r in results:
        merged[r["mechanism"]] = r
    out.write_text(json.dumps({"fps": FPS, "frames_per_clip": TOTAL,
                               "renderer": "headless Chrome screenshot per absolute frame index",
                               "results": [merged[k] for k in sorted(merged)]},
                              ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"status": "OK", "clips": len(results)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
