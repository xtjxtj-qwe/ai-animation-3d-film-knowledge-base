import math
import sys

sys.path.insert(0, "scripts")
import cam_kinematics as c

pts = c.profile_points(1440)


def dmin(px, pz):
    best = 1e9
    for i in range(len(pts) - 1):
        ax, az = pts[i]
        bx, bz = pts[i + 1]
        vx, vz = bx - ax, bz - az
        wx, wz = px - ax, pz - az
        vv = vx * vx + vz * vz
        t = max(0.0, min(1.0, (wx * vx + wz * vz) / vv)) if vv > 1e-12 else 0.0
        qx, qz = ax + t * vx, az + t * vz
        best = min(best, math.hypot(px - qx, pz - qz))
    return best


vals = []
for i in range(192):
    th = 7.5 * i
    s = c.state(th)["s"]
    R = c.RB + c.RR + s
    tr = math.radians(th)
    px = R * math.sin(tr)
    pz = R * math.cos(tr)
    vals.append(dmin(px, pz) - c.RR)

print("gap min/max", min(vals), max(vals))
print("worst frames", min(range(192), key=lambda i: vals[i]), max(range(192), key=lambda i: vals[i]))
print("pen count", sum(1 for v in vals if v < 0))
print("pressure max", max(c.state(7.5 * i)["pressure_angle_deg"] for i in range(192)))
print("curvature min radius", min(k[2] for k in c.curvature(pts)))
