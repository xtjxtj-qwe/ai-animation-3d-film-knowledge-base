"""Reusable mechanical assembly structure (stage 08).

Pure Python.  No Blender import anywhere in this package.
Submodules use absolute imports (same style as the stage-06 framework), so this
package adds its own directory to ``sys.path`` before importing them.
"""

from __future__ import annotations

import sys
from pathlib import Path

_HERE = str(Path(__file__).resolve().parent)
if _HERE not in sys.path:
    sys.path.insert(0, _HERE)

from transform import Transform, axis_angle, planar_quat, compose_chain  # noqa: E402,F401
from datum import Axis, Plane, Point, datum_from_dict  # noqa: E402,F401
from joint import Joint, DOF  # noqa: E402,F401
from assembly_tree import Node, AssemblyTree  # noqa: E402,F401
from assembly_solver import AssemblySolver, SolveResult  # noqa: E402,F401

__all__ = [
    "Transform", "axis_angle", "planar_quat", "compose_chain",
    "Axis", "Plane", "Point", "datum_from_dict",
    "Joint", "DOF", "Node", "AssemblyTree", "AssemblySolver", "SolveResult",
]
