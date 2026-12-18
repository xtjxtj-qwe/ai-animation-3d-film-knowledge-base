# VALIDATION_REPORT — 自动验证结果（环节A）

## 验证口径

脚本：`scripts/validate_agent_exec_04.mjs`（14 项）
状态：PASS / FAIL / NOT_TESTED / BLOCKED；未测试项不标 PASS。
命令：`node tools/ScultaFoundation02/agent_execution/agent-exec-04/scripts/validate_agent_exec_04.mjs`

## 环节A 验证记录（提交前）

| 项 | 值 |
|---|---|
| 被验证 HEAD SHA | `730021307f1a6effb2970c2d940178c06b350a39`（基线；此时尚未创建新提交）|
| 实际命令 | `node scripts/validate_agent_exec_04.mjs`（工作目录 = 任务目录）|
| 开始 / 结束时间 | 见 `evidence/validation_run.json`（动态文件，每次运行重写；被索引排除）|
| 退出码 | 0 |
| PASS / NOT_TESTED / FAIL | 5 / 9 / 0 |
| overall | `PREPARED_CONSISTENT` |
| stage | `A_PREPARED` |
| 索引校验 | 16 项，双向完整，problems=[]（无遗漏/重复/幽灵条目）|
| 独立哈希复核 | 16 行全部重算一致（bad=0）|
| 保护目录检查 | `git diff 7300213..HEAD`：0 项变更；保护目录命中 0；目录外变更 0；分支 `tools/sculta-foundation-02-agent-exec-04`（非 main）|

### PASS 项（5）

1. 必需交付文件存在（17 项齐全）
11. 证据索引双向完整
12. 文件大小与 SHA256 一致
13. 无敏感凭据提交
14. 保护目录无修改（Git 提交差异）

### NOT_TESTED 项（9，环节A 无真实数据，未伪造）

2. 原始 Agent 会话可解析 · 3. session_id 有效 · 4. 实际 model_id 有证据 · 5. usage 与原始记录一致 · 6. input+output 与 total 关系 · 7. GLB 有效且可解析 · 8. 几何指标符合规格 · 9. Blender 真实执行记录 · 10. Three.js 真实执行记录

## 说明

- 验证脚本唯一写入的是被排除的动态文件 `evidence/validation_run.json`，不改动任何被索引文件；复核为只读。
- 提交后必须在最终 HEAD 再做一次只读复核；结果记入最终交付报告。
- 本阶段为准备阶段：不因准备文件验证通过而把 EXEC-04 端到端宣称为 PASS。真实建模与下游验证待环节B/C。
