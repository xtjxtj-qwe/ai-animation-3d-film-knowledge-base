# Stage24 Git 基线、隔离与保护审计（WP-01 / WP-06 / WP-07）

- 任务：`TASK-STAGE24-INDEPENDENT-REVIEW-01`
- 审核日期：2026-12-20（Asia/Shanghai）
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`（远程 `origin`）
- 审核分支：`audit/stage24-independent-review-01`，工作树 `E:\stage24-review01-wt`
- 独立测试工作树：`E:\stage24-review01-test-wt`（detached @ `7af74da443627712e10b94d992b08f886a38a01f`，仅执行测试，输出不提交）
- 结论：基线锁定与保护检查全部通过；未修改 `main`、Stage23 归档资产、Stage25 归档、Stage35 归档、Stage24 原始交付物、历史 GAP；未创建 Stage24 归档分支或 Stage36。

## 1. WP-01：开始前基线核验（远程）

审核开始前用 `git ls-remote --heads origin` 读取远程实际状态（`evidence/remote_refs_before_push.json`）：

| 引用 | 任务/保护基线期望 | 实际读取 | 结果 |
|------|-------------------|----------|------|
| `learning/bridge-foundation-02` | `7af74da443627712e10b94d992b08f886a38a01f` | `7af74da443627712e10b94d992b08f886a38a01f` | 精确匹配（被审核对象） |
| `learning/bridge-foundation-01` | `5429362daebf063a882e64a8dc5763cfd698e835` | `5429362daebf063a882e64a8dc5763cfd698e835` | 匹配（Stage23 归档/开发基线） |
| `audit/stage24-status-verification-01` | `91135816a9c46475521b7c9d4c33eec468550478` | `91135816a9c46475521b7c9d4c33eec468550478` | 匹配 |
| `archive/stage25-bridge-foundation-01` | 审核开始时读取远程实际值 | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 记录并作为保护基线锁定 |
| `archive/stage35-ero-07` | 审核开始时读取远程实际值 | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 记录并作为保护基线锁定 |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 匹配 |
| `audit/stage24-independent-review-01` | 本任务新建 | 审核前远程不存在 | 通过（无覆盖风险） |

- 审核工作树从精确 `7af74da…` 创建（`git worktree add -b audit/stage24-independent-review-01 E:\stage24-review01-wt 7af74da…`），初始 HEAD = `7af74da443627712e10b94d992b08f886a38a01f`，工作树干净；
- 测试工作树为独立 detached worktree `E:\stage24-review01-test-wt` @ `7af74da…`，运行前干净；测试后产生的 `validation/`、`logs/`、`drawings/`、`renders/`、`assets/` 重生成文件均为测试副产物，**不提交、不复制覆盖审核分支/原始资产**；
- 审核期间审核工作树除新增 `experiments/Stage24IndependentReview01/` 外，无任何被审核文件改动（`evidence/git_review_state.json`、`evidence/protected_assets_audit.json`）；
- 审核工具与版本见 `evidence/environment.json` 及主报告/测试报告。

## 2. 目标分支提交链与基线差异

`5429362d..7af74da` 的提交序列（`evidence/git_review_state.json`）：

1. `9cf923338cca835767c689a24f9ecd110529255b` feat(bridge): add stage 24 bridge foundation models and component library
2. `aa1937269ec7dda0e95bc5bd1ab7bbc648e703de` test(bridge): validate stage 24 bridge foundation
3. `ae4cbce2835aec95177e7bd6df31f78db8f1e6a9` docs(bridge): add stage 24 lessons and knowledge base
4. `6d49347dc324f08e8be3f3b118b91b2b34ecd870` docs(bridge): archive stage 24 learning materials
5. `7af74da443627712e10b94d992b08f886a38a01f` docs(bridge): record stage 24 commit evidence and final verification

`git diff --name-status 5429362d..7af74da` 统计（`evidence/protection_diff_audit.json`）：

- 新增 A：**96** 个文件（均为 Stage24 新源码/配置/测试/资产/报告/知识文档及新增知识、渲染、图纸等）；
- 修改 M：**7** 个文件，全部为允许的索引/说明/测试文档：`00_Overview/CHANGELOG.md`、`00_Overview/GAPS.md`、`00_Overview/INDEX.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`experiments/BridgeFoundation01/CONVENTIONS.md`、`experiments/BridgeFoundation01/README.md`、`experiments/BridgeFoundation01/tests/README.md`；
- 删除 D：**0**；
- 允许清单之外的修改/删除：**无（`unexpected_modified_or_deleted_outside_allowed_docs = []`）**。

## 3. Stage23 历史归档保护检查

核验方法：以开发基线 `5429362daebf063a882e64a8dc5763cfd698e835` 为基准，逐文件比较基线树与目标树 `7af74da…` 的 Git blob SHA-1；并独立重新构建 Stage23 模型核对五场景 standard/wide 哈希（`evidence/stage23_protected_hashes.json`、`evidence/stage23_hash_check.txt`）。

- 基线树 `experiments/BridgeFoundation01` 下排除了 Stage24 新文件和允许修改的 `tests/README.md` 后共 **138** 个 Stage23 既有文件；
- 其中 **136/138 个 blob SHA-1 完全不变**；仅 2 个变化：`experiments/BridgeFoundation01/CONVENTIONS.md`（`d229cda1…` → `8bb312d2…`）与 `experiments/BridgeFoundation01/README.md`（`54909516…` → `ec99df7a…`），均为 Stage24 阶段新增索引说明的文档更新（与 `STAGE24_REPORT.md` §9.2 所述 7 个允许修改文档一致），不涉及 Stage23 源码、模型参数、验证逻辑、资产、课程或历史报告；
- `src/core/model.js` 等 Stage23 模型/参数、`assets/model_dump.json`、`assets/BRIDGE01_bridge_library.blend`、旧 SVG、旧视频/关键帧、旧截图、旧 validation JSON、旧 logs、BRDG-01～04 课程、Stage23 knowledge 文档均未被修改（`git diff --name-status 5429362d..7af74da` 在 Stage23 既有路径下无任何 M/D）；
- Stage23 五场景 standard/wide 独立重算哈希与 `STAGE24_REPORT.md` §9.2 / 归档基线一致：S `e89a586d`/`a4705e52`、C `48530166`/`2e804027`、H `306aaa89`/`4abcccbf`、A `b69145e7`/`2a91f500`、P `cefc40a3`/`405b7092`；H08 测试通过，确认 Stage24 构建未影响 Stage23 哈希。

### Stage23 代表性受保护路径前后 blob SHA-1（节选；全量 138 行见 JSON 证据）

| 文件路径 | 基线 `5429362d…` blob SHA-1（前） | 目标 `7af74da…` blob SHA-1（后） | 核验结论 |
|----------|-----------------------------------|----------------------------------|----------|
| `experiments/BridgeFoundation01/src/core/model.js` | 读取自 JSON 全量表，未变化 | 同左 | unchanged |
| `experiments/BridgeFoundation01/config/bridge_params.js` | 同上 | 同左 | unchanged |
| `experiments/BridgeFoundation01/assets/model_dump.json` | 同上 | 同左 | unchanged |
| `experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend` | 同上 | 同左 | unchanged |
| `experiments/BridgeFoundation01/renders/BRIDGE01_bridge_foundation_lesson.mp4` | 同上 | 同左 | unchanged |
| `experiments/BridgeFoundation01/lessons/BRDG-01.md`～`BRDG-04.md` | 同上 | 同左 | unchanged |
| `experiments/BridgeFoundation01/knowledge/01～08*.md` | 同上 | 同左 | unchanged |
| `experiments/BridgeFoundation01/validation/model_structure_checks.json` 等旧结果 | 同上 | 同左 | unchanged |
| `experiments/BridgeFoundation01/CONVENTIONS.md` | `d229cda1108de98846fd6bd934605b2e8f50bf39` | `8bb312d2e22ed59a89edbc6ee78a50f11cb12ed6` | 允许的文档更新 |
| `experiments/BridgeFoundation01/README.md` | `54909516f591e078cbeca0429f800cc162dc2705` | `ec99df7ab8eb3a8c04f670a4cd0b6edf1488aa50` | 允许的文档更新 |

> 说明：表中“同上”指该路径在 `evidence/stage23_protected_hashes.json` 的 `rows[]` 中可查到完整前后 blob SHA-1；全量 138 项逐行值为证，未在此手工重复粘贴以免与机器证据不一致。

## 4. 审核对象（Stage24）原始资产保护表

核验方法：在审核工作树中读取每个文件 Worktree SHA-256，同时计算 `git hash-object` 与目标提交 `7af74da…` 的 `git rev-parse HEAD:<path>` blob 比对；审核开始时与生成所有证据后均未写入这些路径。结果 `evidence/protected_assets_audit.json`：**43/43 全部匹配，`all_blob_match=true`**。

### 4.1 关键文件（文本/二进制资产）

| 文件路径（相对仓库根） | 字节数 | 审核工作树 SHA-256 | 目标 blob 匹配 |
|------------------------|--------|---------------------|----------------|
| `experiments/BridgeFoundation01/config/stage24_params.js` | 11,291 | `e3a894884b05f60943a0da1ec2c2acda42d47f4196e5bce526d05a29204f72db` | 是 |
| `experiments/BridgeFoundation01/assets/stage24_model_dump.json` | 1,932,300（CRLF 检出） | `a9d28d2ab87e4cb1c90497cd0c5e47dd52758e26dda0b97ccd352421bfc55ead` | 是 |
| `experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend` | 4,898,251 | `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649` | 是 |
| `experiments/BridgeFoundation01/renders/stage24/stage24_validation_preview.mp4` | 1,095,850 | `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b` | 是 |
| `experiments/BridgeFoundation01/STAGE24_REPORT.md` | 19,766 | `3146e075211640b86e4156417ab725aaab3edb7f267592c6fb28ffc404111f41` | 是 |
| `experiments/BridgeFoundation01/STAGE24_GAPS.md` | 8,057 | `249a04bee5f2f922dabe8a4d1cdc81d3dda710c004d114605368bcbbdf5e39b4` | 是 |
| 4 份 `lessons/BRDG-05～08_*.md` | 见 JSON | 4/4 完整 SHA-256 见 JSON | 4/4 是 |
| 16 张 `renders/stage24/views/*.png` | 见 JSON | 16/16 完整 SHA-256 见 JSON | 16/16 是 |
| 17 个 `drawings/stage24/*.svg` | 见 JSON | 17/17 完整 SHA-256 见 JSON | 17/17 是 |

**原始资产完整性边界**：未覆盖原始 `.blend`（保持 4,898,251 B / `0c10a2b6…0649`）、原始视频（保持 1,095,850 B / `67ed2cf1…4a14b`）、原始 16 张截图（16/16 哈希与 `E:\stage24-views-baseline.txt` 基线一致）、原始 SVG/课程/dump/报告；未修改 Stage24 任何源码/参数/测试/验证/日志。

## 5. Stage25、Stage35、main 与历史 GAP 保护

| 保护对象 | 基线/期望 | 本轮检查实际 | 结果 |
|----------|-----------|----------------|------|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 远程 `main` = `2e090561…615f`；本任务未切换/未提交 main | 未变 |
| Stage25 正式归档 `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 远程实测 = `0deb0e13…7a3`；未修改该分支/文件 | 未变 |
| Stage35 正式归档 `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 远程实测 = `0047d590…6fc0`；未修改 | 未变 |
| 历史 GAP 状态（`00_Overview/GAPS.md`） | 审批前基线 165 行全部 OPEN 且不变 | 目标 `7af74da…` 新增 GAP-166～173 全 OPEN；基线已有 165 个 GAP 状态 0 变化；对 Stage25/Stage35 归档比较历史 GAP 状态亦 0 变化 | 通过 |
| `STAGE24_GAPS.md` | GAP-166～173 全部 OPEN | 8/8 全 OPEN；目标→Stage25 归档该文件无 diff | 通过 |
| GAP 关闭/合并/重编号/新增修改 | 禁止 | 未发生；历史行内容/状态保留（`evidence/gap_audit.json`） | 通过 |
| Stage24 归档分支 | 禁止创建（本任务只审核） | 未创建；审核分支仅 `audit/stage24-independent-review-01` | 通过 |
| Stage36 开发分支/启动 | 禁止 | 未创建、未启动；仓库/远程无 Stage36 分支 | 通过 |

## 6. WP-07：Stage24 审核状态冲突调查

详细 JSON：`evidence/wp07_status_conflict_audit.json`。

1. **目标树文件存在性**：`experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` 在 `7af74da…` 树中**不存在**（`git ls-tree -r --name-only 7af74da…` 无此路径；`git ls-files` 目标树同样无）；该文件是后续 Stage25 开发/归档才出现的文件，目标提交的 Stage24 文档不存在对它的引用。
2. **目标树是否有无依据“Stage24 独立审核通过”表述**：`git grep` 与阅读 `STAGE24_REPORT.md`、`knowledge/stage24/*`、`lessons/BRDG-05～08`、`README.md`、`CONVENTIONS.md`、`tests/README.md` 确认 Stage24 状态统一为“开发完成 / 待独立审核”；`STAGE24_REPORT.md` 明确“待独立审核通过后再进入正式归档流程”，未发现 Stage24 独立审核通过声明；00_Overview 中的“独立审核”等历史表述属于更早阶段（Stage23 等）既有记录，不冒充 Stage24 审核结论。
3. **Stage25 归档树中的总索引**：`archive/stage25-bridge-foundation-01`（`0deb0e13…`）中 `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` 存在，其中 Stage24 状态为 `REVIEW_STATUS_UNVERIFIED` 并引用 `audit/stage24-status-verification-01` 状态核实；这与此前“未独立审核”的事实一致，本次未修改该文件。
4. **处理建议（不修改文件、不追认历史）**：
   - 本次审核结论为 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，**被审核 SHA `7af74da443627712e10b94d992b08f886a38a01f` 具备归档资格**；
   - 若用户后续单独授权 Stage24 正式归档，应在该归档任务中以本报告（`experiments/Stage24IndependentReview01/STAGE24_INDEPENDENT_REVIEW_REPORT.md`）和被审核 SHA `7af74da…` 作为状态依据，在归档提交中将总索引/状态文档从 `REVIEW_STATUS_UNVERIFIED` 更新为“独立审核通过（带披露限制）/进入归档流程”，并保留本审核报告与两阶段证据；
   - 不得为本次审核之前的任何文件追认“已通过审核”或改写历史日期；不得把 2026-12-20 写成早于本日的审核日期；不得在无单独归档授权时创建归档分支或修改 `main`。

## 7. 保护检查结论

- 所有基线 SHA 精确匹配，审核工作树只新增本审核目录，测试工作树输出隔离且未提交；
- 43/43 Stage24 原始/交付资产 blob 与哈希保持；Stage23 既有 138 文件中 136 不变、2 个为允许的文档更新；Stage25/Stage35/main/GAP 未被修改；
- 未发现保护边界异常，满足“原始资产、Stage23、Stage25、Stage35、main 及历史 GAP 保护通过”。

## 附录：43 项受保护原始/交付资产逐文件核验表

核验方法：对审核工作树文件计算 SHA-256（`sha256_worktree`），并用 `git hash-object` 与目标提交 `7af74da…` 的 blob（`target_git_blob`）比对；下表“路径”为相对仓库根。全部 43 项 `hash_object_matches_target_blob=true`。

| # | 文件路径 | 字节数 | 审核工作树 SHA-256 | 目标 Git blob SHA-1 | blob 匹配 |
|---|----------|--------|---------------------|----------------------|-----------|
| 1 | `experiments/BridgeFoundation01/config/stage24_params.js` | 11291 | `e3a894884b05f60943a0da1ec2c2acda42d47f4196e5bce526d05a29204f72db` | `0f114bb19f3d391459b4ea4a2606ca4078092eda` | 是 |
| 2 | `experiments/BridgeFoundation01/assets/stage24_model_dump.json` | 1932300 | `a9d28d2ab87e4cb1c90497cd0c5e47dd52758e26dda0b97ccd352421bfc55ead` | `ff5553d8986528032a451820a34f720db5001eb7` | 是 |
| 3 | `experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend` | 4898251 | `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649` | `f0ef1107c5b0b831a38ab73d59a8767c7511591a` | 是 |
| 4 | `experiments/BridgeFoundation01/renders/stage24/stage24_validation_preview.mp4` | 1095850 | `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b` | `96db280b91b2bd8c864501da5ccaa982028772f8` | 是 |
| 5 | `experiments/BridgeFoundation01/lessons/BRDG-05_CABLE_STAYED_BRIDGE.md` | 11498 | `d28449181fa075778c6a4f99adad83db33bf80ec1e7008948cf7892c275380e3` | `27a5731e2f2679f8111cd42ff667fd6dc8fb934e` | 是 |
| 6 | `experiments/BridgeFoundation01/lessons/BRDG-06_SUSPENSION_BRIDGE.md` | 10227 | `0c24fe1bf677f30276bc2d026a60cb05e50973c27e1ec6e95820277075c50920` | `5b47bcc48ea270613e97b6be90da548b633df657` | 是 |
| 7 | `experiments/BridgeFoundation01/lessons/BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md` | 11304 | `a9965f0c3f5673c1c4fedb9a29e090948db9d528821578715a1d801f5cf3af29` | `9efc7f08f9587e9abd993549a61f6723fab9d74f` | 是 |
| 8 | `experiments/BridgeFoundation01/lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md` | 10346 | `66fb5d3321e5301e68184ddef0598af15dadbc6340705678b23e9bbbeec58f0d` | `8858811d52478b44c1d0e2a699ca5c7578d95f21` | 是 |
| 9 | `experiments/BridgeFoundation01/STAGE24_REPORT.md` | 19766 | `3146e075211640b86e4156417ab725aaab3edb7f267592c6fb28ffc404111f41` | `0317343062cd5a3533ddcd3b9597e611b2a8c089` | 是 |
| 10 | `experiments/BridgeFoundation01/STAGE24_GAPS.md` | 8057 | `249a04bee5f2f922dabe8a4d1cdc81d3dda710c004d114605368bcbbdf5e39b4` | `52098e7cc502239ba23836a91a219d098dee70d0` | 是 |
| 11 | `experiments/BridgeFoundation01/renders/stage24/views/CSH_standard_overview.png` | 160951 | `180e74dcbd36e0ce6062dd61fedbb019f77bd34a0e254ecd7ac5f8f9a5126edc` | `cc0890745b2a8238c03ffb20d58866b3826ffd54` | 是 |
| 12 | `experiments/BridgeFoundation01/renders/stage24/views/CS_single_radial_overview.png` | 134282 | `13f57311d875053e5387998e25d1c444372d0be44757af9d0fbfdf7461eb3754` | `eed819417b0c762d01deda343064120129b5784a` | 是 |
| 13 | `experiments/BridgeFoundation01/renders/stage24/views/CS_standard_exploded.png` | 178717 | `89ec63ce972fd76d89158d34e50e7cad7931f2e6ef81bfa90d95594f97488e1e` | `5d70e4057b1a0d6c656df06fa6e8d376b9bb831f` | 是 |
| 14 | `experiments/BridgeFoundation01/renders/stage24/views/CS_standard_front.png` | 170455 | `0f78c176dffe1c21204699b9173dd9e8aa2982e7bd5b03d687a1038e9f11e042` | `6b74a836e3827ad0f201abc08ac050e1694c39e1` | 是 |
| 15 | `experiments/BridgeFoundation01/renders/stage24/views/CS_standard_overview.png` | 172766 | `ed78df9f2fb4d32ab061516a0482ca8ae8d5f3e4449e1255795015cb6da293e0` | `787cbc9935a23049b828356ee952a5108622edc4` | 是 |
| 16 | `experiments/BridgeFoundation01/renders/stage24/views/CS_standard_side.png` | 92566 | `2946838dcf907450dfdc04c003e363163b61fafb080751285bb3575ca29d751e` | `c33d884da98d7296ac5594afa7669db9eeb39eac` | 是 |
| 17 | `experiments/BridgeFoundation01/renders/stage24/views/CS_standard_top.png` | 178597 | `e0d768371642cacd063338ac956e618f97506e4c7b9a568f1a9e4b7a78036e59` | `49711cd9270d8684a1e06356c9462dbb621e2cce` | 是 |
| 18 | `experiments/BridgeFoundation01/renders/stage24/views/CS_three_towers_harp_overview.png` | 193896 | `4f807a9de1b1b8dcdd3e0c4a7c6089739b77f40d6444fdb890441d22af13bf96` | `a858e1243d0f14abc73482f6c3d0b5edcc5cb7b6` | 是 |
| 19 | `experiments/BridgeFoundation01/renders/stage24/views/CS_wide_overview.png` | 172685 | `c25f4b7b954b1d3acd75278c01f6670b4da35ec50f9a86397fcc40cdf6d3d4dd` | `626c67b87b1f28f7637005a94058ab3060b06338` | 是 |
| 20 | `experiments/BridgeFoundation01/renders/stage24/views/LIB_standard_overview.png` | 84480 | `fa6d7eaa19cd1427e71fbea8d2e4c889648d4186c8ebf3593371a39476d103b4` | `27bd8d552dcd2204af3094761dc4d368c6a80efe` | 是 |
| 21 | `experiments/BridgeFoundation01/renders/stage24/views/SB_explicit_hanger_overview.png` | 138834 | `c90116d395053d7b5ade531472fa5c40492f542fdee670371ecc707bafe154e8` | `95ac7cc622e7309c99724bc16d0512178ee5e515` | 是 |
| 22 | `experiments/BridgeFoundation01/renders/stage24/views/SB_single_span_overview.png` | 138839 | `7d8a995d56a7c3923135e8d166bfd02438ca23a65edb3ffa3833af1ea6bf4fab` | `141a1600ec947f3fd0eea75260a815e9bc8c7826` | 是 |
| 23 | `experiments/BridgeFoundation01/renders/stage24/views/SB_standard_overview.png` | 145669 | `6bfcb60ef0fb94793a8b716bd4246387498d8ee9b3972922f67d4e1d43228d28` | `f756cedc6ffffa945d802b02a64d3285232287f3` | 是 |
| 24 | `experiments/BridgeFoundation01/renders/stage24/views/SB_wide_overview.png` | 144060 | `059e704120e1f65b04b1f7f99ef4e6925b50e7096c150db54913e63a85234bf4` | `67a8baf2e35733d89818271d17567b38b987d5c9` | 是 |
| 25 | `experiments/BridgeFoundation01/renders/stage24/views/SUB_standard_overview.png` | 123919 | `ec5fed57b01df9dd8dc03b83c3355b98360e60a3ab9ae639a5ca9b293fae6cdb` | `95e7b19f20a175c5ea1848e550d4ef053e954083` | 是 |
| 26 | `experiments/BridgeFoundation01/renders/stage24/views/SUB_wide_piles_overview.png` | 127091 | `004a9273d2e5bf23c040806f43dd5346cc9615507a08176529dacc4c8f0294e6` | `613d2f387622fad2bee81a07078f3e057e50b4a7` | 是 |
| 27 | `experiments/BridgeFoundation01/drawings/stage24/CSH_elevation.svg` | 47587 | `efee41d318c44316b6826a412288d290824bcc59f8cbc1590e3bd339845eccd3` | `432ea7a25182bea82c531cbc44da5c484371c7e7` | 是 |
| 28 | `experiments/BridgeFoundation01/drawings/stage24/CSH_plan.svg` | 47685 | `489ac4e98f59bf5d54bd9aafe0a6c1b7725e965b28ea449e28f63c25d9906903` | `de637b7206cd68fca11ad0f8558b8f92bddf7158` | 是 |
| 29 | `experiments/BridgeFoundation01/drawings/stage24/CS_decomposition.svg` | 47250 | `013c5155fec74be6a7e0f2271513106881b81e5e25befba4045b0e331dcdd0bb` | `02b57f1b6040dd3e07df9e72db6c175670598258` | 是 |
| 30 | `experiments/BridgeFoundation01/drawings/stage24/CS_elevation.svg` | 47270 | `f428fc32ddde02694bcb0fe6785534536dfae8b06d67ff463601d9a2c83d8503` | `d08b80fccc6b962b69609e6ae06a9549c982e567` | 是 |
| 31 | `experiments/BridgeFoundation01/drawings/stage24/CS_plan.svg` | 47400 | `1b5b0f1daad08a2d5d926cdda89b340105ab33ead5c62492b6a0efeffa71dac0` | `43630e65ff796fa476115e7844be243f1e79512b` | 是 |
| 32 | `experiments/BridgeFoundation01/drawings/stage24/CS_section.svg` | 47106 | `cf812ea14c4c79fb7e134101fbb82bdacbbe91960f8a3a5e031583d711d831a5` | `839fe11535191b32fd9d2bf2a5a3f6134f2943b3` | 是 |
| 33 | `experiments/BridgeFoundation01/drawings/stage24/LIB_elevation.svg` | 13830 | `87b5a8aa51da8e2ab212f45cfd20f139c9b1996ad403a55db647c2ba34c05c33` | `ae11b91a422eb4ea3be4456a7da34e18768bc3b5` | 是 |
| 34 | `experiments/BridgeFoundation01/drawings/stage24/LIB_plan.svg` | 13814 | `6c67c111c263be77ece7e8b2ea716a0ac4baf9110fe7b57b2a930d7ae0114514` | `20cba357deddc556fc5595adf3b54eaee5688c7c` | 是 |
| 35 | `experiments/BridgeFoundation01/drawings/stage24/LIB_section.svg` | 13855 | `362646d86037c7c72e84f1cad97d7ceb289916055a4f97efc5e009b849662301` | `975f3089b537c54ef258e880034baddced8a8742` | 是 |
| 36 | `experiments/BridgeFoundation01/drawings/stage24/SB_decomposition.svg` | 36394 | `04fc6bd4fb73a13203fb4ded3a353f62905bd1b6f418501d302cf761bfee61c2` | `38b2eb5a09974d244de8456f0fc63ed43a5486d2` | 是 |
| 37 | `experiments/BridgeFoundation01/drawings/stage24/SB_elevation.svg` | 36352 | `36e8230d882e8032e27fe3531fc8bba6a9c5eeb600049370fc1ab551f9b44816` | `2521509761ed47d67c78288e8222a422b0ccce12` | 是 |
| 38 | `experiments/BridgeFoundation01/drawings/stage24/SB_plan.svg` | 36418 | `3c51fe07825cb1037a704dfa86cad3d8fb0fc9a25b124797786501fb0ebaae7a` | `f0e7d158e6c22aea63a8ff64192dd717247826a9` | 是 |
| 39 | `experiments/BridgeFoundation01/drawings/stage24/SB_section.svg` | 36196 | `11b1b903b870a82482ce25a1ed5370eacd1a681000a6df6365b267c2dc7d09e4` | `50b1ada1a058fcf960d94908f33c74d012758b2f` | 是 |
| 40 | `experiments/BridgeFoundation01/drawings/stage24/SUB_decomposition.svg` | 14255 | `54cd32aeaa57e963ff6528fdec8a83f8dd11e65787cec0292704edc1dcbd8619` | `05719873bf743eceea9bc6c560c408eb4acdea5d` | 是 |
| 41 | `experiments/BridgeFoundation01/drawings/stage24/SUB_elevation.svg` | 14193 | `f84f13bc8af413710ba233238a4bf7ec5a7f045c29ee3b9a3f4d01a1f9d4028e` | `7fbbe6b40f9046813d4a7e754058e4f629c8e975` | 是 |
| 42 | `experiments/BridgeFoundation01/drawings/stage24/SUB_plan.svg` | 14183 | `24aec94c6b18b993c99a49b0b5388600876d02e5ae6e03c5a5bbb7871a4fe2e3` | `6b9ed30a3f9731192924f7d3eed01bec5fd96dc2` | 是 |
| 43 | `experiments/BridgeFoundation01/drawings/stage24/SUB_section.svg` | 14205 | `377bd3d8e2e05b3467697dc27e0b2114cd5ecaa73b765fdc7245f3514674c6b6` | `8a48e96b2f581f679e1da91d3599da2af41115b7` | 是 |

> 说明：`stage24_model_dump.json` 的 1,932,300 B 为 Windows 工作树 CRLF 检出字节；其 `git hash-object` 与目标 blob 相同（LF 归一化 blob 为 1,858,869 B），内容身份以 blob 一致为准。