#!/usr/bin/env python3
"""Collect pre/post install environment, storage and package state for TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01.

Usage:
  python scripts/collect_state.py --phase pre
  python scripts/collect_state.py --phase post
Outputs evidence/pre_install_state.json or evidence/post_install_state.json.
SHA-256 and byte counts are computed over exact raw file bytes (no normalization).
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

TASK = "TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01"
BASELINE_BRANCH = "audit/stage36-license-dependency-fix-01"
BASELINE_SHA = "1c50140e18859b40b95690c40bcbe2b92e66b815"
PROTECTED = {
    "main": "2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f",
    "archive/stage24-bridge-foundation-01": "7d619ea0531f01777b3410d651f2c0c25429edde",
    "archive/stage25-bridge-foundation-01": "0deb0e13a17fe498653f23408901c6418c5f27a3",
    "archive/stage35-ero-07": "0047d59087b8266cf361a6a3bf7d58ee4e126fc0",
    BASELINE_BRANCH: BASELINE_SHA,
}
BUDGET_BYTES = {
    "worktree_peak_warning_GB_decimal": int(3.2 * 1_000_000_000),
    "worktree_peak_warning_GiB": int(3.2 * 1024**3),
    "worktree_peak_hard_limit_GB_decimal": int(3.5 * 1_000_000_000),
    "worktree_peak_hard_limit_GiB": int(3.5 * 1024**3),
    "long_term_target_low_GB_decimal": int(0.3 * 1_000_000_000),
    "long_term_target_high_GB_decimal": int(1.0 * 1_000_000_000),
    "long_term_hard_limit_GB_decimal": int(1.2 * 1_000_000_000),
    "g_free_min_GB_decimal": int(10 * 1_000_000_000),
}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def run(cmd, cwd=None, timeout=30, env=None):
    try:
        p = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace")
        return {"command": cmd, "exit_code": p.returncode, "stdout": p.stdout.strip(), "stderr": p.stderr.strip()}
    except Exception as e:
        return {"command": cmd, "exit_code": None, "error": repr(e)}


def dir_size(path: Path):
    total = 0
    files = 0
    if not path.exists():
        return {"exists": False, "bytes": 0, "files": 0}
    for root, dirs, names in os.walk(path, followlinks=False):
        # Do not traverse junctions/symlinks (treat as links, not target content)
        keep = []
        for d in dirs:
            fp = Path(root) / d
            try:
                if fp.is_symlink() or os.path.isjunction(fp):
                    continue
            except Exception:
                pass
            keep.append(d)
        dirs[:] = keep
        for n in names:
            fp = Path(root) / n
            try:
                if fp.is_symlink():
                    continue
                total += fp.stat().st_size
                files += 1
            except OSError:
                pass
    return {"exists": True, "bytes": total, "files": files}


def file_info(path: Path):
    if not path.exists():
        return {"path": str(path), "exists": False}
    return {"path": str(path), "exists": True, "bytes": path.stat().st_size, "sha256": sha256_file(path)}


def external_scan():
    roots = [
        Path(r"C:\Users\lms89\Desktop"),
        Path(r"C:\Users\lms89\Downloads"),
        Path(r"C:\Users\lms89\Documents"),
        Path(r"C:\Users\lms89\AppData\Local\Temp"),
        Path(r"E:\Temp"),
        Path(r"D:\WorkBuddyData"),
    ]
    terms = ("stage36", "stagedependency", "stagedependencyinstallation", "license-dependency", "dependency-installation")
    hits, scanned, errors = [], [], []
    for base in roots:
        if not base.exists():
            scanned.append({"root": str(base), "exists": False})
            continue
        count = 0
        stack = [(base, 0)]
        while stack:
            cur, depth = stack.pop()
            try:
                entries = list(os.scandir(cur))
            except Exception as e:
                if len(errors) < 20:
                    errors.append(f"{cur}: {e!r}")
                continue
            for ent in entries:
                count += 1
                name = ent.name.lower()
                if any(t in name for t in terms):
                    try:
                        size = ent.stat(follow_symlinks=False).st_size if ent.is_file(follow_symlinks=False) else None
                    except Exception:
                        size = None
                    hits.append({"path": ent.path, "is_dir": ent.is_dir(follow_symlinks=False), "bytes": size})
                if depth < 4 and ent.is_dir(follow_symlinks=False):
                    try:
                        if not ent.is_symlink():
                            stack.append((Path(ent.path), depth + 1))
                    except Exception:
                        pass
        scanned.append({"root": str(base), "exists": True, "entries_seen": count})
    # Shallow top-level scan of other fixed drives (depth <= 2) for project-named residue
    for drive in ("D:\\", "E:\\", "F:\\", "C:\\"):
        base = Path(drive)
        if not base.exists():
            continue
        count = 0
        stack = [(base, 0)]
        while stack:
            cur, depth = stack.pop()
            try:
                entries = list(os.scandir(cur))
            except Exception:
                continue
            for ent in entries:
                count += 1
                name = ent.name.lower()
                if any(t in name for t in terms):
                    try:
                        size = ent.stat(follow_symlinks=False).st_size if ent.is_file(follow_symlinks=False) else None
                    except Exception:
                        size = None
                    p = ent.path
                    if not any(p == h["path"] for h in hits):
                        hits.append({"path": p, "is_dir": ent.is_dir(follow_symlinks=False), "bytes": size})
                if depth < 2 and ent.is_dir(follow_symlinks=False):
                    try:
                        if not ent.is_symlink():
                            stack.append((Path(ent.path), depth + 1))
                    except Exception:
                        pass
        scanned.append({"root": drive, "exists": True, "entries_seen": count, "max_depth": 2})
    return {
        "match_terms_case_insensitive": list(terms),
        "depth_limit": 4,
        "roots": scanned,
        "hits": hits,
        "hit_count": len(hits),
        "scan_errors_sample": errors,
        "note": "Explicitly skips framework runtime metadata paths not matching names; any hit must be investigated and not silently deleted.",
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--phase", choices=["pre", "post"], required=True)
    args = ap.parse_args()
    deliv = Path(__file__).resolve().parent.parent
    wt = deliv.parent.parent  # worktree root
    root = wt.parent.parent  # main project root on G:
    target = wt / "experiments" / "Stage36PipelineValidation" / "src" / "remotion"
    env = os.environ.copy()
    env["TEMP"] = str(wt / ".tasktmp" / "temp")
    env["TMP"] = str(wt / ".tasktmp" / "temp")
    env["npm_config_cache"] = str(wt / ".tasktmp" / "npm-cache")

    def g(cmd, timeout=30):
        return run(cmd, cwd=wt, env=env, timeout=timeout)

    git_status = g(["git", "status", "--short"])
    remote_refs = g(["git", "ls-remote", "--heads", "origin", "audit/stage36-license-dependency-fix-01", "main", "archive/stage24-bridge-foundation-01", "archive/stage25-bridge-foundation-01", "archive/stage35-ero-07"], timeout=45)
    remote_map = {}
    for line in (remote_refs.get("stdout") or "").splitlines():
        parts = line.split("\t")
        if len(parts) == 2:
            remote_map[parts[1].replace("refs/heads/", "")] = parts[0]

    pkg_json = target / "package.json"
    pkg_lock = target / "package-lock.json"
    lock_summary = {}
    if pkg_lock.exists():
        lock = json.loads(pkg_lock.read_text(encoding="utf-8"))
        hosts = {}
        for v in lock.get("packages", {}).values():
            r = v.get("resolved")
            if r:
                from urllib.parse import urlparse
                h = urlparse(r).netloc
                hosts[h] = hosts.get(h, 0) + 1
        lock_summary = {
            "lockfileVersion": lock.get("lockfileVersion"),
            "packages_including_root": len(lock.get("packages", {})),
            "non_root_package_entries": max(0, len(lock.get("packages", {})) - 1),
            "resolved_hosts": hosts,
            "root_package": lock.get("packages", {}).get("", {}),
        }

    node_modules = target / "node_modules"
    direct = [
        "remotion", "@remotion/cli", "@remotion/renderer", "@remotion/three",
        "react", "react-dom", "three", "@react-three/fiber",
        "typescript", "@types/react", "@types/react-dom", "@types/three",
    ]
    installed = {}
    for name in direct:
        p = node_modules / Path(*name.split("/")) / "package.json"
        if p.exists():
            d = json.loads(p.read_text(encoding="utf-8"))
            installed[name] = {"version": d.get("version"), "license": d.get("license")}

    # sibling node_modules presence in Stage36 worktrees (read-only status)
    sibling_nm = []
    wts = root / ".worktrees"
    if wts.exists():
        for child in sorted(wts.iterdir()):
            if child.is_dir() and "stage36" in child.name.lower():
                nm = child / "experiments" / "Stage36PipelineValidation" / "src" / "remotion" / "node_modules"
                if nm.exists():
                    sibling_nm.append(str(nm))

    npm_exe = shutil.which("npm.cmd") or shutil.which("npm") or "npm.cmd"
    node_exe = shutil.which("node.exe") or shutil.which("node") or "node"
    blender_exe = r"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"
    chrome_exe = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    node_ver = g([node_exe, "--version"])
    npm_ver = g([npm_exe, "--version"])
    blender_ver = g([blender_exe, "--version"])
    ffmpeg_ver = g(["ffmpeg", "-version"])
    chrome_ver = g([chrome_exe, "--version"])
    reg_cfg = g(["git", "--version"])

    gfree = shutil.disk_usage("G:/").free
    state = {
        "schema": f"stage36.dependency_installation.{args.phase}_state.v1",
        "task": TASK,
        "phase": args.phase,
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "paths": {
            "project_root": str(root),
            "worktree": str(wt),
            "remotion_project": str(target),
            "delivery_dir": str(deliv),
            "tasktmp": str(wt / ".tasktmp"),
        },
        "git": {
            "branch": g(["git", "branch", "--show-current"])["stdout"],
            "head_sha": g(["git", "rev-parse", "HEAD"])["stdout"],
            "status_short": [x for x in (git_status.get("stdout") or "").splitlines() if x],
            "baseline_branch": BASELINE_BRANCH,
            "expected_baseline_sha": BASELINE_SHA,
            "remote_refs_expected": PROTECTED,
            "remote_refs_actual": remote_map,
            "remote_refs_match_protected": all(remote_map.get(k) == v for k, v in PROTECTED.items()),
            "remote_refs_ls_remote_exit_code": remote_refs.get("exit_code"),
            "gap_blob_sha_baseline": "52e0a76c14e92b07e28a952386e2eae87e7d181f",
            "gap_blob_sha_head": g(["git", "rev-parse", "HEAD:00_Overview/GAPS.md"])["stdout"],
        },
        "tools": {
            "node_version": node_ver.get("stdout", ""),
            "node_version_exit_code": node_ver.get("exit_code"),
            "node_executable": node_exe,
            "npm_version": npm_ver.get("stdout", ""),
            "npm_version_exit_code": npm_ver.get("exit_code"),
            "npm_executable": npm_exe,
            "python_version": g(["python", "--version"]).get("stdout", ""),
            "git_version": reg_cfg.get("stdout", ""),
            "blender_version": (blender_ver.get("stdout") or "").splitlines()[0] if (blender_ver.get("stdout") or "").splitlines() else "",
            "blender_version_exit_code": blender_ver.get("exit_code"),
            "ffmpeg_version": (ffmpeg_ver.get("stdout") or "").splitlines()[0] if (ffmpeg_ver.get("stdout") or "").splitlines() else "",
            "ffmpeg_version_exit_code": ffmpeg_ver.get("exit_code"),
            "chrome_version": chrome_ver.get("stdout", ""),
            "chrome_version_exit_code": chrome_ver.get("exit_code"),
            "npm_registry_config": g([npm_exe, "config", "get", "registry"]).get("stdout", ""),
            "npm_cache_config_effective_for_this_script": env["npm_config_cache"],
        },
        "package_files": {
            "package.json": file_info(pkg_json),
            "package-lock.json": file_info(pkg_lock),
            ".node-version": {"exists": (target / ".node-version").exists(), "content": (target / ".node-version").read_text(encoding="utf-8").strip() if (target / ".node-version").exists() else None},
            ".npmrc": {"exists": (target / ".npmrc").exists(), "content": (target / ".npmrc").read_text(encoding="utf-8") if (target / ".npmrc").exists() else None},
            "lock_summary": lock_summary,
        },
        "dependencies": {
            "target_node_modules_exists": node_modules.exists(),
            "target_node_modules_size": dir_size(node_modules),
            "installed_direct_packages": installed,
            "historical_stage36_worktrees_with_node_modules": sibling_nm,
        },
        "storage": {
            "g_free_bytes": gfree,
            "g_free_GB_decimal": round(gfree / 1e9, 3),
            "g_free_GiB": round(gfree / 1024**3, 3),
            "project_root_size": dir_size(root),
            "git_dir_size": dir_size(root / ".git"),
            "worktrees_dir_size": dir_size(root / ".worktrees"),
            "worktree_size": dir_size(wt),
            "remotion_project_size": dir_size(target),
            "tasktmp_size": dir_size(wt / ".tasktmp"),
            "budgets_bytes": BUDGET_BYTES,
        },
        "external_project_files_scan": external_scan() if args.phase == "pre" else None,
        "external_scan_note_post": "Task temp under G-drive worktree only; no external write commands were issued. See evidence/external_write_post_check.json for post-task explicit scan." if args.phase == "post" else None,
    }
    out = deliv / "evidence" / f"{args.phase}_install_state.json"
    out.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"out": str(out), "bytes": out.stat().st_size, "sha256": sha256_file(out)}, ensure_ascii=False))


if __name__ == "__main__":
    main()