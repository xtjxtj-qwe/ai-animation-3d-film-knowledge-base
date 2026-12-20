# Stage25 项目外 Worktree 迁移报告

- 任务：`TASK-STAGE24-FINALIZE-AND-STORAGE-MIGRATION-01`
- 迁移时间：2026-12-20（本地 UTC+8）
- 源磁盘：`E:\`（项目外）
- 目标位置：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\<原目录名>`
- 迁移对象：`git worktree list --porcelain` 中位于 `E:\stage25-*` 的 9 个 Stage25 Worktree
- 机器可读证据：`WORKTREE_BEFORE_AFTER.json`（9 条完整前后对比，含全部 dirty 文件 SHA-256 与整树文件清单 SHA-256）、`EXTERNAL_DISK_INVENTORY.json`

## 1. 方法与实践差异

1. 先通过 `git worktree list --porcelain` 获取准确完整路径，逐个核对分支、HEAD 与 `git status --porcelain`。
2. 先尝试 Git 原生 `git worktree move E:\stage25-archive01-verify-wt2 <G 盘目标>`，返回 `fatal: failed to move ...: Improper link`（跨盘移动失败）；源目录仍存在、目标不存在、Worktree 登记未变，未造成数据损坏。
3. 改用任务内脚本 `scripts/migrate_one_worktree.mjs`：
   - 记录迁移前分支/HEAD、`git status`、ignored 状态与工作区全文件 SHA-256；
   - 使用 `robocopy /E /COPY:DAT /DCOPY:T /R:1 /W:1 /XJ /MT:8` 原样复制整个目录（包含 `.git` 指针文件、所有 ignored 文件与未跟踪文件，不使用 `/MIR` 或删除选项）；
   - 对目标目录所有文件逐个计算 SHA-256 并比对；整树文件清单哈希一致；
   - 将主仓库 `.git/worktrees/<name>/gitdir` 指针改写为新的 G 盘路径；
   - 在新路径验证分支、HEAD、`git status --porcelain` 及 ignored 条目数与迁移前逐字符/数量一致，且 `git worktree list` 已正确登记；
   - 全部验证通过后才删除原 E 盘目录。
4. 未使用 `git reset`、未使用 `git clean -fdx`、未强制清空整个目录、未丢弃任何未提交修改或未跟踪文件。
5. 迁移后 `git worktree list --porcelain` 共 13 个 Worktree（主仓库 + Stage24 相关 3 个 + Stage25 9 个），全部路径位于 `G:` 盘；E 盘旧 Worktree 路径数量为 0。

## 2. 逐个迁移结果

| Worktree（原路径 E:\） | 迁移后 G 盘路径 | 分支（迁移前） | HEAD（迁移前后一致） | 迁移前状态 | 修改/未跟踪/忽略 | 原文件数 / 原字节 | 迁移结果与验证 |
|---|---|---|---|---|---|---|---|
| `E:\stage25-archive01-test-wt` | `.worktrees\stage25-archive01-test-wt` | `HEAD`（detached） | `147962d6ec9fe6f97a5e42a59ecae8113a53e1e1` | dirty | 修改 15；未跟踪 0；忽略 205 | 3,640 / 507,267,348 | success；全文件 SHA-256 一致；树清单 `aacd6b30aaba...` 一致；原路径不存在 |
| `E:\stage25-archive01-test2-wt` | `.worktrees\stage25-archive01-test2-wt` | `HEAD`（detached） | `d000e845435e266e7eb1a228f9cfac1be06d90b7` | dirty | 修改 3；未跟踪 **1**（`stage25_final_precheck.json`）；忽略 0 | 3,457 / 477,526,032 | success；未跟踪文件完整保留并校验哈希；树清单 `f0f2fd921663...` 一致；原路径不存在 |
| `E:\stage25-archive01-verify-wt` | `.worktrees\stage25-archive01-verify-wt` | `HEAD`（detached） | `8bf328994d8c024d49f0d32062cf1129d49fd131` | clean | 修改 0；未跟踪 0；忽略 0 | 3,456 / 477,521,291 | success；树清单 `3c3d583a1633...` 一致；原路径不存在 |
| `E:\stage25-archive01-verify-wt2` | `.worktrees\stage25-archive01-verify-wt2` | `HEAD`（detached） | `0deb0e13a17fe498653f23408901c6418c5f27a3` | clean | 修改 0；未跟踪 0；忽略 0 | 3,456 / 476,192,748 | success；树清单 `cd1537d634ca...` 一致；原路径不存在 |
| `E:\stage25-archive01-wt` | `.worktrees\stage25-archive01-wt` | `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | clean | 修改 0；未跟踪 0；忽略 0 | 3,456 / 477,506,940 | success；树清单 `870190814414...` 一致；原路径不存在 |
| `E:\stage25-fix01-wt` | `.worktrees\stage25-fix01-wt` | `audit/stage25-review-fix-01` | `c6724800350ec4b1cc909396a5e24240e6b4f1e6` | clean | 修改 0；未跟踪 0；忽略 0 | 3,355 / 468,168,516 | success；树清单 `ff1460a69d37...` 一致；原路径不存在 |
| `E:\stage25-review-wt` | `.worktrees\stage25-review-wt` | `audit/stage25-independent-review-01` | `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6` | clean | 修改 0；未跟踪 0；忽略 0 | 3,331 / 467,542,439 | success；树清单 `710e13f8e47d...` 一致；原路径不存在 |
| `E:\stage25-review02-test-wt` | `.worktrees\stage25-review02-test-wt` | `HEAD`（detached） | `c6724800350ec4b1cc909396a5e24240e6b4f1e6` | dirty | 修改 19；未跟踪 0；忽略 851 | 4,206 / 584,708,763 | success；树清单 `095478b04c55...` 一致；原路径不存在 |
| `E:\stage25-review02-wt` | `.worktrees\stage25-review02-wt` | `audit/stage25-independent-review-02` | `e062df6bbb65f604b4815eb2c83dd9c250714d43` | clean | 修改 0；未跟踪 0；忽略 0 | 3,433 / 476,725,770 | success；树清单 `f1a8e5affe4b...` 一致；原路径不存在 |

所有 9 条记录共同满足：`all_files_sha256_equal=true`、`content_mismatch_count=0`、`git_status_equal=true`、`source_path_exists_after=false`、`target_path_exists_after=true`，迁移后 branch/HEAD 与迁移前一致。

## 3. Dirty / 未跟踪文件保护

- `stage25-archive01-test-wt`：迁移前 15 个已修改跟踪文件（Stage25 Blender 库、日志、渲染视图、验证 JSON 及 `Stage25ReviewFix01` 测试报告）原样保留；迁移后逐个文件 SHA-256 与迁移前一致。
- `stage25-archive01-test2-wt`：3 个已修改跟踪文件 + 1 个未跟踪文件 `stage25_final_precheck.json` 全部保留；迁移后哈希一致。
- `stage25-review02-test-wt`：19 个已修改跟踪文件（含 Stage25 model dump、Blender 库、日志、渲染 PNG、验证报告）与 851 个 ignored 条目原样保留；迁移后哈希一致。
- 逐文件路径、迁移前哈希、迁移后哈希和整树清单哈希见 `WORKTREE_BEFORE_AFTER.json`。

## 4. 迁移后复核

- 最终状态验证见 `evidence/final_state_validation.json`：9/9 Worktree 新路径存在、旧路径不存在、HEAD/分支/`git status` 行数一致、全部 dirty 文件 SHA-256 一致。
- `git worktree list --porcelain` 中没有任何 `E:` 盘路径；全部 13 个 Worktree 位于 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`（含其 `.worktrees` 子目录）。
- 原 9 个 `E:\stage25-*` Worktree 路径全部不存在。
- 未修改/删除任何分支引用；所有迁移前分支仍存在且 HEAD 不变（`archive/stage25-bridge-foundation-01`、`audit/stage25-review-fix-01`、`audit/stage25-independent-review-01`、`audit/stage25-independent-review-02` 等）。