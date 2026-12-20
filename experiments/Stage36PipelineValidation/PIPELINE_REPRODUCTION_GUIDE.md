# Pipeline Reproduction Guide (WP-07)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Scope: re-run the minimal `Blender → Three.js → Remotion → MP4` validation and regenerate its evidence. This reproduces **technical validation with a generic test scene**, not Stage36 course material, and does not start Stage36.

## 1. What this reproduces

1. Runtime/dependency probe and compatibility evidence (`NODE_RUNTIME_AUDIT.md`, `REMOTION_LICENSE_AND_VERSION_AUDIT.md`).
2. Minimal Blender test scene generation + GLB export + round-trip check (`BLENDER_ASSET_TEST_REPORT.md`).
3. Real browser `GLTFLoader` QA + screenshots + console/network checks (`BLENDER_THREEJS_TRANSFER_REPORT.md`).
4. Cross-software numeric comparison with explicit tolerances.
5. Remotion + Three.js frame-driven composition → 12 s 1080p30 H.264 MP4 (`REMOTION_THREEJS_PIPELINE_REPORT.md`).
6. FFmpeg complete decode + all-frame/sample-frame validation.
7. Optional second render + SSIM repeatability record.
8. Cycles CPU still + 6-frame sequence smoke (+ optional tiny CUDA attempt) (`CYCLES_RENDER_SMOKE_TEST.md`).
9. Updated asset ledger + license evidence (`ASSET_READINESS_REPORT.md`).
10. Final `EVIDENCE_MANIFEST.json` (SHA-256 for every deliverable file except `node_modules`/manifest itself).

## 2. Prerequisites / environment

Validated environment on this machine (all Windows commands are PowerShell 7):

| Tool | Validated version / path | Override / note |
|---|---|---|
| Node.js | **v22.23.2** (default PATH) | Must be exactly v22.23.2; `render_pipeline.mjs` and the runner refuse other versions. Node 26.11.1 was left untouched and is not used. |
| npm | **10.9.8** | Bundled with selected Node 22; exact versions in `src/remotion/package.json` and `package-lock.json` |
| Blender | 4.5.10 LTS at `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe` | `STAGE36_BLENDER` env var can override |
| Chrome | 159.0.8154.108 at `C:/Program Files/Google/Chrome/Application/chrome.exe` | `STAGE36_CHROME` env var can override |
| FFmpeg / ffprobe | 9.1-full_build-www.gyan.dev | Must be on PATH |
| Python | 3.13.16 | Must be on PATH |
| Git | 2.56.0.windows.3 | For branch/baseline checks |
| OS / drive | Windows; project root on **G:** | All scratch/cache/render temp MUST stay on the G: project worktree (see Section 5) |

The delivery directory is:

```text
G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-pipeline-validation-01\experiments\Stage36PipelineValidation
```

The runner derives paths from its own location; it expects to live in `<worktree>\experiments\Stage36PipelineValidation\scripts\`.

## 3. Single-entry reproduction (recommended)

From the delivery directory:

```powershell
# Full clean run (npm ci from lockfile + all steps + repeatability + Cycles + manifest)
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\run_pipeline_validation.ps1

# Faster re-run using already-installed node_modules (still re-renders/vets everything else)
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\run_pipeline_validation.ps1 -SkipInstall

# Faster tool-chain-only re-run (skips second render and Cycles smoke)
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\run_pipeline_validation.ps1 -SkipInstall -SkipRepeatability -SkipCycles

# Show planned steps without executing or writing anything
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\run_pipeline_validation.ps1 -DryRun
```

Switches: `-SkipInstall`, `-SkipRepeatability`, `-SkipCycles`, `-SkipProbe`, `-SkipLedger`, `-KeepTemp`, `-DryRun`.

The runner:
- verifies `node --version` is `v22.23.2`;
- sets `TEMP`, `TMP`, `npm_config_cache` under `<worktree>\.tasktmp` on G: (never upgrades global software);
- runs `npm ci --no-audit --no-fund` in `src/remotion` unless `-SkipInstall` (clean-install test on this machine: exit 0, “added 267 packages in 3m”, lockfile unchanged);
- runs `tsc --noEmit` and `remotion compositions`; runs Blender generate via `Start-Process` (avoids PowerShell pipeline hangs with Blender), browser QA, comparison, Remotion render, video validation, repeatability, Cycles, ledger update, runtime probe;
- writes/verifies `EVIDENCE_MANIFEST.json` **after** all evidence files/logs are final;
- on success deletes only `<worktree>\.tasktmp` (unless `-KeepTemp`).

Expected final status: all steps exit 0; `evidence/cross_software_comparison.json` pass=true; `browser_qa.json` 12/12 checks true; `video_integrity.json` and `frame_validation.json` pass=true; `cycles_smoke.json` pass=true; `render_repeatability.json` pass=true (if run); manifest verify PASS.

## 4. Step-by-step commands (manual / debugging)

Run from the delivery directory unless noted. First set G-drive scratch environment in the PowerShell session:

```powershell
$wt  = "G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-pipeline-validation-01"
$del = Join-Path $wt "experiments\Stage36PipelineValidation"
$tmp = Join-Path $wt ".tasktmp"
New-Item -ItemType Directory -Force -Path "$tmp\tmp", "$tmp\npm-cache" | Out-Null
$env:TEMP = "$tmp\tmp"; $env:TMP = "$tmp\tmp"
$env:npm_config_cache = "$tmp\npm-cache"; $env:npm_config_update_notifier = "false"
$env:STAGE36_TEMP_DIR = $tmp; $env:STAGE36_CHROME_PROFILE = "$tmp\chrome-qa-profile"
Set-Location $del
```

| # | Step | Command | Expected exit | Key outputs |
|---:|---|---|---:|---|
| 0 | Node lock check | `node --version` must print `v22.23.2` | 0 | — |
| 1 | Install deps from lockfile (clean env) | `Set-Location src\remotion; npm ci --no-audit --no-fund; Set-Location ..\..` | 0 | `src/remotion/node_modules` (gitignored), `evidence/logs/npm_ci_reproduction.log` if using runner |
| 2 | Typecheck + compositions | `Set-Location src\remotion; node node_modules\typescript\bin\tsc --noEmit; node node_modules\@remotion\cli\remotion-cli.js compositions src/index.ts; Set-Location ..\..` | 0 | `PipelineValidation 30 1920x1080 360 (12.00 sec)` |
| 3 | Blender test scene | `& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup --python scripts\generate_test_scene.py` | 0 | `assets/test_scene.blend` (SHA `1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834`), `assets/test_scene.glb` (SHA `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc`), `evidence/blender_export.json` (deterministic reruns should produce the same GLB SHA) |
| 4 | Browser QA (real GLB) | `node scripts\threejs_browser_qa.mjs` | 0 | `evidence/browser_qa.json`, `evidence/threejs_transfer.json`, `evidence/screenshots/*.png` |
| 5 | Cross-software comparison | `python scripts\compare_blender_threejs.py` | 0 | `evidence/cross_software_comparison.json` pass=true |
| 6 | Remotion render | `node scripts\render_pipeline.mjs` | 0 | `outputs/pipeline_validation.mp4`, `evidence/render_log.json`, `evidence/logs/remotion_render.log` |
| 7 | Video/FFmpeg validation | `python scripts\validate_video.py` | 0 | `evidence/video_integrity.json`, `evidence/frame_validation.json`, `evidence/frames/*.png`, logs |
| 8 | Repeat render + compare (optional) | `node scripts\render_pipeline.mjs --output "$tmp\pipeline_validation_repeat.mp4" --log "$tmp\repeat_render_log.json" --log-name remotion_render_repeat.log`<br>`Copy-Item "$tmp\repeat_render_log.json" evidence\logs\repeat_render_log.json -Force`<br>`python scripts\check_repeatability.py --repeat-video "$tmp\pipeline_validation_repeat.mp4" --repeat-log "$tmp\repeat_render_log.json"` | 0 | `evidence/render_repeatability.json`; repeat log `evidence/logs/remotion_render_repeat.log`; repeat video is temporary and can be removed after SHA/SSIM recorded |
| 9 | Cycles smoke | `python scripts\run_cycles_smoke.py` | 0 | `evidence/cycles_smoke.json`, `evidence/cycles/*.png`, logs |
| 10 | Update asset ledger | `python scripts\update_asset_ledger.py` | 0 | `ASSET_SOURCE_LEDGER.json`, `ASSET_SOURCE_LEDGER.md` |
| 11 | Runtime/license probe | `node scripts\probe_runtime.mjs` | 0 | `evidence/runtime_versions.json`, `evidence/package_compatibility.json` (run after steps 4/6/7 so evidence links resolve to fresh passes) |
| 12 | Evidence manifest | `python scripts\build_evidence_manifest.py`<br>`python scripts\build_evidence_manifest.py --verify` | 0 | `EVIDENCE_MANIFEST.json`; verify prints `"verify": "PASS"` |
| 13 | Clean G-scratch | `Set-Location "$wt"; Remove-Item -LiteralPath "$wt\.tasktmp" -Recurse -Force` | 0 | `.tasktmp` absent; final video/logs/evidence under delivery remain |

Notes:
- `remotion --version` is **not** a valid CLI usage here (returns usage error); use `node node_modules\@remotion\cli\remotion-cli.js versions`.
- `scripts/generate_test_scene.py` also accepts explicit `-- --assets-dir <dir> --evidence <file>` if invoking with `--`; defaults are delivery `assets/` and `evidence/blender_export.json`.
- The runner uses `powershell`/`pwsh` `Start-Process` only for Blender; direct `& blender ... | Tee-Object` previously risked pipe hang. Other tools are invoked through `Invoke-Native` capturing output/exit code to logs.
- `scripts/render_pipeline.mjs` enforces Node 22.23.2 and verifies `assets/test_scene.glb` equals `src/remotion/public/test_scene.glb`; if you regenerate the GLB, deterministic output should keep the same SHA, otherwise sync the public copy and regenerate downstream evidence.

## 5. Storage rules during reproduction

- Project root/worktree on **G:** is the only allowed place for project files, worktrees, temp, npm cache, render frames/logs.
- Do not create worktrees/project temp on other drives; do not restore cleaned historical worktrees; do not bulk-download unrelated models/textures/music.
- Never use `git clean -fdx`, `git reset --hard`, `git filter-repo`, aggressive Git GC, or history rewrites.
- `.tasktmp` and `src/remotion/node_modules` are not committed. Evidence logs (`*.log` matched by `.gitignore`) are force-added only by explicit path when committing this task's evidence; do not change `.gitignore` to hide exclusions.
- Final video/scripts/logs/evidence must stay in the delivery directory; temporary repeat video/SSIM scratch may be deleted after SHA/SSIM are recorded. See `STORAGE_AND_TEMP_CLEANUP_REPORT.md`.

## 6. Reproducibility expectations (what may differ)

- Code/geometry/coordinate checks are deterministic and expected to remain within the explicit thresholds; deterministic Blender generation should keep the GLB SHA `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc`.
- **Video SHA-256 and frame-level pixel hashes are not guaranteed bit-exact across runs** (GPU/WebGL rasterization + parallel H.264 encoding). In this task's repeat run: different MP4 SHA, SSIM min `0.998611` / mean `0.999192`, 35/360 identical decoded frame MD5s; both runs decoded cleanly with 360 frames. The repeatability check asserts visual equivalence (SSIM ≥0.99 min, ≥0.995 mean), not byte identity. After any rerun, expect `outputs/pipeline_validation.mp4` SHA and timestamped evidence JSONs to change and rebuild `EVIDENCE_MANIFEST.json`.
- Timing/resource numbers vary by machine load; thresholds/check booleans should stay true.
- GPU Cycles is optional and only the tiny CUDA smoke was attempted; on a machine without a supported GPU the runner's GPU attempt may be skipped/failed while CPU remains the required pass baseline. Check `evidence/cycles_smoke.json` disclosure fields.
- If `EVIDENCE_MANIFEST.json` is regenerated, it excludes `node_modules/**` and itself; `--verify` must report PASS before delivery.