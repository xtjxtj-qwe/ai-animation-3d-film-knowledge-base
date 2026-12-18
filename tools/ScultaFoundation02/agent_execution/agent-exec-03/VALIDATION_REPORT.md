# VALIDATION_REPORT — 最终自动化验证结果

## 交付状态：BLOCKED（一致性验证通过）

本报告的"通过"指 **BLOCKED 交付证据自洽**：必需文件齐全、无伪造数据、无凭据、无保护目录改动、证据索引可复核。它不代表任务验收 PASS；依赖真实 Agent 会话的 9 项均标 `NOT_TESTED`，未伪装通过。

## 被验证对象

- 验证脚本：`scripts/validate_agent_exec_03.mjs`（本次实际运行）
- 基线脚本：`scripts/check_baseline.mjs`（本次实际运行）
- 证据索引生成：`scripts/gen_evidence_index.mjs`（本次实际运行）
- 被验证 HEAD SHA：见下方"最终只读复核"

## 首次运行（预提交）

- 命令：`node scripts/validate_agent_exec_03.mjs`
- 开始/结束（UTC）：2026-12-18T00:21:43Z / 见 `evidence/validation_run.json`
- 退出码：0（生成 VALIDATION_REPORT.md 前一次预跑为 1，因报告文件未创建，属预期）
- 结果：见 `evidence/validation_run.json`

## 13 项检查明细（BLOCKED 口径）

| # | 检查项 | 状态 | 说明 |
| --- | --- | --- | --- |
| 1 | 必需交付文件存在 | PASS | 12 项齐全 |
| 2 | Agent 会话记录可解析 | NOT_TESTED | 无会话；阻塞探针 JSON 可解析 |
| 3 | session_id 非空 | NOT_TESTED | UNAVAILABLE |
| 4 | 实际 model_id 有证据支持 | NOT_TESTED | 本次无会话 |
| 5 | usage 与原始记录一致 | NOT_TESTED | UNAVAILABLE |
| 6 | input+output 与 total 关系正确 | NOT_TESTED | 本次无 usage |
| 7 | GLB 有效且可复核 | NOT_TESTED | 无 GLB，未伪造 |
| 8 | 几何验证数据完整 | NOT_TESTED | 无数据 |
| 9 | Blender 验证有真实执行记录 | NOT_TESTED | 无记录 |
| 10 | Three.js 验证有真实执行记录 | NOT_TESTED | 无记录 |
| 11 | 所有证据索引可复核 | PASS | 逐文件字节数与 SHA256 校验一致 |
| 12 | 无提交认证凭据 | PASS | 已跟踪文件未命中凭据模式 |
| 13 | 未修改保护目录 | PASS | ScultaFoundation01/02 原有文件无改动 |

汇总：PASS=4，NOT_TESTED=9，FAIL=0。

## 最终只读复核（最终 HEAD）

> 提交后在此处回填：被验证 HEAD SHA、实际命令、开始/结束时间、退出码、PASS/NOT_TESTED/FAIL 计数、证据索引校验结果。复核为只读，不改动任何文件。
