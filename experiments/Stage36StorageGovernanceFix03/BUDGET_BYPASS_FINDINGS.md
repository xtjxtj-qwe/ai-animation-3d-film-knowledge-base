# 预算绕过发现与修复记录（F-01 / F-02 / F-03）

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`
范围：仅记录 FIX-02 独立审核指出的容量预算缺陷、根因、修复措施、验证证据及剩余边界。本文件不将轮询监控描述为 OS 硬限制。

## F-01：Remotion `render/still` 预算模板可被错误指定或绕过

### 发现

1. `run-remotion.ps1` 在 FIX-02 中只对缺少预算输入的情况自动补 `REMOTION_RENDER`；当调用者显式传入 `READ_ONLY`、`CODE_TEST` 等其他模板时，包装器可能继续执行，未强制 `render/still` 必须匹配 `REMOTION_RENDER`。
2. 调用者可通过 `run-guard.ps1` 直接传入 `Operation=remotion:render`/`remotion:still` 并搭配 `READ_ONLY` 等低预算模板；也可把 `Operation` 改成普通名称后直接包装 Remotion CLI，从而绕过包装器的模板约束。
3. 预算文件在当时只检查存在性/基础结构，未解析并验证预算文件内部指定的模板；预算文件指定非 `REMOTION_RENDER` 模板时可能放行。
4. 渲染参数（`Width`/`Height`/`EstimatedFrames` 或 `DurationSeconds`+`Fps`/`Format`/cache/temp 估计）缺少统一强制校验，缺失、格式错误、0/负数或非法格式可能未在目标子进程启动前拒绝。

### 根因

- 包装器与统一 guard/preflight 对“操作类型 → 预算模板”的绑定不是强制单一路径；
- 未把预算文件作为需解析验证的输入处理；
- Remotion CLI 实际 action 与 `Operation` 名称未被 preflight 对照检查；
- 渲染公式输入校验未覆盖所有入口和拒绝时机。

### 修复

| 修复点 | 文件 | 行为 |
| --- | --- | --- |
| wrapper 必须显式预算并强制模板 | `tools/storage-governance/run-remotion.ps1` | `render/still` 必须使用 `REMOTION_RENDER`；`compositions` 必须使用 `REMOTION_COMPOSITIONS`；缺失预算、错误模板、同时提供 `-BudgetProfile` 与 `-BudgetFile`、预算文件错误/模板不匹配均在子进程启动前拒绝（exit 30 `WRAPPER_REJECTED`，`child_started=false`） |
| 预算文件解析与模板验证 | `lib/StorageGuard.Budget.ps1`、`run-remotion.ps1`、`storage-preflight.ps1` | 解析项目内预算 JSON 文件，拒绝不存在、非 G 盘/项目外、超 1 MiB、JSON 损坏、非对象、无 profile、profile/operation_type 字段冲突、未知模板、与操作要求不匹配的模板 |
| 操作→模板强制映射 | `storage-policy.json` (`operation_required_templates`)、`StorageGuard.Budget.ps1` | `remotion:render`/`remotion:still` → `REMOTION_RENDER`；`remotion:compositions` → `REMOTION_COMPOSITIONS`；未知模板或不匹配均拒绝（`BLOCKED_BUDGET_INVALID`，exit 7） |
| 直接 guard 与改名绕过拦截 | `StorageGuard.Common.ps1`、`storage-preflight.ps1`、`run-guard.ps1` | preflight 校验 `Operation` 与模板映射；识别实际 Remotion CLI action 时，若 `Operation` 不是对应 `remotion:<action>`，以 `remotion_command_operation_mismatch` 拒绝；`run-guard.ps1` 透传 `-Command/-Arguments` |
| 渲染公式参数校验 | `StorageGuard.Budget.ps1`、`run-remotion.ps1` | `Width`/`Height` 正整数；`EstimatedFrames` 正整数，或 `DurationSeconds`+`Fps` 均正数并向上取整；`Format` 限定模板支持表（mp4/webm/png/jpeg/jpg）；`EstimatedCacheBytes`、`EstimatedTempBytes` 必填、非负且不低于模板最小值；显式 expected 不允许覆盖公式 |
| 拒绝时机保证 | 全部入口 | 在创建 run 目录和启动目标子进程之前完成；负向用例断言 `child_started=false`，不创建 run 目录/不生成事件日志（缺失原因记录在 `events_status.json`，不伪造事件） |

### 验证证据

- N01–N13、N18–N20、N22 调用 `run-remotion.ps1` 子进程验证 wrapper 启动前拒绝/放行；
- N14–N17 调用 `run-guard.ps1` 子进程验证直接 guard 与改名 Operation 拦截；
- N19f、N21 调用 `storage-preflight.ps1` 子进程验证 preflight 层拒绝/放行；
- N23 聚合校验所有拒绝 case `child_started=false` 且无 run 目录泄漏；放行 stub case 有真实 `run.json`、`events.jsonl`、`child_stdout.log`；
- 原始证据：`evidence/budget_negative/`（结果 JSON：`budget_negative_tests_results.json`，64/64 PASS）。

## F-02：`compositions` 被默认标为 `READ_ONLY`，与实际写入严重不符

### 发现（来自 FIX-02 真实运行证据）

FIX-02 真实 compositions 运行 `remotion-compositions-fix02-real-02` 记录：

| 项目 | 数值 |
| --- | --- |
| 默认/实际预算模板 | `READ_ONLY`（错误分类） |
| 预计新增 | `1,048,576 B`（1 MiB） |
| 安全余量 | `8,388,608 B`（8 MiB） |
| 真实运行目录峰值 | `46,996,659 B` |
| 项目根增长峰值 | `53,724,109 B` |
| 真实项目根 before → peak | `3,212,787,889 B` → `3,266,511,998 B` |

`compositions` 会启动系统 Chrome、加载/打包 Remotion 项目并写入临时/运行缓存文件，显然不是只读操作；以 `READ_ONLY` 放行会低估约 50 倍以上的实际写入，并绕过“超过 3.2GB 预警线的高占用操作默认阻断”策略。当前项目根已长期高于 3.2GB 预警线，误标 `READ_ONLY` 会让高占用运行被当作低占用放行。

### 修复

1. **移除默认 `READ_ONLY`**：`run-remotion.ps1` 对 `compositions` 不再自动补 `READ_ONLY`；必须显式 `-BudgetProfile REMOTION_COMPOSITIONS` 或同模板 `-BudgetFile`；否则 exit 30，`child_started=false`，记录 `required_budget_profile`。
2. **建立第九个模板 `REMOTION_COMPOSITIONS`**（`storage-policy.json`）：
   - `budget_method=fixed`、`executable=true`、`high_occupancy=true`；
   - `default_expected_additional_bytes=67,108,864`（64 MiB）；
   - `min_expected_additional_bytes=60,000,000`；
   - `safety_margin_bytes=16,777,216`（16 MiB）；`min_safety_margin_bytes=16,777,216`；
   - 默认 total = `83,886,080 B`（约 80 MiB）；
   - 内嵌 FIX-02 校准元数据（`fix02_run_id=remotion-compositions-fix02-real-02`、run_dir 峰值 `46,996,659 B`、项目根增长峰值 `53,724,109 B`）。
3. **高占用策略生效**：当前根超过 3.2GB 时，未提供有效受控验证审批的 `compositions + REMOTION_COMPOSITIONS` 必须被 `BLOCKED_WARNING_HIGH_OCCUPANCY` 阻断（N21l 在真实 G 根验证）；带精确匹配审批的受控验证允许运行，但 3.5GB 硬上限不可覆盖。
4. **审批策略补齐**：`approval_policy` 仅允许受控验证，真实上下文白名单 `real_context_allowed_operations=["remotion:compositions"]` 且要求 `validation_scope="controlled_validation"`；`Test-BudgetApprovalFile` 校验审批模板、操作、最大预计值、作用域；`run-guard.ps1` 修复了 `$preflight.budget_decision` 为 `IDictionary` 时 `Get-Prop` 读取不到 approval 的问题，并在运行期 warning 判定中读取有效审批。

### 验证证据

- N03、N11、N13、N22b–c：缺失/错误模板/预算文件模板不匹配拒绝；
- N12、N21d：`REMOTION_COMPOSITIONS` 预算解析通过，默认 expected `67,108,864`、safety `16,777,216`、high occupancy true、携带校准元数据；
- N21l：真实 G 项目根无审批 `compositions` 被 `BLOCKED_WARNING_HIGH_OCCUPANCY` 阻断；
- 真实受控 compositions 成功运行：`remotion-compositions-fix03-real-01`，使用 `REMOTION_COMPOSITIONS`、审批 `FIX03-CTRL-COMPOSITIONS-01`，exit 0、`child_exit_code=0`，实际 run_dir 峰值 `56,870,138 B`；详见 `REMOTION_COMPOSITIONS_BUDGET_CALIBRATION.md` 与 `REGRESSION_TEST_REPORT.md`。

## F-03：统一预算策略必须与实际操作匹配

### 发现

- 多个预算入口（`storage-preflight.ps1`、`run-guard.ps1`、`run-remotion.ps1`、`StorageGuard.Budget.ps1`、`storage-policy.json`）在 FIX-02 中允许缺预算自动补模板、未强制操作类型与模板对应、未拒绝预算文件与显式模板同时提供或多处字段冲突，存在通过改变入口/Operation 名称/预算文件字段绕过约束的可能。

### 修复

- `storage-policy.json` 升级 `policy_version=2.1.0`，集中声明 `operation_required_templates`、`approval_policy`、9 类模板；
- `StorageGuard.Budget.ps1`：预算缺失返回 `BLOCKED_BUDGET_MISSING`（exit 7）；未知模板/不匹配/坏预算文件/profile+file 同时提供/字段冲突返回 `BLOCKED_BUDGET_INVALID`（exit 7）；不再自动补默认模板；
- `run-guard.ps1` 透传 `-Command/-Arguments`，preflight 识别 Remotion CLI action 与 Operation 不一致时拒绝；wrapper 与 guard 两层都校验渲染输入；
- `storage-preflight.ps1` 暴露并透传 `-Command/-Arguments`；
- `run-remotion.ps1` 不再自动补模板，且对预算文件与显式模板同时提供、预算文件模板不匹配、错误 action/模板组合均拒绝；
- 不存在绕过预算解析的备用入口；普通通用命令仍需要调用者显式选择 `READ_ONLY`/`CODE_TEST` 等合适模板；
- `run-guard.ps1` 运行期 warning 行为修正：当 preflight 为 `WARNING_ALLOWED` 且有效审批匹配时，高占用受控验证在运行期越过 3.2GB 预警线不再被 warning 终止（此前会导致真实 compositions 在 preflight 已批准后仍被终止，见三次失败尝试），但达到 3.5GB 硬上限仍立即终止进程树。

### 验证证据（负向矩阵汇总）

| 场景 | 预期 | 结果 |
| --- | --- | --- |
| render/still/compositions 缺预算 | 拒绝，`child_started=false` | PASS（N01–N03） |
| render/still + `READ_ONLY` | 拒绝 | PASS（N04–N05） |
| render + `CODE_TEST` | 拒绝 | PASS（N06） |
| render + `REMOTION_RENDER` | 通过预算解析（stub 运行） | PASS（N07：`67,111,324 B` expected + `16,777,216 B` safety） |
| compositions + `READ_ONLY` | 拒绝 | PASS（N11） |
| compositions + `REMOTION_COMPOSITIONS` | 通过预算解析（stub 运行） | PASS（N12：expected `67,108,864 B` + safety `16,777,216 B`） |
| 直接 guard `remotion:render/still/compositions + READ_ONLY` | 拒绝 | PASS（N14–N16，exit 7 `BLOCKED_BUDGET_INVALID`，`operation_budget_template_mismatch`） |
| 改名 Operation 调用 Remotion CLI | 拒绝 | PASS（N17，`remotion_command_operation_mismatch`，`child_started=false`） |
| 预算文件模板错误/同时提供 profile+file | 拒绝 | PASS（N08a–e、N09、N10、N13、N22a–d） |
| 渲染参数缺失/0/负数/非法格式/cache/temp | 拒绝 | PASS（N18、N19、N20、N21m） |

## 剩余边界与未声明事项

- 本修复解决的是“通过统一存储治理入口调用 Remotion 时预算模板错配/绕过”问题；**不提供** OS 级文件系统沙箱或对所有无关进程的写入拦截。
- 若绕过所有治理入口直接运行 `npx remotion`、`node`、`npm` 等，仍不受本工具约束；规则上禁止此类直接调用（见 `tools/storage-governance/README.md`），但技术上没有内核级阻断，属于 `CROSS_DISK_RUNTIME_MONITORING: PARTIAL` / `OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED` 的保留边界。
- `REMOTION_COMPOSITIONS` 固定模板覆盖已观测峰值并留有余量，但不能保证任何异常/更大项目规模永不超预算；运行期仍受 3.2GB 预警线（带审批可越过）与 3.5GB 硬上限轮询检测终止约束，检测延迟窗口内仍可能发生额外写入。
- 本轮未执行正式 `render/still`，未验证真实视频输出路径的渲染公式实际磁盘偏差；真实 compositions 只验证 listing/bundle/Chrome 启动路径。
- 未执行真实非 G 盘写入测试（`NOT_RUN`）。