# VALIDATION_REPORT — 自动验证结果（FIX-01 修正后）

## 验证口径

脚本：`scripts/validate_agent_exec_04.mjs`（FIX-03 重写，16 项）
状态：PASS / FAIL / NOT_TESTED；未测试项不标 PASS。
命令：`node tools/ScultaFoundation02/agent_execution/agent-exec-04/scripts/validate_agent_exec_04.mjs`
退出码：无证据层 FAIL 时 0；有 FAIL 时 1。

**两种状态严格分离**（FIX-03）：
- `evidence_validation_status`：证据包内部是否自洽 → 本次 `CONSISTENT`。
- `end_to_end_status`：真实建模端到端是否产出合格法兰 → 本次 `FAILED`（无 GLB）。

自动验证全绿**不代表**端到端 PASS；独立审核不得把 CONSISTENT 误读为通过。

## 验证结果（提交前，基线 HEAD）

| 项 | 值 |
|---|---|
| 被验证 HEAD | `9e63e89e5fec67a62a4a0bce2158122d28e322f3`（FIX 基线，提交前暂存态）|
| 命令 | `node scripts/validate_agent_exec_04.mjs` |
| 退出码 | 0 |
| PASS / NOT_TESTED / FAIL | **12 / 4 / 0** |
| evidence_validation_status | CONSISTENT |
| end_to_end_status | FAILED（无 GLB）|
| 索引校验 | 30 项，四集合双向比对 0 问题（无幽灵/遗漏/未提交/重复）|
| 哈希校验 | 索引每行字节数与 SHA256 独立重算一致 |
| 保护目录 | `7300213..HEAD` 差异全部位于本任务目录，0 命中 |
| Git 集合 | Git索引 30 / HEAD树 29；`pending_commit=[permission_blocker.txt]`（提交前预期，提交后消除）|

## 状态明细（16 项）

| ID | 检查项 | 状态 | 依据 |
|---|---|---|---|
| 1 | 必需交付文件存在 | PASS | 19 项齐全，含 FIX-01 `permission_blocker.txt` |
| 2 | 原始 Agent 会话可解析 | PASS | stdout/session.jsonl UTF-16LE，136 行可解析 / 32 行乱码，原始流含 session_id |
| 3 | session_id 有效且一致 | PASS | `01a286a2-…` summary/raw_result/usage_record/tool_calls 四处一致且原始流可定位 |
| 4 | 实际 model_id 有证据支持 | PASS | `hy4-flash`：result.modelUsage 键 + 可解析 assistant.message.model 交叉一致 |
| 5 | usage 与原始记录一致 | PASS | 双 SHA 引用 stdout、input/output 一致、total=input+output 归一化非平台原值、cache 未重复累加 |
| 6 | modelUsage 与平台 usage 口径 | PASS | 63021+1641280=1704301；output 20885 一致；cache_creation=0 |
| 7 | 会话终结状态有证据 | PASS | result.subtype=success, is_error=false（会话结束≠建模成功）|
| 8 | 工具调用/权限拒绝可追溯 | PASS | 下限 25 次；拒绝 7 条，原始流拒绝文本多处；未解析行不假设无调用 |
| 9 | GLB 结构有效 | NOT_TESTED | 无 GLB（Sculta CLI 被工具权限拒绝）|
| 10 | 几何指标符合规格 | NOT_TESTED | 无几何数值证据（无 GLB）|
| 11 | Blender 4.5.10 真实导入证据 | NOT_TESTED | 无 GLB 可导入，未运行 Blender |
| 12 | Three.js 0.160 解析证据 | NOT_TESTED | 无 GLB 可解析，未运行 Three.js |
| 13 | 索引四集合双向完整 | PASS | 本地/Git索引/HEAD/索引文件，30 项 0 问题 |
| 14 | 文件大小与 SHA256 独立复核 | PASS | 索引每行独立重算一致 |
| 15 | 无敏感凭据提交 | PASS | 已跟踪文件无凭据模式（含 permission_blocker.txt 脱敏审计）|
| 16 | 保护目录无修改 | PASS | Git 提交差异 0 命中 |

## 交叉核验范围（如实标注）

原始流 168 行中 136 行 JSON.parse 成功、32 行因 GBK 乱码不可解析。`message.model` 交叉核验仅覆盖可解析行（136/168）；不可解析行未纳入交叉核验，不得据此声称「完整解析」。权威 usage 数值由 `extract_agent_evidence.mjs` 以锚定正则从 result 行提取（ASCII 数字字段不受乱码影响）。工具调用统计为下限（≥25），非精确值。

## 重要说明

- 验证脚本唯一写入被排除的动态文件 `evidence/validation_run.json`，复核为只读，不改变被索引文件。
- 本次 FIX-01 未重跑 Agent、未重复消耗 Token、未执行 Sculta、未伪造 GLB、未运行 Blender/Three.js。
- 提交后须在最终 HEAD 再做一次只读复核；结果见交付报告与动态文件 `evidence/validation_run.json`。
