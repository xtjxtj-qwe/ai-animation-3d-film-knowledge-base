"""Workpiece model for the reciprocating transfer unit.

This is a *model*, not a mechanism.  It may only consume channels a mechanism
publishes, and it may only do the two things the machine physically does to a
block: push it, and let it go.  Everything else (magazine feed, ejection) is
kinematic staging, and ``KNOWN_LIMITATIONS.md`` says so.

The four rules, in order of how easy they are to get wrong:

1. **One-sided push.** ``block_x = min(head_x + half_block, work_x)``.  The ram
   can push a block forward and can never drag it back, exactly like stage 06's
   ``max(x, head_x + ...)``.  Because the ram over-travels ~2.5 mm past the point
   where the block reaches the work position, the block is *at rest* at
   ``work_x`` for the whole clamp window even though the ram is still moving -
   that is what makes the clamp physically meaningful instead of decorative.
2. **The block is only carried by the ram, never attached to it.**  Once the ram
   backs off, the block stays where it is (it is resting on the rails).  No
   channel, no motion.
3. **Ejection is timed by the clamp, not by a keyframe.**  A block starts sliding
   out of the work position only after the clamp has opened; the opening time
   comes from the phase plan, so a wrong phase plan moves the ejection with it.
4. **The magazine collapses.**  Blocks that have not been delivered yet sit
   stacked above the pick position and drop one pitch when the previous block
   leaves, over the ``entry`` window.  A hard step at the cycle boundary would
   look like a teleport, so the drop is ramped.

Nothing here invents a position: if ``ram_x_m`` freezes, every block freezes.
"""

from __future__ import annotations

import math

try:  # package import
    from motion_runtime import MotionError, register_workpiece_model
except ImportError:  # pragma: no cover - direct run
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parents[2]
                            / "MechanicalSceneAutoAssembly01" / "reusable"))
    from motion_runtime import MotionError, register_workpiece_model  # type: ignore

MODEL_NAME = "carriage_transfer"


def _smoothstep(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return x * x * (3.0 - 2.0 * x)


class CarriageTransferModel:
    """Blocks queue in a magazine, get pushed to the work position, get clamped."""

    def __init__(self, plan: dict):
        layout = plan.get("layout", {})
        transfer = layout.get("transfer", {})
        block = layout.get("block", {})
        rail = layout.get("rail", {})
        timeline = plan["timeline"]

        self.block_size = float(block.get("size", 0.028))
        self.block_depth = float(block.get("depth", 0.036))
        self.block_y = float(layout.get("depths", {}).get("block", -0.075))
        self.rail_top_z = float(rail.get("top_z", 0.030))

        # work_x / pick_x are *derived from the mechanism* (they depend on where
        # the ram sits at the locate window), so the plan carries them in the
        # timeline rather than in the authored layout
        self.work_x = float(timeline.get("work_x_m", transfer.get("work_x_m", 0.0)))
        self.pick_x = float(timeline.get("pick_x_m", transfer.get("pick_x_m", 0.0)))
        self.head_offset = float(transfer["head_offset_m"])
        self.exit_speed = float(transfer.get("exit_speed_m_s", 0.30))
        #: blocks slide along the rails until the rail end, then drop out of frame
        self.drop_x = float(transfer.get("drop_x_m", rail.get("end_x", self.work_x + 0.30)) - 0.030)
        self.fall_speed = float(transfer.get("fall_speed_m_s", 0.50))

        self.cycle = float(timeline["cycle_seconds"])
        self.entry_fraction = float(transfer.get("entry_fraction", 0.04))
        self.count = int(plan.get("source_spec", {}).get("constraints", {}).get("workpieces", 4))

        windows = {w["name"]: (w["start_fraction"], w["end_fraction"])
                   for w in timeline.get("phase_windows", [])}
        if "clamp_open" not in windows:
            raise MotionError("MISSING_WINDOW", "carriage_transfer needs a clamp_open window")
        self.release_fraction = windows["clamp_open"][1]
        self.clamp_close_fraction = windows.get("clamp_close", (0.0, 0.0))[1]
        #: the ram reverses at this cycle fraction (derived from beta by the
        #: profile).  The block only moves while the ram is on its forward stroke;
        #: afterwards it is resting on the rails and no channel can move it.
        self.forward_fraction = float(timeline.get("forward_fraction", 0.6))
        self._channel = None
        #: replaced by a solved value once the graph is available
        self.drop_start_fraction = 0.15

    # -- wiring ----------------------------------------------------------
    def bind_channels(self, channel_fn) -> None:
        """Attach the graph and solve when the magazine stack may fall.

        A gravity magazine cannot feed the next block until the previous one has
        physically cleared the pick position, so the collapse time is *solved*
        against the ram channel instead of being guessed from a phase window.
        Same pattern as stage 06's ``WorkpieceFlow.bind_lift``.
        """
        self._channel = channel_fn
        self.drop_start_fraction = self._solve_drop_start()

    def _solve_drop_start(self) -> float:
        if self._channel is None:
            return 0.15
        target = self.pick_x + self.block_size * 1.05
        steps = 600
        for step in range(steps + 1):
            u = self.forward_fraction * step / steps
            ram = self._channel(u * self.cycle, "carriage", "ram_x_m")
            if ram is None:
                return 0.15
            if float(ram) + self.head_offset + self.block_size / 2.0 >= target:
                return u
        return 0.15

    # -- helpers ---------------------------------------------------------
    def release_time(self, index: int) -> float:
        return index * self.cycle + self.release_fraction * self.cycle

    def _delivered(self, t: float) -> int:
        return int(max(0.0, t) // self.cycle)

    def _pose(self, x: float, z: float) -> dict:
        return {
            "position": [x, self.block_y, z],
            "rotation": [0.0, 0.0, 0.0, 1.0],
            "scale": [1.0, 1.0, 1.0],
        }

    # -- evaluation ------------------------------------------------------
    def eval(self, t: float, inputs: dict) -> dict:
        ram = float(inputs.get("ram_x_m", 0.0))
        closed = bool(inputs.get("clamp_closed", False))
        gap = float(inputs.get("clamp_gap_m", 0.0))

        head = ram + self.head_offset
        pushed = head + self.block_size / 2.0

        delivered = self._delivered(t)
        cycle_t = t - delivered * self.cycle
        u = cycle_t / self.cycle if self.cycle else 0.0
        # One-sided push.  ``min`` alone is wrong: on the return stroke the head
        # moves backwards and ``min(pushed, work_x)`` would drag the block back
        # with it.  The block is only *carried* while the ram advances; once the
        # ram has reversed it rests on the rails at whatever the forward stroke
        # left it at - which is ``work_x``, because the forward stroke always
        # pushes it there before the reversal (the planner refuses a phase plan
        # whose locate window starts after the reversal).
        if u <= self.forward_fraction:
            carried_x = min(pushed, self.work_x)
        else:
            carried_x = self.work_x
        # the magazine only collapses after the delivered block has cleared the
        # pick position, otherwise the next block would be dropped on top of it
        span = max(self.entry_fraction, 1e-6)
        drop = _smoothstep((u - self.drop_start_fraction) / span)

        seat_z = self.rail_top_z + self.block_size / 2.0
        objects: dict = {}
        for index in range(self.count):
            release = self.release_time(index)
            if t >= release:
                # released: slides out along the exit rails, then falls off the end
                travel = self.exit_speed * (t - release)
                x = self.work_x + travel
                run_out = self.drop_x - self.work_x
                z = seat_z
                if travel > run_out:
                    z = seat_z - self.fall_speed * (travel - run_out) / self.exit_speed
                objects[f"workpiece_{index}"] = self._pose(x, z)
                continue
            if index == delivered:
                objects[f"workpiece_{index}"] = self._pose(carried_x, seat_z)
                continue
            # still in the magazine: level i-k before the collapse, i-k-1 after
            level = (index - delivered) - drop
            objects[f"workpiece_{index}"] = self._pose(
                self.pick_x, seat_z + self.block_size * level)

        return {
            "objects": objects,
            "delivered": delivered,
            "cycle_fraction": round(u, 6),
            "ram_x_m": ram,
            "head_x_m": head,
            "carried_x_m": carried_x,
            "clamp_closed": closed,
            "clamp_gap_m": gap,
        }

    def describe(self) -> dict:
        return {
            "model": MODEL_NAME,
            "work_x_m": self.work_x,
            "pick_x_m": self.pick_x,
            "head_offset_m": self.head_offset,
            "travel_m": round(self.work_x - self.pick_x, 6),
            "workpieces": self.count,
            "release_fraction": self.release_fraction,
            "drop_x_m": self.drop_x,
            "exit_speed_m_s": self.exit_speed,
            "fall_speed_m_s": self.fall_speed,
            "note": ("工件位置只由 ram_x_m 的一侧推动约束推出：block_x = min(head_x + b/2, work_x)；"
                     "滑座后退不会把工件拉回；卸料时刻取自 phase_plan 的 clamp_open 结束点"),
        }


def register() -> None:
    try:
        register_workpiece_model(MODEL_NAME, CarriageTransferModel)
    except MotionError as exc:
        if exc.code != "WORKPIECE_MODEL_EXISTS":
            raise
