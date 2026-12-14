"""Phase map for the indexing-and-pusher assembly.

One cycle = one Geneva index + one cam-driven push.  Angles below are
fractions of the cycle, not seconds.
"""

from __future__ import annotations

from dataclasses import dataclass


INDEX_END = 0.25          # Geneva: 90 deg crank, 90 deg table
LOCATE_END = 0.28
APPROACH_START = 0.28     # cam low dwell ends, pusher starts moving
APPROACH_END = 5.0 / 12.0  # cam rise ends
PUSH_END = 7.0 / 12.0     # cam high dwell ends
RETRACT_END = 0.75        # cam return ends
IDLE_END = 1.0


@dataclass(frozen=True)
class PhaseSpan:
    name: str
    start: float
    end: float

    @property
    def duration(self) -> float:
        return self.end - self.start


PHASES = (
    PhaseSpan("feed_enter", 0.0, 0.04),
    PhaseSpan("index", 0.04, INDEX_END),
    PhaseSpan("locate", INDEX_END, LOCATE_END),
    PhaseSpan("approach", LOCATE_END, APPROACH_END),
    PhaseSpan("push", APPROACH_END, PUSH_END),
    PhaseSpan("retract", PUSH_END, RETRACT_END),
    PhaseSpan("idle", RETRACT_END, IDLE_END),
)


def phase_at(u: float) -> str:
    """Phase name for cycle fraction ``u`` in [0, 1)."""
    u = float(u) % 1.0
    for span in PHASES:
        if span.start <= u < span.end:
            return span.name
    return "idle"


def phase_spans() -> tuple[PhaseSpan, ...]:
    return PHASES


def check_phase_table() -> list[str]:
    issues: list[str] = []
    if PHASES[0].start != 0.0 or PHASES[-1].end != 1.0:
        issues.append("phase table must cover [0,1]")
    for a, b in zip(PHASES, PHASES[1:]):
        if abs(a.end - b.start) > 1e-12:
            issues.append(f"gap between {a.name} and {b.name}")
    if INDEX_END > APPROACH_START:
        issues.append("index must finish before approach")
    if not (INDEX_END < APPROACH_END < PUSH_END < RETRACT_END < 1.0):
        issues.append("phase order invalid")
    return issues
