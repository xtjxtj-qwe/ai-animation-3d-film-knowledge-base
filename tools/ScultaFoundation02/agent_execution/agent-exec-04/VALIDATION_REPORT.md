# VALIDATION_REPORT — 自动验证结果（阶段C，最终）

## 验证口径

脚本：`scripts/validate_agent_exec_04.mjs`（14 项）
状态：PASS / FAIL / NOT_TESTED / BLOCKED；未测试项不标 PASS。
命令：`node tools/ScultaFoundation02/agent_execution/agent-exec-04/scripts/validate_agent_exec_04.mjs`
退出码：无 FAIL 时 0；有 FAIL 时 1。

## 最终验证结果（提交前）

| 项 | 值 |
|---|---|
| 被验证 HEAD | 阶段C 最终提交前的 HEAD（提交后另做只读复核，见下）|
| 退出码 | 0 |
| PASS / NOT_TESTED / FAIL | 10 / 4 / 0 |
| overall | PREPARED_CONSISTENT（证据层一致；端到端因无 GLB 为 FAILED，见 TASK_REPORT）|
| 索引校验 | 双向完整，无遗漏/重复/幽灵条目 |
| 哈希校验 | 索引所有行字节数与 SHA256 重算一致 |
| 保护目录 | 基线..HEAD 差异全部位于本任务目录，0 命中 |

### 状态明细

| ID | 检查项 | 状态 | 依据 |
|---|---|---|---|
| 1 | 必需交付文件存在 | PASS | 17 项齐全 |
| 2 | 原始 Agent 会话可解析 | PASS | session.jsonl（UTF-16LE）136 行解析成功 |
| 3 | session_id 有效 | PASS | `01a286a2-0773-7567-94d8-cd70b1e4c8f4` |
| 4 | 实际 model_id 有证据支持 | PASS | hy4-flash（result.modelUsage + message.model）|
| 5 | usage 与原始记录一致 | PASS | raw_result/usage_record 均引用 stdout SHA256，数值一致，A 类 |
| 6 | input+output 与 total 关系 | PASS | COMPUTED_FROM_INPUT_OUTPUT（1,704,301+20,885=1,725,186）|
| 7 | GLB 有效且可解析 | NOT_TESTED | 无 GLB（Sculta CLI 被工具权限拒绝）|
| 8 | 几何指标符合规格 | NOT_TESTED | 无几何数据 |
| 9 | Blender 真实执行记录 | NOT_TESTED | 无 GLB 可导入 |
| 10 | Three.js 真实执行记录 | NOT_TESTED | 无 GLB 可解析 |
| 11 | 证据索引双向完整 | PASS | 全量索引，无遗漏/重复/幽灵 |
| 12 | 文件大小与 SHA256 一致 | PASS | 独立重算一致 |
| 13 | 无敏感凭据提交 | PASS | 已跟踪文件无凭据模式 |
| 14 | 保护目录无修改 | PASS | Git 提交差异 0 命中 |

## 重要说明

- 验证脚本退出码 0 仅表示「证据层自洽」，**不代表端到端 PASS**。Agent 会话、模型、usage 为真实 A 类证据；GLB/几何/下游为 NOT_TESTED。任务整体判定为 FAILED（见 TASK_REPORT.md），不因自动验证全绿而改写。
- 验证脚本唯一写入被排除的动态文件 `evidence/validation_run.json`，复核为只读。
- 提交后必须在最终 HEAD 再做一次只读复核，结果记录于最终交付报告。
