import os
import json
import math
from PIL import Image, ImageDraw, ImageFont

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalHingePiston01"
DOCS = os.path.join(BASE, "docs")
FRAMES = os.path.join(BASE, "frames")

def font(sz, bold=False):
    p = "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf"
    return ImageFont.truetype(p, sz)

with open(os.path.join(DOCS, "motion_data.json"), encoding="utf-8") as f:
    data = json.load(f)
with open(os.path.join(DOCS, "mechanism_check.json"), encoding="utf-8") as f:
    check = json.load(f)

# ---------------------------------------------------------------- contact
items = [(1, "f001  0 deg / idle"),
         (60, "f060  18 deg"),
         (96, "f096  50.4 deg"),
         (144, "f144  95 deg / stop"),
         (168, "f168  hold"),
         (192, "f192  hold")]
tile_w, tile_h = 640, 360
W, H = 3*tile_w, 90 + 2*(tile_h+30)
img = Image.new("RGB", (W, H), (16,18,22))
d = ImageDraw.Draw(img)
d.text((28,20), "MECHANICAL HINGE / PISTON 01 — 8s / 1280x720 / 24fps / 192 frames", font=font(26,bold=True), fill=(225,230,240))
for i,(f,label) in enumerate(items):
    x=(i%3)*tile_w; y=80+(i//3)*(tile_h+30)
    p=os.path.join(FRAMES, f"frame_{f:04d}.png")
    im=Image.open(p).convert("RGB").resize((tile_w,tile_h), Image.LANCZOS)
    img.paste(im,(x,y))
    d.rectangle([x,y,x+tile_w-1,y+tile_h-1], outline=(55,62,72))
    d.text((x+8,y+tile_h+5), label, font=font(18), fill=(210,216,228))
img.save(os.path.join(DOCS,"contact_sheet.png"))
print("CONTACT", os.path.join(DOCS,"contact_sheet.png"))

# ---------------------------------------------------------------- curves
W,H=1600,900
img=Image.new("RGB",(W,H),(16,18,22)); d=ImageDraw.Draw(img)
d.text((30,20),"MECHANICAL HINGE / PISTON 01 — evaluated motion (actual blend)",font=font(25,bold=True),fill=(225,230,240))

x0,x1=90,1530
panels=[(110,310,"door angle (deg)", "door_angle_deg", (210,140,70), (0,100)),
        (350,560,"span between base and clevis (m)", "span_m", (80,150,210), (1.9,2.75)),
        (600,790,"rod extension speed (m/s)", "rod_speed_m_s", (90,190,130), (0,0.26))]
for py0,py1,title,key,color,vrange in panels:
    d.text((x0,py0-30),title,font=font(20),fill=(200,206,218))
    d.rectangle([x0,py0,x1,py1],fill=(24,27,33),outline=(50,56,66))
    vmin,vmax=vrange
    for k in range(9):
        yy=py1-(k/8)*(py1-py0)
        d.line([(x0,yy),(x1,yy)],fill=(38,43,52))
        d.text((x0-55,yy-8),f"{vmin+(vmax-vmin)*k/8:.2f}",font=font(12),fill=(125,132,145))
    pts=[]
    for r in data:
        x=x0+(r["time_s"]/8.0)*(x1-x0)
        y=py1-((r[key]-vmin)/(vmax-vmin))*(py1-py0)
        pts.append((x,y))
    d.line(pts,fill=color,width=3)
    for sec in (1.0,6.0):
        x=x0+(sec/8.0)*(x1-x0)
        d.line([(x,py0),(x,py1)],fill=(190,150,80),width=1)
        d.text((x+4,py0+4),f"{sec:.0f}s",font=font(13),fill=(210,190,150))
for k in range(9):
    x=x0+(k/8)*(x1-x0)
    d.text((x-7,H-75),f"{k}s",font=font(13),fill=(145,152,165))
d.text((30,850),f"span {check['span_start_m']:.3f} -> {check['span_end_m']:.3f} m; extension {check['rod_extension_start_m']:.3f} -> {check['rod_extension_end_m']:.3f} m; max gap {check['connection_gap_max_m']:.1e} m; hinge drift {check['hinge_drift_max_m']:.1e} m",font=font(16),fill=(145,152,165))
img.save(os.path.join(DOCS,"door_piston_curves.png"))
print("CURVES", os.path.join(DOCS,"door_piston_curves.png"))

# ---------------------------------------------------------------- top view schematic
W,H=1600,800
img=Image.new("RGB",(W,H),(16,18,22)); d=ImageDraw.Draw(img)
d.text((30,20),"MECHANICAL HINGE / PISTON 01 — top view of the solved geometry",font=font(24,bold=True),fill=(225,230,240))
x0,y0,x1,y1=90,120,1530,690
d.rectangle([x0,y0,x1,y1],fill=(24,27,33),outline=(50,56,66))

# world bounds
wx0,wx1=-1.6,2.3
wy0,wy1=-1.4,0.9
def P(wx,wy):
    px=x0+(wx-wx0)/(wx1-wx0)*(x1-x0)
    py=y1-(wy-wy0)/(wy1-wy0)*(y1-y0)
    return (px,py)
# grid 0.5 m
for gx in range(-1,3):
    x= P(gx,0)[0]
    d.line([(x,y0),(x,y1)],fill=(38,43,52))
    d.text((x+2,y1+6),f"x={gx}",font=font(12),fill=(120,127,140))
for gy in (-1,0):
    y=P(0,gy)[1]
    d.line([(x0,y),(x1,y)],fill=(38,43,52))
    d.text((x0-50,y-8),f"y={gy}",font=font(12),fill=(120,127,140))

Hw=(-0.8,0.0); Bw=(1.55,-0.95)
r=math.sqrt(0.5**2+0.18**2)
# arc
arc=[]
for i in range(181):
    th=math.radians(95*i/180)
    wx=Hw[0]+0.5*math.cos(th)-(-0.18)*math.sin(th)
    wy=Hw[1]+0.5*math.sin(th)+(-0.18)*math.cos(th)
    arc.append(P(wx,wy))
d.line(arc,fill=(150,120,70),width=2)
# key positions
for f,label,color in [(1,"0 deg",(210,140,70)),(96,"50.4 deg",(230,190,80)),(144,"95 deg",(235,120,70))]:
    rw=data[f-1]
    cw=rw["clevis_world"]; bw=rw["base_world"]
    d.line([P(Hw[0],Hw[1]),P(cw[0],cw[1])],fill=color,width=4)
    d.line([P(bw[0],bw[1]),P(cw[0],cw[1])],fill=(80,150,210),width=2)
    d.ellipse([P(cw[0],cw[1])[0]-4,P(cw[0],cw[1])[1]-4,P(cw[0],cw[1])[0]+4,P(cw[0],cw[1])[1]+4],fill=(80,220,120))
# hinge point
hx,hy=P(*Hw); bx,by=P(*Bw)
d.line([(hx-12,hy),(hx+12,hy)],fill=(220,220,220),width=3)
d.line([(hx,hy-12),(hx,hy+12)],fill=(220,220,220),width=3)
d.text((hx+8,hy-30),"fixed hinge H",font=font(15),fill=(220,220,220))
d.ellipse([bx-6,by-6,bx+6,by+6],fill=(230,80,60))
d.text((bx+8,by+6),"cylinder base B (fixed)",font=font(15),fill=(235,120,100))
d.text((P(-.3,-.18)[0]+8,P(-.3,-.18)[1]+8),"clevis P at 0 deg",font=font(14),fill=(80,220,120))
d.text((40,720),f"P local relative to H = (0.50, -0.18, 0.15) m; |B-P| = {check['span_start_m']:.3f} m at 0 deg -> {check['span_end_m']:.3f} m at 95 deg. Rod length is computed from this distance; door angle is the input.",font=font(16),fill=(145,152,165))
img.save(os.path.join(DOCS,"mechanism_schematic.png"))
print("SCHEMATIC", os.path.join(DOCS,"mechanism_schematic.png"))
