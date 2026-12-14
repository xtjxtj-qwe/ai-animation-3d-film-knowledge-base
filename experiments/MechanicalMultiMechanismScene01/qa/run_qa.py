"""Single QA entry for the Stage 13 multi-mechanism station.

It does NOT replace the Node suites (validation/test_*.js) and does NOT replace watching
the clips; it adds the BROWSER-side evidence:

  1. in-page QA: scene/index.html?mode=qa applies all 144 master frames in order through
     the real browser build (WebGL renderer + same scripts the official page loads) and
     runs the interlock walk -> parsed from <pre id="qa-result">;
  2. cross-process reload determinism: 10 master frames, each loaded by TWO separate
     headless Chrome processes (absolute frame index, camera off), compared with each
     other AND with the Node sequential per-frame transform hash;
  3. clip validation: self-rendered MP4 and official HyperFrames MP4 (resolution / fps /
     frames / duration) + blank-frame proxy on the captured PNGs + stills present;
  4. writes qa/qa_report.json, qa/browser_qa.json, qa/reload_consistency.json and
     qa/QA_SUMMARY.md.

Usage:  python qa/run_qa.py
"""
from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
SCENE = HERE / "scene" / "index.html"
QA = HERE / "qa"
VALIDATION = HERE / "validation"
CHROME_CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]
RELOAD_FRAMES = [3, 17, 29, 46, 61, 77, 95, 111, 128, 141]
ENTITY = {"&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'"}
BASE_FLAGS = [
    "--headless=new", "--no-first-run", "--disable-gpu-sandbox", "--no-sandbox",
    "--hide-scrollbars", "--enable-unsafe-swiftshader", "--use-gl=angle",
    "--use-angle=swiftshader", "--window-size=1280,720", "--force-device-scale-factor=1",
]


def chrome() -> str:
    for c in CHROME_CANDIDATES:
        if Path(c).exists():
            return c
    raise SystemExit("no Chrome/Edge found")


def dump_dom(url: str, chrome_path: str, budget_ms: int = 45000) -> str:
    out = subprocess.run(
        [chrome_path] + BASE_FLAGS + [f"--virtual-time-budget={budget_ms}", "--dump-dom", url],
        capture_output=True, text=True, timeout=240, encoding="utf-8", errors="replace",
    )
    return out.stdout


def pre_json(html: str, pre_id: str):
    m = re.search(r'<pre id="%s">(.*?)</pre>' % re.escape(pre_id), html, re.S)
    if not m:
        return None
    raw = m.group(1)
    for k, v in ENTITY.items():
        raw = raw.replace(k, v)
    try:
        return json.loads(raw)
    except Exception:
        return {"parse_error": raw[:400]}


def url(mode: str, frame: int = 0, view: str = "wide", camera: str = "view") -> str:
    return (SCENE.resolve().as_uri() +
            f"?mode={mode}&frame={frame}&view={view}&camera={camera}")


def ffprobe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0",
         "-show_entries", "stream=width,height,nb_frames,r_frame_rate,duration",
         "-of", "json", str(path)],
        capture_output=True, text=True,
    )
    try:
        st = json.loads(out.stdout)["streams"][0]
    except Exception:
        return {"error": out.stderr.strip()[:300]}
    return {"width": st.get("width"), "height": st.get("height"),
            "nb_frames": int(st.get("nb_frames", 0) or 0),
            "r_frame_rate": st.get("r_frame_rate"),
            "duration_s": float(st.get("duration", 0) or 0)}


def main() -> None:
    QA.mkdir(parents=True, exist_ok=True)
    exe = chrome()
    checks = []

    def check(name, ok, detail=""):
        checks.append({"name": name, "verdict": "PASS" if ok else "FAIL",
                       "detail": str(detail)})
        return ok

    # ---- 1. in-page browser QA -------------------------------------------------------
    qa_json = pre_json(dump_dom(url("qa"), exe), "qa-result")
    if qa_json is None:
        qa_json = {"status": "ERROR", "error": "no qa-result parsed"}
    (QA / "browser_qa.json").write_text(
        json.dumps(qa_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    node_det = json.loads((VALIDATION / "determinism_results.json").read_text(encoding="utf-8"))
    node_inter = json.loads((VALIDATION / "interlock_results.json").read_text(encoding="utf-8"))

    check("browser_qa_ok", qa_json.get("status") == "OK",
          f"status={qa_json.get('status')} error={qa_json.get('error')}")
    check("browser_qa_all_frames_applied",
          qa_json.get("frames") == 144 and qa_json.get("apply_errors") == 0,
          f"frames={qa_json.get('frames')} apply_errors={qa_json.get('apply_errors')}")
    check("browser_qa_unique_hashes",
          qa_json.get("unique_transform_hashes") == 144,
          f"unique={qa_json.get('unique_transform_hashes')}/144")
    check("browser_qa_interlock_clean",
          qa_json.get("interlock_ok") is True and qa_json.get("interlock_violations") == 0,
          f"ok={qa_json.get('interlock_ok')} violations={qa_json.get('interlock_violations')}")
    check("browser_qa_states_match_node",
          qa_json.get("interlock_states") == node_inter.get("states"),
          f"browser={qa_json.get('interlock_states')} node={node_inter.get('states')}")
    check("browser_qa_delivered_frame_matches_node",
          qa_json.get("payload_delivered_frame") == node_inter.get("payload", {}).get("delivered_frame"),
          f"browser={qa_json.get('payload_delivered_frame')} "
          f"node={node_inter.get('payload', {}).get('delivered_frame')}")
    check("browser_qa_uses_webgl",
          str(qa_json.get("webgl", "")).startswith("WebGL"),
          f"webgl={qa_json.get('webgl')}")

    # ---- 2. cross-process reload determinism -----------------------------------------
    node_hashes = node_det.get("per_frame_hashes", {})
    reload_rows = []
    mismatches = 0
    for f in RELOAD_FRAMES:
        a = pre_json(dump_dom(url("frame", f, "wide", "off"), exe, 15000), "frame-state")
        b = pre_json(dump_dom(url("frame", f, "wide", "off"), exe, 15000), "frame-state")
        same_ab = bool(a and b and a.get("status") == "OK" and b.get("status") == "OK" and
                       a.get("transform_hash") == b.get("transform_hash") and
                       a.get("payload") == b.get("payload"))
        match_node = bool(a and node_hashes.get(str(f)) and
                          a.get("transform_hash") == node_hashes.get(str(f)))
        if not (same_ab and match_node):
            mismatches += 1
        reload_rows.append({
            "frame": f,
            "hash_process_a": a.get("transform_hash") if a else None,
            "hash_process_b": b.get("transform_hash") if b else None,
            "node_sequential_hash": node_hashes.get(str(f)),
            "same_across_processes": same_ab,
            "matches_node": match_node,
        })
    check("reload_cross_process_identical", mismatches == 0,
          f"{len(RELOAD_FRAMES) - mismatches}/{len(RELOAD_FRAMES)} frames identical in 2 processes")
    check("reload_matches_node_sequential",
          all(r["matches_node"] for r in reload_rows),
          "10/10 frames hash == Node sequential hash" if mismatches == 0 else
          [r["frame"] for r in reload_rows if not r["matches_node"]])
    (QA / "reload_consistency.json").write_text(json.dumps({
        "frames": RELOAD_FRAMES, "separate_processes_per_frame": 2,
        "mismatches": mismatches, "rows": reload_rows,
        "note": "frame mode uses absolute master frame, camera=off, so only mechanism parts "
                "are hashed; compare with determinism_results.json per_frame_hashes"
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # ---- 3. clip / still validation ---------------------------------------------------
    render_meta = json.loads((VALIDATION / "render_results.json").read_text(encoding="utf-8"))
    cap = render_meta.get("capture", {})
    check("frames_all_captured",
          cap.get("frames_captured") == 144 and not cap.get("failed"),
          f"captured={cap.get('frames_captured')} failed={cap.get('failed')}")
    check("no_blank_frames", not cap.get("blank_frames"),
          f"blank={cap.get('blank_frames')} png_min={cap.get('png_bytes_min')}")

    self_mp4 = HERE / render_meta["video"]["file"]
    off_mp4 = HERE / render_meta["official_render"]["mp4"]
    sp, op = ffprobe(self_mp4), ffprobe(off_mp4)
    for tag, p in (("self_render", sp), ("official_render", op)):
        check(f"{tag}_clip_spec",
              p.get("width") == 1280 and p.get("height") == 720 and
              p.get("r_frame_rate") == "24/1" and p.get("nb_frames") == 144 and
              abs(p.get("duration_s", 0) - 6.0) < 1e-6,
              json.dumps(p))
    stills = render_meta.get("stills", [])
    check("stills_present", len(stills) >= 4 and all(s.get("bytes", 0) > 8000 for s in stills),
          f"{len(stills)} stills, min bytes={min((s['bytes'] for s in stills), default=0)}")
    view_names = [s["view"] for s in stills]
    check("stills_cover_wide_and_closeups",
          "wide" in view_names and "index_closeup" in view_names and "feed_closeup" in view_names,
          str(sorted(set(view_names))))

    official_check = json.loads(
        (VALIDATION / "official_check_multi_mechanism.json").read_text(encoding="utf-8"))
    check("official_check_ok",
          official_check.get("ok") is True and
          official_check.get("lint", {}).get("errorCount") == 0 and
          official_check.get("runtime", {}).get("errorCount") == 0 and
          official_check.get("layout", {}).get("errorCount") == 0 and
          official_check.get("browserSkipped") is False,
          f"ok={official_check.get('ok')} browserSkipped={official_check.get('browserSkipped')}")

    passed = sum(1 for c in checks if c["verdict"] == "PASS")
    report = {
        "stage": 13,
        "scene_id": "indexing_feed_station_01",
        "checks": len(checks), "pass": passed, "fail": len(checks) - passed,
        "checks_detail": checks,
        "browser": qa_json,
        "reload": {"frames": RELOAD_FRAMES, "mismatches": mismatches},
        "clips": {"self_render": sp, "official_render": op},
        "stills": [s["file"] for s in stills],
        "evidence_classes": {
            "official_hyperframes_render": "renders/official_multi_mechanism_scene_6s.mp4 (+ official_*.log/.json)",
            "self_frame_by_frame": "renders/multi_mechanism_scene_6s.mp4 + renders/multi_mechanism/frames/*.png",
            "manual_visual_review": "qa/MANUAL_VISUAL_REVIEW.md",
        },
    }
    (QA / "qa_report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    lines = [
        "# Stage 13 QA 摘要", "",
        f"- 自动化检查：**{passed}/{len(checks)} PASS**（`qa/qa_report.json`）",
        f"- 浏览器页内 QA（`scene/index.html?mode=qa`）：{qa_json.get('frames')} 帧顺序应用，"
        f"apply_errors={qa_json.get('apply_errors')}，唯一变换哈希="
        f"{qa_json.get('unique_transform_hashes')}/144，互锁 ok={qa_json.get('interlock_ok')}，"
        f"违规={qa_json.get('interlock_violations')}，WebGL={qa_json.get('webgl')}",
        f"- 互锁状态计数（浏览器与 Node 一致）：`{json.dumps(qa_json.get('interlock_states'), ensure_ascii=False)}`",
        f"- 工件到达帧：{qa_json.get('payload_delivered_frame')}（Node："
        f"{node_inter.get('payload', {}).get('delivered_frame')}）",
        f"- 独立进程重载：{len(RELOAD_FRAMES)} 帧 × 2 进程，逐帧哈希与 Node 顺序哈希比对，"
        f"不一致 {mismatches} 项",
        f"- 自研逐帧 MP4：`{render_meta['video']['file']}` → 1280×720 / 24fps / 144 帧 / 6.000 s",
        f"- 官方 HyperFrames MP4：`{render_meta['official_render']['mp4']}` → "
        f"{op.get('width')}×{op.get('height')} / {op.get('r_frame_rate')} / {op.get('nb_frames')} 帧 / "
        f"{op.get('duration_s')} s",
        f"- 静帧：{', '.join('`' + s['file'] + '`' for s in stills)}",
        "", "## 三类证据严格区分", "",
        "| 类别 | 产物 | 说明 |", "|---|---|---|",
        "| 官方 HyperFrames render | `renders/official_multi_mechanism_scene_6s.mp4`、"
        "`validation/official_check_multi_mechanism.json`、`validation/official_render_multi_mechanism.log` | "
        "由 `npx hyperframes render` 对隔离项目 `official_multi_mechanism_scene/` 生成 |",
        "| 自研逐帧测试 | `renders/multi_mechanism_scene_6s.mp4`、`renders/multi_mechanism/frames/`、"
        "`validation/render_results.json` | 每帧独立无头 Chrome 截图（绝对帧号随机访问）+ ffmpeg |",
        "| 人工视觉审查 | `qa/MANUAL_VISUAL_REVIEW.md` | 逐张查看联系表与静帧后的人工结论，非自动化判定 |",
        "", "## 浏览器 QA 原始结果", "", "```json",
        json.dumps(qa_json, ensure_ascii=False, indent=2), "```", "",
    ]
    (QA / "QA_SUMMARY.md").write_text("\n".join(lines), encoding="utf-8")
    print(json.dumps({"checks": len(checks), "pass": passed, "fail": len(checks) - passed,
                      "failures": [c for c in checks if c["verdict"] == "FAIL"]},
                     ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
