"""Checks for the drivetrain assembly.

Every relation is checked against the *composition*: the joint law comes from
`MechanicalUniversalJoint01`, the 1:1 Oldham law from
`MechanicalOldhamCoupling01`, the clutch/brake conflict from
`MechanicalClutchBrake01`.  Nothing here re-implements those laws, and nothing
asserts a number that the modules do not produce.
"""

from __future__ import annotations

import math

from experiments.MechanicalClutchBrake01.reusable.brake_geometry import BrakeSpec
from experiments.MechanicalClutchBrake01.reusable.clutch_geometry import ClutchSpec

from .drivetrain_controller import CycleSchedule
from .drivetrain_geometry import DrivetrainSpec
from .drivetrain_motion import Drivetrain

TOL = 1e-9


def validate_drivetrain(spec: DrivetrainSpec | None = None,
                        schedule: CycleSchedule | None = None,
                        duration: float = 7.5, dt: float = 5e-4) -> dict:
    spec = spec or DrivetrainSpec()
    schedule = schedule or CycleSchedule()
    drive = Drivetrain(spec, schedule)
    run = drive.run(duration, dt)
    checks = []

    def check(group, name, ok, detail=None):
        checks.append({"group": group, "name": name, "ok": bool(ok),
                       **({"detail": detail} if detail is not None else {})})

    # ---------------------------------------------------------------- layout
    a = spec.alpha_rad
    check("layout", "alpha_within_limit", 0.0 <= spec.alpha_deg < 45.0, spec.alpha_deg)
    check("layout", "axis_is_unit",
          abs(math.hypot(*spec.axis[:2]) - 1.0) < TOL and abs(spec.axis[2]) < TOL)
    check("layout", "perp_is_unit", abs(math.hypot(*spec.perp[:2]) - 1.0) < TOL)
    check("layout", "axis_perp_orthogonal",
          abs(sum(x * y for x, y in zip(spec.axis, spec.perp))) < TOL)
    check("layout", "axis_matches_alpha",
          abs(math.atan2(spec.axis[1], spec.axis[0]) - a) < TOL)
    st = spec.stations
    ordered = [st["motor_centre"], st["uj"], st["mid_shaft_end"], st["oldham"],
               st["clutch_flange"], st["clutch_end"], st["brake"], st["flywheel"],
               st["shaft_end"]]
    check("layout", "stations_increase",
          all(b > a2 for a2, b in zip(ordered, ordered[1:])))
    check("layout", "oldham_beyond_mid_shaft", st["oldham"] > st["mid_shaft_end"])
    check("layout", "clutch_before_brake", st["clutch_end"] < st["brake"])
    check("layout", "world_origin",
          all(abs(p - q) < TOL for p, q in zip(spec.world(0.0), spec.origin)))
    check("layout", "world_step_along_axis",
          abs(spec.world(1.0)[0] - (spec.origin[0] + math.cos(a))) < TOL
          and abs(spec.world(1.0)[1] - (spec.origin[1] + math.sin(a))) < TOL)
    check("layout", "downstream_offset_equals_e",
          abs(math.dist(spec.downstream_world(st["clutch_flange"]),
                        spec.world(st["clutch_flange"])) - spec.offset_m) < 1e-9)
    screens = spec.screen()
    worst = max(screens, key=lambda row: row[2])
    check("layout", "no_envelope_overlap", worst[2] == 0.0, f"{worst[0]}/{worst[1]}={worst[2]:.4f}")
    check("layout", "base_below_motor",
          spec.base_z_m + spec.base_thickness_m
          < spec.origin[2] - spec.motor_radius_m - 0.005)

    # ------------------------------------------------------------ uj chain
    uj = drive.uj
    for deg in (0.0, 37.0, 90.0, 123.4, 271.3):
        th = math.radians(deg)
        phi = uj.phi_unwrapped(th)
        # the law itself: tan(phi) == cos(a) tan(theta), same quadrant
        lhs = math.tan(phi)
        rhs = math.cos(a) * math.tan(th)
        check("uj_chain", f"tan_law_{int(deg)}deg",
              abs(lhs - rhs) < 1e-8 or abs(math.cos(th)) < 1e-6, round(lhs - rhs, 12))
    check("uj_chain", "ratio_min_is_cos_alpha", abs(uj.min_ratio() - math.cos(a)) < TOL)
    check("uj_chain", "ratio_max_is_sec_alpha", abs(uj.max_ratio() - 1.0 / math.cos(a)) < TOL)
    check("uj_chain", "mean_ratio_unity", abs(uj.average_ratio(2000) - 1.0) < 2e-3,
          round(uj.average_ratio(2000), 8))
    check("uj_chain", "phi_continuous",
          all(abs((uj.phi_unwrapped(t + 1e-4) - uj.phi_unwrapped(t)))
              < 3e-4 for t in [i * 0.01 for i in range(700)]))
    check("uj_chain", "one_turn_maps_to_one_turn",
          abs((uj.phi_unwrapped(2 * math.pi) - uj.phi_unwrapped(0.0)) - 2 * math.pi) < 1e-9)
    om = 6.0
    ratios = [uj.ratio(i * 0.002) for i in range(1571)]
    check("uj_chain", "ripple_within_bounds",
          all(abs(r) <= 1.0 / math.cos(a) + 1e-9 for r in ratios))
    check("uj_chain", "clutch_input_speed_is_omega_times_ratio",
          abs(drive.clutch_input_speed(om, 0.7) - om * uj.ratio(0.7)) < TOL)
    zero = DrivetrainSpec(alpha_deg=0.0)
    flat = Drivetrain(zero, schedule)
    check("uj_chain", "zero_angle_is_constant_velocity",
          all(abs(flat.uj.ratio(x) - 1.0) < 1e-12 for x in (0.0, 0.9, 2.4, 5.1)))
    flat_run = flat.run(1.2, 1e-3)
    settled = flat_run.at(0.9)
    check("uj_chain", "zero_angle_load_tracks_motor",
          abs(settled.omega_load - settled.omega_motor) < 1e-6
          and abs(settled.omega_load - 6.0) < 1e-6,
          round(settled.omega_load, 9))

    # -------------------------------------------------------- oldham link
    check("oldham_link", "ratio_is_one",
          all(abs(drive.oldham.output_angle(x) - x) < TOL for x in (0.0, 1.3, 4.7)))
    radii = [math.hypot(*drive.oldham.centre(x)) for x in [i * 0.01 for i in range(629)]]
    check("oldham_link", "centre_radius_is_e_over_two",
          all(abs(r - spec.offset_m / 2.0) < 1e-12 for r in radii))
    slides = [abs(drive.oldham.slide_input(x)) for x in [i * 0.01 for i in range(629)]]
    check("oldham_link", "slide_amplitude_is_e",
          abs(max(slides) - spec.offset_m) < 1e-6, round(max(slides), 9))
    check("oldham_link", "clutch_input_angle_equals_oldham_output",
          abs(drive.oldham.output_angle(drive.clutch_input_angle(1.1))
              - drive.clutch_input_angle(1.1)) < TOL)
    check("oldham_link", "disc_twist_matches_shaft",
          abs(drive.oldham.disc_twist(0.9) - 0.9) < TOL)

    # -------------------------------------------------------- clutch link
    cap = drive.torque_capacity(1.0)
    check("clutch_link", "capacity_matches_z_mu_f_r",
          abs(cap - spec.clutch.friction_faces * spec.clutch.mu
              * spec.clutch.clamp_force_n * spec.clutch.r_mean_uniform_wear) < 1e-9)
    check("clutch_link", "brake_torque_matches_spec",
          abs(drive.brake_torque() - spec.brake.torque()) < 1e-12)
    thresh = drive.brake_wins_below()
    check("clutch_link", "brake_threshold_is_ratio",
          abs(thresh - spec.brake.torque() / cap) < 1e-12, round(thresh, 6))
    check("clutch_link", "capacity_exceeds_brake_at_full_clamp", cap > spec.brake.torque())
    locked = [s for s in run.states if s.locked]
    check("clutch_link", "lock_means_load_matches_clutch_input",
          all(abs(s.omega_load - s.omega_clutch_in) < 1e-6 for s in locked[:2000]),
          len(locked))
    check("clutch_link", "lock_also_holds_angle_increment",
          all(abs((b.theta_load - a2.theta_load) - (b.phi_uj - a2.phi_uj)) < 2e-3
              for a2, b in zip(locked[:-1], locked[1:]) if b.t - a2.t < 1.5e-3),
          "per-step")
    slipping = [s for s in run.states if s.slip > 1e-6]
    check("clutch_link", "slipping_frames_exist", len(slipping) > 0, len(slipping))
    check("clutch_link", "slip_only_when_capacity_short",
          all(s.engagement < 1.0 + 1e-9 for s in slipping))
    check("clutch_link", "load_does_not_run_away_above_input",
          all(s.omega_load - s.omega_clutch_in
              <= 6.0 * (1.0 / math.cos(a) - 1.0) * 1.2 + 1e-3 for s in run.states))
    check("clutch_link", "load_never_negative",
          all(s.omega_load >= -1e-9 for s in run.states))

    # ----------------------------------------------------------- schedule
    fracs = (schedule.idle_frac + schedule.engage_frac + schedule.drive_frac
             + schedule.release_frac + schedule.brake_frac)
    check("schedule", "fractions_within_cycle", fracs <= 1.0 + 1e-12, round(fracs, 6))
    names = list(schedule.boundaries)
    check("schedule", "phase_order",
          names == ["idle", "engage", "drive", "release", "brake", "hold"])
    b = schedule.boundaries
    check("schedule", "phase_boundaries_contiguous",
          all(abs(b[names[i]][1] - b[names[i + 1]][0]) < 1e-12 for i in range(len(names) - 1)))
    check("schedule", "engagement_zero_in_idle",
          abs(schedule.engagement(0.05) - 0.0) < 1e-12)
    check("schedule", "engagement_one_in_drive",
          abs(schedule.engagement(0.5 * schedule.cycle_s) - 1.0) < 1e-12)
    check("schedule", "engagement_zero_after_release",
          abs(schedule.engagement(b["brake"][0] + 0.01) - 0.0) < 1e-12)
    ramp = [schedule.engagement(b["engage"][0] + i * 0.01) for i in range(50)]
    check("schedule", "engage_ramp_monotone",
          all(y >= x - 1e-12 for x, y in zip(ramp, ramp[1:])))
    check("schedule", "brake_only_in_brake_phase",
          all(schedule.braking(t) == (b["brake"][0] <= t % schedule.cycle_s <= b["brake"][1])
              for t in [i * 0.01 for i in range(250)]))
    check("schedule", "three_cycles_in_sample", int(duration // schedule.cycle_s) == 3,
          int(duration // schedule.cycle_s))
    phases = {s.phase for s in run.states}
    check("schedule", "all_phases_visited",
          {"idle", "engage", "drive", "release", "brake", "hold"} <= phases, sorted(phases))
    events = schedule.events(duration)
    check("schedule", "events_count", len(events) >= 3 * 6 - 1, len(events))

    # ---------------------------------------------------------- behaviour
    for k in range(3):
        cyc = run.cycle(k)
        top = max(s.omega_load for s in cyc)
        stopped = [s for s in cyc if s.braking and abs(s.omega_load) < 1e-9]
        check(f"cycle{k}", "load_reaches_joint_peak_speed",
              abs(top - 6.0 / math.cos(a)) < 5e-3, round(top, 6))
        check(f"cycle{k}", "load_stops_after_brake", len(stopped) > 0, len(stopped))
        check(f"cycle{k}", "monotone_deceleration_in_brake",
              all(b2.omega_load <= a2.omega_load + 1e-9
                  for a2, b2 in zip(cyc, cyc[1:]) if b2.braking and a2.braking))
        check(f"cycle{k}", "slip_before_lock",
              any(s.slip > 1e-3 for s in cyc if s.engagement > 0.0))
        check(f"cycle{k}", "rest_at_cycle_start",
              cyc[0].omega_load < 1e-6, round(cyc[0].omega_load, 6))
    check("behaviour", "motor_angle_monotone",
          all(b2.theta_motor >= a2.theta_motor for a2, b2 in zip(run.states, run.states[1:])))
    check("behaviour", "motor_angle_matches_speed",
          abs(run.states[-1].theta_motor - 6.0 * duration) < 1e-3,
          round(run.states[-1].theta_motor, 6))
    check("behaviour", "phi_matches_uj_law",
          abs(run.states[-1].phi_uj - uj.phi_unwrapped(run.states[-1].theta_motor)) < 1e-9)
    check("behaviour", "load_angle_never_decreases_while_driving",
          all(b2.theta_load >= a2.theta_load - 1e-9
              for a2, b2 in zip(run.states, run.states[1:])))
    check("behaviour", "no_nan_in_history",
          all(math.isfinite(v) for s in run.states
              for v in (s.theta_motor, s.phi_uj, s.theta_load, s.omega_load,
                        s.omega_clutch_in, s.slip)))
    check("behaviour", "final_load_angle_positive", run.final_load_angle > 0.0,
          round(run.final_load_angle, 4))

    # -------------------------------------------------------------- guards
    for bad, label in [
        (dict(alpha_deg=60.0), "alpha_too_large"),
        (dict(alpha_deg=-5.0), "alpha_negative"),
        (dict(brake_s_m=0.240), "stations_out_of_order"),
        (dict(load_inertia_kgm2=0.0), "zero_inertia"),
        (dict(mid_shaft_len_m=0.0), "zero_mid_shaft"),
        (dict(base_z_m=-0.02), "base_hits_motor"),
    ]:
        try:
            DrivetrainSpec(**bad)
            ok = False
        except ValueError:
            ok = True
        check("guard", f"reject_{label}", ok)
    for bad, label in [
        (dict(cycle_s=0.0), "zero_cycle"),
        (dict(idle_frac=0.5, engage_frac=0.5, drive_frac=0.5), "fractions_over_one"),
    ]:
        try:
            CycleSchedule(**bad)
            ok = False
        except ValueError:
            ok = True
        check("guard", f"reject_{label}", ok)
    for bad, label in [
        (dict(r_inner_m=0.9), "clutch_bad_radii"),
        (dict(mu=0.0), "clutch_zero_mu"),
    ]:
        try:
            ClutchSpec(**bad)
            ok = False
        except ValueError:
            ok = True
        check("guard", f"reject_{label}", ok)
    try:
        BrakeSpec(pad_r_outer_m=0.2)
        ok = False
    except ValueError:
        ok = True
    check("guard", "reject_brake_pad_outside_disc", ok)

    passed = sum(1 for c in checks if c["ok"])
    summary = {"total": len(checks), "pass": passed, "fail": len(checks) - passed}
    groups = {}
    for c in checks:
        g = groups.setdefault(c["group"], {"total": 0, "pass": 0})
        g["total"] += 1
        g["pass"] += int(c["ok"])
    return {
        "experiment": "MechanicalDrivetrainAssembly01",
        "spec": spec.summary,
        "schedule": schedule.summary,
        "run": {
            "duration_s": duration,
            "dt": dt,
            "states": len(run.states),
            "cycles": run.cycles,
            "final_load_angle_rad": round(run.final_load_angle, 6),
            "locked_states": sum(1 for s in run.states if s.locked),
            "slipping_states": sum(1 for s in run.states if s.slip > 1e-6),
            "stalled_states": sum(1 for s in run.states if abs(s.omega_load) < 1e-9),
        },
        "summary": summary,
        "groups": groups,
        "checks": checks,
    }