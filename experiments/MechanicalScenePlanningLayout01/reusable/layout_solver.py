"""Constraint + bounding-box graph layout solver.

All component POSITIONS are computed here from mechanism list, assembly graph,
mounting datums and device envelope. No pre-written world coordinates are used.
Sizes are estimates derived from registered parameters (APPROXIMATION).
"""
from __future__ import annotations

from collections import deque

from layout_constraints import (
    Connection, LayoutConfig, check_axis_relations, check_maintenance_space,
    check_mounting_faces, check_workpiece_path, enclosing_box, estimate_footprint,
)

SOLVER_VERSION = "1.0.0"
IDENTITY_QUAT = [0.0, 0.0, 0.0, 1.0]


def build_assembly_graph(chain: list[dict]) -> tuple[dict[str, list[str]], list[Connection]]:
    """Linear chain from the planner, expressed as an explicit connection graph."""
    ids = [c["asset_id"] + "#" + str(i) for i, c in enumerate(chain)]
    adjacency = {cid: [] for cid in ids}
    connections: list[Connection] = []
    for i, (left, right) in enumerate(zip(ids, ids[1:])):
        adjacency[left].append(right)
        adjacency[right].append(left)
        out_kinds = {p.get("kind") for p in chain[i]["capability_view"].get("outputs", [])}
        linear = "linear" in out_kinds
        connections.append(Connection(
            from_id=left, to_id=right,
            axis_relation="serial_linear" if linear else "coaxial",
            port_kind="linear" if linear else "rotation",
            basis="derived from output port kinds of registered assets",
        ))
    return adjacency, connections


def assign_layers(adjacency: dict[str, list[str]], root: str | None = None) -> dict[str, int]:
    """BFS depth in the assembly graph; deterministic tie-break by ID."""
    if not adjacency:
        return {}
    start = root or sorted(adjacency)[0]
    layers = {start: 0}
    queue = deque([start])
    while queue:
        node = queue.popleft()
        for nb in sorted(adjacency.get(node, [])):
            if nb not in layers:
                layers[nb] = layers[node] + 1
                queue.append(nb)
    for node in sorted(adjacency):
        layers.setdefault(node, 0)
    return layers


def _place(chain: list[dict], config: LayoutConfig, gap: float) -> tuple[list[dict], dict, list[dict]]:
    """Compute positions. This is the actual layout algorithm."""
    ids = [c["asset_id"] + "#" + str(i) for i, c in enumerate(chain)]
    adjacency, connections = build_assembly_graph(chain)
    layers = assign_layers(adjacency, ids[0] if ids else None)

    # capability_view stores parameter ranges as nested {value, unit, ...} records;
    # unwrap to raw values before deriving a footprint.
    footprints = {}
    for i, cid in enumerate(ids):
        raw = {k: v.get("value") for k, v in
               chain[i]["capability_view"].get("applicable_parameter_range", {}).items()
               if isinstance(v, dict) and "value" in v}
        footprints[cid] = estimate_footprint(chain[i]["asset_id"], raw)

    if not chain:
        return [], enclosing_box([], []), []

    # Step 1: stack along X in graph order with explicit gap (no hard-coded world coords).
    max_half_z = max(footprints[cid].size[2] / 2 for cid in ids)
    axis_height = round(config.frame_thickness_m + max_half_z, 6)
    cursor_x = 0.0
    placements = []
    max_layer = max(layers.values())
    for i, cid in enumerate(ids):
        fp = footprints[cid]
        x = cursor_x + fp.size[0] / 2
        cursor_x += fp.size[0] + gap
        y = round((layers[cid] - max_layer / 2) * config.layer_depth_m, 6)
        placements.append({
            "component_id": cid,
            "mechanism_id": chain[i]["asset_id"],
            "position": [round(x, 6), y, axis_height],
            "orientation": list(IDENTITY_QUAT),
            "position_source": "computed",
            "source_detail": f"X=cumulative footprint+gap({gap}m); Y=BFS layer {layers[cid]}; "
                             f"Z=frame_thickness+max_half_z (common shaft height)",
            "footprint": {"center": [0.0, 0.0, 0.0], "size": list(fp.size)},
            "workspace": {"center": [0.0, 0.0, 0.0], "size": list(fp.workspace)},
            "layer": layers[cid],
            "mounting_datum": "FRAME_TOP",
            "connections": [c.from_id if c.to_id == cid else c.to_id for c in connections
                            if c.from_id == cid or c.to_id == cid],
            "size_evidence_level": fp.evidence_level,
            "size_basis": fp.basis,
        })

    # Step 2: shift all positions so the device origin sits at (0,0,0).
    centers = [p["position"] for p in placements]
    envelope = enclosing_box(centers, [p["footprint"]["size"] for p in placements])
    shift = [-envelope["center"][i] for i in range(3)]
    # Keep Z: axis_height already places the mechanism bottom on FRAME_TOP.
    shift[2] = 0.0
    for p in placements:
        p["position"] = [round(p["position"][i] + shift[i], 6) for i in range(3)]
    centers = [p["position"] for p in placements]
    envelope = enclosing_box(centers, [p["footprint"]["size"] for p in placements])
    return placements, envelope, [c.__dict__ for c in connections]


def solve_layout(plan: dict, requirement: dict, config: LayoutConfig | None = None) -> dict:
    """Compute a spatial layout from a mechanism plan. Returns layout_schema.json-compatible dict."""
    config = config or LayoutConfig()
    chain = (plan.get("recommended") or {}).get("chain") or []
    placements, envelope, connections = _place(chain, config, config.gap_m)

    limit = requirement.get("parameters", {}).get("space_limits_m")
    overflow = []
    if limit and placements:
        for axis, label in ((0, "x"), (1, "y"), (2, "z")):
            if envelope["size"][axis] > limit[label] + config.tolerance_m:
                overflow.append({"type": "envelope_exceeds_space_limit", "axis": label,
                                 "computed_m": envelope["size"][axis], "allowed_m": limit[label]})

    # Constraint-guided retry: tighten inter-mechanism gap and recompute (real iteration).
    retry = None
    if overflow:
        compact, compact_env, _ = _place(chain, config, config.compact_gap_m)
        retry = {"gap_m": config.compact_gap_m, "computed_envelope": compact_env,
                 "still_overflow": any(compact_env["size"][axis] > limit[label] + config.tolerance_m
                                       for axis, label in ((0, "x"), (1, "y"), (2, "z")))}
        if not retry["still_overflow"]:
            placements, envelope = compact, compact_env
            overflow = []

    axis_issues = check_axis_relations(placements, [Connection(**c) for c in connections])
    mount_issues = check_mounting_faces(placements)
    maint_issues = check_maintenance_space(placements, envelope, config)
    path_issues = check_workpiece_path(placements, config)
    for item in overflow + axis_issues + mount_issues:
        item["severity"] = "blocking"
    for item in maint_issues + path_issues:
        item["severity"] = "warning"
    unresolved = overflow + axis_issues + mount_issues + maint_issues + path_issues

    datums = {
        "device_origin": {"origin": [0.0, 0.0, 0.0], "axes": "X right, Y depth, Z up",
                          "position_source": "computed", "note": "envelope centre projected to frame bottom"},
        "frame_mount": {"origin": [0.0, 0.0, 0.0], "axes": "FRAME_TOP at z=frame_thickness",
                        "position_source": "project_parameter", "note": f"thickness={config.frame_thickness_m} m"},
        "input_axis": {"origin": placements[0]["position"] if placements else None,
                       "axes": "+X", "position_source": "computed" if placements else "undetermined"},
        "output_axis": {"origin": placements[-1]["position"] if placements else None,
                        "axes": "+X or linear", "position_source": "computed" if placements else "undetermined"},
        "worktable": {"origin": None, "axes": "XZ plane", "position_source": "undetermined",
                      "note": "not enough requirement data to place worktable"},
        "workpiece": {"origin": None, "axes": "-", "position_source": "undetermined",
                      "note": "workpiece size not supplied"},
        "maintenance_zone": {"origin": None, "axes": "-", "position_source": "undetermined",
                             "note": "maintenance margin applied as constraint only"},
    }

    return {
        "layout_id": f"LAYOUT-{requirement.get('requirement_id', 'UNKNOWN')}",
        "unit": "m",
        "datums": datums,
        "placements": placements,
        "connections": connections,
        "device_envelope": limit or {"center": [0, 0, 0], "size": [None, None, None]},
        "computed_envelope": envelope,
        "spatial_relations": connections,
        "unresolved_conflicts": unresolved,
        "algorithm": {
            "name": "constraint_bbox_graph_layout_v1",
            "steps": [
                "build assembly graph from planner chain",
                "BFS layer assignment",
                "derive footprint from registered parameters",
                "stack footprints along X with explicit gap",
                "set common shaft height from max half-Z",
                "centre device envelope on origin",
                "retry with compact gap if envelope exceeds limit",
                "run axis / mounting / maintenance / path constraint checks",
            ],
            "inputs": {
                "mechanism_count": len(chain),
                "space_limit": limit,
                "config": config.__dict__,
            },
            "outputs": {"placement_count": len(placements),
                        "computed_envelope": envelope,
                        "unresolved_conflict_count": len(unresolved)},
        },
        "retry": retry,
        "evidence_level": "APPROXIMATION",
        "known_limitations": [
            "footprint sizes are approximated from registry parameters, not from real meshes",
            "AABB overlap is a coarse screen; OBB / mesh checks are in layout_validation",
            "motion collision check is discrete sampling, not continuous collision detection",
            "clearance is sampled estimate; solid containment uses non-convex mesh approximation",
            "layout feasibility is geometric/kinematic only, not dynamic or engineering",
        ],
        "solver_version": SOLVER_VERSION,
    }


if __name__ == "__main__":  # pragma: no cover
    import json
    sample = {"recommended": {"chain": []}}
    print(json.dumps(solve_layout(sample, {"requirement_id": "EMPTY"}), indent=2, ensure_ascii=False)[:800])
