"""Entry point: run the drivetrain checks and write the JSON + text reports.

    python experiments/MechanicalDrivetrainAssembly01/validation/run_drivetrain_tests.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

EXP = Path(__file__).resolve().parents[1]
REPO = EXP.parents[1]
if str(REPO) not in sys.path:
    sys.path.insert(0, str(REPO))

from experiments.MechanicalDrivetrainAssembly01.reusable import validate_drivetrain  # noqa: E402


def main() -> int:
    out = validate_drivetrain()
    lines = []
    group = None
    for c in out["checks"]:
        if c["group"] != group:
            group = c["group"]
            lines.append(f"\n[{group}]")
        mark = "PASS" if c["ok"] else "FAIL"
        detail = f"  -> {c['detail']}" if "detail" in c else ""
        lines.append(f"[{mark}] {c['name']}{detail}")
    s = out["summary"]
    lines.append("")
    lines.append(f"SUMMARY: {s['pass']} PASS, {s['fail']} FAIL")
    text = "\n".join(lines).lstrip("\n")

    (EXP / "validation" / "test_results.txt").write_text(text + "\n", encoding="utf-8")
    (EXP / "validation" / "validation_results.json").write_text(
        json.dumps(out, indent=2), encoding="utf-8")
    print(text)
    return 0 if s["fail"] == 0 else 1


if __name__ == "__main__":
    sys.exit(main())