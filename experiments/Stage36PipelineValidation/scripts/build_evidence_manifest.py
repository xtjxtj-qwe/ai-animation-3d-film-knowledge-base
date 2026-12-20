#!/usr/bin/env python3
"""Build or verify EVIDENCE_MANIFEST.json for experiments/Stage36PipelineValidation.

Usage:
  python scripts/build_evidence_manifest.py            # (re)generate manifest
  python scripts/build_evidence_manifest.py --verify   # verify manifest against files

Exclusions:
  - node_modules/**         installed dependencies; reproduced by `npm ci`; lockfile is tracked
  - EVIDENCE_MANIFEST.json  manifest cannot contain its own SHA-256
  - __pycache__/**, *.pyc   Python runtime caches
  - .qa_tmp/**              optional browser QA scratch (should not remain in final tree)
Every other file under experiments/Stage36PipelineValidation is hashed and recorded.
"""
import hashlib
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

DELIVERY = Path(__file__).resolve().parent.parent
MANIFEST = DELIVERY / "EVIDENCE_MANIFEST.json"
TASK = "TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01"
EXCLUDED_DIRS = {"node_modules", "__pycache__", ".qa_tmp"}
EXCLUDED_FILES = {"EVIDENCE_MANIFEST.json"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def classify(rel: str) -> str:
    p = rel.replace("\\", "/")
    if p in ("ASSET_SOURCE_LEDGER.md", "ASSET_SOURCE_LEDGER.json"):
        return "asset_ledger"
    if "/" not in p:
        if p.endswith(".md"):
            return "reports_markdown"
        if p.endswith(".json"):
            return "reports_json"
        return "root_other"
    parts = p.split("/")
    top = parts[0]
    if top in ("assets", "outputs", "scripts", "src"):
        return top
    if top == "evidence":
        if len(parts) >= 3 and parts[1] == "licenses":
            return "evidence_licenses"
        if len(parts) >= 3 and parts[1] == "logs":
            return "evidence_logs"
        if len(parts) >= 3 and parts[1] in ("cycles", "frames", "screenshots", "stills"):
            return "evidence_images"
        if len(parts) == 2 and p.endswith(".json"):
            return "evidence_json"
        return "evidence_other"
    return "other"


def scan():
    files = []
    excluded_present = []
    for root, dirs, names in os.walk(DELIVERY):
        # Prune excluded directories in-place; record which excluded directories exist.
        pruned = []
        for d in list(dirs):
            if d in EXCLUDED_DIRS:
                rel = os.path.relpath(os.path.join(root, d), DELIVERY).replace("\\", "/")
                excluded_present.append(rel + "/**")
                pruned.append(d)
        for d in pruned:
            dirs.remove(d)
        for n in sorted(names):
            if n in EXCLUDED_FILES or n.endswith(".pyc"):
                rel = os.path.relpath(os.path.join(root, n), DELIVERY).replace("\\", "/")
                if rel not in excluded_present:
                    excluded_present.append(rel)
                continue
            full = Path(root) / n
            rel = full.relative_to(DELIVERY).as_posix()
            files.append({
                "path": rel,
                "bytes": full.stat().st_size,
                "sha256": sha256_file(full),
                "category": classify(rel),
            })
    files.sort(key=lambda x: x["path"])
    return files, sorted(set(excluded_present))


def build():
    files, excluded_present = scan()
    by_category = {}
    for f in files:
        c = by_category.setdefault(f["category"], {"files": 0, "bytes": 0})
        c["files"] += 1
        c["bytes"] += f["bytes"]
    key_artifacts = {}
    for rel in [
        "assets/test_scene.blend",
        "assets/test_scene.glb",
        "outputs/pipeline_validation.mp4",
        "evidence/blender_export.json",
        "evidence/threejs_transfer.json",
        "evidence/browser_qa.json",
        "evidence/cross_software_comparison.json",
        "evidence/render_log.json",
        "evidence/video_integrity.json",
        "evidence/frame_validation.json",
        "evidence/render_repeatability.json",
        "evidence/cycles_smoke.json",
        "evidence/runtime_versions.json",
        "evidence/package_compatibility.json",
        "evidence/licenses/remotion_official_license_snapshot.md",
        "evidence/cycles/cycles_still.png",
        "evidence/cycles/cycles_gpu_still.png",
        "ASSET_SOURCE_LEDGER.json",
    ]:
        f = next((x for x in files if x["path"] == rel), None)
        if f:
            key_artifacts[rel] = {"bytes": f["bytes"], "sha256": f["sha256"]}
    manifest = {
        "schema": "stage36.pipeline_validation.evidence_manifest.v1",
        "task": TASK,
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "command": "python scripts/build_evidence_manifest.py",
        "delivery_root_relative_to_repo": "experiments/Stage36PipelineValidation",
        "scope": "Stage36 pipeline validation evidence manifest; technical validation only, not Stage36 course delivery.",
        "hash_algorithm": "SHA-256 over exact file bytes",
        "exclusions": {
            "rules": [
                "node_modules/** (installed dependencies, reproducible via npm ci; lockfile is included)",
                "EVIDENCE_MANIFEST.json (manifest cannot include its own SHA-256)",
                "__pycache__/** and *.pyc (Python runtime caches)",
                ".qa_tmp/** (optional browser QA scratch; expected absent in final tree)",
            ],
            "excluded_paths_present_at_generation": excluded_present,
        },
        "summary": {
            "total_files": len(files),
            "total_bytes": sum(f["bytes"] for f in files),
            "by_category": {k: by_category[k] for k in sorted(by_category)},
        },
        "key_artifacts": key_artifacts,
        "files": files,
    }
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "manifest": str(MANIFEST),
        "total_files": len(files),
        "total_bytes": manifest["summary"]["total_bytes"],
        "by_category": manifest["summary"]["by_category"],
        "excluded_present": excluded_present,
        "manifest_bytes": MANIFEST.stat().st_size,
        "manifest_sha256": sha256_file(MANIFEST),
    }, ensure_ascii=False, indent=2))


def verify():
    if not MANIFEST.exists():
        raise SystemExit("EVIDENCE_MANIFEST.json missing")
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    listed = {f["path"]: f for f in manifest["files"]}
    actual, excluded_present = scan()
    actual_map = {f["path"]: f for f in actual}
    errors = []
    for rel, f in listed.items():
        a = actual_map.get(rel)
        if not a:
            errors.append(f"missing file: {rel}")
        elif a["bytes"] != f["bytes"]:
            errors.append(f"size mismatch: {rel} manifest={f['bytes']} actual={a['bytes']}")
        elif a["sha256"] != f["sha256"]:
            errors.append(f"sha256 mismatch: {rel}")
    for rel in sorted(set(actual_map) - set(listed)):
        errors.append(f"unlisted file: {rel}")
    result = {
        "verify": "PASS" if not errors else "FAIL",
        "listed_files": len(listed),
        "actual_files": len(actual_map),
        "errors": errors,
        "manifest_sha256": sha256_file(MANIFEST),
        "manifest_bytes": MANIFEST.stat().st_size,
    }
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    if "--verify" in sys.argv:
        verify()
    else:
        build()