"""Assemble an isolated official-HyperFrames project from the Stage 12 template.

The official CLI serves a project directory and needs its assets inside that root, so the
template is *copied at build time* (a build artifact, not a second implementation) and a
SHA-256 manifest records byte-identity with the canonical sources. The copy directory is
gitignored; only index.html + manifest are committed.

Usage:
  python scripts/assemble_official_project.py --mechanism slider_crank_inline
  python scripts/assemble_official_project.py --mechanism geneva_external_4slot
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
TEMPLATE = HERE / "template"
SRC = HERE / "src"
SCENE = HERE / "scene"
THREE = HERE.parent / "Mechanical3DRenderingHyperFrames01" / "src" / "three.min.js"

SHARED = [
    ("template/coordinate_adapter.js", TEMPLATE / "coordinate_adapter.js"),
    ("template/scene_object_registry.js", TEMPLATE / "scene_object_registry.js"),
    ("universal_frame_driver.js", SRC / "universal_frame_driver.js"),
    ("template/hud_renderer.js", TEMPLATE / "hud_renderer.js"),
    ("template/camera_controller.js", TEMPLATE / "camera_controller.js"),
    ("template/timeline_controller.js", TEMPLATE / "timeline_controller.js"),
    ("template/mechanism_registry.js", TEMPLATE / "mechanism_registry.js"),
    ("template/mechanism_scene_factory.js", TEMPLATE / "mechanism_scene_factory.js"),
    ("three.min.js", THREE),
]

HTML = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>Stage 12 · Official HyperFrames · {label}</title>
<style>
  html, body {{ margin:0; width:1280px; height:720px; overflow:hidden; background:#0b1020; }}
  canvas {{ display:block; }}
  .hud {{ position:absolute; color:#dbe7ff; font:12px/1.5 Consolas,Menlo,monospace;
         background:rgba(8,14,28,.78); padding:8px 12px; border:1px solid #2a3d5c; border-radius:6px; }}
  #tag {{ top:12px; left:12px; color:#6ee7d6; }}
  #st  {{ top:12px; right:12px; min-width:240px; }}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="6"
     data-width="1280" data-height="720" data-fps="24" data-no-timeline>
  <canvas id="stage" width="1280" height="720"></canvas>
  <div id="tag" class="hud">OFFICIAL HyperFrames · {label} · motion data from verified module</div>
  <div id="st" class="hud">loading</div>
</div>

<script src="assets/three.min.js"></script>
<script src="assets/template/coordinate_adapter.js"></script>
<script src="assets/template/scene_object_registry.js"></script>
<script src="assets/template/hud_renderer.js"></script>
<script src="assets/universal_frame_driver.js"></script>
<script src="assets/template/camera_controller.js"></script>
<script src="assets/template/timeline_controller.js"></script>
<script src="assets/template/mechanism_registry.js"></script>
<script src="assets/template/mechanism_scene_factory.js"></script>
<script src="assets/mechanisms/{mid}/geometry.js"></script>
<script src="assets/mechanisms/{mid}/manifest.js"></script>
<script src="assets/scene/{data_file}"></script>
<script>
(function () {{
  'use strict';
  var MECH = '{mid}';
  var ctx = window.MechanismSceneFactory.build({{
    canvas: document.getElementById('stage'), mechanismId: MECH, view: 'iso'
  }});
  var data = ctx.data;
  var lastFrame = -1;

  function poseAt(seconds) {{
    var frame = Math.max(0, Math.min(data.total_frames - 1, Math.round(seconds * data.fps)));
    if (frame === lastFrame) return frame;
    lastFrame = frame;
    var fs = data.frames[frame];
    ctx.driver.applyFrame(fs);                                   // absolute, from data only
    ctx.driver.applyCamera(fs, {{ enabled: true, view: 'iso', views: ctx.views }});
    ctx.driver.render();
    var m = fs.mechanism;
    var extra = window.HudRenderer.lines(fs, ctx.manifest.hud.readouts).join('<br>');
    document.getElementById('st').innerHTML =
      'frame ' + String(frame).padStart(3, '0') + '/' + data.total_frames +
      '  t=' + fs.time_s.toFixed(3) + 's<br>' + MECH + '<br>' + extra;
    return frame;
  }}

  window.__stage12 = {{
    mechanism: MECH,
    poseAt: poseAt,
    stateAt: function (seconds) {{
      var frame = poseAt(seconds);
      var snap = ctx.driver.snapshot(Object.keys(ctx.manifest.roles));
      return {{ frame: frame, transform_hash: ctx.driver.hash(snap.parts),
                camera: snap.camera }};
    }},
    duration: data.total_frames / data.fps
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


def scene_entry(mid: str) -> dict:
    """Look up one mechanism in the generated scene manifest (single source of ids)."""
    txt = (SCENE / "scene_manifest.js").read_text(encoding="utf-8")
    body = txt[txt.index("window.SCENE_MANIFEST"):]
    data = json.loads(body[body.index("{"):body.rindex("}") + 1])
    for e in data["mechanisms"]:
        if e["id"] == mid:
            return e
    raise SystemExit(f"unknown mechanism {mid}; known: {[e['id'] for e in data['mechanisms']]}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mechanism", required=True)
    args = ap.parse_args()
    mid = args.mechanism

    out = HERE / f"official_{mid}"
    assets = out / "assets"
    if assets.exists():
        shutil.rmtree(assets)
    (assets / "template").mkdir(parents=True)
    (assets / "mechanisms" / mid).mkdir(parents=True)
    (assets / "scene").mkdir(parents=True)

    copied = []
    for rel, src in SHARED:
        dst = assets / rel
        if not src.exists():
            raise SystemExit(f"missing source: {src}")
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        copied.append({"target": str(dst.relative_to(out)), "source": str(src),
                       "sha256": sha256(dst)})

    for name in ("geometry.js", "manifest.js"):
        src = TEMPLATE / "mechanisms" / mid / name
        dst = assets / "mechanisms" / mid / name
        shutil.copyfile(src, dst)
        copied.append({"target": str(dst.relative_to(out)), "source": str(src),
                       "sha256": sha256(dst)})

    entry = scene_entry(mid)
    data_src = SCENE / entry["data_file"]
    if not data_src.exists():
        raise SystemExit(f"missing exported data: {data_src}")
    data_dst = assets / "scene" / data_src.name
    shutil.copyfile(data_src, data_dst)
    copied.append({"target": str(data_dst.relative_to(out)),
                   "source": str(data_src), "sha256": sha256(data_dst)})

    label = entry.get("label", mid)

    (out / "index.html").write_text(
        HTML.format(mid=mid, label=label, data_file=data_dst.name), encoding="utf-8")
    (out / "hyperframes.json").write_text(
        (HERE.parent / "HyperFramesRuntimeValidation01" / "official" / "hyperframes.json")
        .read_text(encoding="utf-8"), encoding="utf-8")
    (out / "ASSEMBLY_MANIFEST.json").write_text(json.dumps({
        "generated_by": "scripts/assemble_official_project.py",
        "mechanism": mid,
        "purpose": "isolated official HyperFrames project; assets are build-time copies of the canonical template",
        "files": copied,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

    print(json.dumps({"status": "OK", "project": str(out.relative_to(HERE)),
                      "files": len(copied), "bytes": sum((out / f["target"]).stat().st_size for f in copied)},
                     ensure_ascii=False))


if __name__ == "__main__":
    main()
