"""Radial cam with translating roller follower, planar X-Z model.

Coordinates: cam centre at the origin of the local X-Z plane.
At cam angle theta the follower axis is world +Z.  In the cam-fixed
frame the follower axis is at angle (90 deg - theta); the pitch point is
P(theta) = R(theta) * (sin theta, cos theta).
R(theta) = Rb + Rr + s(theta).

The working cam profile is the inward normal offset of the pitch curve
by the roller radius Rr:
    C(theta) = P(theta) - Rr * n(theta)
where n is the outward unit normal of the pitch curve.  This is the
actual work profile, not the pitch curve.

Motion law: 0-90 rise, 90-150 high dwell, 150-270 return, 270-360 low
dwell.  The main law is 3-4-5 polynomial; a harmonic law is included for
comparison only.
"""

import math

RB = 1.50
RR = 0.25
H = 1.00
OMEGA_DEG_S = 180.0  # 0.5 rev/s
OMEGA_RAD_S = math.radians(OMEGA_DEG_S)
BETA_RISE_DEG = 90.0
BETA_RETURN_DEG = 120.0


def _p345(u):
    return 10.0 * u ** 3 - 15.0 * u ** 4 + 6.0 * u ** 5


def _dp345(u):
    return 30.0 * u ** 2 - 60.0 * u ** 3 + 30.0 * u ** 4


def _d2p345(u):
    return 60.0 * u - 180.0 * u ** 2 + 120.0 * u ** 3


def phase(theta_deg):
    t = theta_deg % 360.0
    if t < 90.0:
        return "rise"
    if t < 150.0:
        return "dwell_high"
    if t < 270.0:
        return "return"
    return "dwell_low"


def motion(theta_deg, law="345"):
    """Return s, ds/dtheta, d2s/dtheta2 (theta in radians internally)."""
    t = theta_deg % 360.0
    if law == "345":
        if t < 90.0:
            beta = math.radians(BETA_RISE_DEG)
            u = math.radians(t) / beta
            return H * _p345(u), H / beta * _dp345(u), H / (beta ** 2) * _d2p345(u)
        if t < 150.0:
            return H, 0.0, 0.0
        if t < 270.0:
            beta = math.radians(BETA_RETURN_DEG)
            u = math.radians(t - 150.0) / beta
            return H * (1.0 - _p345(u)), -H / beta * _dp345(u), -H / (beta ** 2) * _d2p345(u)
        return 0.0, 0.0, 0.0
    elif law == "harmonic":
        if t < 90.0:
            beta = math.radians(BETA_RISE_DEG)
            u = math.radians(t) / beta
            return (
                0.5 * H * (1.0 - math.cos(math.pi * u)),
                0.5 * H * (math.pi / beta) * math.sin(math.pi * u),
                0.5 * H * (math.pi / beta) ** 2 * math.cos(math.pi * u),
            )
        if t < 150.0:
            return H, 0.0, 0.0
        if t < 270.0:
            beta = math.radians(BETA_RETURN_DEG)
            u = math.radians(t - 150.0) / beta
            return (
                0.5 * H * (1.0 + math.cos(math.pi * u)),
                -0.5 * H * (math.pi / beta) * math.sin(math.pi * u),
                -0.5 * H * (math.pi / beta) ** 2 * math.cos(math.pi * u),
            )
        return 0.0, 0.0, 0.0
    raise ValueError("law must be 345 or harmonic")


def state(theta_deg, law="345", rb=RB, rr=RR):
    s, ds, d2s = motion(theta_deg, law)
    th = math.radians(theta_deg % 360.0)
    R = rb + rr + s
    # Pitch point, cam-fixed coordinates.
    px = R * math.sin(th)
    pz = R * math.cos(th)
    # dR/dtheta = ds/dtheta; the derivatives are per radian.
    dx = ds * math.sin(th) + R * math.cos(th)
    dz = ds * math.cos(th) - R * math.sin(th)
    seg = math.hypot(dx, dz)
    nx = -dz / seg
    nz = dx / seg
    # Outward normal.  At base radius this equals (sin theta, cos theta).
    cx = px - rr * nx
    cz = pz - rr * nz
    profile_r = math.hypot(cx, cz)
    # Follower direction in the cam-fixed frame.
    fx = math.sin(th)
    fz = math.cos(th)
    dot = max(-1.0, min(1.0, nx * fx + nz * fz))
    pressure = math.degrees(math.acos(dot))
    return {
        "theta_deg": theta_deg % 360.0,
        "phase": phase(theta_deg),
        "s": s,
        "ds_dtheta": ds,
        "d2s_dtheta2": d2s,
        "v": OMEGA_RAD_S * ds,
        "a": OMEGA_RAD_S * OMEGA_RAD_S * d2s,
        "R_pitch": R,
        "pitch_x": px,
        "pitch_z": pz,
        "normal_x": nx,
        "normal_z": nz,
        "profile_x": cx,
        "profile_z": cz,
        "profile_radius": profile_r,
        "pressure_angle_deg": pressure,
    }


def profile_points(n=1440, law="345", rb=RB, rr=RR):
    pts = []
    for i in range(n + 1):
        theta = 360.0 * i / float(n)
        p = state(theta, law=law, rb=rb, rr=rr)
        pts.append((p["profile_x"], p["profile_z"]))
    # The last point must equal the first; keep closed list for Blender.
    pts[-1] = pts[0]
    return pts


def segment_intersections(points):
    """Count proper self-intersections of a closed polyline (brute force)."""
    n = len(points) - 1
    count = 0
    bad = []
    for i in range(n):
        a = points[i]
        b = points[i + 1]
        for j in range(i + 2, n):
            if i == 0 and j == n - 1:
                continue
            c = points[j]
            d = points[j + 1]

            def cross(o, p, q):
                return (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])

            def on_seg(o, p, q):
                return min(o[0], q[0]) <= p[0] <= max(o[0], q[0]) and min(o[1], q[1]) <= p[1] <= max(o[1], q[1])

            d1 = cross(c, d, a)
            d2 = cross(c, d, b)
            d3 = cross(a, b, c)
            d4 = cross(a, b, d)
            hit = False
            if ((d1 > 0 and d2 < 0) or (d1 < 0 and d2 > 0)) and ((d3 > 0 and d4 < 0) or (d3 < 0 and d4 > 0)):
                hit = True
            elif abs(d1) < 1e-12 and on_seg(c, d, a):
                hit = True
            elif abs(d2) < 1e-12 and on_seg(c, d, b):
                hit = True
            elif abs(d3) < 1e-12 and on_seg(a, b, c):
                hit = True
            elif abs(d4) < 1e-12 and on_seg(a, b, d):
                hit = True
            if hit:
                count += 1
                if len(bad) < 10:
                    bad.append((i, j))
    return count, bad


def curvature(points):
    """Discrete signed curvature of a closed polyline (positive = CCW/convex)."""
    n = len(points)
    out = []
    for i in range(n):
        p0 = points[(i - 1) % (n - 1)]
        p1 = points[i]
        p2 = points[(i + 1) % (n - 1)]
        a = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
        b = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        c = math.hypot(p2[0] - p0[0], p2[1] - p0[1])
        area2 = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0])
        denom = a * b * c
        kappa = 2.0 * area2 / denom if denom > 1e-12 else 0.0
        out.append((i, kappa, (1.0 / abs(kappa)) if abs(kappa) > 1e-12 else float("inf")))
    return out
