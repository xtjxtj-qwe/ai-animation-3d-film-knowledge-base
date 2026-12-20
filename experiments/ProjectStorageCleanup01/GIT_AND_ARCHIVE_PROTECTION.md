# GIT_AND_ARCHIVE_PROTECTION — Git、归档与用户成果保护核验

- 任务：`TASK-PROJECT-STORAGE-CLEANUP-01`
- 清理任务分支：`maintenance/project-storage-cleanup-01`，从 `main` 精确 SHA `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 创建，位于 `.worktrees/project-storage-cleanup-01`；`main` 未被切换、未被提交修改。
- 核验来源：`evidence/pre_cleanup_snapshot.json` / `post_cleanup_snapshot.json` 的 `git_refs`、`git_root_status`；`git ls-remote --heads origin` 实测；`git worktree list --porcelain` 实测。

## 1. 受保护远程分支（清理前后一致）

| 分支 | 本地 SHA（快照） | 远程 SHA（快照） | 状态 |
|---|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 一致/未变 |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 一致/未变 |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 一致/未变 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 一致/未变 |
| `fix/stage24-archive-fix-01` | `d301bb870afce1f7a9c872f3e8be38b3d363982e` | `d301bb870afce1f7a9c872f3e8be38b3d363982e` | 一致/未变 |
| `fix/stage24-finalize-and-storage-migration-01` | `fd30ac5097db727e86307c9c4c0514dbdd509aed` | `fd30ac5097db727e86307c9c4c0514dbdd509aed` | 一致/未变 |
| `audit/stage24-independent-review-01` | `3c21fccb8b9d364ef7ec46d9d0502424f729b111` | `3c21fccb8b9d364ef7ec46d9d0502424f729b111` | 一致/未变 |
| `audit/stage25-independent-review-01` | `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6` | `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6` | 一致/未变 |
| `audit/stage25-independent-review-02` | `e062df6bbb65f604b4815eb2c83dd9c250714d43` | `e062df6bbb65f604b4815eb2c83dd9c250714d43` | 一致/未变 |
| `audit/stage25-review-fix-01` | `c6724800350ec4b1cc909396a5e24240e6b4f1e6` | `c6724800350ec4b1cc909396a5e24240e6b4f1e6` | 一致/未变 |
| `learning/bridge-foundation-01` | `5429362daebf063a882e64a8dc5763cfd698e835` | `5429362daebf063a882e64a8dc5763cfd698e835` | 一致/未变 |
| `learning/bridge-foundation-02` | `7af74da443627712e10b94d992b08f886a38a01f` | `7af74da443627712e10b94d992b08f886a38a01f` | 一致/未变 |
| `learning/bridge-foundation-03` | `03b745f1b84bd53221c5451332bc27abe4ed5219` | `03b745f1b84bd53221c5451332bc27abe4ed5219` | 一致/未变 |

- 清理前后远程引用快照：122 个远程 head，逐引用完全一致（清理后快照 122 个；任务分支当时尚未推送）。
- 本地仅新增清理任务分支与 2 个救援分支；没有删除或改写远程分支，没有强推，没有重写历史。
- 任务分支提交并推送后，仅新增 `refs/heads/maintenance/project-storage-cleanup-01` 远程引用；推送后实测远程 HEAD 记录在最终交付回复中（报告无法预先写入自身提交 SHA）。
- 未创建 Stage36 分支：本地/远程扫描 stage36 引用数 = 0。
- GAP 状态未改：本任务只做工作区/缓存清理、存储规则补充和报告交付，未编辑 GAP 文件、未关闭/合并/重编号任何 GAP；未宣称审核通过。
- 原始课程文档、源码、正式模型/视频/最终渲染、独立审核证据、正式归档 Manifest 未被修改或删除；清理新提交仅位于任务分支，不改变历史归档分支内容。

## 2. 本地救援引用（未推送）

| 引用 | SHA | 说明 |
|---|---|---|
| `rescue/stage25-archive01-test-wt-147962d6` | `147962d6ec9fe6f97a5e42a59ecae8113a53e1e1` | 仅本地，未推送 |
| `rescue/stage25-archive01-test2-wt-d000e845` | `d000e845435e266e7eb1a228f9cfac1be06d90b7` | 仅本地，未推送 |

## 3. 根工作区保护

- 根工作区当前分支：`learning/terrain-foundation-10-fix-01` @ `74f77af2eca7b81d2d181afb4d8d58d8c0731647`。
- 跟踪文件修改（5 个，清理前后 SHA-256 一致，未改动/未还原）：
| 路径 | 状态 | 字节 | SHA-256 |
|---|---|---:|---|
| `experiments/TerrainFoundation10/outputs/wp01_contract_tests.json` | M | 10,101 | `9875198ce8e284aea18b7e3f715e740e687e83f5bf78cdc2db8a8bac51a83a34` |
| `experiments/TerrainFoundation10/outputs/wp02_adapter_tests.json` | M | 12,574 | `dd2df25353823b4fa1b00b228250772aa557dbaa6d814376f42de6bf6b526f86` |
| `experiments/TerrainFoundation10/outputs/wp05/blender_validate_report.json` | M | 37,291 | `ecfb64327768eb944af3036fb8182757deedd0095d725f0b246b0a61ff413834` |
| `experiments/TerrainFoundation10/outputs/wp05/cross_engine_comparison.json` | M | 49,909 | `2c49937beabc619f1899204641d804808ddae8ee73a7bcabe92dcff81578cd39` |
| `experiments/TerrainFoundation10/outputs/wp07/verification_report.json` | M | 13,225 | `bec90504af5078b8d19b5f6ece5bf52328db90f28afe49ebdfc6914671f71f22` |
- 根工作区 18 个 untracked 文件（用户/其他任务文件）全部保留，完整路径与 SHA-256 见 `PRESERVED_ASSETS_MANIFEST.json` 的 `root_working_tree_protected_entries`。
- 正式媒体资产保留实测：64 个 `.mp4`（83,240,611 B）、46 个 `.blend`（83,669,998 B）、2 个 `.wav`（15,360,088 B）、7 个保留的唯一 `.blend1`（16,525,794 B）；逐文件 SHA-256 见 `PRESERVED_ASSETS_MANIFEST.json`。
- 救援资产：Stage25 dirty/untracked 38 文件 + runtime agent-work 5 文件 = 43 文件 / 32,423,649 B 全部哈希一致；E 盘项目残留 22 文件 / 11,456,755 B 全部哈希一致。

## 4. 清理任务自身 Worktree

- 提交、推送并核验远程分支后，从项目根执行 `git worktree remove .worktrees/project-storage-cleanup-01`（普通移除、无 `--force`；当前步骤在最终交付前执行）。
- 任务分支引用在 Worktree 删除后仍保留在本地与远程；所有交付报告、证据与救援文件已随提交进入 Git 远程分支，不因本地 Worktree 删除而丢失。
- `.worktrees/` 在上述移除后不含任何旧任务 Worktree；后续新任务不得在其他盘重新创建项目工作目录。
