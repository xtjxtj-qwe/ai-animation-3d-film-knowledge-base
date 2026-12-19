# Stage 25 独立审核证据台账（Evidence Ledger）

> 审核对象：`learning/bridge-foundation-03` @ `03b745f1b84bd53221c5451332bc27abe4ed5219`
> 审核分支：`audit/stage25-independent-review-01`（从审核对象 HEAD 创建；本目录仅新增审核报告与证据）
> 审核日期：2026-12-20（UTC+8）；独立复跑 UTC 时间：model `2026-12-19T18:10:14.784Z`、extra `18:10:18.650Z`、docs `18:10:25.330Z`、blender `18:10:36.015542+00:00`、browser `18:10:44.396Z..18:11:11.663Z`、video `18:11:19.367Z..18:12:46.716Z`
> 证据原则：本台账只索引本次独立审核实际产生或从 Git 对象读取的原始证据；所有断言的来源均可追溯到具体文件/命令/行。报告自身提交 SHA 不在文件内预写，以免自引用，于最终交付消息中提供。

## 1. 审核对象与基线凭据

| 项 | 值 | 来源 |
|---|---|---|
| 被审核对象 SHA | `03b745f1b84bd53221c5451332bc27abe4ed5219` | `git ls-remote origin`、`git rev-parse HEAD`、`git log -1` |
| 被审核对象父提交 | `e47142c781db8b21eabcbe5770c337db534e3fcc` | `git rev-list --parents`、`git show --stat 03b745f` |
| 审核分支基线 | `03b745f1b84bd53221c5451332bc27abe4ed5219` | 审核 worktree 创建记录 |
| Stage 24 基线 | `7af74da443627712e10b94d992b08f886a38a01f` | `learning/bridge-foundation-02` 远程引用 |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 远程引用，未修改 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 远程引用，未修改 |
| `audit/post-stage35-roadmap-fix-02` | `4f9c2f2a7c90e2bc3b22035a7d96f89070966357` | 远程引用，未修改 |
| `audit/stage24-status-verification-01` | `91135816a9c46475521b7c9d4c33eec468550478` | 远程引用，未修改；Stage 24 状态核实依据 |
| 审核环境 | Node v22.23.2 / npm 10.9.8 / Blender 4.5.10 LTS / Chrome 无头 CDP / ffmpeg / PowerShell 7.6.4 | 命令实测 |

## 2. 证据文件清单（`evidence/`，共 23 个文件）

路径相对 `experiments/Stage25IndependentReview/`；SHA256 为工作树文件独立计算值（2026-12-20 生成）：

| 文件 | 大小（bytes） | SHA256 | 内容/用途 |
|---|---:|---|---|
| `evidence/asset_manifest.tsv` | 15,530 | `0994b4330507833f2710d7dd946ebd4faea3c6f0028900a5810000df31756770` | Stage 25 全部 73 个跟踪文件的 Git blob 与 worktree 字节数/SHA256（74 行含表头） |
| `evidence/baseline/gate0_remote_refs.txt` | 477 | `dbe25e703e49585ff6bcfca13715f49856aebb426d514489a85375833eecd9d0` | `git ls-remote origin` 远程引用基线 |
| `evidence/baseline/gate5_gap_comparison.json` | 1,114 | `15f138e9a7459232f5a8090adcebd367fa3f1b91e2607073532fe2a4c4bdb586` | 基线/HEAD GAPS.md 逐表行比较：173→181、7 CLOSED 不变、新增 174～181 全 OPEN、0 removed/changed |
| `evidence/baseline/stage25_commit_chain.txt` | 1,755 | `8d4624cd98c4b1926b8068434265d921dec5f78b845fd4e9d2866c65a6ad476a` | Stage 25 自 `7af74da` 起的 9 个提交及父子关系 |
| `evidence/blend_open_summary.json` | 935 | `d2e01adb2de3525eeef17571a025e46507d37cf6d11f9c4208f5cfb1b7cada7c` | Blender 直接打开已提交 `.blend` 的实测摘要（1596 对象、1594 MESH、2 EMPTY、几何异常 0） |
| `evidence/fresh_validation/stage25_model_structure_checks.json` | 398,815 | `50264c46a5c9fda83e62211553af0442b270950b90b480e7c7d24f0a3d365801` | 独立复跑 18 次模型检查原始 JSON（444/444 PASS、allOk=true） |
| `evidence/fresh_validation/stage25_extra_tests.json` | 39,384 | `52a4256694dc6aac05ec053eac9813fd8030498802b9669eb8acfa95f21dbed6` | 独立复跑扩展测试原始 JSON（81/81 PASS） |
| `evidence/fresh_validation/stage25_browser_qa_report.json` | 26,214 | `76231f874db3e85726091197c081f3674e8c438fc3fddebda8e8d1bf38e606c5` | 独立复跑浏览器 QA 原始 JSON（46/46 PASS、0 页面异常） |
| `evidence/fresh_validation/stage25_blender_geometry_report.json` | 21,999 | `02c34e8fa52104b8aa122f823e32a5afbbc535a19f62a073a693424646be9a72` | 独立复跑 Blender 重建/检查原始 JSON（29/29 PASS、geometry_failures=0） |
| `evidence/fresh_validation/stage25_video_report.json` | 2,079 | `7aaf8290041bf495203216a6895ee7b8b0fa8c4d51df51023f78f07eeb38549c` | 独立重捕获 3 段 MP4 报告（ok=true，哈希与提交一致） |
| `evidence/fresh_validation/stage25_document_check_report.json` | 9,367 | `dc3828a14e181b962fc4e2c76c5ac5d1a1bc206e926f52c13058f922a2b9381c` | 独立复跑文档/索引检查原始 JSON（45/45 PASS；字节数差异因 CRLF） |
| `evidence/gate2_artifact_hash_comparison.txt` | 3,081 | `ef83fca808b3439f6b815c201fd863e510cf6ae3a19f1d9dfa4527f5c705a30e` | 原/新 blend、3 视频、11 截图 SHA256 对比；视频与提交报告哈希一致性 |
| `evidence/gate2_committed_vs_fresh_dump_diff.txt` | 183 | `bffe7cb1645266023428086a5c74816a62aa2b507a0d2adaafe6f4c69b8965b4` | 提交 dump 与 fresh dump 比较：`equal_excluding_generated_at=true`，长度 4,880,395 |
| `evidence/gate2_dump_canonical_hash.txt` | 253 | `c78556992ba50bf349875f8ac4c5e37cee56b8f82f2347bd0763436b94f0c7a5` | dump 规范 LF blob/canonical SHA256 记录 |
| `evidence/gate3_fresh_vs_committed_report_diff.txt` | 694 | `24f6887486dcd69175262492571bddb5ef26cc351cab77cae33eb67f7ad302ca` | 各复跑 validation 与提交版逐项比较结论（语义一致/仅时间戳/CRLF 字节差） |
| `evidence/gate4_dependency_scan.txt` | 6,967 | `c6047a6e67ccb40f619419d09a23aa77e6f6d94fe4dd2dec61f0acadb7fa3bdb` | Stage25 require/import/HTML script 依赖扫描：仅共享 `units.js`、Stage23 基础；无 Stage24 导入 |
| `evidence/raw_logs/run_model_checks.stdout.txt` | 1,922 | `2d8619589a33bbe74c04e654a3fdd99a71c31961ebe86a0c5e66231d46cf1ad8` | 命令 1 原始 stdout |
| `evidence/raw_logs/extra_tests.stdout.txt` | 160 | `a415b6bc76a20b3b317c6d00c1bd6cff5b80aa4d875e92e051cc077098584d44` | 命令 2 原始 stdout |
| `evidence/raw_logs/export_model_dump.stdout.txt` | 1,776 | `bef33d250f40fe5dd34b08d8040e20d0027cc1bd010a05d92af3078be79a29b9` | 命令 3 原始 stdout |
| `evidence/raw_logs/blender_check.stdout.txt` | 1,112 | `2b427cd66fb0fe42d581603c7bccf11ba02d3fb8aa17fd2a6c86e74c419cedaa` | 命令 4 原始 stdout |
| `evidence/raw_logs/browser_qa.stdout.txt` | 571 | `ac7b9dad20e056b58b50920d6db037c6ac8fed921ba2d9b7ca3192fe333e467e` | 命令 5 原始 stdout |
| `evidence/raw_logs/capture_animations.stdout.txt` | 95 | `062ac214126b1a97b5ab7433188ebed2a87aafcecdae2f26a9c19b1f83217830` | 命令 6 原始 stdout |
| `evidence/raw_logs/check_documents.stdout.txt` | 56 | `99d8042e5b60e3467cfcb43d003e61964ffbd34471612cbc053e74699f743c48` | 命令 7 原始 stdout |

备份/中间文件：审计早期在独立临时目录 `E:\stage25-audit-raw\` 与 detached 测试树 `E:\stage25-test-wt\` 中保存有原始脚本与复跑生成物（`logs/`、`validation/`、`renders/stage25/views/`、`frames/`）。关键证据已复制进本目录；临时树不属于交付，不包含被审核对象的修改。

## 3. 断言—证据映射

| 结论/断言 | 证据文件/位置 | 实测值 |
|---|---|---|
| Stage 25 HEAD 精确匹配、无后续未记录修改 | `evidence/baseline/gate0_remote_refs.txt`、`evidence/baseline/stage25_commit_chain.txt` | `03b745f1b84bd53221c5451332bc27abe4ed5219`；父 `e47142c...`；共 9 提交 |
| `03b745f` 仅改总索引 16+/16−，作者 WorkBuddy Agent | `git show --stat --format=fuller 03b745f`；`evidence/baseline/stage25_commit_chain.txt` | `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` 单文件；`docs(bridge): fix stage 24 review status in BRDG total index` |
| Stage 24 为 `REVIEW_STATUS_UNVERIFIED`，无独立审核证据 | `audit/stage24-status-verification-01` @ `91135816` 的 `experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md` L13、L17、L77 | `REVIEW_STATUS_UNVERIFIED`；“唯一独立审核通过文字由 `03b745f` 引入” |
| F-01 阻塞冲突 | `03b745f:experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` L3、L13～16、L29；对比 `e47142c` 同文件与 `README.md` L1/L3、`STAGE24_REPORT.md` L10、`STAGE24_GAPS.md` L3/L28 | 总索引写“独立审核通过，尚未正式归档/待正式归档”；原始文档写“待独立审核” |
| F-02 入口 README 陈旧 | `03b745f:experiments/BridgeFoundation01/README.md` L1、L3 | 写当前开发分支 `learning/bridge-foundation-02`；“Stage 25 保持待开展，本阶段未启动” |
| GAP 历史保护通过 | `evidence/baseline/gate5_gap_comparison.json`；`git diff 7af74da..03b745f -- 00_Overview/GAPS.md` | base 173（7 CLOSED/166 OPEN）→ head 181（同 7 CLOSED/174 OPEN）；added 仅 GAP-174～181 全 OPEN；removed 0、changedStatus 0、changedRow 0 |
| 无 Stage24 代码/模型/资产依赖 | `evidence/gate4_dependency_scan.txt`；`git diff --name-status 7af74da..03b745f` | 仅 `require` Stage25 本地模块、`config/stage25_params.js`、`ArchitectureFoundation01/src/core/units.js`；HTML 加载 `bridge_params.js`/`classifier.js`（Stage23）与 Stage25 模块 |
| 模型结构 444/444 PASS | `evidence/fresh_validation/stage25_model_structure_checks.json`、`evidence/raw_logs/run_model_checks.stdout.txt` | 18 次运行 total=1080、applicable=444、PASS=444、FAIL=0、NA=636、allOk=true |
| 扩展测试 81/81 PASS | `evidence/fresh_validation/stage25_extra_tests.json`、`evidence/raw_logs/extra_tests.stdout.txt` | boundary 29 / hash 19 / reuse 15 / api 6 / truth 12 |
| Blender 构建检查 29/29 PASS | `evidence/fresh_validation/stage25_blender_geometry_report.json`、`evidence/raw_logs/blender_check.stdout.txt` | 9 collection、1594 网格、12,752 verts、9,564 faces、geometry_failures=0 |
| Blender 提交件可直接打开 | `evidence/blend_open_summary.json` | objects_total=1596（MESH 1594 + EMPTY 2），parented_objects=368，images=[]，materials=45，truthfulness=STRUCTURE_VALIDATED |
| 浏览器 46/46 PASS、0 页面异常 | `evidence/fresh_validation/stage25_browser_qa_report.json`、`evidence/raw_logs/browser_qa.stdout.txt` | 9 场景全部加载；ANIM `moved0=0/movedMid=22/movedEnd=0`；CONB `62/37/0`；CONC `58/28/0`；CMP 施工 `8/5/0`、动画 `0/10/0` |
| 视频 3/3 且哈希一致 | `evidence/fresh_validation/stage25_video_report.json`、`evidence/raw_logs/capture_animations.stdout.txt`、`evidence/gate2_artifact_hash_comparison.txt` | 3 段 MP4 原/新 SHA256 完全相同 |
| 截图 9/11 字节一致、2/11 不同 | `evidence/gate2_artifact_hash_comparison.txt` | 不同：`CMP_animation_t6.5.png`、`ENVU_standard_overview.png`（同字节数） |
| 模型 dump 语义一致 | `evidence/gate2_committed_vs_fresh_dump_diff.txt`、`evidence/gate2_dump_canonical_hash.txt` | `equal_excluding_generated_at=true`；4,880,395 bytes；canonical SHA `46671b...dec0` |
| 文档检查 45/45 PASS | `evidence/fresh_validation/stage25_document_check_report.json`、`evidence/raw_logs/check_documents.stdout.txt` | 45 verdict 与提交报告一致；detail 字节数因 CRLF 检出差异 |
| 交付文件清单/哈希 | `evidence/asset_manifest.tsv` | 73 个 Stage25 文件；blend/dump/videos/11 PNG 的 blob 与 worktree 双份哈希 |
| 审核复跑与提交版报告一致 | `evidence/gate3_fresh_vs_committed_report_diff.txt` | model/extra/video 除 `generated_at` 外逐字节语义一致；browser/document check 逐项 verdict 一致 |

## 4. 证据链限制与真实性声明

1. **真实性等级**：全部技术验证上限为 `STRUCTURE_VALIDATED` + `KINEMATICS_VALIDATED`；无 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 证据，本审核不作此类结论。Blender 验证为静态资产构建/几何/层级；Blender 动画渲染、Remotion、Cycles 在 Stage 25 未实现、未声称，记 `NOT_APPLICABLE` 而非 `PASS`。
2. **Windows 换行差异**：Git blob 为 LF；审核 worktree 使用 `core.autocrlf` 检出为 CRLF，导致 dump 工作树 5,085,064 bytes（blob/重新导出 4,880,395 bytes）、文档检查 detail 字节数（如 BRDG-09 16,028 vs 15,879）与 SHA256 不同；均按 Git blob/规范导出核验并记录，不构成内容差异。
3. **时间戳差异**：validation JSON 含 `generated_at`/`started_at`/`finished_at`；`.blend` 内部时间元数据导致重建 SHA 不同。比较时排除时间字段或仅作结构/字段比较，并已在报告中披露。
4. **渲染非确定性**：11 张截图中 2 张独立重捕获 SHA 不同（同字节数）；3 段 MP4 与 9 张截图字节一致。截图仅作为视觉辅助证据，核心结论由模型检查、dump、Blender 实测、浏览器状态探针与视频逐帧统计支撑。
5. **未编造证据声明**：本审核未使用开发 Agent 报告代替独立执行；所有测试输出来自 `E:\stage25-test-wt` 的实际命令运行；Blender 证据来自 Blender 4.5.10 LTS 实际打开/重建；浏览器证据来自 Chrome 无头实际运行；Git 证据来自本机对 `origin`/仓库对象的实际查询。
6. **未运行/不可执行项**：无核心测试 `NOT_RUN`。`BLOCKED` 无。`NOT_APPLICABLE`：Blender 动画/渲染、Remotion、Cycles（非 Stage 25 能力范围）、以及各场景不涉及的检查 scope（由测试框架按 scope 标记 NA）。
7. **报告文件清单（本审核 7 份 Markdown，均位于 `experiments/Stage25IndependentReview/`）**：`README.md`、`STAGE25_INDEPENDENT_REVIEW_REPORT.md`、`STAGE25_COURSE_CONTENT_AUDIT.md`、`STAGE25_CODE_AND_TEST_AUDIT.md`、`STAGE25_ASSET_AND_SCENE_AUDIT.md`、`STAGE25_STAGE24_DEPENDENCY_AUDIT.md`、`STAGE25_EVIDENCE_LEDGER.md`。这些文件在审核分支上新增，不修改任何既有文件；最终提交 SHA/远程 HEAD 由交付消息报告。