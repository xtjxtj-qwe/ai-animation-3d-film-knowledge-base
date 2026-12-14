"""Legacy average-speed chain drive retained for side-by-side comparison.

The original ``ChainDrive`` class in ``chain_motion.py`` advances links at
``v_avg=p*z*omega/(2*pi)`` and reports a separate instantaneous speed.  This
module gives that model a distinct name so the refined polygon model can be
compared without changing the old public class.
"""

from __future__ import annotations

from .chain_motion import ChainDrive


class AverageSpeedChainDrive(ChainDrive):
    """Backward-compatible average-speed model (no integrated polygon phase)."""

    def displacement(self, t: float) -> float:
        return self.chain_offset(t)
