import os
from PIL import Image, ImageDraw, ImageFont

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
D = os.path.join(ROOT, "docs")
F = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 20)
FS = ImageFont.truetype(r"C:\Windows\Fonts\arial.ttf", 14)

frames = [1, 72, 144, 216, 288, 360]
thumb_w, thumb_h = 560, 315
cols, rows = 3, 2
canvas = Image.new("RGB", (cols * thumb_w + 40 * (cols + 1), rows * (thumb_h + 42) + 80), (12, 14, 17))
d = ImageDraw.Draw(canvas)
d.text((40, 24), "CINEMATIC AIRLOCK 01 - 15 s SHOT BREAKDOWN (C PBR, 16 TAA)", font=F, fill=(235, 235, 235))
for i, f in enumerate(frames):
    c = i % cols
    r = i // cols
    x = 40 + c * (thumb_w + 40)
    y = 78 + r * (thumb_h + 42)
    path = os.path.join(ROOT, "frames", f"frame_{f:04d}.png")
    im = Image.open(path).convert("RGB").resize((thumb_w, thumb_h), Image.LANCZOS)
    canvas.paste(im, (x, y))
    d.rectangle([x - 1, y - 1, x + thumb_w, y + thumb_h], outline=(60, 66, 74))
    d.text((x, y + thumb_h + 8), f"frame {f:04d}  /  t = {(f-1)/24:.2f} s", font=FS, fill=(160, 168, 178))
canvas.save(os.path.join(D, "video_contact_sheet.png"))
print("video_contact_sheet.png")
