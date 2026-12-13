import csv
import math
import os
from PIL import Image, ImageDraw, ImageFont

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalFourBar01"
DOCS = os.path.join(BASE, "docs")
ROWS = list(csv.DictReader(open(os.path.join(DOCS, "mechanism_data.csv"), encoding="utf-8")))
N = len(ROWS)

FONT = "C:/Windows/Fonts/arial.ttf"
FONTB = "C:/Windows/Fonts/arialbd.ttf"
try:
    f12 = ImageFont.truetype(FONT, 12)
    f14 = ImageFont.truetype(FONT, 14)
    f18 = ImageFont.truetype(FONTB, 18)
    f22 = ImageFont.truetype(FONTB, 22)
except Exception:
    f12 = f14 = f18 = f22 = ImageFont.load_default()


def col(name, target):
    return [float(r[name]) for r in ROWS]


def panel(draw, box, title, xlabel, ylabel, series, xvals, colors, ylim=None, hline=None, deadframes=None):
    x0, y0, x1, y1 = box
    draw.rectangle(box, fill=(255, 255, 255), outline=(40, 40, 40), width=2)
    draw.text((x0 + 12, y0 + 8), title, fill=(20, 20, 20), font=f18)
    # Plot area.
    px0, py0, px1, py1 = x0 + 58, y0 + 48, x1 - 18, y1 - 46
    draw.rectangle((px0, py0, px1, py1), outline=(120, 120, 120), width=1)
    xmin, xmax = min(xvals), max(xvals)
    if xmax == xmin:
        xmax = xmin + 1.0
    all_y = [y for s in series for y in s]
    if ylim is None:
        ymin, ymax = min(all_y), max(all_y)
        if ymax == ymin:
            ymax = ymin + 1.0
        pad = (ymax - ymin) * 0.08
        ymin, ymax = ymin - pad, ymax + pad
    else:
        ymin, ymax = ylim
    for i in range(5):
        yy = py0 + (py1 - py0) * i / 4.0
        val = ymax - (ymax - ymin) * i / 4.0
        draw.line((px0, yy, px1, yy), fill=(225, 225, 225), width=1)
        draw.text((px0 - 52, yy - 7), f"{val:.1f}", fill=(70, 70, 70), font=f12)
    for i in range(5):
        xx = px0 + (px1 - px0) * i / 4.0
        val = xmin + (xmax - xmin) * i / 4.0
        draw.line((xx, py0, xx, py1), fill=(235, 235, 235), width=1)
        draw.text((xx - 18, py1 + 8), f"{val:.0f}", fill=(70, 70, 70), font=f12)
    def pt(xv, yv):
        xx = px0 + (xv - xmin) / (xmax - xmin) * (px1 - px0)
        yy = py1 - (yv - ymin) / (ymax - ymin) * (py1 - py0)
        return xx, yy
    for s, c in zip(series, colors):
        pts = [pt(xv, yv) for xv, yv in zip(xvals, s)]
        draw.line(pts, fill=c, width=3)
    if hline is not None:
        label, value = hline
        yy = pt(xmin, value)[1]
        draw.line((px0, yy, px1, yy), fill=(160, 40, 40), width=2)
        draw.text((px1 - 130, yy - 16), label, fill=(140, 30, 30), font=f12)
    if deadframes:
        for f in deadframes:
            if f in xvals:
                xv = f
            else:
                xv = min(xvals, key=lambda q: abs(q - f))
            xx = pt(xv, ymin)[0]
            draw.line((xx, py0, xx, py1), fill=(190, 120, 30), width=2)
    draw.text((px0, py1 + 26), xlabel, fill=(40, 40, 40), font=f14)
    draw.text((x0 + 12, y0 + 30), ylabel, fill=(70, 70, 70), font=f14)
    # Simple direct labels at endpoints.
    if series:
        last = series[-1]
        xx, yy = pt(xvals[-1], last[-1])
        draw.ellipse((xx - 4, yy - 4, xx + 4, yy + 4), fill=colors[0])


# Figure 1: motion curves.
W, H = 1600, 1000
img = Image.new("RGB", (W, H), (245, 247, 250))
d = ImageDraw.Draw(img)
d.text((36, 20), "MECHANICAL FOUR-BAR 01  /  motion data", fill=(20, 30, 45), font=f22)
d.text((36, 52), "2 revolutions, 192 frames, 24 fps; input 0-720 deg; C on fixed +1 branch", fill=(70, 80, 95), font=f14)
xs = [float(r["input_angle_deg"]) for r in ROWS]
out = col("output_angle_deg", None)
mu = col("transmission_deg", None)
mue = col("transmission_effective_deg", None)
omega = col("rocker_omega_deg_s", None)
cc = col("crank_coupler_deg", None)
err = col("closure_error_m", None)

panel(d, (32, 88, 788, 500), "A  INPUT vs OUTPUT", "input crank angle (deg)", "output rocker angle (deg)",
      [out], xs, [(30, 90, 200)], deadframes=[10, 55])
panel(d, (812, 88, 1568, 500), "B  TRANSMISSION ANGLE", "input crank angle (deg)", "angle at C (deg)",
      [mu, mue], xs, [(210, 90, 30), (30, 140, 80)], deadframes=[10, 55])
panel(d, (32, 520, 788, 932), "C  ROCKER ANGULAR VELOCITY", "input crank angle (deg)", "omega (deg/s)",
      [omega], xs, [(140, 45, 150)], ylim=(-70, 70), hline=("zero", 0.0), deadframes=[10, 55])
# Closure error is plotted on log10 scale; threshold is 1e-3 m.
logerr = [math.log10(max(e, 1e-12)) for e in err]
panel(d, (812, 520, 1568, 932), "D  CLOSURE ERROR (log10 m)", "input crank angle (deg)", "log10(metres)",
      [logerr], xs, [(30, 130, 120)], ylim=(-9, -2), hline=("1e-3", -3.0), deadframes=[10, 55])
d.text((36, 958), "orange vertical lines: near-collinear crank/coupler frames (f10, f55, first cycle)", fill=(150, 90, 20), font=f14)
d.text((36, 978), "closure threshold 0.001 m; measured max 7.63e-7 m.  Data: docs/mechanism_data.csv", fill=(70, 80, 95), font=f14)
img.save(os.path.join(DOCS, "motion_curves.png"))
print("WROTE", os.path.join(DOCS, "motion_curves.png"))

# Figure 2: contact sheet from rendered stills.
frames = [1, 10, 55, 96, 144, 192]
labels = {1: "f001  0.0 deg", 10: "f010  33.9 deg / near-collinear", 55: "f055  203.6 deg / near-collinear",
          96: "f096  358.1 deg", 144: "f144  539.3 deg", 192: "f192  720.0 deg"}
tw, th = 640, 360
sheet = Image.new("RGB", (tw * 3, (th + 34) * 2), (245, 247, 250))
sd = ImageDraw.Draw(sheet)
for i, fr in enumerate(frames):
    im = Image.open(os.path.join(BASE, "renders", "stills", "still_%03d.png" % fr)).convert("RGB")
    im = im.resize((tw, th), Image.LANCZOS)
    x = (i % 3) * tw
    y = (i // 3) * (th + 34)
    sheet.paste(im, (x, y + 34))
    sd.text((x + 10, y + 8), labels[fr], fill=(20, 30, 45), font=f18)
sheet.save(os.path.join(DOCS, "contact_sheet.png"))
print("WROTE", os.path.join(DOCS, "contact_sheet.png"))
