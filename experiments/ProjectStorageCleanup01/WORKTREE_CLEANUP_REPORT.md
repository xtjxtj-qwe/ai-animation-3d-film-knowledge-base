# WORKTREE_CLEANUP_REPORT — Worktree 清理与救援报告

- 任务：`TASK-PROJECT-STORAGE-CLEANUP-01`
- 结果来源：`evidence/WORKTREE_CLEANUP_ACTIONS.json`、`evidence/FILE_TRANSFER_HASH_REPORT.json`、`evidence/dirty_worktree_inspection.json`
- 说明：清理后清单为实际执行结果；清理前状态来自任务开始时的 `git worktree list --porcelain` 与 `git status` 实测。

## 1. 汇总

- 清理前 Worktree 总数：13 个既有（根工作区 + 9 个 Stage25 + 3 个 Stage24）＋清理任务新建 1 个 = 14。
- 本次移除旧 Worktree：**12 个**（Stage25 9 个、Stage24 3 个），合计 **5,771,212,414 B（5.771 GB / 5.375 GiB） / 41,916 文件**。
- 根主工作区（`learning/terrain-foundation-10-fix-01` @ `74f77af2eca7b81d2d181afb4d8d58d8c0731647`）未删除、未改写。
- Dirty Worktree：3 个；移除前逐项提取已修改/未跟踪文件实际副本 **38 个**；从 `tools/DoubaoWorkFoundation02/.local/agent-work` 另救援 **5 个小文件**；总救援转移 **43 文件 / 32,423,649 B / 全部 SHA-256 一致=true**。
- Dirty Worktree 内已分类 ignored 缓存/备份/中间帧移除：**1056 文件 / 147,254,507 B**（属于对应 Worktree 总字节数的一部分，不重复计入总删除量）。
- 救援副本目录：`experiments/ProjectStorageCleanup01/evidence/rescued_dirty_files/`、`evidence/rescued_runtime_agent_work/`；逐文件哈希：`evidence/FILE_TRANSFER_HASH_REPORT.json`。
- 未使用 `git clean -fdx`、`git reset --hard` 或强删；移除命令为在确认救援哈希一致、定向 `git restore --worktree -- <paths>`（仅恢复已救援的 tracked 修改）及移除已救援 untracked 文件后执行普通 `git worktree remove <path>`（无 `--force`）。
- 执行细节：Executed via scripts/cleanup_worktrees.mjs from the cleanup worktree after changing the shell cwd to repository root; the final worktree directory deletion hit a transient Windows directory lock from the prior shell cwd, Git had already unregistered it, and the remaining empty directory was removed after confirming zero entries. All branch refs and rescue refs were verified unchanged.

## 2. Detached HEAD 与分支保护

以下 5 个 Stage25 Worktree 为 detached HEAD；其中 2 个提交不被任何远程分支包含，已建立本地救援分支；另 3 个可由远程分支追溯：

- `rescue/stage25-archive01-test-wt-147962d6` = `147962d6ec9fe6f97a5e42a59ecae8113a53e1e1`（来源 Worktree：`stage25-archive01-test-wt`；仅本地救援引用，未推送远程）
- `rescue/stage25-archive01-test2-wt-d000e845` = `d000e845435e266e7eb1a228f9cfac1be06d90b7`（来源 Worktree：`stage25-archive01-test2-wt`；仅本地救援引用，未推送远程）

- `stage25-archive01-verify-wt` @ `8bf328994d8c024d49f0d32062cf1129d49fd131`：可由 `origin/archive/stage25-bridge-foundation-01` 追溯（提交是归档分支历史祖先）。
- `stage25-archive01-verify-wt2` @ `0deb0e13a17fe498653f23408901c6418c5f27a3`：可由 `origin/archive/stage25-bridge-foundation-01` 追溯。
- `stage25-review02-test-wt` @ `c6724800350ec4b1cc909396a5e24240e6b4f1e6`：可由 `origin/audit/stage25-review-fix-01` 等远程分支追溯。

所有非 detached 的 Worktree 分支引用在移除后核对 HEAD 不变且仍指向原分支。Stage25 归档、审核分支远程引用保持原样。

## 3. 逐项结果

| Worktree | 分支（清理前） | HEAD（清理前） | 清理前字节数 | 清理前文件数 | dirty 条目 | 救援文件数 | 已移除 ignored 分类 | 已移除未跟踪文件（均已救援） | 状态 |
|---|---|---|---:|---:|---:|---:|---|---|---|
| `stage25-archive01-test-wt` | HEAD(detached) | `147962d6ec9fe6f97a5e42a59ecae8113a53e1e1` | 507,267,348 | 3,640 | 15 | 15 | chrome_cdp_profile_cache(204文件/17,867,273B)；blender_backup_matches_HEAD_blob(1文件/12,645,437B) | 无 | 已移除 / 原路径存在=false |
| `stage25-archive01-test2-wt` | HEAD(detached) | `d000e845435e266e7eb1a228f9cfac1be06d90b7` | 477,526,032 | 3,457 | 4 | 4 | 无 | stage25_final_precheck.json | 已移除 / 原路径存在=false |
| `stage25-archive01-verify-wt` | HEAD(detached) | `8bf328994d8c024d49f0d32062cf1129d49fd131` | 477,521,291 | 3,456 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `stage25-archive01-verify-wt2` | HEAD(detached) | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 476,192,748 | 3,456 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `stage25-archive01-wt` | archive/stage25-bridge-foundation-01 | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 477,506,940 | 3,456 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `stage25-fix01-wt` | audit/stage25-review-fix-01 | `c6724800350ec4b1cc909396a5e24240e6b4f1e6` | 468,168,516 | 3,355 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `stage25-review-wt` | audit/stage25-independent-review-01 | `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6` | 467,542,439 | 3,331 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `stage25-review02-test-wt` | HEAD(detached) | `c6724800350ec4b1cc909396a5e24240e6b4f1e6` | 584,708,763 | 4,206 | 19 | 19 | chrome_cdp_profile_cache(584文件/68,108,100B)；blender_backup_matches_HEAD_blob(1文件/12,645,437B)；intermediate_animation_frames_formal_mp4_archived(266文件/35,988,260B) | 无 | 已移除 / 原路径存在=false |
| `stage25-review02-wt` | audit/stage25-independent-review-02 | `e062df6bbb65f604b4815eb2c83dd9c250714d43` | 476,725,770 | 3,433 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `archive-stage24-sync-01` | archive/stage24-bridge-foundation-01 | `7d619ea0531f01777b3410d651f2c0c25429edde` | 447,998,352 | 3,329 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `stage24-archive-fix01` | fix/stage24-archive-fix-01 | `d301bb870afce1f7a9c872f3e8be38b3d363982e` | 447,990,539 | 3,329 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |
| `stage24-finalize-storage-migration01` | fix/stage24-finalize-and-storage-migration-01 | `fd30ac5097db727e86307c9c4c0514dbdd509aed` | 462,063,676 | 3,468 | 0 | 0 | 无 | 无 | 已移除 / 原路径存在=false |

## 4. 清理后 Worktree 登记

清理后仅剩根工作区（本清理任务自身 Worktree 在提交、推送、验证完成后再执行 `git worktree remove` 自清理，最终结果见交付说明及最终扫描）。没有 Worktree 位于 `E:` 或其他非 G 盘。

## 5. 保留项

- 根工作区 5 个已修改 tracked 文件（`experiments/TerrainFoundation10/outputs/` 下 JSON）与 18 个 untracked 用户/其他任务文件均保留，未纳入本次清理，SHA-256 记录在 `PRESERVED_ASSETS_MANIFEST.json`。
- 7 个唯一 `.blend1`：它们与当前 `.blend` 及同路径历史 Git blob 均不同，无法确认可被覆盖，按「不确定先保留」保留，见 `PRESERVED_ASSETS_MANIFEST.json` 与 `CLEANUP_ACTIONS.json`。
