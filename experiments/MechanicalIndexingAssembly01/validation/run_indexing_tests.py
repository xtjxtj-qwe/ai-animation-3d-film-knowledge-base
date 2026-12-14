"""Run the assembly checks and persist the evidence."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "reusable"))

from reusable import validate_assembly  # noqa: E402


def main() -> int:
    result = validate_assembly()
    out_json = ROOT / "validation" / "indexing_assembly_validation_results.json"
    out_txt = ROOT / "validation" / "indexing_assembly_test_results.txt"
    out_json.write_text(json.dumps(result, indent=2), encoding="utf-8")
    lines = []
    for c in result["checks"]:
        status = "PASS" if c["pass"] else "FAIL"
        detail = "" if c["detail"] is None else f" detail={c['detail']}"
        lines.append(f"{status} [{c['group']}] {c['name']}{detail}")
    s = result["summary"]
    lines.append(f"SUMMARY: {s['pass']} PASS, {s['fail']} FAIL")
    out_txt.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0 if s["fail"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
