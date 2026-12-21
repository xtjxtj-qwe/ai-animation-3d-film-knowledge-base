# FIX-03 预算入口负向测试报告

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`
测试脚本：`tools/storage-governance/tests/run-fix03-budget-tests.ps1`
结果汇总：`evidence/budget_negative/budget_negative_tests_results.json`
运行日志：`evidence/budget_negative/budget_negative_tests_run.txt`

## 1. 总结

- 23 组 / **64 个 case**：**PASS 64，FAIL 0**
- 覆盖方式：不是只单元测试预算函数，而是用子进程真实调用实际入口：
  - `run-remotion.ps1`（wrapper）：N01–N13、N18–N20、N22
  - `run-guard.ps1`（直接统一入口）：N14–N17
  - `storage-preflight.ps1`：N19f、N21
- 每个 case 原始证据保存于 `evidence/budget_negative/cases/<case_id>/`：
  - `invocation.json`：实际命令、参数、退出码、环境与分类；
  - `stdout.txt` / `stderr.txt`：原始子进程输出；
  - `parsed_result.json`：入口输出的 JSON 解析结果（含 status/reason/child_started/required_budget_profile/budget_inputs 等）；
  - `events_status.json`：是否产生 run 目录/`events.jsonl`；预启动拒绝没有 run 目录，记录缺失原因且**不伪造事件**；
  - `result.json`：harness 断言明细；
  - 放行受控 stub case（N07、N10、N12）额外保存真实 guard 生成的 `run/run.json`、`run/events.jsonl`、`run/child_stdout.log`、`run/child_stderr.txt`。

## 2. 测试分类（真实 / 受控 / 模拟）

`budget_negative_tests_results.json` 中 `classifications` 原文要点：

- **真实磁盘/真实根只读测试**：`N21l` 使用真实 G 盘项目根执行 `storage-preflight.ps1`（只读），验证当前根超过 3.2GB 预警线时无审批 compositions 被阻断；本 harness 不启动真实 render/still/compositions 子进程。
- **wrapper 实际入口测试**：N01–N13、N18–N20、N22 在子 pwsh 进程调用 `run-remotion.ps1`；拒绝均发生在启动前。
- **guard 实际入口测试**：N14–N17 在子 pwsh 进程调用 `run-guard.ps1`。
- **preflight 实际入口测试**：N19f、N21 在子 pwsh 进程调用 `storage-preflight.ps1`（除 N21l 外使用受控阈值夹具）。
- **受控 stub 子进程**：N07、N10、N12 仅通过真实 guard 启动 `tests/fixtures/stub-remotion-cli.js`；不代表真实 Chrome/Remotion 运行。
- **逻辑/阈值夹具**：N21 中除 N21l 外使用 `-ControlledFixture` 阈值/夹具模拟不同预算状态；不冒充真实 3.2GB/3.5GB 磁盘压力。
- 测试根目录 `G:\...\.worktrees\stage36-storage-governance-fix-03\.tasktmp\fix03-budget-negative-tests` 在运行结束时清理（结果 JSON `test_root_cleanup.removed=true`，清理前 111 文件 / 191,350 B）。

## 3. 逐组结果

| 组 | 覆盖场景 | case 数 | 预期 | 实际 | 状态 |
| --- | --- | ---: | --- | --- | --- |
| N01 | `render` 缺预算 | 1 | 拒绝，`child_started=false` | exit 30，`WRAPPER_REJECTED`，无 guard_result/run dir | PASS |
| N02 | `still` 缺预算 | 1 | 拒绝，`child_started=false` | exit 30，`WRAPPER_REJECTED` | PASS |
| N03 | `compositions` 缺预算（确认默认 `READ_ONLY` 已移除） | 1 | 拒绝，`child_started=false` | exit 30，`WRAPPER_REJECTED` | PASS |
| N04 | `render` + `READ_ONLY` | 1 | 拒绝 | exit 30，模板不匹配 | PASS |
| N05 | `still` + `READ_ONLY` | 1 | 拒绝 | exit 30，模板不匹配 | PASS |
| N06 | `render` + `CODE_TEST` | 1 | 拒绝 | exit 30，模板不匹配 | PASS |
| N07 | `render` + `REMOTION_RENDER` | 1 | 通过预算解析（受控 stub） | expected `67,111,324 B`、safety `16,777,216 B`、high_occupancy=true，stub 子进程启动并完成 | PASS |
| N08 | `render` + 5 类坏预算文件：缺失/JSON 损坏/无 profile/profile 与 operation_type 冲突/未知模板 | 5 | 全部拒绝 | exit 30，预启动拒绝 | PASS |
| N09 | `render` + 预算文件 `READ_ONLY` | 1 | 拒绝 | 模板不匹配拒绝 | PASS |
| N10 | `render` + 预算文件 `REMOTION_RENDER`（渲染输入来自文件） | 1 | 通过预算解析（受控 stub） | expected `67,182,594 B`，stub 子进程运行 | PASS |
| N11 | `compositions` + `READ_ONLY` | 1 | 拒绝 | exit 30，模板不匹配 | PASS |
| N12 | `compositions` + `REMOTION_COMPOSITIONS` | 1 | 通过预算解析（受控 stub） | expected `67,108,864 B`、safety `16,777,216 B`、calibration 峰值 `53,724,109 B`，stub 子进程运行 | PASS |
| N13 | `compositions` + 预算文件 `REMOTION_RENDER` | 1 | 拒绝 | 模板不匹配拒绝 | PASS |
| N14 | 直接 `run-guard` `remotion:render` + `READ_ONLY` | 1 | 拒绝 | exit 7 `BLOCKED_BUDGET_INVALID`，`operation_budget_template_mismatch`，`child_started=false` | PASS |
| N15 | 直接 `run-guard` `remotion:still` + `READ_ONLY` | 1 | 拒绝 | 同上 | PASS |
| N16 | 直接 `run-guard` `remotion:compositions` + `READ_ONLY` | 1 | 拒绝 | 同上 | PASS |
| N17 | 改名 Operation 调用 Remotion CLI（`render`） | 1 | 拒绝 | `remotion_command_operation_mismatch`，exit 7，`child_started=false` | PASS |
| N18 | 渲染参数缺失 8 类：Width、Height、帧数且无 duration+fps、Format、cache、temp、只有 duration 无 fps、只有 fps 无 duration | 8 | 全部拒绝 | exit 30，预启动拒绝 | PASS |
| N19 | 帧数 0/负、显式 0 帧不能被 duration+fps 补救、duration=0、fps=0、preflight 0 帧 | 6 | 全部拒绝 | wrapper/preflight 预启动拒绝 | PASS |
| N20 | 非法/负/非数字分辨率（Width/Height 共 4 例）、格式 bmp、cache 低于最小值/负数/格式错误、temp 低于最小值/负数/格式错误 | 11 | 全部拒绝 | exit 30，预启动拒绝 | PASS |
| N21 | preflight 13 例：三类 Remotion 操作 + `READ_ONLY` mismatch；compositions + `REMOTION_COMPOSITIONS` 夹具通过；compositions 缺预算；通用 `READ_ONLY`/`CODE_TEST` 通过；profile+file 同时提供拒绝；render 预算文件通过；render 预算文件 `READ_ONLY` 拒绝；预算文件字段冲突拒绝；真实根 compositions 无审批阻断；render 非法格式 bmp 拒绝 | 13 | 对应通过/拒绝 | 13 例全部符合预期；真实根 N21l 返回 `BLOCKED_WARNING_HIGH_OCCUPANCY` / exit 3 | PASS |
| N22 | wrapper：render/compositions 同时 profile+file 拒绝；compositions+`REMOTION_RENDER` 拒绝；render+`REMOTION_COMPOSITIONS` 拒绝 | 4 | 全部拒绝 | exit 30，预启动拒绝 | PASS |
| N23 | 聚合校验：所有拒绝 case `child_started=false`/无 run dir；放行 stub case 有 `child_started=true` 与原始 `events.jsonl` | 1 | 不变量成立 | PASS | PASS |

合计：区间 1+1+1+1+1+1+1+5+1+1+1+1+1+1+1+1+1+8+6+11+13+4+1 = **64**。

## 4. 关键断言细节

- 拒绝组均校验：
  - wrapper 拒绝 `exit_code=30`、`status=WRAPPER_REJECTED`、`child_started=false`、`required_budget_profile` 与预期一致；
  - guard/preflight 拒绝返回预期 exit code（如 7 或 3），`child_started=false` 或 preflight decision/blocker 符合预期；
  - 无 `guard_result`（wrapper 预检拒绝时）或未启动子进程；
  - 对预启动拒绝不要求存在 `events.jsonl`，由 `events_status.json` 记录缺失状态与原因。
- 放行组（N07/N10/N12）验证：
  - 预算解析字段：expected、safety、high_occupancy、calibration 元数据；
  - 运行真实 `run-guard.ps1` 启动受控 stub 子进程（非真实 Remotion）；
  - 生成 `run.json`/`events.jsonl`/`child_stdout.log`，且 `child_started=true`。
- N21l 真实根测试：
  - 在真实 G 项目根（当前 >3.2GB）调用 `storage-preflight.ps1`，无审批的 `remotion:compositions` 预算被 warning 线高占用阻断，证明不再可用 `READ_ONLY` 或默认低预算绕过；
  - 该测试只读，不启动子进程、不写入非 G 盘。

## 5. 未覆盖/未声明的测试

- 本 harness **未执行**真实 `render` 或 `still`（未制作视频/静帧），相关通过均为预算解析 + 受控 stub 验证；
- 真实 `compositions` 受控运行在另一独立运行中完成（见 `REGRESSION_TEST_REPORT.md` 与 `REMOTION_COMPOSITIONS_BUDGET_CALIBRATION.md`），不属于本负向矩阵的 64 个 case；
- 未执行真实非 G 盘写入测试（`NOT_RUN`）；
- 受控夹具模拟的阈值/权限/文件写入不属于真实磁盘压力测试，报告中不将其冒充为真实 3.2GB/3.5GB 或外部盘写入压力。