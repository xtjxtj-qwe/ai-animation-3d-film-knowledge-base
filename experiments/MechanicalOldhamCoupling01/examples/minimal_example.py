"""Minimal, Blender-free example: the Oldham coupling in three offset sizes.

Run from the experiment directory:

    python examples/minimal_example.py

No Blender import, no absolute scene paths -- the module works on its own.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO))

from experiments.MechanicalOldhamCoupling01.reusable import (  # noqa: E402
    OldhamCoupling,
    OldhamSpec,
)

CASES = (("A", 0.002), ("B", 0.005), ("C", 0.010))

print("Oldham coupling -- ideal kinematics, standard library only")
print()
print("case   e(mm)  R_orbit(mm)  slide(mm)  ratio  slot_w(mm)  slot_len(mm)  jaw_ok")
for name, offset in CASES:
    spec = OldhamSpec(offset_m=offset)
    joint = OldhamCoupling(spec)
    m = joint.measures(samples=720)
    print("{:<5} {:>6.1f} {:>11.2f} {:>10.2f} {:>7.1f} {:>11.3f} {:>12.1f} {:>8}".format(
        name,
        spec.offset_m * 1000.0,
        m["orbit_radius_measured_m"] * 1000.0,
        m["slide_input_amplitude_m"] * 1000.0,
        joint.output_ratio(0.7),
        spec.slot_width_m * 1000.0,
        spec.required_slot_length_m * 1000.0,
        "yes" if spec.jaw_radius_m >= spec.offset_m + spec.disc_radius_m else "no",
    ))

print()
print("Case C (e = 10 mm): disc centre and both slides over one input turn")
print("theta    centre_y   centre_z   |C|      slide_in  slide_out  disc_twist")
for deg in range(0, 360, 45):
    theta = math.radians(deg)
    st = OldhamCoupling(OldhamSpec(offset_m=0.010)).sample(theta)
    cy, cz = st.centre_xy
    print("{:>5.0f}  {:>9.4f}  {:>9.4f}  {:>7.4f}  {:>8.4f}  {:>9.4f}  {:>10.1f}".format(
        deg, cy * 1000.0, cz * 1000.0, math.hypot(cy, cz) * 1000.0,
        st.slide_input_m * 1000.0, st.slide_output_m * 1000.0,
        math.degrees(st.disc_twist_rad)))

print()
print("Reading: |C| stays at e/2 = 5 mm while the centre goes twice around per")
print("input turn; the disc twist equals theta (1:1, same direction); each slide")
print("swings +-e = +-10 mm and the two are 90 deg out of phase.")