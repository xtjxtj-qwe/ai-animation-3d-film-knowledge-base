#!/usr/bin/env python3
"""Post-install version, dependency integrity and Remotion load checks.

All temp/cache env vars are forced to G-drive worktree .tasktmp.
Reports use exact raw-byte SHA-256; no file normalization.
"""
import hashlib
import json
import os
import shutil
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

TASK = "TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01"
EXPECTED = {
    "remotion": "4.0.550",
    "@remotion/cli": "4.0.550",
    "@remotion/renderer": "4.0.550",
    "@remotion/three": "4.0.550",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "three": "0.160.0",
    "@react-three/fiber": "8.18.0",
    "typescript": "5.6.3",
    "@types/react": "18.3.12",
    "@types/react-dom": "18.3.1",
    "@types/three": "0.160.0",
}


def sha256_file(p: Path):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def run(cmd, cwd, env, timeout=240, log_path=None, append_log=False):
    t0 = time.time()
    p = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace")
    dur = round(time.time() - t0, 3)
    rec = {
        "command": cmd,
        "cwd": str(cwd),
        "exit_code": p.returncode,
        "duration_seconds": dur,
        "stdout": p.stdout,
        "stderr": p.stderr,
    }
    if log_path:
        mode = "a" if append_log else "w"
        with open(log_path, mode, encoding="utf-8", newline="\n") as f:
            f.write("$ " + " ".join(cmd) + "\n")
            f.write(f"exit_code={p.returncode} duration_seconds={dur}\n")
            f.write("--- stdout ---\n" + p.stdout + "\n")
            f.write("--- stderr ---\n" + p.stderr + "\n")
        rec["log_path"] = str(log_path)
    return rec


def main():
    deliv = Path(__file__).resolve().parent.parent
    wt = deliv.parent.parent
    target = wt / "experiments" / "Stage36PipelineValidation" / "src" / "remotion"
    logs = deliv / "evidence" / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    tasktmp = wt / ".tasktmp"
    env = os.environ.copy()
    env["TEMP"] = str(tasktmp / "temp")
    env["TMP"] = str(tasktmp / "temp")
    env["npm_config_cache"] = str(tasktmp / "npm-cache")
    env["npm_config_registry"] = "https://registry.npmmirror.com"
    node_exe = shutil.which("node.exe") or shutil.which("node") or "node"
    npm_exe = shutil.which("npm.cmd") or shutil.which("npm") or "npm.cmd"

    results = {}
    results["node"] = run([node_exe, "--version"], wt, env, log_path=logs / "version_node.log")
    results["npm"] = run([npm_exe, "--version"], wt, env, log_path=logs / "version_npm.log")
    results["python"] = run(["python", "--version"], wt, env, log_path=logs / "version_python.log")
    results["git"] = run(["git", "--version"], wt, env, log_path=logs / "version_git.log")
    results["blender"] = run([r"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe", "--version"], wt, env, log_path=logs / "version_blender.log")
    results["ffmpeg"] = run(["ffmpeg", "-version"], wt, env, log_path=logs / "version_ffmpeg.log")
    results["chrome"] = run([r"C:\Program Files\Google\Chrome\Application\chrome.exe", "--version"], wt, env, log_path=logs / "version_chrome.log")

    # npm dependencies tree
    results["npm_ls_depth0"] = run([npm_exe, "ls", "--depth=0"], target, env, timeout=120, log_path=logs / "npm_ls_depth0.log")
    all_res = run([npm_exe, "ls", "--all"], target, env, timeout=180, log_path=logs / "npm_ls_all.log")
    # summarize npm ls --all instead of embedding huge stdout
    ls_all_summary = {
        "exit_code": all_res["exit_code"],
        "duration_seconds": all_res["duration_seconds"],
        "stdout_lines": len(all_res["stdout"].splitlines()),
        "stderr_lines": len(all_res["stderr"].splitlines()),
        "stdout_contains_extraneous": "extraneous" in all_res["stdout"].lower(),
        "stdout_contains_invalid": "invalid" in all_res["stdout"].lower(),
        "stdout_contains_missing": "missing" in all_res["stdout"].lower(),
        "stdout_contains_problem": "npm error" in all_res["stdout"].lower() or "npm error" in all_res["stderr"].lower(),
        "stdout_tail": all_res["stdout"].splitlines()[-15:],
        "stderr_tail": all_res["stderr"].splitlines()[-15:],
        "log_path": "evidence/logs/npm_ls_all.log",
    }
    results["npm_ls_all_summary"] = ls_all_summary

    # Resolve key dependencies via require.resolve from project dir
    resolve_code = r"""
const names = ['remotion','@remotion/cli','@remotion/renderer','@remotion/three','react','react-dom','three','@react-three/fiber','typescript'];
for (const n of names) {
  const p = require.resolve(n, {paths: [process.cwd()]});
  console.log(n + '\t' + p);
}
"""
    results["require_resolve"] = run([node_exe, "-e", resolve_code], target, env, timeout=30, log_path=logs / "node_require_resolve.log")

    # exact direct-package versions and lock drift check across lockfile entries
    lock = json.loads((target / "package-lock.json").read_text(encoding="utf-8"))
    pkg = json.loads((target / "package.json").read_text(encoding="utf-8"))
    direct_versions = {}
    for n in EXPECTED:
        p = target / "node_modules" / Path(*n.split("/")) / "package.json"
        d = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        direct_versions[n] = {
            "installed_version": d.get("version"),
            "expected_version": EXPECTED[n],
            "matches": d.get("version") == EXPECTED[n],
            "license": d.get("license"),
        }
    present, missing, mismatches = 0, [], []
    for key, meta in lock.get("packages", {}).items():
        if not key.startswith("node_modules/"):
            continue
        p = target / key
        if p.exists():
            present += 1
            vp = p / "package.json"
            if vp.exists():
                try:
                    v = json.loads(vp.read_text(encoding="utf-8")).get("version")
                except Exception as e:
                    v = None
                    mismatches.append({"package": key, "error": repr(e)})
                if meta.get("version") and v != meta.get("version"):
                    mismatches.append({"package": key, "lock_version": meta.get("version"), "installed_version": v})
        else:
            missing.append({"package": key, "optional": bool(meta.get("optional"))})
    results["direct_package_versions"] = direct_versions
    results["lock_drift"] = {
        "lock_non_root_entries": len([k for k in lock.get("packages", {}) if k.startswith("node_modules/")]),
        "present_node_module_entries": present,
        "missing_entries_count": len(missing),
        "missing_optional_count": len([m for m in missing if m["optional"]]),
        "missing_non_optional": [m for m in missing if not m["optional"]],
        "missing_optional_sample": missing[:20],
        "version_mismatches": mismatches,
        "no_unexpected_drift": len(mismatches) == 0 and len([m for m in missing if not m["optional"]]) == 0,
    }

    # package files vs pre-install snapshot
    pre = json.loads((deliv / "evidence" / "pre_install_state.json").read_text(encoding="utf-8"))
    pk_info = {
        "package.json": {"bytes": (target / "package.json").stat().st_size, "sha256": sha256_file(target / "package.json")},
        "package-lock.json": {"bytes": (target / "package-lock.json").stat().st_size, "sha256": sha256_file(target / "package-lock.json")},
    }
    results["package_files_unchanged"] = {
        "package.json": pk_info["package.json"]["sha256"] == pre["package_files"]["package.json"]["sha256"],
        "package-lock.json": pk_info["package-lock.json"]["sha256"] == pre["package_files"]["package-lock.json"]["sha256"],
        "current": pk_info,
    }

    # TypeScript compile of the locked project
    results["tsc_no_emit"] = run([node_exe, "node_modules/typescript/bin/tsc", "--noEmit"], target, env, timeout=180, log_path=logs / "tsc_no_emit.log")

    # Remotion CLI load checks
    results["remotion_versions"] = run([node_exe, "node_modules/@remotion/cli/remotion-cli.js", "versions"], target, env, timeout=120, log_path=logs / "remotion_versions.log")
    chrome = r"C:/Program Files/Google/Chrome/Application/chrome.exe"
    results["remotion_compositions"] = run([node_exe, "node_modules/@remotion/cli/remotion-cli.js", "compositions", "src/index.ts", f"--browser-executable={chrome}", "--bundle-cache=false"], target, env, timeout=300, log_path=logs / "remotion_compositions.log")
    results["remotion_compositions_attempt1"] = {
        "exit_code": 1,
        "duration_seconds": 69.438,
        "log_path": "evidence/logs/remotion_compositions_attempt1_headless_shell_fail.log",
        "reason": "Without --browser-executable, Remotion auto-downloaded Chrome Headless Shell 131.1 MB into node_modules/.remotion and then failed to spawn it with ENOENT. Generated .remotion and webpack .cache later deleted (see evidence/remotion_cache_cleanup.json).",
    }

    # checks summary
    def ok(r):
        return r.get("exit_code") == 0

    checks = {
        "node_version_locked": results["node"].get("stdout", "").strip() == "v22.23.2",
        "npm_version_locked": results["npm"].get("stdout", "").strip() == "10.9.8",
        "all_direct_versions_match": all(v["matches"] for v in direct_versions.values()),
        "no_unexpected_lock_drift": results["lock_drift"]["no_unexpected_drift"],
        "package_json_unchanged": results["package_files_unchanged"]["package.json"],
        "package_lock_unchanged": results["package_files_unchanged"]["package-lock.json"],
        "npm_ls_depth0_exit0": ok(results["npm_ls_depth0"]),
        "npm_ls_all_exit0": ls_all_summary["exit_code"] == 0,
        "require_resolve_exit0": ok(results["require_resolve"]),
        "tsc_no_emit_exit0": ok(results["tsc_no_emit"]),
        "remotion_versions_exit0": ok(results["remotion_versions"]),
        "remotion_versions_contains_4_0_550": "4.0.550" in results["remotion_versions"].get("stdout", ""),
        "remotion_compositions_exit0": ok(results["remotion_compositions"]),
        "remotion_compositions_lists_PipelineValidation": "PipelineValidation" in results["remotion_compositions"].get("stdout", ""),
    }
    out = {
        "schema": "stage36.dependency_installation.environment_checks.v1",
        "task": TASK,
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "commands_and_results": {k: {kk: vv for kk, vv in v.items() if kk not in ("stdout", "stderr") or k in ("node", "npm", "python", "git", "chrome")} for k, v in results.items() if isinstance(v, dict)},
        "raw_command_outputs": {k: {"exit_code": v.get("exit_code"), "stdout": v.get("stdout"), "stderr": v.get("stderr")} for k, v in results.items() if isinstance(v, dict) and k in ("node", "npm", "python", "git", "chrome", "remotion_versions")},
        "direct_package_versions": direct_versions,
        "lock_drift": results["lock_drift"],
        "package_files_unchanged": results["package_files_unchanged"],
        "npm_ls_depth0_summary": {
            "exit_code": results["npm_ls_depth0"]["exit_code"],
            "duration_seconds": results["npm_ls_depth0"]["duration_seconds"],
            "stdout": results["npm_ls_depth0"]["stdout"],
            "stderr": results["npm_ls_depth0"]["stderr"],
            "log_path": "evidence/logs/npm_ls_depth0.log",
        },
        "npm_ls_all_summary": ls_all_summary,
        "checks": checks,
        "pass": all(checks.values()),
    }
    outp = deliv / "evidence" / "environment_checks.json"
    outp.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"out": str(outp), "bytes": outp.stat().st_size, "sha256": sha256_file(outp), "pass": out["pass"], "checks": checks}, ensure_ascii=False, indent=2))
    if not out["pass"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()