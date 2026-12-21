#!/usr/bin/env python3
"""Minimal Stage36 dependency smoke tests in worktree .tasktmp/smoke.

Covers: Three.js minimal scene, @remotion/three import, React/TS compile of smoke comp,
minimal Remotion render (320x180, 10fps, 6 frames = 0.6s) with system Chrome,
FFmpeg decode, standalone FFmpeg encode, Blender background startup.
All temp files are inside G-drive worktree .tasktmp; temporary smoke dir is removed
after small evidence (smoke MP4 and two frames) is copied to evidence/smoke/.
"""
import hashlib
import json
import math
import os
import shutil
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

TASK = "TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01"
BLENDER = r"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"
CHROME = r"C:/Program Files/Google/Chrome/Application/chrome.exe"


def sha256_file(p: Path):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def run(cmd, cwd, env, timeout, log_path=None, input_bytes=None):
    t0 = time.time()
    p = subprocess.run(cmd, cwd=cwd, env=env, input=input_bytes, capture_output=True, timeout=timeout)
    dur = round(time.time() - t0, 3)
    stdout_text = p.stdout.decode("utf-8", errors="replace") if isinstance(p.stdout, (bytes, bytearray)) else (p.stdout or "")
    stderr_text = p.stderr.decode("utf-8", errors="replace") if isinstance(p.stderr, (bytes, bytearray)) else (p.stderr or "")
    rec = {"command": cmd, "cwd": str(cwd), "exit_code": p.returncode, "duration_seconds": dur, "stdout": stdout_text, "stderr": stderr_text}
    if log_path:
        log_path.write_text(
            "$ " + " ".join(cmd) + f"\nexit_code={p.returncode} duration_seconds={dur}\n--- stdout ---\n" + stdout_text + "\n--- stderr ---\n" + stderr_text + "\n",
            encoding="utf-8", newline="\n",
        )
        rec["log_path"] = str(log_path)
    return rec


def raw_rgb_stats(png: Path, env):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(png), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], env=env, capture_output=True, timeout=30)
    if p.returncode != 0 or not p.stdout:
        return {"error": "rawvideo_decode_failed", "exit_code": p.returncode}
    b = p.stdout
    n = len(b)
    mean = sum(b) / n
    var = sum((x - mean) ** 2 for x in b) / n
    return {"pixels_rgb_bytes": n, "min": min(b), "max": max(b), "mean": round(mean, 3), "std": round(math.sqrt(var), 3), "non_blank": max(b) > 50 and math.sqrt(var) > 5.0}


def main():
    deliv = Path(__file__).resolve().parent.parent
    wt = deliv.parent.parent
    target = wt / "experiments" / "Stage36PipelineValidation" / "src" / "remotion"
    logs = deliv / "evidence" / "logs"
    evidence_smoke = deliv / "evidence" / "smoke"
    logs.mkdir(parents=True, exist_ok=True)
    evidence_smoke.mkdir(parents=True, exist_ok=True)
    smoke = wt / ".tasktmp" / "smoke"
    out = smoke / "out"
    src = smoke / "src"
    if smoke.exists():
        link = smoke / "node_modules"
        if link.exists():
            try:
                os.rmdir(link)  # remove junction only
            except Exception:
                pass
        shutil.rmtree(smoke)
    out.mkdir(parents=True)
    src.mkdir(parents=True)

    env = os.environ.copy()
    env["TEMP"] = str(wt / ".tasktmp" / "temp")
    env["TMP"] = str(wt / ".tasktmp" / "temp")
    env["npm_config_cache"] = str(wt / ".tasktmp" / "npm-cache")
    node_exe = shutil.which("node.exe") or shutil.which("node") or "node"
    npm_exe = shutil.which("npm.cmd") or shutil.which("npm") or "npm.cmd"

    results = {}

    # junction so the temporary smoke project resolves the locked node_modules without copying
    link = smoke / "node_modules"
    nm_target = target / "node_modules"
    import _winapi
    _winapi.CreateJunction(str(nm_target), str(link))
    results["junction"] = {"link": str(link), "target": str(nm_target), "created": link.exists()}

    # Minimal Three.js scene in Node (ESM)
    three_code = (
        "import * as THREE from 'three';"
        "const scene=new THREE.Scene();"
        "const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshStandardMaterial({color:0xf28b30}));"
        "scene.add(mesh); const box=new THREE.Box3().setFromObject(mesh); mesh.rotation.y=0.25;"
        "console.log(JSON.stringify({threeRevision:THREE.REVISION,sceneChildren:scene.children.length,geometryType:mesh.geometry.type,positionVertices:mesh.geometry.attributes.position.count,boxSize:box.getSize(new THREE.Vector3()).toArray(),rotationY:mesh.rotation.y}));"
    )
    r3 = run([node_exe, "--input-type=module", "-e", three_code], target, env, 30, logs / "smoke_threejs_scene.log")
    three_info = {}
    try:
        for line in r3["stdout"].splitlines():
            if line.strip().startswith("{"):
                three_info = json.loads(line)
    except Exception:
        pass
    results["threejs_scene"] = {"exit_code": r3["exit_code"], "duration_seconds": r3["duration_seconds"], "parsed": three_info, "log_path": "evidence/logs/smoke_threejs_scene.log"}

    # @remotion/three import
    import_code = "const m=await import('@remotion/three'); console.log(JSON.stringify({hasThreeCanvas:'ThreeCanvas' in m,keys:Object.keys(m).slice(0,12)}));"
    ri = run([node_exe, "--input-type=module", "-e", import_code], target, env, 30, logs / "smoke_remotion_three_import.log")
    import_info = {}
    try:
        for line in ri["stdout"].splitlines():
            if line.strip().startswith("{"):
                import_info = json.loads(line)
    except Exception:
        pass
    results["remotion_three_import"] = {"exit_code": ri["exit_code"], "duration_seconds": ri["duration_seconds"], "parsed": import_info, "log_path": "evidence/logs/smoke_remotion_three_import.log"}

    # Write minimal Remotion composition using @remotion/three + Three.js
    (src / "index.ts").write_text(
        "import {registerRoot} from 'remotion';\n"
        "import {SmokeRoot} from './Root';\n"
        "registerRoot(SmokeRoot);\n", encoding="utf-8", newline="\n")
    (src / "Root.tsx").write_text(
        "import React from 'react';\n"
        "import {Composition} from 'remotion';\n"
        "import {SmokeScene} from './SmokeScene';\n"
        "export const SmokeRoot: React.FC = () => (\n"
        "  <Composition id=\"Stage36Smoke\" component={SmokeScene} durationInFrames={6} fps={10} width={320} height={180} />\n"
        ");\n", encoding="utf-8", newline="\n")
    (src / "SmokeScene.tsx").write_text(
        "import React, {useCallback} from 'react';\n"
        "import {AbsoluteFill, cancelRender, useCurrentFrame, useVideoConfig} from 'remotion';\n"
        "import {ThreeCanvas} from '@remotion/three';\n"
        "import type {WebGLRenderer} from 'three';\n"
        "export const SmokeScene: React.FC = () => {\n"
        "  const frame = useCurrentFrame();\n"
        "  const {width, height} = useVideoConfig();\n"
        "  const onCreated = useCallback((state: {gl: WebGLRenderer}) => {\n"
        "    const canvas = state.gl.domElement;\n"
        "    canvas.addEventListener('webglcontextlost', (e) => {\n"
        "      e.preventDefault();\n"
        "      cancelRender(new Error('smoke: WebGL context lost'));\n"
        "    });\n"
        "  }, []);\n"
        "  return (\n"
        "    <AbsoluteFill style={{backgroundColor: '#0b1220'}}>\n"
        "      <ThreeCanvas width={width} height={height} camera={{fov: 45, position: [0, 0, 3.2], near: 0.1, far: 20}} gl={{antialias: true, preserveDrawingBuffer: true}} onCreated={onCreated}>\n"
        "        <ambientLight intensity={0.8} />\n"
        "        <directionalLight position={[3, 4, 5]} intensity={2.2} />\n"
        "        <mesh rotation={[0.35, 0.25 + frame * 0.18, 0]}>\n"
        "          <boxGeometry args={[1, 1, 1]} />\n"
        "          <meshStandardMaterial color=\"#f28b30\" roughness={0.35} metalness={0.05} />\n"
        "        </mesh>\n"
        "      </ThreeCanvas>\n"
        "      <div style={{position: 'absolute', left: 10, top: 8, color: 'white', fontFamily: 'Arial', fontSize: 14}}>Stage36 dependency smoke · frame {frame + 1}/6</div>\n"
        "    </AbsoluteFill>\n"
        "  );\n"
        "};\n", encoding="utf-8", newline="\n")
    (smoke / "tsconfig.json").write_text(json.dumps({
        "compilerOptions": {
            "target": "ES2022", "lib": ["DOM", "DOM.Iterable", "ES2022"], "module": "ESNext",
            "moduleResolution": "Bundler", "jsx": "react-jsx", "strict": True, "noEmit": True,
            "esModuleInterop": True, "allowSyntheticDefaultImports": True, "skipLibCheck": True,
            "resolveJsonModule": True, "isolatedModules": True,
        },
        "include": ["src"],
    }, indent=2) + "\n", encoding="utf-8", newline="\n")

    # TypeScript compile of smoke composition
    rts = run([node_exe, str(target / "node_modules" / "typescript" / "bin" / "tsc"), "--noEmit", "-p", str(smoke / "tsconfig.json")], smoke, env, 180, logs / "smoke_tsc_no_emit.log")
    results["smoke_tsc_no_emit"] = {"exit_code": rts["exit_code"], "duration_seconds": rts["duration_seconds"], "log_path": "evidence/logs/smoke_tsc_no_emit.log"}

    # Minimal Remotion render via system Chrome, no webpack cache
    smoke_mp4 = out / "stage36_smoke.mp4"
    cli = str(target / "node_modules" / "@remotion" / "cli" / "remotion-cli.js")
    render_cmd = [
        node_exe, cli, "render", "src/index.ts", "Stage36Smoke", str(smoke_mp4),
        "--codec=h264", "--crf=28", "--pixel-format=yuv420p", "--gl=angle",
        f"--browser-executable={CHROME}", "--concurrency=1", "--muted",
        "--bundle-cache=false", "--overwrite", "--log=verbose", "--timeout=60000",
    ]
    rr = run(render_cmd, smoke, env, 240, logs / "remotion_smoke_render.log")
    results["remotion_render"] = {"exit_code": rr["exit_code"], "duration_seconds": rr["duration_seconds"], "log_path": "evidence/logs/remotion_smoke_render.log", "output_path_temp": str(smoke_mp4)}

    # FFprobe + full decode of Remotion smoke MP4
    probe = None
    decode = None
    frames = []
    if smoke_mp4.exists() and rr["exit_code"] == 0:
        rp = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(smoke_mp4)], smoke, env, 30, logs / "ffprobe_smoke.log")
        try:
            probe = json.loads(rp["stdout"])
        except Exception:
            probe = None
        rd = run(["ffmpeg", "-v", "error", "-xerror", "-i", str(smoke_mp4), "-f", "null", "-"], smoke, env, 60, logs / "ffmpeg_decode_smoke.log")
        decode = {"exit_code": rd["exit_code"], "duration_seconds": rd["duration_seconds"], "log_path": "evidence/logs/ffmpeg_decode_smoke.log"}
        for idx in (0, 5):
            png = out / f"frame_{idx:03d}.png"
            rf = run(["ffmpeg", "-v", "error", "-y", "-i", str(smoke_mp4), "-vf", f"select=eq(n\\,{idx})", "-frames:v", "1", str(png)], smoke, env, 30)
            if png.exists():
                frames.append({"frame_index": idx, "temp_path": str(png), "bytes": png.stat().st_size, "sha256": sha256_file(png), "raw_stats": raw_rgb_stats(png, env)})
        results["remotion_video_ffprobe"] = probe
        results["remotion_video_decode"] = decode
        results["remotion_sampled_frames"] = frames

    # Copy tiny evidence files to delivery evidence/smoke
    kept = {}
    if smoke_mp4.exists():
        dst = evidence_smoke / "stage36_smoke.mp4"
        shutil.copyfile(smoke_mp4, dst)
        kept["smoke_mp4"] = {"path": "evidence/smoke/stage36_smoke.mp4", "bytes": dst.stat().st_size, "sha256": sha256_file(dst)}
    for fr in frames:
        src_p = Path(fr["temp_path"])
        dst = evidence_smoke / f"frame_{fr['frame_index']:03d}.png"
        shutil.copyfile(src_p, dst)
        kept[f"frame_{fr['frame_index']:03d}"] = {"path": f"evidence/smoke/frame_{fr['frame_index']:03d}.png", "bytes": dst.stat().st_size, "sha256": sha256_file(dst)}
    results["kept_evidence"] = kept

    # Standalone FFmpeg minimal encode/decode
    ffmp4 = out / "ffmpeg_smoke.mp4"
    re = run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=160x90:r=10", "-t", "0.5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(ffmp4)], smoke, env, 60, logs / "ffmpeg_min_encode.log")
    ff_info = {"encode_exit_code": re["exit_code"], "encode_duration_seconds": re["duration_seconds"], "log_path": "evidence/logs/ffmpeg_min_encode.log"}
    if ffmp4.exists() and re["exit_code"] == 0:
        rp2 = run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(ffmp4)], smoke, env, 30, logs / "ffprobe_ffmpeg_smoke.log")
        rd2 = run(["ffmpeg", "-v", "error", "-xerror", "-i", str(ffmp4), "-f", "null", "-"], smoke, env, 30, logs / "ffmpeg_min_decode.log")
        ff_info.update({"bytes": ffmp4.stat().st_size, "sha256": sha256_file(ffmp4), "decode_exit_code": rd2["exit_code"]})
        try:
            pj = json.loads(rp2["stdout"])
            st = pj["streams"][0]
            ff_info.update({"codec_name": st.get("codec_name"), "width": st.get("width"), "height": st.get("height"), "r_frame_rate": st.get("r_frame_rate"), "nb_frames": st.get("nb_frames"), "duration": pj.get("format", {}).get("duration"), "audio_streams": len([s for s in pj["streams"] if s.get("codec_type") == "audio"])})
        except Exception as e:
            ff_info["parse_error"] = repr(e)
    results["ffmpeg_min_encode"] = ff_info

    # Blender background minimal test
    blend = out / "blender_smoke.blend"
    bscript = out / "blender_smoke.py"
    bscript.write_text(
        "import bpy\n"
        "print('BLENDER_SMOKE_START', bpy.app.version_string)\n"
        "bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))\n"
        "bpy.ops.wm.save_as_mainfile(filepath=r'" + blend.as_posix() + "')\n"
        "print('BLENDER_SMOKE_OK', bpy.app.version_string, len(bpy.data.objects), sorted(o.name for o in bpy.data.objects))\n",
        encoding="utf-8", newline="\n")
    rb = run([BLENDER, "--background", "--factory-startup", "--python", str(bscript)], smoke, env, 120, logs / "blender_smoke.log")
    blender_info = {"exit_code": rb["exit_code"], "duration_seconds": rb["duration_seconds"], "log_path": "evidence/logs/blender_smoke.log",
                    "marker_ok": "BLENDER_SMOKE_OK" in rb["stdout"], "blend_exists": blend.exists()}
    if blend.exists():
        blender_info.update({"blend_temp_bytes": blend.stat().st_size, "blend_temp_sha256": sha256_file(blend)})
    results["blender_background"] = blender_info

    # Evaluate checks
    streams = (probe or {}).get("streams", [])
    vstreams = [s for s in streams if s.get("codec_type") == "video"]
    astreams = [s for s in streams if s.get("codec_type") == "audio"]
    vs = vstreams[0] if vstreams else {}
    fmt = (probe or {}).get("format", {})
    try:
        dur = float(fmt.get("duration", "0"))
    except Exception:
        dur = 0.0
    checks = {
        "threejs_scene_exit0": results["threejs_scene"]["exit_code"] == 0,
        "threejs_scene_children1": three_info.get("sceneChildren") == 1,
        "threejs_scene_box_size_1": len(three_info.get("boxSize", [])) == 3 and all(abs(x - 1.0) < 1e-6 for x in three_info.get("boxSize", [])),
        "remotion_three_import_exit0": results["remotion_three_import"]["exit_code"] == 0,
        "remotion_three_has_ThreeCanvas": bool(import_info.get("hasThreeCanvas")),
        "smoke_tsc_exit0": rts["exit_code"] == 0,
        "remotion_render_exit0": rr["exit_code"] == 0,
        "smoke_mp4_exists": smoke_mp4.exists(),
        "smoke_video_h264": vs.get("codec_name") == "h264",
        "smoke_video_320x180": vs.get("width") == 320 and vs.get("height") == 180,
        "smoke_video_10fps": vs.get("r_frame_rate") == "10/1" and vs.get("avg_frame_rate") == "10/1",
        "smoke_video_6_frames": str(vs.get("nb_frames")) == "6",
        "smoke_video_duration_approx_0_6": abs(dur - 0.6) < 0.05,
        "smoke_video_no_audio": len(astreams) == 0,
        "smoke_full_decode_exit0": bool(decode and decode["exit_code"] == 0),
        "smoke_frames_two_non_blank_and_different": len(frames) == 2 and all(f["raw_stats"].get("non_blank") for f in frames) and frames[0]["sha256"] != frames[1]["sha256"],
        "ffmpeg_min_encode_exit0": ff_info.get("encode_exit_code") == 0,
        "ffmpeg_min_decode_exit0": ff_info.get("decode_exit_code") == 0,
        "blender_background_exit0": rb["exit_code"] == 0,
        "blender_background_marker": blender_info.get("marker_ok"),
        "blender_saved_blend": blender_info.get("blend_exists"),
    }
    results["checks"] = checks
    results["pass"] = all(checks.values())

    # Remove temp smoke directory (junction first: os.rmdir removes link only, not target)
    cleanup = {}
    try:
        if link.exists():
            os.rmdir(link)
        if smoke.exists():
            shutil.rmtree(smoke)
        cleanup = {"smoke_temp_removed": not smoke.exists(), "node_modules_junction_removed": not link.exists(), "target_node_modules_still_exists": nm_target.exists()}
    except Exception as e:
        cleanup = {"error": repr(e), "smoke_exists": smoke.exists()}
    results["cleanup"] = cleanup

    out_json = {
        "schema": "stage36.dependency_installation.smoke_results.v1",
        "task": TASK,
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "environment_forced": {"TEMP": env["TEMP"], "TMP": env["TMP"], "npm_config_cache": env["npm_config_cache"], "browser_executable": CHROME},
        "results": results,
        "checks": checks,
        "pass": results["pass"],
    }
    outp = deliv / "evidence" / "smoke_results.json"
    outp.write_text(json.dumps(out_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"out": str(outp), "bytes": outp.stat().st_size, "sha256": sha256_file(outp), "pass": out_json["pass"], "checks": checks, "kept": kept, "cleanup": cleanup}, ensure_ascii=False, indent=2))
    if not out_json["pass"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()