"""Run schedule for the drivetrain sample: three load/unload/brake cycles.

One cycle is deliberately short (2.5 s) so a 7.5 s sample shows three complete
"clutch closes -> load spins -> clutch opens -> brake stops" cycles without
cutting the camera.  The schedule is *only* a schedule: it produces engagement
and brake signals, and the dynamics decide what actually happens to the shaft.

Phases within one cycle (fractions of ``cycle_s``):

    0.000 - 0.120   idle      clutch open, brake off  (load at rest)
    0.120 - 0.320   engage    clutch ramps 0 -> 1      (load spins up)
    0.320 - 0.640   drive     clutch closed, brake off
    0.640 - 0.700   release   clutch ramps 1 -> 0
    0.700 - 0.860   brake     pads clamp, load stops
    0.860 - 1.000   hold      brake off, load stays put
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class CycleSchedule:
    cycle_s: float = 2.5
    idle_frac: float = 0.12
    engage_frac: float = 0.20
    drive_frac: float = 0.32
    release_frac: float = 0.06
    brake_frac: float = 0.16

    def __post_init__(self) -> None:
        total = (self.idle_frac + self.engage_frac + self.drive_frac
                 + self.release_frac + self.brake_frac)
        if total > 1.0 + 1e-12:
            raise ValueError("phase fractions must not exceed one cycle")
        if self.cycle_s <= 0.0:
            raise ValueError("cycle_s must be positive")

    # --- phase boundaries inside one cycle --------------------------------
    @property
    def boundaries(self) -> dict:
        f = [0.0]
        for part in (self.idle_frac, self.engage_frac, self.drive_frac,
                     self.release_frac, self.brake_frac):
            f.append(f[-1] + part)
        f.append(1.0)
        names = ["idle", "engage", "drive", "release", "brake", "hold"]
        return {name: (f[i] * self.cycle_s, f[i + 1] * self.cycle_s)
                for i, name in enumerate(names)}

    def cycle_index(self, t: float) -> int:
        return int(t // self.cycle_s)

    def phase_at(self, t: float) -> str:
        ph = t % self.cycle_s
        for name, (lo, hi) in self.boundaries.items():
            if lo <= ph < hi:
                return name
        return "hold"

    # --- the two signals ---------------------------------------------------
    def engagement(self, t: float) -> float:
        ph = t % self.cycle_s
        b = self.boundaries
        lo, hi = b["engage"]
        if lo <= ph < hi:
            return (ph - lo) / (hi - lo)
        lo, hi = b["release"]
        if lo <= ph < hi:
            return 1.0 - (ph - lo) / (hi - lo)
        if b["drive"][0] <= ph < b["drive"][1]:
            return 1.0
        return 0.0

    def braking(self, t: float) -> bool:
        ph = t % self.cycle_s
        lo, hi = self.boundaries["brake"]
        return lo <= ph <= hi

    # --- reporting ---------------------------------------------------------
    @property
    def phase_table(self) -> list:
        return [{"phase": name, "start_s": round(lo, 4), "end_s": round(hi, 4)}
                for name, (lo, hi) in self.boundaries.items()]

    def events(self, duration: float) -> list:
        """Every phase boundary actually visited in ``duration`` seconds."""
        out = []
        cycles = int(duration // self.cycle_s) + 1
        for k in range(cycles):
            for name, (lo, hi) in self.boundaries.items():
                t = k * self.cycle_s + lo
                if 0.0 <= t <= duration:
                    out.append({"t": round(t, 4), "cycle": k, "phase": name})
        return out

    @property
    def summary(self) -> dict:
        return {"cycle_s": self.cycle_s, "phase_table": self.phase_table}