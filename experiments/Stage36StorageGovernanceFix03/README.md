# Stage36 Storage Governance — FIX-03 定点修复交付

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`
仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
基线分支：`audit/stage36-storage-governance-fix-02`
基线 SHA：`70580ee9ead13c2f7da364aece86361b2f9d8748`
新分支：`audit/stage36-storage-governance-fix-03`
项目根目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
交付目录：`experiments/Stage36StorageGovernanceFix03/`

本任务只处理 FIX-02 独立审核确认的三个容量预算缺陷（F-01 Remotion `render/still` 预算模板可被错误指定或绕过；F-02 `compositions` 被默认标为 `READ_ONLY`，与实际 bundle/浏览器/临时写入严重不符；F-03 统一预算入口存在操作类型与模板不匹配、预算文件未解析模板、直接 guard/Operation 改名等绕过风险）。本任务**不是** Stage36 Wave1，不制作正式课程/视频，不重装依赖，不修改历史归档，不修改 GAP。

## 最终状态（按任务要求分别报告）

| 验收项 | 状态 | 依据 |
| --- | --- | --- |
| `REMOTION_RENDER_BUDGET_ENFORCEMENT` | **PASS** | `run-remotion.ps1` 对 `render` 强制 `REMOTION_RENDER`；缺预算/错误模板/预算文件模板不匹配/渲染参数缺失、0 或负帧、非法分辨率/格式/cache/temp 均在子进程启动前拒绝（N01、N04、N06、N08、N18、N19、N20、N22）；`REMOTION_RENDER` 通过预算公式解析并用受控 stub 运行（N07、N10、T34）。未执行正式 render。 |
| `REMOTION_STILL_BUDGET_ENFORCEMENT` | **PASS** | `run-remotion.ps1` 对 `still` 强制 `REMOTION_RENDER`；缺预算、`READ_ONLY` 等错误模板拒绝（N02、N05）；T34 校验 wrapper still 入口。未执行正式 still。 |
| `REMOTION_COMPOSITIONS_BUDGET_ENFORCEMENT` | **PASS** | 移除 `compositions` 默认 `READ_ONLY`；缺预算/`READ_ONLY`/非 `REMOTION_COMPOSITIONS` 模板/预算文件模板不匹配均拒绝（N03、N11、N13、N22）；`compositions + REMOTION_COMPOSITIONS` 通过固定校准模板解析（N12），受控真实 compositions 使用 `REMOTION_COMPOSITIONS` 成功执行（run `remotion-compositions-fix03-real-01`，exit 0，`child_exit_code=0`）。 |
| `GENERIC_GUARD_BUDGET_ENFORCEMENT` | **PASS** | `run-guard.ps1` 直接执行 `remotion:render/still/compositions + READ_ONLY` 均启动前拒绝（N14–N16）；改名 Operation 包装 Remotion CLI 被 `remotion_command_operation_mismatch` 拒绝（N17）；通用命令显式 `READ_ONLY`/`CODE_TEST` 仍允许（N21f/g）；T31/T32/T34/T35 通过。 |
| `BUDGET_PREFLIGHT` | **PASS** | `storage-preflight.ps1` 对操作→模板匹配、预算文件解析、profile+file 同时提供、渲染参数和真实根 warning 阻断均通过（N21a–m）；T33/T35 通过；真实受控 compositions 在带审批下得到 `WARNING_ALLOWED`，无审批在真实根被 `BLOCKED_WARNING_HIGH_OCCUPANCY` 拒绝（N21l）。 |
| `REAL_REMOTION_COMPOSITIONS` | **PASS（受控验证）** | `run-remotion.ps1 -Action compositions -BudgetProfile REMOTION_COMPOSITIONS -BudgetApprovalFile ...` 真实启动系统 Chrome 159.0.8154.108 + Remotion CLI，`--bundle-cache=false`，`status=COMPLETED_WITH_WARNING`、exit 0、无终止、0 external/cache violations。仅受控验证，不构成正式课程/视频制作授权。 |
| `REGRESSION_TEST` | **PASS** | 最终全量回归 `total=40 passed=40 failed=0`（`evidence/tests/governance_tests_results.json`、`governance_tests_run.txt`）；包含真实 PowerShell、Blender 命令入口回归（T38）、真实 Remotion compositions 回归（T10）、历史保护 T39。 |
| `HISTORICAL_PROTECTION` | **PASS** | 本地/远端受保护 refs、GAP blob、4 个 tracked package 文件、worktree 位置、变更范围与存储限制均通过；详见 `HISTORICAL_PROTECTION_REPORT.md` 与 `evidence/historical_protection_check.json`。 |
| `STORAGE_GOVERNANCE` | **PARTIAL** | 预算入口与模板强制链路已修复并通过测试；但运行期跨盘监控仍是轮询检测终止（`CROSS_DISK_RUNTIME_MONITORING: PARTIAL`），无操作系统级文件系统配额（`OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED`），真实非 G 盘写入测试未执行（`NOT_RUN`）。 |

### 保留边界与禁止项状态

- `CROSS_DISK_RUNTIME_MONITORING`: **PARTIAL**（轮询/事后审计，不是 OS 沙箱；详见 `RUNTIME_LIMITATIONS.md`）
- `OS_LEVEL_HARD_LIMIT`: **NOT_IMPLEMENTED**
- 真实非 G 盘写入测试：**NOT_RUN**（本轮仅在 G 盘内部夹具/模拟根验证，未在 C/D/E/F 真实盘制造项目写入）
- `DEPENDENCY_REINSTALLATION`: **NOT_RUN**
- `DEPENDENCY_OPERATION`: 仅保留策略定义，`executable=false`，未执行、未运行 `npm ci`
- `STAGE36_WAVE1`: **NOT_AUTHORIZED**（未创建 Stage36 Wave1 分支，未启动正式课程/制作）
- 未自动归档；等待 ChatGPT 独立审核。

## 核心修复摘要

1. **F-01（Remotion render/still 模板强制与参数校验）**
   - `run-remotion.ps1` 不再对 `render/still` 自动补模板；必须显式二选一提供 `-BudgetProfile` 或 `-BudgetFile`，且模板必须为 `REMOTION_RENDER`。
   - 预算文件会被解析并校验其模板字段；损坏、缺失 profile、字段冲突、未知模板、非 `REMOTION_RENDER` 均拒绝；不能同时提供 profile 和文件。
   - `REMOTION_RENDER` 公式输入 `Width`/`Height`/`EstimatedFrames`（或 `DurationSeconds`+`Fps`）/`Format`/`EstimatedCacheBytes`/`EstimatedTempBytes` 在 wrapper 与 guard/preflight 两层校验，非法值、0/负数、不支持格式、过低估计均拒绝；预算文件中的显式 expected 不允许覆盖公式。
   - 所有拒绝发生在目标子进程启动之前，记录 `child_started=false`；负向矩阵逐例保存 stdout/stderr/JSON/事件状态。

2. **F-02（取消 compositions 默认 READ_ONLY，新增并校准 REMOTION_COMPOSITIONS）**
   - 移除 `compositions` 自动默认 `READ_ONLY`；必须显式指定 `REMOTION_COMPOSITIONS` 或同模板预算文件。
   - 新增第九个模板 `REMOTION_COMPOSITIONS`：`budget_method=fixed`、`high_occupancy=true`、默认 expected `67,108,864 B`（64 MiB）、最小 expected `60,000,000 B`、safety `16,777,216 B`（16 MiB）、默认 total `83,886,080 B`。
   - 校准依据 FIX-02 真实 compositions 运行（`remotion-compositions-fix02-real-02`）：run_dir 峰值 `46,996,659 B`、项目根增长峰值 `53,724,109 B`。FIX-03 再次做受控真实 compositions 验证，新观测 run_dir 峰值 `56,870,138 B`、项目根增长峰值 `51,368,594 B`，新模板 expected 仍覆盖 1.18× run_dir 峰值与 1.306× 增长峰值。
   - 当前真实项目根已超过 3.2 GB 预警线，`compositions` 按高占用策略必须被 warning 线阻断；仅在提供项目内受控验证审批且模板/操作精确匹配时允许（硬上限不可覆盖）。

3. **F-03（统一入口与预算策略一致）**
   - `storage-policy.json` 升级为 `policy_version=2.1.0`，新增 `operation_required_templates`、`approval_policy` 和 `REMOTION_COMPOSITIONS` 校准元数据。
   - `StorageGuard.Budget.ps1`：预算缺失不再默认补模板；未知模板/操作与模板不匹配/预算文件错误/字段冲突均 `BLOCKED_BUDGET_MISSING` 或 `BLOCKED_BUDGET_INVALID`；`Test-BudgetApprovalFile` 支持受控验证审批白名单，且硬上限不可由审批覆盖。
   - `StorageGuard.Common.ps1` 与 `storage-preflight.ps1`：preflight 检查 Remotion CLI 实际 action 与 `Operation` 是否一致；`run-guard.ps1` 透传 `-Command/-Arguments`，并在 preflight 已获有效 warning 审批时允许受控高占用运行越过 3.2GB 预警线（3.5GB 硬上限仍终止）。
   - 所有入口无绕过预算检查的备用路径；详见 `REMOTION_BUDGET_MAPPING.md` 与 `BUDGET_BYPASS_FINDINGS.md`。

## 测试摘要

### 1) 全量治理回归（真实 + 受控夹具 + 逻辑模拟，严格分类）

- 结果：`total=40 passed=40 failed=0`
- 结果文件：`evidence/tests/governance_tests_results.json`
- 原始运行日志：`evidence/tests/governance_tests_run.txt`
- 覆盖：
  - 真实只读 preflight/外部扫描/历史保护：T01、T18、T21、T39
  - 真实 G 盘受控运行与重定向：T06、T07（真实 npm query）、T19（真实 postcheck）
  - 真实 Remotion compositions 回归：T10（使用本轮真实成功 run 证据）
  - 真实工具入口回归：T38（PowerShell、Blender 可执行文件经统一 guard + 真实监控上下文）
  - 受控夹具/模拟监控与终止：T03–T05、T08–T09、T11–T17、T20、T22–T30、T33–T37
  - 预算强制与模板定义：T31、T32、T34、T35
- 说明：T03/T04/T05/T12/T20/T23/T24/T25/T26/T27/T29/T30/T36/T37 等均标注为受控夹具/模拟，不等同于真实 3.2GB/3.5GB 磁盘压力或真实非 G 盘写入测试。

### 2) FIX-03 预算负向/放行矩阵（实际包装器与统一入口子进程）

- 结果：23 组 / **64 个 case 全部 PASS，failed=0**
- 结果文件：`evidence/budget_negative/budget_negative_tests_results.json`
- 运行日志：`evidence/budget_negative/budget_negative_tests_run.txt`
- 每个 case 保存原始 `invocation.json`、`stdout.txt`、`stderr.txt`、`parsed_result.json`、`result.json`、`events_status.json`；放行 stub case 额外保存 `run/run.json`、`run/events.jsonl`、`child_stdout.log`（目录 `evidence/budget_negative/cases/`）。
- 覆盖：render/still/compositions 缺预算、render/still+`READ_ONLY`、render+`CODE_TEST`、render+`REMOTION_RENDER` 通过、坏预算文件五类、render+预算文件 `READ_ONLY`/`REMOTION_RENDER`、compositions+`READ_ONLY`/`REMOTION_COMPOSITIONS`/预算文件 `REMOTION_RENDER`、直接 guard 三类 `remotion:* + READ_ONLY`、改名 Operation 调用 Remotion CLI、渲染参数缺失/零负帧/非法分辨率/格式/cache/temp、preflight 13 例（含真实根无审批阻断）、wrapper 同时 profile+file 与错误组合、聚合 `child_started=false` 不变量。
- 详见 `BUDGET_NEGATIVE_TEST_REPORT.md`。

### 3) 受控真实 Remotion compositions 验证

- 运行 ID：`remotion-compositions-fix03-real-01`
- 结果：`status=COMPLETED_WITH_WARNING`、`guard_exit_code=0`、`child_started=true`、`child_exit_code=0`、无终止、0 external/cache violations
- 预算：`REMOTION_COMPOSITIONS`（fixed、policy 2.1.0）、expected `67,108,864 B`、safety `16,777,216 B`、high_occupancy `true`、preflight decision `WARNING_ALLOWED`、`budget_decision=WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED`（审批 `FIX03-CTRL-COMPOSITIONS-01`，`validation_scope=controlled_validation`）
- 存储：before root `3,303,682,148 B`，peak `3,355,050,742 B`，growth peak `51,368,594 B`，run_dir peak `56,870,138 B`，after root `3,303,711,384 B`，g_free min `25,472,299,008 B`
- 运行期：18 monitor ticks，采样 200ms，max tick scan `4,883.76 ms`，max detection latency estimate `5.084 s`，external/cache violations 0，unattributed observations 13
- 证据：`evidence/remotion_real_compositions_run/`、`evidence/remotion_real_compositions.json`、`evidence/controlled_validation_approval.json`、`evidence/real_compositions_wrapper_stdout.json`、`evidence/real_compositions_wrapper_stderr.txt`
- 前三次失败尝试（运行期 warning 终止/审批读取 bug 修复过程）原样保留：`evidence/test_attempt_failures/real_compositions_fix03_attempt01..03/`。具体记录见 `REGRESSION_TEST_REPORT.md`。

### 4) 历史保护与存储快照

- 最终只读核验：`evidence/historical_protection_check.json`
- 存储前后与最终快照：`evidence/storage/before_after_storage.json`、`evidence/storage/final_postcheck.json`
- 清理清单：`evidence/cleanup_manifest.json`
- 详见 `HISTORICAL_PROTECTION_REPORT.md`。

## 交付文件索引

| 文件 | 说明 |
| --- | --- |
| `README.md` | 本文件：任务范围、最终状态、摘要、索引 |
| `BUDGET_BYPASS_FINDINGS.md` | F-01/F-02/F-03 缺陷发现、根因、修复位置与剩余边界 |
| `REMOTION_BUDGET_MAPPING.md` | Remotion 操作→模板强制映射与各入口规则、拒绝时机 |
| `REMOTION_COMPOSITIONS_BUDGET_CALIBRATION.md` | `REMOTION_COMPOSITIONS` 校准依据、估算方法、FIX-02/FIX-03 实测偏差与风险 |
| `BUDGET_NEGATIVE_TEST_REPORT.md` | N01–N23 负向矩阵逐组结果、真实/受控分类与原始证据路径 |
| `REGRESSION_TEST_REPORT.md` | T01–T39 全量回归、T38/T10 真实回归、受控真实 compositions 运行与失败尝试记录、T33 迭代说明 |
| `HISTORICAL_PROTECTION_REPORT.md` | 受保护 refs/GAP/package/worktree、存储占用、清理清单核验 |
| `RUNTIME_LIMITATIONS.md` | 保留的跨盘监控与容量运行期边界、PARTIAL/NOT_IMPLEMENTED/NOT_RUN 清单 |
| `EVIDENCE_MANIFEST.json` | 最终提交文件清单、原始字节数、SHA-256；不包含 Manifest 自身 |
| `evidence/` | 全部原始 JSON/stdout/stderr/日志/事件/失败尝试证据 |
| `tools/storage-governance/` | 修复后的统一入口、策略、库与测试脚本 |

## 当前存储占用与限制

- 当前主项目根（测量时快照，写入本文档后仍会小幅增长）约 `3,306,848,593 B`（高于 3.2GB 预警线、低于 3.5GB 硬上限；最终核验值见 `historical_protection_check.json`）
- 当前 FIX-03 worktree 约 `99,852,524 B`
- G 盘剩余约 `25,447,448,576 B`（约 25.45 GB，远高于 10GB 下限）
- 阈值口径统一为十进制字节：预警 `3,200,000,000 B`（3.2 GB）、硬上限 `3,500,000,000 B`（3.5 GB）、Worktree 峰值硬上限 `3,500,000,000 B`、G 盘最低剩余 `10,000,000,000 B`（10 GB）。
- 所有项目文件、worktree、临时/测试夹具、日志与证据均位于 G 盘项目根目录内；未在 C/D/E/F 盘创建本任务项目文件。

## 未解决限制（如实披露）

- 跨盘运行期监控仍依赖轮询与事后审计，不是 OS 级文件系统沙箱或实时拦截；`CROSS_DISK_RUNTIME_MONITORING` 保持 **PARTIAL**。
- 容量硬上限 3.5GB 仍由 preflight 阻断 + 运行期轮询检测终止实现，不是 OS 文件系统配额；`OS_LEVEL_HARD_LIMIT` 保持 **NOT_IMPLEMENTED**，轮询间隔 + tick 扫描 + 终止窗口内仍可能发生额外写入。
- 真实非 G 盘写入测试未执行（`NOT_RUN`）；相关测试为 G 盘夹具/模拟根验证，不代表真实外部盘写入测试。
- Remotion `render/still` 本轮仅做预算解析与负向拒绝/受控 stub 测试，未执行正式视频渲染或静帧制作；`compositions` 仅做受控真实 listing 验证（无视频输出）。
- `DEPENDENCY_OPERATION` 仍是策略定义但不可执行；本轮未重装依赖、未修改 `package.json` / `package-lock.json`。
- 运行期 warning 线在已获有效审批的受控验证中不会终止高占用操作，但仍会记录 warning 事件并在达到 3.5GB 硬上限时终止；不得将此理解为允许正式高占用制作。