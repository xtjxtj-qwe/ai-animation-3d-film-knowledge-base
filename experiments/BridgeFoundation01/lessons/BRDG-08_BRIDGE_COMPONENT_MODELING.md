# BRDG-08 桥梁主要构件三维表达

> Stage 24 · 桥梁基础主线第八课 · 状态：开发完成 / 待独立审核
> 学习目标：把梁类、索塔类、拉索类、下部结构/支座/附件抽象成统一构件库，掌握参数、几何原语、连接端点、分类字典、装配与复用接口，并验证跨课程兼容性。

## 1. 学习目标

1. 理解“构件库”与“单座桥模型”的区别：构件库提供有语义、可参数化、可验证、可复用的构件定义与实例化方式，而不是无语义盒子堆叠。
2. 掌握 40 个组件类型的分类字典（梁类、索塔类、拉索类、下部结构、支座、附件）及命名、ID、层级、材质、显示属性规则。
3. 掌握统一构件接口与几何原语（`box` / `oriented_segment`），理解连接端点、变换、包围盒、角点与校验方法。
4. 通过场景 `LIB` 验证构件目录、H/A/门形/塔柱+横梁四种索塔装配、分组/隐藏/显示/拆解/恢复、与 Stage 23 坐标/单位/分类/支承规则的兼容性。
5. 识别构件库的近似边界与后续扩展方向，不把几何表达等同于真实节点设计/截面设计。

## 2. 构件库架构与复用接口

### 2.1 统一接口

- **唯一配置：** `config/stage24_params.js`（`B24` 全局对象；`variants`、`common`、场景参数、`libraryRequiredTypes`、`towerShapes`、`bounds`）。
- **构件库：** `src/core/stage24/component_library.js`，在 Node 入口自动加载 `config/stage24_params.js` 并注册 `global.BRIDGEPARAMS24`；不依赖模型构建顺序。
- **模型入口：** `src/core/stage24/model24.js` 统一 `Model.build(sceneId, { variant, overrides })`、`Model.validateParams`、`Model.SCENE_IDS = ['CS','CSH','SB','SUB','LIB']`。
- **每个构件字段（统一 schema）：**
  - 标识：`id`、`type`、`name`、`category`、`group`、`subgroup`、`layer`、`zone`
  - 几何：`geometry_kind`（`box` / `oriented_segment`）、`bbox_mm`、`corners_mm`、`center_mm`、`dimensions_mm`
  - 定向段附加：`start_mm`、`end_mm`、`direction`、`length_mm`、`radius_mm`
  - 语义/显示：`attrs`（含 `teaching_assumption`、`structural`、`structural_system`、`decompose_offset_mm` 等）、`material`、`color`
- **装配：** `buildTowerAssembly` 支持 `h` / `a` / `portal` / `column_beam` 四种索塔形制，将塔柱、横梁等子构件封装为装配，同时保留子构件独立 ID 与关系。

### 2.2 几何原语

| 原语 | 用途 | 关键验证 |
|------|------|----------|
| `box` | 梁、塔柱、横梁、桥墩、承台、桩、支座、锚碇、附属分带等规则体 | 8 角点、包围盒尺寸/中心一致、体积 > 0 |
| `oriented_segment` | 斜拉索、主缆分段、吊索、定向连接件 | 起终点、长度、方向一致性；端点与锚固/曲线对应 |

## 3. 构件类型字典（40 类）

| 大类 | 类型（TYPE_DEFS） | 说明 |
|------|------------------|------|
| 梁类（8） | `simply_supported_girder`、`continuous_girder`、`box_girder_section`、`t_girder_section`、`cross_beam`、`diaphragm`、`stiffening_girder`、`deck_slab` | 对应简支/连续主梁、箱梁/T 梁截面、横梁、横隔板、加劲梁、桥面板；`deck_slab` 归类为 `beam` |
| 索塔装配型（4） | `h_tower`、`a_tower`、`portal_tower`、`tower_column_beam_combo` | 装配注册类型，出现在 `zones[0].covered_assemblies[].assembly_type`；子构件由 `tower_column` / `tower_cross_beam` 等组成 |
| 索塔部件（3） | `tower_column`、`tower_cross_beam`、`cable_saddle` | 塔柱、塔横梁、塔顶鞍座；H/A/门形/组合装配的组成单元 |
| 拉索类（6） | `stay_cable`、`main_cable_segment`、`hanger`、`cable_anchor`、`cable_clamp`、`anchorage` | 斜拉索、主缆段、吊索、锚固端（`cable_anchor` 以 `attrs.anchor_role=tower/deck` 区分塔端/梁端）、索夹、锚碇 |
| 下部结构（8） | `pier_column`、`pier_cap`、`abutment`、`wing_wall`、`backwall`、`pile_cap`、`pile`、`spread_footing` | 墩柱、盖梁、桥台、翼墙、背墙、承台、桩、扩大基础 |
| 支座（3） | `bearing_elastomeric`、`bearing_pot`、`bearing_spherical` | 板式橡胶、盆式、球型支座的教学视觉表达 |
| 附件与场地（8） | `approach_road`、`barrier`、`sidewalk`、`lane`、`median`、`ground_stratum`、`soil_layer`、`riverbed_terrain` | 引道、护栏、人行道、车道、中央分隔带、地层/土层/河床占位；非结构构件 `category=non_structural`、`attrs.structural=false` |

> 注：8 + 4 + 3 + 6 + 8 + 3 + 8 = 40 个类型定义；`deck_slab` 的 `classification` 为 `beam` 而非 `slab`。

## 4. 场景 LIB：构件目录与参数

LIB 是“构件库目录”场景，不是又一座桥。默认 **39 个构件实例**（26 种实际实例类型，含 4 组索塔装配的内部塔柱/横梁重复实例，共 7 根塔柱、6 根横梁）、12 条关系、4 个索塔装配（H / A / 门形 / 塔柱+横梁组合）；`zones[0].covered_types` 含 28 个目录条目，覆盖 24 个普通类型条目与 4 个索塔装配型：

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `catalog_origin_mm` | [0, -26000, 0] | 目录起点（mm） |
| `catalog_row_spacing_mm` | 9500 | 行间距 |
| `catalog_col_spacing_mm` | 12500 | 列间距 |

- 默认规模：**39 构件 / 12 关系 / 4 装配**；standard hash `a796dad9`（hash_full `c78f20c3`），wide hash `d99efe7b`（hash_full `958c162d`）。
- `zones[0]` 记录 `covered_assemblies`（h/a/portal/column_beam 四个索塔装配）、`covered_types`、`catalog_index` 与 `main_cable_curve_showcase`，用于跨课程查询与完整性验证。
- 构件材质/颜色按类型/分类生成；构件支持分组、隐藏/显示、`explode` 拆解（通过 `decompose_offset_mm`）与 `restoreAll` 恢复，操作不改变原始模型哈希。

## 5. 构件验证方法

| 检查 ID | 验证内容 |
|---------|----------|
| LIB01 | 构件库必需类型覆盖（梁/索塔/拉索/下部结构补充） |
| LIB02 | H/A/门形/塔柱+横梁索塔形制装配表达与连接正确 |
| LIB03 | 统一构件接口/参数/显示属性/连接端点完备性 |
| LIB04 | 构件几何有效性、变换与端点长度/方向一致性 |
| LIB05 | 构件库统一接口复用与语义类型注册一致性 |
| LIB06 | 构件分组、隐藏、显示、拆解与恢复行为 |
| LIB07 | 与 Stage 23 坐标/单位/分类/支承规则兼容 |
| LIB08 | 跨课程统一命名、系统绑定与接口冲突检查 |

通用检查 U01～U12（每场景均执行）覆盖：元数据与真实性边界、ID 唯一与关系引用、几何与包围盒/角点一致、分类与显示属性、类型字典字段完整性、关系语义与非结构约束、坐标/单位/基准面、图层/拆解元数据、确定性哈希、无孤立结构构件、区元数据等。LIB 场景适用检查 20 项，PASS 20、FAIL 0、NOT_APPLICABLE 28（如斜拉桥/悬索桥专用检查不适用，单列不计 PASS）。

## 6. 容易出错的地方

- 把构件库做成“任意盒子列表”：缺少 type、category、layer、attrs、连接端点或显示属性，后续无法语义查询与验证。
- 塔柱/横梁/鞍座没有组成装配，或装配只保留整体 ID 导致子构件关系丢失。
- `deck_slab` 被误归类为 `slab` 而不是 `beam`；`cable_anchor` 没有 `attrs.anchor_role` 区分塔端/梁端。
- 只检查“能构建”，不检查非法输入、负向破坏或跨课程接口一致性。
- 把 `explode` 拆解后坐标写回模型，导致模型哈希漂移；正确做法是显示层变换且原模型不可变。
- 把 LIB 目录场景的“覆盖类型”与“实际实例类型”混淆：索塔装配型名称出现在 `covered_assemblies`，不在普通构件 `type` 列表里强行塞入。

## 7. 适用范围与真实性限制

- 真实性等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）。
- 构件为几何原语（盒体/定向段）近似，不是精细截面模型（箱梁腹板/顶底板细部、锚固区局部、索夹实体、支座内部构造等未展开）。
- 未做材料本构、连接焊缝/螺栓/预应力、节点承载力、疲劳或规范设计；连接关系仅为空间/逻辑关系，不等于真实节点设计。
- 相关 GAP：GAP-158、GAP-162、GAP-169（构件库几何近似与截面/节点细部未建）、GAP-170（Blender/Three.js 表达边界）、GAP-172（跨课程综合验证范围）。全部保持 OPEN。

## 8. 参考资料和来源

> 仅用于概念核对与术语学习；本阶段未引用规范条文编写代码或给出规范符合性结论。

- 姚玲森（主编）. 《桥梁工程》. 人民交通出版社（桥梁主要构件分类与组成概念）。
- US Department of Transportation, Federal Highway Administration. *Bridge Inspector's Reference Manual (BIRM)*, FHWA-NHI-12-049（公开政府技术手册，桥梁构件术语与检查概念）。
- Stage 23 本地知识文档：`experiments/BridgeFoundation01/knowledge/02_bridge_components_dictionary.md`、`03_classification_logic.md`、`07_validation_and_truthfulness.md`（本项目内既有构件字典、分类逻辑与真实性约定）。

## 9. 对未来 Agent 的实际使用建议

1. 新模型或新场景优先复用 `component_library.js` 的类型字典与 `box`/`oriented_segment` 原语，不新建平行接口。
2. 新增类型必须：注册到 `TYPE_DEFS`、加入 config 的必需类型/边界、在检查器定义新检查 ID 与负向破坏样例、更新本文档与知识索引。
3. 跨场景调用时用 `Model.build(sceneId, ...)`、`Model.query`、`Model.relationsFor`、`Model.applyVisibility`、`Model.applyExplode`、`Model.cloneModel` 等统一 API；确认坐标/单位/图层/关系语义一致。
4. 导出 Blender 资产使用 `tests/stage24_blender_check.py`，导出图纸使用 `tests/stage24_generate_drawings.mjs`，浏览器验证使用 `tests/stage24_capture_scene.mjs`；不要另写一套数据源。
5. 进入 Stage 25（BRDG-09～14）施工阶段、桥面系与综合验证前，需先扩展构件库并登记新 GAP，不得用当前目录场景冒充施工阶段或真实节点设计。