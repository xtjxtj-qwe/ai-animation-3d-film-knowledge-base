# STAGE 18 阶段报告：ARCH-18 地下结构、防水与回填

> 仓库：`https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
> 分支：`learning/architecture-foundation-06`
> 基线：`9ccf9913a5dfb7392163021ae8d7b98aa0426702`（远程 `learning/architecture-foundation-05` 归档后 HEAD）
> ARCH-18-FIX-01 修正基线：`3edeec504cd90ae5420868fe6847c692cf353b6d`（本分支修正前 HEAD，已与远程核对 0/0）
> 实验目录：`experiments/ArchitectureFoundation06/`
> 阶段状态：**正式通过 / 已归档**（正式审核通过日期：2026-12-16；独立技术审核结论：正式通过）
> 技术审核 HEAD（归档前分支 HEAD）：`ea393ed10b0dbe970797fbdfd03808f5c65f7442`
> ARCH-18-FIX-01 修正提交：`64e9277d478a1a0cd9969d5d9283e571d2a59802`；ARCH-18-FIX-02 修正提交：`5312c5660e99a9365a25e7458a92286ac9a7736a`；ARCH-18-FIX-02-CLOSEOUT 提交：`ea393ed10b0dbe970797fbdfd03808f5c65f7442`
> 本次归档提交：`fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`（状态正式变更提交）；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准
> 真实性等级：**STRUCTURE_VALIDATED**（同时满足 GEOMETRY_VALIDATED）
> 统一契约：`CONVENTIONS.md`；唯一参数源：`config/basement.js`
> 权威运行记录：`logs/*.log`；结果 JSON：`validation/*.json`

---

## 1. 任务范围与执行原则

本阶段完成 ARCH-18「地下结构、防水与回填」完整基础学习，不是“简单地下室外观模型”，也不是地下工程设计：

1. **先理解真实构造再建模**：八课以地下空间、结构体系、分层构造、防水体系、节点、基坑与回填、施工阶段、程序化综合为顺序。
2. **层次显式化**：底板、外墙、顶板的结构层/防水层/找平层/保护层是独立几何对象，`wp_covers` / `wp_protected_by` / `wp_continuous` 表达覆盖、保护与连续关系，不用“贴一层材质”冒充防水学习。
3. **节点实体化**：墙底交接、施工缝/后浇带、穿墙套管三类节点有独立构件层次与空间位置（止水钢板、止水带、套管、翼环、大面防水、管根收头），不用文字标签代替构造。
4. **土与水的关系显式化**：基坑、坑底、地下水位、肥槽、分层回填、顶板覆土与地面恢复均为场景对象；全部标注教学假设，不是勘察数据。
5. **施工过程真实变化**：`stateAtProgress(stageId, progress, scenario)` 驱动阶段内构件真实出现/生长/退场，禁止仅相机移动或镜头切换冒充施工。
6. **不越级声明**：无地勘、水压力、抗浮、土压力、结构承载力、防水等级规范符合性、支护稳定与压实度验证，不标记 PHYSICS_VALIDATED 或 ENGINEERING_VALIDATED。

## 2. 八课与知识交付对照

| 任务书要求 | 实际交付 | 证据 |
|---|---|---|
| 八课独立文档 | `lessons/ARCH-18-01`～`08` + `GLOSSARY.md` | 各课含学习目标/关键概念/真实构造逻辑/三维建模方法/常见错误/验证方法/可复用资产/未解决问题 |
| 地下结构构件与空间组织知识 | `knowledge/KNOWLEDGE_UNDERGROUND_STRUCTURE.md` | 底板/外墙/内墙/柱梁/顶板/地上主体关系 |
| 防水体系与节点知识 | `knowledge/KNOWLEDGE_WATERPROOF_SYSTEMS_AND_NODES.md` | WP_A/WP_B 两套体系（含顶板防水）+ 三类节点（含管根收头） |
| 施工顺序与状态变化知识 | `knowledge/KNOWLEDGE_CONSTRUCTION_SEQUENCE.md` | S00～S09、`stateAtProgress` 与阶段内进度规则 |
| 程序化建模方法 | `knowledge/KNOWLEDGE_PROCEDURAL_BASEMENT_MODELING.md` | 参数源/生成器/状态机/渲染链 |
| 真实性与常见错误清单 | `knowledge/KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md` | 等级口径、错误模式、三分类验证、GAP |
| 新 GAP 独立编号 | `00_Overview/GAPS.md` GAP-130～148 | 全部 OPEN；GAP-123～129 未动 |
| 总览同步但不提前归档 | `00_Overview/{INDEX,ROADMAP,CHANGELOG}.md` | 归档前历史状态：ARCH-18 = 开发完成 / 待独立审核；ARCH-19 未开始（正式归档结论见 §16） |

## 3. 参数源与场景

- 唯一参数源：`config/basement.js`（IIFE，浏览器 `ARCHKB.basementParams`，Node `module.exports`），顶层 `meta/site/soil/basement/waterproof/nodes/pit/backfill/stages/timeline/assumptions`；FIX-01 后 `meta.revision = A1-R1`。
- 场地 60000×44000 mm，室外地坪 0；地下室 36000×24000 mm，默认 1 层（参数支持 1~2 层）。
- 底板顶 -5200、底 -6042；其下依次保护层 50 / 防水层 8 / 垫层 100（垫层底 -6200）；顶板 -1100~-600；外墙 350、内墙 200；柱 600×600；梁 300×600。
- 防水体系 A：外贴卷材 8 + 保护层 50；体系 B：找平层 24 + 涂料 4 + 保护层 30；两体系叠合总厚 58 mm；侧墙防水上翻至顶板顶（`wall_top = -600`）。
- 基坑 11200~48800 × 9200~34800，坑底 -7200；肥槽 800；地下水位 -2000；回填 5×1440 至地坪；顶板覆土 500，底标高 = 顶板顶 + 防水叠合总厚 = -542。
- 土层五层边界与 ARCH-17 教学假设一致（0/-800/-3200/-7000/-13500/-22000）；每层拆为坑内可开挖体 `SOIL_<key>_PIT` + 四个坑外保留体 `SOIL_<key>_OUT_W/E/S/N`，另设 `SOIL_EXCAVATION` 表达基坑空间。
- 场景键：`FULL`、`SECTION`、`WP_A`、`WP_B`、`NODE_WALL_SLAB`、`NODE_JOINT`、`NODE_PIPE`、`BACKFILL_BEFORE`、`BACKFILL_DURING`、`BACKFILL_AFTER`；哈希 schema `arch18-full-v1`（几何 hash + 全量 hash）。
- 十场景构件/关系/哈希（FIX-01 后）：
  - FULL 102/43 `9a7fac63`/`849b267e`；SECTION 102/43 `46131133`/`f25e7b3e`；WP_A 102/43 `e5988c89`/`31fd51e8`；WP_B 110/47 `dbce36c8`/`0f0a46c5`；
  - NODE_WALL_SLAB 6/4 `26b0d030`/`c535cb8c`；NODE_JOINT 4/1 `728985af`/`edfef264`；NODE_PIPE 9/8 `5c83d124`/`70ca4077`；
  - BACKFILL_BEFORE 80/37 `7db1648b`/`0eaf33c8`；BACKFILL_DURING 92/40 `73b7b799`/`ce132eb5`；BACKFILL_AFTER 102/43 `bac4ecb1`/`6973c444`。

## 4. 模型结构检查（58 项，按场景三分类）

`tests/run_model_checks.js` 对 10 场景运行同一套 58 项检查（`src/validation/checks.js`）。每条检查含 `applies` 谓词：不适用返回 `NOT_APPLICABLE`（不计入通过数）；适用且必需构件缺失或规则不满足返回 `FAIL`。分类：

| 组 | 数量 | 检查内容 |
|---|---:|---|
| OV | 5 | schema/单位/等级、ID 唯一、bbox 有效、真实性标记、未越级 |
| ST | 8 | 底板—外墙—顶板关系、支承关系、柱/内墙范围、垫层与顶板标高、地上主体连接 |
| WP | 14 | 防水层/找平层/保护层存在、底板/侧墙/顶板防水标高与层次、四类防水关系、两体系配置、层序、WP12 顶板防水/保护层/覆土、WP13 WP_B 四面完整找平层、WP14 管根防水与关系 |
| NT | 9 | 墙底/后浇带/穿墙节点构件、套管同轴、翼环相交、节点关系、教学标记、NT09 翼环不得冒充防水连续 |
| EX | 5 | 坑底低于底板、肥槽宽度、水位在土层内、土层连续、水位参数一致 |
| BF | 6 | 回填存在、不侵入地下室内部、不超地坪、覆土位置、回填关系、层数 |
| SG | 8 | 阶段数与时轴、状态不回退、回填/顶板不提前、可见构件单调、SG06 进度采样单调/确定性、SG07 构件顺序、SG08 开挖前中后土体变化 |
| HS | 4 | 哈希格式、同参重建一致、载荷字段、场景标签 |

核心模型层实测：**PASS 432/432、FAIL 0、NOT_APPLICABLE 158**（10 场景合计；`total = passed + failed`，不适用项不计入通过数）。分场景：FULL/SECTION 各 58+1 NA；WP_A 50+9；WP_B 51+8；NODE_WALL_SLAB 25+34；NODE_JOINT 19+40；NODE_PIPE 27+32；BACKFILL_BEFORE 45+14；BACKFILL_DURING 49+10；BACKFILL_AFTER 50+9。结果 `validation/model_structure_checks.json`，日志 `logs/model_checks.log`。

## 5. 负向测试、哈希与稳定性

`tests/run_node_tests.js`：**67/67**（checks 三分类调用、阶段列表、状态字段、单调性/互斥、真实变化、节点结构、ID 与关系端点、真实性边界）。FIX-01 将阶段归属判定改为阶段完成时刻（`progress=1`），并保留“S09 起点不得出现地面恢复”的阶段内先后检查。日志 `logs/node_tests.log`，结果 `validation/node_test_results.json`。

`tests/run_negative_tests.js`：**20/20** 个真实变异用例全部被目标组检查检出（基线通过 → 变异 → 重跑 → 断言目标检查由 PASS 翻转为 FAIL）。新增：`NEG-15` 删除顶板防水与保护层→WP12；`NEG-16` 仅删除顶板保护层→WP12；`NEG-17` 删除四个管根收头→WP14；`NEG-18` 用翼环冒充防水连续→WP14/NT09；`NEG-19` WP_B 西墙找平层缩为局部块→WP13；`NEG-20` 删除 `SOIL_fill_PIT`→EX04。原有 NEG-01～14 保持（含 NEG-07 阶段互换→SG02）。日志 `logs/negative_tests.log`，结果 `validation/negative_test_results.json`。

`tests/run_progress_tests.js`：**7/7**（PG-01～07：进度 0/0.25/0.5/0.75/1 采样、单调性/确定性、S00 坑内土体退场与坑外保留、结构自底生长、防水先于保护层与 WP_B 找平→涂层→保护层顺序、回填逐层且不早于防水、外墙先于顶板、覆土先于地面恢复）。日志 `logs/progress_tests.log`，结果 `validation/progress_state_tests.json`。

`tests/run_hash_tests.js`：**8/8**（同参一致、10 场景哈希互异、几何/关系/attrs 敏感性、载荷排序、8 类非法参数拒绝、哈希契约）。日志 `logs/hash_tests.log`，结果 `validation/hash_test_results.json`。全量哈希 schema `arch18-full-v1`；十场景哈希见 §3。

`tests/check_document_consistency.mjs`：**8/8**（八课、术语表+5 知识、GAP-130～148 连续且全部登记 OPEN、ARCH-18 状态未越级、ARCH-01～17 未改、无提前归档声明、真实性等级、参数假设声明）；日志 `logs/document_consistency.log`，结果 `validation/document_consistency_report.json`。

## 6. 浏览器 QA、场景与视频

`tests/run_browser_qa.mjs`（headless Chrome CDP，1280×720 WebGL）：**33/33 PASS**，页面错误 0；覆盖 10 场景切换与哈希一致、S00～S09 阶段真实构件变化、8 类显隐层、X/水平剖切、相机预设、浏览器与 Node 十场景哈希一致，以及 FIX-01 新增 B13（固定相机 S04 底板生长）、B14（固定相机 S00 坑内土体退场与坑空间形成）、B15（穿墙节点大面防水与四个管根收头齐全）。结果 `validation/browser_qa_report.json`、`validation/browser_stage_samples.json`，日志 `logs/browser_qa.log`。

`tests/capture_scene.mjs`：**20/20**（8 视图 + 12 关键帧，全部 nonBg>0.05、glError=0、visible>0）；文件在 `renders/views/`、`renders/keyframes/`，结果 `validation/scene_screenshots.json`，日志 `logs/capture_scene.log`。

`tests/render_plates.mjs`：**360/360 帧**，每帧调用 `ARCH18.setStage(stage, progress)` → `stateAtProgress()`；镜头在每个镜头内**固定**（`camera_motion_used=false`），画面变化来自构件可见性、`scaleY`、位置与透明度；内部构造镜头隐藏土体/水位图层、开挖镜头使用高对比开挖空间颜色以保持薄层与坑体可读；ARCH-18-FIX-02 起保护层/附加层与主防水层分色（见 §14.5），S03 段呈现“卷材铺设 → 保护层覆盖”的真实递进。逐帧构件状态写入 `validation/component_progress_evidence.json`：`frames=360`、`component_state_changes=359`（相邻帧 359/359 均有构件状态变化）。图版报告 `renders/plates/plate_report.json`，日志 `logs/render_plates.log`。

`src/remotion/index.tsx` 叠加章节、阶段标签、真实性标识、字幕与进度条，输出 `renders/ARCH18_basement_lesson.mp4`：H.264 / yuvj420p / 1280×720 / 30 fps / 360 帧 / **12.000 s** / **1,877,162 B** / SHA256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`（ARCH-18-FIX-02 后版本；FIX-01 版本为 1,773,026 B / `26dcde3a2f59d41df081a0724e2b204944ef6af6a5686567c33467b66494f1a5`）；无音轨；`--concurrency=1 --crf=16`（并发 2 在本机不稳定，已改为单并发以保证可复现）；同一输入连续两次渲染输出**字节一致**，渲染具备确定性。

`tests/check_video.mjs`：**5/5 PASS**——V01 文件存在且体积合理、V02 编码/分辨率/帧率、V03 360 帧/12.000 s、V04 六个解码抽帧互异、V05 全片无 ≥0.5 s 冻结段（freezedetect hits=0）。结果 `validation/video_render_report.json`，日志 `logs/video_check.log`、`logs/remotion_render.log`。

## 7. Blender 几何检查与资产

`tests/blender_build_check.py`（Blender 4.5.10 LTS headless，输入 `assets/model_dump.json`）：**87/87 PASS**（构件数量、尺寸有效、外形误差 ≤2 mm、底板—外墙—顶板竖向范围、防水与找平层贴合/保护层次序、顶板防水→保护层→覆土层次、套管/管道同轴、翼环相交、管根防水、回填不侵入地下室内部、水位标高、土层键集合、资产保存与导出等）。FIX-01 修正：`VALID_REL_KINDS` 增加 `waterstops`；土层数量按 `soil_key` 唯一集合比对；防水贴合检查允许 WP_B 涂料贴找平层且要求找平层贴结构；新增 `BL18-ROOF-WATERPROOF-STACK`、`BL18-PIPE-ROOT-WP`。

资产：`assets/basement_library.blend`（7,493,059 B，SHA256 `f64bc6e7a7b530a18b871e09539f098eda53a2d4e74ac05a26ac1baa32b1fc0b`）、`assets/basement_library.glb`（1,128,932 B，SHA256 `54b3c2de3621430b1e4c31a4c85bc35f41bb73c1843efb43f6a5c62543b3c0d2`）、`assets/model_dump.json`（272,788 B，SHA256 `be9e1bbb052043916abf3fbfa418dc077960a64091b2fa03579f9f03efe5503d`）。结果 `validation/blender_geometry_report.json`，日志 `logs/blender_checks.log`。

说明：Blender 资产是按 `model_dump.json` 分层构造的独立立方体集合（mm→m，材质按层着色，根 Empty 记录 hash），用于几何检查与资产沉淀，**不含材质贴图、骨骼、真实开挖布尔或施工图节点**，不等同于美术成片模型。

## 8. SVG 图纸与施工阶段表达

`drawings/` 共 8 张 SVG，均标注 mm、图名、层次与教学假设声明：

| 图纸 | 内容 |
|---|---|
| `underground_space_section.svg` | 地下空间与室外地坪/首层/基础关系剖面 |
| `basement_structure_layers.svg` | 底板、外墙、内墙、柱梁、顶板结构分层 |
| `waterproof_systems_compare.svg` | WP_A 外贴卷材+保护层 与 WP_B 找平层+涂料+保护层对比 |
| `node_wall_slab.svg` | 墙底交接节点：附加层、防水层、保护层、止水钢板 |
| `node_joint.svg` | 施工缝/后浇带节点：后浇带与止水带 |
| `node_pipe.svg` | 穿墙管道节点：套管、管道、翼环、大面防水与管根收头 |
| `construction_timeline.svg` | S00～S09 施工阶段时间轴 |
| `excavation_backfill_section.svg` | 基坑、水位、肥槽、分层回填与覆土剖面 |

施工阶段由 `src/core/simulation18.js` 的 `stateAtProgress(stageId, progress, scenario)` 驱动（`stateAt` 保留为 `progress=0.02` 旧语义）：S00 坑内土体自上而下退场并形成基坑空间 → S01 坑底处理 → S02 垫层自底生长 → S03 底板防水→保护层 → S04 底板结构生长 → S05 外墙/内墙/柱梁生长 → S06 顶板生长 → S07 侧墙/顶板防水→保护层 → S08 回填逐层 → S09 覆土先于地面恢复。SG02 与 NEG-07 验证阶段不可互换，SG03/SG04 验证回填与顶板不提前，SG06/SG08 与 PG-01～07 验证进度采样、单调、确定性与开挖前后变化，AUD-13/AUD-14 验证进度测试与逐帧构件证据。

## 9. 真实性等级、能力边界与 GAP

**等级：STRUCTURE_VALIDATED（含 GEOMETRY_VALIDATED）。**
依据：几何尺寸、分类、构件空间关系、防水/找平/保护层次序、顶板防水与覆土关系、节点同轴/相交、管根防水与关系拆分、回填不侵入地下室内部、水位与坑底参数一致、阶段内构件真实进度变化、确定性哈希。

**未进行（因此不高于 STRUCTURE_VALIDATED）**：地勘、地下水压力与渗流、抗浮、外墙土压力、结构承载力与裂缝、防水等级与规范符合性、基坑支护稳定、回填压实度与沉降、施工组织与安全。概念资料（GB 50108-2008、GB 50208-2011、GB 50010-2010(2015)、GB 50007-2011、JGJ 120-2012）仅用于术语与概念核对，未逐条实现或判定。

GAP-130～148 全部 OPEN，详见 `00_Overview/GAPS.md`；其中 GAP-144～148 由 ARCH-18-FIX-01 新增（见 §13）。GAP-123～129 保持 OPEN，未被关闭、重编号或覆盖。

## 10. 复用与新增

| 类型 | 模块 | 说明 |
|---|---|---|
| 复用 | `ArchitectureFoundation01/src/core/units.js` | 单位、容差、稳定哈希；不改源文件 |
| 复用 | ARCH-17 土层边界数值与施工状态机范式 | 只复用范式与五层边界；新增地下结构/防水/回填语义，未复制场景改名 |
| 复用 | ARCH-17 Three.js / 浏览器 QA / Remotion / Blender / SVG 范式 | 复制范式到本阶段并改为 ARCH-18 资产、场景与图纸 |
| 新增 | `config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js` | 参数真值、程序化地下建筑模型、`stateAtProgress` 连续进度状态机 |
| 新增 | `src/validation/checks.js`、`tests/*`、`validation/*` | 58 项三分类检查、负向/进度/哈希/浏览器/视频/一致性检查与日志 |
| 新增 | `lessons/*`、`knowledge/*`、`drawings/*`、`assets/*`、`renders/*` | 八课、五类知识、构造图、Blender 资产、教学视频 |

## 11. 提交、推送与保护证据

- **分支**：`learning/architecture-foundation-06`，由远程 `learning/architecture-foundation-05` 归档后 HEAD `9ccf9913a5dfb7392163021ae8d7b98aa0426702` 创建；未切到 `main`、未合并。
- **实现提交 SHA（原始 ARCH-18）**：`84587a94f5aca91b3c93864004c58ea1549caeff`；基线同步提交 `3edeec504cd90ae5420868fe6847c692cf353b6d`。
- **ARCH-18-FIX-01 修正提交 SHA**：`64e9277d478a1a0cd9969d5d9283e571d2a59802`（90 files changed, 34814 insertions(+), 3225 deletions(-)）；推送至 `origin/learning/architecture-foundation-06`；SHA 回填提交不预写自引用 SHA。
- **ARCH-18-FIX-02 修正提交 SHA**：`5312c5660e99a9365a25e7458a92286ac9a7736a`（70 files changed, 2877 insertions(+), 1561 deletions(-)）；推送至 `origin/learning/architecture-foundation-06`；SHA 回填提交不预写自引用 SHA。
- **改动范围（FIX-01）**：`config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js`、`src/scenes/scene.js`、`tests/*`、`validation/*`、`logs/*`、`renders/*`、`assets/*`、`lessons/*`、`knowledge/*`、`CONVENTIONS.md`、`README.md`、`STAGE18_REPORT.md`、`00_Overview/{GAPS,INDEX,CHANGELOG,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md`、`package.json`；未改 `main`、未改 ARCH-01～17。
- **改动范围（FIX-02）**：仅 `src/scenes/scene.js`（渲染配色）、`tests/render_plates.mjs`（节点字幕、S07 分场景关键构件、章节口径）、`tests/final_audit.mjs`（新增 AUD-16）、`tests/write_render_manifest.mjs`（新增 `node_subtitle_evidence`）、`lessons/ARCH-18-05`、`lessons/ARCH-18-07`、`knowledge/*`（3 篇）、`CONVENTIONS.md`（新增 §7.2 / §7.3）、`README.md`、`STAGE18_REPORT.md`、`00_Overview/{INDEX,CHANGELOG,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md`、`src/remotion/lesson_meta.json`、`validation/*`、`logs/*`、`renders/*`；**未改** `config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js` 的几何/参数/检查标准，未改 `main`、未改 ARCH-01～17。
- **main 未修改**：本地与 `origin/main` 均 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
- **ARCH-01～17 未修改**：相对基线 `3edeec504cd90ae5420868fe6847c692cf353b6d`，`experiments/ArchitectureFoundation01`～`05` 无文件变更；其归档提交与 ARCH-17 FIX-01/归档链保持不变。
- **GAP 未关闭**：GAP-123～129 全部 OPEN 且原文未改；GAP-130～148 全部 OPEN，登记于 `00_Overview/GAPS.md`；GAP-114 保持 OPEN。
- **真实性等级未改变**：仍为 `STRUCTURE_VALIDATED`（含 GEOMETRY_VALIDATED），未达且不得声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **ARCH-19 未启动**：仍为独立“未开始”必修课程；建筑基础体系总课程数仍为 19（16 原定 + 3 追加），未合并、未删减。
- **用户文件**：三个未跟踪 `.miora` 文件 `修复双扇门铰链与内外开启方向.miora`、`开始第九阶段任务.miora`、`第八阶段任务书.miora` 未加入提交，保持原样。
- **验证证据链（FIX-01 后）**：模型三分类 PASS 432/432、FAIL 0、NA 158；Node 67/67；负向 20/20；进度 7/7；哈希 8/8；文档 8/8；浏览器 33/33；截图 20/20；Blender 87/87；视频 5/5；逐帧图版 360/360（`component_state_changes=359`、`camera_motion_used=false`）；渲染清单通过；最终审计 35/35。均来自本阶段真实执行日志与 `validation/*.json`。
- **验证证据链（FIX-02 后）**：模型三分类 PASS 432/432、FAIL 0、NA 158；Node 67/67；负向 20/20；进度 7/7；哈希 8/8；文档 8/8；浏览器 33/33；截图 20/20；Blender 87/87；视频 5/5（V05 freezedetect hits=0）；逐帧图版 360/360（`component_state_changes=359`、`camera_motion_used=false`、`plate_report.revision='ARCH-18-FIX-02'`）；渲染清单 `allOk=true`（含 `node_subtitle_evidence`）；最终审计 **36/36**（新增 AUD-16）。全部来自本轮真实执行日志与 `validation/*.json`。

## 12. 最终交付核对

- [x] 新分支 `learning/architecture-foundation-06`、基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`、修正基线 `3edeec504cd90ae5420868fe6847c692cf353b6d`、实验目录 `experiments/ArchitectureFoundation06/`
- [x] 八课独立文档 + 术语表 + 5 类正式知识文档，每份含 8 个必需小节
- [x] 唯一参数源、程序化模型、10 场景、两套防水体系（含顶板防水/保护层/覆土）、WP_B 四面完整找平层、三类节点（含管根收头与 `waterstops`/`wp_continuous` 拆分）、基坑水位肥槽回填、`stateAtProgress` 阶段内真实进度
- [x] 模型 10 场景 58 项三分类检查 PASS 432/432、FAIL 0、NA 158；Node 67/67；负向 20/20；进度 7/7；哈希 8/8；文档 8/8；浏览器 33/33；截图 20/20；Blender 87/87；视频 5/5；最终审计 **36/36**（FIX-02 后新增 AUD-16）
- [x] 8 张 SVG 构造图、BLEND/GLB 资产、12 s 教学短片（360 帧、无冻结段、视频 SHA256 已记录）、360 张固定相机底片与逐帧构件状态证据
- [x] 真实性等级 `STRUCTURE_VALIDATED`，未越级；GAP-130～148 全部 OPEN，GAP-123～129 未动
- [x] `INDEX.md` §42、`ROADMAP.md` V1.8/Stage 21/`CHANGELOG.md` 同步；归档前历史状态为“开发完成 / 待独立审核”，当时未宣称通过/归档（正式归档结论见 §16）
- [x] 未修改 main、ARCH-01～17、ARCH-17 资产与证据；未启动 ARCH-19；未提交用户 `.miora` 文件
- [x] 完整基线 SHA、修正提交 SHA、测试结果与视频 SHA256 记录（§11、§13）；全部日志与 JSON 入库

**待独立审核**：本阶段不自行宣布正式通过或归档；等待独立审核后再按新指令处理归档状态同步。

## 13. ARCH-18-FIX-01 修正记录

### 13.1 基线锁定

- 修正前执行 `git fetch origin`，本地与远程 `learning/architecture-foundation-06` 均为 `3edeec504cd90ae5420868fe6847c692cf353b6d`，ahead/behind 0/0；`origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
- 本轮为 ARCH-18 定点技术修正，不开启新阶段、不改 `main`、不改 ARCH-01～17、不启动 ARCH-19、不删除检查、不降低检查标准、不改报告数字规避失败。

### 13.2 修改文件清单与对应问题

| 问题 | 修改文件 | 关键位置/内容 |
|---|---|---|
| A 施工状态机/土体开挖 | `src/core/simulation18.js` | 新增 `stateAtProgress(stageId, progress, scenario)`、`windowAt`、`grow`、`excavationFraction`、`waterproofWindow`、`backfillLayerCount`；S00 坑内土体按 `cutZ` 自上而下退场、`SOIL_EXCAVATION` 自下而上形成坑空间、坑外土体始终保留；`stateAt` = `stateAtProgress(..., 0.02, ...)`；`invariantCheck` 扩展 |
| A 土体分段模型 | `src/core/model18.js` | `soilParts` 每层拆为 `SOIL_<key>_PIT`（`region=pit_removable`）+ `SOIL_<key>_OUT_W/E/S/N`（`region=outside_pit`）；`SOIL_EXCAVATION`（`region=excavation_void`） |
| A 场景驱动与探测 | `src/scenes/scene.js` | `applyState` 调用 `SIM.stateAtProgress`；移除 `group==='soil'` 强制常显；`setStage(s, progress)`/`setProgress(v)`；新增 `probeComponent(s)`；开挖空间高对比色（`0x2e6e8e`）；HUD 显示进度 |
| A 进度测试 | `tests/run_progress_tests.js`（新增） | PG-01～07，采样 0/0.25/0.5/0.75/1，输出 `validation/progress_state_tests.json`、`logs/progress_tests.log` |
| A 固定相机证据 | `tests/render_plates.mjs`、`tests/run_browser_qa.mjs`、`tests/capture_scene.mjs` | 每帧 `setStage(stage, progress)`；镜头内固定相机；记录 `probeComponents` 到 `validation/component_progress_evidence.json`；B13/B14/B15 固定相机检查 |
| B 顶板防水体系 | `config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js` | `waterproof.wall_top` -1100→-600；新增 `WP_A_MEM_ROOF`、`WP_A_PROT_ROOF`、`WP_B_LEVEL_ROOF`、`WP_B_MEM_ROOF`、`WP_B_PROT_ROOF`；`TOP_SOIL` 底标高 = 顶板顶 + 叠合总厚 = -542；新增 `R_<sys>_COVER_ROOF`、`R_<sys>_PROT_ROOF`、`R_<sys>_CONTINUE_ROOF` |
| C WP_B 墙面找平层 | `src/core/model18.js` | `wallWaterproof` 按四面叠加 stack：找平层 `0..et`、防水层 `et..et+t`、保护层 `et+t..et+t+pt`；新增 `WP_B_LEVEL_WALL_1..4` 与 `R_<sys>_LEVEL_W<i>` |
| D 穿墙管道防水节点 | `config/basement.js`、`src/core/model18.js` | 管道/套管沿 Y 穿墙（`pen_len=900`、`embed_len=900`、`wp_patch=1800`、`root_w=220`）；新增 `NODE_PIPE_WP_WALL`（`wp_covers` 覆盖 `WALL_EXT_1`）与 `NODE_PIPE_WP_ROOT_W/E/S/N`（`wp_extra`，`layer_index=4`）；新增关系 kind `waterstops`，`R_PIPE_RING` 用 `waterstops` 连接翼环—套管，`wp_continuous` 仅连接大面防水与四个管根收头 |
| E 三分类检查 | `src/validation/checks.js`、`tests/helpers.js`、`tests/run_model_checks.js`、`tests/run_negative_tests.js` | 每条检查新增 `applies`；`run()` 返回 `{ ok, total, passed, failed, not_applicable, results, summary }`，`total = passed + failed`；必需构件缺失一律 FAIL；新增 WP12/WP13/WP14/NT09/SG06/SG07/SG08；NEG-15～20 |
| F 文档同步 | `CONVENTIONS.md`、`README.md`、`lessons/ARCH-18-03/04/05/07`、`knowledge/*`、`GAP_PROPOSAL.md`、`00_Overview/{GAPS,INDEX,CHANGELOG,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md` | 新增关系 kind `waterstops`；`stateAtProgress` 权威 API；三分类验证；GAP-144～148；ROADMAP V1.8；INDEX §42；CHANGELOG FIX-01 条目 |
| 验证脚本适配 | `tests/run_node_tests.js`、`tests/blender_build_check.py`、`tests/write_render_manifest.mjs`、`tests/final_audit.mjs`、`package.json` | Node 阶段归属按阶段完成时刻判定；Blender 关系 kind/土层键集合/防水贴合允许找平层；manifest 写入进度与逐帧证据；AUD-13～15；Remotion 改 `--concurrency=1 --crf=16` |

### 13.3 新旧施工状态机行为对照

| 项 | 修正前 | 修正后（FIX-01） |
|---|---|---|
| 权威 API | `stateAt(stageId, scenario)` 仅阶段离散状态 | `stateAtProgress(stageId, progress, scenario)`；`stateAt` 保留为 `progress=0.02` 兼容入口 |
| 阶段内动画 | 阶段内无真实进度；仅阶段切换时构件出现/消失，视频依赖相机轨道 | 阶段内按 0..1 进度连续驱动：`scaleY` 生长/退场、透明度变化；固定相机下构件真实运动 |
| S00 土体开挖 | 整层土体隐藏或整体缩放，无坑内/坑外区分 | 每层拆坑内 `SOIL_<key>_PIT`（按 `cutZ` 自上而下缩短退场）+ 4 个坑外保留体；`SOIL_EXCAVATION` 自下而上形成坑空间 |
| 结构生长 | 阶段出现即完整 | S02/S04/S05/S06 自底锚 `scaleY=local` 生长；节点 `NODE_WS_PLATE` 随 S04、`NODE_PIPE_*` 随 S05 |
| 防水顺序 | 阶段内同时出现 | S03/S07 按窗口先防水后保护层；WP_B 找平→涂层→保护层；顶板防水 0.58~0.86、保护层 0.76~1 |
| 回填 | 整组出现 | S08 按层号 `w=clamp01(local*5-(n-1))` 逐层出现，S07 及之前不可见 |
| 覆土/地面 | 同时出现 | S09 `TOP_SOIL` 0~0.65、`GROUND_RESTORE` 0.6~1 先后出现 |
| 证据 | 相机绕转 + 阶段离散样本 | 逐帧构件 `probeComponents` 状态变化 359/359；固定相机；`camera_motion_used=false` |

### 13.4 防水与节点构件/关系清单（FIX-01 后）

- **顶板叠层**：`WP_A_MEM_ROOF`（8mm，顶板顶 -600 上）+ `WP_A_PROT_ROOF`（50mm）；`WP_B_LEVEL_ROOF`（24mm）+ `WP_B_MEM_ROOF`（4mm）+ `WP_B_PROT_ROOF`（30mm）；`TOP_SOIL` 底 -542；关系 `R_<sys>_COVER_ROOF`、`R_<sys>_PROT_ROOF`、`R_<sys>_CONTINUE_ROOF`。
- **WP_B 墙面找平层**：`WP_B_LEVEL_WALL_1..4` 四面完整覆盖（原 `WP_B_EXTRA_WALL` 仅为局部墙角块）；关系 `R_<sys>_LEVEL_W<i>`；WP_B 墙面 stack = 找平 24 + 涂层 4 + 保护 30 = 58mm。
- **穿墙管节点（NODE_PIPE，9 构件 / 8 关系）**：`NODE_PIPE_SLEEVE`、`NODE_PIPE_BODY`、`NODE_PIPE_RING`、`NODE_PIPE_WP_WALL`、`NODE_PIPE_WP_ROOT_W/E/S/N`；关系含 `wp_covers`（大面防水覆盖外墙）、`wp_protected_by`、`wp_continuous`（大面防水↔四个管根收头）、`waterstops`（翼环↔套管）；`R_PIPE_RING` 不再使用 `wp_continuous`。
- **检查**：WP12（顶板防水/保护层/覆土）、WP13（WP_B 四面完整找平层）、WP14（管根防水与关系）、NT09（翼环不得冒充防水连续）、SG06（进度采样单调/确定性）、SG07（构件顺序）、SG08（开挖前中后土体变化）。

### 13.5 三分类结果与负向覆盖

- 58 项检查 ×10 场景：**PASS 432/432、FAIL 0、NOT_APPLICABLE 158**；`NOT_APPLICABLE` 不计入通过数；必需构件缺失一律 FAIL（不再出现“缺对象反而 PASS”）。
- 负向 20/20：新增 NEG-15（删除顶板防水与保护层→WP12）、NEG-16（仅删顶板保护层→WP12）、NEG-17（删除四个管根收头→WP14）、NEG-18（翼环冒充防水连续→WP14/NT09）、NEG-19（WP_B 西墙找平层缩短为局部块→WP13）、NEG-20（删除 `SOIL_fill_PIT`→EX04）。

### 13.6 进度测试与固定相机证据

- `validation/progress_state_tests.json`：PG-01～07 全部 PASS，采样 0/0.25/0.5/0.75/1；验证单调性、确定性、开挖退场、结构生长、防水/保护层顺序、回填逐层、覆土与地面恢复先后。
- `validation/component_progress_evidence.json`：360 帧逐帧记录 `scenario/stageId/progress/camera/components`；`camera_motion_used=false`；`component_state_changes=359`（相邻帧全部有构件状态变化）。
- 浏览器 B13（S04 固定相机底板 `scaleY=1→0.5→1`、位置变化、相机位置完全一致）、B14（S00 坑内土体退场与坑空间形成）、B15（穿墙节点 9 构件齐全）。
- 视频 `renders/ARCH18_basement_lesson.mp4`：360 帧 / 12.000 s / 1,773,026 B / SHA256 `26dcde3a2f59d41df081a0724e2b204944ef6af6a5686567c33467b66494f1a5`；`check_video.mjs` 5/5（freezedetect hits=0）。

### 13.7 新增 GAP（全部 OPEN）

- **GAP-144**：阶段内进度曲线为教学插值，未表达工序逻辑与资源约束（`progress` 为确定性线性/窗口函数，不是工期比例）。
- **GAP-145**：土体开挖仍为分层 AABB 分段退场，无放坡、支护与土方机械。
- **GAP-146**：防水节点收头/附加层为矩形 AABB 示意，缺圆弧过渡与密封工艺。
- **GAP-147**：防水连续关系为逻辑与几何搭接，未做水密性/搭接宽度校核。
- **GAP-148**：进度测试与逐帧证据覆盖关键构件，未覆盖全构件/像素级运动学。

均已登记于 `00_Overview/GAPS.md` 与 `knowledge/GAP_PROPOSAL.md`，状态 OPEN；旧 GAP 未关闭。

### 13.8 修正提交与复审

- 修正提交 `64e9277d478a1a0cd9969d5d9283e571d2a59802` 已提交并推送至 `origin/learning/architecture-foundation-06`；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准。
- 本轮完成后停止，不启动 ARCH-19，等待独立复审。

## 14. ARCH-18-FIX-02 修正记录（节点特写施工顺序字幕与阶段语义校正）

### 14.1 基线锁定与任务边界

- 修正前本地与 `origin/learning/architecture-foundation-06` 均为 `cb9f74be9ab249c002b510bff75dcc453b980823`，ahead/behind 0/0；`origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
- 本轮**只**校正节点特写的讲解字幕、课程说明与视频证据的一致性：不重新设计模型、不扩大任务范围。
- **未改变**：构件几何、构件尺寸与参数、构件阶段归属、关系语义、真实性等级（仍 `STRUCTURE_VALIDATED`）、既有测试标准与阈值；`config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js` **零改动**。
- 未修改 `main`、未修改 ARCH-01～17、未启动 ARCH-19、未删除任何检查、未降低任何检查标准。

### 14.2 三类节点的施工顺序与阶段语义实测核对

依据 `src/core/simulation18.js` 的 `stageOfComponent()` 与 `stateAtProgress()` 逐阶段、逐进度实测（不是按经验推断）：

| 节点场景 | 已完成结构 / 已安装构件 | 出现阶段 | 后续防水处理（S07） |
|---|---|---|---|
| `NODE_WALL_SLAB` | `SLAB_BASE`、`WP_A_MEM_SLAB`、`NODE_WS_PLATE`（止水钢板） | **S04**（止水钢板随底板结构成形）；S05 追加 `WALL_EXT_1` | `WP_A_MEM_WALL_1` 侧墙防水（进度窗口 **0.1–0.6**）、`NODE_WS_EXTRA` 阴阳角附加层（**0.4–0.8**，晚于侧墙防水） |
| `NODE_JOINT` | `WALL_EXT_1`、`WALL_EXT_2` | **S05** | `NODE_JOINT_STRIP` 后浇带、`NODE_JOINT_BAND` 止水带（随 S07 进度同步生长） |
| `NODE_PIPE` | `WALL_EXT_1`、`NODE_PIPE_SLEEVE` 套管、`NODE_PIPE_BODY` 管道、`NODE_PIPE_RING` 止水翼环 | **S05** | `NODE_PIPE_WP_WALL` 大面防水（**0.15–0.7**）、`NODE_PIPE_WP_ROOT_W/E/S/N` 管根附加层与收头（**0.62–1**） |

- 阶段归属规则（`stageOfComponent`）：`NODE_WS_PLATE` → S04；`NODE_PIPE_(SLEEVE|BODY|RING)` → S05；其余 `group==='node'` 构件与非 `_SLAB` 防水构件 → S07。
- **后浇带工艺边界**：本模型仅表达后浇带带体与止水带的**构造关系与出现时机**，未模拟后浇带混凝土浇筑全过程（无支模、无浇筑体积、无龄期与强度发展过程）。因此字幕不得暗示“已完整模拟后浇带施工工艺”。

### 14.3 节点特写字幕口径对照

| 节点 | 修正前字幕（与状态机矛盾） | 修正后字幕 |
|---|---|---|
| 墙底 | “阴阳角附加层与止水钢板**随进度出现**”——止水钢板实为 S04 已完成结构 | “墙底节点：底板、外墙与止水钢板为已完成结构；S07 依次出现侧墙防水与阴阳角附加层” |
| 后浇带 | “止水带与后浇带**空间关系逐项形成**”——暗示完整后浇带工艺 | “后浇带节点：墙体为已完成结构；S07 出现后浇带与止水带构件（仅表达构造关系，不模拟后期浇筑工艺）” |
| 穿墙管道 | “套管、翼环止水、大面防水与管根收头**分层出现**”——套管/翼环实为 S05 已安装完成 | “穿墙管道：墙体、套管、管道与止水翼环已安装完成；S07 表现大面防水、管根附加层与收头” |

配套修正：

- **S07 分场景关键构件**：原实现对三个节点场景共用同一关键构件清单（含在对应场景并不存在的构件，如 `NODE_WS_PLATE` 出现在 `NODE_PIPE` 场景）；现按场景分别取 `NODE_WALL_SLAB` / `NODE_JOINT` / `NODE_PIPE` 各自的真实构件 ID。
- **章节重划**：修正前 CH-F（324–360）标注为“地面恢复”，而 330–360 帧实际是节点特写镜头——画面与章节标签不一致。现重划为 CH-A 0–60 基坑开挖与坑底处理、CH-B 60–120 垫层与底板防水、CH-C 120–190 底板结构与外墙柱梁、CH-D 190–250 顶板与外墙/顶板防水、CH-E 250–330 肥槽回填与地面恢复、**CH-F 330–360 防水节点特写**。

### 14.4 修改文件清单

| 类别 | 文件 | 关键内容 |
|---|---|---|
| 字幕与镜头 | `tests/render_plates.mjs` | 三类节点字幕改写为 §14.3 口径；S07 分场景 `keyIds`；S03 镜头恢复为 FIX-01 有效机位 `{ t:[0,-6.0,0], r:22, th:0.78, ph:1.15 }`；`plate_report.json` 增加 `subtitle_revision`、`node_subtitle_semantics` |
| 渲染配色 | `src/scenes/scene.js` | `colorOf()` 拆出 `WP_PROT_COLOR` / `WP_EXTRA_COLOR`，保护层与附加层不再被 `WP_SYSTEM_COLOR` 覆盖（仅渲染层，模型哈希不变） |
| 审计 | `tests/final_audit.mjs` | 新增 **AUD-16**：校验三条节点字幕关键词、CH-F 章节范围 330–360、`plate_report.json` 的 `subtitle_revision='ARCH-18-FIX-02'` 与 `node_subtitle_semantics` 三项齐全 |
| 渲染清单 | `tests/write_render_manifest.mjs` | 新增 `validation.node_subtitle_evidence`；`allOk` 增加 FIX-02 语义字段条件，并修正 `allOk` 被赋成末位操作数（非布尔）的问题 |
| 课程 | `lessons/ARCH-18-05-joints-penetrations.md`、`lessons/ARCH-18-07-construction-stages.md` | 三节点“真实构造逻辑”增加阶段语义段；阶段—场景映射表按 S04/S05/S07 表述；新增 `## ARCH-18-FIX-02 修正说明` |
| 知识 | `knowledge/KNOWLEDGE_WATERPROOF_SYSTEMS_AND_NODES.md`、`KNOWLEDGE_CONSTRUCTION_SEQUENCE.md`、`KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md` | 节点条目补阶段语义与进度窗口；API 表述统一为 `stateAtProgress` 权威；常见错误表新增“节点字幕混淆已完成结构 / 暗示完整浇筑工艺 → AUD-16” |
| 规范与入口 | `CONVENTIONS.md`（新增 §7.2 节点特写字幕与阶段语义规则、§7.3 防水构件渲染配色规则）、`README.md` | 字幕口径、配色规则与证据落盘位置 |
| 报告与总览 | `STAGE18_REPORT.md`、`00_Overview/{INDEX,CHANGELOG,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md` | 本节与版本/证据同步 |

### 14.5 视频证据修复：V05 冻结与渲染配色

- **症状**：首次重渲后 `check_video.mjs` 报 `FAIL V05 全片无 ≥0.5s 冻结段落 :: freezedetect hits=1`，命中区间 **3.5 s–4.0 s**（帧 105–119，S03 底板防水段后半程）。
- **诊断（两个叠加原因）**：
  1. S03 镜头一度被压到 `r=3.5` 的**退化近景**（`th=1.35, ph=0.15`），相机几乎贴到构件内部，画面只剩一条粉色边缘——第 105 帧与第 118 帧目视几乎完全相同；
  2. `colorOf()` 原先用 `WP_SYSTEM_COLOR[comp.system]` 覆盖**所有** `wp_*` 类型颜色，`WP_A_MEM_SLAB`（8 mm 卷材）与 `WP_A_PROT_SLAB`（50 mm 保护层）同为粉色 `0xff7ab8`，远景下保护层厚度“生长”几乎不改变像素。逐帧 YAVG 差仅 **0.02–0.05**，远低于约 **0.45** 的冻结判定门槛。
- **修复**：
  1. S03 镜头恢复为 FIX-01 的有效机位 `{ t:[0,-6.0,0], r:22, th:0.78, ph:1.15 }`（保持镜头内固定相机，不引入相机运动证据）；
  2. 按新增的 `CONVENTIONS.md` §7.3 将保护层与附加层同主防水层**分色**：主防水层 WP_A 粉 `0xff7ab8` / WP_B 紫 `0x9b7bf0` 不变；保护层 WP_A 绿 `0x2fc99b` / WP_B 青蓝 `0x2f8fd6`；附加层/找平层 WP_A 黄 `0xffd166` / WP_B 橙 `0xf08a24`。该改动**仅作用于渲染配色**，不改变任何构件几何、尺寸、参数、阶段归属、关系与真实性等级；`hashGeometryOf` 只哈希 `id/type/bbox`，模型几何哈希与全量哈希**不变**（哈希测试 8/8 通过可证）。
- **结果**：S03 段画面呈现“粉色卷材铺设 → 绿色保护层逐段覆盖 → 完全覆盖”的真实施工递进（底片第 92 / 110 / 118 帧可复核）；全片 `freezedetect hits=0`，**V05 PASS**；同一输入连续两次渲染输出**字节一致**（SHA256 均为 `cb7443c6…42ffd1`），渲染确定性成立。
- **新视频证据**：`renders/ARCH18_basement_lesson.mp4`，H.264 / yuvj420p / 1280×720 / 30 fps / 360 帧 / 12.000 s / **1,877,162 B** / SHA256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`。

### 14.6 新增审计证据

| 证据 | 位置 | 内容 |
|---|---|---|
| 字幕修订号 | `renders/plates/plate_report.json` → `subtitle_revision` | `ARCH-18-FIX-02`（`revision` 同步） |
| 节点阶段语义 | `renders/plates/plate_report.json` → `node_subtitle_semantics` | 三节点各一句阶段语义（已完成结构/已安装构件 vs S07 后续防水处理；后浇带明示不模拟浇筑工艺） |
| 逐帧构件状态 | `validation/component_progress_evidence.json` | `revision='ARCH-18-FIX-02'`、`frames=360`、`component_state_changes=359`、`camera_motion_used=false` |
| 渲染清单 | `validation/render_manifest.json` → `validation.node_subtitle_evidence` | 引用 `subtitle_revision` 与 `node_subtitle_semantics`；`allOk=true` |
| 最终审计 | `tests/final_audit.mjs` → **AUD-16** | 字幕关键词 + CH-F 章节范围 330–360 + 语义字段齐全；最终审计 **36/36** |

### 14.7 验证结果与复审

| 检查层 | 结果 | 证据 |
|---|---|---|
| 模型三分类（58 项 ×10 场景） | **PASS 432/432、FAIL 0、NA 158** | `validation/model_structure_checks.json` |
| Node 测试 | **67/67** | `validation/node_test_results.json` |
| 负向测试 | **20/20** | `validation/negative_test_results.json` |
| 进度采样（PG-01～07） | **7/7** | `validation/progress_state_tests.json` |
| 哈希测试 | **8/8** | `validation/hash_test_results.json` |
| 文档一致性（DC-01～08） | **8/8** | `validation/document_consistency_report.json` |
| 浏览器 QA（含 B13～B15） | **33/33**，页面错误 0 | `validation/browser_qa_report.json` |
| 场景截图 | **20/20** | `validation/scene_screenshots.json` |
| Blender 几何检查 | **87/87** | `validation/blender_geometry_report.json` |
| 逐帧图版 | **360/360**，`component_state_changes=359` | `renders/plates/plate_report.json` |
| 视频检查（V01～V05） | **5/5**，freezedetect hits=0 | `validation/video_render_report.json` |
| 渲染清单 | `allOk=true` | `validation/render_manifest.json` |
| **最终审计** | **36/36**（新增 AUD-16） | `validation/final_audit.json` |

- **提交**：ARCH-18-FIX-02 修正提交 `5312c5660e99a9365a25e7458a92286ac9a7736a`（70 files changed, 2877 insertions(+), 1561 deletions(-)）已提交并推送至 `origin/learning/architecture-foundation-06`；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准。
- **保护**：`main` 与 `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 实验目录零变更；三个未跟踪 `.miora` 文件未加入提交；真实性等级仍为 `STRUCTURE_VALIDATED`；GAP-130～148 全部保持 OPEN，未新增、未关闭、未重编号。
- 本轮完成后**停止**，不启动 ARCH-19，等待独立复审。

## 15. ARCH-18-FIX-02-CLOSEOUT 收尾记录（最终审计日志一致性）

### 15.1 问题与原因

- 收尾前已核实：`validation/final_audit.json` 为 **36/36 PASS**；`logs/final_run_ARCH18.log` 最新记录为 **36/36 PASS**；但 `logs/final_audit.log` 仍停留在旧版 **32/32 PASS**（FIX-01 新增 AUD-13～15、FIX-02 新增 AUD-16 之前的完整 stdout），三份证据的历史口径不一致。
- 原因（检查 `tests/final_audit.mjs` 实际输出方式）：脚本只把逐项 `PASS/FAIL` 行打印到 stdout，把结果写入 `validation/final_audit.json`，并仅向 `logs/final_run_ARCH18.log` 追加一行 `[时间戳] FINAL AUDIT passed/total ok=...` 摘要；脚本本身**不写** `logs/final_audit.log`。旧 `logs/final_audit.log` 是一次性的完整 stdout 重定向产物，后续重跑只更新了摘要日志，导致完整日志陈旧。

### 15.2 修复与真实执行结果

- `tests/final_audit.mjs`：在保持全部 36 项检查与判定逻辑不变的前提下，收集逐项 `PASS/FAIL` 输出；结束时以与 `logs/final_run_ARCH18.log` 摘要行**相同的完成时间戳**，将完整逐项输出与 `FINAL AUDIT` 汇总行追加到 `logs/final_audit.log`（保留历史块，不删除、不改写旧记录）。
- 收尾执行：先真实运行 `node tests/check_document_consistency.mjs`（文档一致性 **8/8 PASS**），再真实运行 `node tests/write_render_manifest.mjs`（渲染清单 `allOk=true`，关键文件 SHA256 与新文档报告同步），最后真实运行 `node tests/final_audit.mjs`（最终审计 **36/36 PASS**）。
- 日志一致性：`logs/final_audit.log` 保留原有 **32/32** 完整历史块作为历史记录，并按同一时间戳追加本次 **36/36** 完整逐项输出块；`logs/final_run_ARCH18.log` 最新摘要行与本次完整输出块时间戳、结果一致（36/36）；`validation/final_audit.json` 为本次运行生成的 **36/36 PASS**。
- 产物核对：`validation/render_manifest.json` 关键文件哈希与磁盘实际文件一致（`stale=0`、`missing=0`，`allOk=true`）；`renders/ARCH18_basement_lesson.mp4` 的 SHA256 为 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`（与视频报告、渲染清单一致，1,877,162 B / 360 帧 / 12.000 s / freezedetect hits=0）；`validation/document_consistency_report.json` 为 **8/8 PASS**。

### 15.3 边界与状态

- 本轮仅修改 `tests/final_audit.mjs` 的日志追加方式、收尾记录文档与对应 `logs/*` / `validation/*` 执行证据；**未修改**模型几何/参数/施工状态机（`config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js` 零改动），**未修改**视频与渲染素材，未降低测试标准，未删除历史日志，未改 `main`，未修改 ARCH-01～17，未启动 ARCH-19，未创建新分支或新实验目录。
- 归档前历史状态：阶段状态曾保持 **开发完成 / 待独立审核**，真实性等级保持 `STRUCTURE_VALIDATED`；本记录不代表正式审核结论，不提前宣告归档状态，独立审核确认后另行处理正式归档（正式归档结论见 §16）。
- 提交位于原分支 `learning/architecture-foundation-06`，以 `git rev-parse HEAD` 为准。

## 16. ARCH-18-ARCHIVE-01 正式归档记录

### 16.1 审核结论与提交链

- **审核结论**：ARCH-18 已完成独立技术审核，**正式通过**；阶段状态由归档前“开发完成 / 待独立审核”更新为 **正式通过 / 已归档**。
- **正式审核通过日期**：**2026-12-16**。
- **技术审核基线 HEAD（归档前分支 HEAD）**：`ea393ed10b0dbe970797fbdfd03808f5c65f7442`。
- **提交链**：
  - 原始 ARCH-18 实现提交：`84587a94f5aca91b3c93864004c58ea1549caeff`
  - ARCH-18-FIX-01 修正提交：`64e9277d478a1a0cd9969d5d9283e571d2a59802`
  - ARCH-18-FIX-02 修正提交：`5312c5660e99a9365a25e7458a92286ac9a7736a`
  - ARCH-18-FIX-02-CLOSEOUT 提交（= 技术审核基线 HEAD）：`ea393ed10b0dbe970797fbdfd03808f5c65f7442`
  - **本次正式归档提交**：`fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`（仅同步归档文档、课程状态与提交证据；不修改模型源码、参数、几何、资产、视频、测试标准、测试结果和历史日志）
  - **后续 SHA 回填提交**：将本次归档提交 SHA 回填至本报告与总览文档，随后单独提交；该回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准，不在归档提交内预写自引用 SHA。
- **分支与目录**：沿用 `learning/architecture-foundation-06`，实验目录 `experiments/ArchitectureFoundation06/`；未新建分支或项目目录，未修改 `main`，未修改 ARCH-01～17。

### 16.2 最终测试指标与视频证据（沿用归档前权威结果，本轮未重跑技术测试、未重渲视频）

- 模型三分类检查（10 场景）：**PASS 432/432、FAIL 0、NOT_APPLICABLE 158**。
- Node 测试：**67/67**；负向测试：**20/20**；进度采样 PG-01～07：**7/7**；哈希测试：**8/8**；浏览器 QA：**33/33**（页面错误 0）；场景截图：**20/20**；Blender 几何检查：**87/87**。
- 逐帧图版：**360/360**（`component_state_changes=359`、`camera_motion_used=false`）；视频检查：**5/5**（freezedetect hits=0）。
- 渲染清单：`allOk=true`；最终一致性审计：**36/36**（`validation/final_audit.json`、`logs/final_run_ARCH18.log`、`logs/final_audit.log` 最新块均为 36/36）。
- 教学短片：`renders/ARCH18_basement_lesson.mp4`，H.264 / yuvj420p / 1280×720 / 30 fps / 360 帧 / 12.000 s / 1,877,162 B / SHA256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`（与视频报告、渲染清单一致，未重渲）。
- 文档一致性检查（归档同步后真实执行 `node tests/check_document_consistency.mjs`）：**8/8 PASS**，结果见 `validation/document_consistency_report.json`，历史与最新汇总见 `logs/document_consistency.log`。

### 16.3 真实性、GAP 与归档保护

- **真实性等级**：继续保持 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED），不提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
- **GAP 状态**：**GAP-123～148 全部保持 OPEN**（GAP-123～129 与 GAP-130～148 均未关闭、未改写、未重编号）；GAP-114 保持 OPEN。归档不关闭任何 GAP。
- **ARCH-19**：楼盖体系与楼板类型仍为独立“未开始”必修课程，完整定义保留，未合并、未删减、未提前创建实现目录或开发内容。
- **未修改**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 历史成果零变更；ARCH-18 的 `config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js`、`src/scenes/scene.js`、`src/ui/panel.js`、`src/remotion/*`、`assets/*`、`drawings/*`、`renders/*`、既有测试结果 JSON 与历史日志均未修改；三个未跟踪 `.miora` 文件未提交。
- **检查脚本同步说明**：因阶段状态正式由“开发完成 / 待独立审核”变更为“正式通过 / 已归档”，`tests/check_document_consistency.mjs` 的 DC04/DC06 必须同步更新状态口径，否则会继续要求归档前状态而必然失败。更新仅调整文档状态断言（要求总览、报告、README 等当前状态一致为“正式通过 / 已归档”，并保留归档前历史说明的合法性），同时保持并强化原有课程、知识、GAP、ARCH-01～17 保护与真实性等级检查；未降低任何检查标准，未修改 `tests/final_audit.mjs` 及其技术判定标准。归档后真实执行结果仍为 **8/8 PASS**。
