# Stage 24 正式归档证据账本

- 任务：`TASK-STAGE24-OFFICIAL-ARCHIVE-01`
- 日期：2026-12-20（Asia/Shanghai）
- 原则：区分原始开发资产、独立审核资产、本次状态修订文件、本次归档新增报告与证据；未将历史测试结果复制冒充本轮新测试；未验证项明确披露。

## 1. 归档报告与机器可读证据

| 证据路径 | 类别 | 证明内容 |
|----------|------|----------|
| `experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md` | 本次归档主报告 | 基线、WP-01～WP-07、限制、最终状态 `ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS` |
| `experiments/Stage24OfficialArchive/evidence/archive_regression_checks.json` | 本次归档回归结果（实际运行） | 27 项只读检查：R01–R02、B01–B08、P01–P04、S01–S02、D01–D07、G01–G03、T01；含远程 refs、diff 白名单、审核 Manifest 59/59 复核、总索引来源行保留、GAP 状态映射 |
| `experiments/Stage24OfficialArchive/evidence/archive_commands_and_exit_codes.json` | 本次归档命令记录 | 实际命令、开始/结束时间、退出码、环境版本；含脚本两处自身调试失败记录及最终成功记录 |
| `experiments/Stage24OfficialArchive/evidence/archive_remote_refs_pre_push.txt` | 归档前远程快照 | 推送前 `git ls-remote --heads origin` 原始输出（main、Stage23/24/25/35 分支、审核/状态核实分支、无 archive/stage24 与 Stage36） |
| `experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json` | 归档 Manifest | 四类资产逐文件相对路径、字节数、SHA-256、类别、所属阶段、归档来源、归档版本、生成时间、哈希计算方式；Manifest 自身外部计算 |
| `experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_VALIDATION_REPORT.md` | 验证报告 | WP-04 检查摘要、未在归档 worktree 重跑项目及理由（避免覆写受保护原始 validation/logs） |
| `experiments/Stage24OfficialArchive/STAGE24_GIT_AND_PROTECTION_AUDIT.md` | Git 与保护审计 | 分支从审核 HEAD 派生、远程基线、保护表、历史索引/状态核实文件导入来源 |
| `experiments/Stage24OfficialArchive/STAGE24_GAP_PRESERVATION_REPORT.md` | GAP 保护报告 | `00_Overview/GAPS.md` blob 未变；173 条状态映射一致（OPEN 166 / CLOSED 7）；GAP-166～173 OPEN |
| `experiments/Stage24OfficialArchive/STAGE24_STATUS_HISTORY.md` | 状态历史 | 无证据“审核通过”→`REVIEW_STATUS_UNVERIFIED`→2026-12-20 首次可追溯独立审核→正式归档；不追认历史日期 |
| `experiments/Stage24OfficialArchive/scripts/collect_archive_evidence.mjs` | 可复现脚本 | 只读归档回归检查，不写入 Stage24 原始 validation/logs |
| `experiments/Stage24OfficialArchive/scripts/generate_archive_manifest.mjs` | 可复现脚本 | 按 staged Git blob 生成四类资产 Manifest |

## 2. 状态修订文件与文献依据

| 文件 | 修订动作 | 依据 |
|------|----------|------|
| `experiments/BridgeFoundation01/README.md` | 仅状态描述修订 | WP-02 第 1 项；指向独立审核报告并记录被审核 SHA、审核 HEAD、归档分支与归档提交 SHA |
| `experiments/BridgeFoundation01/knowledge/stage24/README.md` | 仅状态描述修订 | 同上，Stage24 知识入口状态一致 |
| `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` | 从 Stage25 归档树 `0deb0e1…` 引入并仅定点修订 Stage24 状态 | WP-02 第 2 项；64 行非 Stage24 原文逐行保留；第 8 节记录历史无证据事实与首次可追溯审核 |
| `experiments/Stage24StatusVerification/README.md` 等 3 文件 | 从 `91135816…` 原样导入，不覆盖 | WP-02 第 3 项；blob 与来源提交完全一致（S01） |
| `experiments/Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md` | 新增补充记录 | WP-02 第 3 项；写明先前 `REVIEW_STATUS_UNVERIFIED`、新审核证据、审核结论与归档结果 |

## 3. 上游依据（只读引用，未修改）

- 独立审核主报告与 Manifest：`experiments/Stage24IndependentReview01/STAGE24_INDEPENDENT_REVIEW_REPORT.md`、`STAGE24_REVIEW_MANIFEST.json`（59 文件重算一致；Manifest 自身 `17,493 B` / `3ac71494f7f7899e9ef8b4ecab333e28c60ba22b972d18e939174094f8df5325`）。
- 独立审核复跑原始结果：`experiments/Stage24IndependentReview01/evidence/logs/`、`evidence/results/`（审核期实际复跑，非本次归档新跑）。
- 原始 Stage24 开发证据：`experiments/BridgeFoundation01/validation/stage24_*.json`、`logs/stage24_*.log` 等（相对被审核 SHA 未修改）。

## 4. 真实性边界与未做事项

- 本轮未重新执行模型/Node/负向/变体/哈希/SVG/Blender/浏览器/视频测试；这些在独立审核任务已复跑并留证；本次归档执行 WP-04 必要文档、保护、证据一致性只读检查（27/27 PASS）。
- 未在归档 worktree 执行会写入原始 `validation/`、`logs/` 的 `tests/stage24_check_documents.mjs`（保护原始资产）；该报告原值 62/62 未被覆盖。
- 未执行修复 F-01～F-05，未关闭 GAP，未创建 Stage36 分支/归档，未修改 main 或 Stage23/25/35 归档。
- `NOT_RUN` / `NOT_TESTED` / `NOT_APPLICABLE` 未改写为 PASS；未宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。