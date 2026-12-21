# 容量预算与运行上限设计（WP-02 / F-02 定点修复）

## 1. 目标与三能力划分

F-02 修复两个问题：未知操作/缺失预算曾可按零预算启动；3.5GB 上限只能靠运行期轮询发现。设计明确区分：

| 能力 | 含义 | 本任务状态 |
| --- | --- | --- |
| A. 启动前容量预算阻断 | 在目标进程启动前强制解析显式预算，测量项目根/Worktree/G盘，计算投影并做决策；失败则 exit 2/3/4/6/7/8，不启动子进程 | **CAPACITY_PREFLIGHT: PASS** |
| B. 运行期间容量监控和终止 | 子进程启动后按 tick 轮询项目根/Worktree/G盘大小，在预警线告警、硬上限/盘余量不足时终止进程树并记录 overshoot/终止窗口/残留 PID | **CAPACITY_RUNTIME_MONITORING: PASS**（检测终止阈值） |
| C. 操作系统/文件系统真正硬限制 | 配额、卷影限制、受限令牌或等价内核级强制上限 | **OS_LEVEL_HARD_LIMIT: NOT_IMPLEMENTED** |

**B 不是 C。** 轮询可以在检测到硬上限后终止任务，但采样/扫描/终止窗口内磁盘占用仍可能超过 3.5GB；本设计/报告不隐藏该窗口，也不把运行期检测称为严格文件系统配额。整体存储治理因此为 `STORAGE_GOVERNANCE: PARTIAL`。

## 2. 阈值与单位

所有阈值在策略中为**十进制字节**，内部比较统一使用字节；报告标明 GB（十进制）或 GiB（1 GiB = 1,073,741,824 B）：

| 阈值 | 字节值 | 说明 |
| --- | --- | --- |
| 项目根预警线 | `3,200,000,000 B` (3.2 GB) | 超过后记录 warning；默认拒绝新的高占用操作，低占用只读操作可告警放行 |
| 项目根硬上限 | `3,500,000,000 B` (3.5 GB) | 当前或投影达到/超过即阻断；运行期达到即终止 |
| Worktree 峰值硬上限 | `3,500,000,000 B` (3.5 GB) | 当前或投影达到/超过即阻断 |
| G 盘最低剩余 | `10,000,000,000 B` (10 GB) | 当前或投影后低于该值拒绝启动/运行期终止 |
| 长期保留目标 | `300,000,000–1,000,000,000 B` | 后续课程治理目标，本任务不删除已有成果来达标 |
| 长期保留硬上限 | `1,200,000,000 B` | 后续治理目标，不作为本轮强制清理依据 |

本轮未放宽任何阈值；`storage-policy.json` 的 `policy_version=2.0.0`、`budget_policy.version=1.0.0`。

## 3. 强制显式预算（禁止零预算默认放行）

- 所有通过 `run-guard.ps1` / `run-remotion.ps1` / `storage-preflight.ps1` 的任务必须提供 `-BudgetProfile <模板名>` 或项目内 `-BudgetFile <json>`。**没有默认预算，没有“未知操作按 0 字节”路径。**
- `BudgetFile` 必须位于 G 项目根内、为合法 JSON 对象且类型正确；空文件/非对象/未知字段类型/负数/格式错误均拒绝（exit 7）。
- 预算缺失：exit 7 `BLOCKED_BUDGET_MISSING`；预算非法（未知操作/负数/错误格式/零预算高占用/渲染缺少输入）：exit 7 `BLOCKED_BUDGET_INVALID`；安全余量低于模板最小值：exit 7 `BLOCKED_SAFETY_MARGIN_INSUFFICIENT`。
- `DEPENDENCY_OPERATION` 模板保留策略定义但 `executable=false`；调用/预检返回 exit 8 `BLOCKED_DEPENDENCY_OPERATION_NOT_AUTHORIZED`，本轮不得执行依赖安装。
- 高占用操作（`high_occupancy=true` 的渲染/依赖等）若预算为 0 或缺失必填输入，一律拒绝；低占用 `READ_ONLY` 也需显式模板，其默认期望新增为 1 MiB，会计入日志与投影，不是免费操作。

### `budget_decision` 必填字段

每次 preflight/guard 输出均包含并校验以下字段（缺失会导致 T31/T32 失败）：

| 字段 | 含义 |
| --- | --- |
| `operation` | 调用方操作/任务标识 |
| `expected_additional_bytes` | 预计新增空间（显式给出或模板/公式得出） |
| `safety_margin_bytes` | 安全余量 |
| `project_root_current_bytes` | 启动前项目根实际占用 |
| `project_root_projected_bytes` | 项目根投影 = current + expected + safety |
| `worktree_current_bytes` | 启动前 Worktree 实际占用 |
| `worktree_projected_bytes` | Worktree 投影 = current + expected + safety |
| `g_free_bytes` | 启动前 G 盘可用空间 |
| `budget_decision` | 决策：`OK` / `WARNING_ALLOWED` / `WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED` / `BLOCKED_*` |
| `budget_policy_version` | 预算策略版本（当前 `2.0.0`） |

附加字段包括 `budget_profile`、`budget_method`、`high_occupancy`、`min_expected_additional_bytes`、`max_expected_additional_bytes`、`min_safety_margin_bytes`、`g_free_after_projection_bytes`、`render_inputs`、`components`、`approval`、`accounting_note`。

**计价口径**（来自 `accounting_note`）：项目根投影按 `project_root_current + expected + safety`；Worktree 投影按 `worktree_current + expected + safety`。当 active worktree 位于项目根内部（正常布局）时，同一预计写入分别在项目根投影和 Worktree 投影中体现一次，不会把预计写入重复累加进 current，也不会遗漏 Worktree 约束；G 盘投影剩余 = `g_free_current - expected - safety`。

## 4. 8 类操作预算模板

策略位于 `tools/storage-governance/storage-policy.json` 的 `budget_policy.templates`：

| 模板 | 方法 | 默认/约束要点 |
| --- | --- | --- |
| `READ_ONLY` | fixed | expected 默认 `1,048,576 B` (1 MiB)，允许最小值 0；safety 默认/最小 `8,388,608 B` (8 MiB)；用于只读/低占用读取与 `compositions` |
| `CODE_TEST` | fixed | expected 默认 `33,554,432 B` (32 MiB)，最小 1；safety 默认/最小 `16,777,216 B` (16 MiB)；code test / 小脚本测试 |
| `SMALL_RENDER` | render_formula | 小规模渲染，按公式计算；safety 最小 `16,777,216 B` |
| `MEDIUM_RENDER` | render_formula | 中等渲染，按公式计算；safety 最小 `33,554,432 B` |
| `LARGE_RENDER` | render_formula | 大规模渲染，按公式计算；safety 最小 `67,108,864 B` |
| `BLENDER_RENDER` | render_formula | Blender 渲染预算（按输出/中间文件/缓存/临时估算）；safety 最小 `33,554,432 B` |
| `REMOTION_RENDER` | render_formula | Remotion `render/still`；按宽高/帧/格式/中间文件/缓存/临时文件公式计算；safety 最小 `16,777,216 B` |
| `DEPENDENCY_OPERATION` | fixed | `executable=false`，safety 最小 `134,217,728 B` (128 MiB)；本轮只定义、不可执行（exit 8） |

渲染类模板必须提供输出输入，不能估算就不得自动放行（进入人工确认或拒绝，本入口选择直接拒绝启动 exit 7/30）。`run-remotion.ps1` 的 `render/still` 必须显式给 `-Width/-Height`、`-EstimatedFrames` 或 `-DurationSeconds+-Fps`、`-Format`（缺少时 exit 30 `remotion_render_budget_inputs_required`；预检 exit 7 `BLOCKED_BUDGET_INVALID`，blocker `render_budget_inputs_required`）。

### 渲染预算公式

策略 `REMOTION_RENDER.render_formula`：

- mp4：`bytes_per_pixel = 0.12`；png/still：`bytes_per_pixel = 1.2`
- `intermediate_factor = 1.5`
- `cache = 33,554,432 B` (32 MiB)，`temp = 33,554,432 B` (32 MiB)
- `safety = 16,777,216 B` (16 MiB，最小同值)
- 计算：`expected = ceil(width*height*frames*bpp[+输出]) + ceil(output_bytes*intermediate_factor) + cache + temp`；其中视频帧数由 `EstimatedFrames` 或 `DurationSeconds*Fps` 得出。

T34 验证（受控参数 64×64、2 帧、mp4；stub CLI + 真实 wrapper/guard，不是真实 1080p 渲染）：
- `output_bytes = ceil(64*64*2*0.12) = ceil(983.04) = 984 B`（`components.output_bytes=984`）
- `intermediate_bytes = ceil(984*1.5) = 1,476 B`
- `cache = 33,554,432 B`，`temp = 33,554,432 B`
- `expected_additional_bytes = 984 + 1,476 + 33,554,432 + 33,554,432 = 67,111,324 B`，实际 guard 预算输出一致；`safety_margin_bytes = 16,777,216 B`，投影 `project_root_projected_bytes = 28 + 67,111,324 + 16,777,216 = 83,888,568 B`，`budget_decision=OK`。证据：`evidence/tests/t34_wrapper_render_formula.json`、`runs/t34-render-formula/run.json`、`t34.json`。

> 注：`still` 使用同样公式但输出 bpp=1.2（T34 still 用例实际预算 `67,111,937 B`）。真实 Remotion `compositions` 仅使用 `READ_ONLY` 模板（T10）。

## 5. 启动前预算判定流程（能力 A）

`Invoke-StoragePreflight` 按以下顺序（在创建 run 目录、启动子进程前）：

1. 路径与上下文校验（项目根、工作目录、盘符、可选 `ProjectRoot` 覆盖拒绝）。
2. 强制预算解析：缺预算/未知模板/非法值/负值/错误格式/渲染缺输入 → 拒绝（exit 7）；依赖操作 → 拒绝（exit 8）。
3. 测量 `project_root_current_bytes`、`worktree_current_bytes`、`g_free_bytes`。
4. 计算 `project_root_projected_bytes`、`worktree_projected_bytes`、`g_free_after_projection_bytes`。
5. 并发检测：存在其他运行中任务 marker 时，高占用操作 exit 6 `BLOCKED_CONCURRENT_RUN`；低占用只读操作产生 warning（T16）。
6. 判定（阻断优先于警告）：
   - 当前或投影项目根/Worktree 达到或超过 `3,500,000,000 B` → exit 2 `BLOCKED_HARD_LIMIT`；
   - 当前或投影 G 盘剩余低于 `10,000,000,000 B` → exit 4 `BLOCKED_FREE_SPACE`；
   - 安全余量低于模板最小值 → exit 7 `BLOCKED_SAFETY_MARGIN_INSUFFICIENT`；
   - 当前或投影越过 `3,200,000,000 B` 预警线：高占用默认 exit 3 `BLOCKED_WARNING_HIGH_OCCUPANCY`；低占用 exit 0 `WARNING_ALLOWED` 并记录 warning；高占用只有在 `ControlledFixture`、项目内审批文件与精确 operation/budget_profile 匹配且 `max_projected_root_bytes` 允许时才可 `WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED`（T35），**硬上限始终不可覆盖**（T35 `hard_approval` 仍 exit 2）；
   - 否则 `OK`（exit 0）。
7. 任何一个阻断都发生在子进程启动前；T31 显式验证 `guard_missing_budget` 与 `guard_dependency` 均 `child_started=false`。

审批文件字段：`approval_id`、`approver`、`approved_utc`、`operation`、`budget_profile`、`max_projected_root_bytes`、`reason`；仅项目内文件且 `ControlledFixture` 模式有效；wrong operation/profile 被拒绝（T35）。

## 6. 运行期间监控与终止（能力 B）

- 子进程启动后每个 tick 测量项目根/Worktree 大小、G 盘剩余、run 目录大小；tick 间隔受策略 `runtime.min_monitor_interval_ms=200` 下限约束，`run-guard.ps1 -MonitorIntervalSeconds` 可指定（测试 T37 使用 0.2 s；真实 Remotion 使用 0.5 s）。
- 达到/超过硬上限 → 终止原因 `HARD_LIMIT`，exit 2 `BLOCKED_HARD_LIMIT`；达到预警线且后续高占用操作标记/超限风险 → `WARNING_HIGH_OCCUPANCY` exit 3；G 盘低于下限 `FREE_SPACE` exit 4；监控错误 exit 22；超时 exit 124。
- 终止记录（真实字段见 `evidence/tests/t37_hard_child_tree_termination.json`）：
  - `termination`: `reason`、`detected_at_utc`、`child_pid`、`descendant_pids_targeted`、`termination_duration_ms`、`child_root_alive_after_kill`、`descendants_alive_after_kill`、`process_ids_alive_after_termination`、`root_bytes_at_detection`、`root_bytes_after_termination`、`hard_limit_bytes`、`overshoot_bytes_at_detection`、`additional_bytes_written_during_termination_window`、`disposition`、`external_files_auto_deleted=false`；
  - `monitor_timing`: `sampling_interval_ms`、最小/最大/平均 tick 扫描耗时、`termination_duration_ms`、`max_detection_latency_estimate_seconds`、`max_overrun_window_note`；
  - `peaks`、`final_sizes`、`lingering_children`、`runtime_limit_disclaimer`。
- 终止后 `postcheck` 复核最终占用；若最终仍高于硬阈值，`hard_limit_respected=false`、`process_compliant=false`，不会因为“任务已终止”写成合规（T37 实际 final root `204,889 B` > hard `80,028 B`，postcheck exit 1）。
- 运行期监控为轮询检测终止：真实 Remotion compositions 运行中 `monitor_timing.max_detection_latency_estimate_seconds=5.489`（单 tick 扫描 1.8–5.0 s），意味着 3.5GB 附近的超限窗口可能长达数秒；受控 T37 快速写入测试最大检测延迟估计 `1.361 s`、终止耗时 `908.59 ms`、检测时超限 `88,015 B`、终止窗口额外写入 `557 B`。不得将其描述为 OS 级严格配额。

## 7. 绕过禁止与兼容性

- 唯一入口为 `tools/storage-governance/run-guard.ps1` / `run-remotion.ps1`；不存在“无预算备用入口”。`storage-preflight.ps1` 只读且同样强制预算。
- 允许直接执行的只读命令、禁止直接调用的高资源工具（Remotion/Blender/npm 写入等）及 Remotion 固定配置见 `tools/storage-governance/README.md` 与 `REMOTION_RUNTIME_CONFIG.md`。
- `DEPENDENCY_OPERATION` 本轮不可执行；未修改 `package.json`、`package-lock.json` 或核心依赖版本。
- 预算/阈值负向测试证据见 `CAPACITY_BUDGET_TEST_REPORT.md`。