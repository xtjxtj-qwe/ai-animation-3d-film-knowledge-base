# GAP — 本任务新增问题（SCULTA-GAP-044 起）

本文件只记录 `TASK-SCULTA-02-AGENT-EXEC-03` 新增 GAP，使用独立编号。历史 `SCULTA-GAP-001`～`043` 保持原状，未修改、未关闭、未重编号（`001`～`039` 见 `../GAP.md`；`040`～`043` 见 `../agent-exec-02/GAP.md`）。

## SCULTA-GAP-044：WorkBuddy 工具沙箱阻止 CodeBuddy CLI headless 会话启动

- **问题描述**：经 WorkBuddy 工具（Bash）启动官方 CodeBuddy CLI `2.191.3` headless `-p` 会话时，CLI 读取全局凭据 `C:/Users/<REDACTED>/AppData/Local/CodeBuddyExtension/Data/Public/auth/Tencent-Cloud.coding-copilot.info` 被沙箱拦截（用户明确拒绝 2 次），并调用 `reg.exe`、`wmic.exe` 触发安全中心程序黑名单，无法从当前命令批准或绕过。结果：stdout 0 B，stderr `Authentication required. Please use /login command to sign in to your account`，无 session_id。
- **影响范围**：阻塞真实 Agent 会话、Sculta 调用、GLB 导出、几何/Blender/Three.js 验证与真实 usage 采集，任务无法通过任何 PASS 门槛。
- **证据**：`evidence/environment/headless_probe.json`、`evidence/session/isolation_probe.stdout.json`（0 B）、`evidence/session/isolation_probe.stderr.txt`。
- **当前状态**：OPEN（BLOCKED；等待用户放行沙箱例外或手动执行）
- **解决条件**：用户对该 CLI 调用放行凭据路径读取与 reg.exe/wmic.exe 白名单，或在本地隔离终端手动执行真实会话并回传原始证据；随后会话成功建立并返回真实 session_id/usage。
- **后续建议**：把 CodeBuddy CLI headless 所需的最小权限清单固化到隔离运行说明；探索不触发全局凭据读取的纯隔离配置路径。
- **禁止事项**：不得伪造会话/usage 绕过本 GAP；不得通过等价命令绕过用户拒绝。

## SCULTA-GAP-045：本次任务真实 Token usage 与会话数据缺失

- **问题描述**：因会话未建立（GAP-044），本次 `session_id`、`model_id`、input/output/total、cached/reasoning、duration、tool_calls 全部 `UNAVAILABLE`（D 类）。历史 READY 探针（26281/21/26302）仅为环境证据，不得计为本次数据。
- **影响范围**：阻塞本次 Token 统计与后续 12/36 次对照的样本准入。
- **证据**：`TOKEN_USAGE.md`、`evidence/environment/headless_probe.json`。
- **当前状态**：OPEN（依赖 GAP-044）
- **解决条件**：真实会话建立后，保存原始 result JSON 与 SHA256，用 `../agent-exec-02/scripts/capture_usage.mjs` 归一化为 A 类，校验 total 一致性。
- **后续建议**：GAP-044 解决后立即先跑最小调用验证 usage 字段口径，再跑法兰建模。

## SCULTA-GAP-046：EXEC-03 法兰几何与下游兼容性未验证

- **问题描述**：无 Agent 生成 GLB，几何尺寸/孔/倒角/拓扑、Blender 4.5.10 导入、Three.js 0.160.0 GLTFLoader 解析均未执行，全部 `NOT_TESTED`。
- **影响范围**：阻塞任务书第七节全部下游验收门槛。
- **证据**：`GEOMETRY_VALIDATION.md`、`BLENDER_VALIDATION.md`、`THREEJS_VALIDATION.md`。
- **当前状态**：OPEN（依赖 GAP-044/045）
- **解决条件**：补跑真实 Agent 会话产出 GLB 后，按三份验证文档中的复核方法执行并留存数值证据；WebGL 渲染仍标 `NOT_TESTED`。
- **后续建议**：严禁以参考模型或历史 GLB 充当本次 Agent 输出；严禁用 GLTFLoader 解析冒充 WebGL 渲染通过。
