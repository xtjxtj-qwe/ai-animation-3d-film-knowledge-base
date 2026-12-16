# BRDG-05 斜拉桥基础

> Stage 24 · 桥梁基础主线第五课 · 状态：开发完成 / 待独立审核
> 学习目标：理解斜拉桥的索—塔—梁体系、索面与拉索布置方式，能够用统一参数化模型生成带明确锚固端点的双塔斜拉桥及对比模型，并通过结构与几何检查。

## 1. 学习目标

1. 说清斜拉桥的基本定义、适用特点，以及它与梁桥、悬索桥在传力体系上的概念性区别。
2. 理解单塔、双塔、多塔，单索面、双索面，以及扇形、竖琴形、辐射形拉索布置的差异。
3. 识别斜拉索、索塔、主梁、横梁、锚固区、索鞍/鞍座等基本构件及其空间关系。
4. 在 `config/stage24_params.js`、`src/core/stage24/cable_stayed.js` 与 `buildTowerAssembly` 中理解可调参数：塔高、塔距、梁长、索面数、每侧索数、拉索布置和塔形。
5. 使用 `src/validation/stage24_checks.js` 的 CS01～CS10 检查验证构件、锚固和参数变化，理解真实性与工程边界。

## 2. 基本原理与概念性传力路径

斜拉桥由索塔、主梁和斜拉索组成：主梁承受桥面荷载，斜拉索把主梁在跨内多个位置“吊”到索塔上，索塔再把竖向力向下传到基础。概念性路径为：

`桥面荷载 → 主梁（受弯/受压） → 斜拉索（轴拉） → 索塔（受压/受弯） → 索塔基础 → 地基`

同时，斜拉索的水平分力在主梁中形成轴压，在索塔两侧形成水平平衡需求。本阶段**不计算索力、成桥索力、活载索力、塔梁弯矩、稳定或抗风疲劳**；模型只表达几何、锚固端点和连接关系。

### 与梁桥、悬索桥的区别

| 比较项 | 梁桥 | 斜拉桥 | 悬索桥 |
|--------|------|--------|--------|
| 主要承重构件 | 主梁受弯 | 主梁 + 斜拉索 + 索塔 | 主缆 + 吊索 + 加劲梁 + 索塔 + 锚碇 |
| 拉索连接 | 无斜拉索 | 斜拉索直接连接塔与梁 | 吊索竖直连接主缆与加劲梁 |
| 荷载传递 | 梁 → 支座 → 墩台 → 基础 | 梁 → 斜拉索 → 塔 → 基础 | 梁 → 吊索 → 主缆 → 塔/锚碇 → 基础 |
| 本阶段模型 | Stage 23 的 S/C/H | CS（扇形双索面）与 CSH（竖琴形对比） | SB（Stage 24 悬索桥场景） |

## 3. 结构组成与空间关系

### 3.1 斜拉索

- 每根拉索必须具有明确的**起点**（塔端锚固）与**终点**（梁端锚固），不能只是装饰线。
- 模型中拉索以 `stay_cable` 表达，端点附近以 `cable_anchor` 表达锚固对象，并通过关系记录塔端锚固（`anchor_role=tower`）与梁端锚固（`anchor_role=deck`）。
- 拉索端点应与对应锚固位置重合（在 `TOL_MM = 0.5` mm 容差内由检查器复核），且不能悬空或穿过主体构件。

### 3.2 索塔

- 支持 H 形、A 形、门形与“塔柱 + 横梁组合”等装配表达（`buildTowerAssembly`）。
- 索塔由塔柱（`tower_column`）、横梁（`tower_cross_beam`）及塔顶/锚固区相关构件组成；装配作为一个 `assembly` 暴露，同时保留子构件独立 ID。
- 单塔、双塔、多塔由 `tower_count` 控制；`tower_distance_mm` 表示相邻塔距（三塔时塔位为 `[L/2-d, L/2, L/2+d]`）。

### 3.3 主梁与横梁

- 主梁（`deck_slab` / `stiffening_girder` 等）沿 X 顺桥向延伸；横梁（`cross_beam`）横向连接主梁或形成桥面横隔体系。
- 梁上锚固点沿顺桥向按每侧索数与拉索布置分布，梁端与支座/桥台/引道关系由模型关系表达。

### 3.4 常见拉索布置

| 布置 | 规律 | 视觉特征 | 教学重点 |
|------|------|----------|----------|
| 扇形（fan） | 塔端集中、梁端按跨内位置分布 | 索从塔顶向梁面展开，倾角变化大 | 默认 CS 模型采用 |
| 竖琴形（harp） | 索大致平行、塔端与梁端等间距排列 | 索彼此近似平行 | 默认 CSH 对比模型采用 |
| 辐射形（radial） | 梁端集中于一点或局部区域、塔端沿塔高分布 | 索向梁端汇聚 | 用于变体与构件库覆盖 |
| 单索面 / 双索面 | `cable_planes = 1 / 2` | 单索面位于桥面中心或指定横向位置，双索面对称布置 | 模型中可通过覆盖参数切换并检查锚固 |

## 4. 参数与场景

### 4.1 CS：双塔扇形斜拉桥（默认）

- `tower_count = 2`，`tower_distance_mm = 18000`，`deck_length_mm = 36000`，`tower_height_mm = 22000`
- `cable_planes = 2`，`cables_per_side = 6`，`cable_arrangement = fan`
- `tower_shape = h`（可选 `portal` 等）
- 默认 standard：168 构件 / 262 关系 / 2 装配；hash `7dfc3804`，hash_full `e5a12916`
- wide（桥宽 16000）：168 构件 / 262 关系 / 2 装配；hash `a7191fa4`，hash_full `5eb8ee02`

### 4.2 CSH：双塔竖琴形斜拉桥（对比模型）

- 默认拉索布置为 `harp`，其余参数与 CS 同量级。
- 默认 standard：168 构件 / 262 关系 / 2 装配；hash `a224820d`，hash_full `b5bc30f3`
- wide：168 构件 / 262 关系 / 2 装配；hash `096f3015`，hash_full `65e79457`

### 4.3 参数化能力

模型构建入口：`Model.build('CS' | 'CSH', { variant, overrides })`。可调整：

- `tower_height_mm`、`tower_distance_mm`、`deck_length_mm`、`deck_width_mm`
- `cable_planes`（1 或 2）、`cables_per_side`、`cable_arrangement`（fan / harp / radial）
- `tower_count`（单塔 / 双塔 / 三塔）与 `tower_shape`（h / portal 等）
- 锚固区、塔柱/横梁截面、桥面附属分带等教学参数

参数校验由 `Model.validateParams('CS' | 'CSH', { variant, overrides })` 执行；非法参数（如负塔高、非法索面数、未知布置、非法塔数）返回结构化错误并被 Node 测试覆盖。

## 5. 三维建模方法（Blender / Three.js / SVG）

- **数据层**：所有尺寸在 `config/stage24_params.js` 中给出，单位 mm；X 顺桥向、Y 横桥向、Z 向上，桥面标高基准 0 mm。
- **构件库**：`box` 与 `oriented_segment` 是统一几何原语；拉索为沿两端点定向的细长段，带起终点与长度属性；索塔通过 `buildTowerAssembly` 生成塔柱 + 横梁组合，避免把整座塔写成一个无语义盒子。
- **Blender**：`tests/stage24_blender_check.py` 从 `assets/stage24_model_dump.json` 为每个场景建立独立 collection，对象名等于构件 ID，mm 坐标除以 1000 转为 m；默认 CS collection `STAGE24_CS` 含 168 个闭合盒体网格对象。
- **Three.js**：`src/scenes/stage24.html` + `stage24_scene.js` 通过 `window.BRIDGE24` 提供场景切换、变体切换、参数覆盖、图层显隐、单件隐藏、拆解/恢复与查询；与 Node 模型哈希同步。
- **SVG**：`drawings/stage24/CS_{plan,elevation,section,decomposition}.svg` 从 dump 参数和构件投影生成，含 `data-hash`、参数 `metadata` 与页脚；仅为教学示意视图，不是施工图。

## 6. 自动化验证方法

| 检查 ID | 验证内容 | 对应负向测试 |
|---------|----------|--------------|
| CS01 | 斜拉桥必需构件注册完整（主梁/索塔/拉索/锚固/横梁/基础） | 删除必需构件后 FAIL |
| CS02 | 索塔数量/位置/高度与参数一致 | 破坏塔高/塔位后 FAIL |
| CS03 | 斜拉索数量与塔/侧/索面/每侧索数配置一致 | 增删拉索或改配置不同步后 FAIL |
| CS04 | 斜拉索起点/终点与塔上/梁端锚固对象一一对应 | 移动/删除锚固对应后 FAIL |
| CS05 | 拉索布置形制（扇形/辐射形/竖琴形）几何正确 | 破坏拉索布置几何后 FAIL |
| CS06 | 单索面/双索面与索面位置配置一致 | 索面数与位置不一致后 FAIL |
| CS07 | 拉索空间关系：无悬空、无穿入桥面、锚固接触正确 | 让端点悬空/穿入后 FAIL |
| CS08 | 斜拉桥支承/连接/锚固关系与概念传力路径完整 | 删除锚固/连接关系后 FAIL |
| CS09 | 参数边界、非法组合与锚固/拉索唯一性 | 非法覆盖/重复锚固被拒绝或 FAIL |
| CS10 | 区域元数据与构件数量/几何/参数化状态同步 | 破坏区域/计数元数据后 FAIL |

专项测试：`tests/stage24_node_tests.mjs`（58 项，覆盖参数敏感性、非法输入、查询/拆解/恢复等）、`tests/stage24_negative_tests.mjs`（48 项负向破坏全部真实触发预期 FAIL）、`tests/stage24_variant_tests.mjs`（29 个跨场景变体）、`tests/stage24_hash_tests.mjs`（8 项哈希测试）。所有结果以 `validation/stage24_*.json` 最新真实执行结果为准，`NOT_APPLICABLE` 单列不计 PASS。

## 7. 容易出错的地方

- 把拉索画成没有端点的装饰直线，或端点停在梁/塔表面之外形成悬空。
- 只改变索数却不更新锚固对象和关系，导致构件数变化但连接关系错误。
- 单索面时仍按双索面横向对称生成锚固，造成锚固与梁面位置不一致。
- 三塔场景照搬双塔的 `tower_distance_mm` 语义，误把“相邻塔距”当作“总塔距”。
- 把 CSH（竖琴形）与 CS（扇形）只换颜色/名称而不改变拉索几何与 hash。
- 把几何/关系检查读成“斜拉索受力安全”或“满足桥梁规范”。

## 8. 适用范围与真实性限制

- 真实性等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；仅验证几何、构件组成、锚固端点、连接关系、参数变体、确定性与表达链一致性。
- 不做索力/成桥状态/找形/稳定/抗风/疲劳/抗震/承载力/规范符合性计算；拉索视觉几何不等于真实受力状态。
- 相关 GAP：GAP-157（结构验算未做）、GAP-158（参数教学假设）、GAP-166（斜拉索与索塔为教学几何近似，未做索力/找形/稳定验算）、GAP-169（构件为盒体/定向段近似）、GAP-173（SVG 非施工图）。全部保持 OPEN。

## 9. 参考资料和来源

> 仅用于概念核对与术语学习；本阶段未引用条文编写代码或给出规范符合性结论，也未声称已核对原文条款。

- 姚玲森（主编）. 《桥梁工程》. 人民交通出版社（桥梁分类、斜拉桥组成与体系概念）。
- 林元培. 《斜拉桥》. 人民交通出版社（斜拉桥索面、索塔与拉索布置概念）。
- US Department of Transportation, Federal Highway Administration. *Bridge Inspector's Reference Manual (BIRM)*, FHWA-NHI-12-049（公开政府技术手册，桥梁构件与检查概念）。
- 公开大学桥梁工程课程讲义中的斜拉桥索塔/索面/拉索布置示意（仅作概念交叉核对）。

## 10. 对未来 Agent 的实际使用建议

1. 复用本课模型时优先调用 `Model.build('CS' | 'CSH', { variant: 'standard' | 'wide', overrides })`，不要复制一份独立生成脚本。
2. 修改参数后至少运行 `stage24_node_tests.mjs`、`stage24_negative_tests.mjs`、`stage24_variant_tests.mjs`、`stage24_hash_tests.mjs`、`stage24_run_model_checks.mjs`、`stage24_export_model_dump.mjs`、`stage24_capture_scene.mjs`、`stage24_blender_check.py`，再重生成图纸与短预览。
3. 若要查询构件与关系，使用 `Model.query(model, filter)` 与 `Model.relationsFor(model, id)`；拉索与锚固查询以 `type`、`tower_id`、`connected_to` 等字段为准。
4. 在做后续施工动画（Stage 25 / BRDG-11）前，需先补齐施工阶段状态与临时结构参数，不得复用本课的静态几何冒充施工过程。