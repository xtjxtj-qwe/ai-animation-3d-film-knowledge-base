# TASK-C 地形与通用模块组合验证报告

> 针对 GAP-187 的基础跨模块验证；真实性等级 GEOMETRY_VALIDATED；GAP-187/181 保持 OPEN  
> 适配器：`src/generic/terrain27_cross_modules.js`（`TF27.crossModules`）；原模块零修改

## 1. 组合范围

| 原模块 | 角色 | 本阶段用法 |
|---|---|---|
| Stage 25 GEN-TER-01 `terrain.js` | 分段剖面 → 台地/地形 patch 构件 | 接收由 river grid 转换的 49 段剖面 |
| Stage 26 GEN-TER-02 `gen_terrain_02.js` | 栅格行 ↔ 剖面兼容适配 | `profileTerrainFromGridRow` 将 river grid 目标行（row=24）转为 profile；`validateTerrain` 校验；`createGridFromProfile` 回环回归 |
| Stage 25 GEN-ROAD-01 `road_generator.js` | 道路横断面/段构件 | 在 row 对应台地高程生成 4 段、总宽 8500 mm 道路 |
| Stage 25 GEN-WAT-01 `water_river.js` | 河流横断面/水体构件 | 生成总宽 80000 mm、水面宽 43111.11 mm 的河流构件 |
| Stage 25 GEN-CMP-01 `scene_composer.js` | 组合、ID 冲突检查、finalize | 组合 3 模块、85 构件、2 关系，finalize ok |

原文件 SHA256 见 `GENERIC_MODULES_EXTENSION.md`；GR-01 每次测试校验未变。

## 2. 组合结果

- 场景：`STAGE27-CROSSMOD`；3 个通用模块（GEN-TER-01、GEN-ROAD-01、GEN-WAT-01）；85 构件：
  - 49 个 `terrain_patch`（`S27-TER-*`）
  - 32 个道路构件（4 base + 8 shoulder + 8 lane + 12 marking，`S27-RD-*`）
  - 4 个河流构件（1 water + 1 riverbed + 2 bank，`S27-RIV-*`）
- 关系 2 条：`S27-RD-01-SHOULDER-01 → S27-TER-TER-25`（`road_follows_terrain`）；`S27-RIVER-WATER-01 → S27-TER-TER-25`（`water_incised_in_terrain`）。
- 组件校验：`gen_ter_01.ok`（49 patches，min/max top z 31100/105000 mm）、`gen_road_01.ok`（4 segments，8500 mm）、`gen_wat_01.ok`（总宽 80000 mm / 水宽 43111.11 mm）、`gen_cmp_01.ok`。

## 3. 衔接验证

- **道路—地形贴合**：9 个采样点，最大竖向间隙 **0 m**（容差 0.05 m）；仅因道路廊道位于地形剖面平坦台地节点，不代表任意山地道路纵/横断面贴合。
- **河流—地形切入**：采样 y=240 m，河道中心 x=214.985 m，中心地形 z=15 m < 水位 22 m；两岸 z≈32.70/32.70 m > 水位；`channel_incised=true`、`banks_above_water=true`（仅几何关系，不是水力计算）。
- **GEN-TER-02 回环**：有效剖面 49 patches、回环 9×5 栅格；null 行与非法剖面明确抛错（GR-03）。

## 4. 测试与限制

- `tests/test_generic_regression.mjs` 6/6 PASS；`tests/test_cross_module.mjs` 6/6 PASS（含非有限网格、道路越界、非法行号 3 个负例）。
- 限制：仅单一 river grid 场景；未合并 GEN-TER-01/02 命名空间；未集成 GEN-ASM/KIN；不验证道路规范（平竖曲线/超高/视距/排水）、河道水力/冲刷、土方或工程安全；不关闭 GAP-187/GAP-181。