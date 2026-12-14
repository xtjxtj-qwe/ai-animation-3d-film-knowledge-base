"""Build a 5-frame contact sheet for the differential sample."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
FRAMES = (1, 25, 49, 73, 96)
CELL = (360, 360)


def main() -> None:
    images = []
    for f in FRAMES:
        path = ROOT / "renders" / "frames" / f"diff_{f:04d}.png"
        img = Image.open(path).convert("RGB").resize(CELL)
        draw = ImageDraw.Draw(img)
        draw.rectangle((0, 0, 92, 28), fill=(0, 0, 0))
        draw.text((8, 7), f"f{f:03d}", fill=(255, 255, 255))
        images.append(img)
    sheet = Image.new("RGB", (CELL[0] * len(images), CELL[1]), (20, 20, 24))
    for i, img in enumerate(images):
        sheet.paste(img, (i * CELL[0], 0))
    out = ROOT / "renders" / "differential_contact_sheet.png"
    sheet.save(out)
    print(f"CONTACT_SHEET_OK {out}")


if __name__ == "__main__":
    main()
