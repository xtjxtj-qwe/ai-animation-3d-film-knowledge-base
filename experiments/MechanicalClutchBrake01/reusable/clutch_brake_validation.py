"""Checks for the clutch and brake models.

Groups:
``clutch_geom``  -- z, the two mean-radius hypotheses, axial stack;
``clutch_cap``   -- how the ideal capacity responds to mu, F, r;
``clutch_run``   -- separated / engaging / locked behaviour of the 1-DOF model;
``brake_geom``   -- effective radius, pad area, clamp geometry;
``brake_run``    -- deceleration, stopping time/angle/energy, release;
``guard``        -- invalid parameters raise.
"""

from __future__ import annotations

import math

from .brake_geometry import BrakeSpec
from .brake_torque import BrakeDrive
from .clutch_geometry import ClutchSpec, clutch_stack_offsets
from .clutch_torque import ClutchDrive

OMEGA_IN = 25.0      # rad/s
DT = 1e-4            # s, clutch integration step (slip lasts ~0.5 s)
DT_BRAKE = 1e-5      # s, brake integration step (a stop takes ~0.012 s here)


def _ramp(t: float, t0: float, t1: float) -> float:
    if t <= t0:
        return 0.0
    if t >= t1:
        return 1.0
    return (t - t0) / (t1 - t0)


def validate_clutch_brake(clutch: ClutchSpec | None = None,
                          brake: BrakeSpec | None = None) -> dict:
    checks: list = []

    def check(group: str, name: str, ok: bool, detail=None) -> None:
        entry = {"group": group, "name": name, "ok": bool(ok)}
        if detail is not None:
            entry["detail"] = detail
        checks.append(entry)

    cs = clutch or ClutchSpec()
    bs = brake or BrakeSpec()
    cd = ClutchDrive(cs)
    bd = BrakeDrive(bs)

    # ================= clutch geometry ===================================
    check("clutch_geom", "faces_are_twice_plates", cs.friction_faces == 2 * cs.friction_plates,
          cs.friction_faces)
    check("clutch_geom", "faces_override_respected",
          ClutchSpec(friction_plates=3, driving_faces=5).friction_faces == 5)
    check("clutch_geom", "wear_radius_inside_annulus",
          cs.r_inner_m < cs.r_mean_uniform_wear < cs.r_outer_m)
    check("clutch_geom", "pressure_radius_inside_annulus",
          cs.r_inner_m < cs.r_mean_uniform_pressure < cs.r_outer_m)
    check("clutch_geom", "pressure_radius_exceeds_wear_radius",
          cs.r_mean_uniform_pressure > cs.r_mean_uniform_wear,
          cs.mean_radius_spread)
    # closed form for the thin annulus: r_p / r_w -> 1 as ri -> ro
    thin = ClutchSpec(r_inner_m=0.0730, r_outer_m=0.0750)
    check("clutch_geom", "thin_ring_hypotheses_converge",
          abs(thin.r_mean_uniform_pressure / thin.r_mean_uniform_wear - 1.0) < 2e-3,
          thin.mean_radius_spread)
    check("clutch_geom", "push_to_limit_pressure_radius",
          abs(ClutchSpec(r_inner_m=1e-4, r_outer_m=0.075, hub_radius_m=1e-5)
              .r_mean_uniform_pressure / (2.0 / 3.0 * 0.075) - 1.0) < 1e-3)
    check("clutch_geom", "stack_members_is_faces_plus_one",
          cs.stack_members == cs.friction_faces + 1, cs.stack_members)
    check("clutch_geom", "piston_travel_is_gap_times_interfaces",
          abs(cs.piston_travel_m - (cs.stack_members - 1) * cs.plate_gap_m) < 1e-12,
          cs.piston_travel_m)
    check("clutch_geom", "open_stack_longer_than_closed",
          cs.pack_length_open_m > cs.pack_length_closed_m)
    check("clutch_geom", "stack_offsets_monotonic",
          all(b > a for a, b in zip(clutch_stack_offsets(cs, 0.0),
                                    clutch_stack_offsets(cs, 0.0)[1:])))
    check("clutch_geom", "stack_offsets_shrink_when_closing",
          (clutch_stack_offsets(cs, 0.0)[-1] - clutch_stack_offsets(cs, 0.0)[0]) >
          (clutch_stack_offsets(cs, 1.0)[-1] - clutch_stack_offsets(cs, 1.0)[0]))
    check("clutch_geom", "contact_area_matches_annulus",
          abs(cs.contact_area_m2 - math.pi * (cs.r_outer_m ** 2 - cs.r_inner_m ** 2)) < 1e-12)

    # ================= clutch capacity ===================================
    check("clutch_cap", "capacity_formula",
          abs(cs.capacity_uniform_wear
              - cs.friction_faces * cs.mu * cs.clamp_force_n * cs.r_mean_uniform_wear) < 1e-9,
          cs.capacity_uniform_wear)
    check("clutch_cap", "capacity_uniform_pressure_larger",
          cs.capacity_uniform_pressure > cs.capacity_uniform_wear)
    check("clutch_cap", "capacity_scales_with_mu",
          abs(cs.capacity(mu=2 * cs.mu) - 2.0 * cs.capacity_uniform_wear) < 1e-9)
    check("clutch_cap", "capacity_scales_with_force",
          abs(cs.capacity(force_n=0.5 * cs.clamp_force_n) - 0.5 * cs.capacity_uniform_wear) < 1e-9)
    check("clutch_cap", "capacity_scales_with_radius",
          cs.capacity(mu=cs.mu) * 1.0 < ClutchSpec(r_inner_m=cs.r_inner_m,
                                                   r_outer_m=cs.r_outer_m + 0.005).capacity())
    check("clutch_cap", "capacity_slope_mu",
          abs(cd.capacity_slope("mu") - (cs.capacity(mu=cs.mu + 1e-3)
                                         - cs.capacity(mu=cs.mu)) / 1e-3) < 1e-6)
    check("clutch_cap", "capacity_slope_force",
          abs(cd.capacity_slope("force") - (cs.capacity(force_n=cs.clamp_force_n + 1.0)
                                            - cs.capacity(force_n=cs.clamp_force_n)) / 1.0) < 1e-6)
    check("clutch_cap", "capacity_slope_r_outer",
          abs(cd.capacity_slope("r_outer")
              - (ClutchSpec(r_outer_m=cs.r_outer_m + 1e-5).capacity()
                 - cs.capacity()) / 1e-5) < 1e-3)
    check("clutch_cap", "engagement_zero_gives_zero_capacity",
          cd.capacity(engagement=0.0) == 0.0)
    check("clutch_cap", "capacity_linear_in_engagement",
          abs(cd.capacity(engagement=0.25) - 0.25 * cd.capacity(engagement=1.0)) < 1e-12)
    check("clutch_cap", "zero_mu_gives_zero_capacity", cs.capacity(mu=0.0) == 0.0)

    # ================= clutch run ========================================
    separated = cd.run(0.30, DT, lambda t: OMEGA_IN, lambda t: 0.0)
    check("clutch_run", "separated_output_stays_still",
          abs(separated.states[-1].omega_out) < 1e-12, separated.states[-1].omega_out)
    check("clutch_run", "separated_slip_equals_input",
          abs(separated.states[-1].slip - OMEGA_IN) < 1e-12)
    check("clutch_run", "separated_torque_zero",
          all(s.torque == 0.0 for s in separated.states))

    engaged = cd.run(1.20, DT, lambda t: OMEGA_IN, lambda t: _ramp(t, 0.10, 0.65))
    lock_t = engaged.time_to_lock_s
    impulse = sum(s.torque * DT for s in engaged.states)
    momentum = cs.output_inertia_kgm2 * OMEGA_IN
    check("clutch_run", "engaged_output_catches_up",
          abs(engaged.states[-1].omega_out - OMEGA_IN) < 1e-6, engaged.states[-1].omega_out)
    check("clutch_run", "engaged_final_slip_zero", abs(engaged.final_slip) < 1e-9)
    check("clutch_run", "engaged_locks_within_window",
          math.isfinite(lock_t) and 0.10 < lock_t < 1.20, lock_t)
    # the impulse delivered during slip must equal the momentum change
    check("clutch_run", "impulse_equals_momentum_change",
          abs(impulse - momentum) / momentum < 5e-3, (impulse, momentum))
    check("clutch_run", "output_never_overshoots_input",
          max(s.omega_out for s in engaged.states) <= OMEGA_IN + 1e-9)
    check("clutch_run", "peak_slip_is_input_speed",
          abs(engaged.peak_slip_rad_s - OMEGA_IN) < 1e-6, engaged.peak_slip_rad_s)
    check("clutch_run", "slip_energy_positive", engaged.slip_energy_j > 0.0,
          engaged.slip_energy_j)
    first_open = next(s for s in engaged.states if s.engagement > 0.0 and not s.locked)
    check("clutch_run", "torque_direction_drives_output_up", first_open.torque > 0.0,
          first_open.torque)
    check("clutch_run", "locked_states_report_no_slip",
          all(abs(s.slip) < 1e-9 for s in engaged.states if s.locked))

    reverse = cd.run(1.20, DT, lambda t: -OMEGA_IN, lambda t: _ramp(t, 0.10, 0.65),
                     omega_out0=0.0)
    check("clutch_run", "reverse_input_synchronises",
          abs(reverse.states[-1].omega_out + OMEGA_IN) < 1e-6, reverse.states[-1].omega_out)

    drag = cd.run(1.20, DT, lambda t: OMEGA_IN, lambda t: _ramp(t, 0.10, 0.65),
                  load_torque_nm=20.0)
    check("clutch_run", "load_drag_slows_catch_up",
          drag.time_to_lock_s > engaged.time_to_lock_s, (drag.time_to_lock_s, engaged.time_to_lock_s))

    # ================= brake geometry ====================================
    check("brake_geom", "torque_formula",
          abs(bs.torque_wear - bs.faces * bs.mu * bs.clamp_force_n
              * bs.r_effective_uniform_wear) < 1e-9, bs.torque_wear)
    check("brake_geom", "effective_radius_inside_pads",
          bs.pad_r_inner_m < bs.r_effective_uniform_wear < bs.pad_r_outer_m)
    check("brake_geom", "pressure_radius_exceeds_wear_radius",
          bs.r_effective_uniform_pressure > bs.r_effective_uniform_wear)
    check("brake_geom", "two_faces_give_double_torque",
          abs(BrakeSpec(faces=2).torque_wear - 2.0 * BrakeSpec(faces=1).torque_wear) < 1e-6)
    check("brake_geom", "pad_area_matches_arc",
          abs(bs.pad_area_m2 - 0.5 * math.radians(bs.pad_arc_deg)
              * (bs.pad_r_outer_m ** 2 - bs.pad_r_inner_m ** 2)) < 1e-12)
    check("brake_geom", "torque_scales_with_force",
          abs(bs.torque(force_n=2 * bs.clamp_force_n) - 2.0 * bs.torque_wear) < 1e-9)
    check("brake_geom", "torque_scales_with_mu",
          abs(bs.torque(mu=0.5 * bs.mu) - 0.5 * bs.torque_wear) < 1e-9)
    check("brake_geom", "wider_pad_area_reduces_pressure",
          BrakeSpec(pad_arc_deg=80.0).pad_pressure_pa < bs.pad_pressure_pa)

    # ================= brake run =========================================
    applied = bd.run(2.0, DT_BRAKE, OMEGA_IN, lambda t: t >= 0.2)
    ideal_t = bd.stop_time_ideal(OMEGA_IN)
    ideal_a = bd.stop_angle_ideal(OMEGA_IN)
    check("brake_run", "disc_stops",
          abs(applied.final_omega) < 1e-9, applied.final_omega)
    check("brake_run", "stop_time_matches_ideal",
          abs(applied.stop_time_s - 0.2 - ideal_t) < 5e-3, (applied.stop_time_s - 0.2, ideal_t))
    check("brake_run", "stopping_angle_matches_ideal",
          abs(applied.stopping_angle_rad - ideal_a - OMEGA_IN * 0.2) < 0.05,
          (applied.stopping_angle_rad, ideal_a))
    check("brake_run", "speed_monotonic_while_applied",
          all(b.omega <= a.omega + 1e-9
              for a, b in zip(applied.states, applied.states[1:]) if b.applied))
    check("brake_run", "no_reverse_from_pad_torque",
          all(s.omega >= -1e-12 for s in applied.states))
    check("brake_run", "heat_matches_kinetic_energy",
          abs(applied.heat_j - bs.stop_energy_j(OMEGA_IN)) / bs.stop_energy_j(OMEGA_IN) < 2e-3,
          (applied.heat_j, bs.stop_energy_j(OMEGA_IN)))

    released = bd.run(1.0, DT_BRAKE, OMEGA_IN, lambda t: False)
    check("brake_run", "released_leaves_speed_constant",
          abs(released.final_omega - OMEGA_IN) < 1e-9, released.final_omega)
    check("brake_run", "released_applies_no_torque",
          all(s.torque == 0.0 for s in released.states))
    cycle = bd.run(3.0, DT_BRAKE, OMEGA_IN, lambda t: 0.3 <= t <= 1.1)
    after = [s for s in cycle.states if s.t > 1.2]
    check("brake_run", "release_after_stop_keeps_disc_still",
          all(abs(s.omega) < 1e-9 for s in after))
    check("brake_run", "release_does_not_add_speed", cycle.speed_never_increases)
    check("brake_run", "half_clamp_doubles_stop_time",
          abs(bd.stop_time_ideal(OMEGA_IN, 0.5) / bd.stop_time_ideal(OMEGA_IN, 1.0) - 2.0) < 1e-12)
    check("brake_run", "zero_clamp_gives_no_torque",
          bd.torque(clamp_fraction=0.0) == 0.0)

    # ================= combined (clutch + brake on one shaft) ============
    from .clutch_brake_drive import CombinedDrive

    combo = CombinedDrive(cs, bs)
    spin_up = combo.run(1.2, DT, lambda t: OMEGA_IN, lambda t: _ramp(t, 0.05, 0.50),
                        lambda t: False)
    check("combined", "clutch_spins_shaft_up_to_input",
          abs(spin_up.final_omega - OMEGA_IN) < 1e-6, spin_up.final_omega)
    check("combined", "shaft_locks_after_engagement",
          spin_up.states[-1].locked)

    brake_from_rest = combo.run(1.5, DT, lambda t: OMEGA_IN,
                                lambda t: 0.0, lambda t: t >= 0.10, omega0=OMEGA_IN)
    check("combined", "brake_stops_shaft",
          abs(brake_from_rest.final_omega) < 1e-9, brake_from_rest.final_omega)
    check("combined", "brake_does_not_reverse_shaft",
          all(s.omega >= -1e-12 for s in brake_from_rest.states))
    check("combined", "angle_integral_matches_run_sum",
          abs(brake_from_rest.final_angle
              - sum(s.omega * DT for s in brake_from_rest.states)) < 1e-6)

    held = combo.run(1.0, DT, lambda t: OMEGA_IN, lambda t: 1.0, lambda t: t >= 0.2)
    check("combined", "strong_clutch_holds_against_brake",
          abs(held.final_omega - OMEGA_IN) < 1e-6, held.final_omega)

    weak = CombinedDrive(cs, BrakeSpec(clamp_force_n=6000.0))
    slip_down = weak.run(1.0, DT, lambda t: OMEGA_IN, lambda t: 1.0,
                         lambda t: t >= 0.1, omega0=OMEGA_IN)
    check("combined", "brake_stronger_than_clutch_stalls_shaft",
          abs(slip_down.final_omega) < 1e-9, slip_down.final_omega)
    check("combined", "stalled_shaft_shows_slip",
          abs(slip_down.states[-1].slip - OMEGA_IN) < 1e-6)

    # ================= guard ============================================
    for kwargs, label in (
        ({"r_inner_m": 0.08, "r_outer_m": 0.075}, "clutch_reject_inner_outside_outer"),
        ({"mu": 0.0}, "clutch_reject_zero_mu"),
        ({"clamp_force_n": 0.0}, "clutch_reject_zero_force"),
        ({"friction_plates": 0}, "clutch_reject_zero_plates"),
        ({"hub_radius_m": 0.05, "r_inner_m": 0.04}, "clutch_reject_hub_into_annulus"),
        ({"output_inertia_kgm2": 0.0}, "clutch_reject_zero_inertia"),
        ({"pad_r_inner_m": 0.09, "pad_r_outer_m": 0.085}, "brake_reject_inner_outside_outer"),
        ({"pad_r_outer_m": 0.12}, "brake_reject_pad_outside_disc"),
        ({"pad_arc_deg": 0.0}, "brake_reject_zero_arc"),
        ({"disc_inertia_kgm2": 0.0}, "brake_reject_zero_inertia"),
    ):
        try:
            if label.startswith("brake"):
                BrakeSpec(**kwargs)
            else:
                ClutchSpec(**kwargs)
        except ValueError:
            check("guard", label, True)
        else:
            check("guard", label, False, "no exception")

    total = len(checks)
    passed = sum(1 for c in checks if c["ok"])
    return {
        "experiment": "MechanicalClutchBrake01",
        "clutch_spec": cs.summary,
        "brake_spec": bs.summary,
        "clutch_run": {
            "omega_in_rad_s": OMEGA_IN,
            "lock_time_s": round(lock_t, 5),
            "lock_time_estimate_s": round(cd.lock_time_estimate(OMEGA_IN), 5),
            "peak_slip_rad_s": round(engaged.peak_slip_rad_s, 5),
            "slip_energy_j": round(engaged.slip_energy_j, 5),
        },
        "brake_run": {
            "stop_time_ideal_s": round(ideal_t, 5),
            "stop_angle_ideal_rad": round(ideal_a, 5),
            "stop_time_sim_s": round(applied.stop_time_s - 0.2, 5),
            "heat_sim_j": round(applied.heat_j, 5),
            "kinetic_energy_j": round(bs.stop_energy_j(OMEGA_IN), 5),
        },
        "summary": {"total": total, "pass": passed, "fail": total - passed},
        "checks": checks,
    }
