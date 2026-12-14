"""Drive headless Chrome for Stage-11 3D validation.

Outputs:
  validation/3d_determinism_results.json   (in-browser 11 checks)
  validation/independent_process_results.json (10 frames x 2 fresh processes)
  renders/views/{front,side,iso}_frame0048.png
  renders/frames/frame_0000..0143.png      (absolute frame rendering)
"""
from __future__ import annotations

import html
import json
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[2]
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
PAGE = (HERE / "src" / "index.html").as_uri()
BASE_FLAGS = ["--headless=new", "--no-first-run", "--no-default-browser-check",
              "--hide-scrollbars", "--force-device-scale-factor=1",
              "--window-size=1280,720"]


def dump_dom(query: str, budget: int = 6000, timeout: int = 120) -> str:
    cmd = [str(CHROME)] + BASE_FLAGS + [f"--virtual-time-budget={budget}",
                                        "--dump-dom", PAGE + query]
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    return out.stdout or ""


def extract_pre(dom: str, pre_id: str) -> dict | None:
    m = re.search(r'<pre id="' + re.escape(pre_id) + r'">(.*?)</pre>', dom, re.S)
    if not m:
        return None
    raw = html.unescape(m.group(1)).strip()
    if not raw or raw == "pending":
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


def screenshot(query: str, out_path: Path, budget: int = 1400) -> bool:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [str(CHROME)] + BASE_FLAGS + [
        f"--virtual-time-budget={budget}", f"--screenshot={out_path}", PAGE + query]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    return out_path.exists() and out_path.stat().st_size > 10000 and r.returncode == 0


def step_in_browser() -> dict:
    dom = dump_dom("?mode=test", budget=8000)
    data = extract_pre(dom, "qa-result")
    if not data or "total" not in data:
        raise RuntimeError("browser test produced no result: " + dom[:500])
    out = HERE / "validation" / "3d_determinism_results.json"
    out.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return {"total": data["total"], "pass": data["pass"], "fail": data["fail"],
            "out": str(out.relative_to(ROOT))}


def step_independent_processes(frames: list[int]) -> dict:
    rows = []
    for f in frames:
        hashes = []
        for rep in range(2):
            dom = dump_dom(f"?frame={f}", budget=2000)
            data = extract_pre(dom, "frame-state")
            hashes.append(data.get("transform_hash") if data else None)
        rows.append({"frame": f, "process_hashes": hashes,
                     "identical": hashes[0] is not None and hashes[0] == hashes[1]})
    ok = sum(1 for r in rows if r["identical"])
    out = HERE / "validation" / "independent_process_results.json"
    out.write_text(json.dumps({"frames": len(frames), "identical": ok, "rows": rows},
                              indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return {"frames": len(frames), "identical": ok,
            "out": str(out.relative_to(ROOT))}


def step_views() -> dict:
    out = {}
    for view in ("front", "side", "iso"):
        p = HERE / "renders" / "views" / f"{view}_frame0048.png"
        out[view] = screenshot(f"?frame=48&view={view}", p)
    return out


def step_render_frames(total: int = 144) -> dict:
    ok = 0
    for i in range(total):
        p = HERE / "renders" / "frames" / f"frame_{i:04d}.png"
        if p.exists() and p.stat().st_size > 10000:
            ok += 1
            continue
        if screenshot(f"?frame={i}&view=iso", p, budget=900):
            ok += 1
        if i % 24 == 0:
            print(f"render {i}/{total}", flush=True)
    return {"rendered": ok, "total": total}


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"
    result = {}
    if mode in ("all", "tests"):
        t0 = time.time()
        result["browser_tests"] = step_in_browser()
        result["browser_tests"]["seconds"] = round(time.time() - t0, 1)
    if mode in ("all", "tests"):
        t0 = time.time()
        picks = [0, 7, 14, 21, 28, 42, 56, 70, 84, 112]
        result["independent_processes"] = step_independent_processes(picks)
        result["independent_processes"]["seconds"] = round(time.time() - t0, 1)
    if mode in ("all", "views"):
        result["views"] = step_views()
    if mode in ("all", "render"):
        t0 = time.time()
        result["frames"] = step_render_frames()
        result["frames"]["seconds"] = round(time.time() - t0, 1)
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
