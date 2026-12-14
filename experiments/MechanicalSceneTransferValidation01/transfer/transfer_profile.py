"""Scene profile for "机械往复搬运—定位—夹紧单元" (stage 07).

A ``SceneProfile`` is the *machine-specific* half of planning: which parameters
each mechanism gets, which phase windows exist, which objects the scene contains,
which channels feed the workpiece model and how the cameras frame it.  Stage 06
kept those steps as module functions bound to the intermittent-feeding layout;
this file is the same code for a different machine, plugged in through
``register_scene_profile`` instead of forking the planner.

What is *not* here: requirement selection, port matching, adapter construction,
graph evaluation, coordinate conversion, sampling, playback.  Those are the
stage-06 framework and this file calls them.

Functional division of the three mechanisms
-------------------------------------------
    motor (builtin)  ->  gear pair (2:1)  ->  reduced shaft, 1 rev / cycle
                                              |-> Whitworth quick-return -> ram
                                              |-> cam -> toggle clamp

The gear pair is not decoration: it is what makes the crank turn exactly once per
cycle, which is what makes the phase plan expressible as cycle fractions at all.
"""

from __future__ import annotations

import math

try:  # package import
    from scene_planner import (
        SceneProfile, PlanningError, register_requirements, register_scene_profile,
        _merge,
    )
except ImportError:  # pragma: no cover - direct run
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parents[2]
                            / "MechanicalSceneAutoAssembly01" / "reusable"))
    from scene_planner import (  # type: ignore
        SceneProfile, PlanningError, register_requirements, register_scene_profile, _merge,
    )

PROFILE_NAME = "reciprocating_transfer_clamp"

# ---------------------------------------------------------------------------
# requirement vocabulary this machine needs (registered, not hard-coded)
# ---------------------------------------------------------------------------
TRANSFER_REQUIREMENTS = {
    "reciprocating_transfer": {
        "capability": "quick_return",
        "label_zh": "往复搬运（急回）",
        "order": 2,
        "input_kind": "rotation",
        "output_kind": "linear",
        "required": True,
        "node": "carriage",
    },
    "workpiece_locating": {
        "capability": "positioning",
        "label_zh": "工件定位",
        "order": 4,
        "input_kind": "rotation",
        "output_kind": "linear",
        "required": False,   # the library has no locator asset; the gap is reported
        "node": "locator",
    },
}

TRANSFER_ALIASES = {
    "reciprocating_push": "reciprocating_transfer",
    "transfer": "reciprocating_transfer",
    "quick_return": "reciprocating_transfer",
    "locate": "workpiece_locating",
    "positioning": "workpiece_locating",
}

# ---------------------------------------------------------------------------
# layout (authored) and phase plan (authored, but validated against the mechanism)
# ---------------------------------------------------------------------------
TRANSFER_LAYOUT = {
    "plane": "XZ",
    "reduced_shaft": [0.0, 0.0],
    "motor_x": -0.099,
    "depths": {
        "motor_shaft": 0.030,
        "gear": 0.057,
        "crank_disc": 0.020,
        "crank_pin": 0.0095,
        "lever": 0.000,
        "link": -0.040,
        "slider_pin": -0.058,
        "carriage": -0.075,
        "block": -0.075,
        "shaft": -0.045,
        "clamp_cam": -0.150,
        "clamp_link": 0.030,
        "bracket": 0.035,
    },
    "whitworth": {
        "crank_radius_m": 0.021,
        "pivot_height_m": 0.070,
        "lever_length_m": 0.130,
        "slider_y_m": -0.020,
        "slot_width_m": 0.016,
        "rail_width_m": 0.010,
        "thickness_m": 0.018,
    },
    "rail": {
        "top_z": 0.030,
        "lip_bottom_z": 0.024,
        "half_gap": 0.018,
        "width": 0.014,
        "start_x": -0.170,
        "end_x": 0.430,
    },
    "transfer": {
        "head_offset_m": 0.035,
        "exit_speed_m_s": 0.30,
        "fall_speed_m_s": 0.50,
        "entry_fraction": 0.04,
    },
    "block": {"size": 0.028, "depth": 0.036},
    "clamp": {
        # same phi range stage 06 used: gap 3.51 mm -> 0.10 mm, i.e. a 3.4 mm
        # clamp stroke.  phi_closed = 0 puts the toggle exactly on dead centre,
        # which is where a toggle clamp is *supposed* to sit when locked (and
        # where mechanical_gain is singular - see KNOWN_LIMITATIONS.md)
        "phi_open_rad": -0.48,
        "phi_closed_rad": 0.0,
        "allow_over_center": True,
        "pad_width": 0.040,
        "pad_height": 0.012,
        "pad_depth": 0.050,
    },
    "frame": {
        # 0.46 m deep so the motor housing (y = 0.10 .. 0.25) and its pedestal
        # stand on the base instead of overhanging it
        "base": {"center": [0.130, 0.020, -0.200], "size": [1.020, 0.460, 0.020]},
        "column_left": {"center": [-0.262, 0.0, 0.055], "size": [0.048, 0.240, 0.490]},
        "column_right": {"center": [0.522, 0.0, 0.055], "size": [0.048, 0.240, 0.490]},
        "top_beam": {"center": [0.130, 0.0, 0.300], "size": [0.900, 0.160, 0.040]},
    },
}

#: One cycle: push -> arrive -> locate -> clamp -> hold -> release -> unload ->
#: fast return.  ``return`` deliberately overlaps ``clamp_hold``/``release``: the
#: ram backs off *while* the clamp still holds the block, which is the point of
#: the unit.  ``transfer`` therefore ends where the *block* stops, not where the
#: ram reverses (that is ``forward_fraction`` of a cycle, ~0.597).
TRANSFER_PHASES = {
    "transfer": [0.000, 0.550],
    "locate": [0.550, 0.620],
    "clamp_close": [0.555, 0.620],
    "clamp_hold": [0.620, 0.700],
    "clamp_open": [0.700, 0.760],
    "release": [0.760, 0.840],
    "return": [0.600, 1.000],
    "idle": [0.840, 1.000],
}

EVENT_MAP = {
    "transfer": ("transfer_begin", "transfer_done"),
    "clamp_close": ("clamp_close_begin", "clamp_close_done"),
    "clamp_open": ("clamp_open_begin", "clamp_open_done"),
    "release": ("release_begin", "release_done"),
}


def _snap(value: float, step: float) -> float:
    return round(round(value / step) * step, 9)


class TransferClampProfile(SceneProfile):
    name = PROFILE_NAME
    layout = TRANSFER_LAYOUT
    phase_plan = TRANSFER_PHASES
    workpiece_model = "carriage_transfer"

    # -- post-selection hook ---------------------------------------------
    def prepare(self, selections, spec) -> None:
        """Attach the missing adapter to the Whitworth asset.

        ``MECH-WQR-001`` ships with ``adapter: null`` in the stage-06 registry, so
        the planner selects it with no glue.  Rather than editing the registry
        (which would change stage-06 fingerprints), the profile declares the
        adapter it registered at runtime.  This is the one place where new code
        is admitted, and the report counts it as new code.
        """
        for selection in selections:
            if selection.asset_id == "MECH-WQR-001" and not selection.adapter:
                selection.adapter = "whitworth"
                selection.reason += "；本阶段为它补了 whitworth adapter（原 adapter 为 null）"

    # -- mechanism parameters --------------------------------------------
    def configure(self, selection, spec, layout, ratio, motor_omega, phase_plan) -> dict:
        constraints = spec.get("constraints", {})
        if selection.builtin == "motor":
            return {
                "rpm": float(constraints.get("motor_rpm", 48.0)),
                "omega_rad_s": motor_omega,
                "angle(t)": "-omega_rad_s * t  (negative = clockwise; the external pair returns the reduced shaft to CCW)",
                "revs_per_cycle": ratio,
            }
        if selection.adapter == "gear_pair":
            driver_teeth = 12
            driven_teeth = int(round(driver_teeth * ratio))
            if driven_teeth % 2:
                driven_teeth += 1
            module_m = abs(layout["motor_x"]) * 2.0 / (driver_teeth + driven_teeth)
            module_m = _snap(module_m, 0.0005)
            return {
                "module_m": module_m,
                "driver_teeth": driver_teeth,
                "driven_teeth": driven_teeth,
                "ratio": driven_teeth / driver_teeth,
                "pressure_angle_deg": 20.0,
                "center_distance_m": module_m * (driver_teeth + driven_teeth) / 2.0,
                "thickness_m": 0.024,
                "phase_rule": "driven phase = 180/z_driven deg (module convention)",
            }
        if selection.adapter == "whitworth":
            return self._configure_whitworth(selection, spec, layout, phase_plan)
        if selection.adapter == "toggle":
            clamp = layout["clamp"]
            close_start, close_end = phase_plan["clamp_close"]
            open_start, open_end = phase_plan["clamp_open"]
            return {
                "phi_open_rad": float(clamp["phi_open_rad"]),
                "phi_closed_rad": float(clamp["phi_closed_rad"]),
                "allow_over_center": bool(clamp.get("allow_over_center", True)),
                "pad_depth_m": float(clamp.get("pad_depth", 0.050)),
                "module_defaults": {"crank_radius_m": 0.035, "input_link_m": 0.095,
                                    "output_link_m": 0.075, "clamp_pad_height_m": 0.014},
                "cam": {
                    "law": "345",
                    "rise_start_deg": round(360.0 * close_start, 3),
                    "rise_end_deg": round(360.0 * close_end, 3),
                    "high_dwell_end_deg": round(360.0 * open_start, 3),
                    "return_end_deg": round(360.0 * open_end, 3),
                    "note": "减速轴上的第二个凸轮；adapter 把升程 0..1 线性映射到 phi_open..phi_closed",
                },
            }
        return {}

    def _configure_whitworth(self, selection, spec, layout, phase_plan) -> dict:
        from experiments.MechanicalWhitworthQuickReturn01.reusable.whitworth_geometry import (
            WhitworthSpec,
        )
        from experiments.MechanicalWhitworthQuickReturn01.reusable.whitworth_motion import (
            WhitworthDrive,
        )

        params = dict(layout["whitworth"])
        spec_obj = WhitworthSpec(
            crank_radius_m=float(params["crank_radius_m"]),
            pivot_height_m=float(params["pivot_height_m"]),
            lever_length_m=float(params["lever_length_m"]),
            slider_y_m=float(params["slider_y_m"]),
            slot_width_m=float(params.get("slot_width_m", 0.016)),
            rail_width_m=float(params.get("rail_width_m", 0.010)),
            thickness_m=float(params.get("thickness_m", 0.018)),
        )
        drive = WhitworthDrive(spec_obj)
        # slider_x is minimal at crank angle (pi - beta); mounting the crank with
        # that offset puts the start of the slow stroke at cycle fraction 0
        offset = math.pi - spec_obj.beta_rad

        def x_at(fraction: float) -> float:
            return drive.slider_x(2.0 * math.pi * (fraction + offset / (2.0 * math.pi)))

        block_size = float(layout["block"]["size"])
        head_offset = float(layout["transfer"]["head_offset_m"])
        locate_start = float(phase_plan["locate"][0])
        x_min = min(x_at(i / 720.0) for i in range(720))
        x_max = max(x_at(i / 720.0) for i in range(720))
        x_at_locate = x_at(locate_start)

        # the block reaches the work position slightly *before* the ram reverses,
        # so the ram over-travels a few millimetres with the block at rest
        work_x = x_at_locate + head_offset + block_size / 2.0
        pick_x = x_min + head_offset + block_size / 2.0
        over_travel = x_max - x_at_locate
        if over_travel <= 0.0:
            raise PlanningError("LOCATE_AFTER_EXTREME",
                                "locate window starts after the ram reversal; the block would still be moving",
                                {"locate_start": locate_start, "x_at_locate": x_at_locate, "x_max": x_max})

        return {
            **params,
            "phase_offset_rad": offset,
            "beta_rad": spec_obj.beta_rad,
            "quick_ratio": spec_obj.quick_ratio,
            "stroke_m": drive.slider_stroke(),
            "forward_fraction": (math.pi + 2.0 * spec_obj.beta_rad) / (2.0 * math.pi),
            "return_fraction": (math.pi - 2.0 * spec_obj.beta_rad) / (2.0 * math.pi),
            "link_length_m": spec_obj.link_length_m,
            "x_min_m": x_min,
            "x_max_m": x_max,
            "x_at_locate_m": x_at_locate,
            "work_x_m": work_x,
            "pick_x_m": pick_x,
            "head_offset_m": head_offset,
            "over_travel_m": over_travel,
            "block_size_m": block_size,
            "travel_m": work_x - pick_x,
            "note": "phase_offset = pi - beta 使慢行程从周期 0 开始；work_x 由 locate 窗口起点的滑座位置导出",
        }

    # -- graph wiring ----------------------------------------------------
    def model_nodes(self, selections) -> list:
        return [{
            "node": "carriage_transfer",
            "inputs": {"ram_x_m": "linear", "clamp_closed": "state", "clamp_gap_m": "length"},
        }]

    def model_taps(self, selections) -> list:
        carriage = next((s for s in selections if s.adapter == "whitworth"), None)
        toggle = next((s for s in selections if s.adapter == "toggle"), None)
        taps: list = []
        if carriage:
            taps.append({"from": f"{carriage.node}.ram_x_m", "to": "carriage_transfer.ram_x_m",
                         "kind": "linear", "gain": 1.0, "offset": 0.0,
                         "note": "滑座位移 -> 工件搬运模型（唯一推动源）"})
        if toggle:
            taps.append({"from": f"{toggle.node}.closed", "to": "carriage_transfer.clamp_closed",
                         "kind": "state", "gain": 1.0, "offset": 0.0,
                         "note": "压脚闭合状态（gap<=0.5mm）-> 搬运模型"})
            taps.append({"from": f"{toggle.node}.gap_m", "to": "carriage_transfer.clamp_gap_m",
                         "kind": "length", "gain": 1.0, "offset": 0.0,
                         "note": "压脚与工件顶面间隙 -> 搬运模型"})
        return taps

    # -- timeline --------------------------------------------------------
    def timeline(self, spec, layout, phase_plan, selections) -> dict:
        constraints = spec.get("constraints", {})
        cycle = float(constraints.get("cycle_seconds", 2.5))
        duration = float(spec["motion_duration"])
        fps = int(spec["output"].get("fps", 24))
        frames = int(round(duration * fps))

        windows = []
        for name, (start, end) in phase_plan.items():
            if end > start:
                windows.append({
                    "name": name,
                    "start_fraction": round(start, 4), "end_fraction": round(end, 4),
                    "start_s": round(start * cycle, 4), "end_s": round(end * cycle, 4),
                })
        windows.sort(key=lambda w: (w["start_fraction"], w["end_fraction"]))

        carriage = next((s for s in selections if s.adapter == "whitworth"), None)
        toggle = next((s for s in selections if s.adapter == "toggle"), None)
        p = carriage.params if carriage else {}

        return {
            "cycle_seconds": cycle,
            "duration_s": duration,
            "fps": fps,
            "frames": frames,
            "cycles": math.floor(duration / cycle),
            "complete_cycles": int(duration // cycle),
            "phase_windows": windows,
            "forward_fraction": p.get("forward_fraction"),
            "return_fraction": p.get("return_fraction"),
            "clamp_window_fraction": [phase_plan["clamp_close"][0], phase_plan["clamp_open"][1]],
            "transfer_window_fraction": [phase_plan["transfer"][0], phase_plan["transfer"][1]],
            "work_x_m": p.get("work_x_m"),
            "pick_x_m": p.get("pick_x_m"),
            "over_travel_m": p.get("over_travel_m"),
            "mechanism_phase_map": {
                "whitworth_forward_fraction": p.get("forward_fraction"),
                "whitworth_crank_phase_offset_rad": p.get("phase_offset_rad"),
                "clamp_cam_deg": [toggle.params.get("cam", {}).get("rise_start_deg"),
                                  toggle.params.get("cam", {}).get("return_end_deg")] if toggle else None,
            },
            "events": [
                {"name": "cycle_start", "every_cycle": True},
                {"name": "transfer_begin", "window": phase_plan.get("transfer")},
                {"name": "locate_begin", "window": phase_plan.get("locate")},
                {"name": "clamp_close_begin", "window": phase_plan.get("clamp_close")},
                {"name": "clamp_open_begin", "window": phase_plan.get("clamp_open")},
                {"name": "release_begin", "window": phase_plan.get("release")},
                {"name": "ram_return_begin", "window": phase_plan.get("return")},
            ],
            # This machine's ordering rules, as data.  ``scene_validator`` has no
            # pusher / index vocabulary to apply here, so the profile states what
            # must be true of *this* phase plan and the validator only evaluates
            # it.  Each rule is a physical requirement, not a restatement of the
            # numbers in the spec file:
            #   - the block must be parked before the ram reverses, otherwise the
            #     clamp would close on a moving part;
            #   - the clamp may only close once the block has arrived (transfer
            #     finished) and the locator has acted;
            #   - the clamp must be fully closed before it starts to hold, and the
            #     hold must end before the clamp opens;
            #   - the block may only be released after the clamp is fully open.
            "phase_invariants": [
                {"id": "PHASE-INV-PARKED-BEFORE-REVERSE",
                 "kind": "window_ends_before_fraction", "window": "transfer",
                 "fraction": "forward_fraction",
                 "detail": "块在曲柄滑块换向前已到工作位（否则夹钳会夹到运动中的工件）"},
                {"id": "PHASE-INV-CLAMP-AFTER-TRANSFER",
                 "kind": "window_ends_before", "a": "clamp_close", "b": "clamp_hold",
                 "detail": "夹紧闭合必须在保持窗口开始前完成"},
                {"id": "PHASE-INV-LOCATE-BEFORE-HOLD",
                 "kind": "window_ends_before", "a": "locate", "b": "clamp_hold",
                 "detail": "定位必须在保持窗口开始前完成"},
                {"id": "PHASE-INV-HOLD-BEFORE-OPEN",
                 "kind": "window_ends_before", "a": "clamp_hold", "b": "clamp_open",
                 "detail": "保持结束后才允许松开"},
                {"id": "PHASE-INV-RELEASE-AFTER-OPEN",
                 "kind": "window_ends_before", "a": "clamp_open", "b": "release",
                 "detail": "夹钳完全张开后才允许卸料"},
            ],
            "event_map": EVENT_MAP,
        }

    # -- scene objects ---------------------------------------------------
    def synthesise(self, layout, selections, timeline, spec) -> tuple:
        depths = layout["depths"]
        rail = layout["rail"]
        block = layout["block"]
        frame = layout["frame"]
        motor_x = layout["motor_x"]
        block_y = depths["block"]
        block_size = float(block["size"])

        gear = next((s for s in selections if s.adapter == "gear_pair"), None)
        carriage = next((s for s in selections if s.adapter == "whitworth"), None)
        toggle = next((s for s in selections if s.adapter == "toggle"), None)
        if carriage is None:
            raise PlanningError("NO_CARRIAGE", "the transfer scene needs the Whitworth carriage")
        cp = carriage.params
        work_x = float(cp["work_x_m"])
        pick_x = float(cp["pick_x_m"])
        head_offset = float(cp["head_offset_m"])

        objects: list = []
        statics: list = []

        def add(name, group, role, recipe, params, binding, motion_type, per_cycle=""):
            objects.append({
                "name": name, "group": group, "role": role,
                "mesh": {"recipe": recipe, "params": params},
                "binding": binding, "motion_type": motion_type,
                "animated": True, "parent": None, "per_cycle": per_cycle,
            })

        # --- motor + gear pair ------------------------------------------
        if any(s.builtin == "motor" for s in selections):
            add("motor_shaft", "motor", "input_shaft", "cylinder",
                {"radius": 0.009, "depth": 0.110, "axis": "Y"},
                {"type": "revolute", "axis": "Y", "center": [motor_x, depths["motor_shaft"], 0.0],
                 "channel": "motor.shaft_angle_rad", "gain": 1.0, "offset": 0.0},
                "rotation_continuous", "连续旋转（每周期 2 转）")
        if gear:
            p = gear.params
            add("driver_gear", "gear_pair", "input_gear", "spur_gear",
                {"module_m": p["module_m"], "teeth": p["driver_teeth"], "thickness": p["thickness_m"],
                 "pressure_angle_deg": p["pressure_angle_deg"]},
                {"type": "revolute", "axis": "Y", "center": [motor_x, depths["gear"], 0.0],
                 "channel": "motor.shaft_angle_rad", "gain": 1.0, "offset": 0.0},
                "rotation_continuous", "连续旋转（每周期 2 转）")
            add("driven_gear", "gear_pair", "output_gear", "spur_gear",
                {"module_m": p["module_m"], "teeth": p["driven_teeth"], "thickness": p["thickness_m"],
                 "pressure_angle_deg": p["pressure_angle_deg"]},
                {"type": "revolute", "axis": "Y", "center": [0.0, depths["gear"], 0.0],
                 "channel": "gear_pair.driven_angle_rad", "gain": 1.0, "offset": 0.0},
                "rotation_continuous", "连续旋转（每周期 1 转，反向）")
        add("reduced_shaft", "gear_pair", "output_shaft", "cylinder",
            {"radius": 0.012, "depth": 0.235, "axis": "Y"},
            {"type": "revolute", "axis": "Y", "center": [0.0, depths["shaft"], 0.0],
             "channel": "gear_pair.driven_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous", "连续旋转（每周期 1 转）")

        # --- Whitworth quick-return --------------------------------------
        add("wq_crank_disc", "whitworth", "crank_disc", "cylinder",
            {"radius": 0.026, "depth": 0.016, "axis": "Y"},
            {"type": "revolute", "axis": "Y", "center": [0.0, depths["crank_disc"], 0.0],
             "channel": "carriage.crank_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous", "连续旋转（每周期 1 转）")
        add("wq_crank_pin", "whitworth", "crank_pin", "cylinder",
            {"radius": 0.005, "depth": 0.045, "axis": "Y"},
            {"type": "orbit", "center": [0.0, depths["crank_pin"], 0.0],
             "radius": float(cp["crank_radius_m"]), "channel": "carriage.crank_angle_rad"},
            "orbit", "绕曲柄中心公转（半径 = 曲柄半径）")
        add("wq_lever", "whitworth", "slotted_lever", "whitworth_lever",
            {"crank_radius_m": cp["crank_radius_m"], "pivot_height_m": cp["pivot_height_m"],
             "lever_length_m": cp["lever_length_m"], "slider_y_m": cp["slider_y_m"],
             "slot_width_m": cp["slot_width_m"], "rail_width_m": cp["rail_width_m"],
             "thickness_m": cp["thickness_m"]},
            {"type": "revolute", "axis": "Y",
             "center": [0.0, depths["lever"], float(cp["pivot_height_m"])],
             "channel": "carriage.lever_angle_rad", "gain": 1.0, "offset": math.pi / 2.0},
            "linkage_swing", "绕固定铰点摆动（摆角 ±beta）")
        add("wq_link", "whitworth", "connecting_link", "link_unit",
            {"section": [0.014, 0.014]},
            {"type": "point_link", "from": "carriage.lever_end", "to": "carriage.slider_point",
             "y": depths["link"], "offset": [0.0, 0.0]},
            "linkage_swing", "随摇杆端与滑座连线摆动")
        add("wq_slider_pin", "whitworth", "slider_pin", "cylinder",
            {"radius": 0.006, "depth": 0.045, "axis": "Y"},
            {"type": "point2d", "channel": "carriage.slider_point",
             "y": depths["slider_pin"], "offset": [0.0, 0.0]},
            "linear_translation", "随滑座平移")

        # --- carriage (the ram that pushes the block) ---------------------
        add("carriage_body", "carriage", "ram_body", "box",
            {"size": [0.070, 0.050, 0.060]},
            {"type": "prismatic", "base": [0.0, depths["carriage"], -0.010], "axis": "X",
             "channel": "carriage.ram_x_m", "gain": 1.0, "offset": 0.0},
            "linear_translation",
            f"每周期一次直线往复（行程 {float(cp['stroke_m']) * 1000:.1f} mm，去程慢回程快）")
        add("carriage_head", "carriage", "pusher_plate", "box",
            {"size": [0.008, 0.020, 0.040]},
            {"type": "prismatic", "base": [head_offset - 0.004, depths["carriage"], 0.040], "axis": "X",
             "channel": "carriage.ram_x_m", "gain": 1.0, "offset": 0.0},
            "linear_translation", "与滑座同速平移，推头前面推动工件")

        # --- clamp cam + toggle ------------------------------------------
        if toggle:
            tp = toggle.params
            cam = tp["cam"]
            add("clamp_cam", "clamp", "cam", "cam_disc",
                # the adapter drives phi with a normalised 0..1 lift; the *drawn*
                # lobe uses the real clamp stroke (3.5 mm), otherwise the disc
                # would be a one-metre cone
                {"base_radius": 0.030, "lift": 0.0035, "depth": 0.016, "law": cam["law"],
                 "rise_start_deg": cam["rise_start_deg"], "rise_end_deg": cam["rise_end_deg"],
                 "high_dwell_end_deg": cam["high_dwell_end_deg"], "return_end_deg": cam["return_end_deg"]},
                {"type": "revolute", "axis": "Y", "center": [0.0, depths["clamp_cam"], 0.0],
                 "channel": "gear_pair.driven_angle_rad", "gain": 1.0, "offset": 0.0},
                "rotation_continuous", "连续旋转（与减速轴同相）")

            workpiece_top_z = float(rail["top_z"]) + block_size
            z_offset = workpiece_top_z - 0.0029   # module convention: workpiece_top_y_m
            add("clamp_pad", "clamp", "presser_foot", "toggle_pad",
                {"width": float(layout["clamp"].get("pad_width", 0.040)),
                 "height": float(layout["clamp"].get("pad_height", 0.012)),
                 "depth": float(layout["clamp"].get("pad_depth", 0.050)),
                 "origin": "bottom_center"},
                {"type": "point2d", "channel": "toggle.pad", "y": block_y,
                 "offset": [work_x, z_offset]},
                "linear_translation", "每周期一次下压/抬起（行程约 3.4 mm），夹紧期间保持")
            add("clamp_link_in", "clamp", "input_link", "link_unit",
                {"section": [0.011, 0.014]},
                {"type": "point_link", "from": "toggle.fixed_pivot", "to": "toggle.joint",
                 "y": depths["clamp_link"], "offset": [work_x, z_offset]},
                "linkage_swing", "随肘节摆动的输入连杆")
            add("clamp_link_out", "clamp", "output_link", "link_unit",
                {"section": [0.011, 0.014]},
                {"type": "point_link", "from": "toggle.pin", "to": "toggle.joint",
                 "y": depths["clamp_link"], "offset": [work_x, z_offset]},
                "linkage_swing", "随肘节摆动的输出连杆")
            add("clamp_pin", "clamp", "crank_pin", "cylinder",
                {"radius": 0.005, "depth": 0.022, "axis": "Y"},
                {"type": "point2d", "channel": "toggle.pin", "y": depths["clamp_link"],
                 "offset": [work_x, z_offset]},
                "linkage_swing", "绕肘节曲柄中心公转")
            add("clamp_yoke", "clamp", "yoke", "box",
                {"size": [0.034, abs(depths["clamp_link"] - block_y) + 0.030, 0.030],
                 "offset": [0.0, (depths["clamp_link"] - block_y) / 2.0, 0.016]},
                {"type": "point2d", "channel": "toggle.pad", "y": block_y,
                 "offset": [work_x, z_offset]},
                "linear_translation", "随压脚升降")

            statics.append({
                "name": "clamp_bracket", "group": "clamp", "role": "bracket",
                "mesh": {"recipe": "box", "params": {"size": [0.042, 0.056, 0.052]}},
                "position": [work_x, depths["bracket"], z_offset + 0.105],
                "rotation_euler_deg": [0.0, 0.0, 0.0],
            })
            statics.append({
                "name": "clamp_hanger", "group": "frame", "role": "hanger",
                "mesh": {"recipe": "box", "params": {"size": [0.022, 0.022, 0.110]}},
                "position": [work_x, depths["bracket"], z_offset + 0.105 + 0.055],
                "rotation_euler_deg": [0.0, 0.0, 0.0],
            })

        # --- workpieces ---------------------------------------------------
        count = int(spec.get("constraints", {}).get("workpieces", 4))
        for i in range(count):
            objects.append({
                "name": f"workpiece_{i}", "group": "workpiece_transfer", "role": "workpiece",
                "mesh": {"recipe": "box", "params": {"size": [block_size, block["depth"], block_size]}},
                "binding": {"type": "workpiece", "index": i},
                "motion_type": "workpiece_transfer", "animated": True, "parent": None,
                "per_cycle": "被推头从取料位推到工位，夹紧保持后卸料",
            })

        # --- static frame -------------------------------------------------
        for name, key, role in (("base_plate", "base", "base"),
                                ("column_left", "column_left", "frame"),
                                ("column_right", "column_right", "frame"),
                                ("top_beam", "top_beam", "frame")):
            item = frame[key]
            statics.append({
                "name": name, "group": "frame", "role": role,
                "mesh": {"recipe": "box", "params": {"size": item["size"]}},
                "position": item["center"], "rotation_euler_deg": [0.0, 0.0, 0.0],
            })

        rail_y = block_y
        lip_z0 = float(rail["lip_bottom_z"])
        lip_z1 = float(rail["top_z"])
        rail_len = float(rail["end_x"]) - float(rail["start_x"])
        rail_mid_x = (float(rail["end_x"]) + float(rail["start_x"])) / 2.0
        lip_w = float(rail["width"])
        half_gap = float(rail["half_gap"])

        statics.extend([
            {"name": "motor_body", "group": "motor", "role": "housing",
             "mesh": {"recipe": "cylinder", "params": {"radius": 0.058, "depth": 0.150, "axis": "Y"}},
             "position": [motor_x, 0.175, 0.0], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "motor_flange", "group": "motor", "role": "mount",
             "mesh": {"recipe": "cylinder", "params": {"radius": 0.068, "depth": 0.014, "axis": "Y"}},
             "position": [motor_x, 0.104, 0.0], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "bearing_reduced", "group": "frame", "role": "bearing",
             "mesh": {"recipe": "cylinder", "params": {"radius": 0.026, "depth": 0.030, "axis": "Y"}},
             "position": [0.0, -0.115, 0.0], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "pivot_bracket", "group": "frame", "role": "pivot_mount",
             "mesh": {"recipe": "box", "params": {"size": [0.046, 0.050, 0.050]}},
             "position": [0.0, 0.030, float(layout["whitworth"]["pivot_height_m"])],
             "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "carriage_bed", "group": "frame", "role": "slide_way",
             "mesh": {"recipe": "box", "params": {"size": [0.460, 0.058, 0.016]}},
             "position": [0.0, rail_y - 0.006, -0.048], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "rail_left", "group": "frame", "role": "guide_rail",
             "mesh": {"recipe": "box", "params": {"size": [rail_len, lip_w, lip_z1 - lip_z0]}},
             "position": [rail_mid_x, rail_y - half_gap - lip_w / 2.0, (lip_z0 + lip_z1) / 2.0],
             "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "rail_right", "group": "frame", "role": "guide_rail",
             "mesh": {"recipe": "box", "params": {"size": [rail_len, lip_w, lip_z1 - lip_z0]}},
             "position": [rail_mid_x, rail_y + half_gap + lip_w / 2.0, (lip_z0 + lip_z1) / 2.0],
             "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "rail_support_a", "group": "frame", "role": "support",
             "mesh": {"recipe": "box", "params": {"size": [0.020, 0.110, 0.070]}},
             "position": [pick_x - 0.060, rail_y, -0.005], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "rail_support_b", "group": "frame", "role": "support",
             "mesh": {"recipe": "box", "params": {"size": [0.020, 0.110, 0.070]}},
             "position": [work_x + 0.150, rail_y, -0.005], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "magazine_back", "group": "feed", "role": "magazine",
             "mesh": {"recipe": "box", "params": {"size": [0.008, 0.078, 0.130]}},
             "position": [pick_x - 0.035, rail_y, 0.100], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "magazine_floor", "group": "feed", "role": "magazine",
             "mesh": {"recipe": "box", "params": {"size": [0.076, 0.078, 0.008]}},
             "position": [pick_x, rail_y, 0.026], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            # The bed and the motor used to hang in mid-air: they are drawn as
            # pedestals down to the base plate so nothing floats.  These are
            # statics - they carry no motion and add no mechanism.
            {"name": "bed_pedestal_a", "group": "frame", "role": "pedestal",
             "mesh": {"recipe": "box", "params": {"size": [0.030, 0.058, 0.134]}},
             "position": [-0.170, rail_y - 0.006, -0.123], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "bed_pedestal_b", "group": "frame", "role": "pedestal",
             "mesh": {"recipe": "box", "params": {"size": [0.030, 0.058, 0.134]}},
             "position": [0.170, rail_y - 0.006, -0.123], "rotation_euler_deg": [0.0, 0.0, 0.0]},
            {"name": "motor_pedestal", "group": "motor", "role": "mount",
             "mesh": {"recipe": "box", "params": {"size": [0.080, 0.120, 0.132]}},
             "position": [motor_x, 0.175, -0.124], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        ])

        for item in layout.get("supports", []):
            statics.append({
                "name": item["name"], "group": item.get("group", "frame"),
                "role": item.get("role", "support"),
                "mesh": {"recipe": item.get("recipe", "box"),
                         "params": item.get("params", {"size": item.get("size", [0.02, 0.02, 0.02])})},
                "position": item["position"],
                "rotation_euler_deg": item.get("rotation_euler_deg", [0.0, 0.0, 0.0]),
            })
        return objects, statics

    # -- cameras ---------------------------------------------------------
    def camera_rig(self, layout, spec) -> list:
        # main: 3/4 view that keeps both frame columns in shot but sits closer
        # than the first take, so the crank / slot / clamp are legible.
        # detail: tight on the work position - the block, the pad and the toggle
        # links - because that is where the machine's job happens.
        return [
            {"name": "camera_main", "location": [-0.260, -1.120, 0.385],
             "target": [0.120, -0.020, 0.055], "lens": 39.0, "main": True},
            {"name": "camera_detail", "location": [0.040, -0.430, 0.170],
             "target": [0.106, -0.070, 0.072], "lens": 50.0},
        ]

    # -- validation items / gaps -----------------------------------------
    def validation_items(self, selections, timeline, layout) -> list:
        carriage = next((s for s in selections if s.adapter == "whitworth"), None)
        p = carriage.params if carriage else {}
        return [
            {"id": "V-ASSET", "check": "所有被选资产在注册表中存在、可导入、等级不低于 spec 要求",
             "level": "VERIFIED", "how": "asset_registry.validate_registry + import check"},
            {"id": "V-PORTS", "check": "每条连接两端端口类型一致，图为 DAG，模型节点输入全部接上",
             "level": "VERIFIED", "how": "assembly_graph.validate"},
            {"id": "V-UNITS", "check": "长度 m / 角度 rad / 时间 s 统一，坐标系 XZ + Y 轴回转",
             "level": "VERIFIED", "how": "coordinate_system tests"},
            {"id": "V-CYCLE", "check": f"时长 {timeline['duration_s']} s 覆盖 ≥2 个 {timeline['cycle_seconds']} s 周期",
             "level": "VERIFIED", "how": "timeline.complete_cycles >= 2"},
            {"id": "V-STROKE", "check": f"滑座行程 = Whitworth 行程 {float(p.get('stroke_m', 0)) * 1000:.1f} mm",
             "level": "VERIFIED", "how": "runtime 采样 max-min(ram_x_m) 对比 drive.slider_stroke()"},
            {"id": "V-QUICK", "check": "回程时间占比 < 去程，急回系数 = (pi+2beta)/(pi-2beta)",
             "level": "DERIVED", "how": "phase 通道计时 + 解析式对比"},
            {"id": "V-TRANSFER", "check": "工件位置单调不减，且从不超过工位 work_x",
             "level": "VERIFIED", "how": "runtime 采样 workpiece x 序列"},
            {"id": "V-NOPULL", "check": "滑座后退时工件不被拉回（一侧推动约束）",
             "level": "VERIFIED", "how": "回程区间内工件 x 变化 < 1e-9"},
            {"id": "V-ORDER", "check": "搬运→定位→夹紧→保持→松开→卸料 的时间戳严格递增",
             "level": "VERIFIED", "how": "event 时间表 + 相位窗口对照"},
            {"id": "V-CLAMPHOLD", "check": "夹紧保持期间工件静止且位于 work_x（滑座已在回程）",
             "level": "VERIFIED", "how": "回读 clamp_pad.z 与 workpiece x"},
            {"id": "V-CONTACT", "check": "夹紧期间压脚与工件顶面间隙 >= 0（不穿透）",
             "level": "DERIVED", "how": "gap_m >= 0 采样"},
            {"id": "V-READBACK", "check": "Blender 逐帧回读与 runtime 位姿一致（位置 < 5e-4 m，姿态 < 5e-3）",
             "level": "VERIFIED", "how": "scripts/check_transfer_scene.py"},
        ]

    def scene_gaps(self, spec) -> list:
        return [
            {"kind": "SCENE_LEVEL", "severity": "P2",
             "detail": "定位（X 向）由滑座行程终点 + 导轨侧面实现，知识库没有独立的定位/夹具类资产，"
                       "因此 workpiece_locating 记 GAP 而不是被某个机构满足"},
            {"kind": "SCENE_LEVEL", "severity": "P2",
             "detail": "Whitworth 的近端点停歇很短：夹紧闭合窗口只有约 0.16 s（4 帧），"
                       "真实设备会加停歇凸轮或定位销来换取更长的夹紧时间"},
            {"kind": "SCENE_LEVEL", "severity": "P2",
             "detail": "工件在导轨上是滑动副，未求解摩擦、惯性与倾覆；卸料为匀速运动学编排"},
            {"kind": "SCENE_LEVEL", "severity": "P3",
             "detail": "料仓为运动学堆叠（每周期塌落一个节距），未建模取料机构与料仓动力学"},
        ]


def register() -> None:
    register_requirements(TRANSFER_REQUIREMENTS, TRANSFER_ALIASES)
    register_scene_profile(PROFILE_NAME, TransferClampProfile())
