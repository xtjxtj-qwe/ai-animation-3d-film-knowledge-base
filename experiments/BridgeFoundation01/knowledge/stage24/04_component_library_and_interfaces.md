# 统一构件库与跨课程接口知识（BRDG-08）

> 对应课程：`lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md` ｜ 场景：LIB ｜ 真实性等级：STRUCTURE_VALIDATED

## 1. 构件库结构

- 配置源：`config/stage24_params.js`（`B24`），定义元数据、`variants`、`common`、五场景参数、`libraryRequiredTypes`、`towerShapes`、`bounds`、`sources`。
- 构件库：`src/core/stage24/component_library.js`，导出 40 个 `TYPE_DEFS`、分类映射、几何原语 `box`/`segment`、装配构建 `buildTowerAssembly`、校验 `validateComponent`、哈希 `componentHash` 与向量工具。
- 统一入口：`src/core/stage24/model24.js`；场景构建器分别复用构件库接口，不建立平行坐标系或重复类型定义。

## 2. 分类与类型数量

| 分类 | 数量 | 类型 |
|------|------|------|
| 梁类 | 8 | `simply_supported_girder`、`continuous_girder`、`box_girder_section`、`t_girder_section`、`cross_beam`、`diaphragm`、`stiffening_girder`、`deck_slab` |
| 索塔装配型 | 4 | `h_tower`、`a_tower`、`portal_tower`、`tower_column_beam_combo` |
| 索塔部件 | 3 | `tower_column`、`tower_cross_beam`、`cable_saddle` |
| 拉索类 | 6 | `stay_cable`、`main_cable_segment`、`hanger`、`cable_anchor`、`cable_clamp`、`anchorage` |
| 下部结构 | 8 | `pier_column`、`pier_cap`、`abutment`、`wing_wall`、`backwall`、`pile_cap`、`pile`、`spread_footing` |
| 支座 | 3 | `bearing_elastomeric`、`bearing_pot`、`bearing_spherical` |
| 附件与场地 | 8 | `approach_road`、`barrier`、`sidewalk`、`lane`、`median`、`ground_stratum`、`soil_layer`、`riverbed_terrain` |

合计 40 类。`deck_slab` 的 classification 为 `beam`；`cable_anchor` 通过 `attrs.anchor_role` 区分塔端/梁端；非结构附件必须 `category = non_structural`、`attrs.structural = false`。

## 3. 统一构件接口

每个构件至少包含：`id`、`type`、`name`、`category`、`group`、`subgroup`、`layer`、`zone`、`geometry_kind`、`bbox_mm`、`attrs`、`material`、`color`，以及显示/分组相关属性。定向段额外记录 `start_mm`、`end_mm`、`direction`、`length_mm` 与半径。

关系类型沿用 Stage 23 约定：`support` / `connect` / `opening_in` / `attach`（及场景所需的 `adjacent`、`assembly` 等），被支承构件 `from` 指向支承构件 `to`；非结构构件不得作为 `support` 的 `to`。

## 4. 场景 LIB

- 默认参数：`catalog_origin_mm = [0,-26000,0]`、`catalog_row_spacing_mm = 9500`、`catalog_col_spacing_mm = 12500`。
- 默认规模：39 构件 / 12 关系 / 4 装配（H / A / 门形 / 塔柱+横梁组合索塔）；`zones[0].covered_types` 28 项、`catalog_index` 28 项、`covered_assemblies` 4 项、`main_cable_curve_showcase` 记录主缆曲线展示。
- standard hash `a796dad9`（full `c78f20c3`），wide `d99efe7b`（full `958c162d`）。

## 5. 通用操作与验证

- `Model.query(model, filter)` 支持 `id` / `type` / `types` / `classification` / `group` / `subgroup` / `layer` / `zone` / `category` / `tower_id` / `connected_to` / `has_relation_type` / `relation_type` 等过滤。
- `Model.relationsFor`、`Model.getComponent`、`Model.hierarchy`、`Model.applyVisibility`、`Model.applyExplode`（`factor=-1` 反转恢复）、`Model.explodedModel`、`Model.shiftComponent`、`Model.layersWithVectors`、`Model.summary`、`Model.cloneModel` 为统一操作 API；查询/显隐/拆解不改变原模型哈希。
- LIB 检查 LIB01～LIB08 覆盖类型覆盖、四种索塔装配、接口完备、几何/端点、类型注册、分组/隐藏/拆解/恢复、与 Stage 23 兼容、跨课程命名与接口冲突。

## 6. 边界与扩展

- 几何为盒体/定向段近似；未展开箱梁内部细部、锚固区局部、索夹/支座内部构造与真实节点设计（GAP-169）。
- Blender 资产为闭合盒体网格对象（GAP-170）；SVG 为投影示意而非施工图（GAP-173）。
- 新增类型或场景必须同步 `component_library.js`、`config/stage24_params.js`、`stage24_checks.js`、负向测试与知识文档。