#!/usr/bin/env python3
"""Run and summarize WP-05 Cycles smoke tests inside Blender background mode.

Steps (each is a separate Blender background process, log + exit code recorded):
  1. probe        - device enumeration
  2. cpu_still    - Cycles CPU still render @960x540, 32 samples
  3. cpu_sequence - Cycles CPU 6-frame sequence @640x360, 16 samples
  4. gpu_still    - optional tiny GPU attempt if a GPU device was detected;
                    GPU is only marked TESTED if this actually succeeds.

Outputs:
  evidence/cycles_smoke.json  (combined)
  evidence/cycles_*.json      (raw per-step Blender outputs)
  evidence/cycles/*.png       (rendered still / sequence / GPU attempt)
  evidence/logs/cycles_*.log
"""
import hashlib
import json
import math
import os
import re
import struct
import subprocess
import sys
import time
from datetime import datetime, timezone

here = os.path.dirname(os.path.abspath(__file__))
delivery = os.path.dirname(here)
evidence = os.path.join(delivery, "evidence")
logs = os.path.join(evidence, "logs")
cycles_dir = os.path.join(evidence, "cycles")
os.makedirs(logs, exist_ok=True)
os.makedirs(cycles_dir, exist_ok=True)

BLENDER = os.environ.get("STAGE36_BLENDER", r"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe")
script = os.path.join(here, "cycles_smoke.py")
blend = os.path.join(delivery, "assets", "test_scene.blend")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError("not PNG: " + path)
    return int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")


def image_stats(path):
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", path, "-vf", "signalstats,metadata=print:file=-", "-f", "null", "-"]
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    if p.returncode != 0:
        return {"ok": False, "error": p.stderr[-500:]}
    vals = {}
    for line in p.stdout.splitlines():
        m = re.match(r"^lavfi\.signalstats\.(\w+)=(.+)$", line.strip())
        if m:
            try:
                vals[m.group(1)] = float(m.group(2))
            except ValueError:
                pass
    w, h = png_size(path)
    non_blank = vals.get("YAVG", 0) >= 5.0 and (vals.get("YMAX", 0) - vals.get("YMIN", 0)) >= 20.0
    return {
        "ok": True,
        "width": w,
        "height": h,
        "bytes": os.path.getsize(path),
        "sha256": sha256_file(path),
        "YAVG": round(vals.get("YAVG", 0), 4),
        "YMIN": round(vals.get("YMIN", 0), 4),
        "YMAX": round(vals.get("YMAX", 0), 4),
        "non_blank": bool(non_blank),
    }


def run_blender(mode, partial_path, log_name, extra=None, timeout=300):
    cmd = [
        BLENDER, "--background", "--factory-startup", "--python", script, "--",
        "--mode", mode, "--blend", blend, "--outdir", cycles_dir, "--evidence", partial_path,
    ]
    if extra:
        cmd.extend(extra)
    log_path = os.path.join(logs, log_name)
    t0 = time.time()
    timed_out = False
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, cwd=delivery)
        rc = p.returncode
        stdout, stderr = p.stdout, p.stderr
    except subprocess.TimeoutExpired as e:
        timed_out = True
        rc = None
        stdout = (e.stdout or b"").decode("utf-8", "replace") if isinstance(e.stdout, bytes) else (e.stdout or "")
        stderr = (e.stderr or b"").decode("utf-8", "replace") if isinstance(e.stderr, bytes) else (e.stderr or "")
    elapsed = round(time.time() - t0, 3)
    with open(log_path, "w", encoding="utf-8") as f:
        f.write("COMMAND: " + subprocess.list2cmdline(cmd) + "\n")
        f.write(f"EXIT_CODE: {rc}\nTIMED_OUT: {timed_out}\nSECONDS: {elapsed}\n")
        f.write("--- STDOUT ---\n" + stdout + "\n--- STDERR ---\n" + stderr + "\n")
    result = {
        "mode": mode,
        "command": cmd,
        "command_string": subprocess.list2cmdline(cmd),
        "log": os.path.relpath(log_path, delivery).replace("\\", "/"),
        "log_bytes": os.path.getsize(log_path),
        "log_sha256": sha256_file(log_path),
        "exit_code": rc,
        "timed_out": timed_out,
        "process_seconds": elapsed,
        "partial_evidence": os.path.relpath(partial_path, delivery).replace("\\", "/") if os.path.exists(partial_path) else None,
        "partial_evidence_sha256": sha256_file(partial_path) if os.path.exists(partial_path) else None,
    }
    if os.path.exists(partial_path):
        with open(partial_path, "r", encoding="utf-8") as f:
            result["partial"] = json.load(f)
    else:
        result["partial"] = None
    result["stdout_tail"] = "\n".join(stdout.splitlines()[-8:])
    if stderr.strip():
        result["stderr_tail"] = "\n".join(stderr.splitlines()[-12:])
    return result


def main():
    executed_at = datetime.now(timezone.utc).isoformat()
    blend_sha_before = sha256_file(blend)
    steps = {}
    steps["probe"] = run_blender("probe", os.path.join(evidence, "cycles_probe.json"), "cycles_probe.log", timeout=90)
    steps["cpu_still"] = run_blender("cpu_still", os.path.join(evidence, "cycles_cpu_still.json"), "cycles_cpu_still.log", timeout=300)
    steps["cpu_sequence"] = run_blender("cpu_sequence", os.path.join(evidence, "cycles_cpu_sequence.json"), "cycles_cpu_sequence.log", timeout=420)

    probe_partial = (steps["probe"].get("partial") or {})
    device_probe = probe_partial.get("device_probe") or {}
    gpu_devices = device_probe.get("gpu_like_devices") or []
    gpu_types = [d.get("type") for d in gpu_devices]
    gpu_attempt = None
    if "CUDA" in gpu_types or "OPTIX" in gpu_types:
        gpu_type = "CUDA" if "CUDA" in gpu_types else "OPTIX"
        gpu_attempt = run_blender("gpu_still", os.path.join(evidence, "cycles_gpu_still.json"), "cycles_gpu_still.log", extra=["--gpu-type", gpu_type], timeout=240)
        steps["gpu_still"] = gpu_attempt

    # Validate CPU outputs.
    cpu_still = (steps["cpu_still"].get("partial") or {}).get("still")
    still_stats = None
    if cpu_still and cpu_still.get("output_exists"):
        still_stats = image_stats(cpu_still["output_path"])
    seq = (steps["cpu_sequence"].get("partial") or {}).get("sequence")
    seq_frames = []
    if seq:
        for fr in seq.get("frames", []):
            st = image_stats(fr["output_path"]) if fr.get("exists") else None
            seq_frames.append({**fr, "image_stats": st})
    seq_hashes = [f.get("sha256") for f in seq_frames if f.get("sha256")]
    seq_stats_ok = bool(seq_frames) and all(f.get("image_stats") and f["image_stats"]["ok"] and f["image_stats"]["non_blank"] and f["image_stats"]["width"] == 640 and f["image_stats"]["height"] == 360 for f in seq_frames)

    # Validate GPU attempt if present.
    gpu_attempt_info = None
    gpu_tested = False
    if gpu_attempt is not None:
        gp = gpu_attempt.get("partial") or {}
        gstill = gp.get("still")
        gstats = image_stats(gstill["output_path"]) if gstill and gstill.get("output_exists") else None
        gpu_tested = bool(gpu_attempt["exit_code"] == 0 and not gpu_attempt["timed_out"] and gstill and gstill.get("output_exists") and gstats and gstats.get("non_blank") and gstats.get("width") == 320 and gstats.get("height") == 180)
        gpu_attempt_info = {
            "attempted": True,
            "requested_type": gpu_attempt.get("partial", {}).get("still", {}).get("prefs", {}).get("requested_compute_device_type") if gp else None,
            "process_exit_code": gpu_attempt["exit_code"],
            "timed_out": gpu_attempt["timed_out"],
            "seconds": gpu_attempt["process_seconds"],
            "log": gpu_attempt["log"],
            "still": gstill,
            "image_stats": gstats,
            "success": bool(gpu_tested),
        }
    gpu_render_status = "TESTED" if gpu_tested else ("NOT_TESTED" if gpu_attempt and not gpu_tested else ("DETECTED_NOT_TESTED" if gpu_devices else "UNAVAILABLE"))

    blend_sha_after = sha256_file(blend)
    checks = {
        "blender_background_processes_all_exit_zero": all(s["exit_code"] == 0 and not s["timed_out"] for k, s in steps.items() if k != "gpu_still"),
        "cpu_still_process_exit_zero": steps["cpu_still"]["exit_code"] == 0,
        "cpu_still_output_exists": bool(cpu_still and cpu_still.get("output_exists")),
        "cpu_still_png_960x540": bool(still_stats and still_stats.get("ok") and still_stats.get("width") == 960 and still_stats.get("height") == 540),
        "cpu_still_non_blank": bool(still_stats and still_stats.get("non_blank")),
        "cpu_sequence_process_exit_zero": steps["cpu_sequence"]["exit_code"] == 0,
        "cpu_sequence_6_frames": bool(seq and seq.get("frames_rendered") == 6 and len(seq_frames) == 6),
        "cpu_sequence_all_frames_valid_png_640x360_non_blank": bool(seq_stats_ok),
        "cpu_sequence_frames_distinct_sha256": len(set(seq_hashes)) == 6,
        "blend_unchanged_by_smoke_tests": blend_sha_before == blend_sha_after,
        "device_probe_present": bool(device_probe.get("unique_devices")),
        "cpu_device_detected": any(d.get("type") == "CPU" for d in device_probe.get("unique_devices", [])),
    }
    result = {
        "schema": "stage36.pipeline_validation.cycles_smoke.v1",
        "generated_at_utc": executed_at,
        "command": "python scripts/run_cycles_smoke.py",
        "purpose": "Cycles production-environment smoke test (not part of the Remotion video pipeline; NOT Stage36 course content).",
        "blender": {
            "executable": BLENDER,
            "version": (steps["probe"].get("partial") or {}).get("blender", {}).get("version"),
        },
        "blend": {
            "path": "assets/test_scene.blend",
            "bytes": os.path.getsize(blend),
            "sha256_before": blend_sha_before,
            "sha256_after": blend_sha_after,
            "unchanged": blend_sha_before == blend_sha_after,
        },
        "device_status": {
            "probe_result": "DETECTED",
            "unique_devices": device_probe.get("unique_devices"),
            "gpu_like_devices": gpu_devices,
            "cpu_status": "TESTED (cpu_still and cpu_sequence succeeded)" if checks["cpu_still_process_exit_zero"] and checks["cpu_sequence_process_exit_zero"] else "NOT_TESTED",
            "gpu_status": gpu_render_status,
            "gpu_attempt": gpu_attempt_info,
            "gpu_note": "GPU is not a G4 mandatory blocker. GPU is marked TESTED only if an actual Cycles GPU render succeeded; otherwise it stays NOT_TESTED.",
        },
        "steps": steps,
        "cpu_still_validation": {"still": cpu_still, "image_stats": still_stats},
        "cpu_sequence_validation": {"sequence": seq, "frames": seq_frames, "all_valid": bool(seq_stats_ok), "distinct_frame_sha256_count": len(set(seq_hashes))},
        "checks": checks,
        "gpu_success_is_required_for_pass": False,
        "pass": False,
    }
    result["pass"] = all(checks.values())
    out_path = os.path.join(evidence, "cycles_smoke.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print(json.dumps({
        "pass": result["pass"],
        "checks": checks,
        "device_status": {
            "unique_devices": device_probe.get("unique_devices"),
            "cpu_status": result["device_status"]["cpu_status"],
            "gpu_status": gpu_render_status,
            "gpu_attempt": {k: v for k, v in (gpu_attempt_info or {}).items() if k not in ("still", "image_stats")} if gpu_attempt_info else None,
        },
        "cpu_still": {"seconds": cpu_still.get("seconds") if cpu_still else None, "image_stats": still_stats},
        "cpu_sequence": {"total_seconds": seq.get("total_seconds") if seq else None, "frames_rendered": seq.get("frames_rendered") if seq else None, "frame_seconds": [f.get("seconds") for f in seq_frames]},
        "gpu_still": {"seconds": gpu_attempt_info.get("seconds"), "success": gpu_attempt_info.get("success"), "exit_code": gpu_attempt_info.get("process_exit_code")} if gpu_attempt_info else None,
    }, indent=2, ensure_ascii=False))
    if not result["pass"]:
        sys.exit(1)


if __name__ == "__main__":
    main()