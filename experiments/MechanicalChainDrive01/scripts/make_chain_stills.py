"""Build stills and contact sheet from rendered chain frames."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
FRAMES = ROOT / "frames" / "variant_B"
STILLS = ROOT / "renders" / "stills"
STILLS.mkdir(parents=True, exist_ok=True)

FRAME_SET = [1, 13, 25, 37, 49, 73, 96]
for f in FRAME_SET:
    src = FRAMES / f"chain_{f:04d}.png"
    dst = STILLS / f"chain_B_f{f:03d}.png"
    dst.write_bytes(src.read_bytes())

sheet_frames = [1, 13, 25, 37, 49]
thumbs = [Image.open(FRAMES / f"chain_{f:04d}.png").convert("RGB") for f in sheet_frames]
w, h = thumbs[0].size
cols, rows = 2, 3
sheet = Image.new("RGB", (cols * w, rows * h), (245, 246, 248))
draw = ImageDraw.Draw(sheet)
for idx, (f, im) in enumerate(zip(sheet_frames, thumbs)):
    c, r = idx % cols, idx // cols
    sheet.paste(im, (c * w, r * h))
    draw.rectangle([c * w + 8, r * h + 8, c * w + 260, r * h + 42], fill=(255, 255, 255))
    draw.text((c * w + 18, r * h + 18), f"frame {f:03d} / t={(f-1)/24:.3f}s", fill=(20, 20, 20))
sheet.save(ROOT / "renders" / "chain_B_contact_sheet.png")
print("CONTACT_SHEET_OK")
