# 存储策略与预算口径

来源：`tools/storage-governance/storage-policy.json`（schema `stage36.storage_governance.policy.v1`，policy version `1.0.0`）。

## 预算表

| 指标 | 字段 | 限制（字节） | 折合 |
| --- | --- | ---: | --- |
| 项目根目录预警线 | `project_root_warning_bytes` | 3,200,000,000 | 3.2 GB |
| 项目根目录硬上限 | `project_root_hard_limit_bytes` | 3,500,000,000 | 3.5 GB |
| 工作树峰值硬上限 | `worktree_peak_hard_limit_bytes` | 3,500,000,000 | 3.5 GB |
| G 盘最低剩余空间 | `g_free_min_bytes` | 10,000,000,000 | 10 GB |
| 长期保留目标 | `long_term_target_low_bytes` / `long_term_target_high_bytes` | 300,000,000 – 1,000,000,000 | 0.3–1 GB |
| 长期保留硬上限 | `long_term_hard_limit_bytes` | 1,200,000,000 | 1.2 GB |

说明：

- 3.2GB 是预警线，不是继续无限增长的理由；3.5GB 是绝对硬上限。
- 本任务没有为了长期保留目标而删除已有正式成果；长期保留目标是后续课程治理目标。
- 所有阈值均按**原始磁盘字节数**测量，不采用格式化后的近似值。

## 检查点与阻断语义

### A. 启动前（`storage-preflight.ps1` / `run-guard.ps1` 内置 preflight）

检查项：

1. 项目根目录自动识别，工作目录必须位于项目根内且在允许盘符 `G:`；
2. 项目根目录当前大小与工作树大小；
3. G 盘可用空间；
4. 预计新增空间（`ExpectedAdditionalBytes`）；
5. 可选的渲染帧/缓存/临时估算（`EstimatedFrames`、`FrameBytes`、`EstimatedCacheBytes`、`EstimatedTempBytes`）；
6. 活跃运行标记（`active-runs/*.json`）与 PID 存活检查；
7. 工作树外 `.git/worktrees` 元数据检查（postcheck/测试中）。

决策与退出码：

| 条件 | 决策 | 退出码 |
| --- | --- | ---: |
| 路径非法/配置错误/未授权 ProjectRoot override | `INVALID_PATH` / `INVALID_CONFIGURATION` | 5 |
| G 盘可用空间低于下限，或按预计新增量计算后不足 | `BLOCKED_FREE_SPACE` | 4 |
| 当前或预计大小达到/超过 3.5GB 硬上限 | `BLOCKED_HARD_LIMIT` | 2 |
| 处于 3.2GB 预警线以上（或预计触及预警线）且标记 `-HighOccupancy` 或预计新增达到高占用阈值 | `BLOCKED_WARNING_HIGH_OCCUPANCY` | 3 |
| 处于预警线以上/接近但低占用 | `WARNING_ALLOWED`（记录 warning，允许继续） | 0 |
| 已有活跃运行且本次为高占用 | `BLOCKED_CONCURRENT_RUN` | 6 |
| 正常 | `OK` | 0 |

### B. 执行期间（`run-guard.ps1` 轮询监控）

- 轮询项目根目录大小、工作树大小、G 盘可用空间、运行目录大小、外部写入比较、Remotion 禁止缓存目录增长。
- 达到 3.2GB 预警线：写入 warning 事件并计入 `run.json.warnings`；后续**新的高占用**操作会被 preflight 阻断，低占用任务可带 warning 继续。
- 预计或实际触及 3.5GB 硬上限：立即终止子进程树（`taskkill /PID /T /F` + 进程 Kill），状态 `BLOCKED_HARD_LIMIT`、退出码 2。
- 发现外部违规写入：终止子进程树，状态 `VIOLATION_EXTERNAL_WRITE`、退出码 20。
- 发现 Remotion 禁止缓存增长：终止子进程树，状态 `VIOLATION_REMOTION_CACHE`、退出码 21。
- 超时：终止子进程树，状态 `TIMEOUT`、退出码 124。

### C. 执行结束（`storage-postcheck.ps1` / `run-guard.ps1` 收尾）

- 生成项目根/工作树最终大小快照、新增文件清单（限制 300 条）、缓存快照变化。
- 复核 G 盘可用空间、外部只读扫描、Remotion 禁止缓存是否存在、工作树外 worktree。
- `process_compliance` 读取本次 `run.json` 的过程峰值/状态/违规；`final_checks` 读取最终磁盘状态。**最终大小合格不能掩盖过程峰值超限**：
  - 例：T15B 合成 `run.json` 记录 peak 3.6GB、最终大小很小，postcheck 返回 `postcheck_ok=false`、`hard_limit_respected=false`、退出码 1。
- 无 `run.json` 的独立 postcheck 将 `process_compliance.process_compliant` 置为 `null`（未评估），只评估最终状态。
- 最终交付前检查使用 `storage-postcheck.ps1`；`guard` 自身 `final_sizes` 在写入最终 `run.json` 前采样，KB 级差异以 postcheck 实测为准。

## 运行目录与清理规则

- 运行目录：`<worktree>\.storage-governance-runtime\runs\<runId>`。
- 环境重定向目录：`temp/`、`npm-cache/`、`npm-logs/`、`cache/`、`tools-cache/`。
- 结束清理仅处理本次 run 拥有的 `temp/`、`tools-cache/`、`cache/` 内容（保留 `.redirected-marker`）与 `npm-cache/_cacache`。
- `npm-logs/`、markers、`run.json`、`events.jsonl`、`stdout/stderr.log` 保留作审计证据。
- 外部/归属不明文件一律不删除；受控测试夹具在测试后由 harness 清理，且仅在 G 盘 worktree 的 `.tasktmp/governance-tests` 内。

## 当前容量状态（存档快照）

| 指标 | 实测值（字节） | 判定 |
| --- | ---: | --- |
| 项目根最终大小（postcheck） | 3,109,468,337 | 低于 3,200,000,000 预警线，余量 90,531,663 |
| 工作树最终大小（postcheck） | 88,628,177 | 远低于 3.5GB |
| 任务真实 Remotion 运行峰值（T10） | 3,166,201,811 | 低于 3.5GB 硬上限；低于 3.2GB 预警线，余量 33,798,189 |
| G 盘可用空间（postcheck） | 25,807,065,088 | 高于 10,000,000,000 |

详细过程见 `STORAGE_MONITORING_REPORT.md`，原始 JSON 见 `evidence/storage/` 与 `evidence/tests/`。