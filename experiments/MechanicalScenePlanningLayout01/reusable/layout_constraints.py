"""Layout primitives and constraint checks.

Sizes are DERIVED/APPROXIMATION from registered mechanism parameters.
Positions are NOT stored here: they must be computed by layout_solver.
"""
from __future__ import annotations

from dataclasses import dataclass, field

Vec3 = tuple[float, float, float]

DEFAULT_FOOTPRINT: Vec3 = (0.30, 0.12, 0.25)

# Size rules use REGISTERED PARAMETERS, not hand-written world coordinates.
# Output: (size_x, size_y, size_z) in metres. Evidence: APPROXIMATION.
FOOTPRINT_RULES = {
    "MECH-SLC-001": lambda p: (4.0 * p.get("r", 1.0) * p.get("scale_m", 0.05) + 0.10, 0.12,
                                3.0 * p.get("r", 1.0) * p.get("scale_m", 0.05) + 0.06),
    "MECH-CAM-001": lambda p: (2.6 * p.get("lift_m", 0.11) + 0.10, 0.12,
                                2.2 * p.get("lift_m", 0.11) + 0.08),
    "MECH-RKP-001": lambda p: (0.30 + 20.0 * p.get("module_m", 0.004), 0.14,
                                0.10 + 12.0 * p.get("module_m", 0.004)),
    "MECH-SCR-001": lambda p: (0.16 + 40.0 * p.get("lead_m", 0.004), 0.10,
                                0.08 + 12.0 * p.get("lead_m", 0.004)),
    "MECH-WQR-001": lambda p: (0.34, 0.12, 0.20),
    "MECH-GNV-001": lambda p: (1.8 * p.get("center_distance_m", 0.22), 0.12,
                                1.8 * p.get("center_distance_m", 0.22)),
    "MECH-RAT-001": lambda p: (0.10 * p.get("teeth", 24) * 0.02 + 0.10, 0.10, 0.22),
    "MECH-TGL-001": lambda p: (2.0 * (p.get("input_link_m", 0.095) + p.get("output_link_m", 0.075)) + 0.06,
                                0.10, 2.5 * p.get("crank_radius_m", 0.035) + 0.16),
    "MECH-IDX-001": lambda p: (0.80, 0.40, 0.30),
}


@dataclass(frozen=True)
class Footprint:
    size: Vec3
    workspace: Vec3
    mounting_face: str = "bottom"
    evidence_level: str = "APPROXIMATION"
    basis: str = ""


@dataclass(frozen=True)
class Connection:
    from_id: str
    to_id: str
    axis_relation: str = "coaxial"     # coaxial | parallel | intersecting | perpendicular | serial_linear
    port_kind: str = "rotation"        # rotation | linear
    basis: str = "derived from IO port kinds"


@dataclass
class LayoutConfig:
    gap_m: float = 0.06
    layer_depth_m: float = 0.28
    frame_thickness_m: float = 0.04
    maintenance_margin_m: float = 0.10
    workpiece_path_width_m: float = 0.12
    compact_gap_m: float = 0.02
    tolerance_m: float = 1e-6
    source: str = "project_parameter"   # never presented as industry law


def estimate_footprint(asset_id: str, parameters: dict) -> Footprint:
    rule = FOOTPRINT_RULES.get(asset_id)
    if rule is None:
        return Footprint(DEFAULT_FOOTPRINT, DEFAULT_FOOTPRINT,
                         evidence_level="UNVERIFIED",
                         basis="no size rule; conservative placeholder, must not be used as engineering envelope")
    size = tuple(round(float(v), 6) for v in rule(parameters or {}))
    return Footprint(size, size, evidence_level="APPROXIMATION",
                     basis=f"derived from registry parameters of {asset_id}")


def box_overlap(a_center: Vec3, a_size: Vec3, b_center: Vec3, b_size: Vec3, tol: float = 0.0) -> bool:
    return all(abs(a_center[i] - b_center[i]) < (a_size[i] + b_size[i]) / 2 - tol for i in range(3))


def enclosing_box(centers: list[Vec3], sizes: list[Vec3]) -> dict:
    if not centers:
        return {"center": [0.0, 0.0, 0.0], "size": [0.0, 0.0, 0.0]}
    mins = [min(c[i] - s[i] / 2 for c, s in zip(centers, sizes)) for i in range(3)]
    maxs = [max(c[i] + s[i] / 2 for c, s in zip(centers, sizes)) for i in range(3)]
    return {"center": [round((mins[i] + maxs[i]) / 2, 6) for i in range(3)],
            "size": [round(maxs[i] - mins[i], 6) for i in range(3)]}


def check_axis_relations(placements: list[dict], connections: list[Connection]) -> list[dict]:
    """Check that connected axes are geometrically alignable in the computed layout."""
    by_id = {p["component_id"]: p for p in placements}
    violations = []
    for conn in connections:
        a, b = by_id.get(conn.from_id), by_id.get(conn.to_id)
        if not a or not b:
            violations.append({"type": "axis_endpoint_missing", "connection": conn.from_id + "->" + conn.to_id})
            continue
        if conn.axis_relation == "coaxial" and abs(a["position"][2] - b["position"][2]) > 1e-4:
            violations.append({
                "type": "axis_not_coaxial",
                "pair": [conn.from_id, conn.to_id],
                "detail": f"z heights {a['position'][2]:.4f} vs {b['position'][2]:.4f}",
            })
        if conn.axis_relation == "parallel" and a["orientation"] != b["orientation"]:
            violations.append({"type": "axis_not_parallel", "pair": [conn.from_id, conn.to_id]})
    return violations


def check_mounting_faces(placements: list[dict]) -> list[dict]:
    return [{"type": "mounting_face_mismatch", "component": p["component_id"]}
            for p in placements if p.get("mounting_datum") not in ("FRAME_TOP", "FRAME_SIDE", "WORKTABLE")]


def check_maintenance_space(placements: list[dict], envelope: dict, config: LayoutConfig) -> list[dict]:
    issues = []
    for p in placements:
        c, s = p["position"], p["footprint"]["size"]
        for axis, label in ((0, "x"), (1, "y"), (2, "z")):
            need = config.maintenance_margin_m
            low = c[axis] - s[axis] / 2
            high = envelope["center"][axis] + envelope["size"][axis] / 2
            if axis == 2:
                # Frame top is the mounting surface; no clearance needed below it.
                continue
            if high - (c[axis] + s[axis] / 2) < need and axis == 0:
                issues.append({"type": "maintenance_space_insufficient", "component": p["component_id"],
                               "axis": label, "required_m": need})
    return issues


def check_workpiece_path(placements: list[dict], config: LayoutConfig) -> list[dict]:
    """Workpiece corridor along +X at worktable height, below mounted mechanisms."""
    if not placements:
        return []
    xs = [p["position"][0] for p in placements]
    span = max(xs) - min(xs) + max(p["footprint"]["size"][0] for p in placements) + 0.20
    corridor_center = (0.0, 0.0, config.frame_thickness_m / 2)
    corridor_size = (span, config.workpiece_path_width_m, config.frame_thickness_m)
    issues = []
    for p in placements:
        c, s = p["position"], p["footprint"]["size"]
        if box_overlap(c, s, corridor_center, corridor_size, tol=1e-4):
            issues.append({"type": "workpiece_path_blocked", "component": p["component_id"],
                           "note": "component footprint intersects the +X worktable corridor"})
    return issues
