"""Discover mechanism assets by scanning the experiment tree.

The scanner answers one question per directory: *is this something a scene can
call?*  It never guesses.  A directory becomes an **executable asset** only when
it ships a Python module that parses and imports; a directory with only
documents and renders becomes a **legacy** record (or is skipped) so a knowledge
markdown can never be mistaken for a callable mechanism.

Evidence, not claims
--------------------
Every record carries an ``evidence`` block produced by actually looking at the
repository:

- ``module_importable`` - the module was imported in this Python process
- ``tests_pass`` / ``tests_fail`` - parsed from ``validation/*test_results.txt``
- ``min_example`` - a runnable minimal example exists
- ``blend_file`` - a ``.blend`` was built for it
- ``blender_readback`` - a transform readback JSON exists (the strongest level)

``verification_level`` is derived from that block only.  A README that says
"VERIFIED" is recorded as ``declared_status`` and compared against the evidence;
it never *sets* the level.
"""

from __future__ import annotations

import hashlib
import importlib
import importlib.util
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

HERE = Path(__file__).resolve().parent
STAGE_ROOT = HERE.parent
REPO_ROOT = STAGE_ROOT.parents[1]
EXPERIMENTS = REPO_ROOT / "experiments"

try:  # package import
    from .asset_registry import (
        AssetRecord,
        Registry,
        PROFILES,
        LEGACY_PROFILES,
        save_registry,
        validate_registry,
    )
except ImportError:  # direct run from the reusable directory
    sys.path.insert(0, str(HERE))
    from asset_registry import (  # type: ignore
        AssetRecord,
        Registry,
        PROFILES,
        LEGACY_PROFILES,
        save_registry,
        validate_registry,
    )

if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

_PASS_RE = re.compile(r"(\d+)\s+PASS\s*,\s*(\d+)\s+FAIL")
_STATUS_RE = re.compile(r"状态\s*`([A-Za-z_]+)`")


# ---------------------------------------------------------------------------
# evidence
# ---------------------------------------------------------------------------
def _module_files(experiment_dir: Path) -> list:
    reusable = experiment_dir / "reusable"
    if reusable.is_dir():
        return sorted(p for p in reusable.rglob("*.py") if p.name != "__init__.py")
    return []


def _try_import(experiment_dir: Path, module_entry: str, mode: str) -> dict:
    """Import the asset's module for real; return evidence, never raise."""
    name = experiment_dir.name
    try:
        if mode == "file":
            target = experiment_dir / module_entry
            if not target.exists():
                return {"ok": False, "error": f"missing file {target}"}
            spec = importlib.util.spec_from_file_location(f"_stage06_{name}", target)
            if spec is None or spec.loader is None:
                return {"ok": False, "error": "cannot build import spec"}
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            return {"ok": True, "module": f"file:{module_entry}",
                    "symbols": [s for s in dir(module) if not s.startswith("_")][:20]}
        package = f"experiments.{name}.reusable"
        module = importlib.import_module(package)
        return {"ok": True, "module": package,
                "symbols": sorted(getattr(module, "__all__", [])) or
                           [s for s in dir(module) if not s.startswith("_")][:20]}
    except Exception as exc:  # noqa: BLE001 - evidence collection must not crash the scan
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"}


def _parse_tests(experiment_dir: Path) -> dict:
    validation = experiment_dir / "validation"
    result = {"files": [], "pass": 0, "fail": 0, "ran": False, "ok": False}
    if not validation.is_dir():
        return result
    for path in sorted(validation.glob("*test*results*.txt")) + sorted(validation.glob("test_results.txt")):
        if path in result["files"]:
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        result["files"].append(str(path.name))
        summary = _PASS_RE.search(text)
        if summary:
            result["pass"] += int(summary.group(1))
            result["fail"] += int(summary.group(2))
            result["ran"] = True
            continue
        passes = len(re.findall(r"^\s*\[?PASS\]?", text, flags=re.MULTILINE))
        fails = len(re.findall(r"^\s*\[?FAIL\]?", text, flags=re.MULTILINE))
        if passes or fails:
            result["pass"] += passes
            result["fail"] += fails
            result["ran"] = True
        elif "RESULT=PASS" in text:
            result["ran"] = True
    result["pass"] = result["pass"]
    result["ok"] = bool(result["ran"] and result["fail"] == 0 and result["pass"] > 0)
    return result


def _declared_status(experiment_dir: Path) -> str:
    readme = experiment_dir / "README.md"
    if not readme.exists():
        return "UNKNOWN"
    text = readme.read_text(encoding="utf-8", errors="replace")[:4000]
    match = _STATUS_RE.search(text)
    return match.group(1).upper() if match else "UNKNOWN"


def collect_evidence(experiment_dir: Path, module_entry: str | None, mode: str = "package") -> dict:
    evidence: dict = {
        "module_files": [p.name for p in _module_files(experiment_dir)],
        "min_example": False,
        "tests": _parse_tests(experiment_dir),
        "blend_file": False,
        "blender_readback": False,
        "blender_motion": False,
        "readme": (experiment_dir / "README.md").exists(),
        "knowledge_docs": sorted(p.name for p in (experiment_dir / "knowledge").glob("*.md"))
        if (experiment_dir / "knowledge").is_dir() else [],
        "render": None,
    }
    for candidate in ("examples/minimal_example.py", "reusable/examples/minimal_example.py"):
        if (experiment_dir / candidate).exists():
            evidence["min_example"] = True
            evidence["min_example_path"] = candidate
    blend_dir = experiment_dir / "blend"
    if blend_dir.is_dir() and any(blend_dir.glob("*.blend")):
        evidence["blend_file"] = True
        evidence["blend_files"] = sorted(p.name for p in blend_dir.glob("*.blend"))
    validation = experiment_dir / "validation"
    if (validation / "blender_readback.json").exists():
        evidence["blender_readback"] = True
    if any(validation.glob("blender_motion.*")):
        evidence["blender_motion"] = True
    renders = experiment_dir / "renders"
    if renders.is_dir():
        mp4 = sorted(renders.glob("*.mp4"))
        if mp4:
            evidence["render"] = {"files": [p.name for p in mp4],
                                  "bytes": sum(p.stat().st_size for p in mp4)}
    evidence["tests_pass"] = bool(evidence["tests"]["ok"])
    evidence["tests_fail"] = int(evidence["tests"]["fail"])
    if module_entry is not None:
        evidence["import"] = _try_import(experiment_dir, module_entry, mode)
        evidence["module_importable"] = bool(evidence["import"].get("ok"))
    else:
        evidence["import"] = {"ok": False, "error": "no module entry"}
        evidence["module_importable"] = False
    return evidence


def derive_level(executable: bool, evidence: dict, category: str = "") -> str:
    """The only place a verification level is produced."""
    if category == "interface":
        return "DERIVED" if evidence.get("tests_pass") else "UNVERIFIED"
    if not executable:
        return "UNVERIFIED"
    if not evidence.get("module_importable"):
        return "UNKNOWN"
    tests_ok = bool(evidence.get("tests_pass"))
    if tests_ok and evidence.get("blender_readback"):
        return "VERIFIED"
    if tests_ok:
        return "DERIVED"
    if evidence.get("blend_file"):
        return "APPROXIMATION"
    return "UNVERIFIED"


# ---------------------------------------------------------------------------
# record assembly
# ---------------------------------------------------------------------------
def _auto_profile(experiment_dir: Path) -> dict:
    name = experiment_dir.name
    words = re.findall(r"[A-Z][a-z]+|\d+", name)
    return {
        "asset_id": f"AUTO-{name.upper()[:24]}",
        "experiment": name,
        "name": name,
        "name_en": " ".join(words) or name,
        "category": "unclassified",
        "role": "",
        "capabilities": [],
        "inputs": [],
        "outputs": [],
        "module_entry": "reusable",
        "module_symbols": [],
        "adapter": None,
        "dependencies": [],
        "parameters": {},
        "limitations": ["自动发现：缺少人工 profile，能力与端口未声明"],
        "keywords": [w.lower() for w in words],
        "geometry_recipe": None,
    }


def _build_record(profile: dict, experiment_dir: Path) -> AssetRecord:
    module_entry = profile.get("module_entry")
    mode = profile.get("module_entry_mode", "package")
    evidence = collect_evidence(experiment_dir, module_entry, mode)
    executable = bool(module_entry) and evidence.get("module_importable", False)
    level = derive_level(executable, evidence, profile.get("category", ""))
    declared = _declared_status(experiment_dir)
    notes = []
    if declared in ("VERIFIED", "DERIVED") and level in ("APPROXIMATION", "UNVERIFIED", "UNKNOWN"):
        notes.append(f"README 声明 {declared}，但证据只支持 {level}")
    if declared and declared not in ("UNKNOWN",) and level in ("VERIFIED", "DERIVED"):
        notes.append(f"README 声明 {declared}；证据等级 {level}")

    return AssetRecord(
        asset_id=profile["asset_id"],
        name=profile.get("name", experiment_dir.name),
        name_en=profile.get("name_en", experiment_dir.name),
        category=profile.get("category", "unclassified"),
        capabilities=list(profile.get("capabilities", [])),
        inputs=list(profile.get("inputs", [])),
        outputs=list(profile.get("outputs", [])),
        module_entry=module_entry,
        module_entry_mode=mode,
        module_symbols=list(profile.get("module_symbols", [])),
        adapter=profile.get("adapter"),
        dependencies=list(profile.get("dependencies", [])),
        verification_level=level,
        limitations=list(profile.get("limitations", [])),
        source_path=experiment_dir.name,
        keywords=list(profile.get("keywords", [])),
        role=profile.get("role", ""),
        parameters=dict(profile.get("parameters", {})),
        geometry_recipe=profile.get("geometry_recipe"),
        executable=executable,
        evidence=evidence,
        declared_status=declared,
        notes=notes,
    )


# ---------------------------------------------------------------------------
# public API
# ---------------------------------------------------------------------------
def discover_assets(repo_root: str | Path | None = None, include_legacy: bool = True) -> Registry:
    """Scan ``repo_root/experiments`` and return a deterministic registry."""
    root = Path(repo_root) if repo_root else REPO_ROOT
    exp_root = root / "experiments"
    if not exp_root.is_dir():
        raise FileNotFoundError(f"no experiments directory under {root}")

    profiles = {p["experiment"]: p for p in PROFILES}
    legacy = {p["experiment"]: p for p in LEGACY_PROFILES}
    records: list = []
    skipped: list = []

    for experiment_dir in sorted(exp_root.iterdir(), key=lambda p: p.name.lower()):
        if not experiment_dir.is_dir():
            continue
        name = experiment_dir.name
        if name.startswith("."):
            continue
        if experiment_dir.resolve() == STAGE_ROOT.resolve():
            # Stage 06 itself is the tooling, not a mechanism asset.
            skipped.append({"experiment": name,
                            "reason": "stage-06 tooling (registry / planner / runtime), not a mechanism asset",
                            "has_blend": any((experiment_dir / "blend").glob("*.blend"))})
            continue
        if name in profiles:
            records.append(_build_record(profiles[name], experiment_dir))
        elif name in legacy:
            if include_legacy:
                records.append(_build_record(legacy[name], experiment_dir))
        elif _module_files(experiment_dir):
            records.append(_build_record(_auto_profile(experiment_dir), experiment_dir))
        else:
            reason = "no reusable module (documentation / render only)"
            skipped.append({"experiment": name, "reason": reason,
                            "has_blend": any((experiment_dir / "blend").glob("*.blend"))})

    records.sort(key=lambda r: r.asset_id)
    registry = Registry(assets=records, skipped=skipped, repo_root=str(root), scanned_at="")
    registry.fingerprint = fingerprint(registry)  # type: ignore[attr-defined]
    return registry


def fingerprint(registry: Registry) -> str:
    """Stable hash of the registry content, independent of scan order/time."""
    payload = json.dumps(
        [{k: v for k, v in r.to_dict().items() if k != "evidence"} for r in registry.assets],
        sort_keys=True, ensure_ascii=False,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def write_registry(path: str | Path | None = None, repo_root: str | Path | None = None) -> dict:
    registry = discover_assets(repo_root)
    target = save_registry(registry, path)
    data = json.loads(target.read_text(encoding="utf-8"))
    data["fingerprint"] = fingerprint(registry)
    target.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    check = validate_registry(registry)
    return {
        "path": str(target),
        "asset_count": len(registry.assets),
        "skipped": registry.skipped,
        "fingerprint": data["fingerprint"],
        "validation": check,
    }


def discovery_report(registry: Registry) -> dict:
    """Human-facing snapshot used by ``validation/asset_discovery_results.json``."""
    return {
        "repo_root": registry.repo_root,
        "fingerprint": getattr(registry, "fingerprint", fingerprint(registry)),
        "asset_count": len(registry.assets),
        "assets": [
            {
                "asset_id": r.asset_id,
                "experiment": r.source_path,
                "category": r.category,
                "role": r.role,
                "capabilities": r.capabilities,
                "verification_level": r.verification_level,
                "declared_status": r.declared_status,
                "executable": r.executable,
                "adapter": r.adapter,
                "evidence": {
                    "module_importable": r.evidence.get("module_importable"),
                    "tests": {"pass": r.evidence.get("tests", {}).get("pass", 0),
                              "fail": r.evidence.get("tests", {}).get("fail", 0),
                              "files": r.evidence.get("tests", {}).get("files", [])},
                    "min_example": r.evidence.get("min_example"),
                    "blend_file": r.evidence.get("blend_file"),
                    "blender_readback": r.evidence.get("blender_readback"),
                    "blender_motion": r.evidence.get("blender_motion"),
                },
                "notes": r.notes,
            }
            for r in registry.assets
        ],
        "skipped": registry.skipped,
    }


if __name__ == "__main__":  # pragma: no cover - CLI
    if "--write" in sys.argv:
        report = write_registry()
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        reg = discover_assets()
        print(json.dumps(discovery_report(reg), indent=2, ensure_ascii=False))