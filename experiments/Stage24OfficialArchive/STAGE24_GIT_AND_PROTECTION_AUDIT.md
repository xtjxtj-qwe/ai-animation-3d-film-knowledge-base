# Stage 24 归档 Git 与保护审计

- 任务：`TASK-STAGE24-OFFICIAL-ARCHIVE-01`
- 日期：2026-12-20（Asia/Shanghai）
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 归档分支：`archive/stage24-bridge-foundation-01`
- 归档起点：`3c21fccb8b9d364ef7ec46d9d0502424f729b111`（独立审核 HEAD）
- 被审核 SHA：`7af74da443627712e10b94d992b08f886a38a01f`

## 1. Git 分支与派生链

- 新建 worktree（历史归档任务）：`E:\stage24-archive01-wt`，命令 `git worktree add -b archive/stage24-bridge-foundation-01 E:\stage24-archive01-wt 3c21fccb8b9d364ef7ec46d9d0502424f729b111`（该 E 盘临时 worktree 已由后续修正任务 `TASK-STAGE24-ARCHIVE-FIX-01` 按新工作区规则清查并安全清理；修正任务本身的工作位于项目所在 G 盘）。
- 归档分支首提交的父提交为 `3c21fccb8b9d364ef7ec46d9d0502424f729b111`（R02 验证），不是开发分支 HEAD 或 `main`。
- 开发分支 `learning/bridge-foundation-02` 与独立审核分支 `audit/stage24-independent-review-01` 保留，未修改。
- 推送方式：普通 `git push origin archive/stage24-bridge-foundation-01`，未强制推送。
- 两阶段提交：
  1. 第一阶段：归档内容、状态修订、归档报告/证据/脚本与初版 Manifest（提交信息 `archive(stage24): officially archive bridge foundation lessons`）。
  2. 第二阶段：回填正式归档内容提交 SHA、回归验证结果与更新 Manifest（仅元数据同步，不改原始资产）。
- 未创建 `learning/bridge-foundation-04`、未创建任何 Stage 36 分支。

## 2. 远程分支基线（归档前后）

| 分支 | 归档前/任务开始远程 SHA | 预期 | 结果 |
|------|--------------------------|------|------|
| `learning/bridge-foundation-02` | `7af74da443627712e10b94d992b08f886a38a01f` | 同左 | MATCH |
| `audit/stage24-independent-review-01` | `3c21fccb8b9d364ef7ec46d9d0502424f729b111` | 同左 | MATCH |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 同左 | MATCH |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 同左 | MATCH |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 同左 | MATCH |
| `learning/bridge-foundation-01`（Stage23） | `5429362daebf063a882e64a8dc5763cfd698e835` | 同左 | MATCH |
| `audit/stage24-status-verification-01` | `91135816a9c46475521b7c9d4c33eec468550478` | 同左 | MATCH |
| `archive/stage24-bridge-foundation-01` | 不存在 | 不存在 | MATCH |

归档后再次读取远程（`TASK-STAGE24-ARCHIVE-FIX-01` 于 2026-12-20 独立核验）：`main`、Stage23 分支、Stage25 归档、Stage35 归档、开发分支、审核分支与状态核实分支全部保持上述 SHA；`archive/stage24-bridge-foundation-01` 的远程实际 HEAD 为 `64695f2ce0a5394559ef5afaeb89d3544ab83136`（父子链：`3c21fcc…` → 第一阶段归档内容提交 `ebe4d40…` → 第二阶段元数据同步/最终化前置提交 `64695f2…`）；核验时间、读取方法与原始输出见 `experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`。

## 3. 保护检查表（路径/对象、前 SHA 或状态、后状态、核验方法）

| 保护项 | 归档前 | 归档后 | 核验方法 |
|--------|--------|--------|----------|
| Stage 24 原始课程/模型/参数/Blender/SVG/截图/视频/验证/日志 | 被审核 SHA `7af74da…` 树内容 | 相对 `7af74da…` 零非白名单 diff | `git diff --cached --name-status 7af74da…` 路径白名单（P01–P02）；独立审核 `protected_assets_audit.json` 43 项 blob 证据延续 |
| Stage 24 独立审核报告与证据 | `3c21fcc…` 下 60 文件（报告/README/脚本/evidence + Manifest） | 逐文件未改 | 审核 Manifest 59 文件逐字节/SHA-256 复核 0 不匹配；Manifest 自身 17,493 B / `3ac714…df5325`（P03–P04） |
| `experiments/BridgeFoundation01/README.md` | `3c21fcc…` 原 Stage24 开发状态 | 仅 WP-02 允许的状态修订 | 与 `7af74da` diff 仅该文件 M；内容检查 D03–D05 |
| `experiments/BridgeFoundation01/knowledge/stage24/README.md` | `3c21fcc…` 原开发状态 | 仅 WP-02 允许的状态修订 | 同上 |
| `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` | `3c21fcc…` 树不存在；来源 `0deb0e1…` blob `b4b0d9b07a73859b5e5320199377872fde45aa88` | 引入并仅定点修订 Stage24；修正任务最终值：blob `b26d85de4b218aefe1c4bfae947985028f562cea`，13,109 B，SHA-256 `5ac583cbf2525b8868d41a3596365aa673b764a1a836552b201a256d5a91a84c` | D01–D02：64 行非 Stage24 原文逐行保留；修正任务重算 blob/字节/SHA-256 并与 Manifest 登记值零不匹配（见 `Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY_REPORT.md`） |
| `experiments/Stage24StatusVerification/README.md` | `91135816…` blob `0af182c0746b9c2d2f415f84f755ca659042e6ac` | 导入后 blob 不变 | S01 `git rev-parse :path` = `91135816:path` |
| `.../STAGE24_EVIDENCE_LEDGER.md` | `91135816…` blob `123643c8b38f6637b9dc95b2691a25f4eb8399b1` | 不变 | S01 |
| `.../STAGE24_STATUS_VERIFICATION_REPORT.md` | `91135816…` blob `84300d20dfad4ea0169084e249884c7cffeba683` | 不变 | S01 |
| `.../STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md` | 不存在 | 新增补充记录 | S02 内容检查 |
| `00_Overview/GAPS.md` | `7af74da`/`3c21fcc` blob `71993a914cbf7a26a82aa840672578739528acc1` | 不变 | G01 blob 相等；G02 逐项状态映射一致 |
| `experiments/BridgeFoundation01/STAGE24_REPORT.md` / `STAGE24_GAPS.md` | `7af74da` 原资产 | 不变 | D07/G03 及 diff 白名单 |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 不变 | 归档前后 `git ls-remote` 一致 |
| Stage 23 归档（`learning/bridge-foundation-01` + 归档资产） | `5429362daebf063a882e64a8dc5763cfd698e835` | 不变 | 远程分支 SHA 一致；归档 worktree 未写入 Stage23 资产，diff 白名单不含 Stage23 课程/模型/渲染/Blender |
| Stage 25 归档 `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 不变 | 远程分支 SHA 一致；未检出/写入该分支；归档树不包含 Stage25 目录 |
| Stage 35 归档 `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 不变 | 远程分支 SHA 一致；未检出/写入该分支；归档树不包含 Stage35 目录 |
| Stage 36 分支 | 不存在 | 不存在 | B08 远程无 `stage36` 匹配；本地无新分支 |

## 4. 历史文件引入来源说明（非原始 Stage 24 资产冒称）

- `BRDG_01_14_TOTAL_INDEX.md` 来源：`0deb0e13a17fe498653f23408901c6418c5f27a3`（Stage 25 归档树既有版本）；该文件在归档起点 `3c21fcc…` 不存在。
- `Stage24StatusVerification` 三份原文件来源：`91135816a9c46475521b7c9d4c33eec468550478`（状态核实分支）；归档起点不存在，原 blob 原样引入，未覆盖。
- 上述引入与新增补充记录均归类为“本次归档状态修订文件”，不归入“Stage24 原始课程资产”或“Stage24 独立审核资产”。

## 5. 提交与远程状态

- 归档内容提交 SHA（第一阶段）：`ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`
- 最终化前置提交 SHA（第二阶段元数据同步提交）：`64695f2ce0a5394559ef5afaeb89d3544ab83136`
- 最终归档分支远程 HEAD：`64695f2ce0a5394559ef5afaeb89d3544ab83136`（远程 `archive/stage24-bridge-foundation-01` 实际值；核验方法、读取时间与原始输出见 `experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`；修正分支 `fix/stage24-archive-fix-01` 自身提交 SHA 不自引用写入仓库文档）
- 归档后自检：从远程重新 `git ls-remote` 与 `git show <remote-head>:<path>` 验证；不修改 `main`，不启动 Stage36；修正任务的保护复核见 `experiments/Stage24ArchiveFix01/STAGE24_PROTECTION_RECHECK.md`。