# 通用模块扩展与跨模块组合说明（Stage 27）

## 1. 只读复用的原始模块

Stage 27 不修改 Stage 25/26 已归档通用模块与地形模块，全部通过适配器复用；`tests/test_generic_regression.mjs` GR-01 固定校验以下文件 SHA256：

| 文件 | 模块 | SHA256（前 12 位） |
|---|---|---|
| `experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js` | GEN-TER-01 | `b1e378d3145a` |
| `experiments/BridgeFoundation01/src/core/stage25/generic/road_generator.js` | GEN-ROAD-01 | `4efdc38494ef` |
| `experiments/BridgeFoundation01/src/core/stage25/generic/water_river.js` | GEN-WAT-01 | `89cf82952bc0` |
| `experiments/BridgeFoundation01/src/core/stage25/generic/scene_composer.js` | GEN-CMP-01 | `65f9a38f1acd` |
| `experiments/TerrainFoundation01/src/generic/gen_terrain_02.js` | GEN-TER-02 | `91406eba2114` |

## 2. 兼容适配器

- 文件：`experiments/TerrainFoundation02/src/generic/terrain27_cross_modules.js`；全局名 `TF27.crossModules`；CommonJS API：`composeCrossModuleScene(grid, opts)`、`crossModuleRegressionSummary(scene)`、`createMinimalLib()`、`bilinearGridAt(grid,x,y)`。
- 输入：`terrain-grid-v1` 有限栅格（来自 TERR-05 河流场景等），可选 `{ terrain_row, road_x_from_m, road_x_to_m, road_row_y_m, river_id }`。
- 流程：
  1. `GEN-TER-02.profileTerrainFromGridRow(grid, row, ...)` 将栅格目标行转换为 GEN-TER-01 分段剖面，并再次经 `legacy.validateTerrain` 检查；
  2. `GEN-TER-01` 生成 49 个 `terrain_patch` 构件（mm 单位，`S27-TER-*`）；
  3. `GEN-ROAD-01` 生成线性道路（4 段、总宽 8500 mm、28 个道路构件，`S27-RD-*`）；
  4. `GEN-WAT-01` 生成河流（1 water + 1 riverbed + 2 bank，共 4 构件，`S27-RIV-*`）；
  5. `GEN-CMP-01` 组合、检查重复 ID 并 finalize（3 模块/85 构件/2 关系）。
- 检查项：`road_terrain_contact`（9 个采样点，最大竖向间隙 ≤0.05 m，实测 0 m）、`river_terrain_relation`（河道中心地形 15 m < 水位 22 m、两岸约 32.7 m > 水位）、`component ID` 唯一、关系引用有效、构件/模块计数一致。

## 3. 回归与负例

- `tests/test_generic_regression.mjs`（6/6 PASS）：原文件哈希未变；GEN-TER-01 有效/无效剖面；GEN-TER-02 回环 + null 行/非法剖面拒绝；GEN-ROAD-01 有效 + 奇数车道拒绝；GEN-WAT-01 有效 + 水位高于岸拒绝；GEN-CMP-01 组合 + 重复 ID 抛错 + finalize。
- `tests/test_cross_module.mjs`（6/6 PASS）：组合场景可构建、道路-地形贴合、河流-地形切入、构件 ID/关系完整、栅格契约一致、非法输入拒绝（非有限网格 / 道路越界 / 非法行号）。

## 4. 适用范围与限制

- 适用：教学级跨模块几何关系验证、道路/河流与地形粗略衔接演示、组合器命名空间/引用完整性检查。
- 不适用：真实道路平竖曲线/超高/视距/排水设计、真实河道水力/汇流/冲刷计算、道路与地形任意复杂山地贴合、土方计算、工程规范验算。
- `road_follows_terrain` / `water_incised_in_terrain` 关系仅表达空间组合意图，不等于力学或水力计算；GAP-181/187 保持 OPEN。