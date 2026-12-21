# `REMOTION_COMPOSITIONS` 预算模板校准报告

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`
模板：`REMOTION_COMPOSITIONS`（`tools/storage-governance/storage-policy.json`，`policy_version=2.1.0`）
单位：内部比较统一使用**十进制字节**（1 MB = 1,000,000 B；1 MiB = 1,048,576 B）；文中有意区分 GB/GiB。

## 1. 为什么需要独立模板而不是 `READ_ONLY` 或渲染公式

FIX-02 真实运行证据（`remotion-compositions-fix02-real-02`）：

| 指标 | 数值 |
| --- | --- |
| 当时预算模板 | `READ_ONLY`（错误） |
| 预计新增 | `1,048,576 B`（1 MiB） |
| 安全余量 | `8,388,608 B`（8 MiB） |
| 实际运行目录峰值 | `46,996,659 B` |
| 实际项目根增长峰值 | `53,724,109 B` |
| 项目根 before → peak | `3,212,787,889 B` → `3,266,511,998 B` |

`compositions` 会启动系统 Chrome、加载/打包 Remotion 工程并写入临时文件和运行目录文件，实际写入远高于只读操作：

- 实际项目根增长峰值约为原 `READ_ONLY` 预计新增的 **51.2 倍**（`53,724,109 / 1,048,576`）；
- 实际运行目录峰值约为原预计的 **44.8 倍**（`46,996,659 / 1,048,576`）；
- 因此 `compositions` 不能使用 `READ_ONLY`，也不适合直接套用视频渲染公式（`REMOTION_RENDER` 公式依赖输出分辨率/帧数/格式，而 compositions 是 listing/bundle/Chrome 启动路径，不产出逐帧视频输出）。采用基于真实运行峰值校准的固定预算模板更合适。

## 2. 模板定义

来源：`storage-policy.json` → `budget_policy.templates.REMOTION_COMPOSITIONS`

| 字段 | 值（字节） | 说明 |
| --- | ---: | --- |
| `budget_method` | `fixed` | 固定模板，不依赖渲染输出公式 |
| `executable` | `true` | 允许在预算与审批约束下执行 |
| `high_occupancy` | `true` | 高占用操作，越过预警线默认阻断 |
| `default_expected_additional_bytes` | `67,108,864` | 64 MiB |
| `min_expected_additional_bytes` | `60,000,000` | 低于此值拒绝（预算文件/显式输入） |
| `max_expected_additional_bytes` | `0`（未设置上限） | 由硬上限/预警策略阻断 |
| `safety_margin_bytes` | `16,777,216` | 16 MiB |
| `min_safety_margin_bytes` | `16,777,216` | 安全余量不得低于 16 MiB |
| 默认 total（expected + safety） | `83,886,080` | 约 80 MiB |
| 最小 total（min expected + min safety） | `76,777,216` | 仍高于当前观测峰值 |
| `operation_required_templates.remotion:compositions` | `REMOTION_COMPOSITIONS` | 强制映射，其他模板拒绝 |

## 3. 校准计算与 FIX-02 基准对比

| 对比项 | FIX-02 基准（模板校准依据） | 覆盖倍数/余量 |
| --- | ---: | --- |
| run_dir 峰值 | `46,996,659 B` | expected `67,108,864 B` = **1.428×**；total `83,886,080 B` = **1.785×** |
| 项目根增长峰值 | `53,724,109 B` | expected `67,108,864 B` = **1.249×**（余量 `13,384,755 B`）；total = **1.561×**（余量 `30,161,971 B`） |
| 最小 expected（`60,000,000 B`） | 高于增长峰值 `53,724,109 B` | 即使采用 min expected + min safety，最小 total `76,777,216 B` 仍为增长峰值 **1.429×** |

## 4. FIX-03 受控真实 compositions 复测与偏差

运行：`remotion-compositions-fix03-real-01`
类型：受控真实 Remotion compositions（`run-remotion.ps1 -Action compositions -BudgetProfile REMOTION_COMPOSITIONS -BudgetApprovalFile ...`；系统 Chrome 159.0.8154.108；`--bundle-cache=false`；不产出视频）。
审批：`FIX03-CTRL-COMPOSITIONS-01`（`validation_scope=controlled_validation`、operation=`remotion:compositions`、budget_profile=`REMOTION_COMPOSITIONS`、`max_projected_root_bytes=3,400,000,000`）。

### 4.1 本次观测

| 指标 | 数值（字节） |
| --- | ---: |
| project_root before（preflight） | `3,303,682,148` |
| project_root peak（运行期） | `3,355,050,742` |
| **项目根增长峰值**（peak - before） | **`51,368,594`** |
| project_root after（最终复核） | `3,303,711,384` |
| worktree before | `96,686,079` |
| worktree peak | `153,556,781` |
| worktree after | `96,715,315` |
| **run_dir 峰值** | **`56,870,138`** |
| g_free before | `25,530,884,096` |
| g_free min | `25,472,299,008` |
| g_free after | `25,472,651,264` |
| expected_additional_bytes（模板） | `67,108,864` |
| safety_margin_bytes（模板） | `16,777,216` |
| total（expected+safety） | `83,886,080` |
| preflight projected root | `3,387,568,228`（< 3,500,000,000 硬上限，> 3,200,000,000 预警线） |
| budget_decision | `WARNING_ALLOWED_CONTROLLED_VALIDATION_APPROVED` |
| 运行状态 | `COMPLETED_WITH_WARNING`，guard exit 0，child exit 0，无终止 |
| 外部写入/缓存违规 | `0` / `0`；未归属共享目录观察 13 条（未删除） |
| 监控 | 18 ticks，采样 200 ms，max tick scan `4,883.76 ms`，max detection latency estimate `5.084 s` |

### 4.2 与 FIX-02 实测的偏差

| 指标 | FIX-02 实测 | FIX-03 实测 | 偏差 |
| --- | ---: | ---: | --- |
| run_dir 峰值 | `46,996,659 B` | `56,870,138 B` | `+9,873,479 B`（约 **+21.01%**） |
| 项目根增长峰值 | `53,724,109 B` | `51,368,594 B` | `-2,355,515 B`（约 **-4.38%**） |

偏差解释与判断：

- run_dir 峰值上升约 21%，可能来自本次运行产生的日志/临时文件/运行目录结构差异；但模板 expected `67,108,864 B` 仍高于本次实测 run_dir 峰值 `56,870,138 B`，覆盖倍数 **1.18×**（余量 `10,238,726 B`）；total `83,886,080 B` 覆盖 **1.475×**。
- 项目根增长峰值比 FIX-02 低约 4.4%，模板 expected 覆盖本次增长峰值 **1.306×**，total 覆盖 **1.633×**。
- 本次观测未超过模板预算，也未触发 3.5GB 硬上限或终止；但 `56,870,138 B` 已成为当前已知最高 run_dir 观测值，模板若不满足后续真实运行应基于新证据重新校准，不得降低阈值或伪造覆盖。

### 4.3 校准方法与限制

- 方法：基于 FIX-02 真实 compositions 的项目根增长峰值 `53,724,109 B` 与 run_dir 峰值 `46,996,659 B` 设定固定 expected `67,108,864 B`（64 MiB，约 1.25× FIX-02 增长峰值）+ safety `16,777,216 B`（16 MiB），total `83,886,080 B`；同时设最低 expected `60,000,000 B`，避免预算文件把 expected 压低到观测峰值附近。
- `high_occupancy=true` 与当前项目根状态：当前项目根约 `3.30–3.31 GB`，已高于 3.2GB 预警线；默认 `REMOTION_COMPOSITIONS` projected 约为 `3.30 GB + 0.084 GB ≈ 3.39 GB`，低于 3.5GB 硬上限但触发预警线高占用阻断。因此正常运行时必须被阻断，只有符合 `approval_policy` 白名单的受控验证（真实上下文仅 `remotion:compositions`、`validation_scope=controlled_validation`、operation/profile 精确匹配、`max_projected_root_bytes` 足够）才可放行 warning 线，硬上限不可覆盖。
- 限制：
  - 模板是固定经验预算，不是 OS 配额；不能保证任意项目规模/依赖变化/异常缓存永不超限。
  - 运行期容量监控仍是轮询检测终止机制（存在采样间隔/扫描耗时/终止窗口），`OS_LEVEL_HARD_LIMIT` 仍为 **NOT_IMPLEMENTED**。
  - 本轮未执行正式 `render/still`，`REMOTION_COMPOSITIONS` 只对 compositions listing/bundle 路径做了真实校准；不得将本模板外推为正式视频渲染预算。

## 5. 预算判定证据

- 策略内嵌校准元数据：`storage-policy.json` → `budget_policy.templates.REMOTION_COMPOSITIONS.calibration`
- N12 预算解析：expected `67,108,864 B`、safety `16,777,216 B`、total `83,886,080 B`、`high_occupancy=true`、calibration 峰值 `53,724,109 B`
- N21l 真实根无审批阻断：`BLOCKED_WARNING_HIGH_OCCUPANCY`（exit 3）
- 真实 run 证据：`evidence/remotion_real_compositions_run/run.json`、`evidence/remotion_real_compositions.json`
- 前三次失败尝试原样保留：`evidence/test_attempt_failures/real_compositions_fix03_attempt01..03/`（详见 `REGRESSION_TEST_REPORT.md`）