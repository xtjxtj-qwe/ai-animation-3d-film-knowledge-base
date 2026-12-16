# ARCH-18-02 地下室结构：底板、墙、柱梁与顶板

> 所属阶段：ARCH-18 地下结构、防水与回填 · 课程模块 02 / 08
> 真实性等级：**GEOMETRY_VALIDATED / STRUCTURE_VALIDATED**（几何与结构关系验证，未做承载力计算）
> 唯一参数源：`config/basement.js`；结构构件通过 `src/core/model18.js` 生成，规范 ID 见契约 §10。

## 学习目标
1. 识别地下室六类结构构件及其规范 ID：底板 `SLAB_BASE`、外墙 `WALL_EXT_<N>`、内墙 `WALL_INT_<N>`、柱 `COL_BASE_<N>`、梁 `BEAM_BASE_<N>`、顶板 `SLAB_ROOF`，并说出各自的 `type/group/system` 归属。
2. 说清地下室结构如何与地上主体连接：顶板与首层板、地下柱与地上柱的连续性（`story_link` / `support`）。
3. 掌握墙底与底板交接这一关键节点的几何关系与止水意图（构造细节留给课程 05）。
4. 理解"结构自防水"的概念起点：结构构件本身的密实性与厚度是防水第一道防线，但不等于完成防水。
5. 明确本阶段的边界：表达结构几何与连接关系，**不代替结构设计、不承担承载力/配筋/裂缝验算**。

## 关键概念
- **底板（basement slab）**：`SLAB_BASE`，地下室最下部水平承重/围护板，承受向上水浮力与向下荷载，`type=basement_slab`、`group=structure`、`system=basement`；教学厚 800（顶 −5200 / 底 −6000）。
- **外墙（exterior wall）**：`WALL_EXT_1..4`，围合地下室外轮廓、兼作挡土与止水围护，`type=wall_exterior`；教学厚 350，闭合环沿地下室四边。
- **内墙（interior wall）**：`WALL_INT_<N>`，分隔地下内部空间，可参与竖向承重（剪力墙）或仅作隔墙，`type=wall_interior`；教学厚 200。
- **柱（column）**：`COL_BASE_<N>`，竖向承重构件，`type=basement_column`，教学截面 600×600，落在底板顶并上接顶板/梁。
- **梁（beam）**：`BEAM_BASE_<N>`，水平承重构件，`type=basement_beam`，教学截面 300×600，连接柱与板、控制净高。
- **顶板（roof slab）**：`SLAB_ROOF`，地下室顶部水平构件，`type=roof_slab`，教学厚 500（顶 −600 / 底 −1100），承接首层与上部柱。
- **地上局部**：首层板 `SLAB_SUP`（`type=superstructure_slab`）、地上柱 `COL_SUP_<N>`（`type=superstructure_column`），`group=superstructure`、`system=site`。
- **垫层**：`CUSHION_BASE`，`type=cushion`，厚 100，介于底板与坑底之间（详课程 03）。
- **结构自防水**：依靠混凝土自身密实性、级配与厚度抵抗渗水，是防水体系的一环（详课程 04），本阶段只表达几何与厚度，不做抗渗等级验证。

## 真实构造逻辑
1. **底板与地基**：`SLAB_BASE` 底面 −6000 落在 `CUSHION_BASE` 顶面；垫层底落坑底 −7200 附近土层。底板外轮廓（36m×24m）在基坑（44m×32m）内，四周留肥槽 800。
2. **墙—板交接（关键）**：`WALL_EXT_<N>` 底部落在 `SLAB_BASE` 顶面（−5200），两者几何接触；交接处设止水钢板 `NODE_WS_PLATE`（课程 05 详述），意图是打断施工缝渗水路径——本阶段只表达位置与层次，不做抗渗验算。
3. **柱梁板传力链**：`COL_BASE_<N>` 底接底板、顶接顶板/梁；`BEAM_BASE_<N>` 沿柱网布置；`SLAB_ROOF` 覆盖全部柱网。`support` 关系把柱→梁/板串起来，`adjacent` 表达墙—板、墙—墙贴合。
4. **地下—地上连续**：顶板 `SLAB_ROOF` 顶 −600 与首层板 `SLAB_SUP` 在标高上衔接（高差 600 为教学假设）；地上柱 `COL_SUP_<N>` 通过 `story_link` 续接地下柱/顶板，形成竖向连续，不是断开的两套结构。
5. **结构形式差异（概念）**：框架体系以柱梁板为主、内墙多为隔墙；剪力墙体系以内墙 `WALL_INT_<N>` 承担水平力。本模型同时给出柱梁与内墙，属于表达完整，不宣称完成结构体系选型或计算（见"尚未解决的问题"）。
6. **墙顶与顶板**：外墙顶 −600 与顶板顶同标高，墙顶嵌入/接触顶板底 −1100 附近，形成围护闭合；节点防水翻边见课程 04/05。

### 结构构件清单与 schema 字段对照（教学假设）

| 规范 ID | `type` | `group` | `system` | 截面/厚度 | 竖向范围 (mm) | 关键 `attrs` |
|---|---|---|---|---|---|---|
| `SLAB_BASE` | `basement_slab` | `structure` | `basement` | 厚 800 | −6000..−5200 | `teaching_assumption` |
| `SLAB_ROOF` | `roof_slab` | `structure` | `basement` | 厚 500 | −1100..−600 | `teaching_assumption` |
| `WALL_EXT_1..4` | `wall_exterior` | `structure` | `basement` | 厚 350 | −5200..−600 | `teaching_assumption` |
| `WALL_INT_<N>` | `wall_interior` | `structure` | `basement` | 厚 200 | −5200..−1100 | `teaching_assumption` |
| `COL_BASE_<N>` | `basement_column` | `structure` | `basement` | 600×600 | −5200..−1100 | `teaching_assumption` |
| `BEAM_BASE_<N>` | `basement_beam` | `structure` | `basement` | 300×600 | −1700..−1100 | `teaching_assumption` |
| `CUSHION_BASE` | `cushion` | `structure` | `basement` | 厚 100 | −6100..−6000 | `teaching_assumption` |
| `COL_SUP_<N>` | `superstructure_column` | `superstructure` | `site` | 教学 500×500 | 0 以上 | `teaching_assumption` |
| `SLAB_SUP` | `superstructure_slab` | `superstructure` | `site` | 教学 200 | ≈0 | `teaching_assumption` |

> 说明：`BEAM_BASE` 竖向范围按梁顶 −1100、梁高 600 推得（教学）；地上构件截面为示意，未做结构设计。

### 传力链端点详表（关系必须双向有效）

| 起点构件 | 关系 kind | 终点构件 | 几何判据 | 工程含义（未验证） |
|---|---|---|---|---|
| `COL_BASE_<N>` | `support` | `SLAB_BASE` | 柱底 z = −5200，落在底板顶 | 竖向荷载传入底板 |
| `COL_BASE_<N>` | `support` | `BEAM_BASE_<N>` | 柱顶与梁底/梁端接触 | 柱梁节点传力 |
| `BEAM_BASE_<N>` | `support` | `SLAB_ROOF` | 梁顶 = −1100，接触板底 | 梁承托顶板 |
| `WALL_EXT_<N>` | `adjacent` | `SLAB_BASE` | 墙底 z = −5200 | 墙底交接（止水节点所在） |
| `WALL_EXT_<N>` | `adjacent` | `WALL_EXT_<N+1>` | 四段首尾共端点 | 围护闭合，无渗漏缺口 |
| `SLAB_ROOF` | `story_link` | `SLAB_SUP` | 顶板顶 −600 与首层板衔接 | 地下—地上竖向连续 |
| `COL_SUP_<N>` | `story_link` | `COL_BASE_<N>` / `SLAB_ROOF` | 地上柱底落在顶板/地下柱轴线上 | 上部荷载下传 |

### 墙底与墙顶交接（本阶段的几何表达）

- **墙底**：外墙 `WALL_EXT_<N>` 底面 −5200 与底板 `SLAB_BASE` 顶面接触，形成一条水平施工缝；止水钢板 `NODE_WS_PLATE` 竖埋于缝截面中部，下半入底板、上半入墙身（课程 05 详述其层次）。结构语义上，墙底与底板为 `adjacent` 关系，止水钢板不计入 `support`。
- **墙顶**：外墙顶面 −600 与顶板 `SLAB_ROOF` 顶面同标高；墙身内侧贴顶板底 −1100，形成围护收口。侧墙防水层在此上翻至顶板顶并与顶板防水搭接（课程 03/04 详述），防水连续关系 `wp_continuous` 端点落于此。
- **内墙交接**：`WALL_INT_<N>` 底同样落在底板顶 −5200、顶接顶板底 −1100；剪力墙语境下参与传力，框架语境下多为隔墙，本模型不区分配筋（GAP-137）。

### 结构形式表达差异（概念对照）

| 维度 | 框架体系 | 剪力墙体系 | 本模型做法 |
|---|---|---|---|
| 竖向承重 | `COL_BASE_<N>` 为主 | `WALL_INT_<N>` 参与 | 同时建柱与内墙，不选型 |
| 水平构件 | `BEAM_BASE_<N>` + `SLAB_ROOF` | 板直接传力至墙 | 建梁，兼容两种读法 |
| 墙底防水交接 | 外墙与底板交接 | 内墙与底板同样交接 | 外墙节点重点表达 |
| 结构计算 | 需内力与配筋分析 | 需抗震与抗侧分析 | 均**未做** |

### 与上部主体的连接核对（课程 02 ↔ 课程 01 闭环）
- 顶板 `SLAB_ROOF` 既作为地下室顶，也作为首层的结构支承面；首层板 `SLAB_SUP` 标高与之相差 600（教学），该高差不代表真实楼层做法，需在后续版本按建筑设计确定。
- `story_link` 关系保证从 `COL_BASE_<N>` 可追踪到 `COL_SUP_<N>`，从 `SLAB_BASE` 可追踪到 `SLAB_SUP`；若关系缺失，则地下与地上被误读为两套独立结构。
- 传力链不含土体与地下水：`soil_layer` / `groundwater` 仅提供环境语境，不参与 `support`（避免把地基反力误当结构构件）。

## 三维建模方法
- 每个构件按 schema `{ id, type, role, group, system, bbox, size, center, z_range, volume_mm3, attrs }` 生成；`type/group/system` 严格取契约白名单（§5），不自造名称。
- 底板/顶板用矩形板 bbox（x:12000..48000, y:10000..34000）；外墙用四段墙体 bbox 拼成闭合环，每段有唯一 `WALL_EXT_<N>` ID；内墙按分隔轴向布置。
- 柱 `COL_BASE_<N>` 用 600×600 方柱 bbox，沿柱网阵列，中心落在板轮廓内；梁 `BEAM_BASE_<N>` 用 300×600 bbox，沿柱连线布置。
- 关系写入 `relations`：`support`（柱↔梁/板/底板）、`adjacent`（墙↔板、墙↔墙）、`story_link`（地下↔地上），`relationsOf(kind)` 可按 kind 查询，供验证与场景高亮。
- 构件 `attrs` 必含 `teaching_assumption=true`（课程 02 为纯结构构件，不含防水 `layer_index`）；节点构件才另带 `layer_index`。
- 场景 `FULL`、`SECTION` 共用同一模型；`SECTION` 用裁剪平面展示墙—板—垫层层次，但裁剪不替代实体构造（GAP-127 类）。
- 哈希：`hashGeometryOf` 覆盖全部构件 bbox，`hashFullOf` 含关系与空间；改柱截面应改变几何哈希，改 `story_link` 应只改全量哈希——这是课程 08 的验证抓手。

## 常见错误
1. 把底板/顶板 `type` 写成 `slab` 或 `foundation_slab`：契约只允许 `basement_slab` / `roof_slab`。
2. 外墙只建三面或四段不闭合，围护缺口导致后续防水/回填无闭合边界。
3. 柱底不与底板顶接触（悬空或穿插），却用透明材质掩盖。
4. 把 `WALL_INT_<N>` 误标为 `group=structure` 之外的组，或把外墙误标 `group=structure` 之外的组——结构墙应归 `structure`。
5. 把地上 `SLAB_SUP` 当成地下室顶板再建一遍，造成顶板重复/标高冲突。
6. 用结构几何正确宣称"承载力满足要求"或"符合 GB 50010"——越级，违反真实性口径。
7. 把止水钢板 `NODE_WS_PLATE` 当成结构受力构件计入传力链，混淆结构与节点语义。

## 验证方法
- **S1 构件齐全**：`FULL` 场景含 `SLAB_BASE`、`SLAB_ROOF`、4 段 `WALL_EXT`、`CUSHION_BASE`、≥1 柱、≥1 梁、≥1 内墙；`type/group/system` 均在白名单。
- **S2 尺寸/标高**：板厚 800/500/100、墙厚 350/200、柱 600×600、梁 300×600，与 `config.basement` 一致；z_range 递减正确。
- **S3 接触关系**：墙底 = 底板顶（−5200）、柱底 = 底板顶、柱顶 ≤ 顶板底、垫层顶 = 底板底（−6000）。
- **S4 传力链**：`support`/`story_link` 关系端点全部指向已存在构件；从 `COL_BASE` 可追到 `SLAB_BASE` 与 `SLAB_SUP`。
- **S5 闭合围护**：`WALL_EXT_1..4` 端点首尾相接成环，环内包含全部柱与内墙。
- **S6 真实性**：所有结构构件带 `teaching_assumption`，无 `ENGINEERING_VALIDATED` 越级标记。

### 规范核对与真实性声明（本阶段口径）

| 规范 | 名称 | 本阶段用途 | 符合性验证 |
|---|---|---|---|
| GB 50010-2010（2015 年版） | 混凝土结构设计规范 | 结构构件/配筋概念核对 | 仅概念核对，未做条文符合性验证 |
| GB 50007-2011 | 建筑地基基础设计规范 | 底板—地基关系概念核对 | 仅概念核对，未做条文符合性验证 |

- 上限 **STRUCTURE_VALIDATED**；配筋、承载力、裂缝、冲切、抗浮均未校核。
- 结构几何正确 ≠ 承载力满足要求，不得输出"符合规范 / 可施工"结论。

### 与相邻课程的衔接
- ← 课程 01：标高链提供墙底 −5200、顶板 −600 的基准。
- → 课程 03：结构层是构造层次的第 1 层，防水与保护层在其外侧。
- → 课程 04：结构自防水是防水体系第一道防线，靠厚度与密实性（未验算抗渗）。
- → 课程 05：墙底交接止水钢板 `NODE_WS_PLATE` 埋于墙底施工缝，不计入 `support`。
- → 课程 07：柱/墙/板随 S04～S06 出现，由状态驱动而非镜头移动。

### 结构构件落地检查清单（逐项核对）
- [ ] 六类构件 ID 齐全，`type/group/system` 均在白名单（不自造名称）
- [ ] 板厚 800/500/100、墙厚 350/200、柱 600×600、梁 300×600
- [ ] 墙底 = 底板顶（−5200）、柱底 = 底板顶、垫层顶 = 底板底（−6000）
- [ ] `support`/`adjacent`/`story_link` 关系端点全部有效
- [ ] `WALL_EXT_1..4` 首尾闭合、环内含全部柱与内墙
- [ ] 全部构件带 `teaching_assumption`，无越级 ENGINEERING 标记

## 可复用资产
- schema 与 relations 范式：沿用 ARCH-17 `model05` 的同形 API（`build/validateParams/fullHashPayload/hashGeometryOf/hashFullOf/layerKeyAt/scenarioLabel`）。
- 单位/容差/哈希工具：ARCH-01 `units.js`（只读复用）。
- 结构墙—板—柱连接检查范式：ARCH-17 `SS1` 柱—基础、`SS2` 墙—基础关系检查，可迁移到地下墙—板、柱—板。
- 规范 ID 命名法：`WALL_EXT_<N>` / `COL_BASE_<N>` 等沿用契约 §10，与场景/测试按 ID 查询一致。

## 尚未解决的问题
- **不代替结构设计**：未做配筋、承载力、裂缝、冲切、抗浮与荷载组合验算；GB 50010-2010（2015 年版）《混凝土结构设计规范》仅作概念核对，**未做条文符合性验证**，等级上限 STRUCTURE_VALIDATED。
- **结构体系未选型**：框架/剪力墙/筐架—剪力墙未在参数中开关选型，仅同时表达构件。
- **钢筋未建模**：配筋/锚固/搭接未校核（GAP 待补）。
- **节点细部**：墙底交接止水构造仅在课程 05 表达层次，非施工图。
- **地基相关**：抗浮、土压力、水压力、沉降均未计算（GAP 待补）。
- **口径自检**：结构构件的 `type/group/system` 全部取自契约白名单，`support`/`adjacent`/`story_link` 关系端点均指向已存在构件。
- **复核提示**：墙底 −5200 与垫层顶 −6000 是两处最易出错的接触标高，应在 `SECTION` 中放大核对。
- **设计边界重申**：本阶段不含配筋与承载力计算；GB 50010-2010（2015 年版）条文符合性未验证。
- **相关 GAP（均 OPEN）**：
  - GAP-131 抗浮、水压力与土压力未计算；
  - GAP-132 防水等级与规范符合性未验证；
  - GAP-137 钢筋与配筋未校核。
