# STAGE 17 阶段报告：ARCH-17 地基与基础工程（Foundation Systems）

> 仓库：`https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
> 分支：`learning/architecture-foundation-05`
> 创建基点：`6ad12469b32d41e232a84ddeedd12927d3ed9de4`（原分支 `learning/architecture-foundation-04`，Stage 19 归档基线）
> 实验目录：`experiments/ArchitectureFoundation05/`
> 阶段状态：**正式通过 / 已归档**（正式审核通过日期：2026-12-16）
> 技术审核 HEAD（归档前分支 HEAD）：`c80ea1550af4c1b0766489ad9af5dd8b48e7b291`
> ARCH-17-FIX-01 修正提交：`822ea6216e4f46df9a257a0ead3bd45958c65643`
> 本次归档提交：`338f17dd13b4f0961af6dbbb456f540a4c0b32df`（状态正式变更提交）；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准
> 真实性等级：**STRUCTURE_VALIDATED**（同时满足 GEOMETRY_VALIDATED）
> 权威运行记录：`logs/final_run_ARCH17.log`；结果 JSON：`validation/*.json`

---

## 1. 任务范围与执行原则

本阶段是建筑基础课程与可复用资产建设，不是工程设计项目：

1. **先理解构造再建模**：八课文档先给出概念、组成、连接与常见错误，再由同一模型表达。
2. **分类完整**：浅基础覆盖独立、条形、联合、筏板、箱形五类 + 基础梁；深基础覆盖预制桩/灌注桩、单桩、群桩、桩承台及连接。
3. **连接显式化**：柱—基础、墙—条形基础/筏板、桩—承台、柱—承台、垫层—基础—持力层、基础梁—基础均建为关系对象（`relations`），检查端点存在且几何对齐，而不是“看起来挨着”。
4. **参数可追溯**：唯一参数源 `config/foundation.js`；所有尺寸、土层、水位、钢筋、施工时长均标记为教学假设。
5. **不越级声明**：没有地勘、材料参数、荷载与计算，不标记 PHYSICS_VALIDATED 或 ENGINEERING_VALIDATED；几何正确 ≠ 承载力满足。
6. **知识沉淀**：八课 + 术语表 + 3 篇知识库正式条目 + 6 张 SVG + 12 s 教学短片 + Blender 资产 + 完整验证报告，并同步 `00_Overview/`。

## 2. 任务书交付项对照

| 任务书要求 | 实际交付 | 证据 |
|---|---|---|
| 八个课程模块全部完成 | `lessons/ARCH-17-01` ～ `ARCH-17-08` 八篇独立文档 + `GLOSSARY.md` | §10；`validation/final_audit.json` AUD-15 |
| 基础类型完整分类，不只独立基础 | 独立/条形/联合/筏板/箱形 + 基础梁 + 单桩概念/多桩承台/群桩（C 场景 4×4）；TYPES 六站对比 | 模型 `byType`；SH1–SH8、DP1–DP7；`renders/views/TYPES_compare.png` |
| 桩基础不能只是几根圆柱 | 桩（d=500、L=16000）嵌入承台 100mm、桩距 1800=3.6d、桩顶主筋 `pile_dowel`、穿越 4 层土进入风化岩、承台—柱—梁板传力链 | DP1–DP7、SG5、SS3；`renders/views/C_pile_detail.png` |
| 两类/三类/五类综合场景 | A 多层框架+独立基础；B 剪力墙+筏板；C 桩基础+多桩承台；D 地层+基坑+地下基础；TYPES 类型对比；E 施工过程动画（12 s MP4） | `validation/model_structure_checks.json`、`renders/ARCH17_foundation_lesson.mp4` |
| 施工动画表现对象真实变化 | `src/core/simulation.js` 驱动土体收缩消失、垫层/基础/承台底锚长高、钢筋按序揭示、模板滑入/拆出、桩与上部结构落位归零、回填从底增长 | CS1–CS6、浏览器 B06–B10、视频 V04/V05 |
| Three.js 实时表达/剖切/爆炸/交互 | `src/scenes/index.html` + `scene.js`：双裁剪平面、D 水平下扫剖切、爆炸视图、7 视角预设、高亮、`window.ARCH17` API | 浏览器 B01–B17、23 张截图 |
| React + TypeScript 面板 | `src/ui/FoundationPanel.tsx`（strict 通过）+ `control_panel.bundle.js` | `npm run panel:typecheck`、B11–B14 |
| Blender 建模与几何检查/资产 | `tests/blender_build_check.py` 生成 `assets/foundation_library.blend` / `.glb`，1096 对象，28 项检查 | `validation/blender_geometry_report.json` |
| SVG/Canvas 工程示意 | `drawings/` 6 张 SVG | `tests/make_drawings.js`；清单 `render_manifest.json` |
| Remotion 教学短片 | Remotion 4 `FoundationLesson`，12.000 s / 360 帧 / 1280×720 / H.264 | `validation/video_render_report.json` |
| Node/浏览器/模型/负向/哈希检查 | 250/250、56/56、38/38、9/9、29/29 | §4–§7 |
| 确定性生成与哈希 | schema `arch17-full-v1`，几何 + 关系 + 土层 + 空间 + 时间轴 + attrs 全量哈希 | H01–H09、B03/B15 |
| 三类知识沉淀 | `knowledge/` 3 篇正式条目；八课与术语表；总览更新 | §10 |
| 不建仓库外知识库/不动 main/不动 ARCH-01～16 | 所有更改均在 `experiments/ArchitectureFoundation05/`、`.gitignore`（追加 ARCH-17 日志例外）与 `00_Overview/` 四个文档 | §15 未修改证据 |

## 3. 模型与参数（最终）

- 唯一参数源：`config/foundation.js`（尺寸/柱网/墙线/土层/水位/钢筋/模板/场景/时间轴/视角/校验）。`src/core/model.js` 不含场景常量副本。
- 坐标：单位 mm，+Z 向上；Three.js 侧仅在 `src/scenes/scene.js` 做 mm→m 与轴向映射（`BoxGeometry(sx, sz, sy)`，世界 Y=模型 Z）。
- schema：构件 `{id,type,role,group,system,bbox,size,center,z_range,volume_mm3,attrs}`；关系 `{id,kind,from,to,tolerance_mm,note}`；输出 `{meta,components,relations,soil_layers,spaces,summary,timeline,hash,hashFull}`。
- 全量哈希载荷：`{scenario, geometry, relations, soil, spaces, timeline}`（schema `arch17-full-v1`），几何哈希覆盖全部构件 bbox、类型与 id；关系与 attrs 变化只改变全量哈希。

| 场景 | 内容 | 构件 | 关系 | 几何哈希 | 全量哈希 | z 范围 (mm) |
|---|---|---:|---:|---|---|---|
| A | 多层框架 + 独立基础 | 420 | 523 | `05b7b95d` | `6206fecc` | -1700 ~ 10800 |
| B | 剪力墙 + 筏板基础 | 63 | 50 | `4dbe12d9` | `104d9080` | -1900 ~ 9900 |
| C | 框架 + 桩基础 + 多桩承台 | 261 | 311 | `8b5ced93` | `0c7e11ee` | -22000 ~ 6200 |
| D | 地层剖面 + 基坑 + 地下基础 | 144 | 138 | `e12c072a` | `7313f3ed` | -22000 ~ 1200 |
| TYPES | 浅基础与桩基础对比 | 208 | 234 | `a9725a3d` | `8cf2cb03` | -22000 ~ 1400 |

关键参数（全部为教学假设）：独立基础 3200×3200×350 + 2200×2200×350，垫层 100mm 外伸 100mm；柱 500×500；基础梁 17 根、顶 -800；条基宽 1000、厚 400；联合基础 5200×3000×600；筏板 26000×17000×800、墙线 y=16000/22000/28000；箱形基础 6000×4000×2500（底板 400、顶板 300、墙厚 300）；桩 d=500、L=16000（顶 -1900、底 -17900）、承台 3400×3400×1000、桩距 1800、嵌入 100；土层 5 层（fill 0~-800、bearing_clay -800~-3200、soft_clay -3200~-7000、bearing_sand -7000~-13500、weathered_rock -13500~-22000）；地下水位 -2000；保护层 40、名义钢筋 16mm、视觉加粗 60mm、模板厚 40 间隙 30；时间轴 360 帧 @30fps。

## 4. 模型结构检查（250/250）

`tests/run_model_checks.js` 对 A/B/C/D/TYPES 五场景分别运行同一套 50 项检查（`src/validation/checks.js`），结果 `validation/model_structure_checks.json`：

| 组 | 数量 | 实际检查内容（每项均运行于全部 5 场景） |
|---|---:|---|
| OV | 5 | OV1 基础类型分组完整；OV2 埋深配置与几何一致；OV3 分类名称完整；OV4 传力路径与关系端点有效；OV5 不越级声明工程/物理验证 |
| SH | 8 | SH1 独立基础数量/轴网；SH2 阶梯尺寸递减、垫层外伸、柱脚接触；SH3 条形基础连续、墙落条基长度内；SH4 联合基础双柱关系；SH5 筏板边界包住墙线/平面对齐；SH6 箱形空腔/实体填充 ≤15%；SH7 基础梁 17 根连接独立基础；SH8 六类基础几何签名互异 |
| DP | 7 | DP1 桩型分类；DP2 桩径/桩长与配置一致；DP3 桩距 ≥3d 且关于承台中心对称；DP4 桩顶嵌入 ≥50mm 且在承台轮廓内；DP5 桩—承台归属唯一、每承台 ≥2 桩；DP6 桩端进入最深 bearing 层顶面以下；DP7 柱—承台—桩传力链完整 |
| SG | 6 | SG1 土层竖向连续无缺口/重叠（含坑底以下）；SG2 地下水位一致且在土层范围内；SG3 基坑边界与配置一致、坑底不外泄；SG4 每个基础/垫层有持力层关系；SG5 桩穿越 ≥4 层土与水位；SG6 土层/水位带 visual_only/assumed 标记 |
| RB | 6 | RB1 垫层厚度/外伸/顶面接宿主底；RB2 钢筋保护层四侧/底顶余量 ≥ cover；RB3 柱插筋/桩顶筋与宿主和上部构件关联、弯折示意；RB4 模板四侧、间隙、厚度、不穿插混凝土；RB5 每类基础均有底/顶钢筋示意；RB6 名义直径/视觉厚度/教学标记符合假设表 |
| CS | 6 | CS1 浅基础/桩基础/筏板各 10 阶段齐全；CS2 阶段时间窗连续覆盖 360 帧；CS3 施工依赖先序正确；CS4 模拟状态对土体/钢筋/模板/混凝土/回填/构件产生真实变化（非仅相机）；CS5 浅基础与桩基工艺差异明确（成孔/沉桩、桩检、桩顶筋）；CS6 上部结构与回填不早于基础混凝土 |
| SS | 6 | SS1 柱与独立基础/承台对中且柱底接触；SS2 墙与筏板/条基及层间连续；SS3 桩—承台—柱真实几何连接；SS4 全构件支承链无悬空；SS5 基础/垫层与土体正确相交、无土体侵入基础；SS6 模型同时有地上与地下构件，形成连续剖切范围 |
| PG | 6 | PG1 五场景哈希互异；PG2 基础尺寸由配置驱动（覆盖/递增检验）；PG3 轴网/墙线/柱位布置完整；PG4 双哈希敏感性与确定性；PG5 非法参数拒绝（桩距<3d、桩长≤0、水位>地坪、筏厚<200、保护层<20、阶梯不递减）；PG6 字段/ID 唯一/关系类型/网格参数完整 |

结果矩阵：A 50/50，B 50/50，C 50/50，D 50/50，TYPES 50/50，合计 **250/250**。

## 5. 负向测试（38/38）

`tests/run_negative_tests.js`：克隆真实模型 → 精确变异 → `runOnly(model, target_check)` 断言目标检查失败并记录错误信息。结果 `validation/negative_test_results.json` 38/38 通过：

| 类别 | 用例 |
|---|---|
| 缺失构件/关系（14） | NEG-01 删柱—基础关系→OV4；NEG-03 删独立基础上阶→SH2；NEG-05 联合基础少一柱关系→SH4；NEG-08 删 1 根基础梁→SH7；NEG-09 删条基整组→SH8；NEG-14 删桩—承台归属→DP5；NEG-16 删承台—柱关系→DP7；NEG-20 删垫层—持力层关系→SG4；NEG-21 删桩穿越风化岩关系→SG5；NEG-25 柱插筋未关联柱→RB3；NEG-27 删筏板钢筋→RB5；NEG-34 删承台全部桩关系→SS3；NEG-35 删下阶垫层支承→SS4；NEG-38 删一根柱→PG3 |
| 错位/越界/穿插（10） | NEG-04 墙移出条基→SH3；NEG-06 墙越出筏板→SH5；NEG-12 桩距 2.4d→DP3；NEG-13 桩顶脱开→DP4；NEG-19 基坑越界→SG3；NEG-24 底筋越保护层→RB2；NEG-26 模板穿插→RB4；NEG-32 柱—基础错位 100mm→SS1；NEG-33 墙离筏板顶/层间断开→SS2；NEG-36 土体侵入基础→SS5 |
| 参数/标记篡改（9） | NEG-02 越级声明 validated→OV5；NEG-07 箱形空腔填实→SH6；NEG-10 桩型 unknown→DP1；NEG-11 桩长与几何不一致→DP2；NEG-15 桩长缩短未入持力层→DP6；NEG-18 水位篡改→SG2；NEG-22 土层丢 visual_only→SG6；NEG-23 垫层厚度/位置改错→RB1；NEG-28 名义直径偏离假设表→RB6 |
| 施工逻辑/状态（5） | NEG-17 删坑底下土层→SG1；NEG-29 钢筋依赖混凝土（倒序）→CS3；NEG-30 开挖土体类型改错→CS4；NEG-31 上部结构早于基础混凝土→CS6；NEG-37 移除全部地上结构→SS6 |

负向测试实际暴露并促成修复：DP6 原取 `Math.max` 导致持力层判定错误，已改为最深 bearing 层顶面 `Math.min`；SH8/RB5/CS4/PG3 修正为使用当前场景模型。

## 6. 哈希与确定性（9/9）

`validation/hash_test_results.json`：H01 同参重复一致；H02 五场景几何/全量哈希互异；H03 仅几何 +10mm 同时改双哈希；H04 仅增关系只改全量哈希；H05 仅改 attrs 假设标志只改全量哈希（本轮修复：`fullHashPayload` 纳入 attrs）；H06 schema 字段完整；H07 几何载荷排序确定且覆盖全部构件 bbox；H08 改桩长只改 C 不改 A；H09 改构件 id 改变几何哈希。浏览器 B03（五场景）与 B15（切换后确定性）证明浏览器生成与 Node 一致。

## 7. 浏览器 QA（29/29）与构造状态证据

`tests/run_browser_qa.mjs`（Chrome headless WebGL，1280×720）→ `validation/browser_qa_report.json`：

- B01 初始化无错；B02 Three r160 / 画布 1280×720。
- B03-A/B/C/D/TYPES：五场景浏览器 hash/hashFull、构件数、Mesh 数全部与 Node 一致（420/63/261/144/208）。
- B04-*：WebGL 画面非空（nonBg 0.168 / 0.171 / 0.283 / 0.442 / 0.310），glError=0；B05-*：地面以上结构可见（69/15/17/13/5）。
- B06：A 场景基坑土体 `scaleY` 1→0.50→不可见、垫层从 0.02 长高、钢筋显现 89 根、基础长高到完整。
- B07：柱 offset 由 31.58 衰减到 0（逐步落位）。
- B08：C 场景 f192→f193 桩出现、offset 3500→2100/2756→f195 归零（非相机移动）。
- B09：D 场景剖切参数变化（cut=0.86）并伴随画面 nonBg 0.521→0.442。
- B10：爆炸视图使网格 Y 汇总 -249.5→-210.53（真实位移）。
- B11–B14：React 面板挂载（9 按钮/1 下拉/5 复选框/2 滑块），剖切按钮、土层显示切换、场景下拉切换 C@248 均生效。
- B15 重复生成哈希一致；B16 四视角相机位置/目标互异；B17 全程无未捕获 JS/WebGL 错误。
- 构造状态采样另存 `validation/browser_construction_samples.json`（A 场景 12 个帧点）。

## 8. Blender 几何检查与资产（28/28）

`tests/blender_build_check.py`（Blender 4.5.10 LTS headless）读取 `assets/model_dump.json`，为每个构件在集合 `ARCH17_<S>` 下创建立方体（mm→m，材质分类着色，根 Empty 记录 hash），检查并导出：
- 28 项检查全部 PASS（每场景：对象数量、尺寸有效、外形尺寸误差 ≤2mm、关系端点、竖向范围；全局：资产保存、GLB 导出等），共 **1096 对象**（420+63+261+144+208）。
- `assets/foundation_library.blend`（7,777,289 B）与 `assets/foundation_library.glb`（1,671,212 B）；`validation/blender_geometry_report.json`。
- 说明：Blender 模型为检查/资产用途的独立立方体集合，不含材质贴图、UV、骨骼与动画；非“美术成片级”模型（见 GAP-126/127）。

## 9. 渲染产物：视图、关键帧、SVG 与视频

### 9.1 场景截图与关键帧（23/23）
`tests/capture_scene.mjs` → `validation/scene_screenshots.json`：
- 8 视图：`A_overview`、`A_plan`、`A_rebar_detail`、`B_overview`、`C_overview`、`C_pile_detail`、`D_strata_pit`、`TYPES_compare`。
- 15 关键帧：`kf_000_setting_out`、`kf_020_excavation`、`kf_050_rebar`、`kf_062_formwork`、`kf_076_concrete`、`kf_100_superstructure`、`kf_128_B_excavation`、`kf_156_B_raft_rebar`、`kf_176_B_superstructure`、`kf_194_C_piling`、`kf_226_C_cap_rebar`、`kf_248_C_complete`、`kf_270_D_cut_sweep`、`kf_300_D_cut_sweep2`、`kf_330_T_explode`。
- 每张均检查 nonBg>0.05、glError=0、visible>0；全部 PASS，文件在 `renders/views/` 与 `renders/keyframes/`。

### 9.2 SVG 工程示意（6 张）
`drawings/overview_upper_foundation_soil.svg`（上部—基础—地基关系图）、`shallow_foundation_types.svg`（浅基础类型对比）、`pile_cap_detail.svg`（桩—承台—柱与连接细节）、`rebar_cover_section.svg`（钢筋/保护层/模板剖面）、`soil_strata_groundwater.svg`（土层/水位/桩穿越）、`construction_timeline.svg`（施工时间轴）。

### 9.3 教学短片（实际渲染产物）
| 项 | 值 |
|---|---|
| 文件 | `renders/ARCH17_foundation_lesson.mp4` |
| 大小 / SHA256 | 1,926,504 B / `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf` |
| 容器/编码 | MP4 / H.264（yuvj420p），无音轨 |
| 分辨率 / 帧率 / 帧数 / 时长 | 1280×720 / 30 fps / 360 帧 / 12.000 s |
| 码率 | 1,284,336 bps（约 1.28 Mbps） |
| 渲染链 | `tests/render_plates.mjs` 用同一 Three.js 场景渲染 360 张 1280×720 JPEG（q82，28,572,399 B，49.2 s，五章 hash 绑定）→ `src/remotion/index.tsx`（Remotion 4 `FoundationLesson`，`--public-dir=renders`，Chrome headless，crf=20，concurrency=2）叠加章节、阶段、教学字幕、进度条与真实性标签 → H.264 MP4 |
| 检查 | `tests/check_video.mjs`：V01 文件存在；V02 编码/分辨率/帧率；V03 360 帧/12.000s；V04 解码 6 帧互异；V05 全片无 ≥0.5s 冻结；V06 渲染绑定五场景 hash。**6/6 PASS**（`validation/video_render_report.json`） |
| 章节时间轴 | CH-A 0–108 帧（独立基础施工）、CH-B 108–184（筏板施工）、CH-C 184–252（桩基施工）、CH-D 252–308（地层剖切下扫）、CH-T 308–360（类型对比爆炸） |
| 状态变化 | 土体开挖收缩→消失；垫层/基础/承台底部锚定长高；钢筋按序揭示；模板滑入/拆出；桩与上部结构落位；回填从底增长；爆炸视图真实位移 |
| 解码抽帧 | `renders/video_frames/video_t0_5.jpg`、`t2_5`、`t4_5`、`t7`、`t9`、`t11`（6 张，互异） |

## 10. 三类知识沉淀与正式知识库更新

### 10.1 实验目录内
- **八课文档**：`lessons/ARCH-17-01-foundation-overview.md`、`02-shallow-foundations.md`、`03-deep-foundations-piles.md`、`04-soil-strata-groundwater.md`、`05-foundation-details-rebar.md`、`06-foundation-construction.md`、`07-foundation-superstructure.md`、`08-procedural-foundation-system.md`；术语表 `lessons/GLOSSARY.md`。
- **A 领域专业知识**：`knowledge/KNOWLEDGE_ARCH17_FOUNDATION_SYSTEMS.md`（分类原理、构造组成、施工、常见错误、工程边界、资料线索）。
- **B 三维建模与程序化**：`knowledge/PROCEDURAL_FOUNDATION_MODELING.md`（参数化生成器、坐标映射、土层剖面生成、钢筋/模板抽样、施工状态机、Three.js/React/Blender/Remotion 链路、扩展规则）。
- **C 真实性与质量验证**：`knowledge/VALIDATION_AND_AUTHENTICITY.md`（等级判定、50 项检查矩阵、负向/哈希/浏览器/Blender/视频证据、未验证事项与 GAP）。

### 10.2 正式知识库（`00_Overview/`）
- `INDEX.md`：版本与当前分支更新到 ARCH-17 开发分支；新增 §41 记录八课、模型、检查、渲染、真实性、GAP 与证据索引。
- `MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`：ARCH-17 状态在开发阶段改为“开发完成 / 待正式审核”（归档前历史状态，已由 §18 的“正式通过 / 已归档”取代）；Stage 20 进度与统计更新；ARCH-18、ARCH-19 仍各自独立“未开始”；证据索引与变更记录追加 V1.6。
- `CHANGELOG.md`：顶部新增 ARCH-17 条目（按现有 7 字段模板，日期 2026-12-16），记录新增/修改/复用/验证/未验证边界。
- `GAPS.md`：登记 GAP-123～GAP-129（全部 OPEN），并更新 P2 汇总；GAP-114 保持 OPEN（ARCH-18/19 未开始）。

## 11. 复用与新增模块

| 类型 | 模块 | 说明/复用依据 |
|---|---|---|
| 复用 | `ArchitectureFoundation01/src/core/units.js` | `TOL_MM`、`roundMm`、`stableStringify`、`hashOf`；沿用既有毫米单位与 FNV-1a 哈希口径，不改源文件 |
| 复用 | `ArchitectureFoundation01/src/validation/geometry.js` | 几何检查辅助范式 |
| 复用 | `ArchitectureFoundation04` 工程范式 | 构件/关系 JSON schema、`browser_harness` CDP 截图、`run_browser_qa` 分场景断言、渲染清单与负向测试组织；按 ARCH-17 需要重写为地基基础模型与 50 项检查，不直接拷贝旧场景 |
| 复用 | `Mechanical3DRenderingHyperFrames01/src/three.min.js` | Three.js r160 共享本地库，避免 CDN 依赖 |
| 新增 | `config/foundation.js` | 唯一参数源与 `validateParams` |
| 新增 | `src/core/model.js` | 参数化基础生成、桩群/承台、土层环段、双哈希、五场景装配 |
| 新增 | `src/core/simulation.js` | 对象级施工/回填/爆炸/剖切状态机 |
| 新增 | `src/validation/checks.js` | 50 项分类检查 + `runOnly` 供负向测试 |
| 新增 | `src/scenes/*`、`src/ui/*` | Three.js 场景/API 与 React+TS 面板 |
| 新增 | `src/remotion/*` | Remotion 合成与字幕元数据 |
| 新增 | `tests/*`、`drawings/*`、`assets/*`、`lessons/*`、`knowledge/*` | 15 个脚本、6 张 SVG、BLEND/GLB/JSON、八课+术语表+3 篇知识 |
| 修改 | `.gitignore` | 仅追加 ARCH-17 日志入库例外、忽略 `logs/.chrome-cdp-profile/`、`renders/plates/`、`node_modules/` |

## 12. 关键修复记录（真实过程）

1. **浏览器全局参数缺失**：`config/foundation.js` 未暴露 `global.ARCH17.foundationParams`，浏览器取不到配置；补齐后 B01/B03 通过。
2. **全量哈希不含 attrs**：H05 失败，`fullHashPayload` 增补 `attrs` 并暴露 `hashPayload`，H05 通过。
3. **检查取错场景模型**：SH8/RB5/CS4/PG3 误用基准模型；改为当前场景模型后 250/250。
4. **持力层判定反向**：DP6 用 `Math.max` 取表层顶，改为 `Math.min` 取最深 bearing 层顶面；NEG-15 可检出。
5. **测试哈希未随变异刷新**：`tests/helpers.js` 新增 `hashModel`，`mutate` 后重算；哈希测试由 2/9 逐步升至 9/9。
6. **Three.js 楼板竖立**：`BoxGeometry(sx, sz, sy)` 轴映射错误（sy/sz 颠倒），修正后水平楼板与墙方向正确，所有视图重截。
7. **施工断言与证据**：B06 垫层/基础阶段断言修正；B08 取帧 193 显示桩落位过程；B10 用 `meshYSum` 证明爆炸为真实位移。
8. **Blender 关系端点**：接受土层 key 与空间 id 后 28/28；最终轮曾因命令行 flag 写法（脚本要求 4 个位置参数）报错一次，已更正并记录在最终日志。
9. **文档修正**：lesson 03 修正 C 承台垫层表述（未单独建模，GAP-129）；lesson 07 基础梁数量修正为每层 17×3=51；lesson 06 CS6 措辞对齐检查。

## 13. 真实性等级、能力边界与 GAP

**等级：STRUCTURE_VALIDATED（含 GEOMETRY_VALIDATED）。**
依据：模型结构检查 250/250、负向 38/38、哈希 9/9、浏览器 29/29、Blender 28/28、视频 6/6、最终审计 27/27；覆盖几何尺寸、分类、连接、空间对齐、土层/水位、钢筋/保护层、施工阶段顺序与对象状态变化、确定性生成。

**未进行（因此不高于 STRUCTURE_VALIDATED）**：地基承载力、沉降/差异沉降、抗浮、渗流、基坑支护稳定、混凝土/钢筋承载力与裂缝/冲切/剪切、抗震、施工组织与安全、规范符合性校核。概念线索（GB 50007-2011、GB 50202-2018、JGJ 94-2008、16G101-3、22G101-3、GB 50010）仅用于术语与概念核对，未逐条实现或判定。

| GAP | 内容 | 状态 |
|---|---|---|
| GAP-123 | 全部土层厚度/颜色、水位、尺寸、钢筋、工期为教学假设，无勘察/设计依据 | OPEN |
| GAP-124 | 未做承载力/沉降/抗浮/渗流/支护/结构承载力与规范符合性计算，等级上限 STRUCTURE_VALIDATED | OPEN |
| GAP-125 | 钢筋为抽样示意（4–8 根/方向、名义 16mm、视觉加粗 60mm、锚固/搭接未校核） | OPEN |
| GAP-126 | 桩为直桩几何示意，不表达成孔/沉桩工艺、扩底、接桩、完整钢筋笼、检测 | OPEN |
| GAP-127 | 剖切为裁剪平面无实体切面填充；土体为分层 AABB 环形近似，无渗流/真实地质体 | OPEN |
| GAP-128 | 施工阶段为教学时间轴，未建模工期/机械/支护/降水/施工缝/后浇带与安全 | OPEN |
| GAP-129 | 桩承台下垫层、桩头凿除/截桩细部未单独建模 | OPEN |

## 14. 复现命令

见 `README.md` §2。最小验证链：`run_model_checks.js` → `run_node_tests.js` → `run_negative_tests.js` → `run_hash_tests.js` → `run_browser_qa.mjs` → `capture_scene.mjs` → `export_model_json.js` + Blender → `make_drawings.js` → `make_remotion_meta.js` → `render_plates.mjs` → `npm run remotion:render` → `check_video.mjs` → `write_render_manifest.mjs` → `final_audit.mjs`。

## 15. 提交、推送与保护证据

- **分支**：`learning/architecture-foundation-05`，由 `learning/architecture-foundation-04`（基线 `6ad12469b32d41e232a84ddeedd12927d3ed9de4`，Stage 19 归档后状态）创建；未切到 `main` 提交。
- **实现提交**：`5d35d5bd482c065dc17350b1a64163f465d3832e`（2026-12-16 02:17:18 +0800，`feat(architecture): complete ARCH-17 foundation systems learning stage`；114 files changed, 24384 insertions(+), 9 deletions(-)）。
- **推送**：`git push -u origin learning/architecture-foundation-05` 成功（exit 0，`* [new branch] learning/architecture-foundation-05 -> learning/architecture-foundation-05`，已设置 upstream；GitHub PR 链接 `https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base/pull/new/learning/architecture-foundation-05`）。此前曾遇到远端 `git fetch` 的 `Empty reply from server`，本轮 push 已成功，不再是阻塞。
- **SHA 回填提交**：本报告与 `00_Overview/CHANGELOG.md` 的提交记录回填提交（只改文档中的提交 SHA/保护证据，不改代码、模型、JSON、视频或测试）；该回填提交即分支最终 HEAD，以 `git rev-parse HEAD` 为准，不预写自引用 SHA。
- **ARCH-17-ARCHIVE-01 归档提交链**：状态正式变更提交（归档提交）为 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`，只同步文档状态；随后 SHA 回填提交把该 SHA 写入本报告文首、§15 与 §18，并为分支最终 HEAD。归档前技术审核 HEAD 为 `c80ea1550af4c1b0766489ad9af5dd8b48e7b291`；FIX-01 修正提交为 `822ea6216e4f46df9a257a0ead3bd45958c65643`（详见 §18.1）。
- **改动范围核对**：`git diff --name-only 6ad12469b32d41e232a84ddeedd12927d3ed9de4 <实现提交>` 仅包含 `.gitignore`（1 文件）、`00_Overview/{CHANGELOG,GAPS,INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP}.md`（4 文件）与 `experiments/ArchitectureFoundation05/`（109 文件）；无其他路径（`git diff --cached --name-only` 过滤 AF05/overview/.gitignore 为空）。
- **main 未修改**：`origin/main` 与本地 `main` 均为 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（与任务前一致）；本分支未向 `main` 提交或合并。
- **ARCH-01～16 未修改**：`git diff --stat 6ad12469b32d41e232a84ddeedd12927d3ed9de4 <实现提交> -- experiments/ArchitectureFoundation01 experiments/ArchitectureFoundation02 experiments/ArchitectureFoundation03 experiments/ArchitectureFoundation04` 输出为空（0 文件变更）；归档提交引用保持不变：Stage 16 `412e078`、Stage 17 `4360717`、Stage 19 归档提交 `e5c6bd3b3d6ed52d50863dea4b05b19b95221f4e`（`git log --oneline -1` 可复核）。
- **用户文件与忽略项**：三个未跟踪用户文件 `修复双扇门铰链与内外开启方向.miora`、`开始第九阶段任务.miora`、`第八阶段任务书.miora` 未加入提交（实现提交中 `miora` 匹配数 0），保持原样；`node_modules/`、`renders/plates/`（360 帧，可由 `tests/render_plates.mjs` 重跑）、`logs/.chrome-cdp-profile/` 由 `.gitignore` 忽略，未入库；`.blend1` 备份已删除。提交后工作树仅剩上述 3 个未跟踪 `.miora` 文件。
- **提交内容**：八课 + 术语表 + 3 篇知识文档 + 五场景模型与检查 + Three.js/React 面板/Remotion 视频 + 6 SVG + BLEND/GLB + 23 张视图/关键帧 + 6 张解码帧 + 12 份 validation JSON + 14 篇日志/日志说明 + 总览四文档更新。

## 16. 最终交付核对

- [x] 仓库地址、分支、基线、最终 HEAD SHA（最终回复与 §15 回填）
- [x] 八课独立文档 + 术语表 + 3 篇 knowledge 文档
- [x] 正式知识库更新：INDEX、ROADMAP、CHANGELOG、GAPS
- [x] 五类综合场景 + 统一参数源 + 双哈希
- [x] Three.js 场景、React+TS 面板、Blender 资产、SVG 图纸、Remotion 视频
- [x] Node 56/56、模型 250/250、负向 38/38、哈希 9/9、浏览器 29/29、截图 23/23、Blender 28/28、视频 6/6、最终审计 27/27
- [x] 23 张截图/关键帧 + 6 张视频解码帧 + 12 s MP4 + 360 帧底片（本地）
- [x] 真实执行日志 `logs/final_run_ARCH17.log` 及分项日志
- [x] 未修改 main、未修改 ARCH-01～16 归档成果、未提交用户 `.miora` 文件（§15）
- [x] ARCH-17 已正式通过 / 已归档（2026-12-16；§18）；ARCH-18、ARCH-19 保持独立未开始
- [x] GAP-123～129 独立编号、全部 OPEN

---

## 17. ARCH-17-FIX-01：土层标高一致性与桩距 3d 表述修正（文档级）

本轮为**文档一致性修正**，不重新制作模型、不改几何/参数/视频、不增加验证等级。分支仍为 `learning/architecture-foundation-05`，修正当时的 STATUS 仍为“开发完成 / 待正式审核”，未宣称通过/归档（归档前历史状态；正式归档结论见 §18）。

### 17.1 土层标高统一（唯一参数源：`config/foundation.js`，未修改）

修正前旧值残留在两处：本报告 §3 关键参数段（`bearing_sand -7000~-12000`、`weathered_rock -12000~-22000`）与 `00_Overview/GAPS.md` GAP-123 说明（`砂层 -7000~-12000`、`风化岩 -12000~-22000`）。八课、README、3 篇 knowledge 与 6 张 SVG 原已用正确值，无需改动。修正后五层边界如下（单位 mm）：

| 土层 | 修正前（错误） | 修正后（= 参数源） |
|---|---|---|
| 回填土 fill | 0 ~ -800 | 0 ~ -800 |
| 粉质黏土持力层 bearing_clay | -800 ~ -3200 | -800 ~ -3200 |
| 软弱黏性土 soft_clay | -3200 ~ -7000 | -3200 ~ -7000 |
| 密实砂砾持力层 bearing_sand | -7000 ~ **-12000** | -7000 ~ **-13500** |
| 风化岩层 weathered_rock | **-12000** ~ -22000 | **-13500** ~ -22000 |

严禁为对齐文档而改参数源：`config/foundation.js` 的 `soil.layers` 本轮零改动（见检查 DC01）。

### 17.2 桩距 3d 适用范围说明

在 `lessons/ARCH-17-03`、`lessons/ARCH-17-02`、`knowledge/KNOWLEDGE_ARCH17_FOUNDATION_SYSTEMS`、`knowledge/VALIDATION_AND_AUTHENTICITY` 四处补充：`≥3d` 是**本教学模型**采用的桩距检查阈值（DP3 / NEG-12），不是所有桩型、地层条件与工程项目统一适用的规范结论；真实工程桩距须按桩型、施工方法、地质条件及适用规范和设计要求确定。DP3 检查与 NEG-12 负向测试保持不变，未新增工程验证等级，真实性等级仍为 STRUCTURE_VALIDATED。

### 17.3 文档一致性检查（8/8 PASS）

新增 `tests/check_document_consistency.mjs`，真实执行日志 `logs/document_consistency.log`，结果 `validation/document_consistency_report.json`（`ok=true`，8/8）：DC01 五层边界与参数源一致；DC02 风化岩顶 -13500；DC03 19 份 ARCH-17 文档及 4 份 overview 文档无残留 -12000；DC04 桩距 3d 四处均含适用范围说明且 DP3/NEG-12 在位；DC05 ARCH-18/19 仍独立未开始；DC06 相对基线 ARCH-01～16 零文件变更；DC07 GAP-123～129 全 OPEN；DC08 真实性等级未越级。

### 17.4 保护证据（本轮复核）

- **五场景哈希/构件/关系未变**：由未改的 `config/foundation.js` + `src/core/model.js` 现场重建，A `05b7b95d`/`6206fecc`/420/523、B `4dbe12d9`/`104d9080`/63/50、C `8b5ced93`/`0c7e11ee`/261/311、D `e12c072a`/`7313f3ed`/144/138、TYPES `a9725a3d`/`8cf2cb03`/208/234，与 `validation/hash_test_results.json` 全部一致。
- **未重生成证据**：`validation/*.json`（除新增一致性报告）、`assets/`、`renders/` 视频与关键帧、`config/`、`src/`、`tests/run_*.js` 均未改动；视频 SHA 仍 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`。
- **main 未改**：本地与 `origin/main` 均 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。ARCH-01～16 实验目录相对基线 `6ad12469` 零变更（DC06）。
- **GAP/等级**：GAP-123～129 全 OPEN；真实性 STRUCTURE_VALIDATED。
- **本轮修正提交 SHA**：`822ea6216e4f46df9a257a0ead3bd45958c65643`（`fix(architecture): align ARCH-17 soil elevations and clarify pile-spacing 3d scope`）；回填提交为本分支最终 HEAD，以 `git rev-parse HEAD` 为准。

---

## 18. ARCH-17-ARCHIVE-01：正式审核通过后的归档状态同步

> 本节为正式归档记录，状态口径以本节与文首为准。§1～§17 中的原始测试数据、GAP、真实性等级与开发/修正过程历史一律保留，不重写、不删除。

### 18.1 审核决定与提交标识
- **审核决定**：ARCH-17 技术审核**正式通过**；正式审核通过日期 **2026-12-16**；阶段状态由“开发完成 / 待正式审核”改为 **正式通过 / 已归档**。
- **技术审核 HEAD（归档前分支 HEAD）**：`c80ea1550af4c1b0766489ad9af5dd8b48e7b291`。
- **ARCH-17-FIX-01 修正提交**：`822ea6216e4f46df9a257a0ead3bd45958c65643`（`fix(architecture): align ARCH-17 soil elevations and clarify pile-spacing 3d scope`）。
- **本次归档提交**：`338f17dd13b4f0961af6dbbb456f540a4c0b32df`（状态正式变更提交，只同步文档状态，不改代码/参数/证据）。回填该 SHA 的提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准；不在同一提交内预写自引用 SHA。
- **分支与推送**：仍为 `learning/architecture-foundation-05`（原分支）；归档提交与 SHA 回填提交均推送到该分支，未切到 `main`、未合并。

### 18.2 文档同步范围（仅四个文件）
| 文件 | 同步内容 |
|---|---|
| `experiments/ArchitectureFoundation05/STAGE17_REPORT.md` | 文首状态、日期与三个 SHA；§15 归档提交链；§16 核对项；§17 历史状态标注；新增 §18 |
| `00_Overview/INDEX.md` | 版本行与分支行状态；§41 引言、§41.5 提交与调用；保留 §41.1～41.3 原始八课与验证证据 |
| `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` | ARCH-17 行、Stage 20 行、编号口径说明、总述、进度看板与证据索引状态；ARCH-18/19 保持未开始；总课程数 19 不变 |
| `00_Overview/CHANGELOG.md` | 顶部新增归档条目（含 FIX-01 修正与 8/8 文档一致性检查结果）；旧条目保留为归档前历史 |

### 18.3 FIX-01 修正与 8/8 文档一致性检查（与模型测试严格区分）
- FIX-01 是**文档级修正**：土层边界统一到唯一参数源（`bearing_sand -7000~-13500`、`weathered_rock -13500~-22000`），并在四处补充“≥3d 为本教学模型桩距检查阈值，真实工程须按桩型/施工方法/地质条件/规范与设计要求确定”的适用范围说明；`config/foundation.js`、`src/core/model.js`、`src/validation/checks.js` 零改动，DP3 与 NEG-12 未变。
- `tests/check_document_consistency.mjs` 的 **8/8 PASS（DC01～DC08）** 是**文档一致性检查**，结果 `validation/document_consistency_report.json`（`ok=true`），真实执行日志 `logs/document_consistency.log`；检查对象为土层标高、3d 表述、ARCH-18/19 状态、ARCH-01～16 保护、GAP-123～129 与真实性等级。
- **不得混同**：8/8 文档检查 ≠ 模型测试。模型/渲染验证仍以原有权威结果为准：模型结构 **250/250**、Node **56/56**、负向 **38/38**、哈希 **9/9**、浏览器 **29/29**、截图 **23/23**、Blender **28/28**、视频 **6/6**、最终审计 **27/27**。本归档不重跑模型测试、不重生成任何原验证 JSON，也未新增验证等级。

### 18.4 保护范围复核（归档前后一致）
- **模型源码/配置/参数**：`config/foundation.js`、`src/core/model.js`、`src/core/simulation.js` 未修改；五场景构件/关系/几何与全量哈希保持 A `05b7b95d`/`6206fecc`、B `4dbe12d9`/`104d9080`、C `8b5ced93`/`0c7e11ee`、D `e12c072a`/`7313f3ed`、TYPES `a9725a3d`/`8cf2cb03`。
- **视频/截图/Blender 资产**：未修改；视频 SHA256 仍 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`。
- **验证 JSON**：`validation/*.json`（12 份）未重新生成，归档前后 SHA256 逐份比对一致。
- **GAP**：GAP-123～GAP-129 全部保持 **OPEN**，`00_Overview/GAPS.md` 未修改；GAP-114 保持 OPEN。
- **真实性等级**：仍为 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED），未升 PHYSICS/ENGINEERING。
- **ARCH-01～16**：相对基线 `6ad12469b32d41e232a84ddeedd12927d3ed9de4` 零文件变更；Stage 16 `412e078`、Stage 17 `4360717`、Stage 18 归档提交、Stage 19 归档提交 `e5c6bd3b3d6ed52d50863dea4b05b19b95221f4e` 引用不变。
- **main**：本地与 `origin/main` 均 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`，未修改、未合并。
- **ARCH-18 / ARCH-19**：仍各自独立“未开始”，未启动 ARCH-18；建筑基础体系总课程数仍为 19（16 原定 + 3 追加）。
- **用户文件**：三个未跟踪 `.miora` 文件未加入提交。

### 18.5 状态一致性核对
- 四份文档当前状态均为“正式通过 / 已归档（2026-12-16）”；路线图中 ARCH-18/19 仍为“未开始”；旧“开发完成 / 待正式审核”字样仅出现在明确标注为归档前历史的位置。
- 文档检查：`tests/check_document_consistency.mjs` 8/8 PASS；另核对报告文首、INDEX 版本行与 §41、ROADMAP ARCH-17 行与 Stage 20 行、CHANGELOG 顶部归档条目，状态全部一致。