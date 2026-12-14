"""Generate a compact validation chart without a plotting library."""

from __future__ import annotations

import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))

from reusable import AverageSpeedChainDrive, PolygonChainDrive, make_polygon_chain_path


W, H = 1200, 820


def points(ax, ay, aw, ah, xs, ys, x0, x1, y0, y1):
    return [
        (int(ax + (x - x0) / (x1 - x0) * aw), int(ay + ah - (y - y0) / (y1 - y0) * ah))
        for x, y in zip(xs, ys)
    ]


def main() -> None:
    p, z1, z2 = 0.0127, 15, 30
    path = make_polygon_chain_path(p, z1, z2, 0.30)
    poly = PolygonChainDrive(path, 2 * math.pi)
    avg = AverageSpeedChainDrive(path, 2 * math.pi)
    n = 600
    th = [2 * math.pi * i / n for i in range(n + 1)]
    ts = [x / poly.omega_a for x in th]
    s_poly = [poly.displacement(t) for t in ts]
    s_avg = [avg.displacement(t) for t in ts]
    v_poly = [poly.speed(t) for t in ts]
    v_avg = [avg.chain_speed_avg for _ in ts]
    thb = [poly.theta_b(t) for t in ts]
    diff = [a - b for a, b in zip(s_poly, s_avg)]

    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    panels = [(60, 70, 510, 290), (660, 70, 480, 290), (60, 500, 510, 260), (660, 500, 480, 260)]
    titles = [
        "Displacement: polygon integral vs average",
        "Instantaneous speed and polygon band",
        "Driven sprocket B angle (unwrapped)",
        "Position correction polygon - average",
    ]
    xlabels = ["A angle (deg)", "A angle (deg)", "A angle (deg)", "A angle (deg)"]
    ylabels = ["s (m)", "v (m/s)", "angle (rad)", "delta s (m)"]

    for (ax, ay, aw, ah), title, xl, yl in zip(panels, titles, xlabels, ylabels):
        d.rectangle([ax, ay, ax + aw, ay + ah], outline="black")
        d.text((ax, ay - 24), title, fill="black")
        d.text((ax + aw // 2, ay + ah + 8), xl, fill="black")
        d.text((ax - 46, ay + ah - 18), yl, fill="black")

    xdeg = [math.degrees(x) for x in th]
    # displacement
    ax, ay, aw, ah = panels[0]
    ymax1 = max(s_poly)
    d.line(points(ax, ay, aw, ah, xdeg, s_poly, 0, 360, 0, ymax1), fill="blue", width=2)
    d.line(points(ax, ay, aw, ah, xdeg, s_avg, 0, 360, 0, ymax1), fill="orange", width=2)
    d.text((ax + 10, ay + 8), "blue polygon   orange average", fill="black")

    # speed
    ax, ay, aw, ah = panels[1]
    vmax = max(v_poly) * 1.08
    d.line(points(ax, ay, aw, ah, xdeg, v_poly, 0, 360, 0, vmax), fill="blue", width=2)
    d.line(points(ax, ay, aw, ah, xdeg, v_avg, 0, 360, 0, vmax), fill="orange", width=2)
    d.text((ax + 10, ay + 8), "blue v=wRcos(phi)   orange v_avg", fill="black")

    # B angle
    ax, ay, aw, ah = panels[2]
    bmax = max(thb)
    d.line(points(ax, ay, aw, ah, xdeg, thb, 0, 360, 0, bmax), fill="green", width=2)
    d.text((ax + 10, ay + 8), "average ratio 0.5 at one A revolution", fill="black")

    # correction
    ax, ay, aw, ah = panels[3]
    dmin, dmax = min(diff), max(diff)
    d.line(points(ax, ay, aw, ah, xdeg, diff, 0, 360, dmin, dmax), fill="red", width=2)
    d.text((ax + 10, ay + 8), f"range {dmin:.6f} .. {dmax:.6f} m", fill="black")

    d.text((60, 20), "Polygon chain phase integration validation (p=0.0127 m, z1=15, z2=30)", fill="black")
    img.save(HERE / "polygon_phase_curves.png")


if __name__ == "__main__":
    main()
