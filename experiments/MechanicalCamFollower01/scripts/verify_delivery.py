import csv
import json
import os
import subprocess
import sys
from datetime import datetime

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalCamFollower01"
ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库"
FFPROBE = r"C:\Users\lms89\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffprobe.exe"


def lines(path):
    with open(path, newline="", encoding="utf-8") as fp:
        return list(csv.DictReader(fp))


def main():
    ok = True
    errors = []
    checks = []
    required = [
        "README.md",
        "LEARNING_REPORT.md",
        "blend/MechanicalCamFollower01.blend",
        "renders/MechanicalCamFollower01_8s.mp4",
        "docs/mechanism_data.csv",
        "docs/cam_profile.csv",
        "docs/contact_analysis.csv",
        "docs/pressure_angle_analysis.csv",
        "docs/motion_curves.png",
        "docs/contact_sheet.png",
        "docs/mechanism_analysis.md",
    ]
    for rel in required:
        path = os.path.join(BASE, rel.replace("/", os.sep))
        if not os.path.isfile(path) or os.path.getsize(path) == 0:
            ok = False
            errors.append("MISSING_OR_EMPTY: " + rel)
        else:
            checks.append(f"FILE {rel} {os.path.getsize(path)} bytes")

    expected_rows = {
        "docs/mechanism_data.csv": 192,
        "docs/contact_analysis.csv": 192,
        "docs/cam_profile.csv": 1440,
        "docs/pressure_angle_analysis.csv": 1441,
        "docs/ratio_comparison.csv": 1441,
        "docs/law_comparison.csv": 1441,
    }
    for rel, n in expected_rows.items():
        path = os.path.join(BASE, rel.replace("/", os.sep))
        if os.path.isfile(path):
            rows = lines(path)
            checks.append(f"ROWS {rel} {len(rows)} (expected {n})")
            if len(rows) != n:
                ok = False
                errors.append(f"ROW_COUNT {rel}: {len(rows)} != {n}")
        else:
            ok = False
            errors.append("MISSING_DATA " + rel)

    stills = [f for f in os.listdir(os.path.join(BASE, "renders", "stills")) if f.lower().endswith(".png")]
    checks.append(f"STILLS {len(stills)}")
    if len(stills) != 6:
        ok = False
        errors.append("STILL_COUNT " + str(len(stills)))

    summary_path = os.path.join(BASE, "docs", "mechanism_summary.json")
    if os.path.isfile(summary_path):
        with open(summary_path, encoding="utf-8") as fp:
            s = json.load(fp)
        checks.append("PROFILE_SELF_INTERSECTIONS " + str(s["profile_self_intersections"]))
        checks.append("PROFILE_MIN_CURVATURE_RADIUS_M " + str(s["profile_min_curvature_radius_m"]))
        checks.append("MAX_PENETRATION_M " + str(s["max_penetration_m"]))
        checks.append("MAX_SEPARATION_M " + str(s["max_separation_m"]))
        checks.append("MAX_PRESSURE_ANGLE_DEG " + str(s["max_pressure_angle_deg"]))
        checks.append("B_MAX_PRESSURE_ANGLE_DEG " + str(s["B_max_pressure_angle_deg"]))
        if s["profile_self_intersections"] != 0:
            ok = False
            errors.append("PROFILE_SELF_INTERSECTION")
        if s["max_penetration_m"] >= 0.001:
            ok = False
            errors.append("PENETRATION_EXCEEDS_0.001")
        if s["max_separation_m"] >= 0.001:
            ok = False
            errors.append("SEPARATION_EXCEEDS_0.001")
        for key in ("max_cam_origin_error_m", "max_follower_x_error_m", "max_follower_y_error_m"):
            if s[key] > 1e-9:
                ok = False
                errors.append(key + "=" + str(s[key]))
        if s["max_follower_rotation_deg"] > 1e-9:
            ok = False
            errors.append("FOLLOWER_ROTATION")
        if s["max_roller_rotation_deg"] > 1e-9:
            ok = False
            errors.append("ROLLER_SPIN")
    else:
        ok = False
        errors.append("MISSING_SUMMARY")

    video = os.path.join(BASE, "renders", "MechanicalCamFollower01_8s.mp4")
    if os.path.isfile(video):
        try:
            out = subprocess.check_output([
                FFPROBE, "-v", "error", "-select_streams", "v:0",
                "-show_entries", "stream=codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt",
                "-show_entries", "format=duration,size",
                "-of", "json", video,
            ], text=True)
            info = json.loads(out)
            stream = info["streams"][0]
            fmt = info["format"]
            checks.append("VIDEO " + json.dumps(stream, sort_keys=True))
            checks.append("VIDEO_FORMAT " + json.dumps(fmt, sort_keys=True))
            if stream.get("codec_name") != "h264":
                ok = False
                errors.append("VIDEO_CODEC")
            if (stream.get("width"), stream.get("height")) != (1280, 720):
                ok = False
                errors.append("VIDEO_SIZE")
            if stream.get("r_frame_rate") != "24/1":
                ok = False
                errors.append("VIDEO_FPS")
            if stream.get("nb_frames") != "192":
                ok = False
                errors.append("VIDEO_FRAMES")
            if abs(float(fmt.get("duration", 0.0)) - 8.0) > 0.01:
                ok = False
                errors.append("VIDEO_DURATION")
        except Exception as exc:
            ok = False
            errors.append("FFPROBE_FAILED: " + str(exc))
    else:
        ok = False
        errors.append("MISSING_VIDEO")

    # Git state: report branch and ensure every changed/untracked path is inside this experiment.
    try:
        branch = subprocess.check_output(["git", "-C", ROOT, "branch", "--show-current"], text=True).strip()
        status = subprocess.check_output(["git", "-C", ROOT, "status", "--porcelain"], text=True).splitlines()
        checks.append("GIT_BRANCH " + branch)
        outside = []
        for line in status:
            p = line[3:].strip().replace("\\", "/")
            if not p.startswith("experiments/MechanicalCamFollower01/"):
                outside.append(p)
        checks.append("GIT_CHANGED_LINES " + str(len(status)))
        if outside:
            checks.append("GIT_OUTSIDE " + str(outside[:10]))
        # Only warn for uncommitted outside files; fail if any outside change exists.
        if outside:
            ok = False
            errors.append("GIT_CHANGES_OUTSIDE_EXPERIMENT")
    except Exception as exc:
        ok = False
        errors.append("GIT_CHECK_FAILED: " + str(exc))

    text = []
    text.append("MechanicalCamFollower01 delivery verification")
    text.append("time: " + datetime.now().isoformat(timespec="seconds"))
    text.append("status: " + ("PASS" if ok else "FAIL"))
    text.append("")
    text.extend(checks)
    if errors:
        text.append("")
        text.append("ERRORS:")
        text.extend("  - " + e for e in errors)
    text_path = os.path.join(BASE, "docs", "verification.txt")
    with open(text_path, "w", encoding="utf-8") as fp:
        fp.write("\n".join(text) + "\n")
    print("\n".join(text))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
