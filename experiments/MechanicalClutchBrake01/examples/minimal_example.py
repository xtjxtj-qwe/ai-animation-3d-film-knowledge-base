"""Minimal example: multi-plate clutch + disc brake, no Blender needed.

Run from the repository root::

    python experiments/MechanicalClutchBrake01/examples/minimal_example.py

It prints (1) the ideal capacities under the two mean-radius hypotheses,
(2) a clutch engagement run checked against the closed-form lock estimate,
(3) a brake stop checked against ``t = I*w/T``, and (4) a combined run where
the brake out-torques the clutch and the shaft is dragged to a stop.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
if str(REPO) not in sys.path:
    sys.path.insert(0, str(REPO))

from experiments.MechanicalClutchBrake01.reusable import (  # noqa: E402
    BrakeDrive,
    BrakeSpec,
    ClutchDrive,
    ClutchSpec,
    CombinedDrive,
)


def line(title: str) -> None:
    print()
    print(title)
    print("-" * len(title))


def main() -> None:
    clutch = ClutchSpec()
    brake = BrakeSpec()

    line("1. ideal torque capacity (algebra only)")
    print(f"clutch faces z = {clutch.friction_faces} "
          f"({clutch.friction_plates} driven plates, {clutch.stack_members} members)")
    print(f"r_mean uniform wear     = {clutch.r_mean_uniform_wear * 1000:.3f} mm")
    print(f"r_mean uniform pressure = {clutch.r_mean_uniform_pressure * 1000:.3f} mm "
          f"({clutch.mean_radius_spread * 100:.2f} % higher)")
    print(f"T (uniform wear)     = {clutch.capacity_uniform_wear:.3f} N*m")
    print(f"T (uniform pressure) = {clutch.capacity_uniform_pressure:.3f} N*m")
    print(f"piston travel        = {clutch.piston_travel_m * 1000:.3f} mm "
          f"(pack {clutch.pack_length_open_m * 1000:.1f} -> "
          f"{clutch.pack_length_closed_m * 1000:.1f} mm)")

    drive = ClutchDrive(clutch)
    print(f"dT/dmu = {drive.capacity_slope('mu'):.2f} N*m per unit mu, "
          f"dT/dF = {drive.capacity_slope('force'):.5f} N*m per N")

    line("2. clutch engagement (teaching-grade 1-DOF slip model)")
    omega_in = 25.0
    result = drive.run(1.5, 1e-4, lambda t: omega_in, lambda t: 1.0, 0.0)
    estimate = drive.lock_time_estimate(omega_in)
    print(f"lock time, integrated = {result.time_to_lock_s * 1000:.2f} ms")
    print(f"lock time, I*w/T      = {estimate * 1000:.2f} ms")
    print(f"peak slip = {result.peak_slip_rad_s:.3f} rad/s, "
          f"slip energy = {result.slip_energy_j:.3f} J, final slip = {result.final_slip:.1e}")

    line("3. brake stop (constant Coulomb torque)")
    bdrive = BrakeDrive(brake)
    t_ideal = bdrive.stop_time_ideal(omega_in)
    print(f"T_brake = {brake.torque():.3f} N*m (uniform wear), "
          f"{brake.torque(uniform_pressure=True):.3f} N*m (uniform pressure)")
    print(f"stop time ideal = {t_ideal * 1000:.2f} ms, "
          f"stopping angle = {bdrive.stop_angle_ideal(omega_in) * 180 / math.pi:.3f} deg")
    stop = bdrive.run(0.1, 1e-5, omega_in, lambda t: True)
    print(f"stop time integrated = {stop.stop_time_s * 1000:.2f} ms, "
          f"angle = {stop.stopping_angle_rad * 180 / math.pi:.3f} deg, "
          f"heat = {stop.heat_j:.3f} J")
    print(f"kinetic energy 0.5*I*w^2 = "
          f"{0.5 * brake.disc_inertia_kgm2 * omega_in ** 2:.3f} J")
    print(f"speed never increases: {stop.speed_never_increases}")
    free = bdrive.run(0.2, 1e-5, omega_in, lambda t: False)
    print(f"pads released: speed stays {free.final_omega:.3f} rad/s "
          f"(no torque once released)")

    line("4. clutch + brake on one shaft")
    weak = ClutchSpec(clamp_force_n=300.0)          # capacity well below the brake
    combo = CombinedDrive(weak, brake, inertia_kgm2=0.045)
    print(f"clutch capacity at 300 N = {combo.clutch_drive.capacity(1.0):.3f} N*m "
          f"vs brake torque {brake.torque():.3f} N*m")
    run = combo.run(1.2, 1e-4, lambda t: omega_in, lambda t: 1.0, lambda t: t >= 0.4)
    print(f"final speed = {run.final_omega:.6f} rad/s "
          f"(0 means the pads won), turned {run.final_angle * 180 / math.pi:.1f} deg")
    locked_after = [s.t for s in run.states if s.t > 0.4 and abs(s.omega) <= 1e-9]
    print(f"stopped at t = {locked_after[0]:.3f} s and stayed stopped: "
          f"{all(s.omega == 0.0 for s in run.states if s.t >= locked_after[0])}")
    print()
    print("MINIMAL_EXAMPLE_OK")


if __name__ == "__main__":
    main()