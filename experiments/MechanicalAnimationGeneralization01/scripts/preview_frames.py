"""Quick single-frame previewer (Stage 12 working tool, not a deliverable renderer).

Shoots a handful of ABSOLUTE frame indices straight from scene/index.html so camera
framing can be judged in seconds instead of re-rendering all 144 frames.

Usage:
  python scripts/preview_frames.py --mechanism slider_crank_inline --frames 0,36,72,143
"""
from __future__ import annotations

import argparse
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parents[1]
SCENE = HERE / "scene" / "index.html"
CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]


def chrome_path() -> str:
    for c in CHROME_CANDIDATES:
        if Path(c).exists():
            return c
    raise SystemExit("Chrome/Edge not found")


def shoot(chrome: str, url: str, out: Path) -> None:
    cmd = [chrome, "--headless=new", "--no-first-run", "--hide-scrollbars",
           "--force-device-scale-factor=1", "--window-size=1280,720",
           "--virtual-time-budget=2500", f"--screenshot={out}", url]
    subprocess.run(cmd, capture_output=True, timeout=120)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mechanism", required=True)
    ap.add_argument("--frames", default="0,36,72,143")
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    frames = [int(v) for v in args.frames.split(",") if v.strip()]
    out = Path(args.out) if args.out else HERE / "renders" / f"_preview_{args.mechanism}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    chrome = chrome_path()

    tiles = []
    with tempfile.TemporaryDirectory() as td:
        for f in frames:
            url = SCENE.resolve().as_uri() + f"?mechanism={args.mechanism}&frame={f}&camera=on"
            png = Path(td) / f"f{f:04d}.png"
            shoot(chrome, url, png)
            if png.exists():
                tiles.append((f, Image.open(png).convert("RGB").resize((480, 270))))

    if not tiles:
        raise SystemExit("no frames captured")
    cols = 2
    rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 480, rows * 270), "#0b1020")
    for i, (_f, im) in enumerate(tiles):
        sheet.paste(im, ((i % cols) * 480, (i // cols) * 270))
    sheet.save(out)
    print(f"{out} frames={[f for f, _ in tiles]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
