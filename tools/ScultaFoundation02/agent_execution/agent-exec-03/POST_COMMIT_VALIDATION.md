# POST_COMMIT_VALIDATION — 提交后只读复核（FIX-01 后修订）

本文件记录提交后对交付 HEAD 的只读复核。复核不修改任何被索引文件；验证脚本唯一写入的是被排除的动态文件 `evidence/validation_run.json`。

## 三段验证区分（FIX-03）

| 阶段 | 被验证 HEAD | 命令 | 说明 |
| --- | --- | --- | --- |
| A. 原交付 | `482e0357be47baa79c74bbd2028787f436465900` | `node scripts/validate_agent_exec_03.mjs` | 原 BLOCKED 交付一致性；PASS=4/NOT_TESTED=9/FAIL=0；索引 17 项一致 |
| B. 修正前 HEAD | `ffbc4cda7152001b41766538a16daec6bcb95cf3` | `node scripts/validate_agent_exec_03.mjs` | 追加复核记录后的 HEAD；只读，HEAD 未变；PASS=4/NOT_TESTED=9/FAIL=0 |
| C. FIX-01 完成后 | `fc4a641b205717843843e1a72466e75eb25a5cf7`（FIX 修正提交）；最终追加提交见下方 | `node scripts/validate_agent_exec_03.mjs`（加强版） | 修正脚本/索引/报告后的完整验证 |

阶段 A 原始记录（历史）：命令在 `482e035` 上执行；开始/结束 UTC `2026-12-18T00:23:41Z`/同；退出码 0；PASS=4、NOT_TESTED=9、FAIL=0；`overall=BLOCKED_CONSISTENT`；证据索引 17 项字节数与 SHA256 全部一致。该 HEAD 的索引当时未纳入本文件（已在 FIX-01 修正）。

阶段 B 原始记录（历史）：`ffbc4cd` 为阶段 A 后追加 `POST_COMMIT_VALIDATION.md` 的提交；其一致性在 FIX-01 校验中以 Git 提交差异方式重新确认（差异全部在本任务目录）。

## 最终 HEAD 只读复核（阶段 C）

对 FIX 修正提交 `fc4a641b205717843843e1a72466e75eb25a5cf7` 的只读复核（机器可读原始记录：`evidence/final_validation.json`）：

| 项 | 值 |
| --- | --- |
| 被验证 HEAD SHA | `fc4a641b205717843843e1a72466e75eb25a5cf7` |
| 实际命令 | `node scripts/validate_agent_exec_03.mjs` |
| 开始 / 结束（UTC） | 2026-12-18T00:34:56Z / 2026-12-18T00:34:56Z |
| 退出码 | 0 |
| PASS / NOT_TESTED / FAIL | 4 / 9 / 0 |
| overall | `BLOCKED_CONSISTENT` |
| 索引校验 | 双向完整：20 项，每项存在/字节/SHA256 正确，无重复、无遗漏、无幽灵条目 |
| 保护目录检查 | `46b66c1..fc4a641` 差异全部在本任务目录；main/ScultaFoundation01/ScultaFoundation02 已验收/Stage26-32/豆包专项 0 变更 |

最终追加提交（纳入 `evidence/final_validation.json` 与本报告回填）后的 HEAD，将再次执行只读复核；该复核仅写入被排除的动态文件 `evidence/validation_run.json`，不改动任何被索引文件，因此上述索引哈希对本交付内容仍有效。最终 HEAD SHA 与复核结论由任务完成报告记录。

## 声明

- 最终 HEAD 新增的验证仅为只读执行；验证脚本不改写任何被索引文件，故索引哈希保持稳定。
- 阶段 A/B 的历史结论（BLOCKED）不因本次 FIX-01 改变；依赖真实 Agent 会话的检查仍为 `NOT_TESTED`。
- 本次 FIX-01 仅修正文档、索引与验证脚本，未重新执行 Agent 建模。
