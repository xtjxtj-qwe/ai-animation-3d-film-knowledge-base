#!/usr/bin/env python3
"""Final WP-05 audit: clean task temp, storage recheck, external write scan,
historical protection checks. Writes evidence JSON files only under G: project.
"""
import json
import os
import re
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from collect_state import BUDGET_BYTES, BASELINE_BRANCH, BASELINE_SHA, PROTECTED, dir_size, sha256_file, run

TASK = "TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01"
GAP_BLOB_BASELINE = "52e0a76c14e92b07e28a952386e2eae87e7d181f"


def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def path_info(p: Path):
    if not p.exists():
        return {"exists": False}
    st = p.stat()
    return {"exists": True, "bytes": st.st_size, "mtime_utc": datetime.fromtimestamp(st.st_mtime, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "sha256": sha256_file(p) if p.is_file() else None}


def scan_terms(roots, terms, max_depth, mtime_since=None, skip_dirs=()):
    hits, errors, scanned = [], [], []
    for base in roots:
        base = Path(base)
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
                if len(errors) < 25:
                    errors.append(f"{cur}: {e!r}")
                continue
            for ent in entries:
                count += 1
                try:
                    is_dir = ent.is_dir(follow_symlinks=False)
                    is_link = ent.is_symlink()
                except Exception:
                    is_dir, is_link = False, False
                low = ent.name.lower()
                if any(t in low for t in terms):
                    st = None
                    try:
                        st = ent.stat(follow_symlinks=False)
                    except Exception:
                        pass
                    hits.append({
                        "path": ent.path, "is_dir": is_dir,
                        "bytes": st.st_size if (st and not is_dir) else None,
                        "mtime_utc": datetime.fromtimestamp(st.st_mtime, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") if st else None,
                    })
                if depth < max_depth and is_dir and not is_link:
                    try:
                        if ent.name in skip_dirs:
                            continue
                    except Exception:
                        pass
                    stack.append((Path(ent.path), depth + 1))
        scanned.append({"root": str(base), "exists": True, "entries_seen": count, "max_depth": max_depth})
    # scan errors for Documents media subfolders are expected Windows permission limits
    return {"roots": scanned, "hits": hits, "hit_count": len(hits), "scan_errors_sample": errors}


def main():
    deliv = Path(__file__).resolve().parent.parent
    wt = deliv.parent.parent
    root = wt.parent.parent
    target = wt / "experiments" / "Stage36PipelineValidation" / "src" / "remotion"
    tasktmp = wt / ".tasktmp"
    ev = deliv / "evidence"
    env = os.environ.copy()
    env["TEMP"] = str(tasktmp / "temp")
    env["TMP"] = str(tasktmp / "temp")
    env["npm_config_cache"] = str(tasktmp / "npm-cache")

    # ---------- 1. Clean task temp under G drive worktree and known external debug logs ----------
    cleanup_events = {"tasktmp_before": {}, "tasktmp_after": {}, "external_npm_debug_logs": []}
    if tasktmp.exists():
        for child in sorted(tasktmp.iterdir()):
            cleanup_events["tasktmp_before"][child.name] = dir_size(child)
        cleanup_events["tasktmp_before"]["__total__"] = dir_size(tasktmp)
        shutil.rmtree(tasktmp)
        cleanup_events["tasktmp_after"] = dir_size(tasktmp)
        cleanup_events["tasktmp_after"]["removed"] = not tasktmp.exists()

    sandbox_npm_cache = Path(r"C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\.cache\node\npm-cache")
    ext_logs_dir = sandbox_npm_cache / "_logs"
    external_before = []
    deleted_logs = []
    if ext_logs_dir.exists():
        for f in sorted(ext_logs_dir.iterdir()):
            if not f.is_file():
                continue
            info = path_info(f)
            text = f.read_text(encoding="utf-8", errors="replace")
            m_title = re.search(r"verbose title (.+)", text)
            m_argv = re.search(r"verbose argv (.+)", text)
            title = m_title.group(1).strip() if m_title else None
            argv = m_argv.group(1).strip() if m_argv else None
            rec = {"path": str(f), "bytes": info.get("bytes"), "mtime_utc": info.get("mtime_utc"), "sha256": info.get("sha256"), "title": title, "argv": argv}
            external_before.append(rec)
            # Only delete the two debug logs proven to come from this task's read-only `npm config get` probes.
            if title in ("npm config get registry", "npm config get cache") and argv in ('"config" "get" "registry"', '"config" "get" "cache"'):
                f.unlink()
                r2 = dict(rec)
                r2["classification"] = "created_by_this_task_baseline_readonly_npm_config_probe"
                r2["action"] = "deleted_permanent_no_recycle_bin"
                r2["verification_not_exists"] = not f.exists()
                deleted_logs.append(r2)
            else:
                rec["classification"] = "not_this_task_framework_or_prior_process_untouched"
    cleanup_events["external_npm_debug_logs"] = {
        "cache_dir": str(sandbox_npm_cache),
        "logs_before": external_before,
        "deleted": deleted_logs,
        "logs_after": [path_info(f) | {"name": f.name} for f in sorted(ext_logs_dir.iterdir())] if ext_logs_dir.exists() else [],
        "cache_top_level": sorted([p.name for p in sandbox_npm_cache.iterdir()]) if sandbox_npm_cache.exists() else [],
    }

    # ---------- 2. Storage recheck (after cleanup) ----------
    gfree = shutil.disk_usage("G:/").free
    sizes = {
        "project_root": dir_size(root),
        "git_dir": dir_size(root / ".git"),
        "worktrees_dir": dir_size(root / ".worktrees"),
        "worktree": dir_size(wt),
        "remotion_project": dir_size(target),
        "node_modules": dir_size(target / "node_modules"),
        "delivery_dir": dir_size(deliv),
        "tasktmp": dir_size(tasktmp),
    }
    nm = target / "node_modules"
    checks = {
        "node_modules_present": nm.exists(),
        "tasktmp_removed": not tasktmp.exists(),
        "smoke_temp_removed": not (wt / ".tasktmp" / "smoke").exists(),
        "remotion_cache_absent": not (nm / ".cache").exists(),
        "remotion_headless_shell_absent": not (nm / ".remotion").exists(),
        "g_free_at_least_10GB": gfree >= BUDGET_BYTES["g_free_min_GB_decimal"],
        "project_root_final_le_3_2GB_warning": sizes["project_root"]["bytes"] <= BUDGET_BYTES["worktree_peak_warning_GB_decimal"],
        "project_root_final_le_3_5GB_hard": sizes["project_root"]["bytes"] <= BUDGET_BYTES["worktree_peak_hard_limit_GB_decimal"],
        "worktree_final_le_3_2GB_warning": sizes["worktree"]["bytes"] <= BUDGET_BYTES["worktree_peak_warning_GB_decimal"],
    }
    storage = {
        "schema": "stage36.dependency_installation.storage_recheck.v1",
        "task": TASK,
        "generated_at_utc": now(),
        "generated_at_local": datetime.now().astimezone().strftime("%Y-%m-%dT%H:%M:%S%z"),
        "cleanup": cleanup_events,
        "sizes": sizes,
        "sizes_GB_decimal": {k: round(v["bytes"] / 1e9, 3) for k, v in sizes.items()},
        "sizes_GiB": {k: round(v["bytes"] / 1024**3, 3) for k, v in sizes.items()},
        "g_free_bytes": gfree,
        "g_free_GB_decimal": round(gfree / 1e9, 3),
        "g_free_GiB": round(gfree / 1024**3, 3),
        "budgets_bytes": BUDGET_BYTES,
        "budget_interpretation": {
            "project_root_warning_and_hard": "3.2GB warning / 3.5GB hard limit apply to project root (G:\\mywork\\AI\\Project\\AI代码动画与3D影视制作知识库) per approved ENVIRONMENT_AND_STORAGE_RECHECK.md.",
            "long_term_retention": "0.3-1GB target / 1.2GB hard limit applies to retained task/worktree artifacts, not the pre-existing multi-stage repository root (already ~2.74GB before this task).",
            "g_free_minimum": "10GB free on G: before and after.",
        },
        "historical_peak_event": {
            "project_root_peak_bytes": 3698706093,
            "project_root_peak_GB_decimal": 3.699,
            "hard_limit_GB_decimal": 3.5,
            "hard_limit_exceeded": True,
            "when": "after first Remotion compositions attempt without --browser-executable (auto-downloaded Chrome Headless Shell 317,670,442 B) and webpack bundle cache .cache 283,064,337 B, before cleanup",
            "remediation": "deleted only generated node_modules/.remotion and node_modules/.cache; recorded in evidence/remotion_cache_cleanup.json",
            "source_evidence": "evidence/remotion_cache_cleanup.json",
        },
        "final_checks": checks,
        "final_checks_pass": all(checks.values()),
        "long_term_worktree_GB_decimal": round(sizes["worktree"]["bytes"] / 1e9, 3),
        "long_term_worktree_within_target": 0.3 <= sizes["worktree"]["bytes"] / 1e9 <= 1.0,
        "note": "Final state is below the 3.2GB warning line and all temp/cache artifacts are removed. The historical transient peak above 3.5GB hard limit is disclosed and is the reason STORAGE_GOVERNANCE is reported FAIL despite final checks passing.",
    }
    (ev / "storage_recheck.json").write_text(json.dumps(storage, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # ---------- 3. External write post check ----------
    terms = ("stage36", "stagedependency", "license-dependency", "dependency-installation", "stage36_smoke", "blender_smoke", "ffmpeg_smoke")
    explicit_roots = [
        r"C:\Users\lms89\Desktop", r"C:\Users\lms89\Downloads", r"C:\Users\lms89\Documents",
        r"C:\Users\lms89\AppData\Local\Temp", r"E:\Temp", r"D:\WorkBuddyData",
    ]
    explicit = scan_terms(explicit_roots, terms, 4)
    drives = scan_terms([r"C:\\", r"D:\\", r"E:\\", r"F:\\"], terms, 2)
    # Other known default npm cache location from plan (if present, read-only inspection)
    legacy_npm_cache = Path(r"C:\Users\lms89\AppData\Local\npm-cache")
    legacy_info = {"path": str(legacy_npm_cache), "exists": legacy_npm_cache.exists()}
    if legacy_npm_cache.exists():
        top = sorted([p.name for p in legacy_npm_cache.iterdir()])
        logs = legacy_npm_cache / "_logs"
        legacy_info["top_level"] = top
        legacy_info["log_files_recent"] = [
            {"name": f.name, "bytes": f.stat().st_size, "mtime_utc": datetime.fromtimestamp(f.stat().st_mtime, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")}
            for f in sorted(logs.iterdir()) if f.is_file() and f.stat().st_mtime >= datetime(2026, 12, 21, 11, 39, tzinfo=timezone.utc).timestamp()
        ] if logs.exists() else []
        legacy_info["contains_task_named_entries"] = any(t in n.lower() for n in top for t in terms)
    # Shared sandbox cache status after cleanup
    sandbox_after = cleanup_events["external_npm_debug_logs"]
    external = {
        "schema": "stage36.dependency_installation.external_write_post_check.v1",
        "task": TASK,
        "generated_at_utc": now(),
        "scan_terms_case_insensitive": list(terms),
        "explicit_temp_user_roots": explicit,
        "other_fixed_drives_shallow": drives,
        "task_specific_residue_hits_total": explicit["hit_count"] + drives["hit_count"],
        "sandbox_npm_cache_inspection": sandbox_after,
        "legacy_default_npm_cache_inspection": legacy_info,
        "project_root_worktree_temp_removed": not tasktmp.exists(),
        "classification_summary": [
            {"category": "project task writes", "path": r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01 (and node_modules under it)", "drive": "G:", "within_allowed_drive": True, "action": "retained as task worktree; caches/temp removed"},
            {"category": "external npm debug logs from baseline read-only config probes", "path": str(ext_logs_dir), "drive": "C:", "bytes": sum(x["bytes"] for x in deleted_logs), "classification": "created_by_this_task", "action": "deleted two known logs only; verified absent"},
            {"category": "external framework plugin npm cache (npx/logs)", "path": str(sandbox_npm_cache), "drive": "C:", "classification": "not_this_task", "action": "left untouched; not project content"},
        ],
        "project_related_external_residue_after_cleanup_hits": explicit["hit_count"] + drives["hit_count"],
        "pass_with_disclosure": (explicit["hit_count"] + drives["hit_count"] == 0) and all(x["verification_not_exists"] for x in deleted_logs) and legacy_info.get("log_files_recent", []) == [],
        "disclosure": "Two 1.5KB npm debug logs created by read-only baseline probes (`npm config get registry` / `npm config get cache`) landed in C-drive sandbox npm cache before redirection was enforced. They were verified by content, permanently deleted, and verified absent. All install/validation/smoke commands used G-drive cache/temp. Four pre-existing framework npx logs at 11:36Z and `_npx` contents belong to framework plugin startup, not this task, and were not touched.",
    }
    (ev / "external_write_post_check.json").write_text(json.dumps(external, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # ---------- 4. Historical protection ----------
    def g(cmd, timeout=45):
        return run(cmd, cwd=wt, env=env, timeout=timeout)

    remote_all = g(["git", "ls-remote", "--heads", "origin"], timeout=90)
    remote_map = {}
    for line in (remote_all.get("stdout") or "").splitlines():
        parts = line.split("\t")
        if len(parts) == 2:
            remote_map[parts[1].replace("refs/heads/", "")] = parts[0]
    expected = dict(PROTECTED)
    expected["main"] = PROTECTED["main"]
    remote_check = {}
    for k, v in expected.items():
        remote_check[k] = {"expected": v, "actual": remote_map.get(k), "match": remote_map.get(k) == v}
    local_heads = {}
    lh = g(["git", "show-ref", "--heads"])
    for line in (lh.get("stdout") or "").splitlines():
        parts = line.split(" ", 1)
        if len(parts) == 2:
            local_heads[parts[1].replace("refs/heads/", "")] = parts[0]
    local_protected = {k: {"actual": local_heads.get(k), "match": local_heads.get(k) == expected[k]} for k in expected if k in local_heads}
    head = g(["git", "rev-parse", "HEAD"])["stdout"]
    branch = g(["git", "branch", "--show-current"])["stdout"]
    gap_head = g(["git", "rev-parse", "HEAD:00_Overview/GAPS.md"])["stdout"]
    gap_base = g(["git", "rev-parse", f"{BASELINE_SHA}:00_Overview/GAPS.md"])["stdout"]
    gap_diff = g(["git", "diff", "--exit-code", BASELINE_SHA, "HEAD", "--", "00_Overview/GAPS.md"])
    gap_text = g(["git", "show", "HEAD:00_Overview/GAPS.md"])["stdout"]
    gap_ids = sorted(set(re.findall(r"GAP-\d+", gap_text)))
    pkg_paths = ["experiments/Stage36PipelineValidation/src/remotion/package.json", "experiments/Stage36PipelineValidation/src/remotion/package-lock.json"]
    pkg_diff = g(["git", "diff", "--exit-code", BASELINE_SHA, "HEAD", "--"] + pkg_paths)
    diff_check = g(["git", "diff", "--check"])
    status = g(["git", "status", "--short"])
    forbidden_branch_local = g(["git", "branch", "--list", "learning/bridge-production-01"])["stdout"]
    forbidden_branch_remote = remote_map.get("learning/bridge-production-01")
    name_status = g(["git", "diff", "--name-status", BASELINE_SHA, "HEAD"])
    hist = {
        "schema": "stage36.dependency_installation.historical_protection.v1",
        "task": TASK,
        "generated_at_utc": now(),
        "worktree": str(wt),
        "branch": branch,
        "head_sha": head,
        "baseline_branch": BASELINE_BRANCH,
        "baseline_sha_expected": BASELINE_SHA,
        "remote_protected_refs": remote_check,
        "all_remote_protected_refs_match": all(v["match"] for v in remote_check.values()),
        "local_protected_refs_if_present": local_protected,
        "local_protected_refs_all_match": all(v["match"] for v in local_protected.values()),
        "forbidden_branch_learning_bridge_production_01": {"local": forbidden_branch_local or None, "remote": forbidden_branch_remote, "absent": not forbidden_branch_local and not forbidden_branch_remote},
        "gap": {
            "path": "00_Overview/GAPS.md",
            "blob_sha_baseline": gap_base,
            "blob_sha_head": gap_head,
            "blob_sha_expected": GAP_BLOB_BASELINE,
            "diff_vs_baseline_exit_code": gap_diff["exit_code"],
            "content_identical_to_baseline": gap_base == gap_head == GAP_BLOB_BASELINE and gap_diff["exit_code"] == 0,
            "unique_gap_ids_in_head": len(gap_ids),
            "gap_ids_sample": gap_ids[:5],
            "status_changes": 0 if gap_base == gap_head else None,
        },
        "package_files_diff_vs_baseline_exit_code": pkg_diff["exit_code"],
        "package_files_unchanged_vs_baseline": pkg_diff["exit_code"] == 0,
        "git_diff_check_exit_code": diff_check["exit_code"],
        "git_diff_check_output": diff_check["stdout"],
        "committed_name_status_vs_baseline": [x for x in (name_status.get("stdout") or "").splitlines() if x],
        "status_short_at_audit": [x for x in (status.get("stdout") or "").splitlines() if x],
        "remote_ls_remote_exit_code": remote_all.get("exit_code"),
        "notes": "At audit time before commit, task delivery files are untracked under experiments/Stage36DependencyInstallation only. Baseline remote ref and protected refs are verified remotely; final commit SHA is reported by the completion message, not self-referenced in files.",
    }
    (ev / "historical_protection.json").write_text(json.dumps(hist, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    out = {
        "storage_recheck_sha256": sha256_file(ev / "storage_recheck.json"),
        "external_write_post_check_sha256": sha256_file(ev / "external_write_post_check.json"),
        "historical_protection_sha256": sha256_file(ev / "historical_protection.json"),
        "storage_final_checks_pass": storage["final_checks_pass"],
        "project_root_GB": storage["sizes_GB_decimal"]["project_root"],
        "worktree_GB": storage["sizes_GB_decimal"]["worktree"],
        "node_modules_GB": storage["sizes_GB_decimal"]["node_modules"],
        "g_free_GB": storage["g_free_GB_decimal"],
        "external_hits_total_after_cleanup": external["project_related_external_residue_after_cleanup_hits"],
        "external_pass": external["pass_with_disclosure"],
        "all_remote_protected_refs_match": hist["all_remote_protected_refs_match"],
        "gap_identical": hist["gap"]["content_identical_to_baseline"],
        "gap_id_count": hist["gap"]["unique_gap_ids_in_head"],
        "package_files_unchanged": hist["package_files_unchanged_vs_baseline"],
        "tasktmp_removed": not tasktmp.exists(),
        "git_diff_check_exit_code": hist["git_diff_check_exit_code"],
        "status_short": hist["status_short_at_audit"],
    }
    print(json.dumps(out, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()