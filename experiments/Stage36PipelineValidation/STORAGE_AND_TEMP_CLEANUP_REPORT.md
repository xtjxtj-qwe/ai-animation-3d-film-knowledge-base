# Storage and Temp Cleanup Report (WP-07)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Storage scope: project root `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` is the only allowed location for project work files, worktrees, temporary directories, caches, render outputs and logs.

## 1. Storage governance result

| Rule | Compliance / evidence |
|---|---|
| Worktree on G: only | Task worktree created at `G:\...\.worktrees\stage36-pipeline-validation-01`; branch `audit/stage36-pipeline-validation-01`; no worktree created on another drive; cleaned historical worktrees not restored |
| Temp/cache/render files on G: only | All task commands set `TEMP`/`TMP`/`npm_config_cache` under `<worktree>\.tasktmp` on G:; `runtime_versions.json` measured npm effective cache `G:\...\.tasktmp\npm-cache`; render/QA scripts resolve outputs under the G: delivery/worktree; no render or project temp directory created on another drive |
| No unrelated bulk downloads | Only required exact npm packages were installed under `src/remotion/node_modules` from the lockfile; no external models, textures, HDRIs or music were downloaded |
| No recovery of historical worktrees | No historical worktree restored or re-created |
| No destructive Git commands | No `git clean -fdx`, `git reset --hard`, `git filter-repo`, aggressive GC or history rewrite was used |
| Formal course/source/evidence/archive files not deleted | Only `.tasktmp` scratch created by this task was permanently deleted; `outputs/pipeline_validation.mp4`, all scripts, source, reports, evidence logs/JSON/images, assets and historical archives remain |
| Permanent deletion (no recycle bin) | Scratch removed via `Remove-Item -LiteralPath <worktree>\.tasktmp -Recurse -Force`; user preference: permanent delete, no recycle bin |
| Cleanup after SHA recording | Inventory + key temp SHAs written to `evidence/logs/temp_cleanup_inventory.json` **before** deletion; repeat log copied to `evidence/logs/repeat_render_log.json` before deletion |

## 2. Scratch inventory before deletion

Path: `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-pipeline-validation-01\.tasktmp`  
Inventory file: `evidence/logs/temp_cleanup_inventory.json` (status `DELETED`, deleted at **2026-12-20T11:23:48Z**, post-cleanup `path_exists_after=false`).

Total before deletion: **1,865 files, 333,160,534 bytes** (~317.7 MiB).

| Top-level item | Type | Files | Bytes | Recorded SHA-256 (for file artifacts) | Disposition |
|---|---|---:|---:|---|---|
| `npm-cache/` | dir | 1,166 | 327,208,002 | n/a (npm cache contents, reproducible by npm) | Deleted |
| `tmp/` | dir | 693 | 1,748,500 | n/a (Remotion/tool temp scratch) | Deleted |
| `pipeline_validation_repeat.mp4` | file | 1 | 4,023,062 | `1b269ef62bbd168a6e0adad10c0bcf3223628360bf4e868744e28f6c9d702446` | Deleted after SHA/SSIM recorded |
| `repeat_render_log.json` | file | 1 | 16,393 | `22dbca34179a4f9dc5ecb53a9f8eefeae01ec870c4448348de0a8b2dc51c7c14` | **Copied** to `evidence/logs/repeat_render_log.json`; original scratch copy deleted |
| `repeat_stdout.log` | file | 1 | 791 | `a0eb37bd6a144b6e8c54f2f1f63b625be96a292fbddda66f8ced4f555039baa4` | Deleted |
| `ssim_repeat.txt` | file | 1 | 23,082 | `c2cff7f6e7e0bb4f69459f7a43b851c60fe148f97b98ae009d8d4fc8776f56d9` | Deleted |
| `ssim_stderr.txt` | file | 1 | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | Deleted |
| `test_range.mp4` | file | 1 | 140,704 | `5fb9c84bdfad9b8456d18f58208491b794bda80a1473df21fdd8d797bbf8d7b6` | Deleted |

Post-cleanup check: `<worktree>\.tasktmp` does not exist (`scratch_exists_after=False`; inventory `post_cleanup_check.path_exists_after=false`).

## 3. What was retained (and why)

| Retained item | Location | Reason |
|---|---|---|
| Final technical sample video | `outputs/pipeline_validation.mp4` (4,021,174 bytes; SHA `decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67`) | Required deliverable; rendered from real GLB/Three.js/Remotion; not Stage36 course asset |
| Repeat-render evidence | `evidence/render_repeatability.json` (repeat SHA `1b269ef62bbd168a6e0adad10c0bcf3223628360bf4e868744e28f6c9d702446`, bytes, SSIM stats), `evidence/logs/remotion_render_repeat.log`, `evidence/logs/repeat_render_log.json`, `evidence/logs/check_repeatability.log` | Preserves repeatability evidence after temp MP4 deletion |
| Scripts/source | `scripts/`, `src/threejs/`, `src/remotion/` (source + lockfiles + config; `node_modules` ignored) | Reproducible pipeline |
| Assets | `assets/test_scene.blend`, `assets/test_scene.glb`, `src/remotion/public/test_scene.glb` | WP-02 assets/evidence |
| Evidence | `evidence/*.json`, `evidence/screenshots/`, `evidence/frames/`, `evidence/stills/`, `evidence/cycles/`, `evidence/licenses/`, `evidence/logs/` (including raw FFmpeg/Blender/remotion logs) | Independent audit evidence |
| Installed dependencies | `src/remotion/node_modules` (inside G: worktree; `.gitignore` excludes `node_modules/`) | Kept only as local installed dependency tree for immediate re-run; reproducible via `npm ci`; **not committed**. Not a temp render/cache artifact. |
| Preflight source ledger | `experiments/Stage36Preflight/ASSET_SOURCE_LEDGER.json` (untouched) | Earlier evidence/archive; updated ledger is a new file in this delivery |

## 4. Git hygiene notes for delivery

- `.tasktmp/` was never staged; it is removed before final staging/push.
- `.gitignore` excludes `node_modules/` and `*.log`. The lockfile/source are committed; `node_modules` is not. Evidence log files (matched by `*.log`) are force-added by explicit path when committing this task, without modifying `.gitignore`.
- `evidence/logs/` also contains non-log evidence files (e.g., `ffprobe.json`, `temp_cleanup_inventory.json`, `repeat_render_log.json`, `runtime_probe_stdout.log` etc.); final `EVIDENCE_MANIFEST.json` lists every delivered file and SHA.
- No modifications were made to `main`, Stage24/25/35 archive branches, or historical GAP records during this task. Final remote/HEAD verification is reported separately in the completion summary after commit/push.

## 5. Limitations / follow-up

- No automated disk-wide scan outside G: was performed to hunt for unrelated user files; this report attests to this task's own commands and scripts, all of which resolve project paths and temp/cache env under G: and recorded effective npm cache path on G:.
- On future reproduction runs, the single-entry script `scripts/run_pipeline_validation.ps1` creates `<worktree>\.tasktmp` and deletes it after a successful run unless `-KeepTemp` is passed; if a run fails partway, inspect logs and remove scratch manually after recording.
- If more renders are run, initial media/temp may be cleaned only after their SHA and validation evidence are recorded; final deliverables/logs/evidence must remain.

## 6. Execution record

| Field | Value |
|---|---|
| Input | `.tasktmp` scratch directory (1,865 files, 333,160,534 bytes) |
| Output | `evidence/logs/temp_cleanup_inventory.json`; cleanup report; `.tasktmp` absent |
| Command | Inventory: Python sha256 walk → `Remove-Item -LiteralPath "$wt\.tasktmp" -Recurse -Force` → inventory status update |
| Environment | Windows PowerShell 7; worktree on G:; no recycle bin |
| Exit code | Inventory 0; deletion command 0; `scratch_exists_after=False` |
| Pass criteria | Inventory/SHA recorded before deletion; scratch removed permanently; final deliverables/evidence remain; no forbidden Git commands |
| Actual result | PASS; no failed item |
| Failure reason | None |