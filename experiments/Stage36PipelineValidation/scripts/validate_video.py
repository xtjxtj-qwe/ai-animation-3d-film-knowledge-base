#!/usr/bin/env python3
"""Validate the Remotion-rendered MP4: container/stream checks, full FFmpeg decode,
per-frame luma stats, adjacent-frame difference across all frames, framemd5
uniqueness, sampled frame PNG extraction, blank-frame detection and evidence JSON.

Outputs:
  evidence/video_integrity.json
  evidence/frame_validation.json
  evidence/frames/frame_XXX.png
  evidence/logs/ffprobe.json / ffmpeg_decode.log / ffmpeg_*.txt
"""
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone

here = os.path.dirname(os.path.abspath(__file__))
delivery = os.path.dirname(here)
evidence = os.path.join(delivery, "evidence")
logs = os.path.join(evidence, "logs")
frames_dir = os.path.join(evidence, "frames")
os.makedirs(logs, exist_ok=True)
os.makedirs(frames_dir, exist_ok=True)

video = os.path.join(delivery, "outputs", "pipeline_validation.mp4")
render_log_path = os.path.join(evidence, "render_log.json")
expected = {
    "width": 1920,
    "height": 1080,
    "fps_num": 30,
    "fps_den": 1,
    "duration_seconds": 12.0,
    "duration_min_seconds": 10.0,
    "duration_max_seconds": 15.0,
    "frame_count": 360,
    "codec": "h264",
    "audio_streams": 0,
}
SAMPLE_INDICES = [0, 90, 180, 270, 359]
CONSECUTIVE_PAIRS = [(0, 1), (89, 90), (179, 180), (269, 270), (358, 359)]


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def run(cmd, binary=False, timeout=300):
    t0 = time.time()
    p = subprocess.run(cmd, capture_output=True, text=not binary, timeout=timeout)
    return {
        "cmd": cmd,
        "exit_code": p.returncode,
        "stdout": p.stdout,
        "stderr": p.stderr,
        "seconds": round(time.time() - t0, 3),
    }


def parse_metadata_text(text):
    """Parse ffmpeg metadata=print output into per-frame dicts of signalstats."""
    frames = []
    cur = None
    for line in text.splitlines():
        m = re.match(r"^frame:(\d+)\s+pts:(\S+)\s+pts_time:(\S+)", line.strip())
        if m:
            cur = {"frame": int(m.group(1)), "pts": m.group(2), "pts_time": float(m.group(3)), "stats": {}}
            frames.append(cur)
            continue
        m = re.match(r"^lavfi\.signalstats\.(\w+)=(.+)$", line.strip())
        if m and cur is not None:
            try:
                cur["stats"][m.group(1)] = float(m.group(2))
            except ValueError:
                cur["stats"][m.group(1)] = m.group(2)
    return frames


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError("not a PNG: " + path)
    return int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")


def raw_rgb_stats(buf):
    """Basic non-blank / luminance statistics for one RGB24 frame."""
    n = len(buf) // 3
    if n == 0:
        return None
    # Iterate over RGB24 bytes in one pass; keep it dependency-free.
    sum_r = sum(buf[0::3])
    sum_g = sum(buf[1::3])
    sum_b = sum(buf[2::3])
    mean_r, mean_g, mean_b = sum_r / n, sum_g / n, sum_b / n
    mean_luma = 0.2126 * mean_r + 0.7152 * mean_g + 0.0722 * mean_b
    # Luma second moment for std; use a compact loop.
    sq = 0
    mn = 255.0
    mx = 0.0
    non_dark = 0
    for i in range(0, len(buf), 3):
        l = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]
        sq += l * l
        if l < mn:
            mn = l
        if l > mx:
            mx = l
        if buf[i] + buf[i + 1] + buf[i + 2] > 45:
            non_dark += 1
    var = max(0.0, sq / n - mean_luma * mean_luma)
    return {
        "pixels": n,
        "mean_rgb": [round(mean_r, 4), round(mean_g, 4), round(mean_b, 4)],
        "mean_luma": round(mean_luma, 4),
        "std_luma": round(math.sqrt(var), 4),
        "min_luma": round(mn, 4),
        "max_luma": round(mx, 4),
        "non_dark_ratio": round(non_dark / n, 6),
    }


def diff_rgb(a, b):
    n = len(a) // 3
    abs_sum = 0
    changed = 0
    max_abs = 0
    for i in range(0, len(a), 3):
        dr = abs(a[i] - b[i])
        dg = abs(a[i + 1] - b[i + 1])
        db = abs(a[i + 2] - b[i + 2])
        if dr > 8 or dg > 8 or db > 8:
            changed += 1
        s = dr + dg + db
        abs_sum += s
        m = dr if dr >= dg else dg
        if db > m:
            m = db
        if m > max_abs:
            max_abs = m
    return {
        "mean_abs_diff_rgb": round(abs_sum / (n * 3), 6),
        "changed_pixel_ratio_threshold_gt_8": round(changed / n, 6),
        "max_channel_abs_diff": max_abs,
    }


def ffmpeg_raw_selected(indices, timeout=300):
    sel = "+".join(f"eq(n\\,{i})" for i in indices)
    vf = f"select={sel}"
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", video, "-vf", vf, "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo", "pipe:1"]
    res = run(cmd, binary=True, timeout=timeout)
    if res["exit_code"] != 0:
        raise RuntimeError("ffmpeg raw extract failed: " + res["stderr"].decode("utf-8", "replace"))
    return res, cmd


def main():
    generated_at = datetime.now(timezone.utc).isoformat()
    if not os.path.exists(video):
        raise SystemExit("missing video: " + video)
    video_bytes = os.path.getsize(video)
    video_sha = sha256_file(video)

    # 1) ffprobe
    ffprobe_cmd = ["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", "-count_frames", video]
    probe_res = run(ffprobe_cmd, timeout=120)
    with open(os.path.join(logs, "ffprobe.json"), "w", encoding="utf-8") as f:
        f.write(probe_res["stdout"])
    probe = json.loads(probe_res["stdout"])
    streams = probe.get("streams", [])
    video_streams = [s for s in streams if s.get("codec_type") == "video"]
    audio_streams = [s for s in streams if s.get("codec_type") == "audio"]
    vs = video_streams[0] if video_streams else {}
    fmt = probe.get("format", {})
    r_frame_rate = vs.get("r_frame_rate", "")
    avg_frame_rate = vs.get("avg_frame_rate", "")
    duration = float(fmt.get("duration", 0.0))
    nb_read_frames = int(vs.get("nb_read_frames", 0) or 0)
    stream_checks = {
        "single_video_stream": len(video_streams) == 1,
        "codec_h264": vs.get("codec_name") == expected["codec"],
        "width_1920": int(vs.get("width", 0)) == expected["width"],
        "height_1080": int(vs.get("height", 0)) == expected["height"],
        "r_frame_rate_30_1": r_frame_rate == "30/1",
        "avg_frame_rate_30_1": avg_frame_rate == "30/1",
        "frame_count_360": nb_read_frames == expected["frame_count"],
        "duration_in_10_to_15_seconds": expected["duration_min_seconds"] <= duration <= expected["duration_max_seconds"] and abs(duration - expected["duration_seconds"]) < 0.05,
        "no_audio_streams": len(audio_streams) == expected["audio_streams"],
        "mp4_container": "mp4" in fmt.get("format_name", ""),
    }

    # 2) full decode with -xerror
    decode_cmd = ["ffmpeg", "-v", "error", "-nostdin", "-xerror", "-i", video, "-f", "null", "-"]
    decode = run(decode_cmd, timeout=300)
    with open(os.path.join(logs, "ffmpeg_decode.log"), "w", encoding="utf-8") as f:
        f.write("COMMAND: " + " ".join(decode_cmd) + "\n")
        f.write("EXIT_CODE: " + str(decode["exit_code"]) + "\n")
        f.write("SECONDS: " + str(decode["seconds"]) + "\n")
        f.write("STDOUT:\n" + decode["stdout"] + "\nSTDERR:\n" + decode["stderr"] + "\n")
    decode_pass = decode["exit_code"] == 0 and decode["stderr"].strip() == ""

    # 3) all-frame luma stats via signalstats
    sig_cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", video, "-vf", "signalstats,metadata=print:file=-", "-f", "null", "-"]
    sig = run(sig_cmd, timeout=300)
    with open(os.path.join(logs, "ffmpeg_signalstats.txt"), "w", encoding="utf-8") as f:
        f.write(sig["stdout"])
    sig_frames = parse_metadata_text(sig["stdout"])
    yavg = [fr["stats"]["YAVG"] for fr in sig_frames if "YAVG" in fr["stats"]]
    luma_ranges = [fr["stats"]["YMAX"] - fr["stats"]["YMIN"] for fr in sig_frames if "YMIN" in fr["stats"] and "YMAX" in fr["stats"]]
    blank_frames = [fr["frame"] for fr in sig_frames if "YAVG" in fr["stats"] and (fr["stats"]["YAVG"] < 5.0 or (fr["stats"]["YMAX"] - fr["stats"]["YMIN"]) < 20.0)]
    all_frames_sorted = [fr["frame"] for fr in sig_frames]
    luma_summary = {
        "parsed_frame_count": len(sig_frames),
        "frame_indices_contiguous_0_to_359": all_frames_sorted == list(range(len(sig_frames))),
        "YAVG_min": round(min(yavg), 4) if yavg else None,
        "YAVG_max": round(max(yavg), 4) if yavg else None,
        "YAVG_mean": round(sum(yavg) / len(yavg), 4) if yavg else None,
        "YAVG_values_all_scene_not_constant": (max(yavg) - min(yavg)) > 1.0 if yavg else False,
        "min_luma_dynamic_range_YMAX_minus_YMIN": round(min(luma_ranges), 4) if luma_ranges else None,
        "blank_frame_indices": blank_frames,
        "all_frames_non_blank": len(sig_frames) == expected["frame_count"] and len(blank_frames) == 0,
    }

    # 4) adjacent-frame difference across the whole clip via tblend difference + signalstats
    adj_cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", video, "-vf", "tblend=all_mode=difference,signalstats,metadata=print:file=-", "-f", "null", "-"]
    adj = run(adj_cmd, timeout=300)
    with open(os.path.join(logs, "ffmpeg_adjacent_diff.txt"), "w", encoding="utf-8") as f:
        f.write(adj["stdout"])
    adj_frames = parse_metadata_text(adj["stdout"])
    # tblend emits first output frame on pts 1/30 = difference between source frame 0 and 1.
    adj_diffs = [fr["stats"]["YAVG"] for fr in adj_frames if "YAVG" in fr["stats"]]
    sorted_diffs = sorted(adj_diffs)
    median_diff = sorted_diffs[len(sorted_diffs) // 2] if sorted_diffs else None
    near_identical = [{"pair": [i, i + 1], "diff_yavg": round(v, 6)} for i, v in enumerate(adj_diffs) if v < 0.01]
    adjacent_summary = {
        "metric": "FFmpeg tblend=all_mode=difference,signalstats YAVG (mean absolute luma difference between consecutive frames; 8-bit scale)",
        "pair_count_expected_359": len(adj_diffs) == expected["frame_count"] - 1,
        "pair_count_actual": len(adj_diffs),
        "min_diff_yavg": round(min(adj_diffs), 6) if adj_diffs else None,
        "max_diff_yavg": round(max(adj_diffs), 6) if adj_diffs else None,
        "mean_diff_yavg": round(sum(adj_diffs) / len(adj_diffs), 6) if adj_diffs else None,
        "median_diff_yavg": round(median_diff, 6) if median_diff is not None else None,
        "pairs_below_0_01": near_identical,
        "all_adjacent_pairs_differ": len(adj_diffs) == expected["frame_count"] - 1 and len(near_identical) == 0 and min(adj_diffs) >= 0.01 if adj_diffs else False,
        "all_pair_values": [round(v, 6) for v in adj_diffs],
    }

    # 5) framemd5 for every decoded frame
    md5_cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", video, "-map", "0:v:0", "-f", "framemd5", "-"]
    md5res = run(md5_cmd, timeout=180)
    with open(os.path.join(logs, "ffmpeg_framemd5.txt"), "w", encoding="utf-8") as f:
        f.write(md5res["stdout"])
    md5s = []
    for line in md5res["stdout"].splitlines():
        if line.startswith("#") or not line.strip():
            continue
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 6:
            md5s.append(parts[-1])
    identical_adjacent = [i for i in range(len(md5s) - 1) if md5s[i] == md5s[i + 1]]
    framemd5_summary = {
        "frame_count": len(md5s),
        "unique_frame_hash_count": len(set(md5s)),
        "all_frames_unique": len(md5s) == expected["frame_count"] and len(set(md5s)) == len(md5s),
        "identical_adjacent_frame_indices": identical_adjacent,
        "first_frame_md5": md5s[0] if md5s else None,
        "middle_frame_179_md5": md5s[179] if len(md5s) > 179 else None,
        "middle_frame_180_md5": md5s[180] if len(md5s) > 180 else None,
        "last_frame_359_md5": md5s[359] if len(md5s) > 359 else None,
        "first_differs_from_last": bool(md5s and md5s[0] != md5s[-1]),
        "frame_md5_list": md5s,
    }

    # 6) sampled frames: extract PNGs + raw RGB stats
    raw_sel_res, raw_sel_cmd = ffmpeg_raw_selected(SAMPLE_INDICES)
    frame_size = expected["width"] * expected["height"] * 3
    if len(raw_sel_res["stdout"]) != frame_size * len(SAMPLE_INDICES):
        raise RuntimeError(f"unexpected raw frame bytes for sampled frames: {len(raw_sel_res['stdout'])} vs {frame_size * len(SAMPLE_INDICES)}")
    sampled_output = []
    for idx, n in zip(SAMPLE_INDICES, range(len(SAMPLE_INDICES))):
        png_rel = f"evidence/frames/frame_{idx:03d}.png"
        png_abs = os.path.join(delivery, png_rel)
        sel = f"select=eq(n\\,{idx})"
        extract_cmd = ["ffmpeg", "-v", "error", "-nostdin", "-y", "-i", video, "-vf", sel, "-fps_mode", "passthrough", "-frames:v", "1", "-update", "1", png_abs]
        er = run(extract_cmd, timeout=120)
        if er["exit_code"] != 0 or not os.path.exists(png_abs):
            raise RuntimeError(f"sample frame extraction failed for {idx}: {er['stderr']}")
        w, h = png_size(png_abs)
        raw = raw_sel_res["stdout"][n * frame_size:(n + 1) * frame_size]
        stats = raw_rgb_stats(raw)
        blank = stats["std_luma"] < 2.0 or stats["non_dark_ratio"] < 0.01 or (stats["max_luma"] - stats["min_luma"]) < 20.0
        sampled_output.append({
            "frame_index": idx,
            "time_sec": round(idx / expected["fps_num"], 4),
            "png_path": png_rel,
            "png_bytes": os.path.getsize(png_abs),
            "png_sha256": sha256_file(png_abs),
            "png_width": w,
            "png_height": h,
            "raw_rgb_sha256": hashlib.sha256(raw).hexdigest(),
            "raw_stats": stats,
            "blank": bool(blank),
            "pass": bool(not blank and w == expected["width"] and h == expected["height"] and os.path.getsize(png_abs) > 50000),
            "extract_command": extract_cmd,
        })

    # 7) consecutive sampled pairs raw RGB diff
    pair_indices = sorted(set([i for pair in CONSECUTIVE_PAIRS for i in pair]))
    pair_raw_res, pair_raw_cmd = ffmpeg_raw_selected(pair_indices, timeout=300)
    if len(pair_raw_res["stdout"]) != frame_size * len(pair_indices):
        raise RuntimeError("unexpected raw bytes for consecutive pairs")
    pair_raw = {}
    for n, idx in enumerate(pair_indices):
        pair_raw[idx] = pair_raw_res["stdout"][n * frame_size:(n + 1) * frame_size]
    consecutive_results = []
    for a, b in CONSECUTIVE_PAIRS:
        d = diff_rgb(pair_raw[a], pair_raw[b])
        passed = d["mean_abs_diff_rgb"] >= 0.05 and d["changed_pixel_ratio_threshold_gt_8"] >= 0.001
        consecutive_results.append({
            "frame_a": a,
            "frame_b": b,
            "time_a_sec": round(a / expected["fps_num"], 4),
            "time_b_sec": round(b / expected["fps_num"], 4),
            **d,
            "threshold_mean_abs_diff_rgb": 0.05,
            "threshold_changed_pixel_ratio": 0.001,
            "pass": bool(passed),
            "extract_command": pair_raw_cmd,
        })
    first_last = diff_rgb(pair_raw[0], pair_raw[359])
    first_last_pass = first_last["mean_abs_diff_rgb"] >= 0.5 and first_last["changed_pixel_ratio_threshold_gt_8"] >= 0.01

    # 8) consistency with render_log.json
    render_log = json.load(open(render_log_path, "r", encoding="utf-8")) if os.path.exists(render_log_path) else None
    render_consistency = {
        "render_log_present": render_log is not None,
        "render_log_pass": bool(render_log and render_log.get("pass")),
        "render_log_exit_code_zero": bool(render_log and render_log.get("exit_code") == 0),
        "render_log_output_sha256_matches_video": bool(render_log and render_log.get("output", {}).get("sha256") == video_sha),
        "render_log_output_bytes_matches_video": bool(render_log and render_log.get("output", {}).get("bytes") == video_bytes),
        "render_log_r3f_frame_handles_cleared_360": bool(render_log and render_log.get("log_scan", {}).get("r3f_frame_handle_cleared") == expected["frame_count"]),
        "render_log_delay_render_failures_zero": bool(render_log and render_log.get("log_scan", {}).get("frame_delay_render_timeout_failures") == 0),
        "render_log_webgl_context_lost_zero": bool(render_log and render_log.get("log_scan", {}).get("webgl_context_lost_lines") == 0),
    }
    render_consistency["pass"] = all(render_consistency.values())

    integrity = {
        "schema": "stage36.pipeline_validation.video_integrity.v1",
        "generated_at_utc": generated_at,
        "command": "python scripts/validate_video.py",
        "purpose": "Technical validation sample only; NOT a Stage36 course asset.",
        "video": {
            "path": "outputs/pipeline_validation.mp4",
            "bytes": video_bytes,
            "sha256": video_sha,
        },
        "expected": expected,
        "ffprobe": {
            "command": ffprobe_cmd,
            "exit_code": probe_res["exit_code"],
            "seconds": probe_res["seconds"],
            "format": {
                "format_name": fmt.get("format_name"),
                "duration": fmt.get("duration"),
                "size": fmt.get("size"),
                "bit_rate": fmt.get("bit_rate"),
                "nb_streams": fmt.get("nb_streams"),
            },
            "video_stream": {
                "index": vs.get("index"),
                "codec_name": vs.get("codec_name"),
                "codec_long_name": vs.get("codec_long_name"),
                "profile": vs.get("profile"),
                "width": vs.get("width"),
                "height": vs.get("height"),
                "pix_fmt": vs.get("pix_fmt"),
                "color_range": vs.get("color_range"),
                "color_space": vs.get("color_space"),
                "r_frame_rate": r_frame_rate,
                "avg_frame_rate": avg_frame_rate,
                "time_base": vs.get("time_base"),
                "nb_frames": vs.get("nb_frames"),
                "nb_read_frames": vs.get("nb_read_frames"),
                "duration": vs.get("duration"),
                "bit_rate": vs.get("bit_rate"),
            },
            "audio_stream_count": len(audio_streams),
            "stream_count": len(streams),
            "stream_checks": stream_checks,
            "stream_checks_pass": all(stream_checks.values()),
            "pix_fmt_note": "Remotion feeds MJPEG (full-range) frames to libx264 with -pix_fmt yuv420p; ffprobe reports yuvj420p (full-range H.264 YUV 4:2:0). This is valid H.264 and decodes fully; the requested container codec/dimensions/fps are satisfied.",
        },
        "full_decode": {
            "command": decode_cmd,
            "exit_code": decode["exit_code"],
            "seconds": decode["seconds"],
            "stderr": decode["stderr"],
            "stdout": decode["stdout"],
            "log": "evidence/logs/ffmpeg_decode.log",
            "pass": bool(decode_pass),
        },
        "render_log_consistency": render_consistency,
    }
    integrity["checks"] = {
        "video_sha256_64_hex": len(video_sha) == 64,
        "stream_checks_pass": all(stream_checks.values()),
        "full_decode_pass": bool(decode_pass),
        "render_log_consistency_pass": render_consistency["pass"],
    }
    integrity["pass"] = all(integrity["checks"].values())

    frame_validation = {
        "schema": "stage36.pipeline_validation.frame_validation.v1",
        "generated_at_utc": generated_at,
        "command": "python scripts/validate_video.py",
        "video_path": "outputs/pipeline_validation.mp4",
        "video_sha256": video_sha,
        "expected_frame_count": expected["frame_count"],
        "all_frame_luma_scan": luma_summary,
        "all_frame_adjacent_difference": adjacent_summary,
        "framemd5_scan": framemd5_summary,
        "sampled_frames": sampled_output,
        "first_middle_last": {
            "first": next(x for x in sampled_output if x["frame_index"] == 0),
            "middle": next(x for x in sampled_output if x["frame_index"] == 180),
            "last": next(x for x in sampled_output if x["frame_index"] == 359),
        },
        "consecutive_sampled_pairs": consecutive_results,
        "first_vs_last": {
            **first_last,
            "threshold_mean_abs_diff_rgb": 0.5,
            "threshold_changed_pixel_ratio": 0.01,
            "pass": bool(first_last_pass),
        },
        "checks": {
            "sampled_frame_count_5": len(sampled_output) == len(SAMPLE_INDICES),
            "all_sampled_frames_pass": all(x["pass"] for x in sampled_output),
            "first_frame_non_blank": sampled_output[0]["pass"],
            "middle_frame_180_non_blank": next(x for x in sampled_output if x["frame_index"] == 180)["pass"],
            "last_frame_359_non_blank": sampled_output[-1]["pass"],
            "all_frames_non_blank": luma_summary["all_frames_non_blank"],
            "all_frame_indices_contiguous": luma_summary["frame_indices_contiguous_0_to_359"],
            "all_adjacent_pairs_differ": adjacent_summary["all_adjacent_pairs_differ"],
            "framemd5_frame_count_360": len(md5s) == expected["frame_count"],
            "framemd5_all_frames_unique": framemd5_summary["all_frames_unique"],
            "framemd5_no_identical_adjacent_frames": len(identical_adjacent) == 0,
            "framemd5_first_differs_from_last": framemd5_summary["first_differs_from_last"],
            "all_sampled_consecutive_pairs_pass": all(x["pass"] for x in consecutive_results),
            "first_vs_last_pass": bool(first_last_pass),
            "luma_YAVG_scene_varies": luma_summary["YAVG_values_all_scene_not_constant"],
        },
    }
    frame_validation["pass"] = all(frame_validation["checks"].values())

    with open(os.path.join(evidence, "video_integrity.json"), "w", encoding="utf-8") as f:
        json.dump(integrity, f, indent=2, ensure_ascii=False)
        f.write("\n")
    with open(os.path.join(evidence, "frame_validation.json"), "w", encoding="utf-8") as f:
        json.dump(frame_validation, f, indent=2, ensure_ascii=False)
        f.write("\n")

    summary = {
        "video_sha256": video_sha,
        "bytes": video_bytes,
        "video_integrity_pass": integrity["pass"],
        "stream_checks": stream_checks,
        "full_decode_exit_code": decode["exit_code"],
        "render_log_consistency_pass": render_consistency["pass"],
        "frame_validation_pass": frame_validation["pass"],
        "frame_checks": frame_validation["checks"],
        "luma_summary": {k: v for k, v in luma_summary.items()},
        "adjacent_summary": {k: v for k, v in adjacent_summary.items() if k != "all_pair_values"},
        "framemd5_summary": {k: v for k, v in framemd5_summary.items() if k != "frame_md5_list"},
        "consecutive_pairs": [{k: v for k, v in x.items() if k != "extract_command"} for x in consecutive_results],
        "first_vs_last": {k: v for k, v in first_last.items()},
        "sampled_frames_brief": [{k: x[k] for k in ("frame_index", "png_path", "png_sha256", "png_bytes", "raw_stats", "blank", "pass")} for x in sampled_output],
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    if not (integrity["pass"] and frame_validation["pass"]):
        sys.exit(1)


if __name__ == "__main__":
    main()