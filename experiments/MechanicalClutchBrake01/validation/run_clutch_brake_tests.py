"""Run the clutch/brake validation and write the result files.

    python validation/run_clutch_brake_tests.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
EXP = HERE.parent
REPO = EXP.parents[1]
sys.path.insert(0, str(REPO))

from experiments.MechanicalClutchBrake01.reusable.clutch_brake_validation import (  # noqa: E402
    validate_clutch_brake,
)


def main() -> int:
    result = validate_clutch_brake()
    lines = []
    for item in result["checks"]:
        status = "PASS" if item["ok"] else "FAIL"
        detail = ""
        if "detail" in item:
            detail = f"  -> {item['detail']}"
        lines.append(f"[{status}] [{item['group']}] {item['name']}{detail}")
    summary = result["summary"]
    lines.append("")
    lines.append(f"SUMMARY: {summary['pass']} PASS, {summary['fail']} FAIL")
    text = "\n".join(lines)

    (EXP / "validation" / "test_results.txt").write_text(text + "\n", encoding="utf-8")
    (EXP / "validation" / "validation_results.json").write_text(
        json.dumps(result, indent=2), encoding="utf-8")
    print(text)
    return 0 if summary["fail"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())