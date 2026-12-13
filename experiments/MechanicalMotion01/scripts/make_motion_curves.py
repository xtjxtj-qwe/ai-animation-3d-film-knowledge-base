import json
import os
from PIL import Image, ImageDraw, ImageFont

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
DATA = os.path.join(BASE, "docs", "motion_curves_data.json")
OUT = os.path.join(BASE, "docs", "motion_curves.png")

with open(DATA, encoding="utf-8") as f:
    d = json.load(f)
samples = d["samples"]
times = [(s["f"] - 1) / 24.0 for s in samples]

W, H = 1600, 1100
img = Image.new("RGB", (W, H), (18, 20, 24))
draw = ImageDraw.Draw(img)

def font(sz):
    for p in ["C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/msyh.ttc"]:
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

f_title = font(28)
f_label = font(17)
f_small = font(14)
f_tiny = font(12)

COL = {
    "door": (80, 165, 255),
    "hub": (255, 170, 70),
    "cam": (120, 230, 170),
    "beacon": (255, 75, 65),
    "status": (80, 235, 120),
    "inner": (100, 190, 255),
    "spokes": [(255, 120, 100), (255, 190, 80), (120, 220, 150), (120, 170, 255)],
    "grid": (45, 50, 58),
    "axis": (120, 128, 140),
    "text": (220, 225, 235),
    "muted": (150, 158, 170),
}

def panel(x0, y0, x1, y1, title):
    draw.rectangle([x0, y0, x1, y1], fill=(24, 27, 33), outline=(50, 56, 66), width=1)
    draw.text((x0 + 16, y0 + 10), title, font=f_title, fill=COL["text"])

def axes(x0, y0, x1, y1, xmin, xmax, ymin, ymax):
    # grid
    for k in range(5):
        x = x0 + (x1 - x0) * k / 4
        draw.line([(x, y0), (x, y1)], fill=COL["grid"])
        y = y0 + (y1 - y0) * k / 4
        draw.line([(x0, y), (x1, y)], fill=COL["grid"])
    # border labels
    draw.text((x0, y1 + 4), f"{xmin:.1f}s", font=f_tiny, fill=COL["muted"])
    draw.text((x1 - 36, y1 + 4), f"{xmax:.1f}s", font=f_tiny, fill=COL["muted"])

def tx(x0, x1, xmin, xmax, v):
    return x0 + (v - xmin) / (xmax - xmin) * (x1 - x0)

def ty(y0, y1, ymin, ymax, v):
    return y1 - (v - ymin) / (ymax - ymin) * (y1 - y0)

# ---------------- panel 1: door and hub angle
p1 = (40, 40, 780, 520)
panel(*p1, "A. Door angle / hub angle (deg)")
x0, y0, x1, y1 = p1[0] + 55, p1[1] + 60, p1[2] - 25, p1[3] - 45
axes(x0, y0, x1, y1, 0, 10, -100, 100)
for name, key, color in [("Door", "door", COL["door"]), ("Hub", "hub", COL["hub"])]:
    pts = [(tx(x0, x1, 0, 10, t), ty(y0, y1, -100, 100, s[key])) for t, s in zip(times, samples)]
    draw.line(pts, fill=color, width=3)
    draw.text((x0 + 8, y0 + 4 if key == "door" else y0 + 26), name, font=f_small, fill=color)
for t, label in [(1.0, "warn"), (2.0, "start"), (4.67, "unlock"), (5.08, "door"), (8.17, "stop")]:
    x = tx(x0, x1, 0, 10, t)
    draw.line([(x, y0), (x, y1)], fill=(90, 80, 60), width=1)
    draw.text((x + 3, y1 - 18), label, font=f_tiny, fill=COL["muted"])
draw.text((x0, y1 + 22), "door: 0 -> -90 deg, breakaway -> accelerate -> decelerate -> settle; hub: 0 -> 75 deg", font=f_small, fill=COL["muted"])

# ---------------- panel 2: spoke radial distance
p2 = (820, 40, 1560, 520)
panel(*p2, "B. Spoke retraction (radial m)")
x0, y0, x1, y1 = p2[0] + 55, p2[1] + 60, p2[2] - 25, p2[3] - 45
axes(x0, y0, x1, y1, 0, 10, 0, 0.8)
for i in range(4):
    pts = [(tx(x0, x1, 0, 10, t), ty(y0, y1, 0, 0.8, s["spoke_radial"][i])) for t, s in zip(times, samples)]
    draw.line(pts, fill=COL["spokes"][i], width=2)
    draw.text((x0 + 8, y0 + 4 + i * 18), f"Spoke_{i}", font=f_small, fill=COL["spokes"][i])
for t in [3.0, 3.5, 4.0, 4.5, 5.0]:
    x = tx(x0, x1, 0, 10, t)
    draw.line([(x, y0), (x, y1)], fill=(60, 60, 65), width=1)
draw.text((x0, y1 + 22), "staggered starts at 76/84/92/100; each moves inward 0.28 m and shortens to 0.45 of original length", font=f_small, fill=COL["muted"])

# ---------------- panel 3: camera top-down path
p3 = (40, 560, 780, 1060)
panel(*p3, "C. Camera path (top view: x horizontal / y depth)")
x0, y0, x1, y1 = p3[0] + 55, p3[1] + 60, p3[2] - 25, p3[3] - 45
# spatial mapping: x in [-1.2, 2.0], y in [-9.8, 0.5]
cxmin, cxmax, cymin, cymax = -1.2, 2.0, -9.8, 0.5
def px(v): return x0 + (v - cxmin) / (cxmax - cxmin) * (x1 - x0)
def py(v): return y1 - (v - cymin) / (cymax - cymin) * (y1 - y0)
draw.rectangle([x0, y0, x1, y1], fill=(24, 27, 33), outline=(50, 56, 66))
for k in range(5):
    x = x0 + (x1 - x0) * k / 4
    draw.line([(x, y0), (x, y1)], fill=COL["grid"])
    y = y0 + (y1 - y0) * k / 4
    draw.line([(x0, y), (x1, y)], fill=COL["grid"])
# door plane at y=0
draw.line([(px(-1.8), py(0)), (px(1.8), py(0))], fill=(180, 185, 195), width=3)
draw.text((x0 + 8, py(0) + 5), "door plane (y=0)", font=f_small, fill=COL["muted"])
# camera path
pts = [(px(s["cam"][0]), py(s["cam"][1])) for s in samples]
draw.line(pts, fill=COL["cam"], width=3)
draw.ellipse([px(samples[0]["cam"][0]) - 5, py(samples[0]["cam"][1]) - 5, px(samples[0]["cam"][0]) + 5, py(samples[0]["cam"][1]) + 5], fill=COL["door"])
draw.ellipse([px(samples[-1]["cam"][0]) - 5, py(samples[-1]["cam"][1]) - 5, px(samples[-1]["cam"][0]) + 5, py(samples[-1]["cam"][1]) + 5], fill=COL["hub"])
draw.text((px(samples[0]["cam"][0]) + 8, py(samples[0]["cam"][1]) + 4), "start", font=f_small, fill=COL["door"])
draw.text((px(samples[-1]["cam"][0]) + 8, py(samples[-1]["cam"][1]) - 18), "end", font=f_small, fill=COL["hub"])
draw.text((x0, y1 + 22), "x: +1.35 -> -0.55 m; y: -9.00 -> -7.15 m; lens fixed 35 mm; no zoom", font=f_small, fill=COL["muted"])

# ---------------- panel 4: light levels
p4 = (820, 560, 1560, 1060)
panel(*p4, "D. Motivated light levels (W / emission)")
x0, y0, x1, y1 = p4[0] + 55, p4[1] + 60, p4[2] - 25, p4[3] - 45
axes(x0, y0, x1, y1, 0, 10, 0, 300)
series = [
    ("Beacon point", "beacon", COL["beacon"], 1),
    ("Status point", "status", COL["status"], 1),
    ("Inner cool", "inner", COL["inner"], 1),
    ("Red emission x10", "red", (255, 150, 140), 10),
    ("Green emission x10", "green", (150, 255, 180), 10),
]
for name, key, color, mult in series:
    pts = [(tx(x0, x1, 0, 10, t), ty(y0, y1, 0, 300, s[key] * mult)) for t, s in zip(times, samples)]
    draw.line(pts, fill=color, width=2)
    draw.text((x0 + 8, y0 + 4 + series.index((name, key, color, mult)) * 18), name, font=f_small, fill=color)
for t, label in [(1.0, "flash"), (2.0, "off"), (5.0, "door"), (8.17, "stop"), (8.75, "green")]:
    x = tx(x0, x1, 0, 10, t)
    draw.line([(x, y0), (x, y1)], fill=(70, 65, 55), width=1)
    draw.text((x + 3, y1 - 18), label, font=f_tiny, fill=COL["muted"])
draw.text((x0, y1 + 22), "Beacon/status driven by CTRL empties; red/green material emission keyframed directly", font=f_small, fill=COL["muted"])

# footer
draw.text((40, 1068), "CINEMATIC AIRLOCK 01 -> MECHANICAL MOTION 01  |  Blender 4.5.10  |  24 fps  |  frames 1-240", font=f_label, fill=COL["muted"])

img.save(OUT)
print("GRAPH_WRITTEN", OUT)
