"""Closed-form planar slider-crank kinematics for the X-Z plane.

A is the fixed crank centre.  The guide is horizontal along +X at z = A_z.
The slider is constrained to x, with the same root branch (+sqrt) every
frame.  Units are metres and degrees unless noted.
"""

import math

CRANK_R = 1.0
ROD_L = 3.0
OMEGA_DEG_S = 360.0  # nominal 1 rev/s
OMEGA_RAD_S = math.radians(OMEGA_DEG_S)


def solve(theta_deg, r=CRANK_R, rod_l=ROD_L):
    """Return slider-crank state at a crank angle.

    Local coordinates: A=(0,0), slider line z=0, C=(x,0).
    The branch +sqrt keeps C on the positive side of the crank pin; the
    slider never jumps to the other root.
    """
    th = math.radians(theta_deg)
    bx = r * math.cos(th)
    bz = r * math.sin(th)

    # x = r cos(theta) + sqrt(L^2 - r^2 sin^2(theta))
    q = rod_l * rod_l - (r * r) * (math.sin(th) ** 2)
    if q < -1e-12:
        raise ValueError("slider crank root is negative: %r" % q)
    s = math.sqrt(max(0.0, q))
    cx = bx + s
    cz = 0.0

    # Analytic derivatives with respect to theta.
    dx_dtheta = -r * math.sin(th) * (1.0 + r * math.cos(th) / s)
    d2x_dtheta2 = (
        -r * math.cos(th) * (1.0 + r * math.cos(th) / s)
        + (r * r) * (math.sin(th) ** 2) * (rod_l * rod_l - r * r) / (s ** 3)
    )

    v = OMEGA_RAD_S * dx_dtheta
    a = OMEGA_RAD_S * OMEGA_RAD_S * d2x_dtheta2

    rod_angle = math.degrees(math.atan2(cz - bz, cx - bx))
    crank_len = math.hypot(bx, bz)
    rod_len = math.hypot(cx - bx, cz - bz)
    closure = max(abs(crank_len - r), abs(rod_len - rod_l))

    return {
        "theta_deg": theta_deg,
        "A": (0.0, 0.0),
        "B": (bx, bz),
        "C": (cx, cz),
        "crank_len": crank_len,
        "rod_len": rod_len,
        "rod_angle_deg": rod_angle,
        "closure_error_m": closure,
        "x": cx,
        "v": v,
        "a": a,
        "root": s,
        "branch_sign": 1,
        "rod_l": rod_l,
        "r": r,
    }


def unwrap_deg(prev, cur):
    while cur - prev > 180.0:
        cur -= 360.0
    while cur - prev < -180.0:
        cur += 360.0
    return cur
