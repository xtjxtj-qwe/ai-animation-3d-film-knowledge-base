import os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
R = os.path.join(ROOT, "renders")
D = os.path.join(ROOT, "docs")
os.makedirs(D, exist_ok=True)

FONT_CN = r"C:\Windows\Fonts\msyh.ttc"
FONT_EN = r"C:\Windows\Fonts\arial.ttf"

def font(size, cn=False):
    p = FONT_CN if cn else FONT_EN
    try:
        return ImageFont.truetype(p, size, index=0)
    except Exception:
        return ImageFont.load_default()

def load(name):
    return Image.open(os.path.join(R, name)).convert("RGB")

# ---------- stats ----------
stats = {}
for s in ["A", "B", "C"]:
    im = load(f"{s}_final.png")
    a = np.asarray(im).astype(np.float32)
    luma = 0.2126 * a[:, :, 0] + 0.7152 * a[:, :, 1] + 0.0722 * a[:, :, 2]
    sat = a.max(axis=2) - a.min(axis=2)
    stats[s] = {
        "mean_luma": round(float(luma.mean()), 2),
        "std_luma": round(float(luma.std()), 2),
        "p01": round(float(np.percentile(luma, 1)), 2),
        "p05": round(float(np.percentile(luma, 5)), 2),
        "p95": round(float(np.percentile(luma, 95)), 2),
        "p99": round(float(np.percentile(luma, 99)), 2),
        "pct_gt_250": round(float((luma > 250).mean() * 100), 3),
        "pct_lt_5": round(float((luma < 5).mean() * 100), 3),
        "mean_sat": round(float(sat.mean()), 2),
        "mean_rgb": [round(float(a[:, :, i].mean()), 1) for i in range(3)],
    }

# B vs C absolute difference
b = np.asarray(load("B_final.png")).astype(np.float32)
c = np.asarray(load("C_final.png")).astype(np.float32)
stats["B_vs_C_mean_abs_rgb"] = round(float(np.abs(b - c).mean()), 2)
with open(os.path.join(D, "image_stats.json"), "w", encoding="utf-8") as f:
    json.dump(stats, f, indent=2, ensure_ascii=False)
print(json.dumps(stats, indent=2))

# ---------- A/B/C sheet ----------
PW, PH = 960, 540
margin, top, footer = 40, 86, 90
sheet = Image.new("RGB", (margin * 4 + PW * 3, top + PH + footer), (12, 14, 17))
d = ImageDraw.Draw(sheet)
labels = [
    ("A  BASELINE", "simple Principled materials + two large soft lights, shadows off"),
    ("B  LIGHTING STUDY", "same geometry & A materials; only light layout / ratio / shadow changed"),
    ("C  PBR MATERIAL STUDY", "same geometry & B lighting; only materials replaced with procedural PBR"),
]
for i, s in enumerate(["A", "B", "C"]):
    x = margin + i * (PW + margin)
    im = load(f"{s}_final.png").resize((PW, PH), Image.LANCZOS)
    sheet.paste(im, (x, top))
    d.rectangle([x - 1, top - 1, x + PW, top + PH], outline=(60, 66, 74), width=1)
    d.text((x, 26), labels[i][0], font=font(30), fill=(238, 238, 238))
    d.text((x, 60), labels[i][1], font=font(15), fill=(150, 158, 168))
d.text((margin, top + PH + 18),
       "Same scene / geometry / camera / exposure / render settings. 35 mm, f/2.8, AgX Medium High Contrast, 64 TAA, 1920x1080 (sheet panels downscaled 50%).",
       font=font(16), fill=(170, 176, 184))
d.text((margin, top + PH + 46),
       "A and B share the simple A materials. B and C share the B light rig. Only one variable changes per step.",
       font=font(16), fill=(120, 190, 210))
sheet.save(os.path.join(D, "ABC_comparison.png"))

# ---------- detail crops ----------
def crop_panel(src, box, out, label, scale=2):
    im = load(src).crop(box)
    im = im.resize((im.width * scale, im.height * scale), Image.LANCZOS)
    return im, label

def strip(panels, out, title):
    w = sum(p[0].width for p in panels) + 30 * (len(panels) - 1)
    h = max(p[0].height for p in panels) + 70
    canvas = Image.new("RGB", (w + 40, h + 30), (12, 14, 17))
    dd = ImageDraw.Draw(canvas)
    dd.text((20, 14), title, font=font(28), fill=(235, 235, 235))
    x = 20
    for im, lab in panels:
        canvas.paste(im, (x, 60))
        dd.text((x, 60 + im.height + 8), lab, font=font(17), fill=(160, 168, 178))
        x += im.width + 30
    canvas.save(os.path.join(D, out))

# porthole region: roughly x 700-1010, y 210-510
port = []
for s in ["A", "B", "C"]:
    im, lab = crop_panel(f"{s}_final.png", (700, 200, 1010, 510), None, f"{s} porthole", 2)
    port.append((im, lab))
strip(port, "detail_porthole_ABC.png", "Porthole detail: A flat glass / B warm practical / C gradient + glass")

# warning band region
warn = []
for s in ["A", "B", "C"]:
    im, lab = crop_panel(f"{s}_final.png", (500, 840, 1330, 1000), None, f"{s} warning band", 1)
    warn.append((im, lab))
strip(warn, "detail_warning_ABC.png", "Warning band: A solid / B solid / C procedural diagonal hazard stripes")

# screen / console region
screen = []
for s in ["A", "B", "C"]:
    im, lab = crop_panel(f"{s}_final.png", (1220, 760, 1500, 1060), None, f"{s} console", 2)
    screen.append((im, lab))
strip(screen, "detail_console_ABC.png", "Console: early emissive slab produced a white top bar; final screen is a thin emissive face")

# ---------- lighting plan ----------
W, H = 1600, 1000
plan = Image.new("RGB", (W, H), (16, 19, 24))
dd = ImageDraw.Draw(plan)
dd.text((40, 30), "CINEMATIC AIRLOCK 01 - LIGHTING PLAN (top view, not to scale)", font=font(30), fill=(235, 235, 235))
dd.text((40, 72), "B-rig: cool motivated key/fill/rim + two ceiling practicals + warm porthole + small status accents", font=font(17), fill=(160, 168, 178))

# mapping
def mx(x): return int(800 + x * 175)
def my(y): return int(100 + (-y) * 68)

# corridor
x0, x1 = mx(-3.1), mx(3.1)
y0, y1 = my(0), my(-11)
dd.rectangle([x0, y0, x1, y1], outline=(70, 78, 88), width=2)
dd.text((x0 + 10, y1 + 8), "corridor 6.2 m x 11 m", font=font(15), fill=(120, 128, 138))

# door
dd.rectangle([mx(-1.6), my(0) - 10, mx(1.6), my(0) + 10], fill=(190, 140, 70))
dd.text((mx(-1.6), my(0) + 18), "airlock door 3.2 x 3.5 m", font=font(16), fill=(230, 180, 110))

# camera
cam = (mx(1.35), my(-9.0))
dd.polygon([cam, (cam[0] - 18, cam[1] + 26), (cam[0] + 18, cam[1] + 26)], fill=(80, 190, 220))
dd.text((cam[0] + 26, cam[1] - 8), "camera 35 mm / f2.8 / 9.0 m", font=font(15), fill=(120, 210, 230))
# frustum
dd.line([cam, (mx(0.55), my(-0.15))], fill=(50, 110, 130), width=1)
dd.line([cam, (mx(-1.7), my(0))], fill=(50, 110, 130), width=1)
dd.line([cam, (mx(2.4), my(0))], fill=(50, 110, 130), width=1)

# lights
lights = [
    ("B_Key 800W 3.6x2.2", -2.9, -2.1, (150, 190, 255), 10),
    ("B_Fill 360W", 3.5, -1.4, (90, 140, 220), 8),
    ("B_FrontFill 110W", 0.4, -4.8, (90, 110, 150), 6),
    ("B_Rim 320W", 2.35, -0.8, (120, 210, 255), 7),
    ("Practical A 160W", -1.25, -2.85, (255, 245, 210), 8),
    ("Practical B 120W", 1.25, -5.55, (255, 245, 210), 8),
    ("Window warm 45W", 0.0, 0.3, (255, 150, 70), 9),
    ("Window glint 25W", -1.9, -5.2, (160, 210, 255), 5),
    ("Door bounce 2W", 0.0, -0.85, (255, 160, 80), 4),
]
for label, x, y, col, r in lights:
    px, py = mx(x), my(y)
    dd.ellipse([px - r, py - r, px + r, py + r], fill=col, outline=(240, 240, 240))
    tx, ty = px + 14, py - 8
    if label.startswith("Window"):
        tx, ty = px + 20, py + 36
    else:
        if x > 2.0: tx = px - 240
        elif y > -2: ty = py - 26
    dd.text((tx, ty), label, font=font(14), fill=(220, 225, 232))

# axis
dd.text((x0, H - 50), "x -3.1 .. +3.1 m", font=font(14), fill=(120, 128, 138))
dd.text((40, H - 50), "Arrow: camera view. Ellipses: area/point light positions. Warm source sits behind the door (porthole).", font=font(14), fill=(160, 168, 178))

plan.save(os.path.join(D, "lighting_plan.png"))

# ---------- node diagrams ----------
NW, NH = 780, 470
canvas = Image.new("RGB", (NW * 2 + 60, 1090), (16, 19, 24))
dd = ImageDraw.Draw(canvas)
dd.text((30, 22), "KEY MATERIAL NODE GRAPHS (reconstructed from the .blend node trees)", font=font(28), fill=(235, 235, 235))
dd.text((30, 58), "Schematic, not a UI screenshot: boxes are node groups, arrows are links. See the .blend for exact values.", font=font(15), fill=(160, 168, 178))

def box(d, x, y, w, h, title, sub, col):
    d.rounded_rectangle([x, y, x + w, y + h], radius=7, fill=(24, 28, 34), outline=col, width=2)
    d.text((x + 9, y + 6), title, font=font(15), fill=(235, 235, 235))
    d.text((x + 9, y + 24), sub, font=font(11), fill=(155, 165, 178))

def arrow(d, p1, p2, col=(110, 140, 170)):
    d.line([p1, p2], fill=col, width=2)
    ang = math.atan2(p2[1] - p1[1], p2[0] - p1[0])
    L = 7
    d.polygon([p2,
               (p2[0] - L * math.cos(ang - 0.55), p2[1] - L * math.sin(ang - 0.55)),
               (p2[0] - L * math.cos(ang + 0.55), p2[1] - L * math.sin(ang + 0.55))], fill=col)

def vchain(d, x, y, items, w=300, h=44, gap=12):
    last = None
    for i, (name, sub, col) in enumerate(items):
        yy = y + i * (h + gap)
        box(d, x, yy, w, h, name, sub, col)
        if i:
            arrow(d, (x + w // 2, yy - gap + 2), (x + w // 2, yy - 2))
        last = (x + w // 2, yy + h)
    return last

def panel(px, py, title, left, right, principle, note):
    d = ImageDraw.Draw(canvas)
    d.text((px, py), title, font=font(21), fill=(220, 230, 240))
    d.text((px, py + 28), note, font=font(12), fill=(150, 160, 172))
    d.text((px + 40, py + 56), "BASE COLOR / TRANSMISSION", font=font(12), fill=(110, 190, 210))
    if right:
        d.text((px + 420, py + 56), "NORMAL / ROUGHNESS", font=font(12), fill=(215, 170, 110))
    end_l = vchain(d, px + 40, py + 82, left)
    end_r = vchain(d, px + 420, py + 82, right) if right else None
    # Principled at the bottom
    pxx, pyy, pw = px + 230, py + 322, 320
    box(d, pxx, pyy, pw, 58, "Principled BSDF", principle, (175, 125, 95))
    arrow(d, end_l, (pxx + 80, pyy))
    if end_r:
        arrow(d, end_r, (pxx + 240, pyy))

panel(30, 100, "C_PaintedSteel",
      [("Object Coord", "object space", (90, 110, 140)),
       ("Noise 9.5", "low-frequency mottling", (90, 110, 140)),
       ("ColorRamp", "blue-gray base", (90, 150, 170))],
      [("Noise 65", "fine grain", (90, 110, 140)),
       ("Bump 0.06", "micro normal", (150, 120, 80))],
      "metal 0.15 / rough 0.30 / coat 0.20",
      "Base color gets low-frequency tonal variation; fine noise only drives normal. Door paint stays clean, no grime map.")

panel(30, 590, "C_BareMetal",
      [("Object Coord", "object space", (90, 110, 140)),
       ("Noise 18", "stretched streaks", (90, 110, 140)),
       ("ColorRamp", "0.35-0.55 gray", (90, 150, 170))],
      [("Noise 90", "brushed grain", (90, 110, 140)),
       ("Bump 0.10", "anisotropic normal", (150, 120, 80))],
      "metal 0.90 / rough 0.28 / aniso 0.50",
      "Metallic spoke and bolt material. Anisotropy + stretched noise read as brushed metal, not flat gray.")

panel(90 + NW, 100, "C_Glass",
      [("Thin glass", "single surface, no volume", (90, 110, 140)),
       ("Principled inputs", "transmission 0.55 / IOR 1.45", (90, 150, 170)),
       ("Coat 0.2", "broad specular", (150, 120, 80))],
      [("Noise 9", "faint smudges", (90, 110, 140)),
       ("Bump 0.03", "micro ripple", (150, 120, 80))],
      "thin wall / blend mode",
      "Glass is a thin plane, not a solid volume. The warm disc behind is emissive; glass mainly adds a faint coat reflection.")

panel(90 + NW, 590, "C_WarningPaint",
      [("Object Coord", "object space", (90, 110, 140)),
       ("Mapping", "rotate Z 45 deg", (90, 110, 140)),
       ("Wave bands X", "scale 2.0 / distortion 0.1", (90, 150, 170)),
       ("ColorRamp", "constant yellow / black", (90, 150, 170))],
      [],
      "rough 0.38 / bump 0.06",
      "Hazard band is a procedural diagonal stripe, not geometry. A and B keep the same solid-yellow simple material.")

canvas.save(os.path.join(D, "material_node_graphs.png"))

# camera json
cam = {
    "lens_mm": 35.0,
    "sensor_width_mm": 36.0,
    "sensor_fit": "HORIZONTAL",
    "fstop": 2.8,
    "focus_object": "CameraTarget",
    "location_frame_1": [1.35, -9.0, 1.55],
    "location_frame_360": [1.25, -8.6, 1.62],
    "target": [0.55, -0.15, 1.98],
    "camera_height_m": 1.55,
    "distance_to_door_m": 9.0,
    "vertical_fov_deg": round(math.degrees(2 * math.atan(20.25 / (2 * 35.0))), 2),
    "horizontal_fov_deg": round(math.degrees(2 * math.atan(36.0 / (2 * 35.0))), 2),
    "motion": "Bezier ease-in/out push-in 0.40 m over 360 frames (15 s); no pan/tilt",
}
with open(os.path.join(D, "camera_parameters.json"), "w", encoding="utf-8") as f:
    json.dump(cam, f, indent=2, ensure_ascii=False)
print("DOCS_DONE")
