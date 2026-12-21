# FIX-03 全量回归与真实运行报告

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`
回归脚本：`tools/storage-governance/tests/run-governance-tests.ps1`
最终结果：`evidence/tests/governance_tests_results.json`
原始控制台日志：`evidence/tests/governance_tests_run.txt`

## 1. 总结

- 最终全量回归：`total=40 passed=40 failed=0`（T01–T39，其中 T15 拆为 T15A/T15B，共 40 条用例）。
- 运行时间：`harness_started 2026-12-21T15:05:01Z`，`harness_finished 2026-12-21T15:07:54Z`。
- 真实/受控分类均写入每条用例 `classification` 字段与结果 JSON；测试根 `.tasktmp\governance-tests` 在结束时清理（`removed=True bytes=2129845 files=314`）。
- 本轮测试与证据全部位于 G 盘项目根内；未在 C/D/E/F 盘创建项目文件。

## 2. 全量回归测试清单与结果

| 用例 | classification | 结果 | 说明 |
| --- | --- | --- | --- |
| T01 | `REAL_G_DRIVE_PREFLIGHT` | PASS | 真实 G 盘强制 `READ_ONLY` 预检 |
| T02 | `REAL_PATH_GUARD` | PASS | 非法工作目录/越权 ProjectRoot 拒绝 |
| T03 | `CONTROLLED_FIXTURE_LOGIC_NOT_REAL_DISK_SHORTAGE` | PASS | G 盘剩余不足阻断（受控阈值夹具，非真实磁盘不足） |
| T04 | `CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.2GB_STATE` | PASS | 预警线高占用阻断/低占用允许（受控阈值夹具） |
| T05 | `CONTROLLED_FIXTURE_LOGIC_NOT_REAL_3.5GB_STATE` | PASS | 硬上限当前值/预计值阻断（受控夹具） |
| T06 | `REAL_G_DRIVE_GUARD_STUB_CHILD` | PASS | 环境重定向到项目 run 目录并验证 |
| T07 | `REAL_G_DRIVE_REAL_NPM_QUERY` | PASS | 真实 npm config 查询经 guard，C 盘原 npm _logs 未变化 |
| T08 | `CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER` | PASS | Remotion wrapper 固定 Chrome、禁用 bundle cache、render gl/concurrency |
| T09 | `CONTROLLED_LOGIC_WRAPPER_REJECTION` | PASS | 禁止覆盖 browser/cache/gl/concurrency 参数，exit 30 预启动拒绝 |
| T10 | `REAL_G_DRIVE_REAL_REMOTION_COMPOSITIONS` | PASS | 真实 Remotion compositions 成功运行证据回归（系统 Chrome、bundle-cache=false、无禁止缓存、0 外部写入） |
| T11 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_BLOCK` | PASS | Remotion 缓存 watchdog 检测并终止受控缓存泄漏夹具 |
| T12 | `CONTROLLED_FIXTURE_SIMULATED_EXTERNAL_ROOT_ON_G_NOT_REAL_NON_G_WRITE` | PASS | G 盘模拟外部根写入触发终止、留证、不自动删文件（不是真实非 G 写入） |
| T13 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_TIMEOUT` | PASS | 超时终止子进程树、保留增量事件与 run 摘要 |
| T14 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_SAME_PROCESS_ENV_CHECK` | PASS | 子进程非零退出码透传、调用方环境恢复 |
| T15A | `CONTROLLED_FIXTURE_LOGIC_WARNING_SCALED_NOT_REAL_3.2GB` | PASS | 运行期峰值越过缩放预警线、结束后低于预警线时 postcheck 分离报告（受控） |
| T15B | `SYNTHETIC_RUN_METADATA_FIXTURE_CONTROLLED_LOGIC_NOT_REAL_EXECUTION` | PASS | 最终小尺寸不能掩盖 3.6GB 过程峰值（合成元数据逻辑测试） |
| T16 | `CONTROLLED_FIXTURE_LIVE_PID_MARKER` | PASS | 并发 live run marker 阻断高占用、警告低占用 |
| T17 | `CONTROLLED_FIXTURE_LOGIC_PLUS_REAL_PROJECT_READ_ONLY` | PASS | 项目外 Worktree 检测夹具 + 真实项目只读报告 0 个外部 worktree |
| T18 | `REAL_G_DRIVE_READ_ONLY_EXTERNAL_SCAN` | PASS | 真实只读外部扫描非 G 盘/temp/npm 缓存，0 项目相关新文件 |
| T19 | `REAL_G_DRIVE_POSTCHECK` | PASS | T06 真实 guard 运行后 postcheck 分离过程合规/最终状态 |
| T20 | `CONTROLLED_FIXTURE_LOGIC_HARD_SCALED_NOT_REAL_3.5GB` | PASS | 运行期硬上限越界终止（缩放阈值夹具，非真实 3.5GB 压力） |
| T21 | `REAL_READ_ONLY_DYNAMIC_DRIVE_COVERAGE_SPEC` | PASS | 动态覆盖所有实际 ready 非 G 盘根（只读） |
| T22 | `CONTROLLED_FIXTURE_LOGIC_LAUNCH_PATH_GUARD` | PASS | 不安全启动输出/配置路径预启动拒绝，安全路径允许 |
| T23 | `CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION` | PASS | 共享根项目关键词文件名变化触发终止与证据（G 盘模拟） |
| T24 | `CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT` | PASS | 无项目关键词但由受控目标写入 strict 根触发检测 |
| T25 | `CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION` | PASS | 无关键词通用文件保留为未归属观察，不判违规 |
| T26 | `CONTROLLED_FIXTURE_G_DRIVE_SHARED_ROOT_SIMULATION` | PASS | 无关独立进程写共享根通用文件记录为未归属，不终止 |
| T27 | `CONTROLLED_FIXTURE_G_DRIVE_SIMULATED_STRICT_ROOT` | PASS | 子进程写外部目录检测并终止整个进程树 |
| T28 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_DESCENDANT` | PASS | 目标退出后遗留 detached grandchild 被检测/终止并留证 |
| T29 | `CONTROLLED_FIXTURE_STUB_REAL_GUARD_MONITORING_ERROR` | PASS | 监控根不可用/扫描权限失败以 `MONITORING_ERROR/22` 终止并记录 |
| T30 | `CONTROLLED_FIXTURE_G_DRIVE_POST_RUN_AUDIT` | PASS | 结束后外部目录审计发现子进程退出后写入的项目相关文件 |
| T31 | `CONTROLLED_FIXTURE_LOGIC_BUDGET_ENFORCEMENT` | PASS | 缺预算/未知/负/格式错误/零预算高占用拒绝；依赖操作不可执行；子进程不启动 |
| T32 | `REAL_READ_ONLY_PREFLIGHT_FIXTURE` | PASS | 9 个模板定义齐全；budget_decision 字段齐全、投影一致；十进制字节口径 |
| T33 | `REAL_STORAGE_PREFLIGHT_WITH_CONTROLLED_THRESHOLD_FIXTURES` | PASS | 预警线高占用、硬上限、G 盘最低剩余、Worktree 峰值、安全余量不足阻断（见第 4 节迭代说明） |
| T34 | `CONTROLLED_STUB_CLI_REAL_GUARD_WRAPPER_FORMULA` | PASS | 渲染预算要求 width/height/frames/format；公式包含 frames+intermediate+cache+temp；wrapper render/still 强制 `REMOTION_RENDER` |
| T35 | `CONTROLLED_FIXTURE_LOGIC_APPROVAL` | PASS | warning 高占用需精确 operation/profile 的有效审批；错误审批拒绝；硬上限不可覆盖 |
| T36 | `REAL_G_DRIVE_FIXTURE_SMALL_WRITE_NOT_DISK_PRESSURE` | PASS | G 盘夹具小规模真实写入在 `CODE_TEST` 下成功并记录预算/新增文件/最终大小（非磁盘压力测试） |
| T37 | `CONTROLLED_FIXTURE_RAPID_WRITE_POLLING_TERMINATION_NOT_OS_QUOTA` | PASS | 受控快速写入越过硬上限：终止进程树、记录终止耗时/越界窗口额外写入/残留/最终复核（轮询终止，不是 OS 配额） |
| T38 | `REAL_TOOL_EXECUTABLES_VIA_GUARD_REAL_MONITORING_CONTEXT` | PASS | PowerShell 与 Blender 真实可执行文件经统一 guard + 真实监控上下文回归（必填 `READ_ONLY` 预算） |
| T39 | `REAL_READ_ONLY_GIT_AND_STORAGE_VERIFICATION` | PASS | main/Stage24/Stage25/Stage35/依赖安装/FIX-01/FIX-02 refs、GAP blob、package 文件、worktree 位置、tracked diff 范围、存储阈值 |

## 3. 真实入口与真实工具回归

### 3.1 PowerShell 与 Blender 入口（T38）

- 经 `run-guard.ps1` 真实调用 PowerShell 与 Blender 可执行文件，处于真实监控上下文，显式提供 `READ_ONLY` 预算；验证统一 guard 未因 FIX-03 预算/模板改动破坏既有命令入口。
- 相关证据：`evidence/tests/` 下 T38 用例 JSON 与运行副本；未运行 Blender 渲染，仅命令入口回归。

### 3.2 子进程退出、清理与环境恢复（T14、T13、T28、T38 等）

- 子进程非零退出码透传，`finally` 中恢复调用方原始环境变量；
- 超时/越界/外部违规终止后清理临时子目录、保留日志与 run.json，清理活动 marker；
- 目标进程退出后仍存活的子进程/孙进程被检测并终止；
- 本轮 `run-guard.ps1` 修复了运行期读取 `$preflight.budget_decision`（`IDictionary`）审批信息的问题，并通过 `warning_approval_check` 事件记录每次 tick 的审批判定（真实成功 compositions run 中 18 条）。

### 3.3 Remotion 真实 compositions 回归（T10）与受控真实运行

T10 读取本轮成功 run 证据（`evidence/tests/runs/remotion-compositions-fix03-real-01/` 与 `evidence/remotion_real_compositions_run/`）并校验：

- `status=COMPLETED_WITH_WARNING`、`exit_code=0`、`child_exit_code=0`、`child_started=true`；
- `budget_profile=REMOTION_COMPOSITIONS`、`budget_method=fixed`、`high_occupancy=true`；
- `expected_additional_bytes=67,108,864`（≥ 校准依据 `53,724,109`）、`safety_margin_bytes=16,777,216`；
- `budget_policy_version=2.1.0`；
- 审批有效且 `validation_scope=controlled_validation`；
- 启动命令行固定 `--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe` 与 `--bundle-cache=false`；
- stdout 包含 `PipelineValidation` 输出，未产生 `node_modules/.remotion` 或 `node_modules/.cache`，external/cache violation 均为 0；
- 运行环境变量重定向到本次 run 目录，结束后清理临时目录并保留日志/run 元数据。

成功 run 关键指标：

- `run_id=remotion-compositions-fix03-real-01`
- before root `3,303,682,148 B`；peak `3,355,050,742 B`；growth peak `51,368,594 B`；run_dir peak `56,870,138 B`；after root `3,303,711,384 B`
- worktree before `96,686,079 B`、peak `153,556,781 B`、after `96,715,315 B`
- g_free before `25,530,884,096 B`、min `25,472,299,008 B`、after `25,472,651,264 B`
- 18 monitor ticks；采样 200 ms；max tick scan `4,883.76 ms`；avg `3,242.73 ms`；max detection latency estimate `5.084 s`
- external write violation 0；cache violation 0；unattributed observations 13（共享目录未归属文件保留，不自动删除）
- warnings：`project root reached warning line during run: 3303699860 >= 3200000000`（受控审批允许越过 warning 线，未触硬上限）

### 3.4 受控真实 compositions 三次失败尝试（原样保留）

在最终成功前有三次受控真实运行尝试因 FIX-03 代码/测试迭代而失败，原始证据保留在 `evidence/test_attempt_failures/`，未覆盖或改写：

| 尝试 | 状态/退出码 | 终止原因 | 触发问题与后续修复 |
| --- | --- | --- | --- |
| attempt01 | `BLOCKED_WARNING_HIGH_OCCUPANCY` / 3 | `WARNING_HIGH_OCCUPANCY`（root at detection `3,303,203,479 B`，`child_started=true`，耗时 685.59 ms，终止窗口额外写入 638 B，无残留进程） | preflight 已批准 `WARNING_ALLOWED`，但运行期 warning 仍按高占用终止；随后修改 run-guard 在有效审批下允许 warning 越过 |
| attempt02 | `BLOCKED_WARNING_HIGH_OCCUPANCY` / 3 | `WARNING_HIGH_OCCUPANCY`（root at detection `3,303,413,412 B`，`child_started=true`，耗时 782.06 ms，额外写入 638 B，无残留进程） | 第一次补丁后仍终止，原因是 `$preflight.budget_decision` 为 `IDictionary`，`Get-Prop` 读不到 approval；随后修复为支持 IDictionary 读取 approval/valid |
| attempt03 | `BLOCKED_WARNING_HIGH_OCCUPANCY` / 3 | `WARNING_HIGH_OCCUPANCY`（root at detection `3,303,554,455 B`，`child_started=true`，耗时 1063.05 ms，额外写入 852 B，无残留进程） | 加入诊断事件确认 `approval_present=false` 后定位到字典访问问题，随后改用 IDictionary 访问；attempt04（最终 run）exit 0 成功 |

这三次失败均为**受控运行**（真实 Remotion compositions + 审批文件），不包含正式 render/still，也没有在非 G 盘写入；失败证据包含 wrapper stdout/stderr 与完整 run 目录副本。

## 4. T33 迭代失败与修复说明（未放宽阈值/测试口径）

FIX-03 迭代期间全量回归出现过 T33（`over_warning_high_occupancy`）失败，原因为测试构造的预计新增值随当前主项目根增长而变化：

1. 原固定 `ExpectedAdditionalBytes=200,000,000` 在 FIX-02 时可形成 warning-only 投影；FIX-03 时主项目根已增长到约 3.30GB，叠加 200,000,000 + 16,777,216 后超过 3.5GB 硬上限，导致用例走硬上限分支而非 warning 高占用分支。
2. 第一次调整尝试使用动态较小 expected（约 50,000,000），投影越过 3.2GB 预警线但低于 `policy.runtime.high_occupancy_expected_bytes=100,000,000` 且未显式标记高占用，返回 `WARNING_ALLOWED`，未触发预期的高占用 warning 阻断。
3. 最终修复：仍动态测量当前主根，但选择 `min(200,000,000, 3,500,000,000 - root - safety - 20,000,000)`，并校验该 expected 不低于策略高占用阈值 `100,000,000 B` 且投影严格小于 3.5GB；测试夹具输入随空间状态变化，但策略阈值（3.2GB/3.5GB）与测试断言口径未放宽，后续运行 `T33 PASS`，全量 `40/40`。

说明：迭代失败的控制台输出已被最终回归结果文件覆盖，未单独作为原始日志保留；最终 `governance_tests_results.json` 和 `governance_tests_run.txt` 为完整 PASS 原始记录；受控真实 compositions 失败尝试的原始记录则完整保留于 `evidence/test_attempt_failures/`。

## 5. 原始证据索引

- 全量结果：`evidence/tests/governance_tests_results.json`
- 全量日志：`evidence/tests/governance_tests_run.txt`
- 各用例 JSON/证据：`evidence/tests/`（含 `t39_historical_protection_local.json`、`runs/remotion-compositions-fix03-real-01/` 等）
- 预算负向矩阵：`evidence/budget_negative/`
- 受控真实 compositions 运行证据：`evidence/remotion_real_compositions_run/`、`evidence/remotion_real_compositions.json`、`evidence/controlled_validation_approval.json`、`evidence/real_compositions_wrapper_stdout.json`、`evidence/real_compositions_wrapper_stderr.txt`
- 失败尝试：`evidence/test_attempt_failures/real_compositions_fix03_attempt01..03/`
- 历史保护独立核验：`evidence/historical_protection_check.json`
- 存储快照与清理：`evidence/storage/`、`evidence/cleanup_manifest.json`