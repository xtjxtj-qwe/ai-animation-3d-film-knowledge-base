# ARCH-18-08 综合参数化建模、复现与验证

> 所属阶段：ARCH-18 地下结构、防水与回填 · 课程模块 08 / 08
> 真实性等级：**GEOMETRY_VALIDATED / STRUCTURE_VALIDATED**（验证针对几何/结构/程序化一致性，非工程计算）
> 核心 API：`src/core/model18.js`、`src/core/simulation18.js`；浏览器 `window.ARCH18`（契约 §4、§7、§8）。

## 学习目标
1. 用唯一参数源 `config/basement.js` 生成十类场景的完整模型，并说清每个场景展示什么、隐藏什么。
2. 掌握参数化能力：层数（1~2 层）、构件尺寸、埋深、防水厚度、回填层数变化后，模型/关系/哈希如何联动。
3. 能操作构件显隐、防水连续性查看、阶段切换、回填前/中/后、多视角、剖切分层，并理解其数据接口。
4. 理解稳定哈希（几何哈希 + 全量哈希）的确定性性质与敏感性，能据此设计负向测试。
5. 完成一套可复现验证：Node 结构检查 + 负向测试 + 哈希测试 + 浏览器 QA + Blender 几何 + 短视频证据链，并守住 STRUCTURE_VALIDATED 上限。

## 关键概念
- **参数源**：`config/basement.js`（IIFE `ARCHKB.basementParams`，Node `module.exports`）；顶层字段 `meta/site/soil/basement/waterproof/nodes/pit/backfill/stages/timeline/assumptions`；`meta.schema='arch18-full-v1'`。
- **核心模型 API**：`build({scenario})`、`validateParams(override)`、`fullHashPayload(model)`、`hashGeometryOf(model)`、`hashFullOf(model)`、`layerKeyAt(z)`、`scenarioLabel(k)`。
- **模型对象字段**：`meta, scenario, scenarioLabel, params, components, relations, byId, spaces, soil, groundwater, timeline, summary, hashPayload, hash, hashFull`；`relationsOf(kind)` 按关系类型查询。
- **十类场景键**：`FULL`、`SECTION`、`WP_A`、`WP_B`、`NODE_WALL_SLAB`、`NODE_JOINT`、`NODE_PIPE`、`BACKFILL_BEFORE`、`BACKFILL_DURING`、`BACKFILL_AFTER`。
- **参数化**：层数 1~2（教学默认 1）、尺寸/埋深/防水厚度/回填层数可调；`validateParams` 拒绝非法参数。
- **稳定哈希**：`hash`（几何，8 位）、`hashFull`（含关系/空间/土层/时间轴/attrs，8 位）；同参重复一致、场景互异、敏感于几何/关系/标记变化。
- **短视频**：Remotion/esbuild/TS 渲染，H.264、1280×720、30fps，SHA256 绑定、关键帧互异、无冻结。

## 真实构造逻辑
1. **综合场景内容**：地上主体局部（`COL_SUP_<N>` / `SLAB_SUP`）、地下室结构（`SLAB_BASE`/`WALL_EXT`/`WALL_INT`/`COL_BASE`/`BEAM_BASE`/`SLAB_ROOF`/`CUSHION_BASE`）、两套防水体系（WP_A/WP_B）、三节点（`NODE_*`）、基坑土体与水位（`soil_excavation`/`soil_layer`/`GW_PLANE`）、肥槽回填（`BACKFILL_<n>`/`TOP_SOIL`/`GROUND_RESTORE`）、施工阶段（`timeline`/`stateAt`）、剖切分层（`SECTION`）。
2. **参数化联动**：改 `basement.stories` 1→2 会新增层构件并改层高/埋深；改 `basement` x/y 或底板标高会改 bbox → 几何哈希变；改防水厚度会改防水层 bbox → 几何哈希变；改层数但几何不变的情形需靠 `hashFull` 中的 `params/summary` 区分。
3. **显隐与连续性查看**：`setScenario` 切场景、`setStage` 切阶段、`setLayer` 切土层、`setCut` 切剖切；`FULL` 看整体，`SECTION` 看层次，`WP_A/WP_B` 互比防水，`NODE_*` 放大节点，`BACKFILL_*` 看回填前中后。`wp_continuous` 关系 + 防水构件 `layer_index` 支持在无遮挡场景下追踪连续包裹。
4. **阶段与场景正交**：阶段由 `stateAt` 控制构件状态；场景控制"看哪些对象"；相机由 `ARCH18.camera` 独立控制。三者互不耦合，避免"用镜头移动冒充施工"。
5. **哈希语义**：仅改构件 bbox（+10mm）→ 几何哈希与全量哈希都变；仅增/改关系 → 只变全量哈希；仅改 `attrs.teaching_assumption` → 只变全量哈希（attrs 纳入全文载荷）；改 id → 全量哈希变；同参重复生成 → 哈希一致。
6. **短视频证据**：视频由场景/阶段/相机关键帧驱动，SHA256 绑定素材与字幕元数据，解码帧互异、无 ≥0.5s 冻结；视频是表达证据，不构成真实性提升。

### 十类场景用途与关键对象对照

| 场景键 | 观察目的 | 主要对象 | 刻意隐藏的对象 |
|---|---|---|---|
| `FULL` | 完整综合 | 地上局部 + 地下结构 + 一套防水 + 土体/水位 | 另一套防水、部分节点细节 |
| `SECTION` | 剖切分层 | 顶板—层间—底板—垫层—土层—水位 z 序列 | 平面布局遮挡 |
| `WP_A` | 卷材外防水 | `WP_A_MEM_*` + `WP_A_PROT_*` + 结构参照 | 体系 B 防水层 |
| `WP_B` | 涂料+自防水 | `WP_B_COAT_*` + `WP_B_PROT_*` + 结构参照 | 体系 A 防水层 |
| `NODE_WALL_SLAB` | 墙底交接 | `NODE_WS_EXTRA` + `NODE_WS_PLATE` + 邻近墙/板 | 远端结构 |
| `NODE_JOINT` | 施工缝/后浇带 | `NODE_JOINT_STRIP` + `NODE_JOINT_BAND` | 无关节点 |
| `NODE_PIPE` | 穿墙套管 | 套管/管道/翼环 | 无关节点 |
| `BACKFILL_BEFORE` | 回填前 | 空肥槽 + 外露防水保护层 | 回填构件 |
| `BACKFILL_DURING` | 回填中 | 部分 `BACKFILL_<n>` | 未填层 |
| `BACKFILL_AFTER` | 回填后 | 5 层 + `TOP_SOIL` + `GROUND_RESTORE` | — |

### 参数化维度与联动效果

| 参数字段 | 默认值 | 可调范围 | 变化后影响 | 受影响哈希 |
|---|---|---|---|---|
| `basement.stories` | 1 层 | 1~2 | 新增层构件、层高/埋深变化 | 几何 + 全量 |
| `basement.x/y` 区间 | 12000..48000 / 10000..34000 | 教学可调 | 底板/墙/顶板 bbox 变化 | 几何 + 全量 |
| 底板顶/底标高 | −5200 / −6000 | 教学可调 | 埋深、层高、坑底关系变化 | 几何 + 全量 |
| 外墙/内墙厚度 | 350 / 200 | 教学可调 | 墙 bbox 与防水贴附位置变化 | 几何 + 全量 |
| 防水厚度 | 膜 8 / 涂层 4；保护 50/30 | 教学可调 | 防水/保护层 bbox 变化 | 几何 + 全量 |
| 回填层数 | 5 层×1000 | 教学可调 | `BACKFILL_<n>` 数量与厚度 | 几何 + 全量 |
| 地下水位 | −2000 | 教学可调 | `GW_PLANE` 标高与浸水段 | 几何 + 全量 |

> `validateParams(override)` 在建模前校验；非法参数（如负厚度、层数越界、ID 缺失）返回 `{ok:false, errors}`，不应进入 `build`。

### 关系 kind 全表（契约 §6）

| kind | 连接对象 | 出现课程 | 检查用途 |
|---|---|---|---|
| `support` | 柱↔梁/板/底板 | 02 | 传力链完整性 |
| `adjacent` | 墙↔板、墙↔墙、回填层↔层 | 02/03/06 | 贴合与闭合 |
| `wp_covers` | 防水层↔结构 | 04/05 | 防水覆盖 |
| `wp_protected_by` | 保护层↔防水层 | 04 | 保护层顺序 |
| `wp_continuous` | 防水构件↔防水构件 | 04/05 | 连续壳体 |
| `pierces` | 管道↔墙/套管 | 05 | 穿墙关系 |
| `sleeved_by` | 管道↔套管 | 05 | 套管关系 |
| `backfills` | 回填↔保护层/土 | 06 | 填筑关系 |
| `excavates` | 开挖↔土层 | 06 | 开挖关系 |
| `joint_at` | 节点↔被切分结构 | 05 | 节点定位 |
| `story_link` | 地下↔地上 | 01/02 | 楼层连续 |

### 哈希敏感性判据表（课程 08 核心）

| 改动 | 几何哈希 `hash` | 全量哈希 `hashFull` | 原因 |
|---|---|---|---|
| 同参重复 `build` | 不变 | 不变 | 确定性载荷 |
| 切换场景（FULL→SECTION） | 变 | 变 | 构件集不同 |
| 构件 bbox +10mm | 变 | 变 | bbox 纳入几何载荷 |
| 仅增/改关系 | 不变 | 变 | 关系不在几何载荷 |
| 仅改 `attrs.teaching_assumption` | 不变 | 变 | attrs 纳入全量载荷 |
| 改构件 id | 不变（bbox 同） | 变 | id 纳入全量载荷 |
| 改层数（几何随之变） | 变 | 变 | 新构件进入几何 |

### 复现与验证清单（落地后执行）
1. Node：`node tests/run_structure_checks.js` → `validation/model_structure_checks.json`。
2. 负向：`node tests/run_negative_tests.js` → `validation/negative_test_results.json`（注入错误应被检出）。
3. 哈希：`node tests/run_hash_tests.js` → `validation/hash_test_results.json`（上表判据逐条验证）。
4. 浏览器：`node tests/run_browser_qa.mjs`（端口 9406）→ `validation/browser_qa_report.json`。
5. Blender：`python tests/blender_build_check.py` → `validation/blender_geometry_report.json`（资产 `basement_library.blend/.glb`）。
6. 视频：Remotion 管线 → `renders/ARCH18_basement_lesson.mp4` + `validation/video_render_report.json`。
- 上列命令与产物路径在实现落地后由测试工作包（D）与场景工作包（C）维护；本知识工作包只描述验证口径，不修改 `tests/`、`validation/`、`renders/`。

## 三维建模方法
- `build({scenario})` 按场景键装配 `components`/`relations`/`spaces`，统一用 mm；`scene.js` 用 `W()` 转 m 渲染；核心不混米制。
- `byId` 索引全部构件，`relationsOf(kind)` 过滤关系（`support/adjacent/wp_covers/wp_protected_by/wp_continuous/pierces/sleeved_by/backfills/excavates/joint_at/story_link`）。
- `validateParams(override)` 在建模前校验参数合法性，返回 `{ok, errors}`；负向测试传入非法参数应被拒绝。
- `layerKeyAt(z)` 按土层边界返回 key（`fill/bearing_clay/soft_clay/bearing_sand/weathered_rock`），供剖面着色与土层检查。
- 浏览器加载顺序：three.min.js → units.js → config/basement.js → core/model18.js → core/simulation18.js → scenes/scene.js → ui bundle；暴露 `ARCHKB.*` 与 `ARCH18 = { setScenario, setStage, setLayer, setCut, camera, state, model, ready }`。
- 视频管线沿用 ARCH-17 的 Remotion/esbuild/TS 范式（`package.json` 改名 `architecture-foundation06`），场景/字幕元数据改本阶段。

## 常见错误
1. 在 `scene.js` 之外做米制转换，或核心模型混入米制，导致哈希/尺寸检查失效。
2. 场景键拼写错或自造场景（如 `WP_C`），`build` 无法识别。
3. 自造构件 `type`/`group`/`system` 或规范 ID，与契约白名单/§10 不符，导致交叉核对失败。
4. 把阶段切换实现为相机移动（违反课程 07 原则），或把场景切换与阶段/相机耦合。
5. 哈希只覆盖 bbox 不含关系/attrs，导致"改关系/标记哈希不变"的假阳性。
6. 视频抽帧重复/冻结却声称证据完整；或用视频质量替代真实性等级。
7. 把教学参数当工程数据、把 STRUCTURE_VALIDATED 越级标成 PHYSICS/ENGINEERING_VALIDATED。

## 验证方法
- **M1 场景齐全**：十个场景键均可 `build`，`scenarioLabel` 匹配；每场景 `components` 非空、`byId` 与 `components` 对应。
- **M2 参数化**：层数 1→2、改尺寸/埋深/防水厚度/回填层数，模型随之变化；非法参数被 `validateParams` 拒绝。
- **M3 哈希确定性**：同参重复一致；十场景几何/全量哈希互异；改几何变几何哈希、改关系/标记只变全量哈希（负向用例覆盖）。
- **M4 负向测试**：深拷贝模型注入错误（缺构件/缺关系/错位/倒序/越级标记），目标检查应 `ok=false` 并给出错误。
- **M5 浏览器 QA**：WebGL 正常、Mesh 数=构件数、哈希与 Node 一致、场景/阶段/剖切/相机交互无 JS 错误。
- **M6 Blender/视频**：Blender 几何报告对象数与命名唯一、bbox 一致、GLB 导出；视频 SHA256 绑定、帧互异、无冻结。

### 规范核对与真实性声明（本阶段口径）

| 规范 | 名称 | 本阶段用途 | 符合性验证 |
|---|---|---|---|
| GB 50108-2008 | 地下工程防水技术规范 | 防水构造概念核对 | 仅概念核对，未做条文符合性验证 |
| GB 50208-2011 | 地下防水工程质量验收规范 | 防水工序概念核对 | 仅概念核对，未做条文符合性验证 |
| GB 50010-2010（2015 年版） | 混凝土结构设计规范 | 结构构件概念核对 | 仅概念核对，未做条文符合性验证 |
| GB 50007-2011 | 建筑地基基础设计规范 | 地基/埋深概念核对 | 仅概念核对，未做条文符合性验证 |
| JGJ 120-2012 | 建筑基坑支护技术规程 | 支护概念核对 | 仅概念核对，未做条文符合性验证 |

- 上限 **STRUCTURE_VALIDATED**；工程验证缺失项见 `knowledge/GAP_PROPOSAL.md`（GAP-130～143）。
- 视频与 Blender 产物为表达/一致性证据，不提升真实性等级。

### 与相邻课程的衔接
- ← 课程 01～03：提供标高链、结构构件与构造层次的几何基准。
- ← 课程 04/05：提供防水体系与节点的对象/关系语义，供 `WP_A/WP_B`、`NODE_*` 场景装配。
- ← 课程 06/07：提供土/水/回填构件与阶段状态机，供 `BACKFILL_*` 与 `stateAt` 联动。
- → knowledge：本课验证口径沉淀于 `KNOWLEDGE_PROCEDURAL_BASEMENT_MODELING.md` 与 `KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md`。

### 综合落地检查清单（逐项核对）
- [ ] 十场景均可 `build`，`scenarioLabel` 匹配，`byId` 与 `components` 对应
- [ ] 层数/尺寸/埋深/防水厚度/回填层数参数化生效，非法参数被 `validateParams` 拒绝
- [ ] 同参哈希一致、十场景互异、几何/全量敏感性符合判据表
- [ ] 负向测试注入错误被目标检查检出
- [ ] 浏览器 Mesh 数=构件数、哈希与 Node 一致、交互无 JS 错误
- [ ] Blender 对象数/命名唯一/bbox 一致、GLB 导出；视频 SHA256 绑定、帧互异、无冻结

## 可复用资产
- 核心 API 同形范式：ARCH-17 `model05` 的 `build/validateParams/fullHashPayload/hashGeometryOf/hashFullOf/layerKeyAt/scenarioLabel`。
- 单位/哈希/容差工具：ARCH-01 `units.js`；Blender 检查范式：ARCH-17 `tests/blender_build_check.py`（改资产名 `basement_library.blend/.glb`）。
- 浏览器测试范式：ARCH-17 `tests/browser_harness.mjs`（复制并改 `EXP_DIR`、调试端口 9406，不改原文件）。
- Remotion/esbuild/TS 与视频范式：ARCH-17 `package.json`、`src/remotion/index.tsx`（改名/改元数据）。
- 负向测试范式：`cloneModel` 深拷贝 + 定点变异 + 断言目标检查失败。

## 尚未解决的问题
- **工程验证缺失**：本阶段上限 STRUCTURE_VALIDATED；抗浮、水压力、土压力、承载力、防水等级规范符合性、支护稳定、沉降均未验证（GAP 待补）。
- **规范口径**：GB 50108-2008、GB 50208-2011、GB 50010-2010（2015 年版）、GB 50007-2011、JGJ 120-2012 均为**概念核对，未做条文符合性验证**。
- **剖切限制**：裁剪平面无实体切面填充；视频为表达证据，不提升等级（GAP-127 类）。
- **参数覆盖面**：层数仅 1~2、地形简化、内防水未建模，需在后续版本扩展。
- **复核产物索引**：实现落地后见本阶段 `README.md` / `STAGE18_REPORT.md` 与 `validation/*.json`（由测试脚本生成，本工作包不修改）。
