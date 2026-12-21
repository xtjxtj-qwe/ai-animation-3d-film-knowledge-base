# 历史保护与存储治理报告

- 只读核验脚本：`tools/storage-governance/tests/check-historical-protection.ps1`
- 最终原始 JSON：`evidence/historical/historical_protection_check.json`
- 最终退出码：0；**22/22 项检查通过**（`all_checks_passed=true`）。
- 基线：`audit/stage36-storage-governance-fix-04` @ `5140d0d947ee20fd342c4cebabc8418a38cbbe9c`
- 任务分支：`audit/stage36-storage-governance-fix-05`（由该基线创建；最终 HEAD 在提交后于交付回复中给出；Manifest 对应最终内容提交）。

## 1. 受保护 refs（本地与 origin 均已核对）

| ref | 期望 SHA | 本地/远程一致 |
|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 一致 |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 一致 |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 一致 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 一致 |
| `audit/stage36-dependency-installation-01` | `d53ea8a509607fd9280450e5d02b03e126282249` | 一致 |
| `audit/stage36-storage-governance-fix-01` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | 一致 |
| `audit/stage36-storage-governance-fix-02` | `70580ee9ead13c2f7da364aece86361b2f9d8748` | 一致 |
| `audit/stage36-storage-governance-fix-03` | `5808bd7f702c98cbeb4c8938125a445f212261c3` | 一致 |
| `audit/stage36-storage-governance-fix-04` | `5140d0d947ee20fd342c4cebabc8418a38cbbe9c` | 一致 |

`git ls-remote --heads origin` 无错误；本地 `rev-parse --verify` 全部相等。未创建任何 Stage36 Wave1 开发分支；未修改任何受保护 ref；未删除远程分支。

## 2. GAP 与受保护 package 文件

- `00_Overview/GAPS.md` 当前 blob：`52e0a76c14e92b07e28a952386e2eae87e7d181f`，与基线及期望一致。
- `CLOSED` 标记计数：5（与基线一致）；没有关闭、合并、重编号或修改任何历史 GAP。
- 4 个 tracked package 文件：
  1. `artifacts/TC-001/package-lock.json`：baseline `4d5ec61dd8f7c7c2bfcd33df827dba15ccef4767`
  2. `artifacts/TC-001/package.json`：baseline `6f8e52cf7e1f418e024d63d343da7bda7f95251b`
  3. `experiments/Stage36PipelineValidation/src/remotion/package-lock.json`：baseline `0ed848f4e3b987bf6b2143acfaee6531f4060291`
  4. `experiments/Stage36PipelineValidation/src/remotion/package.json`：baseline `7ec33474a9ffa1a54e032fa7fe535f980a8f2fbd`
- `git diff <baseline> -- <4 files>` 为空、`git status --porcelain -- <4 files>` 为空；blob 逐项相等。
- 说明：本任务为控制容量使用 sparse-checkout 创建 worktree，未选中的非允许目录 package 文件不在工作树磁盘上；因此 blob 比对采用不可变 `HEAD:<path>` tree blob（对 sparse 安全），并配合 diff/porcelain 检查确认未修改；该项在 `historical_protection_check.json` 中记录 `comparison_source=HEAD_tree_blob_sparse_worktree_safe`。

## 3. 变更范围与 worktree 位置

- 变更严格限制在 `tools/storage-governance/` 与 `experiments/Stage36StorageGovernanceFix05/`；检查时 `all_changed_paths_count=1049`（12 个 tracked diff + 1037 个新增证据/文档文件），`disallowed_paths=[]`。
- 18 个 worktree 全部位于 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\` 下，`outside_project_root=[]`。
- 以下历史 worktree 均存在且干净（`dirty_entries=0`）：FIX-01、FIX-02、FIX-03、FIX-04；未改写其规范证据或文件。
- 任务开始时主工作目录停在 `learning/terrain-foundation-10-fix-01` 且有用户既有脏状态；本任务未切换或清理主工作目录，而是在新 worktree 中工作。

## 4. 存储治理（十进制字节）

检查时刻（`historical_protection_check.json`）：

| 指标 | 实测/约束 |
|---|---|
| 项目根实际占用 | 3,430,795,902 B（约 3.4308 GB，54135 files） |
| 项目根预警线 | 3,200,000,000 B —— **已超过，按高占用策略要求审批与硬上限阻断** |
| 项目根硬上限 | 3,500,000,000 B —— 低于硬上限约 69,204,098 B |
| G 盘剩余空间 | 23,398,526,976 B ≥ 10,000,000,000 B 最低要求 |
| FIX-05 worktree 占用 | 约 10.7 MB（10,704,390 B / 稀疏检出；完整 checkout 估算约 +108 MB 会超过 3.5GB，因此在写入前采用 `--no-checkout` + sparse-checkout，并如实记录） |
| 任务开始时记录（baseline 检查） | 项目根 3,420,821,515 B / 53098 files；G 盘剩余 25,264,689,152 B；FIX-05 worktree 初始 730,078 B / 48 files；详见 `STORAGE_CAPACITY_SNAPSHOT.md` 与 `evidence/storage/` |
| 依赖/缓存 | 未重装依赖，未执行 `npm ci`，未下载大型依赖；测试临时目录在 G 盘项目根内并在结束后删除 |

任务前/后快照由 `evidence/storage/storage_snapshot_before.json`（任务开始记录与提交前最终记录）给出；所有任务文件均位于 G 盘项目根内。

## 5. 明确未执行的禁止项

- 未修改 `main` 或任何归档分支。
- 未修改 GAP 状态/blob，未合并/重编号 GAP。
- 未删除正式课程、视频、Blend、源码或历史证据。
- 未重装依赖（`DEPENDENCY_REINSTALLATION = NOT_RUN`）。
- 未创建 Stage36 Wave1 开发分支，未启动正式课程/正式 Remotion render/still（`STAGE36_WAVE1 = NOT_AUTHORIZED`）。
- 未进行任何归档操作。