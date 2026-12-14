"""Build a 2x3 contact sheet from the screw keyframe stills."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
STILLS = ROOT / "renders" / "stills"
FRAMES = ["screw_f001.png", "screw_f025.png", "screw_f049.png",
          "screw_f073.png", "screw_f096.png"]


def main() -> None:
    thumbs = [Image.open(STILLS / name).convert("RGB") for name in FRAMES]
    w = 320
    h = 320
    cols, rows = 2, 3
    sheet = Image.new("RGB", (cols * w, rows * (h + 24)), (20, 20, 24))
    draw = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(zip(FRAMES, thumbs)):
        x = (i % cols) * w
        y = (i // cols) * (h + 24)
        sheet.paste(im.resize((w, h)), (x, y + 24))
        draw.text((x + 8, y + 5), name.replace(".png", ""), fill=(230, 230, 230))
    out = ROOT / "renders" / "screw_B_contact_sheet.png"
    sheet.save(out)
    print(out)


if __name__ == "__main__":
    main()
