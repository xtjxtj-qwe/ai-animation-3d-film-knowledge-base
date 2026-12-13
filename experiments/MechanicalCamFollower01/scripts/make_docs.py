import csv
import math
import os
from PIL import Image, ImageDraw, ImageFont

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
DOCS = os.path.join(BASE, "docs")
STILLS = os.path.join(BASE, "renders", "stills")

REG = "C:/Windows/Fonts/arial.ttf"
BOLD = "C:/Windows/Fonts/arialbd.ttf"


def font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else REG, size)


def load_rows(name):
    with open(os.path.join(DOCS, name), newline="", encoding="utf-8") as fp:
        return list(csv.DictReader(fp))


def f(row, key):
    return float(row[key])


def draw_phase_bands(d, box, x0, x1):
    left, top, right, bottom = box
    # Muted two-cycle phase bands: rise, dwell, return, dwell.
    bands = [
        (0, 90, (38, 55, 76)),
        (90, 150, (48, 53, 60)),
        (150, 270, (76, 56, 41)),
        (270, 360, (48, 53, 60)),
        (360, 450, (38, 55, 76)),
        (450, 510, (48, 53, 60)),
        (510, 630, (76, 56, 41)),
        (630, 720, (48, 53, 60)),
    ]
    for a, b, color in bands:
        ax = x0 + (a / 720.0) * (x1 - x0)
        bx = x0 + (b / 720.0) * (x1 - x0)
        d.rectangle([ax, top, bx, bottom], fill=color)


def panel(d, box, title, ylab, rows, series, x_key, y_min=None, y_max=None, xticks=True):
    left, top, right, bottom = box
    draw_phase_bands(d, (left, top, right, bottom), left, right)
    # Values
    vals = []
    for name, color, dash, key in series:
        vals.extend(f(r, key) for r in rows)
    if y_min is None:
        y_min = min(vals)
    if y_max is None:
        y_max = max(vals)
    if y_max == y_min:
        y_max += 1
    pad = (y_max - y_min) * 0.12
    y_min -= pad
    y_max += pad
    x0, x1 = left + 80, right - 20
    y0, y1 = bottom - 65, top + 95

    def X(theta):
        return x0 + (theta / 720.0) * (x1 - x0)

    def Y(v):
        return y0 - (v - y_min) / (y_max - y_min) * (y0 - y1)

    # grid
    for k in range(9):
        theta = 0 + k * 90
        xx = X(theta)
        d.line([xx, y1, xx, y0], fill=(88, 98, 110), width=1)
    for k in range(6):
        v = y_min + (y_max - y_min) * k / 5
        yy = Y(v)
        d.line([x0, yy, x1, yy], fill=(80, 90, 102), width=1)
        d.text((left + 4, yy - 10), f"{v:.2f}", fill=(210, 220, 232), font=font(16))

    # zero line
    if y_min < 0 < y_max:
        yy = Y(0)
        d.line([x0, yy, x1, yy], fill=(185, 195, 208), width=2)

    # curves
    for name, color, dash, key in series:
        pts = [(X(f(r, x_key)), Y(f(r, key))) for r in rows if f(r, x_key) <= 720.0]
        for i in range(len(pts) - 1):
            if dash and i % 10 >= 5:
                continue
            d.line([pts[i], pts[i + 1]], fill=color, width=3)

    # phase labels in the top margin of each panel.
    labels = [("RISE", 45), ("DWELL", 120), ("RETURN", 210), ("DWELL", 315)]
    for text, theta in labels:
        xx = X(theta)
        d.text((xx - 25, top + 48), text, fill=(210, 220, 232), font=font(13, True))
    labels2 = [("RISE", 405), ("DWELL", 480), ("RETURN", 570), ("DWELL", 675)]
    for text, theta in labels2:
        xx = X(theta)
        d.text((xx - 25, top + 48), text, fill=(210, 220, 232), font=font(13, True))

    # axes labels
    d.text((left + 16, top + 8), title, fill=(240, 246, 255), font=font(24, True))
    if xticks:
        for theta in range(0, 721, 90):
            xx = X(theta)
            d.text((xx - 12, bottom - 48), str(theta), fill=(210, 220, 232), font=font(15))
        d.text((right - 92, bottom - 25), "cam angle / deg", fill=(190, 205, 220), font=font(15))

    # legend
    lx = right - 250
    ly = top + 78
    for i, (name, color, dash, key) in enumerate(series):
        yy = ly + i * 27
        if dash:
            for j in range(0, 26, 8):
                d.line([lx + j, yy, lx + j + 4, yy], fill=color, width=3)
        else:
            d.line([lx, yy, lx + 26, yy], fill=color, width=3)
        d.text((lx + 35, yy - 10), name, fill=(220, 230, 240), font=font(15))
    return (x0, y0, x1, y1, y_min, y_max)


rows345 = load_rows("ratio_comparison.csv")
law = load_rows("law_comparison.csv")
# Use ratio rows for pressure / geometry; use law rows for s/v/a (both laws).
# Duplicate the single 360-degree cycle so the plots show two cycles (0-720 deg).
rows_s = []
for cycle in (0.0, 360.0):
    for r in law:
        rows_s.append({
            "theta_deg": str(f(r, "theta_deg") + cycle),
            "s_345": r["s_345"],
            "v_345": r["v_345"],
            "a_345": r["a_345"],
            "s_harmonic": r["s_harmonic"],
            "v_harmonic": r["v_harmonic"],
            "a_harmonic": r["a_harmonic"],
            "phase": r["phase"],
        })

rows_pressure = []
for cycle in (0.0, 360.0):
    for r in rows345:
        rows_pressure.append({
            "theta_deg": str(f(r, "theta_deg") + cycle),
            "pressure_A_deg": r["pressure_A_deg"],
            "pressure_B_deg": r["pressure_B_deg"],
        })

W, H = 2000, 1280
img = Image.new("RGB", (W, H), (23, 29, 38))
d = ImageDraw.Draw(img)
d.text((50, 20), "MechanicalCamFollower01 — motion and pressure-angle curves", fill=(245, 250, 255), font=font(34, True))
d.text((50, 64), "3-4-5 polynomial vs harmonic | Rb = 1.5 m, Rr = 0.25 m, h = 1.0 m, 0.5 rev/s", fill=(180, 198, 216), font=font(19))
d.text((50, 92), "Two cycles shown; phase bands: rise 0–90°, dwell 90–150°, return 150–270°, dwell 270–360°.", fill=(160, 180, 200), font=font(16))

box1 = (50, 140, 980, 600)
box2 = (1020, 140, 1950, 600)
box3 = (50, 680, 980, 1140)
box4 = (1020, 680, 1950, 1140)

panel(d, box1, "Displacement  s(θ) / m", "s / m", rows_s, [
    ("3-4-5", (90, 185, 255), False, "s_345"),
    ("harmonic", (255, 166, 80), True, "s_harmonic"),
], "theta_deg", 0.0, 1.0)
panel(d, box2, "Velocity  v(θ) / m·s⁻¹", "v / (m/s)", rows_s, [
    ("3-4-5", (90, 185, 255), False, "v_345"),
    ("harmonic", (255, 166, 80), True, "v_harmonic"),
], "theta_deg")
panel(d, box3, "Acceleration  a(θ) / m·s⁻²", "a / (m/s²)", rows_s, [
    ("3-4-5", (90, 185, 255), False, "a_345"),
    ("harmonic", (255, 166, 80), True, "a_harmonic"),
], "theta_deg")
panel(d, box4, "Pressure angle  α(θ) / deg", "α / deg", rows_pressure, [
    ("A: Rb 1.5 m", (90, 220, 170), False, "pressure_A_deg"),
    ("B: Rb 2.0 m", (255, 150, 110), True, "pressure_B_deg"),
], "theta_deg", 0.0, 30.0)

d.text((50, 1190), "Data: docs/law_comparison.csv and docs/ratio_comparison.csv. Curves are analytic samples at 0.25°; the rendered animation is sampled at 7.5°/frame.",
       fill=(150, 170, 190), font=font(15))
d.text((50, 1218), "3-4-5 has zero endpoint velocity and acceleration; harmonic has zero endpoint velocity but non-zero endpoint acceleration, producing a step at dwell boundaries.",
       fill=(150, 170, 190), font=font(15))

img.save(os.path.join(DOCS, "motion_curves.png"))
print("WROTE motion_curves.png")

# Contact sheet from the actual rendered stills.
frames = [
    (1, "f001 · 0° · rise start"),
    (7, "f007 · 45° · rise"),
    (13, "f013 · 90° · high dwell"),
    (19, "f019 · 135° · high dwell"),
    (25, "f025 · 180° · return"),
    (37, "f037 · 270° · low dwell"),
]
thumb_w, thumb_h = 620, 349
margin = 24
label_h = 46
sheet_w = 3 * thumb_w + 4 * margin
sheet_h = 2 * (thumb_h + label_h) + 150
sheet = Image.new("RGB", (sheet_w, sheet_h), (22, 28, 36))
sd = ImageDraw.Draw(sheet)
sd.text((margin, 18), "MechanicalCamFollower01 — contact sheet", fill=(245, 250, 255), font=font(34, True))
sd.text((margin, 60), "3-4-5 radial cam / roller follower; six actual rendered frames (1280×720)", fill=(180, 198, 216), font=font(19))
for idx, (fno, caption) in enumerate(frames):
    path = os.path.join(STILLS, f"still_{fno:03d}.png")
    im = Image.open(path).convert("RGB").resize((thumb_w, thumb_h), Image.LANCZOS)
    col = idx % 3
    row = idx // 3
    x = margin + col * (thumb_w + margin)
    y = 120 + row * (thumb_h + label_h + margin)
    sheet.paste(im, (x, y))
    sd.rectangle([x, y, x + thumb_w, y + thumb_h], outline=(100, 115, 132), width=2)
    sd.text((x, y + thumb_h + 8), caption, fill=(225, 235, 245), font=font(17, True))
sheet.save(os.path.join(DOCS, "contact_sheet.png"))
print("WROTE contact_sheet.png")
