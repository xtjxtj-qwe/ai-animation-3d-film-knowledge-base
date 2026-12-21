# TASK-STAGE36-STORAGE-GOVERNANCE-HARDENING-01 交付说明

本目录交付 Stage36 存储治理修正：统一运行入口、跨盘写入防护、Remotion 固定 Chrome/缓存约束、预算检查与自动阻断、负向/只读测试、历史保护与可复核证据。

本任务**不是** Stage36 正式制作，也**没有**重新安装 npm 依赖。

## 基线

| 项目 | 值 |
| --- | --- |
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 基线分支 | `audit/stage36-dependency-installation-01` |
| 基线 SHA（执行前远程核验） | `d53ea8a509607fd9280450e5d02b03e126282249` |
| 任务分支 | `audit/stage36-storage-governance-fix-01` |
| 工作树 | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-01` |
| 唯一写入盘符 | `G:` |

## 最终状态

- `STORAGE_GOVERNANCE: PASS`
- `DEPENDENCY_REINSTALLATION: NOT_RUN`
- `STAGE36_WAVE1: NOT_AUTHORIZED`

上一任务 `experiments/Stage36DependencyInstallation/` 的历史报告、Manifest 及其 `STORAGE_GOVERNANCE: FAIL` 记录均未修改。

## 交付文件

| 文件 | 内容 |
| --- | --- |
| `README.md` | 本文件：任务范围、基线、状态与索引 |
| `STORAGE_POLICY.md` | 预算口径、3.2GB/3.5GB/10GB 检查点与阻断语义 |
| `RUNNER_DESIGN.md` | 统一入口设计、环境注入、运行目录、退出码与恢复机制 |
| `CROSS_DISK_WRITE_GUARD.md` | 外部监听描述符、归属规则、共享主机限制与证据 |
| `REMOTION_RUNTIME_CONFIG.md` | 固定系统 Chrome、禁用 bundle cache、包装器参数与验证 |
| `STORAGE_MONITORING_REPORT.md` | 过程峰值、最终占用、G 盘空间、清理与项目外写入复核 |
| `NEGATIVE_TEST_REPORT.md` | 21 项测试逐项结果、分类（真实/受控/合成/只读）与限制 |
| `HISTORICAL_PROTECTION_REPORT.md` | 保护 refs、GAP、package 文件、历史报告与 worktree 检查 |
| `EVIDENCE_MANIFEST.json` | 全部交付/工具/证据文件的原始字节大小、SHA-256、用途与验证状态 |
| `evidence/tests/` | 21 项测试 JSON、运行日志、各 run 的最小证据副本 |
| `evidence/storage/` | 最终 preflight/postcheck JSON |
| `evidence/historical/` | 历史保护只读核验 JSON |
| `evidence/git/` | 提交前变更清单与 diff 检查 JSON |

## 工具入口

- 治理脚本：`tools/storage-governance/`
  - `run-guard.ps1`
  - `storage-preflight.ps1`
  - `storage-postcheck.ps1`
  - `storage-policy.json`
  - `run-remotion.ps1`
  - `lib/StorageGuard.Common.ps1`
  - `tests/run-governance-tests.ps1` 与 `tests/fixtures/*.js`
  - `README.md`

## 关键验证结果

- 回归测试：21/21 PASS（`evidence/tests/governance_tests_results.json`，`harness_exit_code=0`）。
- 真实 Remotion `compositions` 运行（本任务早前执行，T10 核验）：`OK/0`，系统 Chrome `159.0.8154.108`，`--bundle-cache=false`，peak `3,166,201,811 B`，external/cache violations 0，旧项目 `node_modules/.remotion` 与 `node_modules/.cache` 仍不存在。
- 最终固定检查（`evidence/storage/`）：preflight `OK/0`；postcheck `postcheck_ok=true`、`exit_code=0`；最终项目根 `3,109,468,337 B`（低于 3.2GB 预警线，余量 90,531,663 B），G 盘可用 `25,807,065,088 B`（高于 10GB 下限）。
- 跨盘写入：项目专用词新违规 0；`C:` 原有 npm `_logs` 在真实 npm 查询前后完全一致；共享临时目录中的通用运行时名称作为未归属观测记录，不自动删除。
- 历史保护：`main`、Stage24/25/35 归档、Stage36 依赖安装任务分支、GAP blob 与 5 个 `CLOSED` 状态、package 文件、上一任务报告均保持不变；项目外 worktree 0。

## 明确限制

1. 未执行真实的非 G 盘写入测试；任务禁止在 G 盘以外创建项目文件。跨盘检测以 G 盘受控模拟外部根（T12）、真实 `C:` npm 日志前后快照（T07）与全量只读外部扫描（T18）验证。
2. 共享主机上存在其他无关任务使用 `E:\Temp` 的 Remotion/Puppeteer 临时文件；这些通用名称命中仅记录为未归属观测，不归为本任务违规，也未删除。
3. 本任务未执行 Remotion 实际 `render`；`render`/`still` 参数约束由受控 stub CLI 验证（T08），真实 Remotion 仅执行只读 `compositions`（T10）。
4. `guard` 记录的 `final_sizes` 在写入最终 `run.json` 前采样，不包含该 `run.json` 自身（KB 级）；实际落盘最终大小以 `storage-postcheck.ps1` 的测量为准。

## 复现

```powershell
pwsh tools/storage-governance/tests/run-governance-tests.ps1
pwsh tools/storage-governance/storage-preflight.ps1 -WorkingDirectory <worktree>
pwsh tools/storage-governance/storage-postcheck.ps1 -WorkingDirectory <worktree>
```

调查结论：未修改 `main`、历史归档、GAP 或上一任务交付；未创建 `learning/bridge-production-01`；未启动 Stage36 Wave1。等待 ChatGPT 独立审核。