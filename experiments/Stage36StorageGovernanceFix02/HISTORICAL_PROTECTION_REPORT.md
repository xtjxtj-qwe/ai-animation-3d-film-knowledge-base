# 历史保护与存储治理回归报告（WP-04 / WP-06）

本报告核验 FIX-02 未破坏 main、Stage24/25/35 正式归档、上一轮依赖安装分支、上一轮修复分支、GAP、package 文件、原始课程/正式成果及上一轮修复报告；并记录本轮清理与最终存储状态。

## 1. 核验方法

- 独立只读脚本：`tools/storage-governance/tests/check-historical-protection.ps1`（新增），本地 `git rev-parse` + 远程 `git ls-remote --heads origin` 双重核验。
- 结果文件：`evidence/historical_protection_check.json`（15/15 checks passed）；harness T39 本地核验结果 `evidence/tests/t39_historical_protection_local.json`（当时主根 3,218,062,051 B，尚未做失败尝试归档/临时清理；最终数字以下文本与最终 postcheck 为准）。
- 主项目根：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`；基线分支 `audit/stage36-storage-governance-fix-01`；基线 SHA `72ff78b586df5acc10b9a6ad9d3434c127c0fde1`；任务分支 `audit/stage36-storage-governance-fix-02`。

## 2. 受保护 refs（本地 + 远程 origin）

| Ref | 期望 / 实际 SHA | 本地 | 远程 |
| --- | --- | --- | --- |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 一致 | 一致 |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 一致 | 一致 |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 一致 | 一致 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 一致 | 一致 |
| `audit/stage36-dependency-installation-01` | `d53ea8a509607fd9280450e5d02b03e126282249` | 一致 | 一致 |
| `audit/stage36-storage-governance-fix-01` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | 一致 | 一致 |

说明：实际远程/本地归档分支名为 `archive/stage24-bridge-foundation-01` 与 `archive/stage25-bridge-foundation-01`（不存在额外的远程 `-02` 归档分支）；核验按实际存在且受保护的历史归档分支执行，均未变化。

## 3. GAP 与 package 文件

- `00_Overview/GAPS.md` 基线 blobs（`72ff...`）`52e0a76c14e92b07e28a952386e2eae87e7d181f`；当前工作区 blob `52e0a76c14e92b07e28a952386e2eae87e7d181f`，完全一致；`CLOSED` token 计数基线/当前均为 5，未关闭/新增/合并/重编号任何 GAP。
- tracked `**/package.json`、`**/package-lock.json` 共 4 个文件：相对基线的 `git diff --name-only` 为空，`git status --porcelain` 为空，每个 tracked 文件基线 blob 与当前 blob 哈希一致（`package_json_and_lock_unchanged: passed`）。仓库根没有 `package.json`/`package-lock.json`，未创建新的；未重装依赖、未修改核心版本、未删除 `node_modules`。

## 4. Worktree、变更范围与上一轮修复保护

- `git worktree list` 共 15 个 worktree（含主根与 fix-02），全部位于 G 盘项目根目录内，`outside_project_root=[]`（T17/T39 同样验证 0 个外部 worktree）。
- 变更范围检查（最终提交前复跑，Manifest 生成前）：`git diff --name-only` 7 个 tracked 修改 + 18 个 status 条目（含未跟踪目录行，展开后为交付文件若干），全部属于 `tools/storage-governance/` 或 `experiments/Stage36StorageGovernanceFix02/`，`disallowed=[]`；最终文件级清单与 SHA-256 以 `EVIDENCE_MANIFEST.json` 为准。
- 上一轮修复 worktree `...\.worktrees\stage36-storage-governance-fix-01` 存在且 `git status --porcelain` 0 条 dirty（`previous_fix01_worktree_clean: passed`），其原始报告/证据未被修改；上一轮交付目录 `experiments/Stage36StorageGovernanceFix/` 只读参照未写入。
- 未执行任何禁止操作：没有 `git clean -fdx`、`git reset --hard`、`git gc --prune=now`、未经核准批量删除、自动清理不明来源缓存、覆盖历史报告/Manifest；未修改 `main`、历史归档、GAP、`learning/bridge-production-01` 不存在、未启动 Stage36 Wave1。

## 5. 存储与清理

### 5.1 清理清单（只删除本轮创建且归属明确的对象）

记录文件：`evidence/cleanup_manifest.json`。删除采用永久删除（不放入回收站，符合用户偏好与任务归属要求）。

| 对象 | 删除前大小 / 文件数 | 处置 |
| --- | --- | --- |
| `tests_previous_attempt`（旧 21 条 harness 失败尝试） | 1,348,334 B / 105 | 原始文件打包为 `evidence/test_attempt_failures/previous_attempt_T07_warning_status_failure_raw.zip`，保留 run/results 文本后删除目录 |
| `tests_attempt_05`（34/40 失败） | 2,975,410 B / 227 | 打包 `...attempt_05_six_failures_T22_T24_T31_T36_T37_T38_raw.zip` + run/results 后删除 |
| `tests_attempt_06`（39/40 失败） | 2,791,518 B / 226 | 打包 `...attempt_06_one_failure_T38_runid_exists_raw.zip` + run/results 后删除 |
| `tests_attempt_07`（39/40 失败） | 3,013,441 B / 236 | 打包 `...attempt_07_one_failure_T38_empty_stderr_Length_raw.zip` + run/results 后删除 |
| `tests_attempt_08`（skip real 的 40/40，被最终真实全量取代） | 3,030,057 B / 236 | 直接删除，仅保留清理记录与 harness 原日志 |
| `.tasktmp/`（自建 `smoke1/` 与 `harness_run_05..09` 日志） | 95,186 B / 17 | harness 原始日志复制到 `evidence/test_attempt_failures/harness_run_*.log`，清理 `smoke1` 与目录后删除 |
| `.storage-governance-runtime/`（本轮 transient run 目录，证据已复制进 evidence） | 717,224 B / 110 | 确认 run 证据已复制后删除 |
| harness 测试根 `.tasktmp/governance-tests` | 2,073,821 B / 314 | 由 harness 自动清理（结果 JSON `test_root_cleanup.removed=true`） |

未删除：`node_modules`、任何正式课程/视频/Blend/源码/证据、旧 fix-01 交付与证据、G 盘外无法归属文件（未触碰）、任何未确认资产。

### 5.2 当前存储快照

- 历史保护脚本首次运行（失败尝试归档+临时目录清理后）：主项目根 `3,204,287,848 B`（47,069 文件）；fix-02 worktree `94,264,901 B`（972 文件）；G 盘剩余 `25,610,485,760 B`。
- 历史保护脚本最终复跑（全部正式文档与 postcheck 生成后、Manifest 生成前）：15/15 checks 全部通过；主项目根 `3,204,454,233 B`（47,081 文件，超 3.2GB 预警线 `4,454,233 B`，低于 3.5GB 硬上限）；fix-02 worktree `94,431,286 B`（984 文件）；G 盘剩余 `25,610,293,248 B`（≈23.85 GiB）。
- 真实运行历史峰值（均在 G 盘、低于 3.5GB）：Remotion compositions `3,266,511,998 B`；PowerShell 入口 `3,217,715,365 B`；Blender 入口 `3,217,892,781 B`；G 盘最低剩余约 `25,610,485,760 B`–`25,620,840,448 B`，远高于 10GB。
- 最终 `storage-postcheck.ps1` 审计（`evidence/storage/final_postcheck.json`，`scanned_at_utc=2026-12-21T14:01:47.252Z`，exit 0 `postcheck_ok=true`）：主项目根 `3,204,395,655 B`（47,080 文件，仍高于 3.2GB 预警线但低于 3.5GB 硬上限：`final_root_below_warning=false`、`final_root_below_hard=true`）；fix-02 worktree `94,372,708 B`（983 文件）；G 盘剩余 `25,610,354,688 B`（≈23.85 GiB，`g_free_at_least_min=true`）；`external_new_violations_zero=true`、`remotion_forbidden_caches_absent=true`、`tasktmp_exists=false`、`working_directory_inside_project=true`。该审计未指定 `RunDirectory`，`process_compliant=null` 属预期（过程合规由各 run.json 与 T37/T15 等独立报告给出）。后续写入 Manifest/保护报告本身会带来少量字节增长，最终提交后以 push 核验与实际 `Get-ChildItem` 读取为准，但仍低于 3.5GB 硬上限。

## 6. 未解决限制与结论

- `HISTORICAL_PROTECTION: PASS`（全部受保护 refs、GAP、package、worktree、旧修复证据与变更范围检查通过）。
- `main`、Stage24/25/35 归档、上一轮依赖安装分支、上一轮修复分支均保持基线 SHA；远程与本地一致。
- 项目根目前仍略高于 3.2GB 预警线（低于 3.5GB 硬上限），因此低占用运行返回 `COMPLETED_WITH_WARNING`/`WARNING_ALLOWED`，高占用新操作将被预检拒绝；本任务不要求也不得为达标删除已有成果（长期保留 0.3–1GB 目标是后续治理目标）。
- 未解决限制与 FIX-02 其他部分一致：无 OS 级文件系统硬配额、轮询非实时拦截、非 G 真实写入测试 NOT_RUN、权限 coverage gaps 9 处、监控深度/归属词边界；详见 `RUNTIME_MONITORING_LIMITATIONS.md`。

`DEPENDENCY_REINSTALLATION: NOT_RUN`  
`STAGE36_WAVE1: NOT_AUTHORIZED`