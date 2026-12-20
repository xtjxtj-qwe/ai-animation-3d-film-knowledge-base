# 历史归档与远端保护报告（ARCHIVE_PROTECTION_REPORT）

- 任务：`TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01`（WP-06/历史资产保护）
- 核验方式：`git ls-remote --heads origin` 实时读取远程 HEAD；`git show <ref>:<path>` 读取归档 blob 独立重算 SHA-256（不依赖本地检出 EOL）；`git ls-tree -r -l` 统计归档树；只读 Blender 打开 Stage25 `.blend` 后复算 SHA-256。
- 机器可读证据：`evidence/git_baseline.json`、`evidence/archive_protection.json`、`evidence/gap_audit.json`

## 1. 受保护远程引用核验（全部匹配任务书基线）

| 分支 | 任务书要求 SHA | 实际远程 HEAD（2026-12-20 实测） | 结果 |
|---|---|---|---:|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | **MATCH / 未修改** |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | `7d619ea0531f01777b3410d651f2c0c25429edde` | **MATCH / 未修改** |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | **MATCH / 未修改** |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | **MATCH / 未修改** |
| `audit/post-stage35-roadmap-fix-02` | `4f9c2f2a7c90e2bc3b22035a7d96f89070966357` | `4f9c2f2a7c90e2bc3b22035a7d96f89070966357` | **MATCH / 未修改** |
| `maintenance/project-storage-cleanup-01` | `ead265aae7d421bd09e68ffe1a27e14d0df9ce5d` | `ead265aae7d421bd09e68ffe1a27e14d0df9ce5d` | **MATCH / 本任务分支起点** |

补充核验：
- 本任务分支 `audit/stage36-preflight-asset-lock-01` 起始 SHA = `ead265aae7d421bd09e68ffe1a27e14d0df9ce5d`，与 `maintenance/project-storage-cleanup-01` 精确一致；未修改 `main` 或任何归档分支。
- 远程不存在 `stage36` / `bridge-production` / `bridge-foundation-04` 开发分支（`stage36_remote_branches_found=[]`）；本地仅有本任务审计分支，无 Stage36 开发分支。
- 未执行任何 force push、历史重写、分支删除、`git clean -fdx`、`git reset --hard`、`git gc --prune=now` 或 `git filter-repo`。
- `audit/post-stage35-roadmap-fix-02` 仍为独立审计分支，未合并进 `main`。

## 2. 归档关键资产 SHA-256 重算

> 说明：下表字节数/SHA-256 均为归档 Git blob 原始字节（`git show`）口径；已保存于 `evidence/archive_protection.json`。有预期值的条目全部 `MATCH`。

| 归档 | 文件（仓库相对路径） | 字节数 | 实际 SHA-256 | 与已知预期 |
|---|---|---:|---|---|
| Stage24 | `experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend` | 4,898,251 | `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649` | **MATCH** |
| Stage24 | `experiments/BridgeFoundation01/assets/stage24_model_dump.json` | 1,858,869 | `6a6d41e5fbba38ea837edeca290f1f43d1b51459b7958c4f3ae3b252526eede3` | 本轮计算记录 |
| Stage24 | `experiments/BridgeFoundation01/renders/stage24/stage24_validation_preview.mp4` | 1,095,850 | `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b` | 本轮计算记录 |
| Stage24 | `experiments/BridgeFoundation01/STAGE24_REPORT.md` | 19,627 | `8681a985e8cfc60e0bfb8e6b362a5765fb878dcbe37415ba3bb65e12c4ae7646` | 本轮计算记录 |
| Stage24 | `experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md` | 13,086 | `98c1e18b1b23a56e1ca184cc85b31301e374f3189a5d42b784fffc76d6c3efcb` | 本轮计算记录 |
| Stage25 | `experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend` | 12,645,437 | `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d` | **MATCH**（归档 + 工作区只读打开前后均一致） |
| Stage25 | `experiments/BridgeFoundation01/assets/stage25_model_dump.json`（归档 blob LF） | 4,880,395 | `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0` | 归档口径；工作区 CRLF 5,085,064 B `3c0f504f...` 与 FIX-02 记录一致（同 blob 不同 EOL，详见 §4） |
| Stage25 | `experiments/BridgeFoundation01/renders/stage25/stage25_anim_showcase.mp4` | 995,037 | `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c` | 本轮计算记录 |
| Stage25 | `experiments/BridgeFoundation01/STAGE25_REPORT.md` | 36,447 | `8b6760d9c4fd5ab85030658368364b528864aa4aa894fe7556c9a4bb802c80fe` | 本轮计算记录 |
| Stage25 | `experiments/Stage25OfficialArchive/STAGE25_OFFICIAL_ARCHIVE_REPORT.md` | 14,857 | `0350234e22c7465ca569604ed14620bd3a041fbc8c473c07bb9d5c15f03c40cc` | 本轮计算记录 |
| Stage35 | `experiments/TerrainFoundation10/outputs/wp06/stage35_lesson_full_45s.mp4` | 6,189,090 | `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191` | **MATCH**；ffprobe 1350 帧/45.0 s，完整解码 exit 0 |
| Stage35 | `experiments/TerrainFoundation10/outputs/wp06/stage35_lesson_proxy_45s.mp4` | 1,176,854 | `0eba542ff39f5ac472b47cd4302e280bff84968d703f192cd844ae544d6c3206` | **MATCH** |
| Stage35 | `experiments/TerrainFoundation10/visualization/remotion/public/stage35_cinematic_3d.mp4` | 2,966,537 | `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73` | **MATCH** |
| Stage35 | `experiments/TerrainFoundation10/outputs/wp05/stage35_stage32.blend` | 1,683,430 | `7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19` | **MATCH** |
| Stage35 | `experiments/TerrainFoundation10/outputs/wp05/cycles_stage32_frame00.png` | 745,097 | `2841f6157b52dc85c86a9150ce8708280ba96feddbd3a998cc735c6b7489bc4b` | **MATCH** |
| Stage35 | `experiments/TerrainFoundation10/outputs/wp05/cycles_stage32_frame06.png` | 812,089 | `6cc16fcdc4da309049fc5dc3ac9c95454956eaa6cb5a66b2225922c55e57d4ae` | **MATCH** |
| Stage35 | `experiments/TerrainFoundation10/visualization/threejs/vendor/three.module.js` | 1,272,972 | `76dea8151bc9352aef3528b4262e249b2604f62543828328db978d060d61a495` | 本轮计算记录（r160 MIT） |
| Stage35 | `experiments/TerrainFoundation10/outputs/wp07/verification_report.json` | 13,145 | `cf34ac8cd153f2cd31dffc4fa68ebf05ef44e2c0e78e505a37328ec1d18a786f` | 本轮计算记录 |
| Stage35 | `experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md` | 25,420 | `2734a111e18da4c1a0d0113f564a200d6bf709642ec95495bb4567f92a56a5d7` | 本轮计算记录 |

归档树规模（`git ls-tree -r -l`，只读统计，不是磁盘工作区实际占用）：
- Stage24 `experiments/BridgeFoundation01`：236 文件 / 24,372,510 B
- Stage25 `experiments/BridgeFoundation01`：309 文件 / 46,160,317 B
- Stage35 `experiments/TerrainFoundation10`：430 文件 / 71,170,516 B

## 3. 历史资产保护执行情况

| 保护对象 | 本任务动作 | 是否修改 |
|---|---|---:|
| Stage24 正式归档分支/报告/模型/Manifest | 仅 `git ls-remote`、`git show` 只读校验 | **否** |
| Stage25 正式归档分支/报告/模型/视频/测试数据 | 仅只读校验；根工作区 `.blend` 只读 Blender 打开，前后 SHA 不变 | **否** |
| Stage35 正式归档分支/报告/视频/PNG/blend | 仅只读校验；成片仅 FFmpeg 只读完整解码 | **否** |
| `main` | 未切换、未提交、未推送；远程 SHA 未变 | **否** |
| GAP 清单 | 未改 `00_Overview/GAPS.md`；未关闭/合并/重编号/删历史 GAP | **否** |
| 历史审计报告（FIX-01/FIX-02 等） | 未修改原文；只在本次报告中记录其历史状态与当前事实差异 | **否** |
| 全局索引/路线文档 | 未修改；过期冲突仅在 `STAGE36_PREFLIGHT_REPORT.md` / `evidence/status_conflicts.json` 记录 | **否** |
| 根工作区用户改动/未跟踪文件 | 未 stage、未提交、未删除；保持任务开始时状态 | **否** |

## 4. 历史引用口径说明（非保护失败，需审核知悉）

1. **Stage24 最终 HEAD 引用滞后**：Stage24 内部归档报告/Manifest 仍把 `64695f2ce0a5394559efaeb89d3544ab83136` 记为最终 HEAD；该约束来自提交不能自引用自身 SHA。当前远程 HEAD `7d619ea0531f01777b3410d651f2c0c25429edde` 是其后的普通前向同步提交（`archive(stage24): sync final archive evidence and workspace storage policy`，父 `64695f2...`）。归档分支 SHA 与任务书一致，本任务未改写历史或标签。
2. **Stage25 `stage25_model_dump.json` 字节口径**：归档 blob 原始字节 4,880,395 B / SHA `46671bca...`；项目根工作区 CRLF 检出 5,085,064 B / SHA `3c0f504f...`（FIX-02 记录值）。两者对应同一 Git blob（文本 EOL 转换），本报告/台账分别记录，未混合比较。
3. **Stage35/Stage24/25 历史报告中的旧状态文字**：如 FIX-02 报告仍写 Stage24 `REVIEW_STATUS_UNVERIFIED`、Stage25 开发待审核，以及全局索引/路线文档仍保留 Stage24/25 开发中行，均为历史时点记录；本任务不改历史原文，以归档分支当前 SHA + 正式归档报告判定当前状态。具体扫描行号见 `evidence/status_conflicts.json`。
4. **Stage25 归档报告历史正文提及 Stage24 未核实**：因 Stage25 归档时间早于 Stage24 后续独立审核/归档，属历史滞后，不是当前状态否定。

## 5. 结论

- 受保护远程分支全部与任务书基线一致；`main`、Stage24/25/35 正式归档未被本任务修改。
- 被检查的关键归档资产 SHA-256 与已知预期全部匹配；Stage35 成片完整解码、Stage25 `.blend` 只读打开均不改变归档资产。
- GAP 总数/状态未变化；未创建 Stage36 开发分支/资产。
- **历史保护门槛 G6：MET**（证据：`evidence/git_baseline.json`、`evidence/archive_protection.json`、`evidence/gap_audit.json`）。