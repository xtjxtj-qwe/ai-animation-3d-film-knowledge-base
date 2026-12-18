# POST_COMMIT_VALIDATION — 提交后只读复核（FIX-01 后修订）

本文件记录提交后对交付 HEAD 的只读复核。复核不修改任何被索引文件；验证脚本唯一写入的是被排除的动态文件 `evidence/validation_run.json`。

## 三段验证区分（FIX-03）

| 阶段 | 被验证 HEAD | 命令 | 说明 |
| --- | --- | --- | --- |
| A. 原交付 | `482e0357be47baa79c74bbd2028787f436465900` | `node scripts/validate_agent_exec_03.mjs` | 原 BLOCKED 交付一致性；PASS=4/NOT_TESTED=9/FAIL=0；索引 17 项一致 |
| B. 修正前 HEAD | `ffbc4cda7152001b41766538a16daec6bcb95cf3` | `node scripts/validate_agent_exec_03.mjs` | 追加复核记录后的 HEAD；只读，HEAD 未变；PASS=4/NOT_TESTED=9/FAIL=0 |
| C. FIX-01 完成后 | 见下方"最终 HEAD 只读复核" | `node scripts/validate_agent_exec_03.mjs`（加强版） | 修正脚本/索引/报告后的完整验证 |

阶段 A 原始记录（历史）：命令在 `482e035` 上执行；开始/结束 UTC `2026-12-18T00:23:41Z`/同；退出码 0；PASS=4、NOT_TESTED=9、FAIL=0；`overall=BLOCKED_CONSISTENT`；证据索引 17 项字节数与 SHA256 全部一致。该 HEAD 的索引当时未纳入本文件（已在 FIX-01 修正）。

阶段 B 原始记录（历史）：`ffbc4cd` 为阶段 A 后追加 `POST_COMMIT_VALIDATION.md` 的提交；其一致性在 FIX-01 校验中以 Git 提交差异方式重新确认（差异全部在本任务目录）。

## 最终 HEAD 只读复核（阶段 C）

> 提交 FIX-01 后在此处回填真实数据：被验证 HEAD SHA、实际命令、开始/结束时间（UTC）、退出码、PASS/NOT_TESTED/FAIL 计数、索引校验结果、保护目录检查结果。

## 声明

- 最终 HEAD 新增的验证仅为只读执行；验证脚本不改写任何被索引文件，故索引哈希保持稳定。
- 阶段 A/B 的历史结论（BLOCKED）不因本次 FIX-01 改变；依赖真实 Agent 会话的检查仍为 `NOT_TESTED`。
- 本次 FIX-01 仅修正文档、索引与验证脚本，未重新执行 Agent 建模。
