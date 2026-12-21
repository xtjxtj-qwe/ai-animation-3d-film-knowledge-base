# Stage36 Storage Governance — FIX-04 历史保护核验报告

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04`
核验时间：2026-12-21（UTC）
核验脚本：`tools/storage-governance/tests/check-historical-protection.ps1`（只读）
原始证据：`evidence/historical/historical_protection_check.json`（中间一次核验记录保留于 `historical_protection_check_intermediate.json`，最终结论以 `historical_protection_check.json` 为准）

## 1. 结果

**20 / 20 检查全部通过（HISTORICAL_PROTECTION: PASS）**，`exit_code=0`。

## 2. 受保护 refs（本地与 origin 远程均核验）

| Ref | 期望 SHA | 本地实际 | 远程实际 | 结果 |
| --- | --- | --- | --- | --- |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 一致 | 一致 | PASS |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 一致 | 一致 | PASS |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 一致 | 一致 | PASS |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 一致 | 一致 | PASS |
| `audit/stage36-dependency-installation-01` | `d53ea8a509607fd9280450e5d02b03e126282249` | 一致 | 一致 | PASS |
| `audit/stage36-storage-governance-fix-01` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | 一致 | 一致 | PASS |
| `audit/stage36-storage-governance-fix-02` | `70580ee9ead13c2f7da364aece86361b2f9d8748` | 一致 | 一致 | PASS |
| `audit/stage36-storage-governance-fix-03`（FIX-04 基线） | `5808bd7f702c98cbeb4c8938125a445f212261c3` | 一致 | 一致 | PASS |

- 基线：`audit/stage36-storage-governance-fix-03` = `5808bd7f702c98cbeb4c8938125a445f212261c3`。
- 任务分支：`audit/stage36-storage-governance-fix-04`；工作树 HEAD 创建时即基线 SHA，未改写任何受保护 ref。
- 未修改 main，未修改/删除历史归档分支，未创建 Stage36 Wave1 开发分支，未归档。

## 3. GAPS.md

- `00_Overview/GAPS.md` blob SHA：`52e0a76c14e92b07e28a952386e2eae87e7d181f`（与基线及期望一致）。
- `CLOSED` token 计数：5（与基线一致）。
- 未修改、合并或重编号任何 GAP。

## 4. 4 个受保护 tracked package 文件

| 文件 | 基线 blob | 当前 blob | 结果 |
| --- | --- | --- | --- |
| `artifacts/TC-001/package-lock.json` | `4d5ec61dd8f7c7c2bfcd33df827dba15ccef4767` | 同左 | PASS |
| `artifacts/TC-001/package.json` | `6f8e52cf7e1f418e024d63d343da7bda7f95251b` | 同左 | PASS |
| `experiments/Stage36PipelineValidation/src/remotion/package-lock.json` | `0ed848f4e3b987bf6b2143acfaee6531f4060291` | 同左 | PASS |
| `experiments/Stage36PipelineValidation/src/remotion/package.json` | `7ec33474a9ffa1a54e032fa7fe535f980a8f2fbd` | 同左 | PASS |

- tracked package 文件数量 = 4；`git diff` 对基线 = 0；`git status --porcelain` = 0。
- 未重装依赖、未运行 `npm ci`、未修改任何 package.json / package-lock.json。

## 5. Worktree 位置与历史 worktree 清洁度

- `git worktree list --porcelain` 共 17 个（含主项目根与 16 个 worktree），**outside_project_root = 0**，全部位于 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` 内。
- FIX-04 worktree：`.worktrees/stage36-storage-governance-fix-04`（本任务唯一写入工作树）。
- FIX-01 / FIX-02 / FIX-03 历史 worktree 均存在且 `git status --porcelain` 为空（清洁）。
- 未删除任何正式课程、视频、Blend、源码或历史证据；仅清理本任务在 FIX-04 worktree 内自建的 `.tasktmp` 与 `.storage-governance-runtime` 临时目录（测试证据已复制到交付目录）。

## 6. 变更范围

- 跟踪 diff + 未跟踪文件全部限定在允许目录：
  - `tools/storage-governance/`
  - `experiments/Stage36StorageGovernanceFix04/`
- `disallowed_paths = []`，`changes_limited_to_allowed_directories = PASS`。
- 未在 C/D/E/F 盘创建项目文件、工作目录、临时文件、缓存、日志、渲染文件或测试证据；全部测试 fixture 位于 FIX-04 worktree 的 G 盘 `.tasktmp` 内并已清理。

## 7. 存储与容量（十进制字节口径）

最终核验快照（`historical_protection_check.json`）：

| 指标 | 数值 | 限制/结果 |
| --- | --- | --- |
| 项目根实际占用 | `3,417,216,198 B`（52,245 files） | 低于 3.5GB 硬上限；高于 3.2GB 预警线 |
| FIX-04 worktree 占用 | `108,116,851 B`（2,558 files） | 低于 worktree 峰值硬上限 3.5GB |
| G 盘剩余空间 | `25,273,245,696 B` | 高于 10,000,000,000 B 最低要求 |

任务开始前快照（`evidence/storage/before_after_storage.json`）：项目根 `3,308,822,626 B`（49,679 files）、G 盘剩余 `25,443,053,568 B`。项目根增长主要来自 FIX-04 证据、源码快照与其他并行任务在项目根内的活动；任务期间始终低于 3.5GB 硬上限且 G 盘剩余高于 10GB。

## 8. 禁止项确认

- 未修改 `main` / 历史归档 / GAP；
- 未删除正式课程、视频、Blend、源码或历史证据；
- 未重装依赖 / 未运行 `npm ci`；
- 未创建 Stage36 Wave1 开发分支；
- 未执行未经授权的归档（`git tag`/归档分支未创建）；
- 未执行正式 render/still、未制作新视频；
- 未修改 FIX-03 原始失败/成功测试证据，FIX-03 worktree 保持清洁；
- 未创建用户证书、未导出私钥、未修改系统安全设置；私钥未写入 Git/项目目录。