import os
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFont

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
FRAMES = os.path.join(BASE, "frames")
DOCS = os.path.join(BASE, "docs")

def font(sz):
    return ImageFont.truetype("C:/Windows/Fonts/arial.ttf", sz)

files = [os.path.join(FRAMES, f"frame_{i:04d}.png") for i in range(1, 241)]
prev = None
rows = []
for i, p in enumerate(files, start=1):
    im = Image.open(p).convert("L").resize((480, 270), Image.LANCZOS)
    a = np.asarray(im, dtype=np.float32)
    if prev is not None:
        d = np.abs(a - prev)
        rows.append({
            "frame": i,
            "time": round((i - 1) / 24.0, 3),
            "mean_abs_diff_8bit": round(float(d.mean()), 2),
            "pct_pixels_gt_8": round(float((d > 8).mean() * 100), 2),
        })
    prev = a

with open(os.path.join(DOCS, "motion_energy.json"), "w", encoding="utf-8") as f:
    json.dump(rows, f, indent=2)

# Plot: mean abs diff over time, with beat regions
W, H = 1600, 650
img = Image.new("RGB", (W, H), (16, 18, 22))
d = ImageDraw.Draw(img)
d.text((28, 20), "MECHANICAL MOTION 01 — frame-to-frame difference (actual 1080p render)", font=font(24), fill=(225, 230, 240))
x0, y0, x1, y1 = 70, 100, 1540, 540
d.rectangle([x0, y0, x1, y1], fill=(24, 27, 33), outline=(50, 56, 66))

# beat regions
regions = [
    (1, 24, "idle"), (24, 48, "warn"), (48, 112, "unlock"),
    (112, 122, "hold"), (122, 196, "door"), (196, 240, "settle"),
]
for a, b, name in regions:
    xa = x0 + (a - 1) / 239.0 * (x1 - x0)
    xb = x0 + (b - 1) / 239.0 * (x1 - x0)
    d.rectangle([xa, y0, xb, y1], outline=(45, 52, 62))
    d.text((xa + 4, y0 + 5), name, font=font(14), fill=(120, 130, 145))

maxv = max(r["mean_abs_diff_8bit"] for r in rows)
for r in rows:
    x = x0 + (r["frame"] - 1) / 239.0 * (x1 - x0)
    y = y1 - (r["mean_abs_diff_8bit"] / maxv) * (y1 - y0 - 20)
    d.line([(x, y1), (x, y)], fill=(80, 150, 210), width=1)

for sec in range(11):
    x = x0 + sec / 10.0 * (x1 - x0)
    d.text((x - 8, y1 + 8), f"{sec}s", font=font(14), fill=(145, 152, 165))
d.text((28, 595), f"Mean abs diff: min {min(r['mean_abs_diff_8bit'] for r in rows):.2f} / max {maxv:.2f} (8-bit). Camera drift alone contributes; peaks are action frames.", font=font(18), fill=(145, 152, 165))
img.save(os.path.join(DOCS, "motion_energy.png"))
print("MOTION_ENERGY", os.path.join(DOCS, "motion_energy.png"))
print("MAX", maxv, "AT", max(rows, key=lambda r: r["mean_abs_diff_8bit"])["frame"])
