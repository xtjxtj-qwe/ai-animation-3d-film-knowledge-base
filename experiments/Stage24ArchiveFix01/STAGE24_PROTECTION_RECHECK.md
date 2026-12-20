# Stage24 归档保护复核报告（WP-A03）

- 任务：`TASK-STAGE24-ARCHIVE-FIX-01`
- 修正分支：`fix/stage24-archive-fix-01`，基于归档远程 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136`
- 远程读取时间（UTC）：`2026-12-20T04:46:22.0735680Z`（`git ls-remote --heads origin`，原始输出见 `evidence/remote_heads_refresh.txt`）
- 机器可读复核证据：`experiments/Stage24ArchiveFix01/evidence/protection_recheck.json`

## 1. 受保护远程 SHA 复核

| 引用/分支 | 预期 SHA | 实际读取 SHA | 结果 |
| --- | --- | --- | --- |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 一致 |
| `archive/stage25-bridge-foundation-01` (Stage25 归档) | `0deb0e13a17fe498653f23408901c6418c5f27a3` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 一致 |
| `archive/stage35-ero-07` (Stage35 归档) | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 一致 |
| `learning/bridge-foundation-01` (Stage23 基线/归档状态) | `5429362daebf063a882e64a8dc5763cfd698e835` | `5429362daebf063a882e64a8dc5763cfd698e835` | 一致 |
| `learning/bridge-foundation-02` (Stage24 被审核开发分支) | `7af74da443627712e10b94d992b08f886a38a01f` | `7af74da443627712e10b94d992b08f886a38a01f` | 一致 |
| `audit/stage24-independent-review-01` (独立审核分支) | `3c21fccb8b9d364ef7ec46d9d0502424f729b111` | `3c21fccb8b9d364ef7ec46d9d0502424f729b111` | 一致 |
| `audit/stage24-status-verification-01` (状态核实) | `91135816a9c46475521b7c9d4c33eec468550478` | `91135816a9c46475521b7c9d4c33eec468550478` | 一致 |
| `archive/stage24-bridge-foundation-01` (本次证据修正对象，保持不动) | `64695f2ce0a5394559ef5afaeb89d3544ab83136` | `64695f2ce0a5394559ef5afaeb89d3544ab83136` | 一致 |
| `learning/bridge-foundation-03` (Stage24 后续学习分支，仅记录未改) | `03b745f1b84bd53221c5451332bc27abe4ed5219` | `03b745f1b84bd53221c5451332bc27abe4ed5219` | 一致 |

- 远程引用中不存在 `stage36` 相关分支（`no_stage36_remote_branch=true`）；本修正任务未创建 Stage36 分支或任何未授权学习阶段分支。
- 修正分支从远程归档 HEAD `64695f2...` 建立，父链含 `3c21fcc...`（审核）→ `ebe4d40...`（归档内容）→ `64695f2...`（最终化），保留开发分支与审核分支。

## 2. Stage24 原始资产与独立审核证据保护

以归档HEAD上的旧 Manifest（`git show 64695f2...:experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json`）为基准逐项读取当前 Git 索引 blob 字节与 SHA-256：

| 资产组 | 数量 | 字节数/SHA-256 不匹配 | 是否出现在本次变更路径 | 结果 |
| --- | ---: | ---: | --- | --- |
| Stage24 原始课程/模型/参数/测试/渲染资产（`stage24_original_course_assets`） | 93 | 0 | 否 | 未修改，保持与原归档一致 |
| Stage24 独立审核资产（`stage24_independent_review_assets`） | 60 | 0 | 否 | 未修改，审核报告/全部证据仍完整 |
| Stage24 开发分支 `learning/bridge-foundation-02` | - | - | 远程 SHA 未变 | `7af74da...` 保持不变 |
| Stage24 独立审核分支 `audit/stage24-independent-review-01` | - | - | 远程 SHA 未变 | `3c21fcc...` 保持不变 |

- 本次变更仅限授权的 8 份状态/报告文档（总索引、两份 Stage24 README、状态核实补充、归档 README/验证报告/Git 保护审计/官方归档报告）、Manifest 更新、新增 `experiments/Stage24ArchiveFix01/` 修正证据与 `00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md`；未修改 Stage24 原始模型、参数、课程、Blender 文件、视频、SVG、测试/验证原始资产，亦未修改 F-01～F-05。
- Stage23/Stage25/Stage35 历史归档路径未出现在本次变更中；对应远程分支 SHA 保持上表基线。

## 3. GAP 保护复核

| 检查项 | 实测结果 |
| --- | --- |
| `00_Overview/GAPS.md` 与归档 HEAD 的 Git blob 对比 | 相同（`head_blob_sha1 == archive_base_blob_sha1 == 71993a914cbf7a26a82aa840672578739528acc1`；详见 `evidence/protection_recheck.json`） |
| GAP-166～GAP-173 状态 | 逐条解析均为 **OPEN**（8/8） |
| 其他历史 GAP | 文件未改动，保持原状态；全局统计 OPEN=166 / CLOSED=7，无关闭、合并、重编号 |
| 修复 F-01～F-05 / 物理真实性宣称 | 未修复、未修改原披露；未宣称 `PHYSICS_VALIDATED` 或 `ENGINEERING_VALIDATED`；未将 `NOT_RUN`/`NOT_TESTED`/`NOT_APPLICABLE` 改为 PASS |

## 4. 结论

所有基线保护检查通过（`protection_recheck.json` 中 `all_protection_checks_passed=true`）：`main` 未修改，Stage23/Stage25/Stage35 历史归档未变，Stage24 原始课程与独立审核证据完整未变，GAP 全部保持原状态，未启动 Stage36。详细逐路径变更列表与机器可读校验见 `evidence/protection_recheck.json`。