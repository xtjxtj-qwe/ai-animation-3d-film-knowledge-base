import csv
import json
import os
import sys

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalSliderCrank01"
DOCS = os.path.join(BASE, "docs")
sys.path.insert(0, os.path.join(BASE, "scripts"))
from slider_kinematics import solve  # noqa: E402

from PIL import Image, ImageDraw, ImageFont


def read_csv(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def font(size, bold=False):
    path = r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf"
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


rows = read_csv(os.path.join(DOCS, "mechanism_data.csv"))
comp = read_csv(os.path.join(DOCS, "ratio_comparison.csv"))
summary = json.load(open(os.path.join(DOCS, "mechanism_summary.json"), encoding="utf-8"))

# First two revolutions for legibility.
n = 49
r = rows[:n]
c = comp[:n]
theta = [float(x["theta_deg"]) for x in r]
xA = [float(x["slider_x"]) for x in r]
xB = [float(x["x_L2_m"]) for x in c]
vA = [float(x["v_analytic_m_s"]) for x in r]
vB = [float(x["v_L2_m_s"]) for x in c]
aA = [float(x["a_analytic_m_s2"]) for x in r]
aB = [float(x["a_L2_m_s2"]) for x in c]
rodA = [float(x["rod_angle_deg"]) for x in r]
rodB = [float(x["rod_angle_L2_deg"]) for x in c]

W, H = 1600, 1050
img = Image.new("RGB", (W, H), (250, 251, 253))
d = ImageDraw.Draw(img)
ink = (32, 42, 55)
muted = (110, 122, 136)
orange = (242, 142, 43)
blue = (78, 121, 167)
grid = (218, 224, 232)

d.text((60, 32), "MECHANICAL SLIDER CRANK 01", fill=ink, font=font(30, True))
d.text((60, 72), "Kinematic curves  |  r = 1.0 m  |  omega = 360 deg/s  |  192 frames @ 24 fps", fill=muted, font=font(17))
d.text((60, 100), "Solid orange: L = 3.0 m     Dashed blue: L = 2.0 m", fill=ink, font=font(16))


def panel(x0, y0, w, h, title, ymin, ymax, ylab, series, xmin=0, xmax=720, tdc=False):
    # Frame.
    d.rectangle([x0, y0, x0 + w, y0 + h], outline=grid, width=1)
    d.text((x0 + 12, y0 + 10), title, fill=ink, font=font(18, True))
    d.text((x0 + 8, y0 + h / 2 - 8), ylab, fill=muted, font=font(14))
    # Grid.
    for gx in range(0, 721, 90):
        px = x0 + 55 + (gx - xmin) / (xmax - xmin) * (w - 80)
        d.line([px, y0 + 45, px, y0 + h - 38], fill=grid, width=1)
        d.text((px - 12, y0 + h - 30), str(gx), fill=muted, font=font(11))
    for i in range(6):
        gy = ymin + (ymax - ymin) * i / 5.0
        py = y0 + h - 38 - (gy - ymin) / (ymax - ymin) * (h - 90)
        d.line([x0 + 55, py, x0 + w - 20, py], fill=grid, width=1)
        d.text((x0 + 58, py - 7), ("%.2f" % gy), fill=muted, font=font(10))
    # Curves, clipped to the panel's drawing rectangle.
    plot_top = y0 + 45
    plot_bottom = y0 + h - 38
    for vals, col, dash in series:
        prev = None
        for th, val in zip(theta, vals):
            px = x0 + 55 + (th - xmin) / (xmax - xmin) * (w - 80)
            py = y0 + h - 38 - (val - ymin) / (ymax - ymin) * (h - 90)
            py = max(plot_top, min(plot_bottom, py))
            if prev is not None:
                if dash:
                    mx = (prev[0] + px) / 2.0
                    my = (prev[1] + py) / 2.0
                    d.line([prev[0], prev[1], mx, my], fill=col, width=2)
                else:
                    d.line([prev[0], prev[1], px, py], fill=col, width=3)
            prev = (px, py)
    if tdc:
        for gx in (0, 180, 360, 540, 720):
            px = x0 + 55 + (gx - xmin) / (xmax - xmin) * (w - 80)
            d.line([px, y0 + 45, px, y0 + h - 38], fill=(235, 238, 243), width=1)


panel(55, 140, 720, 390, "Slider displacement  x(theta)", 0.6, 4.25, "x [m]", [(xA, orange, False), (xB, blue, True)], tdc=True)
panel(825, 140, 720, 390, "Connecting-rod angle  beta(theta)", -40, 40, "beta [deg]", [(rodA, orange, False), (rodB, blue, True)])
panel(55, 570, 720, 390, "Slider velocity  v(theta)", -7.2, 7.2, "v [m/s]", [(vA, orange, False), (vB, blue, True)])
panel(825, 570, 720, 390, "Slider acceleration  a(theta)", -62, 62, "a [m/s^2]", [(aA, orange, False), (aB, blue, True)])

d.text((60, 990), "TDC = 4.000 m at theta = 0 deg (mod 360);  BDC = 2.000 m at theta = 180 deg (mod 360).", fill=ink, font=font(14))
d.text((60, 1014), "Data: docs/mechanism_data.csv and docs/ratio_comparison.csv; curves from the closed-form solution, not from visual keyframes.", fill=muted, font=font(13))
img.save(os.path.join(DOCS, "motion_curves.png"), quality=95)

# Contact sheet: six actual rendered frames.
files = ["still_001.png", "still_007.png", "still_013.png", "still_019.png", "still_025.png", "still_049.png"]
labels = ["f001  theta 0°", "f007  theta 90°", "f013  theta 180°", "f019  theta 270°", "f025  theta 360°", "f049  theta 720°"]
thumb_w, thumb_h = 640, 360
sheet = Image.new("RGB", (thumb_w * 3, (thumb_h + 38) * 2), (18, 24, 32))
draw = ImageDraw.Draw(sheet)
lab_font = font(18, True)
for i, (fname, lab) in enumerate(zip(files, labels)):
    im = Image.open(os.path.join(BASE, "renders", "stills", fname)).convert("RGB")
    im = im.resize((thumb_w, thumb_h), Image.LANCZOS)
    x = (i % 3) * thumb_w
    y = (i // 3) * (thumb_h + 38)
    sheet.paste(im, (x, y))
    draw.text((x + 10, y + thumb_h + 8), lab, fill=(230, 238, 245), font=lab_font)
sheet.save(os.path.join(DOCS, "contact_sheet.png"), quality=94)

print("WROTE", os.path.join(DOCS, "motion_curves.png"), os.path.join(DOCS, "contact_sheet.png"))
print("SUMMARY", summary)
