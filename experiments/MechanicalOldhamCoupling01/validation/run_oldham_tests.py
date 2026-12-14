"""Test entry point for the Oldham coupling.

    python validation/run_oldham_tests.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

EXP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(EXP.parents[1]))

from experiments.MechanicalOldhamCoupling01.reusable.oldham_validation import validate_oldham  # noqa: E402

OUT = EXP / "validation"


def main() -> int:
    result = validate_oldham()
    lines = []
    for entry in result["checks"]:
        mark = "PASS" if entry["ok"] else "FAIL"
        detail = f" detail={entry['detail']}" if "detail" in entry else ""
        lines.append(f"{mark} [{entry['group']}] {entry['name']}{detail}")
    s = result["summary"]
    lines.append(f"SUMMARY: {s['pass']} PASS, {s['fail']} FAIL")
    (OUT / "test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (OUT / "validation_results.json").write_text(
        json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print("\n".join(lines))
    return 0 if s["fail"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())