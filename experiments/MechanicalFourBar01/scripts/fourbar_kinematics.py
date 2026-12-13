"""Closed-form kinematics for the planar four-bar linkage used in this experiment.

Coordinates are in the X-Z plane.  A and D are fixed on the ground link.
Angles are measured from +X toward +Z.  The mechanism is solved as a
crank-rocker with the same assembly branch at every input angle.
"""

import math

# Link lengths in scene units (metres).
GROUND_AD = 4.0
CRANK_AB = 1.5
COUPLER_BC = 3.1
ROCKER_CD = 2.6

# Fixed pivots in the X-Z plane (y = 0).
A = (0.0, 0.0)
D = (GROUND_AD, 0.0)

# The +1 branch is the one that puts C above the directed line B -> D at
# theta = 0.  It is kept fixed for the full revolution; no nearest-solution
# switching is used.
BRANCH_SIGN = 1


def _unit(v):
    n = math.hypot(v[0], v[1])
    if n == 0.0:
        raise ValueError("zero-length vector")
    return (v[0] / n, v[1] / n)


def solve(theta_deg):
    """Solve the four-bar for a crank angle.

    Returns a dict in the X-Z plane.  Raises if the two circles do not
    intersect, which should not happen for this Grashof crank-rocker over a
    complete revolution.
    """
    theta = math.radians(theta_deg)
    bx = A[0] + CRANK_AB * math.cos(theta)
    bz = A[1] + CRANK_AB * math.sin(theta)
    B = (bx, bz)

    # Intersect circle(B, BC) with circle(D, CD).
    dx = D[0] - B[0]
    dz = D[1] - B[1]
    d = math.hypot(dx, dz)
    if d == 0.0:
        raise ValueError("B and D coincide")

    a = (COUPLER_BC * COUPLER_BC - ROCKER_CD * ROCKER_CD + d * d) / (2.0 * d)
    h2 = COUPLER_BC * COUPLER_BC - a * a
    if h2 < -1e-9:
        raise ValueError("circle intersection failed: h2=%r" % h2)
    h = math.sqrt(max(0.0, h2))

    ux, uz = dx / d, dz / d
    # Left normal of B -> D. At theta=0 this is +Z, i.e. the upper branch.
    nx, nz = -uz, ux
    mx = B[0] + a * ux
    mz = B[1] + a * uz
    C = (mx + BRANCH_SIGN * h * nx, mz + BRANCH_SIGN * h * nz)

    # Link vectors.
    ab = (B[0] - A[0], B[1] - A[1])
    bc = (C[0] - B[0], C[1] - B[1])
    cd = (C[0] - D[0], C[1] - D[1])
    da = (A[0] - D[0], A[1] - D[1])

    ab_len = math.hypot(*ab)
    bc_len = math.hypot(*bc)
    cd_len = math.hypot(*cd)
    da_len = math.hypot(*da)

    # Angles in the X-Z plane, +X toward +Z.
    crank_angle = math.degrees(math.atan2(ab[1], ab[0])) % 360.0
    coupler_angle = math.degrees(math.atan2(bc[1], bc[0]))
    rocker_angle = math.degrees(math.atan2(cd[1], cd[0]))
    ground_angle = math.degrees(math.atan2(da[1], da[0]))

    # Angle between crank A->B and coupler B->C.  Near 0 or 180 deg means
    # crank and coupler are collinear: the rocker is at a limit position.
    crank_coupler = _angle_between(ab, bc)
    # Transmission angle: angle at C between C->B and C->D.  The raw angle is
    # 0..180; the effective (acute) value is also reported because force
    # transmission is poor near either 0 or 180.
    cb = (-bc[0], -bc[1])
    cd_from_c = (D[0] - C[0], D[1] - C[1])
    mu_raw = _angle_between(cb, cd_from_c)
    mu_eff = min(mu_raw, 180.0 - mu_raw)

    closure = max(
        abs(ab_len - CRANK_AB),
        abs(bc_len - COUPLER_BC),
        abs(cd_len - ROCKER_CD),
        abs(da_len - GROUND_AD),
    )

    return {
        "theta_deg": theta_deg,
        "A": A,
        "B": B,
        "C": C,
        "D": D,
        "crank_angle_deg": crank_angle,
        "coupler_angle_deg": coupler_angle,
        "rocker_angle_deg": rocker_angle,
        "ground_angle_deg": ground_angle,
        "crank_coupler_deg": crank_coupler,
        "transmission_deg": mu_raw,
        "transmission_effective_deg": mu_eff,
        "closure_error_m": closure,
        "AB_len": ab_len,
        "BC_len": bc_len,
        "CD_len": cd_len,
        "DA_len": da_len,
        "branch_sign": BRANCH_SIGN,
    }


def _angle_between(v1, v2):
    n1 = math.hypot(v1[0], v1[1])
    n2 = math.hypot(v2[0], v2[1])
    if n1 == 0.0 or n2 == 0.0:
        raise ValueError("zero-length vector")
    c = max(-1.0, min(1.0, (v1[0] * v2[0] + v1[1] * v2[1]) / (n1 * n2)))
    return math.degrees(math.acos(c))


def unwrap_deg(prev, current):
    """Unwrap an angle sequence to the branch nearest the previous value."""
    while current - prev > 180.0:
        current -= 360.0
    while current - prev < -180.0:
        current += 360.0
    return current
