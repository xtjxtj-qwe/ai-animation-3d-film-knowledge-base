# 桥墩、桥台、支座与基础建模知识（BRDG-07）

> 对应课程：`lessons/BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md` ｜ 场景：SUB ｜ 真实性等级：STRUCTURE_VALIDATED

## 1. 构件与层级

- **桥墩：** `pier_column`（墩柱）+ `pier_cap`（盖梁/墩帽）；默认 `pier_column_count = 2`，墩柱底部连接承台或扩大基础。
- **桥台：** `abutment`（台帽/台身教学组合）+ `wing_wall`（翼墙）+ `backwall`（背墙）；与 `approach_road` 引道及路基/地层占位建立衔接关系。
- **支座：** `bearing_elastomeric`（板式橡胶）、`bearing_pot`（盆式）、`bearing_spherical`（球型，在 LIB 构件库提供）；支座高度必须等于 `bearing_height_mm = 120`。固定/活动仅作为教学概念标注，不是真实力学约束模型。
- **基础：** `pile_cap`（承台）、`pile`（桩）、`spread_footing`（扩大基础）；群桩按 `pile_grid_x` × `pile_grid_y` 网格参数化排列。

装配层级：`梁体 → 支座 → 盖梁/台帽 → 墩身/桥台 → 承台/扩大基础 → 桩/地层占位`。

## 2. 参数与默认模型

| 参数 | 默认 | 说明 |
|------|------|------|
| `spans_mm` | [12000, 12000] | 仅允许 2～3 跨（其他跨数由参数校验拒绝） |
| `pier_column_count` | 2 | 每墩墩柱数 |
| `pile_grid_x` / `pile_grid_y` | 2 / 3 | 群桩网格 |
| `pile_spacing_x_mm` / `pile_spacing_y_mm` | 1900 / 1900 | 桩间距 |
| `pile_diameter_mm` | 900 | 桩径（教学） |
| `pile_length_mm` | 5400 | 桩长（教学） |
| `pile_cap_top_level_mm` | -5600 | 承台顶标高 |
| `pile_cap_depth_mm` | 1600 | 承台厚度 |
| `bearing_height_mm` | 120 | 支座高度（两种支座均校验） |

默认模型：36 构件 / 41 关系 / 0 装配；分组为 superstructure 2、accessory 6、substructure 22、bearing 6。standard hash `18eaed87`（full `7d9edbf5`），wide `3320c10e`（full `7c647eea`）。

## 3. 检查与负向证据

- SUB01 必需构件齐全；SUB02 关系层级正确；SUB03 支座接触位置与固定/活动概念标注；SUB04 群桩数量/间距/排列参数化；SUB05 墩台与基础几何位置；SUB06 桥台-路基/引道衔接；SUB07 扩大基础/承台/地层占位与边界；SUB08 分层拆解/隐藏/恢复与确定性。
- standard / wide 各适用 26 项，PASS 26、FAIL 0、NOT_APPLICABLE 22（不适用单列）。
- 变体覆盖：wide 群桩、三跨单柱、3×4 群桩、支座/翼墙/引道尺寸变化、三跨宽幅、两跨非对称；非法 4 跨或单跨被拒绝。
- 负向测试：墩柱偏位 6000 mm 触发 SUB05 FAIL；支座尺寸高度不一致触发 SUB03；群桩网格/间距破坏触发 SUB04。

## 4. 工程边界

- 不做地基承载力/沉降/群桩效应/桩土相互作用计算；固定/活动支座不代表真实支座刚度、摩擦、位移或抗震性能。
- 地层/河床为占位表达，不代表地质勘察或冲刷数据。
- 关联 GAP：GAP-157、GAP-158、GAP-159、GAP-162、GAP-168，全部 OPEN。