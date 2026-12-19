# Stage35 · ERO-07 正式归档报告

> 任务：`TASK-STAGE35-ARCHIVE-01`（Stage35 / ERO-07「侵蚀沉积过程的三维表现与综合动画」正式归档）｜归档日期：2026-12-20
> 本报告只固化已通过技术验收的交付物与归档状态，不重新开发 FIX-A～C，不重做技术成果，不关闭任何 GAP，不启动 Stage36。
> **归档结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**（技术成果的带披露限制验收，**不代表 GAP-215～224 已关闭**）
> **阶段状态：`ARCHIVED`**｜**归档分支：`archive/stage35-ero-07`**｜**真实性等级：原样保留、不升级**

## 1. Stage35 目标与范围

- 目标：为地形与自然地貌学习线 ERO-07 建立「侵蚀沉积过程的三维表现与综合动画」——把 Stage29～34 已有、已归档/已验收的成果接入统一只读数据契约 `stage35-visualization-v1`，由 Three.js、Blender/Cycles、Remotion 三个引擎消费同一份数据，形成可验证的三维表现、跨引擎一致性证据与 45 秒综合动画成片。
- 定位：**只读表现层**，不新建任何侵蚀/风沙/冰川/海岸/坡面求解器；不修改上游科学数据，不改变任何上游真实性等级，不做跨过程物理耦合求解。
- 范围：WP-00 基线审计与资产盘点 → WP-01 数据契约 → WP-02 六阶段适配器 → WP-03 Stage32 主验证案例 → WP-04 Three.js 独立 viewer 与浏览器 QA → WP-05 Blender 导入/重开校验/Cycles 渲染/跨引擎对照 → WP-06 Remotion 综合动画 → WP-07 综合验证、文档、GAP 与归档准备；以及 FIX-01（FIX-A～D）修订。
- 不在范围：新求解器、参数标定、真实数据同化、外部科学审阅、工程/预测应用、Stage36。

## 2. 基线与 Git 分支关系

| 角色 | 值 | 说明 |
|---|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` | — |
| Stage34 归档基线 | `archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685` | 未变（归档前后远程核验一致） |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未修改，未合并到 `main` |
| 原始 Stage35 开发分支 | `learning/terrain-foundation-10` @ `3662f14f965c71dbf03ab6c8f93a76bf3545c94d` | 保留，未修改、未删除、未强推 |
| FIX-01 开发分支（归档来源） | `learning/terrain-foundation-10-fix-01` | 从 `3662f14f…` 创建；最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`；保留，未被覆盖或删除 |
| 验证快照 HEAD（`outputs/wp07/verification_report.json` 的 `git.head`） | `7a790a7fbefac21e69b12974d786ee2d70935cdd` | 验证执行时的代码快照（主要技术证据提交），不是最终开发 HEAD |
| 主要技术证据提交 | `7a790a7fbefac21e69b12974d786ee2d70935cdd` | FIX-A～D 代码修订、测试证据、报告与 45 s 正式成片主提交 |
| WP-07 复跑与 HEAD 回填提交 | `823f6ea4fc8601b8695ebb65ad91b6d413efc4f5` | 提交后复跑 38/38；回填 `verification_report.json` 的 `git.head` 为 `7a790a7` 并刷新部分自刷新报告时间戳 |
| 交付报告元数据修订提交 | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` | 仅修改 `STAGE35_FIX01_DELIVERY_REPORT.md` 1 行（避免自引用），未修改 `verification_report.json` |
| FIX-01 最终开发 HEAD | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` | 归档来源分支最终 HEAD |
| 归档分支创建基线 | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` | `archive/stage35-ero-07` 从此提交创建（未从 `main` 创建） |
| 归档分支 | `archive/stage35-ero-07` | 所有归档文件与索引更新仅提交到此分支 |
| 最终归档提交 | `db7705d2b52a15cd825e4a313f829c156b3d63fc` | 提交信息 `archive(stage35): preserve ERO-07 accepted deliverables` |
| 初始归档最终 HEAD（TASK-STAGE35-ARCHIVE-01 完成时） | `00c9edb6d15afd0d9f17552e94098a45f26799c1` | SHA 回填提交（`docs(stage35): backfill archive commit SHA`，父提交 `db7705d2…`）；初始归档最终 HEAD ≠ 归档提交 |
| 文档修正提交后的当前分支 HEAD | 以最终推送后的远程分支 ref（`origin/archive/stage35-ero-07`）为准 | 归档后文档修正提交（TASK-STAGE35-ARCHIVE-02-FIX `769dd70…`、TASK-STAGE35-ARCHIVE-03-FIX）会推进分支 HEAD；不预写自身 SHA，精确 SHA 见交付报告与远程分支核验 |

**HEAD 语义说明**：`7a790a7` = 主要技术证据提交 = 验证执行时的代码快照；`823f6ea` = 提交后 WP-07 复跑与 `verification_report.json` 的 `git.head` 回填；`74f77af` = 交付报告元数据修订提交 = FIX-01 最终开发 HEAD = 归档分支创建基线。以上 SHA 不得混写为同一个值。

## 3. WP-00～WP-07 最终交付情况

| WP | 交付物 | 最终状态 | 最终证据 |
|---|---|---|---|
| WP-00 | `STAGE35_BASELINE_AUDIT.md`、`STAGE35_ASSET_INVENTORY.md`、`STAGE35_SCOPE_AND_GAP.md` | 完成 | 基线/分支/工作区/`main`/历史保护核验；Stage29～34 上游资产盘点（来源、SHA256、单位、网格、时间、真实性、参数、插值说明）；提交 `d89514a` |
| WP-01 | `visualization/schema/stage35_visualization.schema.json`、`channel_identity.json`、`validate_payload.mjs`、`STAGE35_DATA_CONTRACT.md`、`tests/test_wp01_contract.mjs` | 完成（FIX-A 后） | `outputs/wp01_contract_tests.json` **20/20 PASS**（原 13/13）；6 payload 回归 PASS |
| WP-02 | `src/adapters/`（6 适配器 + `common.mjs` + `index.mjs`）、`scripts/build_payloads.mjs`、`tests/test_wp02_adapters.mjs`、`outputs/payloads/*.json` + `build_report.json` | 完成 | `outputs/wp02_adapter_tests.json` **39/39 PASS**；6 payload 验证器 PASS 且 `payload_hash` 可复算；Stage30 `research_only` 0 帧 0 通道 |
| WP-03 | `scripts/wp03_stage32_case.mjs`、`outputs/wp03/*` | 完成 | `outputs/wp03/stage32_checks.json` **52/52 PASS**（`max_volume_diff=3.27e-11 m³`、`max_closure_diff=0`、`profile_max_abs_diff=0`） |
| WP-04 | `visualization/threejs/`（独立 viewer + vendored three r160）、`scripts/qa_eval.js`、`scripts/wp04_qa_report.mjs`、`outputs/wp04/*` | 完成（FIX-B 扩展） | `outputs/wp04/wp04_qa.json` **39/39 PASS**（WebGL2，0 控制台错误）；URL 随机访问 `wp04_url_access.json`；10 张截图；运行时回读 `stage32_runtime_elements.json` **15/15 PASS** |
| WP-05 | `visualization/blender/import_stage35.py`、`validate_stage35.py`、`scripts/wp05_cross_engine.mjs`、`outputs/wp05/*` | 完成（FIX-B 后） | `blender_validate_report.json` **104/104 PASS**；`cross_engine_comparison.json` **127/127 PASS**（原 83/83；五通道逐元素 + 位置篡改负向均检出）；`blender_import_report.json`（`.blend` `7af09174…`，Cycles 2 张 PNG） |
| WP-06 | `visualization/remotion/`（`index.tsx`、`Lesson.tsx`、`lesson_data.json`、`cinematic_data.json`、`public/` 真实引擎图与三维源视频）、`scripts/wp06_prepare.mjs`、`wp06_cinematic_render.mjs`、`wp06_cinematic_validate.mjs`、`wp06_cinematic_prepare.mjs`、`wp06_stills_check.mjs`、`wp06_verify.mjs`、`outputs/wp06/*` | 完成（FIX-C 后） | `wp06_render_report.json`：正式版 45.0 s / 1920×1080 / 30 fps / 1350 帧 h264 High，代理版 45 s，均 RENDERED；`cinematic_validation.json` **300/300 有效帧**；11 张抽帧（含 CH9 开始/中间/结束）；静帧随机访问 8/8 一致 |
| WP-07 | `STAGE35_TEST_REPORT.md`、`STAGE35_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE35_GAP.md`、`STAGE35_VISUAL_REVIEW.md`、`STAGE35_ARCHIVE_PREPARATION.md`、`evidence/EVIDENCE_INDEX.md`、`README.md`、`scripts/wp07_verify_all.mjs`、全局索引更新 | 完成 | `outputs/wp07/verification_report.json` **38/38 PASS**（A 10 / B 8 / C 5 / D 7 / E 8）；本次归档另行新增归档报告与归档清单 |

## 4. FIX-A～D 修订结论

| 项 | 结论 | 关键证据 |
|---|---|---|
| FIX-A 数据语义校验 | 完成 | 验证器对 null/非有限数值按 layout 与可用性校验；CT-N12 重哈希后因 `channel_values_numeric` 失败；WP-01 20/20；6 payload 回归 PASS |
| FIX-B 跨引擎逐元素比较 | 完成 | 三数据源严格区分（payload 原始 / Three.js 运行时回读 / Blender 重开读取）；7 帧 × 五通道逐元素；Three.js 运行时 15/15、Blender 重开 104/104、三向 127/127；最大误差 bed 9.53e-7 m、sand 1.43e-6 m、surface 9.53e-7 m、erosion/deposition 0；侵蚀（cell 50→0）与沉积（cell 92→0）位置篡改负向测试在数量/总量不变条件下均 `detected=true`。详见 `STAGE35_FIX01_FIX_B_ELEMENTWISE.md` |
| FIX-C 三维镜头 | 完成 | 300 帧真实 Three.js WebGL2 渲染序列（30 fps / 10.0 s / 960×540 源序列），相机连续运动、地形只在 5 个真实快照（frame 0/1/3/5/6，step 0/20/60/100/120）间硬切换；逐帧有效性 300/300、异常帧 0、孤立闪烁 0；编码为 `visualization/remotion/public/stage35_cinematic_3d.mp4` 并接入 Remotion CH9（帧 1050–1350），CH8 压缩至 90 帧，总长 1350 帧 / 45 s。详见 `STAGE35_FIX01_FIX_C_CAMERA.md` |
| FIX-D 报告与证据 | 完成 | 交付报告、测试报告、验收矩阵、GAP、README、视觉审查、证据索引同步；全局 GAP-222/223 现状同步 FIX-01；归档前复跑 Gate A～E 38/38 |

## 5. Gate A～E 验收情况

| Gate | 状态 | 结果 | 关键指标（来自 `outputs/wp07/verification_report.json`，38/38 PASS） |
|---|---|---|---|
| A 数据验证 | **PASS** | 10/10 | WP-01 20/20；WP-02 39/39；6 payload 验证器 PASS、`payload_hash` 可复算、文件哈希一致；Stage30 research_only 0 帧 0 通道；六阶段真实性标签原样保留 |
| B 跨引擎/数据完整性 | **PASS** | 8/8 | WP-03 52/52；上游 6 个输入 SHA256 未变；Stage32 账本闭合最大残差 0；Stage31/34 闭合；Stage29 unavailable / Stage33 conceptual 未补零；主案例 7 帧均 `interpolated=false` |
| C 三维与跨引擎一致性 | **PASS** | 5/5 | Three.js QA 39/39；Blender 重开 104/104；三向逐元素 127/127（最大时间差 0 s、账本差 0 m³、Blender float32 顶点差 9.53e-7 m）；Cycles 实际渲染 2 张 PNG 且哈希一致；运行时回读 15/15 |
| D 动画 | **PASS** | 7/7 | 代理版 960×540 / 1350 帧 / 45 s（133 s）与正式版 1920×1080 / 1350 帧 / 45 s（139 s）均 RENDERED 且元数据匹配；磁盘视频哈希一致；静帧正逆序 8/8 相同；课程数据哈希链一致；11 张抽帧（含 CH9 三维）；章节覆盖完整；三维源序列 300/300 有效 |
| E 保护与文档 | **PASS** | 8/8 | 分支/基线/`main` 正确；提交改动全部位于 `experiments/TerrainFoundation10/`（全局索引仅追加）；上游 6 文件未变；工作区已提交清洁；Stage35 未被开发分支自行归档；Stage36 未启动 |

> 说明：E7（开发阶段“未自行归档”）是开发期的保护检查，已在本次 `TASK-STAGE35-ARCHIVE-01` 归档任务中由归档分支正式归档取代；归档不改写 `verification_report.json` 历史证据。

## 6. 最终测试矩阵

| # | 测试 / 验证 | 命令 / 入口 | 最终结果 | 证据 |
|---|---|---|---|---|
| 1 | WP-01 数据契约测试（20 项） | `node tests/test_wp01_contract.mjs` | **20/20 PASS** | `outputs/wp01_contract_tests.json` |
| 2 | WP-02 六适配器测试（39 项） | `node tests/test_wp02_adapters.mjs` | **39/39 PASS** | `outputs/wp02_adapter_tests.json` |
| 3 | WP-03 主案例独立重算（52 项） | `node scripts/wp03_stage32_case.mjs` | **52/52 PASS** | `outputs/wp03/stage32_checks.json` |
| 4 | WP-04 Three.js 浏览器 QA（39 项） | playwright-cli `scripts/qa_eval.js` → `node scripts/wp04_qa_report.mjs` | **39/39 PASS** | `outputs/wp04/wp04_qa.json` |
| 5 | FIX-B Three.js 运行时元素回读（15 项） | Chrome headless WebGL2 逐帧 `getRuntimeElements()` | **15/15 PASS** | `outputs/wp04/stage32_runtime_elements.json` |
| 6 | Blender `.blend` 重开独立校验（104 项） | `blender --background outputs/wp05/stage35_stage32.blend --python visualization/blender/validate_stage35.py -- ...` | **104/104 PASS** | `outputs/wp05/blender_validate_report.json` |
| 7 | FIX-B 跨引擎逐元素比较（三向 127 项） | `node scripts/wp05_cross_engine.mjs` | **127/127 PASS** | `outputs/wp05/cross_engine_comparison.json` |
| 8 | FIX-B 位置篡改负向测试（侵蚀、沉积） | 同上（`negative_relocation_tests`） | **侵蚀、沉积均检出（detected=true）** | `outputs/wp05/cross_engine_comparison.json` |
| 9 | FIX-C 三维源序列逐帧有效性（300 帧） | `node scripts/wp06_cinematic_validate.mjs` | **300/300 有效帧，异常帧 0，孤立闪烁 0** | `outputs/wp06/cinematic_validation.json` |
| 10 | FIX-C 三维镜头 | 300 帧 Three.js WebGL2 实时截图序列 | **10.0 s，30 fps，300 帧** | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png`、`camera_manifest.json` |
| 11 | FIX-C Remotion 正式成片 | `npm run render:full` → `node scripts/wp06_verify.mjs` | **45.0 s，1920×1080，30 fps，1350 帧，h264 High，RENDERED** | `outputs/wp06/stage35_lesson_full_45s.mp4`、`wp06_render_report.json` |
| 12 | Remotion 代理版 / 静帧随机访问 / 抽帧 | `npm run render:proxy` / `wp06_stills_check.mjs` / `wp06_verify.mjs` | 代理版 45 s RENDERED；静帧 **8/8 相同**；抽帧 11 张 | `outputs/wp06/stage35_lesson_proxy_45s.mp4`、`stills_check.json`、`frames/` |
| 13 | WP-07 Gate A～E 综合验证（38 项） | `node scripts/wp07_verify_all.mjs` | **38/38 PASS**（A10/B8/C5/D7/E8） | `outputs/wp07/verification_report.json`、`logs/wp07_verify.txt` |

全部自动化检查只证明契约、结构、几何投影与跨引擎数值一致，**不构成物理验证或工程验证**。

## 7. Three.js、Blender、Cycles、Remotion 的职责与验证边界

| 引擎 / 工具 | 职责 | 已验证范围 | 边界（不得宣称） |
|---|---|---|---|
| Three.js r160（独立 viewer，vendored） | 只读消费 6 个 payload 的独立浏览器 viewer；WebGL2 渲染；URL 随机访问 | 浏览器 QA 39/39；运行时回读 15/15；FIX-C 三维镜头的真实画面来源 | 不做物理计算；软件渲染（swiftshader）回读不代表 GPU 硬件路径；运行时回读与 Blender 数值一致 ≠ 物理正确 |
| Blender 4.5.10 LTS | 从同一 payload 只读导入（非求解）；7 帧 × 9 对象逐帧显隐；保存 `.blend` 重开独立校验 | 重开校验 104/104；`.blend` SHA256 `7af09174…`；float32 顶点容差 1e-5 m（实测 <1e-6 m） | 未运行任何求解器；不修改上游数据；重开校验证明的是导入保真与数据一致，非物理正确性 |
| Cycles（Blender 内渲染器） | 视觉渲染 Stage32 frame 6 与 frame 0 两张 PNG（GPU CUDA，GTX 1060 6GB，48 samples，OIDN，1280×720，AgX） | 2 张 PNG 实际渲染且哈希一致 | **仅完成两张静态渲染**，未做 7 帧全序列/动画渲染、跨设备对比或性能基准（GAP-221 OPEN）；渲染结果仅视觉表达，无科学计算含义 |
| Remotion 4.0.550 / React 18.3.1 | 数据驱动综合动画 `Stage35Lesson`（1920×1080 / 30 fps / 1350 帧 / 45 s）：CH1–CH7 数值图表（数据来自真实 payload 抽取的 `lesson_data.json`）、CH8 来源与验证、CH9 真实三维镜头（10 s，`OffthreadVideo` 播放 `stage35_cinematic_3d.mp4`） | 正式版/代理版均 RENDERED；静帧随机访问 8/8；11 张抽帧；渲染时不注入数值 | CH9 是**离线逐帧 WebGL 渲染**（300 帧 PNG → H.264），**不是实时三维录制**；无 ProRes/透明通道/多语言字幕（GAP-222 OPEN）；不含物理模拟；相机连续运动不代表物理过程连续 |

跨引擎对照边界：Three.js ↔ Blender ↔ payload 逐元素对照（127/127）**仅覆盖 Stage32 主案例 7 帧**；Stage29/31/33/34 仅做契约验证与 viewer/Blender 冒烟，未完成全量逐帧跨引擎比较（GAP-223 OPEN）；Stage30 无几何。

## 8. 正式视频与三维源序列哈希

| 产物 | 路径（相对 `experiments/TerrainFoundation10/`） | 规格 | SHA256 |
|---|---|---|---|
| Remotion 正式成片 | `outputs/wp06/stage35_lesson_full_45s.mp4` | 45.0 s，1920×1080，30 fps，1350 帧，h264 High，6,189,090 B | `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191` |
| Remotion 代理版 | `outputs/wp06/stage35_lesson_proxy_45s.mp4` | 45.0 s，960×540，30 fps，1350 帧，1,176,854 B | `0eba542ff39f5ac472b47cd4302e280bff84968d703f192cd844ae544d6c3206` |
| 三维源序列 | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png` | 300 帧，30 fps，10.0 s，960×540 源序列；逐帧有效 300/300，异常帧 0 | 逐帧有效性见 `outputs/wp06/cinematic_validation.json`（verdict=PASS） |
| 三维源视频 | `visualization/remotion/public/stage35_cinematic_3d.mp4` | 10.000 s，960×540，30 fps，300 帧，h264，2,966,537 B | `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73` |
| Blender `.blend` | `outputs/wp05/stage35_stage32.blend` | 1,683,430 B | `7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19` |

> 哈希均在归档分支工作区对远程已提交文件重新计算核验，与 `outputs/wp06/wp06_render_report.json`、`outputs/wp05/blender_import_report.json`、`STAGE35_FIX01_DELIVERY_REPORT.md` 记录一致。

## 9. 真实性等级和科学限制

### 9.1 真实性等级（原样保留，Stage35 不提升任何上游等级）

| 阶段 | 真实性标签 | 内容 |
|---|---|---|
| Stage29 | `P1_KINEMATIC_MASS_TRANSFER` | 静态 DEM 单帧，17×17 非等距节点，账本 unavailable |
| Stage30 | `R0_RESEARCH` | 研究阶段，`research_only`，0 帧 0 通道 |
| Stage31 | `P2_KINEMATIC_MASS_TRANSFER` | 单步 before/after 双场，不虚构时间轴 |
| Stage32 | `P2_EMPIRICAL_PROCESS` | 主案例，7 个真实快照（step 0/20/…/120），CA 对照 P0/P1 |
| Stage33 | `P2_TEACHING_APPROXIMATION` | 1D 教学近似，60 帧，14 通道，账本 conceptual |
| Stage34 | `P2_EMPIRICAL_PROCESS` | 1D 岸线，20 帧，V14 仍 PARTIAL |

### 9.2 必须原样保留的科学限制

- **Stage32 是未标定参数的合成教学沙丘**（`UNCALIBRATED_SYNTHETIC_TEACHING`），不是真实风况/输沙观测验证结果。
- **Stage35 是只读表现层，不是新的侵蚀求解器**；不生成跨过程合成场，不做风沙—坡面—冰川—海岸耦合求解。
- **Three.js 与 Blender 数值一致，不等于物理正确**；跨引擎一致只证明同一 payload 在两个引擎中被保真读取、投影与展示。
- **Cycles 只完成两张静态渲染**（frame 6、frame 0），不代表全序列渲染；Cycles 输出仅为视觉表达。
- **CH9 是离线逐帧 WebGL 渲染**（300 帧 → H.264），**不是实时三维录制**；相机时间轴与物理时间轴分离，地形只在真实快照间硬切换。
- **Stage29/31/33/34 尚未完成全量逐帧跨引擎比较**（仅契约验证与冒烟）；跨引擎逐元素比较仅覆盖 Stage32。
- 不宣称 `PHYSICS_VALIDATED` 或 `ENGINEERING_VALIDATED`；不宣称 P3、预测能力、工程依据或决策依据；无外部科学审阅、无实测数据标定。
- 本归档是技术成果的带披露限制验收（`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`），不代表所有 GAP 已关闭。

## 10. GAP-215～224 状态（全部 OPEN）

| GAP | 主题 | 状态 | 归档说明 |
|---|---|---|---|
| GAP-215 | 表现层不含物理求解，跨过程耦合仅表达层编排 | **OPEN** | 未关闭；Stage35 仍为只读表现层 |
| GAP-216 | Stage30 R0 研究阶段无求解输出，无法提供动态地形或数值通道 | **OPEN** | 未关闭；Stage30 仍 `research_only`（0 帧 0 通道） |
| GAP-217 | Stage29 静态单帧与 Stage31 单步 before/after 无连续时间序列 | **OPEN** | 未关闭；未为动画补帧 |
| GAP-218 | Stage32 主案例为合成教学沙丘、参数未标定；CA 对照为 P0/P1 | **OPEN** | 未关闭；真实性不升级 |
| GAP-219 | Stage33 上游动画时间元数据矛盾且账本为 conceptual | **OPEN** | 未关闭；未修改上游 |
| GAP-220 | Stage34 V14 仍 PARTIAL（第三类地貌缺失、无一一单元对应） | **OPEN** | 未关闭；V14 保持 PARTIAL |
| GAP-221 | Cycles 仅视觉渲染 2 帧，未做全序列/动画渲染 | **OPEN** | 未关闭；归档仅固化 2 张静态渲染事实 |
| GAP-222 | Remotion 动画未录制实时三维视角（FIX-01 更新：已接入 10 s 离线三维镜头，仍非实时录制） | **OPEN** | 未关闭；无 ProRes/透明通道/多语言字幕；CH9 为离线逐帧 WebGL 渲染 |
| GAP-223 | 跨引擎全量逐帧对照仅覆盖 Stage32，其余阶段为契约+冒烟（FIX-01 更新：Stage32 127/127） | **OPEN** | 未关闭；Stage29/31/33/34 仍未全量逐帧对照 |
| GAP-224 | 真实数据标定、外部科学审阅与工程/预测用途验证未完成 | **OPEN** | 未关闭；不宣称物理验证或工程验证 |

- 本次归档任务**未新增、未关闭、未合并、未重编号任何 GAP**；`STAGE35_GAP.md` 原样保留（GAP-222/223 已含 FIX-01 更新说明）；`00_Overview/GAPS.md` 中 GAP-215～224 全部为 `OPEN`，GAP-222/223 的现状说明同步为 FIX-01 事实，并追加 Stage35 归档记录。

## 11. 历史 GAP 状态核验与保护情况

- 已逐行核对全局 `00_Overview/GAPS.md`（共 224 条 GAP 记录）：GAP-001～214 中 7 条为 **CLOSED**（GAP-001、GAP-002、GAP-003、GAP-004、GAP-005、GAP-017、GAP-063），207 条为 **OPEN**；GAP-215～224 共 10 条全部 **OPEN**；全表合计 CLOSED 7 / OPEN 217。
- GAP-001～214 的历史状态保持归档前原样，未统一重置或覆盖；其中原已 CLOSED 的条目继续 CLOSED，原 OPEN 的条目继续 OPEN。GAP-215～224 全部 OPEN。本次归档不关闭、不合并、不重编号任何 GAP。
- 本次归档未修改任何历史 GAP 的编号、状态、关闭证据与关闭条件，也未改写其原文；对 GAP-215～224 仅同步 GAP-222/223 的当前进展说明（状态保持 OPEN），其余 8 条原文未改。
- `STAGE35_GAP.md` 与全局 `00_Overview/GAPS.md` 中 GAP-215～224 的编号与 OPEN 状态一致；Stage29～34 的 GAP 文本与归档成果未修改。
- 归档只读写 Stage35 归档文档与全局索引/状态同步文件，未触碰任何历史阶段归档目录。

## 12. 最终归档提交与 HEAD

| 项 | 值 |
|---|---|
| 归档分支 | `archive/stage35-ero-07` |
| 归档分支创建基线 | `74f77af2eca7b81d2d181afb4d8d58d8c0731647`（FIX-01 最终开发 HEAD） |
| 归档提交信息 | `archive(stage35): preserve ERO-07 accepted deliverables` |
| 最终归档提交（归档提交 SHA） | `db7705d2b52a15cd825e4a313f829c156b3d63fc`（提交信息 `archive(stage35): preserve ERO-07 accepted deliverables`） |
| SHA 回填提交 | `00c9edb6d15afd0d9f17552e94098a45f26799c1`（`docs(stage35): backfill archive commit SHA`，父提交 `db7705d2…`），仅回填归档提交 SHA 与最终 HEAD 说明 |
| 初始归档最终 HEAD | `00c9edb6d15afd0d9f17552e94098a45f26799c1`（TASK-STAGE35-ARCHIVE-01 完成时的分支 HEAD = SHA 回填提交；**初始归档最终 HEAD ≠ 归档提交** `db7705d2…`，因为归档提交之后还有 SHA 回填提交） |
| 本次文档修正基线 | `00c9edb6d15afd0d9f17552e94098a45f26799c1`（= 初始归档最终 HEAD） |
| 归档后文档修正提交 | `769dd700c2e820dda0cf4c2bfc5ee7883a3ed95e`（`docs(stage35): correct historical gap states and archive head`，TASK-STAGE35-ARCHIVE-02-FIX；本次修正前远程 HEAD / 父提交） |
| 文档修正提交后的当前分支 HEAD | 以最终推送后的远程分支 ref（`origin/archive/stage35-ero-07`）为准（`docs(stage35): reconcile changelog gap history`，TASK-STAGE35-ARCHIVE-03-FIX）；本提交不预写自身 SHA，精确 SHA 见 TASK-STAGE35-ARCHIVE-03-FIX 交付报告与远程分支核验 |
| 验证快照 HEAD（`verification_report.json` 的 `git.head`） | `7a790a7fbefac21e69b12974d786ee2d70935cdd` |
| 主要技术证据提交 | `7a790a7fbefac21e69b12974d786ee2d70935cdd` |
| FIX-01 最终开发 HEAD | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` |
| Stage34 归档基线 | `e7b162db3f4c109bdf2e70613b036bd52eaf1685`（`archive/stage34-ero-06`，未变） |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未变） |

归档分支变更文件（相对 FIX-01 最终开发 HEAD `74f77af`）：

- 修复：`experiments/TerrainFoundation10/STAGE35_ARCHIVE_PREPARATION.md`、`experiments/TerrainFoundation10/evidence/EVIDENCE_INDEX.md`、`experiments/TerrainFoundation10/STAGE35_FIX01_DELIVERY_REPORT.md`
- 新增：`experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md`、`experiments/TerrainFoundation10/STAGE35_ARCHIVE_MANIFEST.md`
- 全局同步：`00_Overview/INDEX.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/CHANGELOG.md`、`00_Overview/GAPS.md`
- 技术成果、测试证据、视频、`.blend`、三维源序列与 Stage26～34 历史归档均未修改。

## 13. 正式验收结论

- **结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**（技术成果带披露限制验收通过并正式归档；阶段状态 `ARCHIVED`）。
- 该结论**不代表 GAP-215～224 已关闭**（全部保持 OPEN），也不代表达到 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 或任何 P3 等级。
- 后续学习只能只读引用归档成果；**不启动 Stage36、不合并到 `main`、不追加其他任务**，归档完成后停止并等待独立审核。