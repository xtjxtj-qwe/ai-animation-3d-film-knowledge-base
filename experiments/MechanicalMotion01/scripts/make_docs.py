import os
import wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
FRAMES = os.path.join(BASE, "frames")
DOCS = os.path.join(BASE, "docs")

def font(sz):
    for p in ["C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/msyh.ttc"]:
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()

# ---------------- contact sheet: 6 key frames, 3 x 2
items = [
    (1, "f001  idle / red standby"),
    (90, "f090  hub 70 / spokes retracting"),
    (140, "f140  door -18"),
    (180, "f180  door -84 / room reveal"),
    (196, "f196  stop / overshoot"),
    (220, "f220  -90 / green status"),
]
tile_w, tile_h = 640, 360
cols, rows = 3, 2
W, H = cols * tile_w, 90 + rows * (tile_h + 30)
img = Image.new("RGB", (W, H), (16, 18, 22))
draw = ImageDraw.Draw(img)
draw.text((28, 22), "MECHANICAL MOTION 01 — 10s / 1080p / 24fps / 240 frames", font=font(28), fill=(225, 230, 240))

for i, (f, label) in enumerate(items):
    cx = (i % cols) * tile_w
    cy = 80 + (i // cols) * (tile_h + 30)
    p = os.path.join(FRAMES, f"frame_{f:04d}.png")
    im = Image.open(p).convert("RGB").resize((tile_w, tile_h), Image.LANCZOS)
    img.paste(im, (cx, cy))
    draw.rectangle([cx, cy, cx + tile_w - 1, cy + tile_h - 1], outline=(55, 62, 72))
    draw.text((cx + 8, cy + tile_h + 4), label, font=font(18), fill=(210, 216, 228))

img.save(os.path.join(DOCS, "contact_sheet.png"))
print("CONTACT_SHEET", os.path.join(DOCS, "contact_sheet.png"))

# ---------------- audio waveform + event markers
wav_path = os.path.join(DOCS, "mechanical_motion_audio.wav")
with wave.open(wav_path, "rb") as w:
    sr = w.getframerate()
    n = w.getnframes()
    raw = w.readframes(n)
audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0

W, H = 1600, 700
img2 = Image.new("RGB", (W, H), (16, 18, 22))
d = ImageDraw.Draw(img2)
d.text((30, 22), "MECHANICAL MOTION 01 — audio events (placeholder, not sound design)", font=font(26), fill=(225, 230, 240))

x0, y0, x1, y1 = 70, 90, 1530, 500
d.rectangle([x0, y0, x1, y1], fill=(24, 27, 33), outline=(50, 56, 66))
# waveform peak per pixel
step = max(1, len(audio) // (x1 - x0))
for x in range(x0, x1):
    i = (x - x0) * step
    seg = audio[i:i+step]
    if len(seg) == 0:
        break
    amp = float(np.max(np.abs(seg)))
    yy = int((y1 + y0) / 2 - amp * (y1 - y0) * 0.45)
    d.line([(x, yy), (x, 2 * ((y0 + y1) // 2) - yy)], fill=(80, 150, 210))
# centreline
d.line([(x0, (y0 + y1)//2), (x1, (y0 + y1)//2)], fill=(70, 80, 95))

events = [
    (0.958, "warn 1"), (1.292, "warn 2"), (1.625, "warn 3"),
    (2.625, "pin 0"), (2.875, "pin 1"), (3.125, "pin 2"), (3.375, "pin 3"),
    (5.042, "door start"), (8.125, "stop thud"), (8.708, "green beep"),
]
for idx, (t, label) in enumerate(events):
    x = x0 + int(t / 10.0 * (x1 - x0))
    d.line([(x, y0), (x, y1)], fill=(190, 150, 80), width=1)
    yoff = (idx % 2) * 26
    d.text((x + 3, y0 + 4 + yoff), label, font=font(14), fill=(210, 190, 150))
for k in range(11):
    x = x0 + int(k / 10.0 * (x1 - x0))
    d.text((x - 8, y1 + 8), f"{k}s", font=font(14), fill=(145, 152, 165))
d.text((30, 620), "RMS -21 dB / peak -5.2 dB / 48 kHz mono / 10.0 s", font=font(18), fill=(145, 152, 165))
img2.save(os.path.join(DOCS, "audio_events.png"))
print("AUDIO_GRAPH", os.path.join(DOCS, "audio_events.png"))
