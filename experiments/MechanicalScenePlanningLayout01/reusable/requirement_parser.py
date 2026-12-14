"""Natural-language -> structured mechanical requirement parser.

Design rules
------------
* No mechanism name is ever inferred. Function categories only.
* A field absent from the user text stays ``null`` with provenance ``unknown``.
* Project defaults are recorded as ``default`` and never presented as user data.
* Conflicts are detected, never silently resolved.

Pure Python standard library. No Blender, no third-party packages.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

PARSER_VERSION = "1.0.0"

# Ordered function vocabulary. Patterns are intentionally conservative:
# a keyword must be an explicit statement of function, not a mechanism name.
FUNCTION_PATTERNS = {
    "power_input": [r"动力输入", r"电机驱动", r"驱动源", r"旋转输入", r"power\s*input", r"motor\s*drive"],
    "rotation": [r"旋转运动", r"回转运动", r"连续旋转", r"转动", r"rotation", r"rotary"],
    "linear_motion": [r"直线运动", r"直线输出", r"线性运动", r"linear\s*motion", r"linear\s*output"],
    "reciprocating": [r"往复", r"来回运动", r"来回", r"reciprocat"],
    "intermittent": [r"间歇运动", r"间歇", r"intermittent"],
    "indexing": [r"分度", r"indexing", r"步进转位"],
    "transport": [r"搬运", r"输送", r"移送", r"送料", r"transport", r"transfer"],
    "locating": [r"定位", r"找正", r"locating", r"positioning"],
    "clamping": [r"夹紧", r"夹持", r"压紧", r"clamping", r"clamp"],
    "processing": [r"加工", r"钻孔", r"冲压", r"切削", r"processing", r"machining"],
    "release": [r"释放", r"松开", r"release", r"unclamp"],
    "output_unload": [r"卸料", r"出料", r"下料", r"unload", r"output"],
}

FUNCTION_LABELS = {
    "power_input": "动力输入", "rotation": "旋转运动", "linear_motion": "直线运动",
    "reciprocating": "往复运动", "intermittent": "间歇运动", "indexing": "分度运动",
    "transport": "搬运", "locating": "定位", "clamping": "夹紧",
    "processing": "加工执行", "release": "释放", "output_unload": "输出与卸料",
}

PARAM_FIELDS = (
    "input_type", "output_type", "target_stroke_m", "target_speed",
    "motion_direction", "cycle_time_s", "dwell_time_s", "load_requirement_N",
    "space_limits_m", "mounting_orientation", "motion_range",
    "tolerance_m", "functional_priority",
)


def _matched(text: str, patterns: list[str]) -> str | None:
    for pattern in patterns:
        m = re.search(pattern, text, flags=re.IGNORECASE)
        if m:
            return m.group(0)
    return None


def _num(text: str) -> float | None:
    m = re.search(r"[-+]?\d+(?:\.\d+)?", text)
    return float(m.group(0)) if m else None


def _length_m(raw: str) -> float | None:
    value = _num(raw)
    if value is None:
        return None
    if re.search(r"毫米|mm", raw, flags=re.IGNORECASE):
        return value / 1000.0
    if re.search(r"厘米|cm", raw, flags=re.IGNORECASE):
        return value / 100.0
    return value  # metre by default (米 / m)


def _classify_function(category: str, text: str) -> str:
    """REQUIRED by default; PREFERRED/OPTIONAL only when explicitly softened."""
    window = text[max(0, text.find(_matched(text, FUNCTION_PATTERNS[category]) or category) - 12):
                  text.find(_matched(text, FUNCTION_PATTERNS[category]) or category) + 20]
    if re.search(r"可选|可以不需要|建议|optional", window, flags=re.IGNORECASE):
        return "OPTIONAL"
    if re.search(r"优先|尽量|如果可能|prefer", window, flags=re.IGNORECASE):
        return "PREFERRED"
    return "REQUIRED"


def parse_requirement(text: str, requirement_id: str = "REQ-001",
                      language: str = "zh") -> dict:
    """Parse free-form requirement text into the structured requirement model.

    Returns a dict matching schema/requirement_schema.json.
    """
    text = (text or "").strip()
    if not text:
        raise ValueError("requirement text must not be empty")

    provenance: dict = {}
    notes: list[str] = []

    def set_prov(field: str, source: str, matched: str | None = None,
                 level: str = "DERIVED", note: str = "") -> None:
        provenance[field] = {"source": source, "evidence_level": level}
        if matched is not None:
            provenance[field]["matched_text"] = matched
        if note:
            provenance[field]["note"] = note

    # ---- functions ------------------------------------------------------
    found: list[tuple[int, str, str]] = []
    for category, patterns in FUNCTION_PATTERNS.items():
        matched = _matched(text, patterns)
        if matched:
            found.append((text.find(matched), category, matched))
    found.sort(key=lambda item: item[0])

    functions = []
    for idx, (_, category, matched) in enumerate(found, start=1):
        fid = f"FUNC-{idx:02d}"
        functions.append({
            "function_id": fid,
            "category": category,
            "label": FUNCTION_LABELS[category],
            "sequence": idx,
            "source": "user_text",
            "evidence_level": "DERIVED",
            "linked_parameter_ids": [],
        })
        set_prov(fid, "user", matched, "DERIVED", "explicit function phrase in user text")

    # ---- parameters -----------------------------------------------------
    params: dict = {name: None for name in PARAM_FIELDS}
    params["functional_priority"] = []

    # input / output type - only when an explicit phrase exists
    in_match = _matched(text, [r"旋转输入", r"电机输入", r"连续旋转输入", r"rotation\s*input", r"motor\s*input"])
    if in_match:
        params["input_type"] = "rotation"
        set_prov("input_type", "user", in_match)
    else:
        set_prov("input_type", "unknown", level="UNVERIFIED")

    out_match = _matched(text, [
        r"直线往复运动", r"直线往复", r"旋转运动输出", r"间歇分度运动",
        r"直线运动输出", r"输出旋转运动", r"旋转输出", r"linear\s*reciprocating", r"linear\s*output", r"rotation\s*output",
    ])
    if out_match:
        if "往复" in out_match or "reciprocat" in out_match.lower():
            params["output_type"] = "linear_reciprocating"
        elif "分度" in out_match:
            params["output_type"] = "rotation_intermittent"
        elif "直线" in out_match or "linear" in out_match.lower():
            params["output_type"] = "linear"
        else:
            params["output_type"] = "rotation"
        set_prov("output_type", "user", out_match)
    else:
        set_prov("output_type", "unknown", level="UNVERIFIED")

    stroke_match = re.search(r"(?:目标)?行程\s*[为:：]?\s*([\d.]+\s*(?:mm|毫米|cm|厘米|m|米)?)", text, re.IGNORECASE)
    if stroke_match:
        params["target_stroke_m"] = _length_m(stroke_match.group(1))
        set_prov("target_stroke_m", "user", stroke_match.group(0))
    else:
        set_prov("target_stroke_m", "unknown", level="UNVERIFIED")

    speed_match = re.search(r"(?:目标)?(?:转速|速度)\s*[为:：]?\s*([\d.]+)\s*(rpm|转/分|r/min|rad/s|m/s|毫米/秒|mm/s)", text, re.IGNORECASE)
    if speed_match:
        raw_unit = speed_match.group(2).lower()
        if raw_unit in ("rpm", "转/分", "r/min"):
            unit, basis = "rpm", "rotation"
        elif raw_unit == "rad/s":
            unit, basis = "rad/s", "rotation"
        elif raw_unit in ("mm/s", "毫米/秒"):
            unit, basis = "m/s", "linear"
            params["target_speed"] = {"value": float(speed_match.group(1)) / 1000.0, "unit": unit, "basis": basis}
            set_prov("target_speed", "user", speed_match.group(0))
            speed_match = None  # handled
        else:
            unit, basis = "m/s", "linear"
        if speed_match:
            params["target_speed"] = {"value": float(speed_match.group(1)), "unit": unit, "basis": basis}
            set_prov("target_speed", "user", speed_match.group(0))
    else:
        set_prov("target_speed", "unknown", level="UNVERIFIED")

    direction_match = _matched(text, [r"沿\s*[XYZ]\s*轴", r"水平方向", r"垂直方向", r"正[XYZ]方向", r"along\s+[XYZ]"])
    if direction_match:
        params["motion_direction"] = direction_match
        set_prov("motion_direction", "user", direction_match)
    else:
        set_prov("motion_direction", "unknown", level="UNVERIFIED")

    cycle_match = re.search(r"(?:工作)?节拍\s*[为:：]?\s*([\d.]+)\s*秒", text)
    if cycle_match:
        params["cycle_time_s"] = float(cycle_match.group(1))
        set_prov("cycle_time_s", "user", cycle_match.group(0))
    else:
        set_prov("cycle_time_s", "unknown", level="UNVERIFIED")

    dwell_match = re.search(r"停歇(?:时间)?\s*[为:：]?\s*([\d.]+)\s*秒", text)
    if dwell_match:
        params["dwell_time_s"] = float(dwell_match.group(1))
        set_prov("dwell_time_s", "user", dwell_match.group(0))
    else:
        set_prov("dwell_time_s", "unknown", level="UNVERIFIED")

    load_match = re.search(r"负载\s*[为:：]?\s*([\d.]+)\s*N\b", text, re.IGNORECASE)
    if load_match:
        params["load_requirement_N"] = float(load_match.group(1))
        set_prov("load_requirement_N", "user", load_match.group(0))
    else:
        set_prov("load_requirement_N", "unknown", level="UNVERIFIED")

    space_match = re.search(
        r"(?:空间|包络|尺寸限制|设备边界)\s*[为:：]?\s*([\d.]+)\s*[x×*]\s*([\d.]+)\s*[x×*]\s*([\d.]+)\s*(mm|m|毫米|米)",
        text, re.IGNORECASE)
    if space_match:
        unit = space_match.group(4).lower()
        scale = 0.001 if unit in ("mm", "毫米") else 1.0
        params["space_limits_m"] = {
            "x": float(space_match.group(1)) * scale,
            "y": float(space_match.group(2)) * scale,
            "z": float(space_match.group(3)) * scale,
        }
        set_prov("space_limits_m", "user", space_match.group(0))
    else:
        set_prov("space_limits_m", "unknown", level="UNVERIFIED")

    mount_match = _matched(text, [r"卧式安装", r"立式安装", r"水平安装", r"垂直安装", r"竖装", r"横装"])
    if mount_match:
        params["mounting_orientation"] = mount_match
        set_prov("mounting_orientation", "user", mount_match)
    else:
        set_prov("mounting_orientation", "unknown", level="UNVERIFIED")

    range_match = _matched(text, [r"运动范围\s*[为:：]?\s*[\d.]+", r"±\s*[\d.]+\s*(?:mm|度|°)"])
    if range_match:
        params["motion_range"] = range_match
        set_prov("motion_range", "user", range_match)
    else:
        set_prov("motion_range", "unknown", level="UNVERIFIED")

    tol_match = re.search(r"(?:允许误差|精度|公差)\s*[为:：±]?\s*([\d.]+)\s*(mm|毫米|m|米)", text, re.IGNORECASE)
    if tol_match:
        params["tolerance_m"] = _length_m(tol_match.group(0))
        set_prov("tolerance_m", "user", tol_match.group(0))
    else:
        set_prov("tolerance_m", "unknown", level="UNVERIFIED")

    priority_match = re.search(r"优先满足[：:]\s*([^。；;]+)", text)
    if priority_match:
        for fid in re.findall(r"FUNC-\d+|[^、,，]+", priority_match.group(1)):
            label = fid.strip()
            for fn in functions:
                if label and label in fn["label"]:
                    params["functional_priority"].append(fn["function_id"])
        set_prov("functional_priority", "user", priority_match.group(0))
    else:
        set_prov("functional_priority", "unknown", level="UNVERIFIED", note="no explicit ordering supplied")

    # ---- classification -------------------------------------------------
    classification = {"REQUIRED": [], "PREFERRED": [], "OPTIONAL": [], "UNKNOWN": [], "CONFLICT": []}
    for fn in functions:
        bucket = _classify_function(fn["category"], text)
        classification[bucket].append(fn["function_id"])
    for name in PARAM_FIELDS:
        if name == "functional_priority":
            continue
        value = params[name]
        if value is None:
            classification["UNKNOWN"].append(f"PARAM:{name}")
        else:
            classification["REQUIRED"].append(f"PARAM:{name}")

    # ---- conflict detection ---------------------------------------------
    def add_conflict(item: str, why: str) -> None:
        if item not in classification["CONFLICT"]:
            classification["CONFLICT"].append(item)
            notes.append(why)
        # Buckets are mutually exclusive: a conflicting item is no longer REQUIRED.
        for bucket in ("REQUIRED", "PREFERRED", "OPTIONAL", "UNKNOWN"):
            if item in classification[bucket]:
                classification[bucket].remove(item)

    dwell, cycle = params["dwell_time_s"], params["cycle_time_s"]
    if dwell is not None and cycle is not None and dwell >= cycle:
        add_conflict("PARAM:dwell_time_s", f"dwell {dwell}s >= cycle {cycle}s")
    stroke = params["target_stroke_m"]
    limits = params["space_limits_m"]
    if stroke is not None and limits is not None and stroke > max(limits.values()):
        add_conflict("PARAM:target_stroke_m", "target stroke exceeds largest space envelope axis")
    tol = params["tolerance_m"]
    if tol is not None and stroke is not None and tol >= stroke:
        add_conflict("PARAM:tolerance_m", "tolerance >= target stroke")
    speed = params["target_speed"]
    if speed and speed["basis"] == "linear" and stroke and cycle and speed["value"] * cycle < stroke:
        add_conflict("PARAM:target_speed", "linear speed x cycle time < target stroke")

    unknown_count = sum(1 for name in PARAM_FIELDS if name != "functional_priority" and params[name] is None)
    if "film" in text.lower() or "动画" in text:
        notes.append("non-mechanical context words ignored")

    return {
        "requirement_id": requirement_id,
        "raw_text": text,
        "language": language,
        "intent_summary": "；".join(fn["label"] for fn in functions) or "未识别到明确功能",
        "functions": functions,
        "parameters": params,
        "classification": classification,
        "provenance": provenance,
        "parse_meta": {
            "parser_version": PARSER_VERSION,
            "unknown_count": unknown_count,
            "conflict_count": len(classification["CONFLICT"]),
            "notes": notes,
        },
    }


def validate_structure(req: dict) -> list[str]:
    """Minimal structural validation without third-party jsonschema dependency."""
    errors: list[str] = []
    for key in ("requirement_id", "raw_text", "functions", "parameters", "classification", "provenance", "parse_meta"):
        if key not in req:
            errors.append(f"missing top-level field: {key}")
    for name in PARAM_FIELDS:
        if name not in req.get("parameters", {}):
            errors.append(f"missing parameter: {name}")
        if name not in req.get("provenance", {}):
            errors.append(f"missing provenance: {name}")
    buckets = req.get("classification", {})
    items = [x for bucket in buckets.values() for x in bucket]
    if len(items) != len(set(items)):
        errors.append("classification buckets are not mutually exclusive")
    for name, value in req.get("parameters", {}).items():
        if value is None and req.get("provenance", {}).get(name, {}).get("source") != "unknown":
            errors.append(f"null parameter {name} must have provenance 'unknown'")
    return errors


def parse_batch(cases: list[dict]) -> list[dict]:
    return [parse_requirement(case["text"], case["id"], case.get("language", "zh")) for case in cases]


if __name__ == "__main__":  # pragma: no cover
    import sys
    sample = sys.argv[1] if len(sys.argv) > 1 else "设计一台设备：旋转输入，输出直线往复运动，目标行程 100mm，节拍 2 秒。"
    print(json.dumps(parse_requirement(sample), indent=2, ensure_ascii=False))
