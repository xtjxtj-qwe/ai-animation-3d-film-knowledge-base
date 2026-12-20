# Node Runtime Audit — Stage36 Pipeline Validation (WP-01)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Scope: lock a reproducible production runtime for the minimal `Blender → Three.js → Remotion → MP4` validation pipeline. This is **not** a Stage36 launch and does not create Stage36 course assets.

## 1. Conclusion first

- **Selected production runtime: Node.js `v22.23.2` + npm `10.9.8`.**
- Node.js `v26.11.1` + npm `11.20.0` also exist on this machine and were left **untouched**; they were only probed with `remotion versions` and `tsc --noEmit`, and were **not** used for the production render.
- No global software was upgraded, replaced, or uninstalled.
- Runtime is locked in `src/remotion/.node-version`, `src/remotion/package.json` (`engines.node = 22.23.2`, `engines.npm = 10.9.8`), `src/remotion/.npmrc` (`engine-strict=true`), and exact versions in `package-lock.json`.
- Exact dependency set installed, typechecked, and rendered: **Remotion 4.0.550** (`remotion`, `@remotion/cli`, `@remotion/renderer`, `@remotion/three`), **React / ReactDOM 18.3.1**, **Three.js 0.160.0**, **@react-three/fiber 8.18.0**, **TypeScript 5.6.3**.
- Machine-generated probe: `evidence/runtime_versions.json`, `evidence/package_compatibility.json` (command: `node scripts/probe_runtime.mjs`; exit 0; `evidence/logs/runtime_probe_stdout.log`).

## 2. Why Node 22.23.2 and not Node 26.11.1

| Criterion | Node 22.23.2 | Node 26.11.1 |
|---|---|---|
| Actual discovery | First on PATH; active for this task | Separate installation at `C:/Program Files/nodejs/node.exe` |
| Lifecycle position | LTS line, conservative choice | Newer non-LTS line; not needed for this toolchain |
| Real tests | `npm install`, `npm ci`, `npm ls`, `remotion versions`, `tsc --noEmit`, 360-frame Remotion render, FFmpeg decode — all passed | Only `remotion versions` and `tsc --noEmit` probes passed; production render **not tested** |
| Global change required | None | None |
| Decision | **SELECTED and locked** | Available, **NOT SELECTED**, untouched |

Rationale: Node 22.23.2 is already the default PATH runtime, satisfies every actual compatibility check, gives a stable LTS base for Remotion/React/Three.js/Blender automation scripts, and avoids upgrading the user's global Node 26.11.1. The task explicitly prefers a stable, reproducible version over "newest". Node 26's newer V8 is not required for any dependency in the lockfile.

## 3. Runtime/tool status matrix

Status terms follow the task vocabulary. `TESTED` means there is an execution artifact in `evidence/`, not just a version string.

| Component | Version / detail | Status | Actual execution evidence |
|---|---|---|---|
| Node.js (selected) | `v22.23.2` (win32 x64, V8 12.4.254.21-node.56); executable in sandbox runtime | **TESTED** | Selected for npm install/ci + tsc + Remotion render; `node scripts/probe_runtime.mjs` exit 0 |
| Node.js (other) | `v26.11.1` at `C:/Program Files/nodejs/node.exe` (V8 14.6.202.34-node.37) | **AVAILABLE** (probe: Remotion versions + tsc passed) | `evidence/package_compatibility.json` → `node_compatibility_tests.non_selected_node26`; not used for render; untouched |
| npm (selected) | `10.9.8` (bundled with selected Node) | **TESTED** | `npm install` exit 0 (`evidence/logs/npm_install_reverify.log`), `npm ci` exit 0 in 3m (`evidence/logs/npm_ci_reproduction.log`), `npm ls --depth=0` exit 0 |
| npm (other) | `11.20.0` (Program Files Node 26) | **AVAILABLE** | Version and effective cache probed in `runtime_versions.json`; not selected |
| Remotion | `4.0.550` (`remotion`, `@remotion/cli`, `@remotion/renderer`, `@remotion/three` all aligned) | **TESTED** | `remotion versions` exit 0 under both Node versions ("All packages have the correct version."); compositions registered; still + 360-frame MP4 render + FFmpeg decode passed |
| React / ReactDOM | `18.3.1` / `18.3.1` | **TESTED** | Used by the rendered composition; peer range `react >=18 <19` of `@react-three/fiber@8.18.0` satisfied |
| TypeScript | `5.6.3` | **TESTED** | `tsc --noEmit` exit 0 under Node 22.23.2 (6.0 s) and Node 26.11.1 (5.7 s) |
| Three.js | `0.160.0` | **TESTED** | Real `GLTFLoader` in Chrome QA + `@remotion/three` render; see `BLENDER_THREEJS_TRANSFER_REPORT.md` |
| @react-three/fiber | `8.18.0` | **TESTED** | Used by `useLoader`/`useThree` in Remotion composition; peer deps satisfied |
| Blender | `4.5.10 LTS`, executable `C:/Program Files/Blender Foundation/Blender 4.5/blender.exe`, build hash `6dc0b208d1b5`, built `2026-05-19` | **TESTED** | Generated `test_scene.blend` + `test_scene.glb` exit 0; Cycles CPU still/sequence + tiny CUDA still exit 0 |
| FFmpeg / ffprobe | `9.1-full_build-www.gyan.dev` | **TESTED** | Full `-xerror` decode, `ffprobe`, `signalstats`, `tblend` frame diff, `framemd5`, `ssim` all executed |
| Chrome | `159.0.8154.108` | **TESTED** | Headless browser QA (5 screenshots) + Remotion `--browser-executable` render |
| Python | `3.13.16` | **TESTED** | Comparison, video validation, Cycles runner, ledger and manifest scripts |
| Git | `2.56.0.windows.3` | **TESTED** | Baseline verification, worktree/branch, status/hash checks |
| WebGL | WebGL 2.0 in headless Chrome 159 (SwiftShader/ANGLE in QA); ANGLE GL in Remotion render | **TESTED** | `evidence/browser_qa.json` + `evidence/render_log.json` (GL angle, 360 R3F frame handles cleared) |
| Browser automation | Raw Chrome DevTools Protocol (CDP) via Node built-ins, no Playwright dependency | **TESTED** | `scripts/threejs_browser_qa.mjs` exit 0; all 12 page checks true |
| Playwright | Not installed/used for this task; alternative CDP path chosen | **NOT_TESTED** | Not required; no claim of Playwright availability |
| Cycles CPU | Intel Core i7-7700 CPU threads | **TESTED** | Still + 6-frame sequence in `evidence/cycles_smoke.json` |
| Cycles CUDA GPU | NVIDIA GeForce GTX 1060 6GB, CUDA (driver 32.0.15.6094) | **TESTED (tiny smoke only)** | 320×180, 4-sample tiny CUDA still exit 0, 1.969 s; **not** a large-scale GPU production test |
| Cycles OptiX | Device enumerated (OPTIX availability listed) | **NOT_TESTED** | No OptiX render was attempted; do not claim OptiX validated |
| npm engine-strict refusal under Node 26 | Lock file + `.npmrc` exist | **NOT_TESTED** | Not actually executed; only state that Node 22.23.2 matches lock and Node 26 was not used for install/render |

## 4. Version lock files and dependency state

All package versions in `src/remotion/package.json` are exact (no `^`/`~`):

```
remotion 4.0.550, @remotion/cli 4.0.550, @remotion/renderer 4.0.550, @remotion/three 4.0.550,
react 18.3.1, react-dom 18.3.1, three 0.160.0, @react-three/fiber 8.18.0,
typescript 5.6.3, @types/react 18.3.12, @types/react-dom 18.3.1, @types/three 0.160.0
```

| Lock/evidence item | Measured value |
|---|---|
| `src/remotion/.node-version` | `22.23.2` |
| `src/remotion/.npmrc` | `engine-strict=true`, `fund=false`, `audit=false`, `update-notifier=false` |
| `package.json` engines | `node: "22.23.2"`, `npm: "10.9.8"` |
| `package-lock.json` | lockfileVersion `3`, 317 package entries, 152,462 bytes, SHA-256 `8878fc25089c2df91d457f3b5f591b51cf65fcb46fbd34a8c3b9a03ec94d60d0` |
| `npm install --no-audit --no-fund` | exit 0; "added 267 packages"; re-run exit 0; lock unchanged (`npm_install.log`, `npm_install_reverify.log`) |
| `npm ci --no-audit --no-fund` (clean lockfile install) | exit 0; "added 267 packages in 3m"; lock unchanged (`npm_ci_reproduction.log`) |
| `npm ls --depth=0` | exit 0; no missing/invalid dependencies |
| `remotion versions` | exit 0 on Node 22.23.2 and 26.11.1; all packages correct version `4.0.550` |
| `tsc --noEmit` | exit 0 on both Node versions |
| `remotion --version` | Not a valid command in this CLI (returns usage, exit 1); the supported version check is `node node_modules/@remotion/cli/remotion-cli.js versions` |

Note: `node_modules/` is intentionally **not committed** (`.gitignore` excludes it); it was installed only under `experiments/Stage36PipelineValidation/src/remotion/node_modules` on G: and is reproducible from `package-lock.json` with `npm ci`. npm cache and `TEMP`/`TMP` were redirected to the task worktree on G: (actual effective cache measured as `G:\...\.tasktmp\npm-cache`); scratch was later deleted after recording its inventory/SHA.

## 5. Peer dependency compatibility

Evidence: `evidence/package_compatibility.json` (`npm_ls.exit_code = 0`, `npm_ls_no_unmet_peer_errors = true`, `version_alignment_all_remotion_packages_on_version_4_0_550 = true`).

- `@remotion/three@4.0.550` peers: `remotion 4.0.550` (exact), `@react-three/fiber >=8.0.0`, `react >=16.8.0`, `react-dom >=16.8.0`, `three >=0.137.0`. Installed: `remotion 4.0.550`, `@react-three/fiber 8.18.0`, `react/react-dom 18.3.1`, `three 0.160.0` — all satisfied.
- `@react-three/fiber@8.18.0` peers: `react >=18 <19`, `react-dom >=18 <19`, `three >=0.133`. React 18.3.1 and three 0.160.0 satisfy these. (`@react-three/fiber@9.x` expects React 19 and was deliberately not adopted.)
- `@remotion/renderer@4.0.550` peers `react >=16.8.0` and `react-dom >=16.8.0` satisfied (optional peer warnings from npm are not installation failures; `npm ls` is clean).
- Lockfile resolved from `https://registry.npmmirror.com/...` with integrity hashes recorded by npm; exact package metadata is in `evidence/licenses/all_installed_license_metadata.json`.

## 6. Reproduction commands (this audit)

All commands below were run with `TEMP`, `TMP`, `npm_config_cache` pointed under the G: worktree scratch and with `cwd = experiments/Stage36PipelineValidation` unless noted:

```powershell
# runtime + package probe (exit 0)
node scripts/probe_runtime.mjs

# clean dependency install (exit 0; lock unchanged)
Set-Location src/remotion
npm ci --no-audit --no-fund
npm ls --depth=0
node node_modules/typescript/bin/tsc --noEmit
node node_modules/@remotion/cli/remotion-cli.js versions
node node_modules/@remotion/cli/remotion-cli.js compositions src/index.ts
```

Exit codes and full outputs are in `evidence/logs/runtime_probe_stdout.log`, `npm_install.log`, `npm_install_reverify.log`, `npm_ci_reproduction.log`, `remotion_typecheck.log`, `remotion_compositions.log`; machine-readable summary in `evidence/runtime_versions.json` and `evidence/package_compatibility.json`.

## 7. Disclosures / not tested

1. Node 26.11.1 `npm ci`/render compatibility was not tested; that installation was intentionally left untouched and not selected.
2. Engine-strict rejection under Node 26 was not exercised; the lock is enforced by `.node-version`, project `engines`, and `.npmrc`, and the actual production run was under Node 22.23.2 (the wrapper `render_pipeline.mjs` refuses other Node versions).
3. No global Node/npm upgrade or environment overwrite was performed.
4. Playwright is not installed or claimed; raw CDP was used for real browser QA.
5. CUDA GPU is only smoke-tested at tiny resolution/samples; OptiX and large GPU production renders remain NOT_TESTED.
6. Version/install tests prove this task's minimal pipeline, not every possible Remotion/Three.js feature or Stage36 course workload.