# TASK-SCULTA-02-AGENT-EXEC-03 — 单次真实 Agent 法兰建模端到端干跑

- **分支**：`tools/sculta-foundation-02-agent-exec-03`
- **基线 SHA**：`46b66c1e58b73bec920f71b046e33089d86164b9`（= EXEC-02 远程/本地 HEAD，含 FIX-01/FIX-02）
- **工作目录**：`tools/ScultaFoundation02/agent_execution/agent-exec-03/`
- **最终状态**：**BLOCKED — 真实 Agent 会话无法从 WorkBuddy 工具沙箱内启动；按用户决策如实交付，不伪造会话/usage/GLB。**

## 一、结论摘要

| 验收项 | 状态 | 说明 |
| --- | --- | --- |
| 真实 Agent 会话完成 | BLOCKED | headless 调用返回 `Authentication required`；沙箱拦截全局凭据路径 + reg.exe/wmic.exe 黑名单，用户已拒绝 2 次 |
| Agent 自行编写并执行 Sculta 脚本 | 未执行 | 无会话，未建模；未用参考脚本冒充 |
| 模型符合尺寸/几何要求 | 未测试 | 无 Agent 生成模型 |
| GLB 导出 | 未执行 | 无 GLB，无伪造 |
| 几何检查证据 | 未测试 | 无数据 |
| Blender 导入 | 未测试 | 无 GLB 可导入 |
| Three.js GLTFLoader 解析 | 未测试 | 无 GLB 可解析 |
| session_id / 实际模型 | UNAVAILABLE | 本次会话未建立 |
| 真实 usage | UNAVAILABLE | 无本次会话 usage；READY 探针历史数据不作为本次数据 |
| 原始证据 / 索引 / SHA256 | 一致 | 仅含环境核查与阻塞证据，索引全部可复核 |
| 最终 HEAD 验证 | 见 `VALIDATION_REPORT.md` | 只读复核，在最终 HEAD 执行 |
| 未越权修改保护目录 | 通过 | `protected_clean=true` |

## 二、环境与前置核查（已完成）

| 项 | 结果 | 证据 |
| --- | --- | --- |
| `main` HEAD | 读取真实远程值 | `evidence/environment/baseline_check.json` |
| EXEC-02 远程 HEAD | `46b66c1`，本地=远程 | 同上 |
| 新分支基线依据 | 以 EXEC-02 最新已验收 SHA 建分支 | 同上 |
| EXEC-02 / FIX-01 / FIX-02 验收与脚本 | 已核对 | `../agent-exec-02/VALIDATION_REPORT.md`、`scripts/capture_usage.mjs` |
| CodeBuddy CLI | `2.191.3` 官方包，隔离 runner 已装 | `evidence/environment/baseline_check.json` |
| Sculta CLI | `0.4.7`（`sculta-3d`） | 同上 |
| Node | `v22.23.4` | 同上 |
| 授权 profile | EXEC-02 `.local/profile` 有效（08:08 READY 探针 `hy4-flash` 成功） | 见 `TOKEN_USAGE.md` |

## 三、阻塞原因

通过 WorkBuddy 工具启动 CodeBuddy CLI headless 会话时遭遇双重拦截：

1. **凭据路径读取被拒**：CLI 启动读取 `C:/Users/<REDACTED>/AppData/Local/CodeBuddyExtension/Data/Public/auth/Tencent-Cloud.coding-copilot.info`；用户明确拒绝 2 次。
2. **程序黑名单**：CLI 调用 `reg.exe`、`wmic.exe`，安全中心标记为禁止启动，无法从当前命令批准或绕过。

交互 TUI 中 READY 探针可成功（不经 WorkBuddy 工具沙箱），但 headless `-p` 会话返回 `Authentication required`，无法建立本次独立会话。

按规则：用户拒绝的命令不得重试或等价绕过；字段缺失标 `UNAVAILABLE`，不得估算补造。故按 `BLOCKED` 交付。

## 四、目录结构

- `README.md` / `TASK_REPORT.md` / `AGENT_EXECUTION.md` / `TOKEN_USAGE.md`
- `GEOMETRY_VALIDATION.md` / `BLENDER_VALIDATION.md` / `THREEJS_VALIDATION.md`
- `GAP.md`：新增 `SCULTA-GAP-044`～`046`（本节独立编号，未改旧 GAP）
- `EVIDENCE_INDEX.md` / `VALIDATION_REPORT.md`
- `evidence/`：环境核查、headless 探针、阻塞证据（无会话/usage/GLB 伪造）
- `scripts/`：`check_baseline.mjs`、`validate_agent_exec_03.mjs`（本次实际运行）；usage 归一化复用 `../agent-exec-02/scripts/capture_usage.mjs`，本任务未复制副本

## 五、未启动项（遵守第十二节禁止事项）

未启动 12/36 次 Token 对照、未做 Blender/Sculta 完整对照、未改生产 Agent 配置、未归档 TASK-SCULTA-02、未启动 Stage33、未修改 `main`。

## 六、下一步（需用户决策，二选一）

1. 用户在本地隔离终端手动执行真实 Agent 会话（本文 `AGENT_EXECUTION.md` 提供可直接复制的命令与提示词），把原始 JSONL/stdout/stderr/usage 交回，再完成下游验证与正式交付。
2. 对本次 CodeBuddy CLI 调用放行沙箱例外（允许读取该凭据文件、允许 reg.exe/wmic.exe），由 Agent 直接运行真实会话补全链路。
