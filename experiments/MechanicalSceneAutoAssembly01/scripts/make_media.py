"""合成交付媒体：8 s MP4（主镜头 + 右下特写画中画）与关键帧接触表。

用法（在本目录的上级，即 MechanicalSceneAutoAssembly01/ 下执行）：
    python scripts/make_media.py

依赖：ffmpeg（PATH 中可用）、Pillow。
输入：renders/main_0001..0192.png（1280x720）、renders/detail_0001..0192.png（640x360）
输出：renders/MechanicalSceneAutoAssembly01_8s.mp4、renders/contact_sheet.png
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

STAGE = Path(__file__).resolve().parents[1]
RENDERS = STAGE / "renders"
MP4 = RENDERS / "MechanicalSceneAutoAssembly01_8s.mp4"
SHEET = RENDERS / "contact_sheet.png"
FPS = 24


def make_mp4() -> None:
    if not (RENDERS / "main_0001.png").exists():
        sys.exit("renders/main_0001.png 不存在，先跑 scripts/build_scene.py -- --render --detail")
    cmd = [
        "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
        "-framerate", str(FPS), "-i", str(RENDERS / "main_%04d.png"),
        "-framerate", str(FPS), "-i", str(RENDERS / "detail_%04d.png"),
        "-filter_complex",
        "[1:v]scale=384:216,pad=392:224:4:4:color=0x202020[dt];"
        "[0:v][dt]overlay=W-w-24:H-h-24:format=auto,format=yuv420p[v]",
        "-map", "[v]", "-r", str(FPS), "-c:v", "libx264", "-crf", "20",
        "-preset", "medium", "-movflags", "+faststart", str(MP4),
    ]
    print(" ".join(cmd))
    subprocess.run(cmd, check=True)
    print(f"wrote {MP4.name}  {MP4.stat().st_size / 1e6:.2f} MB")


def make_contact_sheet() -> None:
    # 一个 3 s 周期内的 12 个代表帧，覆盖 夹紧/推料/退回/松开/分度/流转
    frames = [1, 8, 15, 22, 30, 38, 46, 54, 62, 70, 78, 86]
    cols, tw, th = 4, 400, 225
    rows = (len(frames) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw, rows * (th + 22)), (28, 30, 34))
    draw = ImageDraw.Draw(sheet)
    for i, f in enumerate(frames):
        src = RENDERS / f"main_{f:04d}.png"
        if not src.exists():
            continue
        im = Image.open(src).convert("RGB").resize((tw, th), Image.LANCZOS)
        x, y = (i % cols) * tw, (i // cols) * (th + 22)
        sheet.paste(im, (x, y))
        draw.text((x + 6, y + th + 5), f"frame {f:03d}   t={(f - 1) / FPS:.2f}s",
                  fill=(235, 235, 235))
    sheet.save(SHEET)
    print(f"wrote {SHEET.name}  {sheet.size[0]}x{sheet.size[1]}")


if __name__ == "__main__":
    make_mp4()
    make_contact_sheet()