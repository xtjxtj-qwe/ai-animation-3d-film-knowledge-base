# Remotion 预算映射与统一入口规则

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`
策略版本：`2.1.0`
策略文件：`tools/storage-governance/storage-policy.json`

本文件说明修复后 Remotion 三类操作（`render` / `still` / `compositions`）如何绑定预算模板、各入口如何拒绝绕过、拒绝发生在何时，以及哪些直接调用方式被允许。运行期监控边界见 `RUNTIME_LIMITATIONS.md`，不得把本文件的预启动预算约束理解为 OS 级文件系统配额。

## 1. 操作类型 → 预算模板强制映射

策略 `budget_policy.operation_required_templates`：

| Remotion action | `run-remotion.ps1` Operation | 强制预算模板 | 预算方法 | 高占用 |
| --- | --- | --- | --- | --- |
| `render` | `remotion:render` | `REMOTION_RENDER` | `render_formula` | 是 |
| `still` | `remotion:still` | `REMOTION_RENDER` | `render_formula` | 是 |
| `compositions` | `remotion:compositions` | `REMOTION_COMPOSITIONS` | `fixed`（校准） | 是 |

规则：

- 必须显式提供 `-BudgetProfile` 或 `-BudgetFile`，**二选一**；缺失不自动补任何默认模板，二者同时提供也拒绝。
- 传入的模板（显式或预算文件解析结果）必须等于本表要求的模板；任何其他模板（包括 `READ_ONLY`、`CODE_TEST`、`SMALL_RENDER` 等）均拒绝。
- 未知模板、未知 `remotion:*` 操作名、错误/损坏预算文件均拒绝。
- `DEPENDENCY_OPERATION` 不可执行（`executable=false`），继续仅保留策略定义；本轮未执行依赖安装。

## 2. `run-remotion.ps1` 入口规则

### 2.1 固定运行配置（沿用 FIX-02，不得覆盖）

- 系统 Chrome：`C:/Program Files/Google/Chrome/Application/chrome.exe`
- 拒绝下载/自动安装浏览器（skip download 环境变量生效）
- 所有操作追加 `--bundle-cache=false`
- `render` 追加 `--gl=angle --concurrency=1`；`still` 追加 `--gl=angle`
- 禁止调用者在 `-RemotionArgs` 中覆盖：
  `--browser-executable`、`--bundle-cache`、`--chrome-mode`、`--binaries-directory`、`--gl`、`--concurrency`、`--config`
- 受控夹具中仅允许 `-ControlledFixture` 替换测试 CLI；不代表正式 Remotion 运行。

### 2.2 预算输入

允许的参数（`render/still` 的渲染公式字段可来自 wrapper 参数，或当使用 `-BudgetFile` 时从预算文件读取并校验）：

| 字段 | 适用操作 | 规则 |
| --- | --- | --- |
| `-BudgetProfile` | 全部 | 显式模板名；`render/still` 必须 `REMOTION_RENDER`，`compositions` 必须 `REMOTION_COMPOSITIONS` |
| `-BudgetFile` | 全部 | 项目根内 G 盘 JSON 预算文件；解析并校验 `budget_profile`/`profile`/`operation_type` 等字段一致性与模板；不能与 `-BudgetProfile` 同时提供 |
| `Width` | render/still | 正整数；缺失/0/负数/非数字均拒绝 |
| `Height` | render/still | 正整数；缺失/0/负数/非数字均拒绝 |
| `EstimatedFrames` | render/still | 正整数；若为 0/负数即使同时给 `DurationSeconds`+`Fps` 也拒绝（显式 0 不能被补救） |
| `DurationSeconds` + `Fps` | render/still | 当未给 `EstimatedFrames` 时必须同时提供且 >0；帧数按向上取整；只给其一或任一为 0/负数拒绝 |
| `Format` | render/still | 必须在模板支持表：`mp4`、`webm`、`png`、`jpeg`、`jpg`；`bmp` 等不支持格式拒绝 |
| `EstimatedCacheBytes` | render/still | 显式非负整数，且不得低于模板最小值 `33,554,432 B`（32 MiB）；负数/格式错误/低于最小值拒绝 |
| `EstimatedTempBytes` | render/still | 显式非负整数，且不得低于模板最小值 `33,554,432 B`（32 MiB）；负数/格式错误/低于最小值拒绝 |
| `ExpectedAdditionalBytes` | render/still | 不允许直接指定覆盖公式；公式由上面参数计算（明确传入 expected 将被拒绝或以预算文件校验规则拒绝） |
| `SafetyMarginBytes` | render/still | 不得低于模板最小 `16,777,216 B`（16 MiB） |
| `-BudgetApprovalFile` | 高占用受控验证 | 仅 warning 线高占用受控验证例外；必须与 operation/template/max_projected_root_bytes 匹配且 `validation_scope=controlled_validation`；不可覆盖 3.5GB 硬上限 |

### 2.3 渲染公式（`REMOTION_RENDER`）

策略字段（`budget_policy.templates.REMOTION_RENDER`）：

- `format_bytes_per_pixel`：mp4 `0.12`、webm `0.10`、png `1.2`、jpeg/jpg `0.25`
- `intermediate_factor`：`1.5`
- `estimated_cache_bytes`：`33,554,432`（32 MiB）
- `estimated_temp_bytes`：`33,554,432`（32 MiB）
- `safety_margin_bytes`：`16,777,216`（16 MiB）
- `bundle_cache=false` 固定，因此不把启用 bundle cache 的额外占用计入模板（也不允许重新开启）

计算公式（内部字节）：

\[
\text{frames\_ceil} = \lceil \text{DurationSeconds} \times \text{Fps} \rceil \quad(\text{若直接提供 EstimatedFrames 则使用该正整数})
\]

\[
\text{expected} = \lceil W \times H \times \text{frames\_ceil} \times \text{bpp}(\text{Format}) \rceil + \lceil W \times H \times \text{frames\_ceil} \times \text{bpp}(\text{Format}) \times \text{intermediate\_factor} \rceil + \text{cache} + \text{temp}
\]

当前策略下 `bpp` 同时用于基础输出估计与中间估计基准；具体实现以 `StorageGuard.Budget.ps1` 与 `storage-policy.json` 为准。N07 校验 64×64、2 帧、mp4、cache/temp 32 MiB 时 expected 为 `67,111,324 B`，safety 为 `16,777,216 B`；N10 预算文件提供 1920×1080、30 帧（或等价输入）时 expected 为 `67,182,594 B`。

## 3. 统一 guard / preflight 规则（直接调用防绕过）

| 入口 | 行为 |
| --- | --- |
| `storage-preflight.ps1` | 接受 `-Command/-Arguments`；校验 Operation→模板映射；识别实际 Remotion CLI action（`render/still/compositions/studio`）后，若 Operation 不是对应 `remotion:<action>`，以 blocker `remotion_command_operation_mismatch` 拒绝；解析预算文件并校验模板；profile 与 file 同时提供拒绝；返回 `budget_decision` 字段与退出码 |
| `run-guard.ps1` | 透传 `-Command/-Arguments` 到 preflight；任何 `Operation=remotion:render/still/compositions` 必须搭配对应模板；预算解析和 preflight 失败在创建 run 目录/启动子进程前返回（exit 7 或对应 blocker 退出码，`child_started=false`）；包装 Remotion CLI 但改名 Operation 同样被 preflight 拒绝 |
| 直接 `run-guard.ps1` 执行 `remotion:*` | 只允许精确匹配模板：`remotion:render`/`remotion:still` 必须 `REMOTION_RENDER`，`remotion:compositions` 必须 `REMOTION_COMPOSITIONS`；不允许 `READ_ONLY` 等低模板绕过 |
| 通用非 Remotion 命令 | 允许调用者显式选择适当的 `READ_ONLY`、`CODE_TEST` 等模板；但若命令行实际调用 Remotion CLI，则被 preflight action 检查拦截为 mismatch |
| `run-remotion.ps1` | 最外层 wrapper 也执行同等模板/文件/参数校验；任何错误 exit 30 `WRAPPER_REJECTED`，`child_started=false`，并记录 `required_budget_profile` 与 `budget_inputs` |

### 拒绝时机与证据

- 所有包装器（exit 30）与 guard/preflight（exit 7 或 blocker 对应退出码）的预算拒绝均发生在目标子进程启动之前。
- 负向测试通过实际子进程调用 wrapper/guard/preflight，对拒绝 case 断言：
  - `child_started=false`；
  - 未创建 run 目录/未生成 `events.jsonl`；`events_status.json` 如实记录缺失原因，不伪造事件；
  - 原始 stdout/stderr/解析 JSON/调用参数均保存在 `evidence/budget_negative/cases/<case>/`；
  - N23 聚合验证所有拒绝 case 的 `child_started=false` 不变量，放行 stub case 保存真实 `run.json` 与 `events.jsonl`。

## 4. 允许的直接调用方式（文档口径）

- **允许直接执行**：`storage-preflight.ps1`、`storage-postcheck.ps1`、`check-historical-protection.ps1` 以及只读 Git/文件检查（不启动写入型子进程）。
- **必须通过 `run-remotion.ps1`**：正式 Remotion `compositions/render/still` 调用（固定 Chrome、`--bundle-cache=false`、固定 gl/concurrency、缓存 watchdog）。
- **允许直接 `run-guard.ps1` 执行 Remotion 的条件**：仅在需要统一 guard 但明确提供与 `Operation` 一致的模板（`remotion:render/still` → `REMOTION_RENDER`，`remotion:compositions` → `REMOTION_COMPOSITIONS`）且通过 preflight 时允许；仍推荐使用 `run-remotion.ps1`。禁止用通用 `Operation` 名包装 Remotion CLI。
- **禁止**：绕过治理入口直接运行 `npx remotion`、`node`、`npm`、Blender 渲染或其他写入型高资源任务；不存在绕过预算检查的备用入口。技术边界是治理规则约束 + 运行期轮询监控，不是 OS 级阻断。

## 5. 测试覆盖映射（对应 `BUDGET_NEGATIVE_TEST_REPORT.md`）

- `render` 缺预算 / `still` 缺预算 / `compositions` 缺预算：N01、N02、N03
- `render`+`READ_ONLY`、`still`+`READ_ONLY`、`render`+`CODE_TEST`：N04、N05、N06
- `render`+`REMOTION_RENDER` 通过预算解析（受控 stub）：N07
- `render`+错误预算文件（缺失/JSON 损坏/无 profile/字段冲突/未知模板）：N08a–e
- `render`+预算文件 `READ_ONLY` / `render`+预算文件 `REMOTION_RENDER`：N09、N10
- `compositions`+`READ_ONLY` / `compositions`+`REMOTION_COMPOSITIONS` / 预算文件模板不匹配：N11、N12、N13
- 直接 `run-guard` `remotion:render/still/compositions + READ_ONLY`：N14、N15、N16
- 改名 Operation 调用 Remotion CLI：N17
- 渲染参数缺失（宽/高/帧数或 duration+fps/格式/cache/temp）：N18a–h
- 帧数为 0/负、duration/fps 为 0、preflight 0 帧：N19a–f
- 非法分辨率/格式/cache/temp：N20a–k、N21m
- preflight 模板/字段/真实根 warning 阻断/通用模板放行：N21a–m
- wrapper 同时 profile+file 与错误组合：N22a–d
- 拒绝 case `child_started=false` 聚合审计：N23
- 回归层 wrapper render/still 测试：T08、T09、T34；真实 compositions 回归：T10。