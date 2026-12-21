# 存储监控与最终容量复核

## 固定预算与实测

| 指标 | 实测/证据 | 判定 |
| --- | ---: | --- |
| 项目根预警线 | 3,200,000,000 B | — |
| 项目根硬上限 | 3,500,000,000 B | — |
| 任务真实 Remotion 运行峰值（T10，项目根） | 3,166,201,811 B | 低于 3.2GB 预警线（余量 33,798,189 B）；低于 3.5GB 硬上限 |
| 真实 Remotion 运行结束后项目根（T10） | 3,108,310,074 B | 低于预警线 |
| 真实 Remotion 运行 G 盘最低可用（T10 `peaks.g_free_min_bytes`） | 25,925,111,808 B | 高于 10,000,000,000 B |
| 最终 preflight（`2026-12-21T12:53:15.473Z`，含全部交付文档） | 项目根 `3,109,468,326 B`；工作树 `88,628,166 B`；G 可用 `25,807,065,088 B` | 决策 `OK`，exit 0，低于预警线 |
| 最终 postcheck（`2026-12-21T12:53:18.259Z`，含全部交付文档） | 项目根 `3,109,468,337 B`（45,880 文件）；工作树 `88,628,177 B`；G 可用 `25,807,065,088 B` | `postcheck_ok=true`，exit 0 |
| 长期保留目标 | 0.3–1.0 GB；硬上限 1.2GB | 本任务不要求压缩已有成果；当前约 3.11GB，未为此删除任何正式成果 |

最终 postcheck 检查项（`evidence/storage/final_postcheck.json`）：

- `final_root_below_warning = true`
- `final_root_below_hard = true`
- `g_free_at_least_min = true`
- `remotion_forbidden_caches_absent = true`
- `external_new_violations_zero = true`
- `process_hard_limit_respected = true`
- `working_directory_inside_project = true`
- `process_compliant = null`（独立 postcheck 无 `run.json`，过程合规未评估，未写成 PASS）
- `tasktmp_exists = false`

> 注：上述最终测量在全部交付 Markdown 写入后、`EVIDENCE_MANIFEST.json` 与 Git commit 写入前执行；Manifest 与 Git 对象为本任务小型文本/证据（KB 级至数百 KB 级），不影响 3.2GB/3.5GB/10GB 余量。`run-guard` 的 `final_sizes` 在写入最终 `run.json` 前采样，不包含该文件自身；最终磁盘大小以 postcheck 实测为准。

## 运行期监控覆盖（执行期间，而非仅最终大小）

| 测试 | 场景 | 结果 | 证据 |
| --- | --- | --- | --- |
| T11 | 受控 stub 写入 Remotion 禁止缓存 `node_modules/.remotion` 与 `.cache` | guard 终止子进程，exit 21，违规 2 项，未自动删除 | `evidence/tests/t11*`、`runs/t11-remotion-cache-leak/` |
| T12 | G 盘模拟外部根写入 | guard 终止子进程，exit 20，违规 1 项，未自动删除 | `evidence/tests/t12*`、`runs/t12-simulated-external-write/` |
| T13 | 子进程超时 | guard 终止子进程树，exit 124，事件日志完整，活跃标记清理 | `evidence/tests/t13*`、`runs/t13-timeout-log/` |
| T15A | 受控阈值下运行峰值越过预警线但最终回落到预警线下 | guard 退出 0 / `COMPLETED_WITH_WARNING`；postcheck 保留 process warning 证据且最终状态干净 | `evidence/tests/t15a*`、`t15b_postcheck_warning_peak_final_small.json` |
| T15B | 合成 `run.json` 记录峰值 3.6GB、最终很小 | postcheck 拒绝蒙混：`postcheck_ok=false`、exit 1、`hard_limit_respected=false` | `evidence/tests/t15c_postcheck_synthetic_hard_peak_final_small.json` |
| T20 | 受控阈值下运行期触及硬上限 | guard 终止子进程树，exit 2 / `BLOCKED_HARD_LIMIT`，事件完整 | `evidence/tests/t20*`、`runs/t20-hard-limit-block/` |
| T04/T05 | 启动前预警高占用阻断、当前/预计硬上限阻断 | 分别 exit 3 / exit 2，未启动子进程 | `evidence/tests/t04*`、`t05*` |

## 清理记录

仅清理本任务自有、无长期保留价值的临时产物（均为 G 盘 worktree 内路径）：

1. harness 自有 `.tasktmp/governance-tests`：每次运行结束自动删除；最终轮清理 `478,635 B / 100 files`（日志见 `evidence/tests/governance_tests_run.txt`）。
2. 手工/最早验证遗留默认运行目录 `.storage-governance-runtime`：删除 `61,891 B / 12 files`；此前已将真实 Remotion run 必要证据复制到 `evidence/tests/runs/remotion-compositions-real-01/`。
3. 遗留 `.tasktmp`（含早期手工 fixture）：删除 `26,234 B / 7 files`。
4. 迭代期间的中间测试日志（round2–round5 与旧 `governance_tests_run.txt`/`run_final.txt`）：已删除，仅保留由 harness 最终写入的 `evidence/tests/governance_tests_run.txt` 与最终结果 `governance_tests_results.json`。

未删除：正式课程、源码、归档分支、正式视频/Blend、历史报告、`experiments/Stage36DependencyInstallation/`、G 盘外任何文件。

## 项目外写入检查

- 最终 postcheck 全量只读外部扫描：`new_violation_count=0`、`term_hits_total=0`、`worktree_violations_outside_project=0`；共享临时目录通用运行时词命中 632 条作为未归属观测记录（窗口内新增 0），`auto_deleted_any=false`。
- T07 真实 npm 查询前后 C 盘原 npm `_logs` 文件数一致（4/4），无新日志；guard 环境全部重定向到 G 盘 run 目录。
- T12 受控模拟外部根已触发 exit 20 且未自动删除目标文件。
- 结论：未发现本任务在 G 盘以外写入项目相关文件；详细边界见 `CROSS_DISK_WRITE_GUARD.md`。

## 最终状态

- 项目根低于 3.2GB 预警线，距硬上限余量约 390.6MB；G 盘可用约 25.8GB，高于 10GB 下限。
- 过程峰值最高记录为真实 Remotion `compositions` 的 `3,166,201,811 B`，低于 3.5GB 硬上限且低于 3.2GB 预警线；未出现硬上限突破。
- `STORAGE_GOVERNANCE: PASS`（基于本任务范围与上述证据；未重新安装依赖，未启动 Stage36 Wave1）。