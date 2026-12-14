"""Test entry point: run from the experiment directory.

    python validation/run_double_universal_joint_tests.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

EXP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(EXP.parents[1]))

from experiments.MechanicalDoubleUniversalJoint01.reusable.double_universal_validation import (  # noqa: E402
    validate_double_universal_joint,
)

OUT_DIR = EXP / "validation"


def main() -> int:
    result = validate_double_universal_joint()
    lines = []
    for entry in result["checks"]:
        mark = "PASS" if entry["ok"] else "FAIL"
        detail = f" detail={entry['detail']}" if "detail" in entry else ""
        lines.append(f"{mark} [{entry['group']}] {entry['name']}{detail}")
    s = result["summary"]
    lines.append(f"SUMMARY: {s['pass']} PASS, {s['fail']} FAIL")

    (OUT_DIR / "test_results.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    (OUT_DIR / "validation_results.json").write_text(
        json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print("\n".join(lines))
    return 0 if s["fail"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())