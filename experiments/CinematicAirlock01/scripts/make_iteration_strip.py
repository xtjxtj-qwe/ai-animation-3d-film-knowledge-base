import os
from PIL import Image, ImageDraw, ImageFont

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
R = os.path.join(ROOT, "renders")
D = os.path.join(ROOT, "docs")
F = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 22)
FS = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 13)

items = [
    ("C_test.png", "v1 - 7.4 m camera; porthole blocked by solid cylinder"),
    ("C_test5.png", "v5 - torus open; seam still too hot; screen slab too bright"),
    ("C_final.png", "final - 9 m / 35 mm; gradient window; thinner seam; worn material"),
]
w, h = 640, 360
canvas = Image.new("RGB", (w * 3 + 80, h + 120), (12, 14, 17))
d = ImageDraw.Draw(canvas)
d.text((30, 20), "ITERATION EVIDENCE - three states of the same shot", font=F, fill=(235, 235, 235))
for i, (name, label) in enumerate(items):
    x = 30 + i * (w + 10)
    im = Image.open(os.path.join(R, name)).convert("RGB").resize((w, h), Image.LANCZOS)
    canvas.paste(im, (x, 62))
    d.rectangle([x - 1, 61, x + w, 61 + h], outline=(60, 66, 74))
    d.text((x, 62 + h + 8), label, font=FS, fill=(160, 168, 178))
canvas.save(os.path.join(D, "iteration_evidence.png"))
print("iteration_evidence.png")
