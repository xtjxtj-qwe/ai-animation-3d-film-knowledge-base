"""Checks for the indexing/pusher assembly."""

from __future__ import annotations

import math

from .indexing_assembly_geometry import IndexingSpec, geometry_checks
from .indexing_assembly_motion import CAM_PHASES, IndexingAssemblyDrive
from .phase_controller import PHASES, check_phase_table, phase_at


def validate_assembly(spec: IndexingSpec | None = None) -> dict:
    spec = spec or IndexingSpec()
    drive = IndexingAssemblyDrive(spec)
    checks: list[dict] = []

    def check(group: str, name: str, ok: bool, detail=None) -> None:
        checks.append({"group": group, "name": name, "pass": bool(ok), "detail": detail})

    check("geometry", "geometry_issues", not geometry_checks(spec), geometry_checks(spec))
    check("phase", "phase_contiguous", not check_phase_table(), check_phase_table())
    check("phase", "phase_count", len(PHASES) == 7, len(PHASES))
    check("phase", "index_before_push", PHASES[1].name == "index" and PHASES[4].name == "push")
    check("phase", "phase_lookup", phase_at(0.1) == "index" and phase_at(0.5) == "push")

    check("geneva", "slots", spec.geneva.slots == 4)
    check("geneva", "index_angle", abs(math.degrees(spec.geneva.index_angle_rad) - 90.0) < 1e-9)
    check("geneva", "table_start", abs(drive.table_angle(0.0)) < 1e-9, drive.table_angle(0.0))
    check("geneva", "index_end", abs(math.degrees(drive.table_angle(0.25 * spec.cycle_seconds)) + 90.0) < 1e-6)
    check("geneva", "dwell_holds", abs(math.degrees(drive.table_angle(0.5 * spec.cycle_seconds)) + 90.0) < 1e-6)
    check("geneva", "end_holds", abs(math.degrees(drive.table_angle(spec.cycle_seconds - 1e-9)) + 90.0) < 1e-6)
    check("geneva", "next_cycle_continuous",
          abs(drive.table_angle(spec.cycle_seconds) - drive.table_angle(spec.cycle_seconds - 1e-9)) < 1e-6)
    check("geneva", "five_cycles_table",
          abs(math.degrees(drive.table_angle(5 * spec.cycle_seconds)) + 450.0) < 1e-6)

    # Cam: low dwell through the whole index, rise and hold during table dwell.
    cam_index = [drive.cam.sample(a).s_m for a in (0, 30, 60, 90)]
    check("cam", "low_dwell_during_index", max(cam_index) < 1e-12, max(cam_index))
    cam_hold = [drive.cam.sample(a).s_m for a in (150, 180, 210)]
    check("cam", "high_dwell_constant", max(cam_hold) - min(cam_hold) < 1e-12)
    check("cam", "high_dwell_at_lift", abs(cam_hold[0] - spec.cam_lift_m) < 1e-9)
    cam_rise = [drive.cam.sample(a).s_m for a in range(90, 151, 5)]
    check("cam", "rise_monotonic", all(b >= a - 1e-12 for a, b in zip(cam_rise, cam_rise[1:])))
    cam_return = [drive.cam.sample(a).s_m for a in range(210, 271, 5)]
    check("cam", "return_monotonic", all(b <= a + 1e-12 for a, b in zip(cam_return, cam_return[1:])))
    check("cam", "return_zero", drive.cam.sample(270).s_m < 1e-12)

    # Pusher geometry.
    st0 = drive.sample(0.0)
    st_push = drive.sample(0.5 * spec.cycle_seconds)
    st_ret = drive.sample(0.75 * spec.cycle_seconds)
    check("pusher", "retracted_start", abs(st0.pusher_x_m - spec.pusher_retract_x_m) < 1e-12)
    check("pusher", "extended_push", abs(st_push.pusher_x_m - spec.pusher_reach_m) < 1e-9)
    check("pusher", "retracted_end", abs(st_ret.pusher_x_m - spec.pusher_retract_x_m) < 1e-9)
    check("pusher", "front_ahead_of_rod", st_push.pusher_front_x_m > st_push.pusher_x_m)
    check("pusher", "clear_of_station_at_index",
          st0.pusher_front_x_m + spec.block_size_m / 2.0 < spec.work_x_m - spec.block_size_m / 2.0)

    # Workpiece transfer.
    wp0 = drive.sample(0.0).workpieces[0]
    wp_index = drive.sample(0.25 * spec.cycle_seconds).workpieces[0]
    wp_push = st_push.workpieces[0]
    wp_end = drive.sample(spec.cycle_seconds - 1e-9).workpieces[0]
    check("workpiece", "enters_at_top", abs(wp0.x_m - spec.table_center[0]) < 1e-9 and wp0.z_m > 0.15)
    check("workpiece", "indexed_to_work", abs(wp_index.x_m - spec.work_x_m) < 1e-6 and abs(wp_index.z_m) < 1e-6)
    check("workpiece", "pushed_out", wp_push.x_m > spec.table_center[0] + spec.table_radius_m, wp_push.x_m)
    check("workpiece", "released", wp_push.released)
    check("workpiece", "dropped", wp_end.z_m < -0.15, wp_end.z_m)
    check("workpiece", "drop_increases",
          all(drive.sample(t).workpieces[0].z_m <= drive.sample(t - 0.05).workpieces[0].z_m + 1e-9
              for t in [2.2, 2.4, 2.6, 2.8, 2.99]))

    # Five full cycles.
    snapshots = [drive.cycle_end_snapshot(c) for c in range(5)]
    check("cycles", "five_pushes", all(s.x_m > 0.43 for s in snapshots),
          [round(s.x_m, 4) for s in snapshots])
    check("cycles", "five_drops", all(s.z_m < -0.15 for s in snapshots))
    check("cycles", "table_advances", all(
        abs((drive.table_angle_at_cycle_start(c + 1) - drive.table_angle_at_cycle_start(c)) + math.pi / 2.0) < 1e-6
        for c in range(5)))
    check("cycles", "cycle_duration", abs(spec.cycle_seconds - 3.0) < 1e-12)

    # Phase ordering inside one cycle.
    names = [drive.sample(t).phase for t in
             (0.05, 0.5, 0.8, 1.0, 1.7, 2.0, 2.5, 2.9)]
    check("order", "feed_first", names[0] == "feed_enter" or names[0] == "index", names)
    check("order", "index_then_locate", names[1] == "index" and names[2] == "locate", names)
    check("order", "push_after_locate", names[4] == "push", names)
    check("order", "retract_after_push", names[5] == "retract", names)

    # Invalid inputs.
    for bad in (-1.0, 0.0):
        try:
            IndexingSpec(cycle_seconds=bad)
            check("guard", f"reject_cycle_{bad}", False)
        except ValueError:
            check("guard", f"reject_cycle_{bad}", True)
    try:
        IndexingSpec(station_radius_m=0.25, table_radius_m=0.235)
        check("guard", "reject_station_outside", False)
    except ValueError:
        check("guard", "reject_station_outside", True)
    try:
        drive.sample(-0.1)
        check("guard", "reject_negative_time", False)
    except ValueError:
        check("guard", "reject_negative_time", True)
    check("guard", "spec_center", abs(spec.table_center[0] - 0.220) < 1e-12)
    check("guard", "cam_phase_match",
          CAM_PHASES.rise_end_deg == 150.0 and CAM_PHASES.high_dwell_end_deg == 210.0)

    fail = sum(1 for c in checks if not c["pass"])
    return {
        "experiment": "MechanicalIndexingAssembly01",
        "groups": {
            "table": "4-slot Geneva, -90 deg per cycle",
            "cam": "345 law, low dwell 0-90, high dwell 150-210",
            "pusher": f"retract {spec.pusher_retract_x_m:.3f} m, reach {spec.pusher_reach_m:.3f} m",
        },
        "summary": {"total": len(checks), "pass": len(checks) - fail, "fail": fail},
        "checks": checks,
    }
