"""Mechanical joint data model — independent of Blender parenting.

Implemented: fixed, revolute, prismatic.
Declared but NOT solved here: cylindrical, rigid, slider (see knowledge guide).

A Joint stores which two nodes it connects, a datum (axis/plane/point), optional
limits and a DOF declaration.  Constraint solving is in assembly_solver.py.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from datum import Datum, datum_from_dict, datum_to_dict

DOF = {"fixed": 0, "rigid": 0, "revolute": 1, "prismatic": 1, "cylindrical": 2}


@dataclass
class Joint:
    id: str
    type: str
    parent: str
    child: str
    datum: Datum | None = None
    limits: dict | None = None
    note: str = ""
    axis_world_hint: tuple | None = None

    def __post_init__(self):
        if self.type not in DOF:
            raise ValueError(f"unsupported joint type {self.type!r}")
        if self.type in ("revolute", "prismatic") and self.datum is None:
            raise ValueError(f"{self.type} joint {self.id} requires a datum")
        if self.limits is not None:
            lo = self.limits.get("min_m")
            hi = self.limits.get("max_m")
            if lo is not None and hi is not None and float(lo) >= float(hi):
                raise ValueError(f"joint {self.id}: limits min_m >= max_m")

    @property
    def dof(self) -> int:
        return DOF[self.type]

    def to_dict(self) -> dict:
        out = {
            "id": self.id, "type": self.type, "parent": self.parent, "child": self.child,
        }
        d = datum_to_dict(self.datum)
        if d is not None:
            out["datum"] = d
        if self.limits is not None:
            out["limits"] = dict(self.limits)
        if self.note:
            out["note"] = self.note
        if self.axis_world_hint is not None:
            out["axis_world_hint"] = list(self.axis_world_hint)
        return out

    @classmethod
    def from_dict(cls, data: dict) -> "Joint":
        hint = data.get("axis_world_hint")
        return cls(
            id=data["id"], type=data["type"], parent=data["parent"], child=data["child"],
            datum=datum_from_dict(data.get("datum")),
            limits=data.get("limits"), note=data.get("note", ""),
            axis_world_hint=tuple(hint) if hint else None,
        )

    def check_limit(self, value_m: float) -> str | None:
        """Return violation message if a joint displacement is out of limits."""
        if self.limits is None:
            return None
        lo, hi = self.limits.get("min_m"), self.limits.get("max_m")
        if lo is not None and float(value_m) < float(lo):
            return f"{self.id}: {value_m:.6g} m < min_m {lo}"
        if hi is not None and float(value_m) > float(hi):
            return f"{self.id}: {value_m:.6g} m > max_m {hi}"
        return None


__all__ = ["DOF", "Joint"]
