"""Stage31 Blender same-source geometry check (NOT executed in this stage).

Requires Blender available in PATH. Run:
    blender --background --python scripts/verify_blender.py -- ../data/stage31_visualization_payload.json

This script only reads the payload and reports consistency; it does not modify science fields.
"""
import json
import sys

path = sys.argv[-1]
with open(path, "r", encoding="utf-8") as f:
    p = json.load(f)

n = p["grid"]["width"] * p["grid"]["height"]
checks = {
    "schema": p.get("schema") == "stage31-visualization-payload-v1",
    "elevation_before": len(p["fields"]["elevation_before_m"]) == n,
    "elevation_after": len(p["fields"]["elevation_after_m"]) == n,
    "fs": len(p["fields"]["fs"]) == n,
    "deposit": len(p["fields"]["depositVolume_m3"]) == n,
    "scientific_data_unchanged": p.get("scientific_data_modified_by_display") is False,
}
print(json.dumps({"ok": all(checks.values()), "checks": checks}, indent=2))
if not all(checks.values()):
    raise SystemExit(1)
