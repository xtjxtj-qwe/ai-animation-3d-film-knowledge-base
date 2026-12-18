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

### SCULTA-GAP-049 — PowerShell 5.1 无 BOM UTF-8 中文脚本导致启动脚本失效（已验证修复）
- 状态：RESOLVED（本次任务内验证；不改动历史 GAP）
- 证据：`evidence/agent/attempt_01_failed/`（duration=1ms、exit=null）；修复后重跑 `run_meta.json`（duration=198583ms、exit=0、stdout/stderr 生成）。
- 根因：首版脚本含中文且无 BOM，PS5.1 按 ANSI 解析损坏字面量；隔离测试复现。
- 处置：脚本改为纯 ASCII。重跑成功，根因确认。

### SCULTA-GAP-050 — CodeBuddy Agent 工具权限层拒绝 Sculta CLI 执行（建模未成功）
- 状态：OPEN
- 现象：真实 Agent（会话 `01a286a2`，hy4-flash）独立写出合法 `flange_model.sculta`（1037 字节），但 Sculta CLI 的所有执行尝试被工具权限层拒绝（non-interactive 模式无法批准），node 进程未启动；仅 `node --version` 被批准。未生成 GLB。
- 证据：`evidence/agent/permission_blocker.log`（7 次被拒命令与原始拒绝文本）、`flange_model.sculta`、原始 JSONL 中工具调用轨迹。
- 影响：本次端到端**未取得 GLB**；几何/Blender/Three.js 全部 NOT_TESTED。Agent 建模能力本身（脚本正确性）未获几何实证。
- 待办：在允许 Agent 调用本地 node/Sculta 的工具策略下重跑环节B；或由用户本机终端按 Agent 生成的脚本单独执行 Sculta 后回传 GLB。不得用参考脚本或旧模型替代。
- 注意：不可把此一次性阻塞夸大为「CodeBuddy 无法建模」的通用能力结论。

### SCULTA-GAP-051 — CodeBuddy stream-json stdout 为 UTF-16LE 且含 GBK 乱码，result 行无法直接 JSON.parse
- 状态：OPEN（本次已用专用提取脚本解决，平台侧未修）
- 现象：`stdout.txt` 为 UTF-16LE BOM，部分字符串值 GBK 乱码；32/168 行 JSON.parse 失败，含权威 usage 的 result 行因此不可直接解析。
- 处置：`scripts/extract_agent_evidence.mjs` 用 UTF-16LE 解码 + 锚定正则从 result 行提取数值字段，未估算。今后同类任务应复用该脚本。

## 保留规则

- 历史 GAP 001–046 定义与状态不变。
- 若阶段B 出现模型能力限制、几何质量问题、token 数据缺失、工具链兼容问题，追加新编号（047 之后），不修改本文件已有条目定义。
- 未验证事项不得标记为已解决。
