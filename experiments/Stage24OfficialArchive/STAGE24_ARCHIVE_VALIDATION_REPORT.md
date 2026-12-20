# Stage 24 归档回归验证报告

- 任务：`TASK-STAGE24-OFFICIAL-ARCHIVE-01`
- 日期：2026-12-20（Asia/Shanghai）
- 归档分支：`archive/stage24-bridge-foundation-01`
- 归档起点：`3c21fccb8b9d364ef7ec46d9d0502424f729b111`
- 验证方式：在独立 worktree `E:\stage24-archive01-wt` 的暂存索引上执行只读脚本 `experiments/Stage24OfficialArchive/scripts/collect_archive_evidence.mjs`；不写入 Stage 24 原始 `validation/`、`logs/` 或模型/渲染资产。

## 1. 实际执行与结果

| 项 | 内容 |
|----|------|
| 命令 | `node experiments/Stage24OfficialArchive/scripts/collect_archive_evidence.mjs`（阶段 1 使用 `--allow-pending`，第二阶段使用严格模式） |
| 阶段 1 实际运行 | 2026-12-20T04:25:30.2907404Z ～ 2026-12-20T04:26:34.6473542Z，退出码 0；结果 **27/27 PASS，0 FAIL** |
| 阶段 2 严格复跑 | 在提交第一阶段归档提交 `ebe4d408d339a29fbe5749613dafdecf2e9ce7c3` 并回填正式归档提交 SHA 后，于 2026-12-20T04:30:55.049Z ～ 2026-12-20T04:31:14.607Z 以严格模式（不允许 PENDING 占位）重新运行，退出码 0，**27/27 PASS，0 FAIL**；确认 R02 首提交父提交为 `3c21fcc…`、D04 无占位残留 |
| 中间脚本调试披露 | 脚本自身首次运行因 `in` 用于字符串报错（退出码 1），第二次因 GAP 总行数硬编码断言错误失败（退出码 1）；仅修正归档审核脚本后第三次运行 27/27 PASS。未修改任何 Stage 24 原始资产；完整记录见 `evidence/archive_commands_and_exit_codes.json`。 |
| 机器可读结果 | `experiments/Stage24OfficialArchive/evidence/archive_regression_checks.json` |
| 环境 | Windows 10.0.19045、PowerShell 7.6.4、Git 2.56.0.windows.3、Node.js v22.23.2 |

## 2. 检查范围与结果

| 编号组 | 检查内容 | 结果 |
|--------|----------|------|
| R01–R02 | 当前分支为 `archive/stage24-bridge-foundation-01`；是 `3c21fcc…` 的后代；归档提交链首提交父提交为 `3c21fcc…` | PASS（阶段 1 尚无提交时按“待首提交验证”通过；阶段 2 重新验证） |
| B01–B08 | 远程 dev/审核/main/Stage25/Stage35/Stage23/状态核实基线全匹配；无 Stage36 分支 | PASS |
| P01–P02 | 相对被审核 SHA `7af74da…` 的 diff 仅限白名单：3 个状态文档、独立审核目录（新增到归档分支）、状态核实目录、本次归档目录；不存在其他 Stage24 原始文件修改 | PASS |
| P03–P04 | 独立审核 Manifest 登记的 59 文件在归档树中字节数、SHA-256 全部一致；Manifest 自身 17,493 B / `3ac71494…df5325` 一致 | PASS |
| S01–S02 | 从 `91135816…` 导入的 3 份历史状态核实文件 blob 完全一致（未覆盖原报告）；新补充记录存在并写明历史状态、新审核依据、归档状态与限制 | PASS |
| D01–D02 | 总索引来源 `0deb0e1…` 中 64 行非 Stage24 内容逐行原样保留；Stage25 顶栏子句原文保留；Stage24 状态定点更新并保留历史无证据事实与 2026-12-20 首次可追溯审核说明 | PASS |
| D03–D05 | 两份 Stage24 入口 README 记录审核结论、被审核 SHA、审核 HEAD、审核报告、归档分支、归档报告、真实性等级；无 PENDING（阶段 2 强制）；F-01～F-05 / GAP / 真实性限制保留 | PASS |
| D06–D07 | 原始 `validation/stage24_document_check_report.json` 仍为 62/62 且未被覆盖；`STAGE24_REPORT.md` 未被修改 | PASS |
| G01–G03 | `00_Overview/GAPS.md` blob 在开发 SHA、审核 HEAD、归档暂存区完全一致（`71993a914cbf7a26a82aa840672578739528acc1`）；全部 173 条 GAP 状态映射与开发基线逐项一致；GAP-166～173 全部 OPEN；`STAGE24_GAPS.md` 未修改且 GAP-166～173 OPEN | PASS |
| T01 | 新增/修订文档未把 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 宣称为已达成，仅出现在禁止/限制语境 | PASS |

## 3. 未在本轮重跑的项目与理由（不冒充 PASS）

- 未在归档 worktree 执行 `tests/stage24_check_documents.mjs`：该脚本会覆写 Stage 24 原始受保护文件 `validation/stage24_document_check_report.json` 与 `logs/stage24_document_check.log`，违反归档任务不得修改 Stage24 原始资产的规则；改用只读检查确认原始 62/62 报告未被覆盖，并对修订后的入口文档、总索引、补充记录做状态一致性与链接/引用检查。
- 模型结构/Node/负向/变体/哈希/SVG/Blender/浏览器/视频等完整测试：已在独立审核任务 `TASK-STAGE24-INDEPENDENT-REVIEW-01` 从被审核 SHA 复跑并留证（`experiments/Stage24IndependentReview01/`）；本次归档任务按 WP-04 执行“必要的文档、保护和证据一致性检查”，未复制审核期数字冒充本轮新测试，也不把未运行项记为 PASS。
- 历史文档中开发期检查入口仍然保留但其中针对“开发完成/待独立审核”的断言属于开发期证据，不在归档任务中改写或重跑。

## 4. 证据一致性结论

- 独立审核资产完整：59 文件 + Manifest 均匹配。
- 原始 Stage 24 资产未被修改：相对被审核 SHA 仅白名单状态文档与归档/审核/核实目录有差异。
- 状态一致：入口 README、总索引、状态核实补充记录、归档报告对审核结论、被审核 SHA、审核 HEAD、归档分支与归档提交 SHA 的描述一致；不存在未回填占位（阶段 2 后）。
- 结论：WP-04 回归验证通过；归档最终状态 `ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`。

## 5. 归档后证据修正复核（TASK-STAGE24-ARCHIVE-FIX-01）

- 本次修正任务不回填任何提交自身的 SHA；第一阶段归档内容提交 `ebe4d408d339a29fbe5749613dafdecf2e9ce7c3` 与最终化前置提交/归档分支远程 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136` 分开记录。
- 远程归档分支 HEAD 的实际读取时间、读取方法、完整 40 位 SHA 与分支名见 `experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`。
- Manifest 登记文件实际字节/SHA-256 与记录值逐项重算（172 条，零不匹配；Manifest 自身排除并保留无法自引用计算说明），详见 `experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY_REPORT.md` 与 `STAGE24_MANIFEST_CONSISTENCY.json`。
- 修正后的 Stage24 状态文档均指向独立远程 HEAD 核验报告；本任务未重新运行 Stage24 模型/浏览器/Blender/视频测试，历史审核与归档测试结果保持原披露，不冒充本轮新结果。