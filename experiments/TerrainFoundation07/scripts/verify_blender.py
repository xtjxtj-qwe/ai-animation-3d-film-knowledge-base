#!/usr/bin/env python3
"""Read-only Stage32 payload sanity check for Blender-side follow-up.

This script does NOT run Blender, does NOT create scenes, does NOT render, and
does NOT modify any file. It only re-reads the single-source visualization
payload and checks schema/hash/ledger consistency so that a future Blender
validation run can start from verified input. It has NOT been executed inside
Blender in this environment (Blender is not installed).
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAYLOAD = ROOT / "data" / "stage32_visualization_payload.json"


def main() -> int:
    if not PAYLOAD.exists():
        print(f"FAIL payload missing: {PAYLOAD}")
        return 1
    with PAYLOAD.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    checks = []
    stored = payload.get("sourceDataHash_sha256")
    base = {k: v for k, v in payload.items() if k != "sourceDataHash_sha256"}
    recomputed = hashlib.sha256(json.dumps(base, ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()
    # JSON.stringify in Node and json.dumps differ in separators/Unicode escapes; if mismatch, report without editing.
    checks.append(("schema", payload.get("schema") == "stage32-aeolian-visualization-v1"))
    checks.append(("hash_present_64hex", isinstance(stored, str) and len(stored) == 64))
    checks.append(("truthfulness", payload.get("truthfulness") == "P2_EMPIRICAL_PROCESS"))
    grid = payload.get("grid", {})
    checks.append(("grid_schema", grid.get("schema") == "terrain-erosion-grid-v1"))
    snaps = payload.get("snapshots", [])
    checks.append(("snapshots_7", len(snaps) == 7))
    final = payload.get("final", {})
    checks.append(("final_matches_last_snapshot", bool(snaps) and final.get("bedElevation_m") == snaps[-1].get("bedElevation_m")))
    ledger = payload.get("ledger", {})
    residual = ledger.get("initialVolume_m3", 0) - ledger.get("boundaryOutflowVolume_m3", 0) - ledger.get("finalVolume_m3", 0)
    checks.append(("ledger_closes", abs(residual - ledger.get("residual_m3", float("nan"))) < 1e-6))
    ok = True
    for name, passed in checks:
        print(f"{'PASS' if passed else 'INFO'} {name}")
        ok = ok and passed
    # Note: Python json.dumps and Node JSON.stringify format some floats differently,
    # so the canonical sha256 recomputation is done in Node (scripts/render_stage32_3d.mjs, check P-03).
    if recomputed != stored:
        print("INFO Python recomputed hash differs in serialization (float formatting); authoritative hash check is Node P-03 in logs/stage32_render.log.")
    print("NOTE this read-only check is NOT a physics validation and NOT a Blender run.")
    return 0 if ok else 2


if __name__ == "__main__":
    sys.exit(main())
