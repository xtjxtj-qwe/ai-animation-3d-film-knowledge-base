# Stage35 · 最终验收矩阵（WP-07）

> 任务：`TASK-STAGE35-ERO-07-01`｜分支：`learning/terrain-foundation-10`｜基线：`archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`
> 结论（建议）：**READY_WITH_DISCLOSED_LIMITATIONS**（等待独立审核；**未归档 Stage35**，未启动 Stage36）。
> 真实性：主案例 Stage32 `P2_EMPIRICAL_PROCESS` 不升级；Stage35 为只读表现层，不宣称物理验证、工程依据或预测能力。

## 1. 真实性等级表（原样保留，不继承不升级）

| 上游阶段 | Stage35 真实性标签 | 状态 | 帧 | 通道 | 备注 |
|---|---|---|---|---|---|
| Stage29 | `P1_KINEMATIC_MASS_TRANSFER` | available | 1（静态） | 8 | 17×17 `grid_nodes`，非等距 dx=190.332348 / dy=276.35 m，账本 unavailable（不补零） |
| Stage30 | `R0_RESEARCH` | research_only | 0 | 0 | 无求解器、无数值输出，仅研究文档哈希/算法/工具目录/GAP-208～214/能力边界 |
| Stage31 | `P2_KINEMATIC_MASS_TRANSFER`（P1/P2 分项保留） | available | 1（单步 before/after） | 4 | 不虚构时间轴；relaxation 账本闭合；slide 账本独立保存 |
| Stage32 | `P2_EMPIRICAL_PROCESS` | available | 7（真实快照 step 0/20/…/120） | 10 | 主验证案例；CA 对照为 P0/P1；合成教学沙丘、参数未标定 |
| Stage33 | `P2_TEACHING_APPROXIMATION` | available | 60 | 14（13+`V_ice`） | 1D 剖面；账本 conceptual；上游动画时间矛盾已披露 |
| Stage34 | `P2_EMPIRICAL_PROCESS` | available | 20 | 10 | 1D 岸线；bulk 账本闭合；solid/mass 原文保留；V14 仍 PARTIAL |

## 2. 工作包验收矩阵

| WP | 交付物 | 验收标准 | 结果 | 证据 | 说明 |
|---|---|---|---|---|---|
| WP-00 | `STAGE35_BASELINE_AUDIT.md`、`STAGE35_ASSET_INVENTORY.md`、`STAGE35_SCOPE_AND_GAP.md` | 基线/分支/工作区/main/历史保护核验；上游资产盘点（来源阶段/文件/分支/提交/SHA256/Schema/单位/网格/时间/真实性/参数/插值说明） | **PASS** | 文档 + 提交 `d89514a` | 提交 `d89514a` 位于基线之上 |
| WP-01 | `visualization/schema/stage35-visualization-v1.schema.json`、`channel_identity.json`、`validate_payload.mjs`、`STAGE35_DATA_CONTRACT.md`、`tests/test_wp01_contract.mjs` | 独立 Schema；可执行验证器；契约文档；负向测试拒绝非法输入；Stage33 `V_ice` 登记；research_only 规则 | **PASS** | `outputs/wp01_contract_tests.json` 13/13（FIX-01 扩至 20/20，CT-N12 重哈希后按数值类别失败） | 提交 `fe418ac`；FIX-01 见测试报告 |
| WP-02 | `src/adapters/*.mjs`（6 适配器 + 公共模块 + 注册表）、`scripts/build_payloads.mjs`、`tests/test_wp02_adapters.mjs`、`outputs/payloads/*.json` | 六阶段只读适配；5 类测试；父子哈希链；单位/布局/时间/真实性保留；Stage30 不制造数据；上游不改 | **PASS** | `outputs/wp02_adapter_tests.json` 39/39；`outputs/payloads/build_report.json`（6 payload 往返验证 PASS） | 提交 `98bb1e6` |
| WP-03 | `scripts/wp03_stage32_case.mjs`、`outputs/wp03/*` | Stage32 真实快照为主案例；逐帧体积/账本/剖面独立重算；不插值 | **PASS** | `outputs/wp03/stage32_checks.json` 52/52；`stage32_case_manifest.json` | 提交 `b5ae1f5` |
| WP-04 | `visualization/threejs/`（独立 viewer + vendored three r160）、`scripts/qa_eval.js`、`scripts/wp04_qa_report.mjs`、`outputs/wp04/*` | 真实浏览器 WebGL QA；6 payload 可读；随机访问可复现；关键帧截图目视检查；不篡改科学数据 | **PASS** | `outputs/wp04/wp04_qa.json` 39/39；`wp04_url_access.json`；10 张截图 | 提交 `b5ae1f5`（QA 扩展随 WP-05 提交） |
| WP-05 | `visualization/blender/import_stage35.py`、`validate_stage35.py`、`scripts/wp05_cross_engine.mjs`、`outputs/wp05/*` | Blender 读取同一 payload；几何/沙层/侵蚀沉积/剖面/时间轴/账本/来源；保存 `.blend` 重开；逐帧显隐；Cycles 实际渲染；Blender↔Three.js 数值对照 | **PASS** | `blender_validate_report.json` 104/104；`cross_engine_comparison.json` FIX-01 83/83→127/127（五通道逐元素 + 位置篡改负向）；`blender_import_report.json`（2 张 Cycles PNG） | 提交 `a952217`；FIX-01 见 `STAGE35_FIX01_FIX_B_ELEMENTWISE.md` |
| WP-06 | `visualization/remotion/`（`Lesson.tsx`、`lesson_data.json`、`cinematic_data.json`、public 真实引擎图与三维序列）、`scripts/wp06_prepare.mjs`、`wp06_cinematic_validate.mjs`、`wp06_cinematic_prepare.mjs`、`wp06_stills_check.mjs`、`wp06_verify.mjs`、`outputs/wp06/*` | 1920×1080、30 fps、30～45 s；数据驱动；数值来自真实 payload；随机访问可复现；代理版与正式版状态分别记录；CH9 真实三维镜头 | **PASS** | `wp06_render_report.json`（FIX-01 proxy/full 45 s）；`cinematic_validation.json`（300/300 有效）；8 张视频关键帧 + CH9 开始/中间/结束 | 提交 `209722e`；FIX-01 见 `STAGE35_FIX01_FIX_C_CAMERA.md` |
| WP-07 | 本报告、`STAGE35_TEST_REPORT.md`、`STAGE35_GAP.md`、`STAGE35_VISUAL_REVIEW.md`、`STAGE35_ARCHIVE_PREPARATION.md`、`evidence/EVIDENCE_INDEX.md`、`README.md`、`scripts/wp07_verify_all.mjs`、全局索引更新 | 文档齐全；Gate A–E；保护检查；GAP 登记；不自行归档 | **PASS** | `outputs/wp07/verification_report.json` 38/38 | 见下节 |

## 3. Gate A–E 汇总

| Gate | 状态 | 关键指标 |
|---|---|---|
| A 数据契约 | **PASS** | WP-01 FIX-01 20/20；WP-02 39/39；6 payload 验证器 PASS 且 payload_hash 可复算；Stage30 research_only 0 帧 0 通道 |
| B 科学数据完整性 | **PASS** | WP-03 52/52；上游 6 个输入 SHA256 未变；Stage32 账本闭合最大残差 0；Stage31/34 闭合；Stage29 unavailable / Stage33 conceptual 未补零 |
| C 跨引擎一致性 | **PASS** | Three.js QA 39/39；Blender 重开 104/104；三向对照 FIX-01 127/127（五通道逐元素、位置篡改负向）；Cycles 2 帧 PNG 哈希一致 |
| D 动画 | **PASS** | 代理版/正式版 FIX-01 45 s 均 RENDERED 且元数据匹配；静帧随机访问哈希一致；lesson_data/cinematic_data 哈希链一致；CH9 三维序列 300/300 有效 |
| E 保护 | **PASS** | 分支/基线/`main` 正确；改动全部在 `experiments/TerrainFoundation10/`；未归档 Stage35；未启动 Stage36 |

## 4. 禁止事项逐条核对

| 禁止事项 | 核对结果 | 证据 |
|---|---|---|
| 不新建侵蚀求解器 | 未新建；仅适配器 + 表现层 | `src/adapters/` 无求解代码；`STAGE35_SCOPE_AND_GAP.md` |
| 表现层不篡改原始科学数据 | 适配器只读上游文件；上游 6 文件 SHA256 未变；payload 通道 `display_transform=identity` | `verification_report.json` B2；`channel_identity.json` |
| P0/P1/P2 → P3 | 未发生；六阶段标签原样 | `outputs/payloads/*.json` 与 `channel_identity.json` |
| `NOT_RUN` → PASS | 无 NOT_RUN 项被写成 PASS；未运行事项如实列于测试报告 §5 | `STAGE35_TEST_REPORT.md` §5 |
| `PARTIAL` → PASS | Stage34 V14 仍 PARTIAL，未改上游、未宣称 PASS | GAP-220；Stage34 归档未修改 |
| 几何验证写成物理验证 | 所有文档明确“几何/契约/跨引擎一致 ≠ 物理验证” | 本表、测试报告、README |
| 粒子/Shader/材质/波纹/视觉位移冒充科学计算 | Remotion 仅 UI 透明度/进度为时间函数，数值全部来自 payload；地图/剖面/账本随真实快照跳转，无帧间数值插值 | `scripts/wp06_prepare.mjs`、`Lesson.tsx`、`lesson_data_manifest.json` |
| 混用不同阶段体积/质量/孔隙率/时间单位 | 每阶段账本口径独立（Stage31 relaxation / Stage32 sand / Stage33 conceptual / Stage34 bulk + solid/mass 原文） | `STAGE35_DATA_CONTRACT.md` §4 |
| 为统一接口修改原始求解器数据 | 未修改任何上游文件；适配器不写回 | B2 上游哈希核对 |
| 不自行归档 Stage35 / 不启动 Stage36 | 未创建归档报告/清单；`experiments/TerrainFoundation11` 不存在 | `verification_report.json` E7/E8 |

## 5. 不宣称清单

- 不宣称任何阶段达到 P3、`PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED`。
- 不宣称 Stage32 风沙输运、Stage33 冰流、Stage34 岸线、Stage31 坡面、Stage29 地形为真实物理预测或工程依据；参数未标定，Stage32 为合成教学沙丘。
- 不宣称 Stage30 具备求解能力或数值输出。
- 不宣称跨过程物理耦合已实现；Stage35 只是表达层编排。
- 不宣称 Blender Cycles 渲染结果具有科学计算含义（仅视觉表达）。
- 不宣称 Remotion 动画为实时三维 WebGL 录制或具备物理模拟能力。
- 不宣称 Stage34 V14 PARTIAL 已解决。
- 不宣称已完成独立审核或正式归档。

## 6. 总体结论

- **建议：READY_WITH_DISCLOSED_LIMITATIONS**（等待独立审核）。
- 已披露限制见 `STAGE35_GAP.md`（GAP-215～224，全部 OPEN）；历史 GAP 全部保持 OPEN，未关闭/合并/重编号。
- 归档动作（归档分支、归档提交、全局状态升级为 ARCHIVED）**未执行**，需用户明确授权与独立审核通过后另行任务。
