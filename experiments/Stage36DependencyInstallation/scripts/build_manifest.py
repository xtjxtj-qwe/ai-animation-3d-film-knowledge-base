#!/usr/bin/env python3
"""Build EVIDENCE_MANIFEST.json for Stage36 dependency installation delivery.

Hash definition: SHA-256 over exact raw file bytes; byte counts exact; paths
relative to the delivery directory using forward slashes. The manifest excludes
itself to avoid a self-hash paradox; manifest presence and coverage are checked
separately (all required reports + all other files under delivery are listed).
"""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

TASK = "TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01"
BASELINE_BRANCH = "audit/stage36-license-dependency-fix-01"
BASELINE_SHA = "1c50140e18859b40b95690c40bcbe2b92e66b815"
REQUIRED_REPORTS = [
    "README.md",
    "INSTALLATION_REPORT.md",
    "ENVIRONMENT_VALIDATION_REPORT.md",
    "SMOKE_TEST_REPORT.md",
    "STORAGE_RECHECK.md",
    "INSTALLATION_LOG.md",
    "ROLLBACK_INSTRUCTIONS.md",
    "EVIDENCE_MANIFEST.json",
]


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def category(rel: str) -> str:
    if "/" not in rel:
        return "report"
    if rel.startswith("scripts/"):
        return "script"
    if rel.startswith("evidence/logs/"):
        return "evidence_log"
    if rel.startswith("evidence/smoke/"):
        return "evidence_smoke"
    if rel.startswith("evidence/") and rel.endswith(".json"):
        return "evidence_json"
    return "other"


def main():
    deliv = Path(__file__).resolve().parent.parent
    for r in REQUIRED_REPORTS:
        if r == "EVIDENCE_MANIFEST.json":
            continue
        p = deliv / r
        if not p.is_file():
            raise SystemExit(f"missing required report: {r}")
    files = []
    for p in sorted(deliv.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(deliv).as_posix()
        if rel == "EVIDENCE_MANIFEST.json":
            continue
        if "__pycache__" in rel or rel.endswith(".pyc"):
            raise SystemExit(f"unexpected cache artifact in delivery: {rel}")
        files.append({
            "path": rel,
            "category": category(rel),
            "bytes": p.stat().st_size,
            "sha256": sha256_file(p),
            "verification_status": "sha256_over_raw_bytes_verified_at_manifest_generation",
        })
    files.sort(key=lambda x: x["path"])
    manifest = {
        "schema": "stage36.dependency_installation.evidence_manifest.v1",
        "task": TASK,
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "repository": "xtjxtj-qwe/ai-animation-3d-film-knowledge-base",
        "baseline_branch": BASELINE_BRANCH,
        "baseline_sha": BASELINE_SHA,
        "delivery_dir": "experiments/Stage36DependencyInstallation/",
        "hash_definition": {
            "algorithm": "SHA-256",
            "input": "exact raw file bytes on disk (no newline/CRLF normalization, no metadata fields)",
            "bytes": "exact file size in bytes from stat",
            "path": "relative to delivery directory, forward-slash separators",
            "self_reference": "EVIDENCE_MANIFEST.json is excluded from the files array because a file cannot contain its own SHA-256; all other files in the delivery directory are listed.",
            "task_commit_sha": "Not self-referenced in files; the task commit SHA and remote branch HEAD are reported in the completion message and verified with git ls-remote after push.",
        },
        "final_status": {
            "INSTALLATION": "PASS",
            "ENVIRONMENT": "PASS",
            "SMOKE_TEST": "PASS",
            "STORAGE_GOVERNANCE": "FAIL",
            "HISTORICAL_PROTECTION": "PASS",
            "STAGE36_WAVE1": "NOT_AUTHORIZED",
            "storage_governance_note": "Final state is below 3.2GB warning with task temp removed, but transient project-root peak 3.699GB exceeded 3.5GB hard limit during the first Remotion compositions attempt; disclosed and remediated in evidence/remotion_cache_cleanup.json and STORAGE_RECHECK.md.",
        },
        "required_reports_present": {r: (r == "EVIDENCE_MANIFEST.json" or (deliv / r).is_file()) for r in REQUIRED_REPORTS},
        "files_included_count": len(files),
        "files_total_bytes": sum(f["bytes"] for f in files),
        "files": files,
    }
    out = deliv / "EVIDENCE_MANIFEST.json"
    out.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "out": str(out), "manifest_bytes": out.stat().st_size,
        "manifest_sha256": sha256_file(out),
        "files_included_count": len(files), "files_total_bytes": manifest["files_total_bytes"],
        "categories": {c: sum(1 for f in files if f["category"] == c) for c in sorted(set(f["category"] for f in files))},
        "required_reports_present": manifest["required_reports_present"],
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()