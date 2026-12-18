# FIX01_REPORT — TASK-SCULTA-02-AGENT-EXEC-03-FIX-01 修改报告

## 基线核对

| 项 | 值 |
| --- | --- |
| 预期起始 HEAD | `ffbc4cda7152001b41766538a16daec6bcb95cf3` |
| 读取的远程 HEAD | `ffbc4cda7152001b41766538a16daec6bcb95cf3` |
| 读取的本地 HEAD | `ffbc4cda7152001b41766538a16daec6bcb95cf3` |
| 一致性 | 一致，未覆盖、未回退 |

## 修正内容

### FIX-01 证据索引完整性

- 修改 `scripts/gen_evidence_index.mjs`：
  - 显式定义排除规则：仅排除索引自身 `EVIDENCE_INDEX.md` 与动态验证输出 `evidence/validation_run.json`（后者含时间戳，每次验证重写，故排除以保持哈希稳定）。
  - 递归纳入任务目录内所有其他交付文件，**包含**此前遗漏的 `POST_COMMIT_VALIDATION.md` 及本次新增的脚本、报告文件。
  - 所有字节数与 SHA256 由脚本真实计算，无手工编造。
- 重新生成 `EVIDENCE_INDEX.md`：
  - 记录最终文件数量与总字节数。
  - 每项记录相对路径、字节数、SHA256。
  - 明确写出动态验证输出的排除规则。
  - 不再出现"声称覆盖全部文件却遗漏已提交文件"的情况（验证脚本 item 11 双向校验保证）。

### FIX-02 自动验证脚本加强

- 修改 `scripts/validate_agent_exec_03.mjs`：
  - **item 11 双向索引校验**：① 索引每项存在、字节数正确、SHA256 正确；② 无重复索引路径；③ 任务目录内所有应索引文件均已被索引（无遗漏）；④ 无索引之外的未登记交付文件（无幽灵条目）。排除规则与生成脚本一致。
  - **item 13 保护目录基于 Git 提交差异**：以基线 `46b66c1e58b73bec920f71b046e33089d86164b9..HEAD` 的 `git diff --name-only` 为依据，检查 main 分支、ScultaFoundation01、ScultaFoundation02 已验收文件、Stage26～Stage32、豆包专项均无本任务引入的变更；本任务目录自身允许修改；不再仅依赖工作区 `git status`。
  - **BLOCKED 语义保持不变**：会话/session_id/usage/GLB/Blender/Three.js 全部维持 `NOT_TESTED` / `UNAVAILABLE`；本次 FIX 验证通过不将 EXEC-03 改为端到端 PASS。

### FIX-03 验证记录修正

- `VALIDATION_REPORT.md`、`POST_COMMIT_VALIDATION.md` 明确区分三段验证：原交付提交 `482e035`、修正前 HEAD `ffbc4cd`、本次 FIX-01 完成后的验证。

## 未触碰事项（遵守第六节保护要求）

未启动 CodeBuddy Agent 会话；未重试沙箱权限；未绕过安全限制；未读取全局凭据；未重新登录；未修改 EXEC-02 / ScultaFoundation01 / 历史 GAP；未修改 main；未启动 12/36 次实验、Stage33 或归档。

## 验证结果

见 `VALIDATION_REPORT.md` 与 `POST_COMMIT_VALIDATION.md`；机器可读结果见 `evidence/validation_run.json`（动态文件，按排除规则不纳入索引）。
