# TASK-DOUBAO-WORK-01-FIX-02 最终验证报告

## 1. 任务与分支信息

| 项目 | 值 |
|---|---|
| 任务 | `TASK-DOUBAO-WORK-01-FIX-02`：最终证据索引一致性与提交后验证记录 |
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 分支 | `tools/doubao-work-foundation-01`（未新建分支） |
| FIX-02 基线（FIX-01 最终提交） | `327d8febd98ba65d5ff0c0144cdd562ae0c35d91` |
| FIX-02 修复提交（本报告主要验证目标） | `5f1342899e12156fbb76e71b8eb54dafffd97cdf` |
| 受保护 `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改） |
| 修改范围 | 仅 `tools/DoubaoWorkFoundation01/` |

## 2. FIX-01 索引不一致的根因

FIX-01 提交 `327d8febd98ba65d5ff0c0144cdd562ae0c35d91` 中，`evidence/EVIDENCE_INDEX.md` 对以下 4 个日志记录的是工作区字节（CRLF / mixed 换行）的大小和 SHA256；而仓库启用 `core.autocrlf=true`，Git 提交时将文本规范化为 LF 后存储为 blob。因此最终提交中的索引与提交后的实际文件（Git blob / 干净检出 LF 文件）不一致：

| 文件 | FIX-01 索引值（CRLF/mixed 工作区） | FIX-02 重算值（LF，与提交 blob 一致） |
|---|---|---|
| `evidence/client/client_probe.log` | 1680 B / `b6586823fa79716a10f0ffc514185d5e49cfc628530058188a9b11247f58ce05` | 1664 B / `a4725d196926e704e92314b8e7dd7bff98133b20088c4d9eea37b18ddd145da2` |
| `evidence/environment/environment_probe.log` | 2626 B / `e77862601deadd5263810da5e0e77c75e5861a58e13f2030af5d533fba2a593e` | 2589 B / `4d3257ec107388db0b7ed28e5c10889ed3330bb82ad9c3f17d10804fedc0fd91` |
| `evidence/minimal_tests/minimal_tests.log` | 993 B / `79c0a0128bca58d0f192e155bcc56507aa8cb05d883e95d5a9cc6e138f826360` | 978 B / `31822d3c1c929119f4d6a851c9bf483dbfbfe53786801e65a42b80c826192d62` |
| `logs/foundation01_probes.log` | 6442 B / `1d34f2340e5c70fed2e79dbf491c989c8b423090d23af85154da18b393dac618` | 6351 B / `08cf3f9f1a6daf22067a1c61bcb1393b7df8b4dac0d5cbe9ef8b458ba206766b` |

技术内容、版本号、退出码、测试结果与几何数据均未修改；仅是上述 4 个日志在 Git 规范化为 LF 后的字节统计与 SHA256 重新计算。

## 3. 修复内容

1. **FIX-02-01 重新生成完整索引**
   - 将上述 4 个日志统一为 LF（内容与 Git 已提交的 LF blob 一致），随后执行 `node scripts/build_evidence_index.mjs` 重新计算 `evidence/` 与 `logs/` 下全部 23 项文件。
   - 新增 `tools/DoubaoWorkFoundation01/.gitattributes`，设置 `* -text` 保留原始字节，避免后续检出时再次发生 CRLF 转换导致索引失真；这是任务目录内的本地属性配置。
   - 重建后的索引 23 项覆盖全部证据与日志文件，不包含索引自身；路径保持为任务目录相对路径，并保留 `REDACTED_FOR_PRIVACY` 隐私说明。

2. **FIX-02-02 独立索引校验**
   - 新增 `scripts/verify_evidence_index.mjs`：逐项检查文件存在、实际字节数、重新计算 SHA256、比较索引值；同时校验 23 项覆盖、无自引用、无重复、无越界相对路径，输出 `TOTAL`、`PASS`、`FAIL`、`FAILED_FILES` 与 `RESULT`，失败时返回非零退出码。

3. **FIX-02-03 自动验证增强**
   - 更新 `scripts/validate_doubao_work_foundation_01.mjs`：
     - 增加 FIX-02 基线 `327d8febd98ba65d5ff0c0144cdd562ae0c35d91` 的祖先关系与目录范围检查；
     - 调用 `verify_evidence_index.mjs` 将证据索引逐项一致性纳入自动验证；
     - 检查证据索引无自引用、无绝对路径；
     - 强化 `DWF01-GAP-01～06` 六个标题与状态字段均保留的校验；
     - 在验证日志中明确记录 `validation_mode`（写入模式为提交前日志，`--no-write` 为提交后复核），并记录 `fix02_baseline`。

## 4. 提交前验证日志（与最终提交后复核的区分）

- 文件：`logs/foundation01_validation.log`
- 生成方式：**提交前写入模式** `node scripts/validate_doubao_work_foundation_01.mjs`
- `generated_at_utc`：`2026-12-17T19:18:05.808Z`（Asia/Shanghai 2026-12-18 03:18:05）
- 写入日志时的 `head_current`：`327d8febd98ba65d5ff0c0144cdd562ae0c35d91`（这是 FIX-02 提交前的 HEAD，不是修复提交本身）
- 结果：`84/84 PASS, 0 FAIL`
- 该日志写入后再次执行 `node scripts/build_evidence_index.mjs`，所以上方日志在索引中的大小/SHA256 对应最终提交内容。

> 说明：`logs/foundation01_validation.log` 是提交前验证日志；下文第 5 节是修复提交 `5f1342899e12156fbb76e71b8eb54dafffd97cdf` 上的提交后 `--no-write` 复核，未把旧 HEAD 日志当作最终提交验证日志。

## 5. 修复提交后的独立复核（目标：`5f1342899e12156fbb76e71b8eb54dafffd97cdf`）

- 验证时间：`2026-12-17T19:18:27Z`（Asia/Shanghai 2026-12-18 03:18:27）
- 当前 HEAD：`5f1342899e12156fbb76e71b8eb54dafffd97cdf`
- 工作区状态：干净（`tools/DoubaoWorkFoundation01/` 无未提交改动）

| 命令 | 退出码 | 实际结果 |
|---|---:|---|
| `node scripts/verify_evidence_index.mjs` | 0 | `TOTAL=23`、`PASS=23`、`FAIL=0`、`FAILED_FILES=none`、`RESULT=PASS` |
| `node scripts/validate_doubao_work_foundation_01.mjs --no-write` | 0 | `SUMMARY 84/84 PASS, 0 FAIL (no-write)` |
| 对 `HEAD` Git blob 逐项重算 SHA256 的附加检查（Node，`git show HEAD:...`） | 0 | `HEAD_ROWS=23 HEAD_BAD=0` |

## 6. 本报告自身提交后的复核

- 本报告 `FIX02_VALIDATION_REPORT.md` 作为后续独立文档提交，不位于 `evidence/` 或 `logs/` 索引范围，不改变 23 项证据索引、证据文件或验证脚本。
- 是否在报告自身提交后再次执行 `--no-write` 检查：**是**。报告提交后将在最终 HEAD 上再次执行 `node scripts/validate_doubao_work_foundation_01.mjs --no-write` 与 `node scripts/verify_evidence_index.mjs`，确认结果仍为 `84/84 PASS` 与 `23/23 PASS`；执行时间与退出码记录于本轮最终交付回复（`--no-write` 不写文件，因此不改变仓库状态）。
- 最终 HEAD 为包含本报告的提交；可通过 `git log --oneline -- tools/DoubaoWorkFoundation01/FIX02_VALIDATION_REPORT.md` 与 `git merge-base --is-ancestor 5f1342899e12156fbb76e71b8eb54dafffd97cdf HEAD` 追溯本报告指向的验证目标提交。

## 7. 保护与约束核对

- 未修改 `main`、`tools/ScultaFoundation01/`、`tools/ScultaFoundation02/`、Stage26～32 保护引用。
- 未关闭、删除或重编号 `DWF01-GAP-01～06`。
- 未安装 CLI、未扫码登录、未读取或写入凭据；未执行环境探测、MCP 探测、最小测试重跑、Agent 建模或 12/36 次实验；未归档任何任务。
- 隐私脱敏说明：本报告中的路径均为相对仓库或任务目录的路径；`REDACTED_FOR_PRIVACY` 占位路径不作为真实执行路径。