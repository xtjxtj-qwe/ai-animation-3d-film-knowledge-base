# TASK-STAGE36-STORAGE-GOVERNANCE-FIX-02 交付说明

本任务是对 `TASK-STAGE36-STORAGE-GOVERNANCE-HARDENING-01` 的定点修复，只处理 ChatGPT 独立审核确认的两个阻断问题：

- **F-01 跨盘写入监控覆盖不足、运行期间漏检**：动态覆盖实际存在的 C:/D:/E:/F: 根、共享缓存/临时目录、启动参数路径预检、CIM 进程树后代追踪与终止、运行结束全盘扫描；明确区分启动前约束 / 运行期检测 / 结束后审计。
- **F-02 3.5GB 容量限制依赖轮询、未知操作可按零预算启动**：所有统一入口任务强制显式预算（缺失/未知/负数/格式错误/零预算高占用一律拒绝），8 类操作模板与渲染预算公式，预警线/硬上限/G盘余量/Worktree 上限/安全余量启动前判定，运行期轮询终止与终止窗口证据。

本任务**不是** Stage36 Wave1、**不是**正式制作、**不是**依赖安装。未修改 `main`、Stage24/25/35 归档、上一轮依赖安装分支、GAP 状态、上一轮修复报告及历史证据。

## 最终状态

| 项目 | 结论 |
| --- | --- |
| CROSS_DISK_PREVENTION | PASS |
| CROSS_DISK_RUNTIME_MONITORING | PARTIAL |
| CAPACITY_PREFLIGHT | PASS |
| CAPACITY_RUNTIME_MONITORING | PASS |
| OS_LEVEL_HARD_LIMIT | NOT_IMPLEMENTED |
| REMOTION_RUNTIME | PASS |
| HISTORICAL_PROTECTION | PASS |
| STORAGE_GOVERNANCE | PARTIAL |
| DEPENDENCY_REINSTALLATION | NOT_RUN |
| STAGE36_WAVE1 | NOT_AUTHORIZED |

整体为 `PARTIAL` 的原因不是隐藏失败，而是如实披露技术边界：Windows 当前权限/环境未实现操作系统级文件系统配额（`OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED`）；跨盘运行期监控为轮询检测/终止而非实时拦截（`CROSS_DISK_RUNTIME_MONITORING: PARTIAL`）；真实非 G 盘写入测试因任务禁止向 C/D/E/F 写入任何任务文件而 `NOT_RUN`，以 G 盘受控模拟夹具验证机制；不可读目录形成 coverage gaps（真实 Remotion 运行 9 处）。

## 基线、分支与交付位置

- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 项目根目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`（唯一允许写盘 `G:`）
- 基线分支：`audit/stage36-storage-governance-fix-01`
- 基线 SHA：`72ff78b586df5acc10b9a6ad9d3434c127c0fde1`
- 任务分支：`audit/stage36-storage-governance-fix-02`
- 任务 worktree：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-02`
- 交付目录：`experiments/Stage36StorageGovernanceFix02/`
- 统一治理工具：`tools/storage-governance/`

## 交付文件

| 文件 | 内容 |
| --- | --- |
| `README.md` | 本文件：范围、状态、证据索引、测试汇总、存储与限制 |
| `CROSS_DISK_GUARD_DESIGN.md` | WP-01 跨盘防护设计：启动前约束/运行期监控/结束后审计分别设计 |
| `CROSS_DISK_MONITORING_REPORT.md` | 跨盘监控测试、真实只读扫描、模拟夹具、监控事件与覆盖缺口 |
| `CAPACITY_BUDGET_DESIGN.md` | WP-02 强制预算、8 类模板、渲染公式、阈值与判定/退出码 |
| `CAPACITY_BUDGET_TEST_REPORT.md` | 预算负向/边界/审批/真实小写入/快速写入终止测试证据 |
| `RUNTIME_MONITORING_LIMITATIONS.md` | 轮询延迟、终止窗口、权限缺口、非 OS 硬限制等技术边界 |
| `REGRESSION_TEST_REPORT.md` | 40/40 最终全量测试、真实 PowerShell/Blender/Remotion 回归、失败尝试记录 |
| `HISTORICAL_PROTECTION_REPORT.md` | 受保护 refs、GAP blob、package 文件、worktree、清理与存储核验 |
| `EVIDENCE_MANIFEST.json` | 最终提交全部交付文件的原始字节大小、SHA-256、用途、生成方式、验证状态 |
| `.gitattributes` | `* -text`，防止交付证据被 LF/CRLF 规范化改变磁盘原始字节 |
| `evidence/` | 测试结果、每个测试 JSON、受控运行 run.json/events.jsonl/stdout/stderr、真实 Remotion 运行、历史保护核验、清理清单、失败尝试原始归档、最终 postcheck |

## 测试汇总（最终全量）

- 最终结果：`total=40, passed=40, failed=0, skipped=0`，exit 0。证据：`evidence/tests/governance_tests_results.json`、`evidence/tests/governance_tests_run.txt`。
- T01–T39（其中 T15 拆分为 T15A/T15B）全部 PASS；T10 为真实 Remotion `compositions` 运行（非跳过）。
- 分类：真实 G 盘工具/只读/实际运行/混合真实 14 项；受控夹具/Stub/逻辑模拟/合成元数据 26 项。明细见 `REGRESSION_TEST_REPORT.md`。
- 真实工具入口回归：
  - PowerShell：`t38-powershell-entry-real-*`，exit 0 `OK`，`READ_ONLY`，peak `3,217,715,365 B`，错误 0、外部违规 0、coverage gaps 9。
  - Blender `4.5.10 LTS`：exit 0 `COMPLETED_WITH_WARNING`（主根在 3.2GB 预警线之上、低占用读取允许并告警），peak `3,217,892,781 B`，stdout 包含 `blender-entry-ok 4.5.10 LTS`。
  - Remotion 真实 compositions：`remotion-compositions-fix02-real-02`，系统 Chrome `C:/Program Files/Google/Chrome/Application/chrome.exe`（文件版本 `159.0.8154.108`），`--bundle-cache=false`，stdout 列出 `PipelineValidation 30 1920x1080 360 (12.00 sec)`；peak `3,266,511,998 B`，final `3,212,811,041 B`，G free min `25,620,840,448 B`，外部/缓存违规 0，监控错误 0，coverage gaps 9。
- 失败尝试真实记录保留在 `evidence/test_attempt_failures/`（4 个失败/中途尝试的原始 zip + run/results 文本 + harness 原日志），没有将历史失败改写成 PASS。

## 存储占用与关键指标

- 阈值口径：十进制度量 **GB**（内部统一字节比较）：预警 `3,200,000,000 B` = 3.2 GB，硬上限 `3,500,000,000 B` = 3.5 GB，Worktree 硬上限 `3,500,000,000 B`，G 盘最低剩余 `10,000,000,000 B` = 10 GB；1 GiB = 1,073,741,824 B，报告不混用。
- 清理后首次历史保护核验快照（`evidence/historical_protection_check.json` 前次内容）：主项目根 `3,204,287,848 B`（47,069 文件，超 3.2GB 预警线，低于 3.5GB 硬上限）。最终复跑（全部文档与 postcheck 生成后、Manifest 前，15/15 通过）：主根 `3,204,454,233 B`（47,081 文件），fix-02 worktree `94,431,286 B`（984 文件），G 盘剩余 `25,610,293,248 B`（≈23.85 GiB）。Manifest 自身写入后会有极小字节增量，最终提交后以 push 与实际读取为准。
- 所有真实运行峰值最高为 Remotion compositions `3,266,511,998 B` < 3,500,000,000 B；最终大小回落至 `3,212,811,041 B`。无真实运行触及硬上限。
- 最终 `storage-postcheck.ps1 -WorkingDirectory <fix-02 worktree> -Operation final_project_audit`（`evidence/storage/final_postcheck.json`，2026-12-21T14:01:47Z）：exit 0，`postcheck_ok=true`；主根 `3,204,395,655 B`（47,080 文件，`final_root_below_warning=false` 仍略高于 3.2GB 预警线，`final_root_below_hard=true`），worktree `94,372,708 B`（983 文件），G 盘剩余 `25,610,354,688 B`（≈23.85 GiB，`g_free_at_least_min=true`）；`external_new_violations_zero=true`、`remotion_forbidden_caches_absent=true`、`tasktmp_exists=false`、`working_directory_inside_project=true`；本次为无 `RunDirectory` 的项目审计，`process_compliant=null` 属预期（过程合规须由各 run.json/postcheck 单独给出）。`scan_errors_sample` 记录了 Windows 受保护/权限目录，不声称全面覆盖。

## 快速验证命令

```powershell
# 全量回归（约 3 分钟；包含真实 Remotion compositions、PowerShell、Blender 入口）
pwsh ./tools/storage-governance/tests/run-governance-tests.ps1 `
  -ExistingRealRemotionRunDirectory ./experiments/Stage36StorageGovernanceFix02/evidence/remotion_real_compositions_run

# 历史保护独立只读核验
pwsh ./tools/storage-governance/tests/check-historical-protection.ps1 `
  -OutputJson ./experiments/Stage36StorageGovernanceFix02/evidence/historical_protection_check.json

# 最终 postcheck（只读扫描 + 存储快照）
pwsh ./tools/storage-governance/storage-postcheck.ps1 `
  -WorkingDirectory . -Operation final_project_audit `
  -OutputJson ./experiments/Stage36StorageGovernanceFix02/evidence/storage/final_postcheck.json
```

## 明确未执行事项与限制

- 未重新安装依赖、未运行 `npm ci`、未删除 `node_modules`、未修改 `package.json`/`package-lock.json`。
- 未创建 `learning/bridge-production-01`，未启动 Stage36 Wave1，未制作正式课程/毕业作品，未修改 GAP，未删除正式学习成果。
- 未实现操作系统级文件系统硬配额；运行期 3.5GB 限制是**轮询检测并终止进程树**的阈值，检测/终止窗口内仍可能发生额外写入（T37 受控快速写入测试记录超限窗口额外写入 `557 B`、终止耗时 `908.59 ms`、最大检测延迟估计 `1.361 s`；真实 Remotion compositions 监控最大检测延迟估计 `5.489 s`）。
- 真实非 G 盘写入测试因任务硬性禁止向 C/D/E/F 写入任何任务文件而 `NOT_RUN`；跨盘检测逻辑用 G 盘上的模拟外部根/严格根夹具验证，明确标记为模拟。
- 监控存在权限不可读目录（coverage gaps）与浅层深度限制，详见 `RUNTIME_MONITORING_LIMITATIONS.md`；不自动删除无法归属文件。

`DEPENDENCY_REINSTALLATION: NOT_RUN`  
`STAGE36_WAVE1: NOT_AUTHORIZED`