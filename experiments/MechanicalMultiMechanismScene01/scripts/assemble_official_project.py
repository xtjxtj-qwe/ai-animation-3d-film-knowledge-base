"""Assemble an isolated official-HyperFrames project for the Stage 13 station.

Same pattern as Stage 12 `scripts/assemble_official_project.py`, now for a scene that
contains TWO mechanism instances plus one payload: the official CLI serves a project
directory, so every asset the page loads is copied at build time into
`official_multi_mechanism_scene/assets/` and a SHA-256 manifest records byte-identity with
the canonical sources (which are never modified or duplicated in place).

The copied page is deliberately isolated: nothing is loaded from outside the project root.
It implements the HyperFrames runtime contract (`window.__hf.buildReady` + `hf-seek`) and
poses the station from an ABSOLUTE master frame computed as round(seconds * fps) - the
same absolute, data-only pipeline the Node suites verify, never a rAF playback loop.

Usage:
  python scripts/assemble_official_project.py
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]          # experiments/MechanicalMultiMechanismScene01
EXP = HERE.parent                                   # experiments
S12 = EXP / "MechanicalAnimationGeneralization01"
THREE = EXP / "Mechanical3DRenderingHyperFrames01" / "src" / "three.min.js"
OUT = HERE / "official_multi_mechanism_scene"

SHARED = [
    ("three.min.js", THREE),
    ("template/coordinate_adapter.js", S12 / "template" / "coordinate_adapter.js"),
    ("template/scene_object_registry.js", S12 / "template" / "scene_object_registry.js"),
    ("template/mechanism_registry.js", S12 / "template" / "mechanism_registry.js"),
    ("template/timeline_controller.js", S12 / "template" / "timeline_controller.js"),
    ("template/camera_controller.js", S12 / "template" / "camera_controller.js"),
    ("template/hud_renderer.js", S12 / "template" / "hud_renderer.js"),
    ("mechanisms/geneva_external_4slot/geometry.js",
     S12 / "template" / "mechanisms" / "geneva_external_4slot" / "geometry.js"),
    ("mechanisms/geneva_external_4slot/manifest.js",
     S12 / "template" / "mechanisms" / "geneva_external_4slot" / "manifest.js"),
    ("mechanisms/slider_crank_inline/geometry.js",
     S12 / "template" / "mechanisms" / "slider_crank_inline" / "geometry.js"),
    ("mechanisms/slider_crank_inline/manifest.js",
     S12 / "template" / "mechanisms" / "slider_crank_inline" / "manifest.js"),
    ("scene/geneva_data.js", S12 / "scene" / "geneva_data.js"),
    ("scene/feeder_data.js", HERE / "scene" / "feeder_data.js"),
    ("stage13/scene_config.js", HERE / "config" / "scene_config.js"),
    ("stage13/scene_namespace.js", HERE / "src" / "scene_namespace.js"),
    ("stage13/mechanism_instance_registry.js", HERE / "src" / "mechanism_instance_registry.js"),
    ("stage13/master_timeline.js", HERE / "src" / "master_timeline.js"),
    ("stage13/payload_carrier.js", HERE / "src" / "payload_carrier.js"),
    ("stage13/process_interlock.js", HERE / "src" / "process_interlock.js"),
    ("stage13/multi_mechanism_frame_driver.js", HERE / "src" / "multi_mechanism_frame_driver.js"),
    ("stage13/multi_mechanism_scene_manager.js", HERE / "src" / "multi_mechanism_scene_manager.js"),
    ("stage13/multi_mechanism_scene_factory.js",
     HERE / "template" / "multi_mechanism_scene_factory.js"),
]

LOAD_ORDER = [
    "assets/three.min.js",
    "assets/template/coordinate_adapter.js",
    "assets/template/scene_object_registry.js",
    "assets/template/mechanism_registry.js",
    "assets/template/timeline_controller.js",
    "assets/template/camera_controller.js",
    "assets/template/hud_renderer.js",
    "assets/mechanisms/geneva_external_4slot/geometry.js",
    "assets/mechanisms/geneva_external_4slot/manifest.js",
    "assets/mechanisms/slider_crank_inline/geometry.js",
    "assets/mechanisms/slider_crank_inline/manifest.js",
    "assets/scene/geneva_data.js",
    "assets/scene/feeder_data.js",
    "assets/stage13/scene_config.js",
    "assets/stage13/scene_namespace.js",
    "assets/stage13/mechanism_instance_registry.js",
    "assets/stage13/master_timeline.js",
    "assets/stage13/payload_carrier.js",
    "assets/stage13/process_interlock.js",
    "assets/stage13/multi_mechanism_frame_driver.js",
    "assets/stage13/multi_mechanism_scene_manager.js",
    "assets/stage13/multi_mechanism_scene_factory.js",
]

HTML = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>Stage 13 · Official HyperFrames · 多机构同场景（分度 + 送料）</title>
<style>
  html, body {{ margin:0; width:1280px; height:720px; overflow:hidden; background:#0b1020; }}
  canvas {{ display:block; }}
  .hud {{ position:absolute; color:#dbe7ff; font:12px/1.5 Consolas,Menlo,monospace;
         background:rgba(8,14,28,.78); padding:8px 12px; border:1px solid #2a3d5c; border-radius:6px; }}
  #tag {{ top:12px; left:12px; color:#6ee7d6; }}
  #st  {{ top:12px; right:12px; min-width:250px; }}
  #legend {{ bottom:12px; left:12px; color:#9fb4d0; }}
  .sw {{ display:inline-block; width:11px; height:11px; margin-right:5px; vertical-align:-1px; border-radius:2px; }}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{duration}"
     data-width="1280" data-height="720" data-fps="{fps}" data-no-timeline>
  <canvas id="stage" width="1280" height="720"></canvas>
  <div id="tag" class="hud">OFFICIAL HyperFrames · 多机构同场景 · 分度机构 + 送料机构 · 同一 Scene / 同一主时间轴</div>
  <div id="st" class="hud">loading</div>
  <div id="legend" class="hud">
    <span class="sw" style="background:#ff8a3d"></span>曲柄
    <span class="sw" style="background:#ffd23f"></span>销/驱动销
    <span class="sw" style="background:#3fd0c9"></span>槽轮/滑块
    <span class="sw" style="background:#8ea8ff"></span>连杆
    <span class="sw" style="background:#f2f4ff"></span>工件
    <span class="sw" style="background:#26303f"></span>机架
  </div>
</div>

{script_tags}
<script>
(function () {{
  'use strict';
  var ctx = window.MultiMechanismSceneFactory.build({{
    canvas: document.getElementById('stage'), view: 'wide'
  }});
  var mgr = ctx.manager;
  var cfg = ctx.config;
  var total = mgr.timeline.total_frames;
  var fps = mgr.timeline.fps;
  var lastFrame = -1;

  function poseAt(seconds) {{
    var frame = Math.max(0, Math.min(total - 1, Math.round(seconds * fps)));
    if (frame === lastFrame) return frame;
    lastFrame = frame;
    var r = mgr.applyMasterFrame(frame, {{ view: 'wide', cameraMode: 'view' }});
    mgr.driver.render();
    var st = r.state;
    var idx = st.instances[cfg.process.indexer_instance];
    var fed = st.instances[cfg.process.feeder_instance];
    var proc = mgr.interlock.facts(frame);
    var p = st.payload;
    document.getElementById('st').innerHTML =
      'master ' + String(frame).padStart(3, '0') + '/' + total +
      '  t=' + (frame / fps).toFixed(3) + 's<br>' +
      'IDX data ' + idx.data_frame + '  phase ' + idx.phase + '<br>' +
      'FEED data ' + fed.data_frame + '  x=' + proc.slider_x.toFixed(4) + ' m<br>' +
      'pusher clearance ' + (proc.clearance * 1000).toFixed(1) + ' mm<br>' +
      'payload ' + p.mode + '  x=' + p.position[0].toFixed(4) + ' m';
    return frame;
  }}

  window.__stage13 = {{
    scene_id: cfg.scene_id,
    poseAt: poseAt,
    stateAt: function (seconds) {{
      var frame = poseAt(seconds);
      var snap = mgr.driver.snapshot();
      return {{ frame: frame, transform_hash: mgr.driver.hash(snap.parts),
                payload: snap.payload, camera: snap.camera }};
    }},
    describe: function () {{ return mgr.describe(); }},
    duration: total / fps
  }};

  // Official runtime contract: build readiness promise + hf-seek handler.
  window.__hf = window.__hf || {{}};
  window.__hf.buildReady = Promise.resolve().then(function () {{
    poseAt(0);
    ctx.renderer.getContext().finish();
    return true;
  }});
  window.addEventListener('hf-seek', function (event) {{
    var t = (event.detail && typeof event.detail.time === 'number') ? event.detail.time
          : (event.detail && typeof event.detail.seconds === 'number' ? event.detail.seconds : 0);
    var work = new Promise(function (resolve) {{
      poseAt(t);
      ctx.renderer.getContext().finish();
      resolve();
    }});
    if (event.detail && typeof event.detail.waitUntil === 'function') event.detail.waitUntil(work);
  }});
}})();
</script>
</body>
</html>
"""


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    h.update(path.read_bytes())
    return h.hexdigest()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(OUT))
    args = ap.parse_args()
    out = Path(args.out)
    assets = out / "assets"

    if assets.exists():
        shutil.rmtree(assets)
    assets.mkdir(parents=True)

    copied = []
    for rel, src in SHARED:
        if not src.exists():
            raise SystemExit(f"missing source: {src}")
        dst = assets / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        copied.append({"target": str(dst.relative_to(out)).replace("\\", "/"),
                       "source": str(src), "sha256": sha256(dst)})

    cfg_txt = (HERE / "config" / "scene_config.js").read_text(encoding="utf-8")
    total_frames = 144
    fps = 24
    for line in cfg_txt.splitlines():
        s = line.strip()
        if s.startswith("total_frames:"):
            total_frames = int(s.split(":")[1].strip().rstrip(","))
        elif s.startswith("fps:"):
            fps = int(s.split(":")[1].strip().rstrip(","))

    script_tags = "\n".join(f'<script src="{p}"></script>' for p in LOAD_ORDER)
    html = HTML.format(duration=total_frames / fps, fps=fps, script_tags=script_tags)
    (out / "index.html").write_text(html, encoding="utf-8")
    (out / "hyperframes.json").write_text(
        (EXP / "HyperFramesRuntimeValidation01" / "official" / "hyperframes.json")
        .read_text(encoding="utf-8"), encoding="utf-8")
    manifest = {
        "generated_by": "scripts/assemble_official_project.py",
        "purpose": "isolated official HyperFrames project for the Stage 13 multi-mechanism "
                   "station; assets are build-time copies of the canonical sources",
        "scene_id": "indexing_feed_station_01",
        "fps": fps,
        "total_frames": total_frames,
        "duration_s": total_frames / fps,
        "data_frames": {"indexer": 144, "feeder": 200},
        "load_order": LOAD_ORDER,
        "files": copied,
    }
    (out / "ASSEMBLY_MANIFEST.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(json.dumps({
        "status": "OK", "project": str(out.relative_to(HERE)),
        "files": len(copied) + 1,
        "bytes": sum(p.stat().st_size for p in out.rglob("*") if p.is_file()),
        "page_scripts": len(LOAD_ORDER)
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
