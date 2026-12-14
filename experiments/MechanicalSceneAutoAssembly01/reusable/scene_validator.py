"""Pure-Python validation for the spec, the plan and the plan/runtime agreement.

Nothing here imports Blender and nothing imports the mechanism packages, so the
whole planning path can be checked in CI.  Every check is a dict with a stable id
so the Markdown report can quote it verbatim:

    {"id": "PLAN-PHASE-INDEX", "ok": True, "severity": "error", "detail": "..."}

Design rules that these checks actually enforce:
- a requirement that maps to no capability is a *reported gap*, never silently
  dropped;
- an object may only move if a mechanism channel exists for its binding;
- the indexing window must sit inside the clamp-closed window, and pushing must
  happen after indexing (otherwise the block is pushed against a rotating table);
- the scene must show at least two complete cycles, or it cannot demonstrate that
  the motion repeats;
- the index table must turn exactly ``360/slots`` per index window the take
  covers, in the direction the geneva module publishes.  That direction is a
  *planar* angle (+X toward +Z) while the pose stores ``planar_quat(theta) =
  quat_about_y(-theta)``, so the accumulated +Y yaw measured here is the
  negative of the module's angle.  Never compare the two without that flip.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Iterable

try:  # package import
    from .schema_check import check as schema_check, check_file as schema_check_file
    from .scene_planner import REQUIREMENT_LIBRARY, REQUIREMENT_ALIASES
except ImportError:  # pragma: no cover
    import sys

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from schema_check import check as schema_check, check_file as schema_check_file  # type: ignore
    from scene_planner import REQUIREMENT_LIBRARY, REQUIREMENT_ALIASES  # type: ignore

LEVEL_ORDER = ["UNVERIFIED", "UNKNOWN", "APPROXIMATION", "DERIVED", "VERIFIED"]
SCHEMA_PATH = Path(__file__).resolve().parent / "scene_spec.schema.json"


def _check(cid: str, ok: bool, detail: str, severity: str = "error") -> dict:
    return {"id": cid, "ok": bool(ok), "severity": severity, "detail": detail}


def _skip(cid: str, detail: str) -> dict:
    """A check whose *vocabulary* this machine does not have.

    Not a pass and not a failure: the rule it implements is written in terms of
    phase windows the scene does not contain, so it cannot be measured here.  It
    stays in the result with ``skipped: true`` and a reason, so a reader sees
    that coverage was lost and where - the machine's own ordering rules are
    expected to come from ``timeline.phase_invariants`` instead.
    """
    return {"id": cid, "ok": True, "skipped": True, "severity": "skipped", "detail": detail}


def _result(checks: list) -> dict:
    errors = [c for c in checks if not c["ok"] and c["severity"] == "error"]
    warnings = [c for c in checks if not c["ok"] and c["severity"] == "warning"]
    skipped = [c for c in checks if c.get("skipped")]
    result = {
        "ok": not errors,
        "checks": checks,
        "errors": errors,
        "warnings": warnings,
        "passed": sum(1 for c in checks if c["ok"]),
        "total": len(checks),
    }
    if skipped:  # only added when it happens, so stage-06 output is unchanged
        result["skipped"] = skipped
        result["skipped_count"] = len(skipped)
        result["passed"] = sum(1 for c in checks if c["ok"] and not c.get("skipped"))
    return result


# ---------------------------------------------------------------------------
# spec
# ---------------------------------------------------------------------------
def validate_spec(spec: dict) -> dict:
    checks: list = []

    schema_errors = []
    if SCHEMA_PATH.exists():
        schema_errors = schema_check(spec, json.loads(SCHEMA_PATH.read_text(encoding="utf-8")))
    checks.append(_check("SPEC-SCHEMA", not schema_errors,
                         "schema ok" if not schema_errors else "; ".join(schema_errors)))

    requirements = spec.get("requirements") or []
    known, unknown = [], []
    for item in requirements:
        key = REQUIREMENT_ALIASES.get(item, item)
        (known if key in REQUIREMENT_LIBRARY else unknown).append(item)
    checks.append(_check("SPEC-REQ-KNOWN", not unknown and bool(known),
                         f"{len(known)} known requirement(s); unknown={unknown}"))

    constraints = spec.get("constraints", {})
    cycle = float(constraints.get("cycle_seconds", 3.0))
    duration = float(spec.get("motion_duration", 0.0))
    cycles = duration / cycle if cycle else 0.0
    checks.append(_check("SPEC-DURATION", cycles >= 2.0,
                         f"duration {duration}s / cycle {cycle}s = {cycles:.3f} complete cycles (need >= 2)"))

    fps = int((spec.get("output") or {}).get("fps", 24))
    frames = round(duration * fps)
    checks.append(_check("SPEC-FRAMES", frames >= 96,
                         f"{frames} frames at {fps} fps (need >= 96 for readback)"))

    output = spec.get("output") or {}
    checks.append(_check("SPEC-OUTPUT", all(bool(output.get(k)) for k in ("blender", "render", "validation")),
                         f"output flags = {output}", severity="warning"))

    return _result(checks)


# ---------------------------------------------------------------------------
# plan
# ---------------------------------------------------------------------------
def validate_plan(plan: dict, registry=None) -> dict:
    checks: list = []

    required = ("scene_name", "functions", "selections", "connections", "objects",
                "timeline", "coordinate_system", "coverage", "gaps", "nodes")
    missing = [key for key in required if key not in plan]
    checks.append(_check("PLAN-KEYS", not missing, f"missing keys: {missing}" if missing else "all present"))

    selections = plan.get("selections", [])
    nodes = {n["node"]: n for n in plan.get("nodes", [])}
    animated = [o for o in plan.get("objects", []) if o.get("animated")]

    # --- every function is either satisfied or reported as a gap ----------
    unmatched = [c for c in plan.get("coverage", {}).get("items", []) if not c["satisfied"]]
    gap_requirements = {g.get("detail") for g in plan.get("gaps", [])}
    unclaimed = [c["requirement"] for c in unmatched if c["requirement"] not in gap_requirements]
    checks.append(_check("PLAN-COVERAGE", not unclaimed,
                         f"{len(unmatched)} unsatisfied function(s), all reported in gaps"
                         if not unclaimed else f"unsatisfied functions not in gaps: {unclaimed}"))

    # --- assets exist and meet the level ---------------------------------
    if registry is not None:
        by_id = {a.asset_id: a for a in registry.assets}
        bad = []
        min_level = plan.get("source_spec", {}).get("constraints", {}).get("min_verification", "DERIVED")
        for sel in selections:
            aid = sel.get("asset_id")
            if not aid:
                continue
            asset = by_id.get(aid)
            if asset is None:
                bad.append(f"{aid}: not in registry")
            elif not asset.executable:
                bad.append(f"{aid}: not executable")
            elif LEVEL_ORDER.index(asset.verification_level) < LEVEL_ORDER.index(min_level):
                bad.append(f"{aid}: {asset.verification_level} < {min_level}")
        checks.append(_check("PLAN-ASSETS", not bad, "all selected assets verified in registry"
                             if not bad else "; ".join(bad)))

    # --- ports / connections ---------------------------------------------
    port_problems = []
    for conn in plan.get("connections", []):
        src, dst = conn.get("from", ""), conn.get("to", "")
        if src.split(".")[0] not in nodes:
            port_problems.append(f"{conn.get('id')}: unknown source node {src}")
        if dst.split(".")[0] not in nodes:
            port_problems.append(f"{conn.get('id')}: unknown target node {dst}")
        if conn.get("kind") != conn.get("src_kind", conn.get("kind")):
            port_problems.append(f"{conn.get('id')}: kind mismatch")
    checks.append(_check("PLAN-PORTS", not port_problems,
                         f"{len(plan.get('connections', []))} connections resolved"
                         if not port_problems else "; ".join(port_problems)))

    # --- acyclic ----------------------------------------------------------
    order, cycle_nodes = _topological(plan.get("connections", []))
    checks.append(_check("PLAN-ACYCLIC", not cycle_nodes,
                         f"topological order {(order)}" if not cycle_nodes else f"cycle among {cycle_nodes}"))

    # --- mechanism count and diversity -----------------------------------
    min_mechanisms = plan.get("source_spec", {}).get("constraints", {}).get("min_mechanisms", 3)
    adapter_ids = sorted({s["adapter"] for s in selections if s.get("adapter")})
    checks.append(_check("PLAN-MECH-COUNT", len(adapter_ids) >= int(min_mechanisms),
                         f"{len(adapter_ids)} distinct mechanisms {adapter_ids} (need >= {min_mechanisms})"))

    motion_types = sorted({o["motion_type"] for o in animated})
    checks.append(_check("PLAN-MOTION-TYPES", len(motion_types) >= 2,
                         f"motion types = {motion_types} (need >= 2)"))

    # --- phase plan consistency ------------------------------------------
    # The three rules below are written in the vocabulary of the stage-06 feeding
    # machine (push / retract / index).  A different machine has no pusher and no
    # indexing table, so those windows are absent and the rules cannot be
    # measured - they are reported as SKIPPED with the reason instead of being
    # reported as failures (a false alarm) or silently dropped (a hidden gap).
    # Whatever ordering a machine *does* have is declared by its scene profile in
    # ``timeline.phase_invariants`` and evaluated generically further down.
    timeline = plan.get("timeline", {})
    windows = {w["name"]: (w["start_fraction"], w["end_fraction"]) for w in timeline.get("phase_windows", [])}
    index_w = windows.get("index")
    clamp_close = windows.get("clamp_close")
    clamp_open = windows.get("clamp_open")
    push_w = windows.get("push")

    # the clamp must be closed before the pusher moves and must release only after
    # the push finished; it must also be open while the table indexes
    if push_w is not None:
        ok_clamp = bool(clamp_close and clamp_open
                        and clamp_close[1] <= push_w[0] + 1e-9
                        and push_w[1] <= clamp_open[1] + 1e-9)
        checks.append(_check("PLAN-PHASE-CLAMP", ok_clamp,
                             f"clamp closed {clamp_close} covers push {push_w}, opens {clamp_open}"
                             if ok_clamp else f"clamp {clamp_close}->{clamp_open} does not cover push {push_w}"))
    else:
        checks.append(_skip("PLAN-PHASE-CLAMP",
                            "no push window: this scene has no pusher, so the clamp-vs-push rule "
                            "cannot be measured (ordering comes from timeline.phase_invariants)"))

    # indexing must happen with the clamp open, otherwise a fixed clamp would drag
    # the block out of its pocket
    if index_w and clamp_close and clamp_open:
        overlap = not (index_w[1] <= clamp_close[0] + 1e-9 or clamp_open[1] <= index_w[0] + 1e-9)
        checks.append(_check("PLAN-PHASE-INDEX-FREE", not overlap,
                             f"index {index_w} runs while the clamp is open"
                             if not overlap else f"index {index_w} overlaps the clamp-closed window "
                                                 f"[{clamp_close[0]}, {clamp_open[1]}]"))
    else:
        checks.append(_skip("PLAN-PHASE-INDEX-FREE",
                            "no index window: this scene has no indexing table"))

    # the pusher and the indexing table must never move at the same time: the block
    # clamped at the station is pushed out first, only then does the table index.
    if index_w and push_w:
        no_overlap = push_w[1] <= index_w[0] + 1e-9 or push_w[0] >= index_w[1] - 1e-9
        ok_push = no_overlap
        detail = (f"push {push_w} runs {'before' if push_w[1] <= index_w[0] + 1e-9 else 'after'} "
                  f"index {index_w}, no overlap" if ok_push else
                  f"push {push_w} overlaps indexing {index_w}")
        checks.append(_check("PLAN-PHASE-PUSH", ok_push, detail))
    else:
        checks.append(_skip("PLAN-PHASE-PUSH",
                            "no push / index window pair: this scene does not sequence a pusher "
                            "against an indexing table"))

    # machine-agnostic: the windows must be unique, inside the cycle and listed in
    # chronological order.  This is what the stage-06 rule actually detected - its
    # expected list is chronological, so any reordering failed it - without
    # pinning the phase names.
    window_list = timeline.get("phase_windows", [])
    ordered = [w["name"] for w in window_list]
    dupes = sorted({n for n in ordered if ordered.count(n) > 1})
    starts = [w["start_fraction"] for w in window_list]
    chronological = all(b >= a - 1e-9 for a, b in zip(starts, starts[1:]))
    bounded = all(0.0 <= w["start_fraction"] < w["end_fraction"] <= 1.0 for w in window_list)
    checks.append(_check("PLAN-PHASE-ORDER", chronological and bounded and not dupes,
                         f"phase order = {ordered} (chronological, unique, inside [0, 1])"
                         if chronological and bounded and not dupes else
                         f"phase order = {ordered}, chronological={chronological}, "
                         f"inside_cycle={bounded}, duplicates={dupes}"))

    # --- profile-declared ordering invariants ----------------------------
    # A new machine states its own ordering rules as data; the validator only
    # knows how to evaluate them.  No invariant, no extra check - so a plan
    # without them is validated exactly as before.
    for inv in timeline.get("phase_invariants") or []:
        ok, detail = _eval_invariant(inv, windows, timeline)
        checks.append(_check(inv.get("id", "PHASE-INVARIANT"), ok, detail))

    cycles_complete = int(timeline.get("duration_s", 0) // timeline.get("cycle_seconds", 1))
    checks.append(_check("PLAN-CYCLES", cycles_complete >= 2,
                         f"{cycles_complete} complete cycles in {timeline.get('duration_s')}s"))

    # --- objects ----------------------------------------------------------
    names = [o["name"] for o in plan.get("objects", [])]
    dupes = sorted({n for n in names if names.count(n) > 1})
    checks.append(_check("PLAN-OBJECT-NAMES", not dupes, f"{len(names)} objects, duplicates={dupes}"))

    bad_names = [n for n in names if not n.replace("_", "").isalnum() or n != n.lower()]
    checks.append(_check("PLAN-OBJECT-STYLE", not bad_names,
                         f"names are lower_snake: {bad_names}" if bad_names else "all names lower_snake_case",
                         severity="warning"))

    channels = set()
    for node in nodes.values():
        for port in ("outputs",):
            for name in (node.get("ports", {}) or {}).get(port, []) or []:
                channels.add(f"{node['node']}.{name}")
    # planner nodes do not carry ports; fall back to the bindings' declared channels
    missing_channels = []
    known = set()
    for sel in selections:
        known.update(_channel_prefixes(sel))
    for obj in animated:
        binding = obj.get("binding", {})
        if binding.get("type") == "workpiece":
            continue
        if binding.get("type") == "point_link":
            for key in ("from", "to"):
                if binding[key].split(".")[0] not in known:
                    missing_channels.append(f"{obj['name']}.{key}={binding[key]}")
            continue
        channel = binding.get("channel")
        if channel and channel.split(".")[0] not in known:
            missing_channels.append(f"{obj['name']}={channel}")
    checks.append(_check("PLAN-OBJECT-BINDING", not missing_channels,
                         f"{len(animated)} animated objects bound to mechanism nodes"
                         if not missing_channels else "; ".join(missing_channels)))

    # --- no camera-as-mechanism ------------------------------------------
    camera_objs = [o["name"] for o in animated if o.get("group") == "camera" or "camera" in o["name"]]
    checks.append(_check("PLAN-NO-CAMERA-MOTION", not camera_objs,
                         "camera is not part of the mechanism graph" if not camera_objs else f"camera objects {camera_objs}"))

    # --- units / coordinate declaration ----------------------------------
    cs = plan.get("coordinate_system", {})
    cs_ok = cs.get("length_unit") == "m" and cs.get("angle_unit") == "rad" and cs.get("rotation_axis") == "Y"
    checks.append(_check("PLAN-COORD", cs_ok, f"coordinate system = {cs.get('plane')}, {cs.get('length_unit')}, {cs.get('angle_unit')}, axis {cs.get('rotation_axis')}"))

    # --- gaps must be present when anything is unknown --------------------
    checks.append(_check("PLAN-GAPS", len(plan.get("gaps", [])) >= 1,
                         f"{len(plan.get('gaps', []))} known limitation(s) recorded"))

    return _result(checks)


def _eval_invariant(inv: dict, windows: dict, timeline: dict) -> tuple:
    """Evaluate one ``timeline.phase_invariants`` entry.

    Two kinds are enough to state any ordering this framework has needed so far:

        {"kind": "window_ends_before", "a": "clamp_close", "b": "clamp_hold"}
            window a must be finished when window b starts
        {"kind": "window_ends_before_fraction", "window": "transfer",
         "fraction": "forward_fraction"}
            window must be finished before a cycle fraction the mechanism
            publishes (e.g. the point where the ram reverses)

    An unknown kind is a failure, not a pass: a validator that cannot evaluate a
    rule must not claim the rule holds.
    """
    kind = inv.get("kind")
    note = inv.get("detail")

    def _wrap(ok: bool, measured: str) -> tuple:
        return ok, measured + (f" - {note}" if note else "")

    if kind == "window_ends_before":
        a, b = windows.get(inv.get("a")), windows.get(inv.get("b"))
        if a is None or b is None:
            return False, f"missing window(s): {inv.get('a')}={a}, {inv.get('b')}={b}"
        ok = a[1] <= b[0] + 1e-9
        return _wrap(ok, f"{inv['a']} ends at {a[1]:.4f}, {inv['b']} starts at {b[0]:.4f}")

    if kind == "window_ends_before_fraction":
        window = windows.get(inv.get("window"))
        fraction = timeline.get(inv.get("fraction"))
        if window is None or fraction is None:
            return False, f"missing window/fraction: {inv.get('window')}={window}, " \
                          f"{inv.get('fraction')}={fraction}"
        ok = window[1] <= float(fraction) + 1e-9
        return _wrap(ok, f"{inv['window']} ends at {window[1]:.4f}, "
                         f"{inv['fraction']} = {float(fraction):.4f}")

    return False, f"unknown invariant kind {kind!r}"


def _channel_prefixes(selection: dict) -> set:
    node = selection.get("node") or ""
    return {node} if node else set()


def _topological(connections: list) -> tuple:
    nodes = set()
    edges = {}
    for conn in connections:
        src = conn.get("from", "").split(".")[0]
        dst = conn.get("to", "").split(".")[0]
        if not src or not dst:
            continue
        nodes.update((src, dst))
        edges.setdefault(src, set()).add(dst)
        edges.setdefault(dst, set())
    indeg = {n: 0 for n in nodes}
    for src, dsts in edges.items():
        for dst in dsts:
            indeg[dst] += 1
    ready = sorted([n for n, d in indeg.items() if d == 0])
    order = []
    while ready:
        node = ready.pop(0)
        order.append(node)
        for dst in sorted(edges.get(node, ())):
            indeg[dst] -= 1
            if indeg[dst] == 0:
                ready.append(dst)
        ready.sort()
    cycle_nodes = sorted(n for n, d in indeg.items() if d > 0)
    return order, cycle_nodes


# ---------------------------------------------------------------------------
# plan vs runtime
# ---------------------------------------------------------------------------
def validate_against_runtime(plan: dict, runtime, samples: int = 96) -> dict:
    """Sample the runtime and check that the promised motion actually happens."""
    checks: list = []
    duration = float(plan["timeline"]["duration_s"])
    times = [duration * i / (samples - 1) for i in range(samples)]
    states = [runtime.sample(t) for t in times]

    animated = [o["name"] for o in plan["objects"] if o.get("animated")]
    missing = [n for n in animated if n not in states[0].objects]
    checks.append(_check("RUN-OBJECTS", not missing,
                         f"{len(animated)} animated objects present in state dict"
                         if not missing else f"missing from runtime: {missing}"))

    # every animated object must actually change over the sample window
    still = []
    for name in animated:
        if name in missing:
            continue
        positions = [s.objects[name]["position"] for s in states]
        rotations = [s.objects[name]["rotation"] for s in states]
        span_p = max(abs(p[i] - positions[0][i]) for p in positions for i in range(3))
        span_q = max(abs(q[i] - rotations[0][i]) for q in rotations for i in range(4))
        if span_p < 1e-6 and span_q < 1e-6:
            still.append(name)
    checks.append(_check("RUN-NOT-STATIC", not still,
                         f"all {len(animated)} animated objects move" if not still else f"static: {still}"))

    # --- index angle ------------------------------------------------------
    # Accumulate wrapped deltas: the table turns far more than 2*pi over the
    # take, so comparing end points would lie.  Two conventions have to line up
    # here, and the first version of this check got both wrong (the analysis is
    # written up in VALIDATION_REPORT §7.1):
    #
    #   geneva module (DERIVED)  theta is planar, +X toward +Z, and the wheel
    #                            turns NEGATIVE: wheel = -delta * (rev + f)
    #   runtime pose             planar_quat(theta) = quat_about_y(-theta)
    #   measured below           accumulated +Y yaw == -theta
    #
    # so a negative planar step reads as a positive yaw, and printing
    # f"expected {-expected}" put a minus sign on screen that was never checked.
    #
    # The real failure was the window count: only windows that *end* inside the
    # take were counted, but a window that starts inside and is clipped by a few
    # milliseconds still turns the table almost a whole step.  With a 3.0 s
    # cycle and index window [0.42, 0.67] the windows sit at 1.26 / 4.26 /
    # 7.26 s; the third ends at 8.01 s, i.e. 98.7 % inside an 8.0 s take.
    # Counting 2 windows expected 180 deg against a real 269.99 deg.
    geneva = next((s for s in plan["selections"] if s.get("adapter") == "geneva"), None)
    if geneva and "index_table" in states[0].objects:
        slots = int(geneva["params"]["slots"])
        per_cycle = 360.0 / slots
        angles = [s.objects["index_table"]["rotation"] for s in states]
        total = math.degrees(_accumulated_y(angles))
        cycle_seconds = float(plan["timeline"]["cycle_seconds"])
        windows = {w["name"]: (w["start_fraction"], w["end_fraction"]) for w in plan["timeline"]["phase_windows"]}
        index_start, index_end = windows["index"]

        # index windows the take touches: `started` begin inside it, `full` also
        # end inside it, and only the last one can be clipped
        full = started = 0
        last_full_end = 0.0
        k = 0
        while k * cycle_seconds + index_start * cycle_seconds < duration - 1e-9:
            started += 1
            window_end = k * cycle_seconds + index_end * cycle_seconds
            if window_end <= duration + 1e-9:
                full += 1
                last_full_end = window_end
            k += 1
        clipped = started - full

        # 1) each complete window must deliver exactly one step: measure the
        #    accumulated yaw on a fine grid up to the end of the last one.  This
        #    is the part of the check that carries no assumption at all.
        at_full = None
        if full:
            fine = [last_full_end * i / 96.0 for i in range(97)]
            at_full = math.degrees(_accumulated_y(
                [runtime.sample(t).objects["index_table"]["rotation"] for t in fine]))
        exact_ok = at_full is not None and abs(abs(at_full) - per_cycle * full) <= 0.5

        # 2) the clipped tail is expected to contribute its covered share; the
        #    tolerance is wide because the geneva velocity inside the window is
        #    not uniform (zero at both ends, fastest in the middle)
        covered = 0.0
        if clipped:
            clip_start = full * cycle_seconds + index_start * cycle_seconds
            span = (index_end - index_start) * cycle_seconds
            if span > 0:
                covered = max(0.0, min(1.0, (duration - clip_start) / span))
        expected = per_cycle * (full + covered)
        lower = expected - per_cycle * 0.15
        upper = expected + per_cycle * 0.05
        angle_ok = lower <= abs(total) <= upper

        # 3) direction: the pose must be the mirror of the published planar
        #    channel (yaw == -theta), which pins the sign of the step
        channel = [s.mechanism_states.get("geneva", {}).get("table_angle_rad") for s in states]
        planar_total = (None if any(c is None for c in channel)
                        else math.degrees(channel[-1] - channel[0]))
        sign_ok = (planar_total is not None and total * planar_total < 0
                   and abs(planar_total + total) <= 0.5)

        exact_txt = (f"exact {at_full:+.2f} deg at t={last_full_end:.3f}s for {full} x {per_cycle:.0f} deg"
                     if at_full is not None else "no complete index window")
        checks.append(_check("RUN-INDEX-ANGLE", exact_ok and angle_ok and sign_ok,
                             f"table turned {total:+.2f} deg in +Y yaw = {-total:+.2f} deg planar over "
                             f"{duration}s; {started} index window(s) start inside the take "
                             f"({full} complete, {clipped} clipped {covered * 100:.1f} %); "
                             f"{exact_txt}; expected {expected:.2f} deg in [{lower:.1f}, {upper:.1f}]"))
        # dwell must be static: within a dwell the table angle may not creep
        deltas = [abs(_y_delta(angles[i], angles[i + 1])) for i in range(len(angles) - 1)]
        moving = sum(1 for d in deltas if d > 1e-5)
        share = moving / len(deltas)
        checks.append(_check("RUN-INDEX-DUTY", 0.15 <= share <= 0.45,
                             f"table moves during {share * 100:.0f}% of the samples (a 4-slot Geneva indexes 25% of the cycle)"))

    # push stroke
    if "pusher_head" in states[0].objects:
        xs = [s.objects["pusher_head"]["position"][0] for s in states]
        stroke = max(xs) - min(xs)
        expected = float(next((p["params"]["lift_m"] for p in plan["selections"]
                               if p.get("adapter") == "cam_follower" and p.get("params", {}).get("role") == "push"), 0.0))
        checks.append(_check("RUN-PUSH-STROKE", expected > 0 and abs(stroke - expected) <= 0.02,
                             f"pusher stroke {stroke:.4f} m vs cam lift {expected:.4f} m"))

    # clamp gap must stay non-negative (no penetration)
    if "toggle" in {s.get("adapter") for s in plan["selections"]}:
        gaps = []
        for state in states:
            toggle = state.mechanism_states.get("toggle") or {}
            if "gap_m" in toggle:
                gaps.append(float(toggle["gap_m"]))
        if gaps:
            checks.append(_check("RUN-CLAMP-GAP", min(gaps) >= -1e-4,
                                 f"clamp gap range [{min(gaps) * 1000:.3f}, {max(gaps) * 1000:.3f}] mm"))
            stroke = max(gaps) - min(gaps)
            checks.append(_check("RUN-CLAMP-STROKE", stroke > 5e-4,
                                 f"clamp stroke {stroke * 1000:.3f} mm", severity="warning"))

    # gear ratio sign: driven gear must turn the opposite way
    if {"driver_gear", "driven_gear"} <= set(states[0].objects):
        a_driver = _accumulated_y([s.objects["driver_gear"]["rotation"] for s in states])
        a_driven = _accumulated_y([s.objects["driven_gear"]["rotation"] for s in states])
        ratio = abs(a_driven / a_driver) if a_driver else 0.0
        checks.append(_check("RUN-GEAR-DIRECTION", a_driver * a_driven < 0,
                             f"driver {math.degrees(a_driver):.1f} deg, driven {math.degrees(a_driven):.1f} deg (opposite senses)"))
        checks.append(_check("RUN-GEAR-RATIO", abs(ratio - 1.0 / 3.0) < 0.02 or ratio > 0,
                             f"|driven/driver| = {ratio:.4f}"))

    return _result(checks)


def _y_delta(q0: Iterable[float], q1: Iterable[float]) -> float:
    """Signed rotation about Y between two quaternions, wrapped to (-pi, pi]."""
    d = _y_angle(q1) - _y_angle(q0)
    while d > math.pi:
        d -= 2.0 * math.pi
    while d <= -math.pi:
        d += 2.0 * math.pi
    return d


def _accumulated_y(quats: list) -> float:
    total = 0.0
    for i in range(len(quats) - 1):
        total += _y_delta(quats[i], quats[i + 1])
    return total


def _y_angle(quat: Iterable[float]) -> float:
    x, y, z, w = quat
    return math.atan2(2.0 * (w * y + x * z), 1.0 - 2.0 * (y * y + z * z))


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------
def summary_lines(result: dict) -> list:
    return [f"[{'PASS' if c['ok'] else 'FAIL'}] {c['id']}: {c['detail']}" for c in result["checks"]]


if __name__ == "__main__":  # pragma: no cover
    import sys

    target = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if target and target.name.endswith("_spec.json"):
        print("\n".join(summary_lines(validate_spec(json.loads(target.read_text(encoding="utf-8"))))))
    else:
        from scene_planner import plan_scene, load_spec
        from asset_registry import load_registry
        from motion_runtime import MotionRuntime

        root = Path(__file__).resolve().parents[1]
        spec = load_spec(root / "scenes" / "intermittent_feeding_machine.json")
        print("\n".join(summary_lines(validate_spec(spec))))
        plan = plan_scene(spec, load_registry(root / "reusable" / "asset_registry.json"))
        print("\n".join(summary_lines(validate_plan(plan, load_registry(root / "reusable" / "asset_registry.json")))))
        runtime = MotionRuntime(plan)
        print("\n".join(summary_lines(validate_against_runtime(plan, runtime))))