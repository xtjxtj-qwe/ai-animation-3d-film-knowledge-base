"""Planning conflict detection and resolution with honest status handling.

Rule: a conflict that cannot be mechanically resolved MUST stay unresolved.
INFEASIBLE is never rewritten to FEASIBLE to make a plan look complete.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

STATUS_VALUES = ("FEASIBLE", "FEASIBLE_WITH_WARNINGS", "NEEDS_INPUT", "INFEASIBLE", "UNVERIFIED")

CATEGORY_OF = {
    "FUNCTION_AXIS_CONTENTION": "functional",
    "PARAMETER_INCOMPATIBLE": "parameter",
    "SPATIAL_OVERLAP": "spatial",
    "AXIS_MISALIGNMENT": "spatial",
    "MOUNTING_FACE_MISMATCH": "spatial",
    "MOTION_ENVELOPE_CONFLICT": "motion",
    "WORKPIECE_PATH_BLOCKED": "motion",
    "ASSET_MISSING": "asset",
    "INSUFFICIENT_CONSTRAINTS": "constraint",
    "REQUIREMENT_CONFLICT": "constraint",
    "IO_KIND_MISMATCH": "functional",
}

AUTO_RESOLVABLE = {
    "FUNCTION_AXIS_CONTENTION": True,
    "PARAMETER_INCOMPATIBLE": True,
    "SPATIAL_OVERLAP": True,
    "AXIS_MISALIGNMENT": True,
    "MOUNTING_FACE_MISMATCH": True,
    "MOTION_ENVELOPE_CONFLICT": True,
    "WORKPIECE_PATH_BLOCKED": True,
    "ASSET_MISSING": False,
    "INSUFFICIENT_CONSTRAINTS": False,
    "REQUIREMENT_CONFLICT": False,
    "IO_KIND_MISMATCH": True,
}


@dataclass
class Conflict:
    code: str
    source: str
    detail: str
    severity: str = "blocking"
    category: str = ""
    subject: str = ""

    def __post_init__(self):
        if not self.category:
            self.category = CATEGORY_OF.get(self.code, "unknown")
        if self.code not in AUTO_RESOLVABLE:
            raise ValueError(f"unknown conflict code: {self.code}")

    def as_dict(self) -> dict:
        d = asdict(self)
        d["auto_resolvable"] = AUTO_RESOLVABLE[self.code]
        return d


def detect_conflicts(requirement: dict | None, plan: dict | None,
                     layout: dict | None, validation: dict | None) -> list[Conflict]:
    out: list[Conflict] = []

    if requirement:
        for item in requirement.get("classification", {}).get("CONFLICT", []):
            out.append(Conflict("REQUIREMENT_CONFLICT", "requirement", item, subject=item))
        missing = [n for n, v in requirement.get("parameters", {}).items()
                   if v is None and n in ("target_stroke_m", "space_limits_m", "cycle_time_s")]
        if missing:
            # Missing target stroke blocks a rotary-to-linear plan; missing envelope or
            # cycle time is a warning (layout can proceed unconstrained).
            blocking = "target_stroke_m" in missing
            out.append(Conflict("INSUFFICIENT_CONSTRAINTS", "requirement",
                                "missing: " + ", ".join(missing),
                                severity="blocking" if blocking else "warning",
                                subject=",".join(missing)))

    if plan:
        for unmet in plan.get("unmet_requirements", []):
            out.append(Conflict("ASSET_MISSING", "planner",
                                f"{unmet.get('capability')}: {unmet.get('reason')}",
                                subject=unmet.get("capability", "")))
        for rej in plan.get("rejected", []):
            if rej.get("reason_code") == "IO_KIND_MISMATCH":
                out.append(Conflict("IO_KIND_MISMATCH", "planner", rej.get("reason", ""),
                                    subject=rej.get("asset_id", "")))
        # Two mechanisms demanding the same rotational input with no coupling.
        chain = (plan.get("recommended") or {}).get("chain") or []
        rotational = [c for c in chain if c["asset_id"] in ("MECH-GNV-001", "MECH-GPR-001", "MECH-PLG-001")]
        if len(rotational) >= 2:
            out.append(Conflict("FUNCTION_AXIS_CONTENTION", "planner",
                                f"{len(rotational)} mechanisms require the same input shaft",
                                subject="input_shaft"))
        for cap, candidates in plan.get("candidates_by_capability", {}).items():
            incompatible = [c for c in candidates
                            if c.get("dimensions", {}).get("parameter_compat", {}).get("score", 1.0) < 0.3]
            if incompatible and cap == "rotation_to_translation":
                out.append(Conflict("PARAMETER_INCOMPATIBLE", "planner",
                                    f"{[c['asset_id'] for c in incompatible]} incompatible with target stroke",
                                    severity="warning", subject=cap))

    if layout:
        for c in layout.get("unresolved_conflicts", []):
            mapping = {
                "envelope_exceeds_space_limit": "SPATIAL_OVERLAP",
                "axis_not_coaxial": "AXIS_MISALIGNMENT",
                "mounting_face_mismatch": "MOUNTING_FACE_MISMATCH",
                "maintenance_space_insufficient": "SPATIAL_OVERLAP",
                "workpiece_path_blocked": "WORKPIECE_PATH_BLOCKED",
            }
            code = mapping.get(c.get("type"), "SPATIAL_OVERLAP")
            out.append(Conflict(code, "layout", str(c),
                                severity=c.get("severity", "blocking"), subject=c.get("component", "")))

    if validation:
        for c in validation.get("conflicts", []):
            out.append(Conflict("SPATIAL_OVERLAP", "validation", str(c.get("pair", c))))
        for c in validation.get("workspace_overlaps", []):
            out.append(Conflict("MOTION_ENVELOPE_CONFLICT", "validation",
                                str(c.get("pair", c)), severity="warning"))
    return out


def resolve_conflict(conflict: Conflict, context: dict | None = None) -> dict:
    """Return a resolution record. Never claims an unresolvable conflict was solved."""
    context = context or {}
    code = conflict.code
    if not AUTO_RESOLVABLE[code]:
        status = "NEEDS_INPUT" if code in ("INSUFFICIENT_CONSTRAINTS", "REQUIREMENT_CONFLICT") else "INFEASIBLE"
        return {
            "conflict": conflict.as_dict(),
            "strategy": "ESCALATE_TO_USER" if status == "NEEDS_INPUT" else "KEEP_UNMET_REQUIREMENT",
            "auto_resolved": False,
            "action": "no safe automatic change; requirement or asset must be supplied by user",
            "remaining": True,
            "resulting_status": status,
            "reason": conflict.detail,
        }

    strategies = {
        "FUNCTION_AXIS_CONTENTION": (
            "INSERT_COUPLING_OR_RESCHEDULE",
            "candidate: reuse MECH-OLH-001 parallel-offset coupling or phase-schedule by MECH-IDX-001; "
            "must be re-planned and re-validated",
        ),
        "PARAMETER_INCOMPATIBLE": (
            "SWITCH_CANDIDATE",
            "re-run planning with a candidate whose registered stroke model matches the target",
        ),
        "SPATIAL_OVERLAP": (
            "RECOMPUTE_LAYOUT_WITH_COMPACT_GAP",
            "layout_solver already retries with compact_gap_m; keep conflict if still overflowing",
        ),
        "AXIS_MISALIGNMENT": (
            "ALIGN_COMMON_SHAFT_HEIGHT",
            "set all coaxial mechanisms to axis_height = frame_thickness + max(half_z)",
        ),
        "MOUNTING_FACE_MISMATCH": (
            "ASSIGN_FRAME_TOP_DATUM",
            "map placement to FRAME_TOP; reject if mechanism requires a different face",
        ),
        "MOTION_ENVELOPE_CONFLICT": (
            "INCREASE_LAYER_DEPTH",
            "increase Y layer depth and re-run frame-sampled validation; static overlap alone is not proof",
        ),
        "WORKPIECE_PATH_BLOCKED": (
            "RAISE_MOUNT_HEIGHT",
            "raise mechanism Z above worktable corridor; requires re-check of axis alignment",
        ),
        "IO_KIND_MISMATCH": (
            "SELECT_ALTERNATE_CANDIDATE",
            "choose another candidate with compatible axis family; otherwise keep rejected",
        ),
    }
    strategy, action = strategies[code]
    changed = {}
    if code == "SPATIAL_OVERLAP" and context.get("layout"):
        changed = {"retry_used": bool(context["layout"].get("retry")),
                   "still_overflow": bool(context["layout"]["retry"].get("still_overflow"))
                   if context["layout"].get("retry") else None}
    auto = not changed.get("still_overflow", False)
    return {
        "conflict": conflict.as_dict(),
        "strategy": strategy,
        "auto_resolved": auto,
        "action": action,
        "changed": changed,
        "remaining": not auto,
        "resulting_status": "FEASIBLE_WITH_WARNINGS" if auto and conflict.severity == "warning" else
                            ("INFEASIBLE" if not auto else "FEASIBLE"),
        "reason": "heuristic resolution; must be re-validated downstream",
    }


def classify_status(conflicts: list[Conflict], resolutions: list[dict],
                    plan_status: str = "FEASIBLE", validation_verdict: str = "PASS_COARSE") -> str:
    blocking_codes = {c.code for c in conflicts if c.severity == "blocking"}
    # Warning-level unresolved items (e.g. missing optional envelope) do not
    # downgrade an otherwise feasible plan; they remain visible in the report.
    unresolved = [r for r in resolutions if r.get("remaining")
                  and r.get("conflict", {}).get("code") in blocking_codes]
    codes = {c.code for c in conflicts}
    if "ASSET_MISSING" in codes or any(r["resulting_status"] == "INFEASIBLE" for r in unresolved):
        return "INFEASIBLE"           # never upgraded to FEASIBLE
    if validation_verdict == "FAIL" and any(c.severity == "blocking" for c in conflicts):
        return "INFEASIBLE"
    insufficient_blocking = any(c.code == "INSUFFICIENT_CONSTRAINTS" and c.severity == "blocking"
                                for c in conflicts)
    if "REQUIREMENT_CONFLICT" in codes or insufficient_blocking or unresolved:
        return "NEEDS_INPUT"
    if any(c.severity == "warning" for c in conflicts) or validation_verdict == "PASS_COARSE":
        return "FEASIBLE_WITH_WARNINGS"
    return "FEASIBLE" if plan_status in ("FEASIBLE", "FEASIBLE_WITH_WARNINGS") else "UNVERIFIED"
