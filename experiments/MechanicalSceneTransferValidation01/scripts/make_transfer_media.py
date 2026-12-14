"""Stage-07 task 4: 9 s MP4（主镜头 + 右下特写画中画）与关键帧接触表。

用法（在 MechanicalSceneTransferValidation01/ 下执行）：
    python scripts/make_transfer_media.py

依赖：ffmpeg（PATH 中可用）、Pillow。
输入：renders/main_0001..0216.png（1280x720）、renders/detail_0001..0216.png（640x360）
输出：renders/MechanicalSceneTransferValidation01_9s.mp4、renders/contact_sheet.png

接触表的 12 帧取自**一个完整周期**（2.5 s / 60 帧），不是均匀抽样：
它们落在 transfer / locate / clamp_close / clamp_hold / clamp_open / release 的
边界上，这样读者能在一张图上核对相位顺序。
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

STAGE = Path(__file__).resolve().parents[1]
RENDERS = STAGE / "renders"
MP4 = RENDERS / "MechanicalSceneTransferValidation01_9s.mp4"
SHEET = RENDERS / "contact_sheet.png"
FPS = 24

#: (帧号, 该帧在做什么) - 覆盖周期 0 的 0.000 -> 0.967
SHEET_FRAMES = [
    (1, "cycle 0 start / crank at phase 0"),
    (12, "ram advancing (slow stroke)"),
    (24, "block pushed along the rails"),
    (32, "ram near extreme"),
    (34, "transfer_done: block at work position"),
    (37, "locate + clamp closing"),
    (39, "clamp closed"),
    (43, "ram retracted, clamp still closed"),
    (47, "clamp open / release begins"),
    (51, "block ejected along the exit rails"),
    (56, "magazine drops one pitch"),
    (60, "cycle 1 start"),
]


def make_mp4() -> None:
    if not (RENDERS / "main_0001.png").exists():
        raise SystemExit("renders/main_0001.png missing - run build_scene.py -- --render --detail first")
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
    cols, tw, th = 4, 400, 225
    rows = (len(SHEET_FRAMES) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw, rows * (th + 34)), (28, 30, 34))
    draw = ImageDraw.Draw(sheet)
    for i, (f, note) in enumerate(SHEET_FRAMES):
        src = RENDERS / f"main_{f:04d}.png"
        if not src.exists():
            continue
        im = Image.open(src).convert("RGB").resize((tw, th), Image.LANCZOS)
        x, y = (i % cols) * tw, (i // cols) * (th + 34)
        sheet.paste(im, (x, y))
        draw.text((x + 6, y + th + 5), f"frame {f:03d}   t={(f - 1) / FPS:.2f}s   "
                                      f"cycle phase {((f - 1) / FPS % 2.5) / 2.5:.3f}",
                  fill=(235, 235, 235))
        draw.text((x + 6, y + th + 19), note, fill=(170, 178, 188))
    sheet.save(SHEET)
    print(f"wrote {SHEET.name}  {sheet.size[0]}x{sheet.size[1]}")


if __name__ == "__main__":
    make_mp4()
    make_contact_sheet()
