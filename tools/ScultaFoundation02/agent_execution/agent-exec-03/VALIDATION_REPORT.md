# VALIDATION_REPORT — 自动化验证结果（FIX-01 后修订）

## 交付状态：BLOCKED（一致性验证通过）

本报告的"通过"指 **BLOCKED 交付证据自洽**：必需文件齐全、无伪造数据、无凭据、保护目录无提交差异、证据索引双向完整。它不代表任务验收 PASS；依赖真实 Agent 会话的 9 项均标 `NOT_TESTED`，本次 FIX-01 未改变这一语义。

## 三段验证的区分

| 验证阶段 | 被验证 HEAD | 性质 | 结果记录 |
| --- | --- | --- | --- |
| A. 原交付提交验证 | `482e0357be47baa79c74bbd2028787f436465900` | BLOCKED 交付一致性 | `POST_COMMIT_VALIDATION.md` 历史记录 |
| B. 修正前 HEAD 验证 | `ffbc4cda7152001b41766538a16daec6bcb95cf3` | 追加复核记录后的 HEAD | `POST_COMMIT_VALIDATION.md` |
| C. 本次 FIX-01 完成后验证 | 见下方最终只读复核（提交后 HEAD） | 修正脚本/索引/报告后的完整验证 | 本报告 + `POST_COMMIT_VALIDATION.md` + `evidence/validation_run.json` |

## 被验证对象（FIX-01）

- 验证脚本：`scripts/validate_agent_exec_03.mjs`（已加强：双向索引完整性 + Git 提交差异保护检查）
- 索引生成脚本：`scripts/gen_evidence_index.mjs`（已修正：显式排除规则、纳入 POST_COMMIT_VALIDATION.md）
- 基线脚本：`scripts/check_baseline.mjs`（未改动）
- 证据索引：`EVIDENCE_INDEX.md`（已重新生成，纳入全部应跟踪文件）

## FIX-01 验证命令

```
node scripts/gen_evidence_index.mjs
node scripts/validate_agent_exec_03.mjs
```

## 13 项检查明细（BLOCKED 口径，FIX-02 加强版）

| # | 检查项 | 状态 | 说明 |
| --- | --- | --- | --- |
| 1 | 必需交付文件存在 | PASS | 13 项齐全（含 POST_COMMIT_VALIDATION.md）|
| 2 | Agent 会话记录可解析 | NOT_TESTED | 无会话；阻塞探针 JSON 可解析 |
| 3 | session_id 非空 | NOT_TESTED | UNAVAILABLE |
| 4 | 实际 model_id 有证据支持 | NOT_TESTED | 本次无会话 |
| 5 | usage 与原始记录一致 | NOT_TESTED | UNAVAILABLE |
| 6 | input+output 与 total 关系正确 | NOT_TESTED | 本次无 usage |
| 7 | GLB 有效且可复核 | NOT_TESTED | 无 GLB，未伪造 |
| 8 | 几何验证数据完整 | NOT_TESTED | 无数据 |
| 9 | Blender 验证有真实执行记录 | NOT_TESTED | 无记录 |
| 10 | Three.js 验证有真实执行记录 | NOT_TESTED | 无记录 |
| 11 | 证据索引双向完整 | PASS | 索引每项存在/字节/SHA256 正确；无重复、无遗漏、无幽灵条目 |
| 12 | 无提交认证凭据 | PASS | 已跟踪文件未命中凭据模式 |
| 13 | 保护目录未被修改（Git 提交差异） | PASS | `46b66c1..HEAD` 差异全部在本任务目录；main/ScultaFoundation01/02 已验收/Stage26-32/豆包专项 0 变更 |

汇总：PASS=4，NOT_TESTED=9，FAIL=0；`overall=BLOCKED_CONSISTENT`。机器可读结果：`evidence/validation_run.json`（动态文件，按规则不纳入索引）。

## 索引完整性（FIX-01 核心）

- 索引双向校验：索引文件存在性、字节数、SHA256 全部一致；无重复路径；任务目录内所有应索引文件均已登记；无索引外未登记交付文件。
- 显式排除：`EVIDENCE_INDEX.md`（索引自身）、`evidence/validation_run.json`（动态验证输出，含时间戳）。
- 最终索引项数、总字节数、逐项 SHA256：见 `EVIDENCE_INDEX.md`。

## 保护目录检查（基于 Git 提交差异）

- 基线：`46b66c1e58b73bec920f71b046e33089d86164b9`
- 命令：`git diff --name-only 46b66c1..HEAD`
- 结论：全部变更位于 `tools/ScultaFoundation02/agent_execution/agent-exec-03/`；保护目录 0 变更；当前分支为任务分支（非 main）。

## 最终只读复核（最终 HEAD）

- 对 FIX 修正提交 `fc4a641b205717843843e1a72466e75eb25a5cf7` 的只读复核：命令 `node scripts/validate_agent_exec_03.mjs`，UTC 2026-12-18T00:34:56Z，退出码 0，PASS=4/NOT_TESTED=9/FAIL=0，`overall=BLOCKED_CONSISTENT`；索引 20 项双向完整，保护目录 0 变更。机器可读原始记录：`evidence/final_validation.json`。
- 纳入本报告回填与 `evidence/final_validation.json` 的最终追加提交后，将再次执行只读复核；该复核仅写入被排除的动态文件 `evidence/validation_run.json`，不改动任何被索引文件。最终 HEAD SHA 与结论见 `POST_COMMIT_VALIDATION.md` 与任务完成报告。
