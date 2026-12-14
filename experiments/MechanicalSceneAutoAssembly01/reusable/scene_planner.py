"""Turn a requirement spec into a structured, checkable scene plan.

The planner is deliberately dumb about language and smart about structure:

    requirements  ->  function slots  ->  candidate assets  ->  typed connections
                  ->  mechanism parameters  ->  timeline  ->  scene objects

Nothing in this file knows how a Geneva drive works.  It knows the *registry*
says which asset can deliver ``intermittent_indexing``, what ports it has, how
far it is verified and what it cannot do - and it refuses to glue together
things whose ports or timing do not line up.  If a requirement cannot be met the
planner reports a gap or raises ``PlanningError``; it never invents a mechanism.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Sequence

try:  # package import
    from .asset_registry import Registry, load_registry, search_assets, get_asset, CAPABILITIES
except ImportError:  # pragma: no cover - direct run
    import sys

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from asset_registry import Registry, load_registry, search_assets, get_asset, CAPABILITIES  # type: ignore

PLAN_VERSION = "1.0"
_LEVEL_RANK = {"VERIFIED": 0, "DERIVED": 1, "APPROXIMATION": 2, "UNVERIFIED": 3, "UNKNOWN": 4}


class PlanningError(Exception):
    """A spec that cannot be satisfied.  Always carries a machine-readable code."""

    def __init__(self, code: str, message: str, details: dict | None = None):
        super().__init__(f"[{code}] {message}")
        self.code = code
        self.message = message
        self.details = details or {}

    def as_dict(self) -> dict:
        return {"code": self.code, "message": self.message, "details": self.details}


# ---------------------------------------------------------------------------
# requirement vocabulary
# ---------------------------------------------------------------------------
REQUIREMENT_LIBRARY = {
    "continuous_motor_input": {
        "capability": "rotation_source",
        "label_zh": "连续旋转输入",
        "order": 0,
        "input_kind": "none",
        "output_kind": "rotation",
        "required": True,
        "builtin": "motor",
        "node": "motor",
    },
    "speed_reduction": {
        "capability": "rotation_reduction",
        "node": "gear_pair",
        "label_zh": "减速与定比传动",
        "order": 1,
        "input_kind": "rotation",
        "output_kind": "rotation",
        "required": True,
    },
    "intermittent_indexing": {
        "capability": "intermittent_indexing",
        "node": "geneva",
        "label_zh": "间歇分度",
        "order": 2,
        "input_kind": "rotation",
        "output_kind": "rotation_intermittent",
        "required": True,
    },
    "linear_pushing": {
        "capability": "linear_push",
        "node": "push_cam",
        "label_zh": "推料往复",
        "order": 3,
        "input_kind": "rotation",
        "output_kind": "linear",
        "required": True,
    },
    "clamping": {
        "capability": "clamping",
        "node": "toggle",
        "label_zh": "夹紧",
        "order": 4,
        "input_kind": "rotation",
        "output_kind": "linear",
        "required": True,
    },
}

REQUIREMENT_ALIASES = {
    "motor": "continuous_motor_input",
    "motor_input": "continuous_motor_input",
    "continuous_rotation": "continuous_motor_input",
    "reduce_speed": "speed_reduction",
    "gear_reduction": "speed_reduction",
    "indexing": "intermittent_indexing",
    "intermittent_motion": "intermittent_indexing",
    "pushing": "linear_pushing",
    "push_workpiece": "linear_pushing",
    "clamp": "clamping",
    "clamp_workpiece": "clamping",
}


def register_requirements(definitions: dict, aliases: dict | None = None) -> None:
    """Extension point: a new scene profile adds vocabulary without forking.

    ``REQUIREMENT_LIBRARY`` used to be a closed list of five feeding-machine
    functions, which made every new scene fail with
    ``requirement not in REQUIREMENT_LIBRARY``.  Registering definitions here
    keeps ``build_functions`` / ``select_for_function`` / ``_hard_reject``
    untouched - they were already capability-driven, only the vocabulary was
    hard-coded.
    """
    for key, definition in definitions.items():
        if key in REQUIREMENT_LIBRARY:
            raise PlanningError("REQUIREMENT_EXISTS", f"requirement {key!r} is already defined")
        for field_name in ("capability", "label_zh", "order", "input_kind", "output_kind"):
            if field_name not in definition:
                raise PlanningError("BAD_REQUIREMENT",
                                    f"requirement {key!r} is missing {field_name!r}")
        REQUIREMENT_LIBRARY[key] = dict(definition)
    if aliases:
        for alias, target in aliases.items():
            if target not in REQUIREMENT_LIBRARY:
                raise PlanningError("BAD_ALIAS", f"alias {alias!r} points at unknown {target!r}")
            REQUIREMENT_ALIASES[alias] = target


DEFAULT_LAYOUT = {
    "plane": "XZ",
    "reduced_shaft": [0.0, 0.0],
    "motor_x": -0.096,
    "depths": {
        "motor_shaft": 0.030,
        "gear": 0.057,
        "lock_cam": 0.014,
        "crank": 0.027,
        "wheel": 0.003,
        "table": -0.022,
        "cam": -0.048,
        "rod": -0.048,
        "block": -0.048,
        "clamp": -0.081,
        "bracket": -0.081,
    },
    "table": {
        "center": [0.220, 0.0],
        "radius": 0.205,
        "station_radius": 0.160,
        "stations": 4,
        "thickness": 0.016,
        "pad_size": 0.056,
    },
    "block": {"size": 0.028, "depth": 0.036},
    "clamp": {
        "station_index": 0,
        "phi_open_rad": -0.30,
        "phi_closed_rad": 0.02,
        "allow_over_center": True,
        "pad_depth": 0.051,
    },
    "pusher": {
        "station_index": 1,
        "retract_x": 0.300,
        "head_width": 0.024,
    },
    "frame": {
        "base": {"center": [0.160, 0.0, -0.335], "size": [0.920, 0.260, 0.022]},
        "column_left": {"center": [-0.245, 0.0, -0.090], "size": [0.050, 0.240, 0.480]},
        "column_right": {"center": [0.655, 0.0, -0.090], "size": [0.050, 0.240, 0.480]},
        "top_beam": {"center": [0.205, 0.0, 0.345], "size": [0.950, 0.160, 0.040]},
    },
    "exit_chute": {"start_x": 0.425, "angle_deg": -30.0, "length": 0.200, "speed_m_s": 0.28},
}

# One cycle, in the order a real machine runs it:
# clamp the workpiece -> push it out -> retract -> release -> index the table.
# Indexing must come *after* the push, otherwise the block that was clamped is
# already gone when the pusher arrives (a real bug this ordering prevents).
DEFAULT_PHASE_PLAN = {
    "entry": [0.00, 0.05],
    "clamp_close": [0.06, 0.12],
    "push": [0.14, 0.25],
    "retract": [0.26, 0.34],
    "clamp_open": [0.34, 0.40],
    "index": [0.42, 0.67],
    "release": [0.67, 0.85],
    "idle": [0.85, 1.00],
}


# ---------------------------------------------------------------------------
# scene profiles
# ---------------------------------------------------------------------------
class SceneProfile:
    """The scene-specific half of planning, behind one interface.

    ``plan_scene`` is generic up to the point where a *machine* has to be laid
    out: which parameters a mechanism gets, which phase windows exist, and which
    objects the scene contains are properties of the machine, not of the
    framework.  Stage 06 kept those three steps as module functions bound to the
    intermittent-feeding layout; a profile is the same code behind a name, so a
    second scene plugs in instead of forking the planner.

    A profile must provide ``layout``, ``phase_plan``, ``configure``,
    ``timeline``, ``synthesise``, ``model_taps``, ``model_nodes`` and
    ``workpiece_model``.  ``prepare`` is optional and runs after asset selection.
    """

    name = "default"
    layout: dict = DEFAULT_LAYOUT
    phase_plan: dict = DEFAULT_PHASE_PLAN
    workpiece_model = "workpiece_flow"

    def prepare(self, selections, spec: dict) -> None:  # pragma: no cover - hook
        """Adjust node names / adapters after selection, before wiring."""

    def configure(self, selection, spec, layout, ratio, motor_omega, phase_plan) -> dict:
        return _configure(selection, spec, layout, ratio, motor_omega, phase_plan)

    def model_taps(self, selections) -> list:
        return _default_model_taps(selections)

    def model_nodes(self, selections) -> list:
        return [{"node": "workpiece_flow",
                 "inputs": {"table_angle_rad": "rotation_intermittent", "clamp_locked": "state",
                            "pusher_lift_m": "linear"}}]

    def timeline(self, spec, layout, phase_plan, selections) -> dict:
        return _timeline(spec, layout, phase_plan, selections)

    def synthesise(self, layout, selections, timeline, spec) -> tuple:
        return _synthesise_objects(layout, selections, timeline, spec)

    def camera_rig(self, layout, spec) -> list:
        """Cameras for the builder.  Empty list = let the builder use its own."""
        return []

    def validation_items(self, selections, timeline, layout) -> list:
        return _validation_items(selections, timeline, layout)

    def scene_gaps(self, spec) -> list:
        """Extra scene-level gaps the machine knows about but the framework cannot."""
        return []


SCENE_PROFILES: dict = {}


def register_scene_profile(name: str, profile) -> None:
    if name in SCENE_PROFILES:
        raise PlanningError("PROFILE_EXISTS", f"scene profile {name!r} is already registered")
    SCENE_PROFILES[name] = profile


# ---------------------------------------------------------------------------
# small helpers
# ---------------------------------------------------------------------------
def _merge(base: dict, override: dict | None) -> dict:
    out = json.loads(json.dumps(base))
    for key, value in (override or {}).items():
        if isinstance(value, dict) and isinstance(out.get(key), dict):
            out[key] = _merge(out[key], value)
        else:
            out[key] = value
    return out


def _port(asset, kind: str, direction: str) -> dict | None:
    ports = asset.inputs if direction == "in" else asset.outputs
    for port in ports:
        if port.get("kind") == kind:
            return port
    return None


@dataclass
class FunctionSlot:
    function_id: str
    requirement: str
    capability: str
    label_zh: str
    order: int
    input_kind: str
    output_kind: str
    required: bool = True
    builtin: str | None = None
    node_hint: str = ""

    def as_dict(self) -> dict:
        return {
            "function_id": self.function_id,
            "requirement": self.requirement,
            "capability": self.capability,
            "label_zh": self.label_zh,
            "input_kind": self.input_kind,
            "output_kind": self.output_kind,
            "required": self.required,
            "builtin": self.builtin,
            "node": self.node_hint,
        }


@dataclass
class Selection:
    function: FunctionSlot
    asset_id: str | None
    node: str
    adapter: str | None
    builtin: str | None
    params: dict = field(default_factory=dict)
    reason: str = ""
    verification_level: str = ""
    source_path: str = ""
    ports_in: dict = field(default_factory=dict)
    ports_out: dict = field(default_factory=dict)


# ---------------------------------------------------------------------------
# planning steps
# ---------------------------------------------------------------------------
def build_functions(spec: dict) -> tuple:
    """Map requirements onto ordered function slots; return (slots, unmapped)."""
    slots: list = []
    unmapped: list = []
    for index, raw in enumerate(spec.get("requirements", [])):
        key = REQUIREMENT_ALIASES.get(raw, raw)
        definition = REQUIREMENT_LIBRARY.get(key)
        if definition is None:
            unmapped.append({"requirement": raw, "reason": "requirement not in REQUIREMENT_LIBRARY"})
            continue
        slots.append(FunctionSlot(
            function_id="",  # assigned after sorting
            requirement=key,
            capability=definition["capability"],
            label_zh=definition["label_zh"],
            order=definition["order"],
            input_kind=definition["input_kind"],
            output_kind=definition["output_kind"],
            required=definition.get("required", True),
            builtin=definition.get("builtin"),
            node_hint=definition.get("node", ""),
        ))
    # stable sort: library order, then original position
    order_index = {s.requirement: i for i, s in enumerate(slots)}
    slots.sort(key=lambda s: (s.order, order_index[s.requirement]))
    for i, slot in enumerate(slots, start=1):
        slot.function_id = f"F{i}"
    return slots, unmapped


def _adapter_input_name(adapter_id: str | None) -> str | None:
    """The adapter's own input name (graph channels use it, asset ports may differ)."""
    if not adapter_id:
        return None
    try:
        try:
            from .module_adapter import ADAPTER_SPECS
        except ImportError:
            from module_adapter import ADAPTER_SPECS
    except ImportError:  # pragma: no cover
        return None
    inputs = list(ADAPTER_SPECS.get(adapter_id, {}).get("inputs", {}))
    return inputs[0] if inputs else None


def _hard_reject(asset, slot: FunctionSlot, spec: dict, used: set, min_level: str) -> str | None:
    if not asset.executable:
        return "not executable (no importable module)"
    if slot.capability not in asset.capabilities:
        return f"declares no {slot.capability} capability"
    if asset.level_rank > _LEVEL_RANK[min_level]:
        return f"verification {asset.verification_level} below required {min_level}"
    if slot.input_kind != "none" and _port(asset, slot.input_kind, "in") is None:
        return f"no input port of kind {slot.input_kind}"
    if _port(asset, slot.output_kind, "out") is None:
        return f"no output port of kind {slot.output_kind}"
    if spec.get("constraints", {}).get("forbid_approximation") and asset.verification_level == "APPROXIMATION":
        return "approximation assets forbidden by spec"
    if asset.asset_id in used and not spec.get("constraints", {}).get("allow_reuse"):
        return "already used by another function (reuse disabled)"
    if asset.asset_id in spec.get("constraints", {}).get("avoid", []):
        return "listed in constraints.avoid"
    return None


def _score(asset, slot: FunctionSlot, spec: dict, selected_ids: Sequence[str]) -> float:
    score = 60.0 - 15.0 * asset.level_rank
    if asset.role and slot.capability.replace("rotation_", "") in asset.role:
        score += 12.0
    if asset.role in ("indexer", "reducer", "pusher", "clamp") and asset.role == _role_hint(slot):
        score += 8.0
    if asset.evidence.get("min_example"):
        score += 4.0
    if all(dep in selected_ids for dep in asset.dependencies):
        score += 3.0
    if asset.asset_id in spec.get("constraints", {}).get("prefer", []):
        score += 25.0
    if asset.category == "assembly":
        score -= 10.0  # prefer a single mechanism over a whole pre-built assembly
    if not asset.adapter:
        # no adapter in the registry = the asset cannot be plugged into the graph
        # without new glue; prefer a candidate that already speaks the interface.
        # (the scene profile may still supply one for a mechanism the library has
        #  no alternative for - see MECH-WQR-001 in stage 07)
        score -= 8.0
    return score


def _role_hint(slot: FunctionSlot) -> str:
    return {
        "intermittent_indexing": "indexer",
        "rotation_reduction": "reducer",
        "linear_push": "pusher",
        "clamping": "clamp",
    }.get(slot.capability, "")


def select_for_function(slot, registry, spec, used, min_level) -> tuple:
    """Return (selection, rejected_list)."""
    rejected: list = []
    if slot.builtin:
        out_port = {"name": "shaft_angle_rad", "kind": slot.output_kind, "unit": "rad",
                    "note": "内置电机轴角，符号为负（CW），使外啮合齿轮副把减速轴送回 CCW"}
        selection = Selection(
            function=slot, asset_id=None, node=slot.node_hint or slot.builtin, adapter=None,
            builtin=slot.builtin, reason="场景内置运动源（电机），不属于知识库资产",
            verification_level="DERIVED",
            ports_out={out_port["name"]: out_port},
        )
        return selection, rejected

    candidates = [a for a in registry.assets if slot.capability in a.capabilities]
    scored: list = []
    used_ids = list(used)
    for asset in candidates:
        reason = _hard_reject(asset, slot, spec, used_ids, min_level)
        if reason:
            rejected.append({"function_id": slot.function_id, "asset_id": asset.asset_id,
                             "reason": reason, "verification_level": asset.verification_level})
            continue
        scored.append((_score(asset, slot, spec, used_ids), asset))
    scored.sort(key=lambda item: (-item[0], item[1].asset_id))

    if not scored:
        if slot.required:
            raise PlanningError(
                "NO_CAPABLE_ASSET",
                f"no asset can deliver {slot.capability} for {slot.requirement}",
                {"function": slot.as_dict(), "rejected": rejected},
            )
        return None, rejected

    asset = scored[0][1]
    in_port = _port(asset, slot.input_kind, "in") if slot.input_kind != "none" else None
    out_port = _port(asset, slot.output_kind, "out")
    # the node name is a planning decision (role), not a property of the asset:
    # the same cam adapter can serve a push cam and a clamp cam in one scene
    node_name = slot.node_hint or asset.adapter or asset.asset_id.lower().replace("-", "_")
    adapter_in = _adapter_input_name(asset.adapter)
    selection = Selection(
        function=slot,
        asset_id=asset.asset_id,
        node=node_name,
        adapter=asset.adapter,
        builtin=None,
        verification_level=asset.verification_level,
        source_path=asset.source_path,
        ports_in={adapter_in: in_port} if (in_port and adapter_in) else ({in_port["name"]: in_port} if in_port else {}),
        ports_out={out_port["name"]: out_port} if out_port else {},
        reason=(
            f"{asset.name} 声明 {slot.capability}，端口 {slot.input_kind}->{slot.output_kind} 匹配，"
            f"证据等级 {asset.verification_level}；候选 {len(candidates)} 个，评分 {scored[0][0]:.0f}"
        ),
    )
    return selection, rejected


def plan_scene(spec: dict, registry: Registry | None = None) -> dict:
    if registry is None:
        registry = load_registry()
    constraints = spec.get("constraints", {})
    min_level = constraints.get("min_verification", "DERIVED")
    if min_level not in _LEVEL_RANK:
        raise PlanningError("BAD_MIN_VERIFICATION", f"unknown min_verification {min_level!r}")

    functions, unmapped = build_functions(spec)
    if not functions:
        raise PlanningError("NO_REQUIREMENTS", "spec has no usable requirements", {"unmapped": unmapped})

    # a profile owns everything that is a property of the *machine* (parameters,
    # phase windows, objects); without one the stage-06 feeding layout applies
    profile_name = str(spec.get("scene_profile", "") or "").strip()
    profile = SCENE_PROFILES.get(profile_name) if profile_name else None
    if profile_name and profile is None:
        raise PlanningError("UNKNOWN_SCENE_PROFILE",
                            f"spec asks for scene_profile {profile_name!r}",
                            {"known": sorted(SCENE_PROFILES)})

    layout = _merge(profile.layout if profile else DEFAULT_LAYOUT, spec.get("layout"))
    phase_plan = _merge(profile.phase_plan if profile else DEFAULT_PHASE_PLAN, spec.get("phase_plan"))

    selections: list = []
    rejected: list = []
    used_ids: list = []
    for slot in functions:
        selection, rejects = select_for_function(slot, registry, spec, used_ids, min_level)
        rejected.extend(rejects)
        if selection is None:
            continue
        selections.append(selection)
        if selection.asset_id:
            used_ids.append(selection.asset_id)

    if profile is not None:
        profile.prepare(selections, spec)

    mechanism_count = sum(1 for s in selections if s.asset_id)
    if mechanism_count < constraints.get("min_mechanisms", 0):
        raise PlanningError(
            "TOO_FEW_MECHANISMS",
            f"plan uses {mechanism_count} mechanisms, spec requires at least {constraints.get('min_mechanisms')}",
            {"selected": [s.asset_id for s in selections]},
        )
    if constraints.get("max_mechanisms") and mechanism_count > constraints["max_mechanisms"]:
        raise PlanningError(
            "TOO_MANY_MECHANISMS",
            f"plan uses {mechanism_count} mechanisms, spec allows at most {constraints['max_mechanisms']}",
        )

    # --- deterministic parameters ---------------------------------------
    ratio, motor_omega = _derive_drive(spec, selections)
    configure = profile.configure if profile else _configure
    for selection in selections:
        selection.params = configure(selection, spec, layout, ratio, motor_omega, phase_plan)

    # --- connections -----------------------------------------------------
    connections = _connect(selections, phase_plan, profile)

    # --- timeline --------------------------------------------------------
    timeline = (profile.timeline if profile else _timeline)(spec, layout, phase_plan, selections)

    # --- scene objects ---------------------------------------------------
    objects, static_objects = (profile.synthesise if profile else _synthesise_objects)(
        layout, selections, timeline, spec)

    # --- requirements coverage / gaps -----------------------------------
    coverage = _coverage(functions, selections, unmapped)
    gaps = _gaps(selections, coverage, registry, spec)
    if profile is not None:
        gaps.extend(profile.scene_gaps(spec))
    validation_items = (profile.validation_items if profile else _validation_items)(
        selections, timeline, layout)

    expected_motion = _expected_motion(objects, selections, timeline)

    plan = {
        "plan_version": PLAN_VERSION,
        "scene_name": spec["scene_name"],
        "title_zh": spec.get("title_zh", spec["scene_name"]),
        "source_spec": spec,
        "requirements": list(spec.get("requirements", [])),
        "functions": [s.as_dict() for s in functions],
        "selections": [
            {
                "function_id": s.function.function_id,
                "requirement": s.function.requirement,
                "asset_id": s.asset_id,
                "node": s.node,
                "adapter": s.adapter,
                "builtin": s.builtin,
                "verification_level": s.verification_level,
                "source_path": f"experiments/{s.source_path}" if s.source_path else None,
                "params": s.params,
                "reason": s.reason,
            }
            for s in selections
        ],
        "rejected": rejected,
        "connections": connections,
        "dependencies": _dependencies(selections, connections),
        "layout": layout,
        "coordinate_system": {
            "plane": layout["plane"],
            "angle_unit": "rad",
            "length_unit": "m",
            "rotation_axis": "Y",
            "planar_angle": "from +X toward +Z, positive counter-clockwise seen from +Y",
            "blender_mapping": "rotation_euler.y = -theta; runtime emits quaternions in xyzw order",
            "depth_note": "Y is scene depth only (layer separation), never a motion axis",
            "depths": layout["depths"],
        },
        "timeline": timeline,
        "expected_motion": expected_motion,
        "validation_items": validation_items,
        "gaps": gaps,
        "coverage": coverage,
        "objects": objects,
        "static_objects": static_objects,
        "nodes": [
            {"node": s.node, "kind": "source" if s.builtin == "motor" else ("adapter" if s.adapter else "model"),
             "adapter": s.adapter, "asset_id": s.asset_id}
            for s in selections
        ] + [{"node": item["node"], "kind": "model", "adapter": None, "asset_id": None}
             for item in (profile.model_nodes(selections) if profile else
                          [{"node": "workpiece_flow", "inputs": {}}])],
        "summary": {
            "mechanism_count": mechanism_count,
            "adapter_count": len({s.adapter for s in selections if s.adapter}),
            "distinct_motion_types": sorted({o["motion_type"] for o in objects if o.get("motion_type")}),
            "animated_objects": sum(1 for o in objects if o.get("animated")),
            "static_objects": len(static_objects),
            "cycle_seconds": timeline["cycle_seconds"],
            "duration_s": timeline["duration_s"],
            "cycles_completed": round(timeline["duration_s"] / timeline["cycle_seconds"], 3),
            "verification_levels": sorted({s.verification_level for s in selections if s.asset_id}),
            "gap_count": len(gaps),
        },
    }
    # profile-owned keys are only written when a profile is active, so the
    # stage-06 plan JSON stays byte-identical
    if profile is not None:
        plan["scene_profile"] = profile_name
        plan["workpiece_model"] = profile.workpiece_model
        plan["model_nodes"] = profile.model_nodes(selections)
        rig = profile.camera_rig(layout, spec)
        if rig:
            plan["camera_rig"] = rig
    return plan


# ---------------------------------------------------------------------------
# derivation
# ---------------------------------------------------------------------------
def _derive_drive(spec: dict, selections) -> tuple:
    constraints = spec.get("constraints", {})
    cycle = float(constraints.get("cycle_seconds", 3.0))
    rpm = float(constraints.get("motor_rpm", 60.0))
    motor_omega = 2.0 * math.pi * rpm / 60.0
    revs_per_cycle = motor_omega * cycle / (2.0 * math.pi)
    ratio = revs_per_cycle  # reduced shaft must make exactly one revolution per cycle
    if abs(ratio - round(ratio)) > 1e-9:
        raise PlanningError(
            "CYCLE_RATIO_NOT_INTEGER",
            f"motor makes {revs_per_cycle:.4f} rev per cycle; a single-rev reducer needs an integer ratio",
            {"motor_rpm": rpm, "cycle_seconds": cycle},
        )
    return float(round(ratio)), motor_omega


def _configure(selection: Selection, spec: dict, layout: dict, ratio: float,
               motor_omega: float, phase_plan: dict) -> dict:
    constraints = spec.get("constraints", {})
    cycle = float(constraints.get("cycle_seconds", 3.0))
    if selection.builtin == "motor":
        return {
            "rpm": float(constraints.get("motor_rpm", 60.0)),
            "omega_rad_s": motor_omega,
            "angle(t)": "-omega_rad_s * t  (negative = clockwise, so the external gear pair turns the reduced shaft CCW)",
            "revs_per_cycle": ratio,
        }
    if selection.adapter == "gear_pair":
        driver_teeth = 12
        driven_teeth = int(round(driver_teeth * ratio))
        if driven_teeth % 2:
            driven_teeth += 1
        module_m = abs(layout["motor_x"]) * 2.0 / (driver_teeth + driven_teeth)
        # snap the module to 0.5 mm so the geometry is a plausible gear, not a float
        module_m = round(module_m / 0.0005) * 0.0005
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
    if selection.adapter == "geneva":
        index_angle = float(constraints.get("index_angle_deg", 90.0))
        slots = int(round(360.0 / index_angle))
        if abs(360.0 / slots - index_angle) > 1e-6:
            raise PlanningError("INDEX_ANGLE_NOT_DIVISOR",
                                f"index angle {index_angle} deg is not 360/slots", {"slots": slots})
        beta_frac = 1.0 / (2.0 * slots)  # crank half angle beta as a cycle fraction
        start = phase_plan["index"][0]
        offset = -2.0 * math.pi * (start + beta_frac)
        center = layout["table"]["center"]
        return {
            "slots": slots,
            "index_angle_deg": 360.0 / slots,
            "center_distance_m": round(math.dist(layout["reduced_shaft"], center), 6),
            "thickness_m": 0.022,
            "crank_phase_offset_rad": offset,
            "index_window": [round(start, 4), round(start + 2 * beta_frac, 4)],
            "wheel_center": [center[0], center[1], 0.0],
        }
    if selection.adapter == "cam_follower":
        if selection.function.capability == "linear_push":
            stroke = float(constraints.get("push_stroke_m", 0.11))
            windows = phase_plan["push"] + phase_plan["retract"]
            rise_start, rise_end = phase_plan["push"]
            high_dwell_end = phase_plan["retract"][0]
            return_end = phase_plan["retract"][1]
            return {
                "law": "345",
                "lift_m": stroke,
                "rise_start_deg": round(360.0 * rise_start, 3),
                "rise_end_deg": round(360.0 * rise_end, 3),
                "high_dwell_end_deg": round(360.0 * high_dwell_end, 3),
                "return_end_deg": round(360.0 * return_end, 3),
                "role": "push",
                "stroke_m": stroke,
            }
        close_start, close_end = phase_plan["clamp_close"]
        open_start, open_end = phase_plan["clamp_open"]
        return {
            "law": "345",
            "lift_m": 1.0,
            "rise_start_deg": round(360.0 * close_start, 3),
            "rise_end_deg": round(360.0 * close_end, 3),
            "high_dwell_end_deg": round(360.0 * open_start, 3),
            "return_end_deg": round(360.0 * open_end, 3),
            "role": "clamp",
            "stroke_m": None,
            "note": "normalised 0..1 lift; the toggle adapter maps it onto phi_open..phi_closed",
        }
    if selection.adapter == "toggle":
        clamp = layout["clamp"]
        close_start, close_end = phase_plan["clamp_close"]
        open_start, open_end = phase_plan["clamp_open"]
        return {
            "phi_open_rad": float(clamp["phi_open_rad"]),
            "phi_closed_rad": float(clamp["phi_closed_rad"]),
            "allow_over_center": bool(clamp.get("allow_over_center", True)),
            "pad_depth_m": float(clamp.get("pad_depth", 0.051)),
            "module_defaults": {"crank_radius_m": 0.035, "input_link_m": 0.095,
                                "output_link_m": 0.075, "clamp_pad_height_m": 0.014},
            "cam": {
                "law": "345",
                "rise_start_deg": round(360.0 * close_start, 3),
                "rise_end_deg": round(360.0 * close_end, 3),
                "high_dwell_end_deg": round(360.0 * open_start, 3),
                "return_end_deg": round(360.0 * open_end, 3),
                "note": "同一根减速轴上的第二个凸轮；adapter 把升程 0..1 线性映射到 phi_open..phi_closed",
            },
        }
    if selection.adapter == "slider_crank":
        return {"r": 1.0, "rod_l": 3.0, "scale_m": float(constraints.get("push_stroke_m", 0.11)) / 0.16}
    return {}


def _connect(selections, phase_plan, profile=None) -> list:
    connections: list = []
    for i, selection in enumerate(selections):
        if selection.builtin or selection.function.input_kind == "none":
            continue
        source = None
        for j in range(i - 1, -1, -1):
            candidate = selections[j]
            out_port = _port_kind_of(candidate, selection.function.input_kind)
            if out_port:
                source = (candidate, out_port)
                break
        if source is None:
            if selection.function.required:
                raise PlanningError(
                    "NO_UPSTREAM_PORT",
                    f"{selection.function.requirement} needs {selection.function.input_kind} but no upstream function provides it",
                    {"function": selection.function.function_id},
                )
            continue
        src_node, out_port = source
        # graph channels are named by the *adapter* contract, which may differ
        # from the asset's own port name (e.g. toggle: phi_rad -> cam_angle_rad)
        in_name = _adapter_input_name(selection.adapter) or next(iter(selection.ports_in))
        connection = {
            "from": f"{src_node.node}.{out_port['name']}",
            "to": f"{selection.node}.{in_name}",
            "kind": selection.function.input_kind,
            "gain": 1.0,
            "offset": 0.0,
            "note": f"{src_node.function.requirement} -> {selection.function.requirement}",
        }
        if selection.adapter == "geneva" and selection.params.get("crank_phase_offset_rad"):
            connection["offset"] = selection.params["crank_phase_offset_rad"]
            connection["note"] += "（曲柄相对凸轮轴有一个装配相位偏移）"
        connections.append(connection)

    # model node taps (which channels feed the scene-level workpiece model is a
    # property of the machine, so a profile may replace the default set)
    taps = profile.model_taps(selections) if profile else _default_model_taps(selections)
    connections.extend(taps)
    return connections


def _default_model_taps(selections) -> list:
    """Stage-06 taps: the geneva table, the clamp state and the pusher lift."""
    connections: list = []
    geneva = next((s for s in selections if s.adapter == "geneva"), None)
    toggle = next((s for s in selections if s.adapter == "toggle"), None)
    push = next((s for s in selections if s.adapter == "cam_follower"
                 and s.params.get("role") == "push"), None)
    if geneva:
        connections.append({"from": f"{geneva.node}.table_angle_rad", "to": "workpiece_flow.table_angle_rad",
                            "kind": "rotation_intermittent", "gain": 1.0, "offset": 0.0,
                            "note": "分度台角 -> 工件流转模型"})
    if toggle:
        connections.append({"from": f"{toggle.node}.closed", "to": "workpiece_flow.clamp_locked",
                            "kind": "state", "gain": 1.0, "offset": 0.0,
                            "note": "压脚闭合状态（gap<=0.5mm）-> 工件流转模型"})
    if push:
        connections.append({"from": f"{push.node}.lift_m", "to": "workpiece_flow.pusher_lift_m",
                            "kind": "linear", "gain": 1.0, "offset": 0.0,
                            "note": "推料凸轮升程 -> 工件流转模型"})
    return connections


def _port_kind_of(selection: Selection, kind: str):
    for name, port in selection.ports_out.items():
        if port.get("kind") == kind:
            return port
    return None


def _dependencies(selections, connections) -> dict:
    deps: dict = {}
    for selection in selections:
        deps[selection.node] = []
    for connection in connections:
        src = connection["from"].split(".")[0]
        dst = connection["to"].split(".")[0]
        if dst in deps and src not in deps[dst]:
            deps[dst].append(src)
    return deps


def _timeline(spec: dict, layout: dict, phase_plan: dict, selections) -> dict:
    constraints = spec.get("constraints", {})
    cycle = float(constraints.get("cycle_seconds", 3.0))
    duration = float(spec["motion_duration"])
    fps = int(spec["output"].get("fps", 24))
    frames = int(round(duration * fps))

    windows = []
    for name in ("entry", "clamp_close", "push", "retract", "clamp_open", "index", "release", "idle"):
        start, end = phase_plan.get(name, [0.0, 0.0])
        if end > start:
            windows.append({"name": name, "start_fraction": round(start, 4), "end_fraction": round(end, 4),
                            "start_s": round(start * cycle, 4), "end_s": round(end * cycle, 4)})
    # the plan is data-driven: report the windows in the order they actually run
    windows.sort(key=lambda w: w["start_fraction"])

    geneva = next((s for s in selections if s.adapter == "geneva"), None)
    index_window = geneva.params.get("index_window") if geneva else None
    toggle = next((s for s in selections if s.adapter == "toggle"), None)
    push_cam = next((s for s in selections if s.adapter == "cam_follower"
                     and s.params.get("role") == "push"), None)

    return {
        "cycle_seconds": cycle,
        "duration_s": duration,
        "fps": fps,
        "frames": frames,
        "cycles": math.floor(duration / cycle),
        "complete_cycles": int(duration // cycle),
        "phase_windows": windows,
        "index_window_fraction": index_window,
        "clamp_window_fraction": [phase_plan["clamp_close"][0], phase_plan["clamp_open"][1]],
        "push_window_fraction": [phase_plan["push"][0], phase_plan["retract"][0]],
        "mechanism_phase_map": {
            "geneva_crank": geneva.params.get("index_window") if geneva else None,
            "clamp_cam_deg": [toggle.params.get("cam", {}).get("rise_start_deg"),
                              toggle.params.get("cam", {}).get("return_end_deg")] if toggle else None,
            "push_cam_deg": [push_cam.params.get("rise_start_deg"), push_cam.params.get("return_end_deg")] if push_cam else None,
        },
        "events": [
            {"name": "cycle_start", "every_cycle": True},
            {"name": "block_entry", "window": phase_plan.get("entry")},
            {"name": "clamp_close", "window": phase_plan.get("clamp_close")},
            {"name": "index_begin", "window": phase_plan.get("index")},
            {"name": "clamp_open", "window": phase_plan.get("clamp_open")},
            {"name": "push", "window": phase_plan.get("push")},
            {"name": "retract", "window": phase_plan.get("retract")},
        ],
    }


# ---------------------------------------------------------------------------
# object synthesis
# ---------------------------------------------------------------------------
def _station_angle(layout: dict, station_index: int) -> float:
    """Station 0 sits at the top; each index moves one station clockwise."""
    return math.pi / 2.0 - station_index * (2.0 * math.pi / layout["table"]["stations"])


def _synthesise_objects(layout: dict, selections, timeline: dict, spec: dict) -> tuple:
    depths = layout["depths"]
    table = layout["table"]
    cx, cz = table["center"]
    objects: list = []
    statics: list = []

    def add(name, group, role, recipe, params, binding, motion_type, animated=True, parent=None):
        objects.append({
            "name": name, "group": group, "role": role,
            "mesh": {"recipe": recipe, "params": params},
            "binding": binding, "motion_type": motion_type,
            "animated": animated, "parent": parent,
        })

    # --- motor + gear pair ------------------------------------------------
    motor_x = layout["motor_x"]
    if any(s.builtin == "motor" for s in selections):
        add("motor_shaft", "motor", "input_shaft", "cylinder",
            {"radius": 0.009, "depth": 0.110, "axis": "Y"},
            {"type": "revolute", "axis": "Y", "center": [motor_x, depths["motor_shaft"], 0.0],
             "channel": "motor.shaft_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous")
    gear = next((s for s in selections if s.adapter == "gear_pair"), None)
    if gear:
        p = gear.params
        add("driver_gear", "gear_pair", "input_gear", "spur_gear",
            {"module_m": p["module_m"], "teeth": p["driver_teeth"], "thickness": p["thickness_m"],
             "pressure_angle_deg": p["pressure_angle_deg"]},
            {"type": "revolute", "axis": "Y", "center": [motor_x, depths["gear"], 0.0],
             "channel": "motor.shaft_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous")
        add("driven_gear", "gear_pair", "output_gear", "spur_gear",
            {"module_m": p["module_m"], "teeth": p["driven_teeth"], "thickness": p["thickness_m"],
             "pressure_angle_deg": p["pressure_angle_deg"]},
            {"type": "revolute", "axis": "Y", "center": [0.0, depths["gear"], 0.0],
             "channel": "gear_pair.driven_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous")
        add("reduced_shaft", "gear_pair", "output_shaft", "cylinder",
            {"radius": 0.012, "depth": 0.135, "axis": "Y"},
            {"type": "revolute", "axis": "Y", "center": [0.0, 0.0075, 0.0],
             "channel": "gear_pair.driven_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous")

    # --- geneva -----------------------------------------------------------
    geneva = next((s for s in selections if s.adapter == "geneva"), None)
    if geneva:
        p = geneva.params
        add("geneva_crank_arm", "geneva", "crank", "crank_arm",
            {"slots": p["slots"], "center_distance_m": p["center_distance_m"]},
            {"type": "revolute", "axis": "Y", "center": [0.0, depths["crank"], 0.0],
             "channel": "geneva.crank_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous")
        add("geneva_lock_cam", "geneva", "lock_cam", "lock_cam",
            {"slots": p["slots"], "center_distance_m": p["center_distance_m"]},
            {"type": "revolute", "axis": "Y", "center": [0.0, depths["lock_cam"], 0.0],
             "channel": "geneva.crank_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous")
        add("geneva_pin", "geneva", "crank_pin", "cylinder",
            {"radius": 0.0065, "depth": 0.060, "axis": "Y"},
            {"type": "orbit", "center": [0.0, depths["lock_cam"] - 0.002, 0.0],
             "radius": p["center_distance_m"] * math.sin(math.pi / p["slots"]),
             "channel": "geneva.crank_angle_rad"},
            "rotation_continuous")
        add("geneva_wheel", "geneva", "index_wheel", "geneva_wheel",
            {"slots": p["slots"], "center_distance_m": p["center_distance_m"], "thickness_m": p["thickness_m"]},
            {"type": "revolute", "axis": "Y", "center": [cx, depths["wheel"], cz],
             "channel": "geneva.table_angle_rad", "gain": 1.0, "offset": 0.0},
            "intermittent_rotation")
        add("index_table", "table", "work_table", "table",
            {"radius": table["radius"], "inner_radius": table.get("inner_radius", 0.0),
             "station_radius": table["station_radius"], "stations": table["stations"],
             "thickness": table["thickness"], "pad_size": table["pad_size"],
             "block_size": layout["block"]["size"], "hub_radius": 0.036},
            {"type": "revolute", "axis": "Y", "center": [cx, depths["table"], cz],
             "channel": "geneva.table_angle_rad", "gain": 1.0, "offset": 0.0},
            "intermittent_rotation")

    # --- push cam ---------------------------------------------------------
    push = next((s for s in selections if s.adapter == "cam_follower"
                 and s.params.get("role") == "push"), None)
    if push:
        p = push.params
        head_width = layout["pusher"]["head_width"]
        retract = layout["pusher"]["retract_x"]
        cam_base = float(layout["pusher"].get("cam_base_radius", 0.055))
        rod_left = cam_base
        rod_right = retract - head_width / 2.0
        add("push_cam", "push", "cam", "cam_disc",
            {"base_radius": cam_base, "lift": p["lift_m"], "depth": layout["pusher"].get("cam_depth", 0.016),
             "law": p["law"],
             "rise_start_deg": p["rise_start_deg"], "rise_end_deg": p["rise_end_deg"],
             "high_dwell_end_deg": p["high_dwell_end_deg"], "return_end_deg": p["return_end_deg"]},
            {"type": "revolute", "axis": "Y", "center": [0.0, depths["cam"], 0.0],
             "channel": "gear_pair.driven_angle_rad", "gain": 1.0, "offset": 0.0},
            "rotation_continuous")
        add("push_rod", "push", "rod", "bar",
            {"length": rod_right - rod_left, "section": [0.016, 0.016]},
            {"type": "prismatic", "base": [(rod_left + rod_right) / 2.0, depths["rod"], 0.009], "axis": "X",
             "channel": "push_cam.lift_m", "gain": 1.0, "offset": 0.0},
            "linear_translation")
        add("pusher_head", "push", "head", "box",
            {"size": [head_width, layout["pusher"].get("head_depth", 0.062), layout["pusher"].get("head_height", 0.018)]},
            {"type": "prismatic", "base": [retract, depths["rod"], layout["pusher"].get("head_height", 0.018) / 2.0],
             "axis": "X", "channel": "push_cam.lift_m", "gain": 1.0, "offset": 0.0},
            "linear_translation")

    # --- toggle clamp -----------------------------------------------------
    toggle = next((s for s in selections if s.adapter == "toggle"), None)
    if toggle:
        p = toggle.params
        station = layout["clamp"]["station_index"]
        angle = _station_angle(layout, station)
        sx = cx + table["station_radius"] * math.cos(angle)
        sz = cz + table["station_radius"] * math.sin(angle)
        block_size = layout["block"]["size"]
        z_offset = (sz + block_size) - 0.0029  # module workpiece_top_y_m -> world z (block sits on the table top)
        add("clamp_pad", "clamp", "presser_foot", "toggle_pad",
            {"width": 0.040, "height": 0.012, "depth": layout["clamp"].get("pad_depth", 0.051),
             "origin": "bottom_center"},
            {"type": "point2d", "channel": "toggle.pad", "y": depths["block"], "offset": [sx, z_offset]},
            "linear_translation")
        add("clamp_link_in", "clamp", "input_link", "link_unit",
            {"section": [0.011, 0.014]},
            {"type": "point_link", "from": "toggle.fixed_pivot", "to": "toggle.joint",
             "y": depths["clamp"], "offset": [sx, z_offset]},
            "linkage_swing")
        add("clamp_link_out", "clamp", "output_link", "link_unit",
            {"section": [0.011, 0.014]},
            {"type": "point_link", "from": "toggle.pin", "to": "toggle.joint",
             "y": depths["clamp"], "offset": [sx, z_offset]},
            "linkage_swing")
        add("clamp_pin", "clamp", "crank_pin", "cylinder",
            {"radius": 0.005, "depth": 0.022, "axis": "Y"},
            {"type": "point2d", "channel": "toggle.pin", "y": depths["clamp"], "offset": [sx, z_offset]},
            "linkage_swing")
        # yoke: a co-moving block that bridges the pad plane and the link plane, so
        # the presser foot does not look detached from the linkage in a 3/4 view
        add("clamp_yoke", "clamp", "yoke", "box",
            {"size": [0.034, abs(depths["clamp"] - depths["block"]) + 0.030, 0.030],
             "offset": [0.0, (depths["block"] - depths["clamp"]) / 2.0, 0.016]},
            {"type": "point2d", "channel": "toggle.pad", "y": depths["block"], "offset": [sx, z_offset]},
            "linear_translation")
        statics.append({
            "name": "clamp_bracket", "group": "clamp", "role": "bracket",
            "mesh": {"recipe": "box", "params": {"size": [0.050, 0.070, 0.036]}},
            "position": [sx, depths["bracket"], z_offset + 0.105 + 0.020],
            "rotation_euler_deg": [0.0, 0.0, 0.0],
        })

    # --- workpieces -------------------------------------------------------
    for i in range(4):
        objects.append({
            "name": f"workpiece_{i}", "group": "workpiece_flow", "role": "workpiece",
            "mesh": {"recipe": "box", "params": {"size": [layout["block"]["size"], layout["block"]["depth"],
                                                     layout["block"]["size"]]}},
            "binding": {"type": "workpiece", "index": i},
            "motion_type": "workpiece_transfer", "animated": True, "parent": None,
        })

    # --- static frame -----------------------------------------------------
    frame = layout["frame"]
    for name, key, role in (("base_plate", "base", "base"), ("column_left", "column_left", "frame"),
                            ("column_right", "column_right", "frame"), ("top_beam", "top_beam", "frame")):
        spec_item = frame[key]
        statics.append({
            "name": name, "group": "frame", "role": role,
            "mesh": {"recipe": "box", "params": {"size": spec_item["size"]}},
            "position": spec_item["center"], "rotation_euler_deg": [0.0, 0.0, 0.0],
        })

    motor = layout.get("motor", {})
    chute_center = layout.get("feed_chute", {}).get("center", 0.150)
    statics.extend([
        {"name": "motor_body", "group": "motor", "role": "housing",
         "mesh": {"recipe": "cylinder", "params": {"radius": 0.058, "depth": 0.150, "axis": "Y"}},
         "position": [motor_x, motor.get("body_y", 0.175), 0.0], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "motor_flange", "group": "motor", "role": "mount",
         "mesh": {"recipe": "cylinder", "params": {"radius": 0.068, "depth": 0.014, "axis": "Y"}},
         "position": [motor_x, motor.get("flange_y", 0.104), 0.0], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "bearing_reduced", "group": "frame", "role": "bearing",
         "mesh": {"recipe": "cylinder", "params": {"radius": 0.026, "depth": 0.030, "axis": "Y"}},
         "position": [0.0, -0.060, 0.0], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "bearing_table", "group": "frame", "role": "bearing",
         "mesh": {"recipe": "cylinder", "params": {"radius": 0.030, "depth": 0.036, "axis": "Y"}},
         "position": [cx, -0.060, cz], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "shaft_reduced", "group": "frame", "role": "shaft",
         "mesh": {"recipe": "cylinder", "params": {"radius": 0.010, "depth": 0.160, "axis": "Y"}},
         "position": [0.0, -0.020, 0.0], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "shaft_table", "group": "frame", "role": "shaft",
         "mesh": {"recipe": "cylinder", "params": {"radius": 0.014, "depth": 0.086, "axis": "Y"}},
         "position": [cx, -0.062, cz], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "feed_chute_left", "group": "feed", "role": "chute",
         "mesh": {"recipe": "box", "params": {"size": [0.008, 0.056, 0.150]}},
         "position": [cx - 0.026, depths["block"], chute_center], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "feed_chute_right", "group": "feed", "role": "chute",
         "mesh": {"recipe": "box", "params": {"size": [0.008, 0.056, 0.150]}},
         "position": [cx + 0.026, depths["block"], chute_center], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "feed_chute_back", "group": "feed", "role": "chute",
         "mesh": {"recipe": "box", "params": {"size": [0.060, 0.008, 0.150]}},
         "position": [cx, depths["block"] + 0.028, chute_center], "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "feed_magazine_block", "group": "feed", "role": "stock",
         "mesh": {"recipe": "box", "params": {"size": [layout["block"]["size"], layout["block"]["depth"], layout["block"]["size"]]}},
         "position": [cx, depths["block"], chute_center - 0.055],
         "rotation_euler_deg": [0.0, 0.0, 0.0]},
        {"name": "push_guide", "group": "push", "role": "guide",
         "mesh": {"recipe": "box", "params": {"size": [0.070, 0.050, 0.014]}},
         "position": [0.205, depths["rod"], -0.011], "rotation_euler_deg": [0.0, 0.0, 0.0]},
    ])

    # extra static parts declared by the layout (keeps the code free of one-off shapes)
    for item in layout.get("supports", []):
        statics.append({
            "name": item["name"], "group": item.get("group", "frame"), "role": item.get("role", "support"),
            "mesh": {"recipe": item.get("recipe", "box"), "params": item.get("params", {"size": item.get("size", [0.02, 0.02, 0.02])})},
            "position": item["position"],
            "rotation_euler_deg": item.get("rotation_euler_deg", [0.0, 0.0, 0.0]),
        })

    chute = layout["exit_chute"]
    statics.append({
        "name": "exit_chute_floor", "group": "exit", "role": "chute",
        "mesh": {"recipe": "box", "params": {"size": [chute["length"], 0.076, 0.008]}},
        "position": [chute["start_x"] + chute["length"] / 2.0 * math.cos(math.radians(chute["angle_deg"])),
                     depths["block"],
                     -0.014 + chute["length"] / 2.0 * math.sin(math.radians(chute["angle_deg"]))],
        "rotation_euler_deg": [0.0, -chute["angle_deg"], 0.0],
    })

    chute = layout["exit_chute"]
    statics.append({
        "name": "exit_chute_floor", "group": "exit", "role": "chute",
        "mesh": {"recipe": "box", "params": {"size": [chute["length"], 0.076, 0.008]}},
        "position": [chute["start_x"] + chute["length"] / 2.0 * math.cos(math.radians(chute["angle_deg"])),
                     depths["block"],
                     -0.014 + chute["length"] / 2.0 * math.sin(math.radians(chute["angle_deg"]))],
        "rotation_euler_deg": [0.0, -chute["angle_deg"], 0.0],
    })
    for side in (-1, 1):
        statics.append({
            "name": f"exit_chute_wall_{'a' if side < 0 else 'b'}", "group": "exit", "role": "chute",
            "mesh": {"recipe": "box", "params": {"size": [chute["length"], 0.006, 0.050]}},
            "position": [chute["start_x"] + chute["length"] / 2.0 * math.cos(math.radians(chute["angle_deg"])),
                         depths["block"] + side * 0.040,
                         -0.014 + chute["length"] / 2.0 * math.sin(math.radians(chute["angle_deg"])) + 0.024],
            "rotation_euler_deg": [0.0, -chute["angle_deg"], 0.0],
        })
    return objects, statics


# ---------------------------------------------------------------------------
# coverage / gaps / checks
# ---------------------------------------------------------------------------
def _coverage(functions, selections, unmapped) -> dict:
    covered = []
    for slot in functions:
        match = next((s for s in selections if s.function.function_id == slot.function_id), None)
        covered.append({
            "function_id": slot.function_id,
            "requirement": slot.requirement,
            "capability": slot.capability,
            "satisfied": match is not None,
            "by": match.asset_id if match and match.asset_id else (match.builtin if match else None),
        })
    return {
        "satisfied": sum(1 for c in covered if c["satisfied"]),
        "total": len(functions),
        "items": covered,
        "unmapped_requirements": unmapped,
    }


def _gaps(selections, coverage, registry, spec) -> list:
    gaps: list = []
    for item in coverage["unmapped_requirements"]:
        gaps.append({"kind": "UNMAPPED_REQUIREMENT", "detail": item["requirement"],
                     "reason": item["reason"], "severity": "P1"})
    for item in coverage["items"]:
        if not item["satisfied"]:
            gaps.append({"kind": "UNMET_REQUIREMENT", "detail": item["requirement"],
                         "reason": "no capable asset passed the filters", "severity": "P1"})
    for selection in selections:
        if not selection.asset_id:
            continue
        asset = get_asset(registry, selection.asset_id)
        for limitation in asset.limitations:
            gaps.append({
                "kind": "ASSET_LIMITATION",
                "detail": limitation,
                "asset_id": asset.asset_id,
                "severity": "P2",
            })
    # scene-level, always true for this stage
    gaps.append({"kind": "SCENE_LEVEL", "severity": "P2",
                 "detail": "组合场景没有做接触力/摩擦/结构强度求解：所有机构关系都是刚体运动学"})
    gaps.append({"kind": "SCENE_LEVEL", "severity": "P3",
                 "detail": "工件流转（落入、被推出、滑出斜槽）是运动学编排，不是动力学/碰撞求解"})
    return gaps


def _validation_items(selections, timeline, layout) -> list:
    items = [
        {"id": "V-ASSET", "check": "所有被选资产在注册表中存在、可导入、等级不低于 spec 要求",
         "level": "VERIFIED", "how": "asset_registry.validate_registry + import check"},
        {"id": "V-PORTS", "check": "每条连接的两端端口类型一致，图为 DAG", "level": "VERIFIED",
         "how": "assembly_graph.validate"},
        {"id": "V-UNITS", "check": "长度 m / 角度 rad / 时间 s 统一，坐标系 XZ + Y 轴回转",
         "level": "VERIFIED", "how": "coordinate_system tests"},
        {"id": "V-CYCLE", "check": f"时长 {timeline['duration_s']} s 至少覆盖 2 个 {timeline['cycle_seconds']} s 周期",
         "level": "VERIFIED", "how": "timeline.complete_cycles >= 2"},
        {"id": "V-INDEX", "check": "每周期的分度角等于 360/slots，且停歇期台面静止",
         "level": "VERIFIED", "how": "runtime 采样 + Blender 回读台面角"},
        {"id": "V-PUSH", "check": "推料头行程 = 凸轮升程，且在分度期间不前进",
         "level": "VERIFIED", "how": "runtime 采样 + 回读 pusher_head.x"},
        {"id": "V-CLAMP", "check": "夹紧在分度前闭合、分度后保持、推料前松开；间隙单调",
         "level": "DERIVED", "how": "runtime gap 曲线 + 回读 clamp_pad.z"},
        {"id": "V-CONTACT", "check": "夹紧期间压脚与工件顶面间隙不小于 0（不穿透）",
         "level": "DERIVED", "how": "gap_m >= 0 采样检查"},
        {"id": "V-STATIC", "check": "关键运动物体在整个样片中不静止（位移/转角方差 > 阈值）",
         "level": "VERIFIED", "how": "blender_readback 方差检查"},
        {"id": "V-DIRECTION", "check": "齿轮反向、分度方向、推料方向与规划一致",
         "level": "VERIFIED", "how": "回读角度符号与位移符号检查"},
        {"id": "V-READBACK", "check": "Blender 逐帧回读与 runtime 位姿一致（位置 < 1e-6 m，姿态 < 1e-4 rad）",
         "level": "VERIFIED", "how": "scripts/check_scene.py"},
        {"id": "V-NOINTERFERENCE", "check": "固定件与运动件无静态穿插（几何包围盒粗筛）",
         "level": "APPROXIMATION", "how": "builder 中的 AABB 粗筛（不是面级求交）"},
    ]
    return items


def _expected_motion(objects, selections, timeline) -> list:
    out = []
    for obj in objects:
        if not obj.get("animated"):
            continue
        binding = obj["binding"]
        out.append({
            "object": obj["name"],
            "motion_type": obj["motion_type"],
            "channel": binding.get("channel") or binding.get("from") or binding.get("type"),
            # a scene may declare the expectation itself; the stage-06 table below
            # is name-based and only knows the feeding machine
            "per_cycle": obj.get("per_cycle") or _motion_expectation(obj, selections, timeline),
        })
    return out


def _motion_expectation(obj, selections, timeline) -> str:
    name = obj["name"]
    if name in ("motor_shaft", "driver_gear", "driven_gear", "reduced_shaft", "geneva_crank_arm",
                "geneva_lock_cam", "geneva_pin", "push_cam"):
        return "连续旋转（每周期按传动比整周）"
    if name in ("geneva_wheel", "index_table"):
        return "每周期一次 90° 间歇转动 + 停歇"
    if name in ("push_rod", "pusher_head"):
        return "每周期一次直线往复（行程 0.11 m）"
    if name == "clamp_pad":
        return "每周期一次小行程下压/抬起（约 3.8 mm），分度期间保持"
    if name in ("clamp_link_in", "clamp_link_out", "clamp_pin"):
        return "随肘节摆动的连杆运动"
    if name.startswith("workpiece"):
        return "随台面分度转动，被推料头推出后沿斜槽滑出"
    return "未标注"


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------
def load_spec(path: str | Path) -> dict:
    return json.loads(Path(path).read_text(encoding="utf-8"))


def save_plan(plan: dict, path: str | Path) -> Path:
    target = Path(path)
    target.write_text(json.dumps(plan, indent=2, ensure_ascii=False), encoding="utf-8")
    return target


if __name__ == "__main__":  # pragma: no cover
    import sys

    spec_path = sys.argv[1] if len(sys.argv) > 1 else str(
        Path(__file__).resolve().parents[1] / "scenes" / "intermittent_feeding_machine.json")
    spec = load_spec(spec_path)
    try:
        plan = plan_scene(spec)
    except PlanningError as exc:
        print(json.dumps(exc.as_dict(), indent=2, ensure_ascii=False))
        raise SystemExit(2)
    print(json.dumps(plan["summary"], indent=2, ensure_ascii=False))