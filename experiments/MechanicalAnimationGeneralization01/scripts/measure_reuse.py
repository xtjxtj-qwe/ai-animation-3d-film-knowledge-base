"""Measure code reuse across mechanisms for the Stage-12 template.

Counting rules (kept deliberately mechanical so the number can be re-derived):

  SHARED  - files loaded by EVERY mechanism scene and containing no mechanism branch.
            `template/universal_frame_driver.js` is a 9-line re-export pointer to
            `src/universal_frame_driver.js`; it is counted but reported separately so the
            pointer cannot be mistaken for a second implementation.
  SPECIFIC- files that only one mechanism needs (its geometry + manifest), plus (in the
            end-to-end view) its frame-export script.

  ratio = shared / (shared + specific)

Blank lines and comment-only lines are counted (they are part of the delivered code);
the same rule is applied to both sides, so the ratio is comparable.

Usage: python scripts/measure_reuse.py
"""
from __future__ import annotations

import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]

SHARED = [
    "src/universal_frame_driver.js",
    "template/coordinate_adapter.js",
    "template/scene_object_registry.js",
    "template/camera_controller.js",
    "template/timeline_controller.js",
    "template/mechanism_registry.js",
    "template/mechanism_scene_factory.js",
    "template/hud_renderer.js",
    "template/qa_runner.js",
    "scene/index.html",
]
POINTER = ["template/universal_frame_driver.js"]
# scene/scene_manifest.js is generated (scripts/build_scene_manifest.mjs) and contains no
# logic; it is excluded from the ratio and reported as generated metadata instead.

MECHANISMS = {
    "geneva_external_4slot": {
        "specific": ["template/mechanisms/geneva_external_4slot/geometry.js",
                     "template/mechanisms/geneva_external_4slot/manifest.js"],
        "export": ["scripts/export_geneva_frames.py"],
        "data": ["scene/geneva_data.js"],
    },
    "slider_crank_inline": {
        "specific": ["template/mechanisms/slider_crank_inline/geometry.js",
                     "template/mechanisms/slider_crank_inline/manifest.js"],
        "export": ["scripts/export_slider_frames.py"],
        "data": ["scene/slider_data.js"],
    },
}


def lines(rel: str) -> int:
    p = HERE / rel
    if not p.exists():
        raise SystemExit(f"missing counted file: {rel}")
    return len(p.read_bytes().decode("utf-8").splitlines())


def strip_comments(text: str) -> str:
    """Drop /* ... */, HTML <!-- ... --> and // line comments before the branch scan."""
    text = re.sub(r"/\*[\s\S]*?\*/", "", text)
    text = re.sub(r"<!--[\s\S]*?-->", "", text)
    text = re.sub(r"(?m)^\s*//.*$", "", text)
    text = re.sub(r"\s//[^\n]*", "", text)
    return text


def has_mechanism_branch(rel: str) -> bool:
    """Shared CODE must never mention a concrete mechanism id (comments may cite history)."""
    text = strip_comments((HERE / rel).read_text(encoding="utf-8"))
    return bool(re.search(r"geneva|slider[_-]?crank", text, re.I))


def main() -> None:
    shared = {f: lines(f) for f in SHARED}
    pointer = {f: lines(f) for f in POINTER}
    shared_total = sum(shared.values()) + sum(pointer.values())

    pointer_is_shim = (HERE / POINTER[0]).read_text(encoding="utf-8").strip().count("\n") <= 10
    branched = [f for f in SHARED if has_mechanism_branch(f)]

    report = {
        "counting_rule": "ratio = shared / (shared + mechanism_specific); comment/blank lines included",
        "shared": shared,
        "shared_pointer": pointer,
        "shared_total_lines": shared_total,
        "pointer_is_reexport_only": pointer_is_shim,
        "shared_files_mentioning_a_mechanism": branched,
        "mechanisms": {},
    }

    for mid, spec in MECHANISMS.items():
        spec_lines = {f: lines(f) for f in spec["specific"]}
        exp_lines = {f: lines(f) for f in spec["export"]}
        runtime_denom = shared_total + sum(spec_lines.values())
        e2e_denom = runtime_denom + sum(exp_lines.values())
        report["mechanisms"][mid] = {
            "specific": spec_lines,
            "specific_total_lines": sum(spec_lines.values()),
            "export": exp_lines,
            "export_total_lines": sum(exp_lines.values()),
            "runtime_shared_ratio": round(shared_total / runtime_denom, 4),
            "end_to_end_shared_ratio": round(shared_total / e2e_denom, 4),
            "data_files": {f: (HERE / f).stat().st_size for f in spec["data"]},
        }

    out = HERE / "validation" / "reuse_metrics.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items()
                      if k not in ("shared", "mechanisms")}, ensure_ascii=False))
    for mid, m in report["mechanisms"].items():
        print(f"{mid}: shared {shared_total} / specific {m['specific_total_lines']} "
              f"-> runtime {m['runtime_shared_ratio']:.1%}; "
              f"+export {m['export_total_lines']} -> e2e {m['end_to_end_shared_ratio']:.1%}")


if __name__ == "__main__":
    main()
