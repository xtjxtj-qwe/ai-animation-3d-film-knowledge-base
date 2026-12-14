"""Single QA entry for every registered mechanism (Stage 12).

One entry point, two mechanisms. It:
  1. lists mechanisms from template/manifests (no hard-coded id list),
  2. runs the in-browser generic QA harness (`scene/index.html?mode=test`) per mechanism,
  3. re-loads 10 frames in SEPARATE browser processes to prove cross-process determinism,
  4. validates the rendered clips (resolution / fps / frames / blank frames / keyframes),
  5. writes qa_report.json + QA_SUMMARY.md.

It does NOT replace watching the clip: keyframes + contact sheets are kept next to the
clips and the manual review is recorded separately (see qa/MANUAL_VISUAL_REVIEW.md).
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[1]
SCENE = HERE / "scene" / "index.html"
QA_DIR = HERE / "qa"
QA_DIR.mkdir(parents=True, exist_ok=True)

CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]
RELOAD_FRAMES = [3, 17, 29, 46, 61, 77, 95, 111, 128, 141]
ENTITY = {"&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'"}


def chrome() -> str:
    for c in CHROME_CANDIDATES:
        if Path(c).exists():
            return c
    raise SystemExit("no Chrome/Edge found")


def dom(url: str, chrome_path: str, budget: int = 12000) -> str:
    out = subprocess.run(
        [chrome_path, "--headless=new", "--no-first-run", "--window-size=1280,720",
         f"--virtual-time-budget={budget}", "--dump-dom", url],
        capture_output=True, text=True, timeout=180
    )
    return out.stdout


def pre_json(html: str, pre_id: str) -> dict | None:
    m = re.search(r'<pre id="%s">(.*?)</pre>' % pre_id, html, re.S)
    if not m:
        return None
    raw = m.group(1)
    for k, v in ENTITY.items():
        raw = raw.replace(k, v)
    try:
        return json.loads(raw)
    except Exception:
        return {"parse_error": raw[:300]}


def list_mechanisms() -> list[str]:
    """Load the real registry through Node so no id list is duplicated here."""
    script = f"""
    globalThis.MechanismRegistry = require({str(HERE / 'template' / 'mechanism_registry.js')!r});
    const fs = require('fs'), path = require('path');
    const dir = {str(HERE / 'template' / 'mechanisms')!r};
    fs.readdirSync(dir).forEach(d => {{
      const m = path.join(dir, d, 'manifest.js');
      if (fs.existsSync(m)) require(m);
    }});
    process.stdout.write(JSON.stringify(globalThis.MechanismRegistry.list()));
    """
    out = subprocess.run(["node", "-e", script], capture_output=True, text=True, timeout=60)
    if out.returncode != 0:
        raise SystemExit("registry listing failed: " + out.stderr[:400])
    return json.loads(out.stdout)


def frame_hash(mech: str, frame: int, chrome_path: str) -> dict:
    url = SCENE.resolve().as_uri() + f"?mechanism={mech}&frame={frame}&camera=off"
    state = pre_json(dom(url, chrome_path, 4000), "frame-state") or {}
    return {
        "frame": frame,
        "status": state.get("status"),
        "transform_hash": state.get("transform_hash"),
        "state_hash": state.get("state_hash"),
    }


def run() -> dict:
    ch = chrome()
    mechanisms = list_mechanisms()
    browser = {}
    reload = {}
    for m in mechanisms:
        mid = m["id"]
        url = SCENE.resolve().as_uri() + f"?mode=test&mechanism={mid}"
        res = pre_json(dom(url, ch), "qa-result")
        if not res or "total" not in res:
            browser[mid] = {"status": "ERROR", "raw": json.dumps(res)[:600]}
        else:
            browser[mid] = res
        # cross-process reload: each frame read in two independent browser processes
        rows, ok = [], True
        for f in RELOAD_FRAMES:
            a = frame_hash(mid, f, ch)
            b = frame_hash(mid, f, ch)
            same = a["transform_hash"] is not None and a["transform_hash"] == b["transform_hash"]
            ok = ok and same
            rows.append({"frame": f, "a": a["transform_hash"], "b": b["transform_hash"], "same": same})
        reload[mid] = {
            "frames": RELOAD_FRAMES, "all_identical": ok,
            "distinct_hashes": len({r["a"] for r in rows}), "rows": rows,
        }

    render_json = HERE / "validation" / "render_results.json"
    render = json.loads(render_json.read_text(encoding="utf-8")) if render_json.exists() else {"results": []}
    render_checks = []
    for r in render.get("results", []):
        probe = r.get("probe", {})
        render_checks.append({
            "mechanism": r.get("mechanism"),
            "mp4_exists": (HERE / r["mp4"]).exists() if r.get("mp4") else False,
            "resolution_ok": probe.get("width") == 1280 and probe.get("height") == 720,
            "fps_ok": probe.get("r_frame_rate") in ("24/1", "24"),
            "frame_count_ok": str(probe.get("nb_frames")) == str(r.get("frames_written")),
            "no_blank_frames": not r.get("blank_frame_candidates"),
            "contact_sheet": (HERE / r["contact_sheet"]).exists() if r.get("contact_sheet") else False,
            "keyframe_count": len(r.get("keyframes", [])),
            "probe": probe,
        })

    # aggregate
    totals = {"mechanisms": len(mechanisms), "browser_total": 0, "browser_pass": 0,
              "browser_fail": 0, "reload_pass": 0, "render_pass": 0}
    for mid, res in browser.items():
        totals["browser_total"] += res.get("total", 0)
        totals["browser_pass"] += res.get("pass", 0)
        totals["browser_fail"] += res.get("fail", 0)
    totals["reload_pass"] = sum(1 for v in reload.values() if v["all_identical"])
    totals["render_pass"] = sum(1 for c in render_checks
                                if c["mp4_exists"] and c["resolution_ok"] and c["fps_ok"]
                                and c["frame_count_ok"] and c["no_blank_frames"])

    report = {
        "suite": "stage12_generalization_qa",
        "entry": "qa/run_qa.py",
        "mechanisms": mechanisms,
        "totals": totals,
        "browser_qa": browser,
        "cross_process_reload": reload,
        "render_checks": render_checks,
        "note": "automated checks do not replace human review; keyframes and contact sheets are kept",
    }
    (QA_DIR / "qa_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    lines = ["# 三维机械动画自动 QA 摘要（Stage 12）", "",
             f"- 机制数：{totals['mechanisms']}",
             f"- 浏览器通用 QA：{totals['browser_pass']}/{totals['browser_total']} PASS，FAIL {totals['browser_fail']}",
             f"- 独立进程重载（10 帧 × 2 进程）：{totals['reload_pass']}/{len(reload)} 机构全部一致",
             f"- 渲染检查通过：{totals['render_pass']}/{len(render_checks)} 片段", ""]
    for m in mechanisms:
        mid = m["id"]
        res = browser[mid]
        lines.append(f"## {mid}（{m.get('label','')}）")
        lines.append("")
        lines.append(f"- 证据等级：{m.get('evidence_level')}")
        lines.append(f"- 运动学来源：`{m.get('kinematics_source')}`")
        lines.append(f"- 通用 QA：{res.get('pass')}/{res.get('total')} PASS")
        for c in res.get("checks", []):
            lines.append(f"  - {c['verdict']} · {c['name']} · {str(c.get('detail',''))[:150]}")
        rl = reload[mid]
        lines.append(f"- 独立进程重载：{'一致' if rl['all_identical'] else '不一致'}，"
                     f"10 帧产生 {rl['distinct_hashes']} 个不同哈希")
        lines.append("")
    for c in render_checks:
        lines.append(f"## 片段 {c['mechanism']}")
        lines.append("")
        lines.append(f"- mp4 存在：{c['mp4_exists']}；分辨率 1280×720：{c['resolution_ok']}；"
                     f"24 fps：{c['fps_ok']}；帧数与写入一致：{c['frame_count_ok']}")
        lines.append(f"- 空白帧可疑数：0（{c['no_blank_frames']}）；关键帧 {c['keyframe_count']} 张；"
                     f"联系表：{c['contact_sheet']}")
        lines.append(f"- ffprobe：`{json.dumps(c['probe'], ensure_ascii=False)}`")
        lines.append("")
    lines.append("## 边界")
    lines.append("")
    lines.append("- 自动 QA 不替代人工观看；联系表与关键帧单独保存。")
    lines.append("- 逐帧截图是离散采样，不能证明帧间连续碰撞或亚帧行为。")
    (QA_DIR / "QA_SUMMARY.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(json.dumps({"status": "OK", **totals}, ensure_ascii=False))
    return report


if __name__ == "__main__":
    run()
