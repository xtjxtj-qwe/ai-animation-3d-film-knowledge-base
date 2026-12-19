# Stage 25 正式归档报告（STAGE25_OFFICIAL_ARCHIVE_REPORT）

> 任务：`TASK-STAGE25-OFFICIAL-ARCHIVE-01` ｜ 阶段：Stage 25（BRDG-09～14 桥梁基础第三阶段） ｜ 归档日期：2026-12-20（Asia/Shanghai） ｜ 归档者：Doubao MainAgent（执行归档 Agent）
> 归档状态：**已正式归档（正式归档提交 commit1 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2` + 后续元数据/Manifest 同步提交；最终 HEAD 以远程分支为准）**
> 最终结论（目标）：**`ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`**（与第二轮独立审核 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` 一致；带已披露的真实性与范围限制归档）

## 1. 归档基线与 Git 标识

| 项目 | 值 |
|------|----|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| Stage 25 原始开发分支 / SHA | `learning/bridge-foundation-03` @ `03b745f1b84bd53221c5451332bc27abe4ed5219` |
| FIX-01 修复分支 / 最终 SHA | `audit/stage25-review-fix-01` @ `c6724800350ec4b1cc909396a5e24240e6b4f1e6` |
| 第一轮独立审核分支 / SHA | `audit/stage25-independent-review-01` @ `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6` |
| 第二轮独立审核分支 / SHA | `audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43` |
| 第二轮独立审核结论 | `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` |
| Stage 24 状态核实依据 | `audit/stage24-status-verification-01` @ `91135816a9c46475521b7c9d4c33eec468550478`；Stage 24 仍为 `REVIEW_STATUS_UNVERIFIED` |
| Stage 35 正式归档引用 | `archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0`（只读引用，未修改） |
| `main` 基线（未修改） | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` |
| Stage 25 正式归档分支 | `archive/stage25-bridge-foundation-01`（从第二轮独立审核 HEAD `e062df6…` 创建，未 force push） |
| 正式归档提交 SHA（commit1） | `ee65e880a629ec72e1a1c0f09039d6e34302c9f2` |
| 最终归档 HEAD（后续元数据同步提交） | 后续元数据/Manifest 同步提交；精确 SHA 以远程 `refs/heads/archive/stage25-bridge-foundation-01` HEAD 与 WP-08 远程自检/最终交付报告为准（Git 提交内容不能自引用自身 SHA） |
| 归档版本标识 | `stage25-bridge-foundation-01` |
| 归档分支创建前 `git ls-remote origin` 核验 | `archive/stage25-bridge-foundation-01` 不存在；上述固定基线 SHA 与任务书完全一致 |

归档分支策略：归档分支以第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43` 为基础；采用分阶段提交——commit1 冻结文档修正、归档报告、Manifest、验证证据；推送并记录 commit1 实际 SHA 后，后续元数据同步提交补齐归档状态与 commit1 实际 SHA，并将 Manifest 哈希基准规范为 Git blob 字节后重新生成 Manifest；所有后续提交均不改变课程原始资产；不修改 `main`、Stage 24、Stage 35、GAP、两轮独立审核报告、FIX-01 报告与原始模型/视频/截图；不启动 Stage 36。

## 2. 归档前修正（WP-01）

| 编号 | 文件 | 修正内容 | 边界确认 |
|------|------|----------|----------|
| F-ARCH-01 | `experiments/BridgeFoundation01/knowledge/stage25/README.md` 及直接相关状态索引（`BRDG_01_14_TOTAL_INDEX.md`、`experiments/BridgeFoundation01/README.md`、`STAGE25_REPORT.md`、根 `README.md`） | 状态明确区分“开发完成 → 第二轮独立审核完成（`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，`audit/stage25-independent-review-02` @ `e062df6…`）→ 正式归档”。归档前阶段写“正式归档进行中/归档分支 `archive/stage25-bridge-foundation-01`/最终提交 SHA 待回填”；后续元数据同步后写“已正式归档”并回填 commit1 实际 SHA。 | 不混淆开发、审核、归档三状态；Stage 24 文字保持 `REVIEW_STATUS_UNVERIFIED` 未动；物理/工程等级未升级 |
| F-ARCH-02 | `experiments/BridgeFoundation01/knowledge/stage25/BRDG-13_桥梁结构展示动画.md`、`experiments/BridgeFoundation01/lessons/BRDG-13_桥梁结构展示动画.md` | 修正镜头行为文案：关闭镜头运动后 `camera_override_defined=false`，时间轴不再覆盖相机，但相机**不会自动复位**，停留在最后一次 override 位姿，需点击视图按钮（`setView`）或切换场景复位；删除“自动切到独立用户轨道视角”的不准确表述。 | 仅改文案，不修改 `src/scenes/stage25_scene.js` 行为；未发现与课程目标冲突，不新增/关闭/重编号 GAP |
| F-ARCH-03 | `experiments/BridgeFoundation01/src/validation/stage25_checks.js` L587（PASS detail 文案）及相关测试断言 | C06 文案系数说明更正为源码实际 `×1.5 平滑系数 + 5 mm`；校验逻辑 `*1.5`、`+5 mm` 保持不变；确认 Stage 25 文档/测试无旧错误倍数残留（历史审核报告中引用的旧错误文案作为历史证据原样保留）。 | 只改文案/注释，不放宽校验逻辑 |

归档任务适配：`experiments/BridgeFoundation01/tests/stage25_fix01_tests.mjs` 的 `DOC-INDEX-01`、`DOC-INDEX-02`、`DOC-README-01`、`DOC-REPORT-STATUS` 中锁死旧“修复/复审待完成、未归档”文案的断言更新为断言当前归档状态（含 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`、`archive/stage25-bridge-foundation-01`、`e062df6…`、两轮审核/修复报告路径，且无旧待完成表述）；仍为 29 项测试，未减少或放宽其他断言。

## 3. 文档与引用一致性（WP-02）

- 扫描 `experiments/BridgeFoundation01/knowledge/stage25/`、`lessons/BRDG-09～14`、`BRDG_01_14_TOTAL_INDEX.md`、`STAGE25_REPORT.md`、`experiments/BridgeFoundation01/README.md`、两轮独立审核报告、FIX-01 报告、归档索引与 GAP 引用。
- Stage 24 在所有当前状态声明中保持 `REVIEW_STATUS_UNVERIFIED`；未发现无依据的 Stage 24“独立审核通过”正向声明；状态核实报告未被当成技术审核报告。
- Stage 25 独立审核结论统一为 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；未出现 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 正向声称；`NOT_RUN` / `NOT_APPLICABLE` 未被改写为 PASS。
- Stage 35 归档分支/SHA 引用保持不变；两轮独立审核报告与 FIX-01 报告原样保留（`archive_precheck.mjs` 相对基线 `e062df6` 的目录 diff 为空）。
- `STAGE25_GAPS.md` 文首保留历史“开发完成/待独立审核”页头，因 GAP 文件受保护不修改；其历史附文件头状态以本归档报告与当前索引为准。

## 4. 归档前定点回归（WP-03）

执行环境：Windows 10.0.19045，PowerShell 7.6.4，Git 2.56.0.windows.3，Node v22.23.2，Chrome 159.0.8154.108，Blender 4.5.10 LTS，ffmpeg/ffprobe 9.1-full_build-www.gyan.dev。
执行方式：在干净 detached worktree `E:\stage25-archive01-test-wt`（候选快照 `147962d6ec9fe6f97a5e42a59ecae8113a53e1e1`，树 `81d3dccbfb4a4499df2ac9c676f437a9034cb33b`，基于 `e062df6…`）中运行；不修改测试输入。最终归档工作树相对测试快照的新增差异仅限 `experiments/Stage25OfficialArchive/` 归档报告/Manifest/冻结证据（源码、测试与 Stage 25 课程/索引文档一致）。

| # | 测试/命令 | 退出码 | 实际结果 | 原始日志/结果 |
|---|-----------|--------|----------|---------------|
| 1 | `node tests/stage25_check_documents.mjs` | 0 | `STAGE25_DOCUMENT_CHECK total=45 pass=45 fail=0 ok=true` | `evidence/logs/stage25_check_documents.mjs.log`；`evidence/results/stage25_document_check_report.json` |
| 2 | `node tests/stage25_run_model_checks.mjs` | 0 | `runs=18 total=1080 applicable=444 pass=444 fail=0 not_applicable=636 allOk=true` | `evidence/logs/stage25_run_model_checks.mjs.log`；`evidence/results/stage25_model_structure_checks.json` |
| 3 | `node tests/stage25_extra_tests.mjs` | 0 | `total=81 pass=81 fail=0 ok=true`（boundary 29 / hash_determinism 19 / cross_scene_reuse 15 / api_contract 6 / truth_labels 12） | `evidence/logs/stage25_extra_tests.mjs.log`；`evidence/results/stage25_extra_tests.json` |
| 4 | `node tests/stage25_fix01_tests.mjs` | 0 | `total=29 pass=29 fail=0 ok=true`（含 C06/T06/OVR/ASM/TL/E05/A03/GAP-174-181 回归） | `evidence/logs/stage25_fix01_tests.mjs.log`；`evidence/results/stage25_fix01_tests_report.json` |
| 5 | `node tests/stage25_browser_qa.mjs` | 0 | `STAGE25_BROWSER_QA checks=46 pass=46 fail=0 ok=true` | `evidence/logs/stage25_browser_qa.mjs.log`；`evidence/results/stage25_browser_qa_report.json` |
| 6 | `"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests\stage25_blender_check.py` | 0 | `STAGE25_BLENDER_GEOMETRY objects=1594 scenes=9 geometry_failures=0 checks=29 ok=True` | `evidence/logs/stage25_blender_check.py.log`；`evidence/results/stage25_blender_geometry_report.json` |
| 7 | `OUT_FILE=...\evidence\archive_precheck.json node experiments/Stage25OfficialArchive/scripts/archive_precheck.mjs` | 0 | `ARCHIVE_PRECHECK total=6 pass=6 fail=0 ok=true` | `evidence/logs/archive_precheck.mjs.log`；`evidence/archive_precheck.json` |

定点覆盖说明：C06、T06、OVR 由 `stage25_fix01_tests.mjs` 的 C06-POS/NEG、T06-POS/NEG、OVR-POS/NEG 及 `stage25_run_model_checks.mjs` 覆盖；相机源码/文档一致性由 `archive_precheck.mjs` 的 `CAMERA-SRC-DOC-CONSISTENCY` 检查；三段视频由 `VIDEO-INTEGRITY` 检查字节数、SHA-256、ffprobe 流参数；GAP 由 `GAP-PROTECTION` 与 `stage25_fix01_tests.mjs` 的 `GAP-174-181-OPEN` 检查。未执行项：`stage25_export_model_dump.mjs`、`stage25_capture_animations.mjs` 本轮标为 `NOT_RUN`（原因：WP-03 要求的是完整性与定点检查，原始 dump/视频/截图属受保护资产，本轮不重新导出/渲染；视频完整性已由 ffprobe 与哈希核验），不构成归档阻塞。详细命令与证据见 `STAGE25_ARCHIVE_VALIDATION_REPORT.md`。

## 5. 原始资产与保护边界（WP-04）

- **原始资产未覆盖**：`experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend`（12,645,437 bytes，SHA-256 `1bfb62a4…`）、`assets/stage25_model_dump.json`（Git blob 4,880,395 bytes；工作树 CRLF 5,085,064 bytes）、`renders/stage25/` 三段 MP4（哈希见 `archive_precheck.json`）、`renders/stage25/views/` 11 张截图、266 张捕获帧（35,988,260 bytes）均未修改/删除。
- **历史与依赖保护**：`00_Overview/GAPS.md`（181 条：174 OPEN / 7 CLOSED，GAP-174～181 全 OPEN）、`STAGE24_GAPS.md`、`STAGE25_GAPS.md` 与基线 `e062df6` 内容逐字节等价（仅 CRLF/LF 行尾差异）；Stage 24 原始课程与 `REVIEW_STATUS_UNVERIFIED` 未变；Stage 35 归档分支 SHA 未变；两轮独立审核报告与 FIX-01 报告目录无 diff；`main` 未修改；未创建 Stage 36/新课程。
- 归档分支仅允许变更：3 项文档/注释修正、4 条测试状态断言适配、归档目录新增文件；无原始模型、视频、截图、Stage 24、Stage 35、GAP 变更。详见 `STAGE25_ARCHIVE_PROTECTION_AUDIT.md`。

## 6. 真实性与披露边界（WP-05）

| 等级 | 支持情况 | 说明 |
|------|----------|------|
| `STRUCTURE_VALIDATED` | **已有证据支持** | 模型结构 444/444、扩展测试 81/81、Blender 几何 29 项检查、9 场景 1594 构件与 209 运动构件/12 零位移环境节点统计均通过。 |
| `KINEMATICS_VALIDATED` | **已有证据支持（仅程序化运动学）** | 装配/拆解/施工/时间轴运动由程序化轨迹驱动并经浏览器探针与测试验证；不代表物理动力学正确。 |
| `VISUAL_VALIDATED` | **受限/部分支持** | 视频为三个场景（ANIM/CONB/ASM）的演示级程序化渲染，截图存在渲染非确定性（第二轮审核 9/11 字节级一致，2 张像素差异）；不覆盖全部 9 场景、不代表真实施工视觉质量或工程可视化精度。 |
| `PHYSICS_VALIDATED` | **未达到** | 教材级假设参数、未做独立物理依据验证；跨引擎数值一致、结构检查通过、动画正常、视频成功均不能证明物理正确。 |
| `ENGINEERING_VALIDATED` | **未达到且禁止声称** | Stage 25 为程序化教学模型，不是经独立工程验证的真实桥梁仿真；不得用于工程计算、施工方案或安全评估。 |

## 7. 未完成事项与披露限制

1. 本轮未重新运行 `stage25_export_model_dump.mjs` 与 `stage25_capture_animations.mjs`（`NOT_RUN`），原视频/截图/dump 以受保护原始资产形式保存并通过哈希/ffprobe 完整性核验；不将其写成 PASS。
2. `VISUAL_VALIDATED` 仅展示层部分成立：3 段视频覆盖 ANIM/CONB/ASM，未对全部 9 个标准场景逐一渲染成片；截图捕获存在 GPU/浏览器像素非确定性（2 张字节差异，尺寸一致）。
3. `STAGE25_GAPS.md` 历史附文件头仍保留开发期“待独立审核”字样（文件受保护不修改），当前状态以总索引、本报告与归档 Manifest 为准。
4. Stage 24 仍为 `REVIEW_STATUS_UNVERIFIED`、尚未正式归档；本任务未授权也未执行 Stage 24 审核或归档。
5. Stage 36 未启动；不合并到 `main`；不进行额外清理。

## 8. GAP、Stage 24 与 Stage 35 状态

- **GAP**：`00_Overview/GAPS.md` 181 条、174 OPEN / 7 CLOSED；GAP-174～181 全部 OPEN；未关闭、合并、删除或重编号；Stage 24/25 相关 GAP 原状态保留；未修改任何 GAP 文件。
- **Stage 24 依赖状态**：`REVIEW_STATUS_UNVERIFIED`，保持原文；无“独立审核通过”声明。
- **Stage 35 归档状态**：`archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` 保持未变。

## 9. 归档交付物与最终结论

归档目录 `experiments/Stage25OfficialArchive/` 包含：本报告、`STAGE25_ARCHIVE_MANIFEST.json`、`STAGE25_ARCHIVE_FILE_INVENTORY.md`、`STAGE25_ARCHIVE_VALIDATION_REPORT.md`、`STAGE25_ARCHIVE_PROTECTION_AUDIT.md`、`STAGE25_ARCHIVE_EVIDENCE_LEDGER.md`、`STAGE25_ARCHIVE_README.md`、`scripts/archive_precheck.mjs`、`scripts/archive_manifest.mjs`、`evidence/logs/`、`evidence/results/`、`evidence/archive_precheck.json`。

**最终结论：`ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`**

理由：Stage 25 第二轮独立审核已给出 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；三项归档前文档细节问题已按源码实际修正且定点回归全绿（模型 444/444、扩展 81/81、浏览器 46/46、Blender 29 项、FIX-01 回归 29/29、文档 45/45、归档预检 6/6）；原始资产、Stage 24 状态、Stage 35 归档与 GAP 保护边界核验通过。同时存在已披露限制：物理/工程验证未达到、视觉验证仅部分范围、两个回放导出脚本本轮 NOT_RUN、历史 GAP 文件页头保留历史状态。按任务书，本结论只代表 Stage 25 正式归档在带披露限制下完成，不授权启动 Stage 36 或修改其他阶段。