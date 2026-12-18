# GAP_REGISTER — 本次发现的问题（环节A）

沿用 SCULTA-GAP 编号，读取最新编号 `SCULTA-GAP-046`（EXEC-03）后递增。本次从 `SCULTA-GAP-047` 起。不关闭历史 GAP、不重编号、不合并历史 GAP、不把一次性验证结果夸大成通用能力证明。

## 环节A 新增

### SCULTA-GAP-047 — WorkBuddy 沙箱无法代跑 CodeBuddy headless 会话（延续 EXEC-03）
- 状态：OPEN
- 证据：EXEC-03 中 WorkBuddy 工具启动 CLI headless 触发全局凭据路径读取 + reg.exe/wmic.exe 程序黑名单拦截（用户拒绝 2 次），返回 Authentication required。
- 本次处置：采用任务书指定的两环节方案——用户在本机终端执行真实 Agent（环节B），WorkBuddy 只准备执行包。不重试被拒权限、不换 shell 绕过。
- 影响：环节B 必须由用户本人执行；WorkBuddy 不代替。

### SCULTA-GAP-048 — 本次真实会话/usage/几何/下游证据待采集（环节B 依赖）
- 状态：OPEN（环节A 为 NOT_TESTED）
- 说明：环节A 未执行 Agent，无真实 session_id、model_id、usage、GLB、几何指标、Blender/Three.js 记录。全部待阶段B/C 用真实数据填写；平台未提供的字段标 `UNAVAILABLE`，不得估算。

### SCULTA-GAP-049 — PowerShell 5.1 无 BOM UTF-8 中文脚本导致启动脚本失效（已修复待验证）
- 状态：OPEN（修复已应用，待用户重跑环节B 验证）
- 证据：`evidence/agent/attempt_01_failed/`（run_meta.json duration=1ms、agent_exit_code=null，无 stdout/stderr）。
- 根因：`run_agent.ps1` 首版含中文且无 BOM，PS5.1 按 ANSI 解析损坏字符串字面量，node 调用行失效；隔离测试复现。
- 处置：脚本改为纯 ASCII（non_ascii=0，ParseFile 通过）。与 CLI/授权无关。下一号 GAP：050。

## 保留规则

- 历史 GAP 001–046 定义与状态不变。
- 若阶段B 出现模型能力限制、几何质量问题、token 数据缺失、工具链兼容问题，追加新编号（047 之后），不修改本文件已有条目定义。
- 未验证事项不得标记为已解决。
