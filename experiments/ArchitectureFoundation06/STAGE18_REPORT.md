# STAGE 18 阶段报告：ARCH-18 地下结构、防水与回填

> 仓库：`https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
> 分支：`learning/architecture-foundation-06`
> 基线：`9ccf9913a5dfb7392163021ae8d7b98aa0426702`（远程 `learning/architecture-foundation-05` 当前 HEAD）
> 实验目录：`experiments/ArchitectureFoundation06/`
> 阶段状态：**开发完成 / 待独立审核**（未宣称“正式通过 / 已归档”）
> 真实性等级：**STRUCTURE_VALIDATED**（同时满足 GEOMETRY_VALIDATED）
> 统一契约：`CONVENTIONS.md`；唯一参数源：`config/basement.js`
> 权威运行记录：`logs/final_run_ARCH18.log`；结果 JSON：`validation/*.json`

---

## 1. 任务范围与执行原则

本阶段完成 ARCH-18「地下结构、防水与回填」完整基础学习，不是“简单地下室外观模型”，也不是地下工程设计：

1. **先理解真实构造再建模**：八课以地下空间、结构体系、分层构造、防水体系、节点、基坑与回填、施工阶段、程序化综合为顺序。
2. **层次显式化**：底板、外墙、顶板的结构层/防水层/保护层是独立几何对象，`wp_covers` / `wp_protected_by` / `wp_continuous` 表达覆盖、保护与连续关系，不用“贴一层材质”冒充防水学习。
3. **节点实体化**：墙底交接、施工缝/后浇带、穿墙套管三类节点有独立构件层次与空间位置（止水钢板、止水带、套管、翼环），不用文字标签代替构造。
4. **土与水的关系显式化**：基坑、坑底、地下水位、肥槽、分层回填、顶板覆土与地面恢复均为场景对象；全部标注教学假设，不是勘察数据。
5. **施工过程真实变化**：S00～S09 状态机驱动构件出现/长高/隐藏/拆分，禁止仅相机移动。
6. **不越级声明**：无地勘、水压力、抗浮、土压力、结构承载力、防水等级规范符合性、支护稳定与压实度验证，不标记 PHYSICS_VALIDATED 或 ENGINEERING_VALIDATED。

## 2. 八课与知识交付对照

| 任务书要求 | 实际交付 | 证据 |
|---|---|---|
| 八课独立文档 | `lessons/ARCH-18-01`～`08` + `GLOSSARY.md` | 各课含学习目标/关键概念/真实构造逻辑/三维建模方法/常见错误/验证方法/可复用资产/未解决问题 |
| 地下结构构件与空间组织知识 | `knowledge/KNOWLEDGE_UNDERGROUND_STRUCTURE.md` | 底板/外墙/内墙/柱梁/顶板/地上主体关系 |
| 防水体系与节点知识 | `knowledge/KNOWLEDGE_WATERPROOF_SYSTEMS_AND_NODES.md` | WP_A/WP_B 两套体系 + 三类节点 |
| 施工顺序与状态变化知识 | `knowledge/KNOWLEDGE_CONSTRUCTION_SEQUENCE.md` | S00～S09 与阶段互斥 |
| 程序化建模方法 | `knowledge/KNOWLEDGE_PROCEDURAL_BASEMENT_MODELING.md` | 参数源/生成器/状态机/渲染链 |
| 真实性与常见错误清单 | `knowledge/KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md` | 等级口径、错误模式、GAP |
| 新 GAP 独立编号 | `00_Overview/GAPS.md` GAP-130～143 | 全部 OPEN；GAP-123～129 未动 |
| 总览同步但不提前归档 | `00_Overview/{INDEX,ROADMAP,CHANGELOG}.md` | ARCH-18 = 开发完成 / 待独立审核；ARCH-19 未开始 |

## 3. 参数源与场景

- 唯一参数源：`config/basement.js`（IIFE，浏览器 `ARCHKB.basementParams`，Node `module.exports`），顶层 `meta/site/soil/basement/waterproof/nodes/pit/backfill/stages/timeline/assumptions`。
- 场地 60000×44000 mm，室外地坪 0；地下室 36000×24000 mm，默认 1 层（参数支持 1~2 层）。
- 底板顶 -5200、底 -6042；其下依次保护层 50 / 防水层 8 / 垫层 100（垫层底 -6200）；顶板 -1100~-600；外墙 350、内墙 200；柱 600×600；梁 300×600。
- 防水体系 A：外贴卷材 8 + 保护层 50；体系 B：涂料 4 + 保护层 30 + 找平层 24；两体系叠合总厚 58 mm。
- 基坑 11200~48800 × 9200~34800，坑底 -7200；肥槽 800；地下水位 -2000；回填 5×1440 至地坪；顶板覆土 500。
- 土层五层边界与 ARCH-17 教学假设一致（0/-800/-3200/-7000/-13500/-22000）。
- 场景键：`FULL`、`SECTION`、`WP_A`、`WP_B`、`NODE_WALL_SLAB`、`NODE_JOINT`、`NODE_PIPE`、`BACKFILL_BEFORE`、`BACKFILL_DURING`、`BACKFILL_AFTER`；哈希 schema `arch18-full-v1`（几何 hash + 全量 hash）。

## 4. 模型结构检查（每场景 52 项）

`tests/run_model_checks.js` 对 10 场景各自运行同一套 52 项检查（`src/validation/checks.js`），分类为：

| 组 | 数量 | 检查内容 |
|---|---:|---|
| OV | 5 | schema/单位/等级、ID 唯一、bbox 有效、真实性标记、未越级 |
| ST | 8 | 底板—外墙—顶板关系、支承关系、柱/内墙范围、垫层与顶板标高、地上主体连接 |
| WP | 11 | 防水层与保护层存在、底板/侧墙防水标高与层次、四类防水关系、两体系配置、层序 |
| NT | 8 | 墙底/后浇带/穿墙节点构件、套管同轴、翼环相交、节点关系与教学标记 |
| EX | 5 | 坑底低于底板、肥槽宽度、水位在土层内、土层连续、水位参数一致 |
| BF | 6 | 回填存在、不侵入地下室内部、不超地坪、覆土位置、回填关系、层数 |
| SG | 5 | 阶段数与时轴、状态不回退、回填/顶板不提前、可见构件单调 |
| HS | 4 | 哈希格式、同参重建一致、载荷字段、场景标签 |

核心模型层实测：**52/52 × 10 场景 = 520/520**（实现阶段冒烟复核，最终以 `validation/model_structure_checks.json` 与 `logs/model_checks.log` 为准）。

## 5. 负向测试、哈希与稳定性

`tests/run_node_tests.js`：**60/60**（checks 调用、阶段列表、状态字段、单调性/互斥、真实变化、节点结构、ID 与关系端点、真实性边界）；日志 `logs/node_tests.log`，结果 `validation/node_test_results.json`。

`tests/run_negative_tests.js`：**14/14** 个真实变异用例全部被目标组检查检出。基线检查通过 → 变异 → 重跑 → 断言目标分组新增失败：`NEG-01` 删除全部 WP_A 防水层→WP01；`NEG-02` 防水/保护层 `layer_index` 颠倒→WP11；`NEG-03` 删除 `wp_continuous`→WP09；`NEG-04` 外墙水平错位 600mm→ST01；`NEG-05` 回填侵入地下室内部→BF02；`NEG-06` 管道偏离套管 800mm→NT04；`NEG-07` 阶段 S07/S08 互换→SG02；`NEG-08` 底板负厚度→OV03/ST01；`NEG-09` 顶板错位 500mm→ST01；`NEG-10` 水位标高篡改→EX05；`NEG-11` 基坑越界→EX04；`NEG-12` 删除 `backfills` 关系→BF05；`NEG-13` 翼环偏离套管→NT05；`NEG-14` 删除 `wp_protected_by`→WP08。日志 `logs/negative_tests.log`，结果 `validation/negative_test_results.json`。

`tests/run_hash_tests.js`：**8/8**（同参一致、10 场景哈希互异、几何/关系/attrs 敏感性、载荷排序、8 类非法参数拒绝、哈希契约）；日志 `logs/hash_tests.log`，结果 `validation/hash_test_results.json`。全量哈希 schema `arch18-full-v1`；FULL `2d59cdf5`/`b63d554a`，SECTION `ba431a4d`/`ae5864a2`，WP_A `2b438237`/`b3e7dcc0`，WP_B `3da8531f`/`62105bda`，NODE_WALL_SLAB `79c760fc`/`fca1e030`，NODE_JOINT `728985af`/`edfef264`，NODE_PIPE `737b8630`/`a6beb008`，BACKFILL_BEFORE `f5d55f1b`/`6b1dfa5d`，BACKFILL_DURING `c6a96e09`/`c79c87a0`，BACKFILL_AFTER `a35ef673`/`aaaeb39c`。

`tests/check_document_consistency.mjs`：**8/8**（八课、术语表+5 知识、GAP-130～143 连续且登记、ARCH-18 状态未越级、ARCH-01～17 未改、无提前归档声明、真实性等级、参数假设声明）；日志 `logs/document_consistency.log`，结果 `validation/document_consistency_report.json`。

## 6. 浏览器 QA、场景与视频

`tests/run_browser_qa.mjs`（headless Chrome CDP，1280×720 WebGL）：**30/30 PASS**，页面错误 0；覆盖 10 场景切换、S00～S09 阶段真实构件变化、8 类显隐层、X/水平剖切、相机预设、浏览器与 Node 十场景哈希一致。结果 `validation/browser_qa_report.json`、`validation/browser_stage_samples.json`，日志 `logs/browser_qa.log`。

`tests/capture_scene.mjs`：**20/20**（8 视图 + 12 关键帧，全部 nonBg>0.05、glError=0、visible>0）；文件在 `renders/views/`、`renders/keyframes/`，结果 `validation/scene_screenshots.json`，日志 `logs/capture_scene.log`。

`tests/render_plates.mjs` → Remotion 4 `BasementLesson`：逐帧调用真实 Three.js 场景，连续改变场景/阶段/剖切与相机轨道，输出 360 张 1280×720 JPEG 底片（`renders/plates/`，报告 `plate_report.json`）；再由 `src/remotion/index.tsx` 叠加六章字幕、阶段标签、真实性标识与进度条，得 `renders/ARCH18_basement_lesson.mp4`。H.264 / yuvj420p / 1280×720 / 30 fps / 360 帧 / **12.000 s** / 1,496,450 B / SHA256 `565bcd58269472f19c7c76b6f3e50f67e6d38c1b510b89392e73f7896d22ba3a`；无音轨。

`tests/check_video.mjs`：**5/5 PASS**——V01 文件存在、V02 编码/分辨率/帧率、V03 360 帧/12.000 s、V04 六个解码抽帧互异、V05 全片无 ≥0.5 s 冻结段（freezedetect hits=0）。结果 `validation/video_render_report.json`，日志 `logs/video_check.log`；渲染日志 `logs/render_plates.log`、`logs/remotion_render.log`。

## 7. Blender 几何检查与资产

`tests/blender_build_check.py`（Blender 4.5 headless，输入 `assets/model_dump.json`）：**85/85 PASS**（构件数量、尺寸有效、外形误差 ≤2 mm、底板—外墙—顶板竖向范围、防水与保护层次序、套管/管道同轴、翼环相交、回填不侵入地下室内部、水位标高、资产保存与导出等）。资产 `assets/basement_library.blend`（5,807,701 B，SHA256 `150ac3299e3d94ef9c917761e114b09c618957a814f6733ff3b586f743a358bc`）与 `assets/basement_library.glb`（815,388 B，SHA256 `488dc3ba26f26efad0f10f08e4b87f837e3f2028c916814fc6dc1740bd6c6c86`）；模型导出 `assets/model_dump.json` SHA256 `1274170955eb29c19d5c6b3a100a5653a5fee99918ee65795abb5d19f94ec0f0`。结果 `validation/blender_geometry_report.json`，日志 `logs/blender_checks.log`。

说明：Blender 资产是按 `model_dump.json` 分层构造的独立立方体集合（mm→m，材质按层着色，根 Empty 记录 hash），用于几何检查与资产沉淀，**不含材质贴图、骨骼、真实开挖布尔或施工图节点**，不等同于美术成片模型。

## 8. SVG 图纸与施工阶段表达

`drawings/` 共 8 张 SVG，均标注 mm、图名、层次与教学假设声明：

| 图纸 | 内容 |
|---|---|
| `underground_space_section.svg` | 地下空间与室外地坪/首层/基础关系剖面 |
| `basement_structure_layers.svg` | 底板、外墙、内墙、柱梁、顶板结构分层 |
| `waterproof_systems_compare.svg` | WP_A 外贴卷材+保护层 与 WP_B 涂料+结构自防水+找平层对比 |
| `node_wall_slab.svg` | 墙底交接节点：附加层、防水层、保护层、止水钢板 |
| `node_joint.svg` | 施工缝/后浇带节点：后浇带与止水带 |
| `node_pipe.svg` | 穿墙管道节点：套管、管道、翼环 |
| `construction_timeline.svg` | S00～S09 施工阶段时间轴 |
| `excavation_backfill_section.svg` | 基坑、水位、肥槽、分层回填与覆土剖面 |

施工阶段由 `src/core/simulation18.js` 的 `stateAt(stage, scenario)` 驱动：S00 开挖 → S01 坑底处理 → S02 垫层 → S03 底板防水 → S04 底板结构 → S05 外墙 → S06 顶板 → S07 外墙防水 → S08 分层回填 → S09 地面恢复。每个阶段有真实构件出现/长高/隐藏；SG02 与负向测试 NEG-07 验证阶段不可互换，SG03/SG04 验证回填与顶板不提前，`final_audit` AUD-05/AUD-06 验证浏览器阶段样本与十场景哈希一致。

## 9. 真实性等级、能力边界与 GAP

**等级：STRUCTURE_VALIDATED（含 GEOMETRY_VALIDATED）。**
依据：几何尺寸、分类、构件空间关系、防水与保护层次序、节点同轴/相交、回填不侵入地下室内部、水位与坑底参数一致、施工阶段对象真实变化、确定性哈希。

**未进行（因此不高于 STRUCTURE_VALIDATED）**：地勘、地下水压力与渗流、抗浮、外墙土压力、结构承载力与裂缝、防水等级与规范符合性、基坑支护稳定、回填压实度与沉降、施工组织与安全。概念资料（GB 50108-2008、GB 50208-2011、GB 50010-2010(2015)、GB 50007-2011、JGJ 120-2012）仅用于术语与概念核对，未逐条实现或判定。

GAP-130～143 全部 OPEN，详见 `00_Overview/GAPS.md`；GAP-123～129 保持 OPEN，未被关闭、重编号或覆盖。

## 10. 复用与新增

| 类型 | 模块 | 说明 |
|---|---|---|
| 复用 | `ArchitectureFoundation01/src/core/units.js` | 单位、容差、稳定哈希；不改源文件 |
| 复用 | ARCH-17 土层边界数值与施工状态机范式 | 只复用范式与五层边界；新增地下结构/防水/回填语义，未复制场景改名 |
| 复用 | ARCH-17 Three.js / 浏览器 QA / Remotion / Blender / SVG 范式 | 复制范式到本阶段并改为 ARCH-18 资产、场景与图纸 |
| 新增 | `config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js` | 参数真值、程序化地下建筑模型、阶段状态机 |
| 新增 | `src/validation/checks.js`、`tests/*`、`validation/*` | 52 项分类检查、负向/哈希/浏览器/视频/一致性检查与日志 |
| 新增 | `lessons/*`、`knowledge/*`、`drawings/*`、`assets/*`、`renders/*` | 八课、五类知识、构造图、Blender 资产、教学视频 |

## 11. 提交、推送与保护证据

- **分支**：`learning/architecture-foundation-06`，由远程 `learning/architecture-foundation-05` 归档后 HEAD `9ccf9913a5dfb7392163021ae8d7b98aa0426702` 创建；未切到 `main`、未合并。
- **实现提交 SHA**：`84587a94f5aca91b3c93864004c58ea1549caeff`（本阶段全部新文件、总览同步与 `.gitignore` 例外，119 files changed, 22558 insertions(+), 8 deletions(-)）；推送至 `origin/learning/architecture-foundation-06`。
- **提交 SHA 回填**：回填提交把实现提交 SHA 写入本报告 §11 与 §12，不改代码/参数/资产/验证 JSON/视频；回填提交即分支最终 HEAD，以 `git rev-parse HEAD` 为准（不在同一提交内预写自引用 SHA）。
- **改动范围**：`.gitignore`（ARCH-18 日志入库与忽略规则）、`00_Overview/{CHANGELOG,GAPS,INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md`、`experiments/ArchitectureFoundation06/`（全部新文件）；无其他路径。
- **main 未修改**：本地与 `origin/main` 均 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（与任务前一致）。
- **ARCH-01～17 未修改**：相对基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`，`experiments/ArchitectureFoundation01`～`05` 输出为空（0 文件变更）；其归档提交与 ARCH-17 FIX-01/归档链保持不变。ARCH-17 模型、参数、视频、资产与验证证据未改。
- **GAP 未关闭**：GAP-123～129 全部 OPEN 且原文未改；GAP-130～143 全部 OPEN，登记于 `00_Overview/GAPS.md`；GAP-114 保持 OPEN。
- **真实性等级未改变**：仍为 `STRUCTURE_VALIDATED`（含 GEOMETRY_VALIDATED），未达且不得声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **ARCH-19 未启动**：仍为独立“未开始”必修课程；建筑基础体系总课程数仍为 19（16 原定 + 3 追加），未合并、未删减。
- **用户文件**：三个未跟踪 `.miora` 文件 `修复双扇门铰链与内外开启方向.miora`、`开始第九阶段任务.miora`、`第八阶段任务书.miora` 未加入提交，保持原样。
- **验证证据链**：模型 520/520、Node 60/60、负向 14/14、哈希 8/8、文档 8/8、浏览器 30/30、截图 20/20、Blender 85/85、视频 5/5、渲染清单通过、最终审计 32/32，均来自本阶段真实执行日志与 `validation/*.json`。

## 12. 最终交付核对

- [x] 新分支 `learning/architecture-foundation-06`、基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`、实验目录 `experiments/ArchitectureFoundation06/`
- [x] 八课独立文档 + 术语表 + 5 类正式知识文档，每份含 8 个必需小节
- [x] 唯一参数源、程序化模型、10 场景、两套防水体系、三类防水节点、基坑水位肥槽回填、S00～S09 施工状态机
- [x] 模型 10 场景 ×52 项 = 520/520；Node 60/60；负向 14/14；哈希 8/8；文档 8/8；浏览器 30/30；截图 20/20；Blender 85/85；视频 5/5；最终审计 32/32
- [x] 8 张 SVG 构造图、BLEND/GLB 资产、12 s 教学短片（360 帧、无冻结段、视频 SHA256 已记录）
- [x] 真实性等级 `STRUCTURE_VALIDATED`，未越级；GAP-130～143 全部 OPEN，GAP-123～129 未动
- [x] `INDEX.md` §42、`ROADMAP.md` V1.7/Stage 21/`CHANGELOG.md` 同步；状态为“开发完成 / 待独立审核”，未宣称通过/归档
- [x] 未修改 main、ARCH-01～17、ARCH-17 资产与证据；未启动 ARCH-19；未提交用户 `.miora` 文件
- [x] 完整基线 SHA、实现提交 SHA、测试结果与视频 SHA256 记录（§11）；全部日志与 JSON 入库

**待独立审核**：本阶段不自行宣布正式通过或归档；等待独立审核后再按新指令处理归档状态同步。
