"""Playback / transport layer around the motion runtime.

The runtime answers "what is the scene at time t"; the controller answers "are we
playing, paused, where is the cursor, what happened between the last two
frames".  Keeping them apart means the Blender builder can pull poses frame by
frame (runtime only) while an interactive tool can pause, scrub and reset
(controller), and both see the same numbers.

Transport semantics
-------------------
- ``play()`` starts from the current cursor (or 0 after ``reset()``).
- ``pause()`` freezes the cursor; ``resume()`` continues from it.
- ``advance(dt)`` moves the cursor and returns the new state, so a UI loop is
  ``while playing: state = ctl.advance(1/24)``.
- ``seek(t)`` is a random-access sample; it does not replay events.
- ``reset()`` returns to ``IDLE`` at t = 0.
"""

from __future__ import annotations

from dataclasses import dataclass, field

try:  # package import
    from .motion_runtime import MotionRuntime, MotionState, MotionError
except ImportError:  # pragma: no cover
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from motion_runtime import MotionRuntime, MotionState, MotionError  # type: ignore


@dataclass
class ControllerStatus:
    state: str
    time_s: float
    frame: int
    cycle: int
    cycle_fraction: float
    duration_s: float
    fps: int
    events_seen: int = 0

    def as_dict(self) -> dict:
        return {
            "state": self.state,
            "time_s": round(self.time_s, 6),
            "frame": self.frame,
            "cycle": self.cycle,
            "cycle_fraction": round(self.cycle_fraction, 6),
            "duration_s": self.duration_s,
            "fps": self.fps,
            "events_seen": self.events_seen,
        }


class SceneController:
    IDLE = "IDLE"
    PLAYING = "PLAYING"
    PAUSED = "PAUSED"
    FINISHED = "FINISHED"

    def __init__(self, runtime: MotionRuntime):
        self.runtime = runtime
        self.duration = runtime.duration
        self.fps = runtime.fps
        self.cycle = runtime.cycle
        self.cursor = 0.0
        self.state = self.IDLE
        self.event_log: list = []
        self._last_state: MotionState | None = None

    # -- transport --------------------------------------------------------
    def play(self) -> ControllerStatus:
        if self.cursor >= self.duration - 1e-9:
            self.cursor = 0.0
            self.event_log.clear()
        self.state = self.PLAYING
        return self.status()

    def pause(self) -> ControllerStatus:
        if self.state == self.PLAYING:
            self.state = self.PAUSED
        return self.status()

    def resume(self) -> ControllerStatus:
        if self.state in (self.PAUSED, self.IDLE):
            self.state = self.PLAYING
        return self.status()

    def reset(self) -> ControllerStatus:
        self.cursor = 0.0
        self.state = self.IDLE
        self.event_log.clear()
        self._last_state = None
        return self.status()

    def seek(self, t: float) -> MotionState:
        if t < 0.0 or t > self.duration + 1e-9:
            raise MotionError("SEEK_OUT_OF_RANGE", f"t must be in [0, {self.duration}], got {t}")
        self.cursor = min(float(t), self.duration)
        return self.sample_at(self.cursor)

    def advance(self, dt: float | None = None) -> MotionState:
        dt = (1.0 / self.fps) if dt is None else float(dt)
        if dt < 0:
            raise MotionError("NEGATIVE_DT", f"dt must be >= 0, got {dt}")
        if self.state == self.PLAYING:
            self.cursor = min(self.duration, self.cursor + dt)
            if self.cursor >= self.duration - 1e-9:
                self.state = self.FINISHED
        return self.sample_at(self.cursor)

    def run_to(self, t: float | None = None, dt: float | None = None) -> list:
        """Play from the cursor to ``t`` and return the sampled frames."""
        target = self.duration if t is None else min(float(t), self.duration)
        dt = dt or (1.0 / self.fps)
        out = []
        self.play()
        while self.cursor < target - 1e-9:
            out.append(self.advance(dt))
        return out

    # -- sampling ---------------------------------------------------------
    def sample_at(self, t: float) -> MotionState:
        state = self.runtime.sample(t)
        self._record(state)
        return state

    def _record(self, state: MotionState) -> None:
        for event in state.events:
            self.event_log.append({"time": round(state.time, 6), "event": event})
        self._last_state = state

    def status(self) -> ControllerStatus:
        frame = self.runtime.frame_of(self.cursor) if self.cursor < self.duration else self.runtime.frame_count
        cycle = int(self.cursor // self.cycle) if self.cycle else 0
        fraction = (self.cursor % self.cycle) / self.cycle if self.cycle else 0.0
        return ControllerStatus(
            state=self.state, time_s=self.cursor, frame=frame, cycle=cycle,
            cycle_fraction=fraction, duration_s=self.duration, fps=self.fps,
            events_seen=len(self.event_log),
        )

    def events(self) -> list:
        return list(self.event_log)

    def describe(self) -> dict:
        return {
            "transport": self.status().as_dict(),
            "scene": {
                "objects": sorted(self.runtime.bindings),
                "cycle_seconds": self.cycle,
                "duration_s": self.duration,
            },
        }