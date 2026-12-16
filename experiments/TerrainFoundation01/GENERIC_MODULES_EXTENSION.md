# 通用模块扩展说明：GEN-TER-01 评估与 GEN-TER-02 扩展

> 状态：**独立审核通过，正式归档完成**（2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`）  
> 约束：未修改 GEN-TER-01 原文件；不重复造轮子；不修改 GEN-ROAD-01 / GEN-WAT-01 / GEN-CMP-01 / GEN-ASM-01 / GEN-KIN-01；不关闭任何历史 GAP。

## 1. 现有通用模块盘点

| 模块 | 现有路径（Stage 25 通用模块） | 现有能力 | 本阶段处理 |
|---|---|---|---|
| **GEN-TER-01** 地形生成 | `experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js` | `createTerrain`（分段矩形剖面 `generic-terrain-v1`：`thickness_mm`、`y_half_mm`、`profile[{x_min_mm,x_max_mm,top_z_mm,thickness_mm}]`）、`validateTerrain`、`terrainHeightAt`（分段常值查询）、`terrainZRange`、`buildTerrain`（向场景库输出 terrain_patch 盒体）、`fitStructuresToTerrain`（foundation 嵌入 / deck 悬空规则） | **只读不改**；在 GEN-TER-02 中通过 `.legacy` 原样透传；新增回归测试 `tests/test_generic_regression.mjs`（12/12 PASS） |
| GEN-ROAD-01 道路生成 | `experiments/BridgeFoundation01/src/core/stage25/generic/` | 桥梁阶段教学道路几何 | 仅接口评估；本阶段地形道路适配不在范围，记录为跨模块集成 GAP-187 |
| GEN-WAT-01 河流与水域 | 同上 | 桥梁阶段河流/水域段落与水面 | 仅接口评估；地形河网/汇流/水面未实现（GAP-187） |
| GEN-CMP-01 场景组合 | 同上 | 结构+环境场景组合 | 仅接口评估；未接入 Stage 26 地形网格，GAP-187 |
| GEN-ASM-01 装配系统 | 同上 | 局部坐标无旋转装配树 | 本阶段不涉及；保持原状 |
| GEN-KIN-01 运动与动画时间轴 | 同上 | 程序化时间轴运动学 | 本阶段不涉及；保持原状 |

## 2. GEN-TER-01 能力评估（回答任务要求的问题）

| 评估问题 | 结论 |
|---|---|
| 原模块目前支持什么地形输入？ | 仅支持 **X 向分段矩形剖面**（`profile` 数组，单位 mm）；Y 方向等宽延拓 `±y_half_mm`，每段有顶高程和厚度；不读取任何栅格/DEM 文件。 |
| 是否支持真实高程数据？ | **不支持**。仅剖面几何，无栅格结构、无 nodata、无高程单位换算；其 `teaching_assumption=true` 且说明“非数字高程模型、非地质模型”。 |
| 是否支持坐标转换？ | **不支持**。没有任何经纬度/投影/局部 EN/单位换算；坐标仅本地 mm。 |
| 是否支持网格质量控制？ | **不支持**。无顶点/索引/法线/退化三角形/边界/接缝检查。 |
| 是否支持 LOD 和地形分块？ | **不支持**。无 LOD、无分块、无分块索引。 |
| 是否存在单位、法线和边缘接缝问题？ | 存在：① 单位为 mm（与 DEM/网格 m 不同）；② 无显式法线；③ 分段剖面在段边界为阶跃不连续（`terrainHeightAt` 采用先匹配段，边界处取前一段顶高程）；④ 结构融合的 `z_bottom_mm <= ground + 0.5` 是空间关系教学检查，非受力/基础验算；⑤ 剖面宽度方向无细分。 |
| 哪些能力可以直接复用？ | ① `createTerrain/validateTerrain/terrainHeightAt/terrainZRange/buildTerrain/fitStructuresToTerrain` 原 API（经 GEN-TER-02 `.legacy` 直通）；② 剖面↔栅格行适配：`createGridFromProfile`（剖面→栅格）与 `profileTerrainFromGridRow`（栅格行→GEN-TER-01 剖面，再交原 `validateTerrain` 校验）；③ 原 `fitStructuresToTerrain` 可继续用于剖面转换后的桥基/桥面关系检查。 |
| 哪些能力需要扩展？ | 新增 `GEN-TER-02`（`src/generic/gen_terrain_02.js`）：· `terrain-grid-v1` 高程栅格读取/校验/统计；· `cleanGrid`（IQR 异常值 + 邻域均值填缺）；· `elevationAt`（双线性）；· `resampleGrid`（1/2/4/8）；· 规则网格 `buildRegularMesh`、Delaunay `buildTINMesh`（`step`/`sampleStep` 别名）、`buildLODMesh/selectLOD`、`buildTiles/tileSeamReport`；· `validateMesh` 网格质量控制；· 配合 `geo_reference.js` 做坐标/单位转换（WGS84/WebMercator/UTM/local EN）。 |
| 哪些能力暂时应记录为 GAP？ | 真实测绘垂直基准/七参数/格网改正（GAP-183）；真实 DEM 接入与精度（GAP-189）；水文/填洼/工程验算（GAP-184）；自适应四叉树/流式加载/GPU 位移/简化误差界（GAP-186）；GEN-TER-02 尚未与原模块合并、跨模块（ROAD/WAT/CMP）集成未重验（GAP-187）；历史 GAP-177/181 保持 OPEN。 |

## 3. GEN-TER-02 接口

文件：`experiments/TerrainFoundation01/src/generic/gen_terrain_02.js`（UMD 风格：Node `module.exports` + 浏览器 `global.TF26.generic.terrain02`）。

```js
const G2 = require('./src/generic/gen_terrain_02.js');
G2.id;                    // 'GEN-TER-02'
G2.backward_compatible_with; // 'GEN-TER-01'
G2.legacy;                // GEN-TER-01 原导出对象（逐函数同一引用）
G2.audit();               // 能力审计表：reuse / extended / extended_dependency / gap
G2.createGridFromProfile(profileTerrain, { rows: 9, width: 11 }); // 剖面 → terrain-grid-v1
G2.profileTerrainFromGridRow(grid, row, { thickness_mm, name }); // 栅格行 → GEN-TER-01 分段剖面
G2.cleanGrid / G2.elevationAt / G2.resampleGrid / G2.stats;
G2.buildRegularMesh / G2.buildTINMesh / G2.buildLODMesh / G2.selectLOD / G2.buildTiles / G2.tileSeamReport / G2.validateMesh;
```

向后兼容要点：

- `G2.legacy` 是 GEN-TER-01 导出对象的同一引用（`G2.legacy.createTerrain === GEN_TER_01.createTerrain` 等 6 个函数逐个相等，测试 G2-01 验证）。
- 不改原有剖面语义：`terrainHeightAt` 边界行为、`validateTerrain` 错误码、`fitStructuresToTerrain` 规则全部保持。
- 新增适配只增不改：`createGridFromProfile` 在 X 方向采样、Y 方向等值延拓，`crs = LOCAL_PROFILE`，明确 `real_world_accuracy = none`；不冒充真实地理定位。
- 扩展网格能力对任意 `terrain-grid-v1` 生效（不限于剖面来源）。
- `buildTINMesh` 保留原 `sampleStep` 选项，同时兼容 `step` 别名（`opts.step` 且未传 `sampleStep` 时生效），默认行为不变。
- **独立审核修正（v1.1.0，TASK-03）**：`createGridFromProfile` 在 `legacy.validateTerrain()` 返回 `ok=false` 时明确抛错拒绝（消息含 `invalid GEN-TER-01 profile terrain` 与错误码），不再生成貌似有效的栅格；`profileTerrainFromGridRow` 检查 `grid` 宽高（整数 ≥2）、`cell_size_m`（有限 >0）、`data` 长度（`width*height`）、`row`（整数且在 `[0,height-1]`），目标行出现 `null`/`NaN`/`Infinity` 明确抛错拒绝，不静默转成 0；原 GEN-TER-01 API 与语义保持不变（`.legacy` 同一引用，负例见 G2-06/07/08）。

## 4. 回归测试

`tests/test_generic_regression.mjs` → `validation/generic_regression.json`（12/12 PASS）：

| 编号 | 检查组 | 结论 |
|---|---|---|
| G1-01 | GEN-TER-01 原文件未被本阶段修改 | 记录原文件 SHA256（`b1e378d3145a2157db2960bd3eeb266c7dd345b92092db7932c402873402097d`）、6 个 API 完整 |
| G1-02 | `createTerrain/validateTerrain` 正常与 3 个反例 | 5 段连续剖面 ok；少于 3 段 `terrain_patches_too_few`；不连续 `profile_discontinuity`；平坦 `terrain_flat_no_relief` |
| G1-03 | `terrainHeightAt/terrainZRange` | 段内 30000 mm、越界 null、Z 范围 [-10000, 50000] mm |
| G1-04 | `buildTerrain/fitStructuresToTerrain` | 5 patch 输出；嵌入 foundation + 悬空 deck 通过；悬空 foundation/穿地 deck/越界报告 issue |
| G2-01 | GEN-TER-02 审计与 legacy 透传 | 8 项能力含 reuse/extended/gap；legacy 6 函数与 GEN-TER-01 同引用 |
| G2-02 | 剖面→栅格适配 | 11×9、cell=20 m、11 个节点高程与 `terrainHeightAt` 一致（≤0.01 m）、`LOCAL_PROFILE`、validateGrid ok |
| G2-03 | 栅格行→剖面往返 | 11 段连续剖面、校验 ok、中点/节点重建误差 0 mm |
| G2-04 | 扩展网格能力 | 规则网格与 TIN 99v/160t 有效；2×2 分块接缝 ok |
| G2-05 | 节点往返与边界采样混叠记录 | grid→profile 节点重建误差 0；原始阶跃剖面半格中心最大偏差 20 m 作为已知限制记录 |
| G2-06 | 非法 GEN-TER-01 剖面被拒绝（负例） | 平坦/少于 3 段/不连续剖面经 legacy 校验均失败；`createGridFromProfile` 全部抛错且含对应错误码，不返回栅格 |
| G2-07 | 目标行缺失/非有限高程被拒绝（负例） | 第 4 行第 3 列注入 `null`/`NaN`/`Infinity` 均抛错（含 target row 4 / column 3 / not converted to 0），不会生成 `top_z_mm=0` 剖面 |
| G2-08 | 非法行号/网格形状/数据长度被拒绝（负例） | `row=-1/height/1.5/"4"`、`grid=null`、`width=1`、`height=0`、`cell_size_m=0/NaN`、`data` 长度少/多 1 全部抛错并含参数原因 |

**测试不能证明**：GEN-TER-01/02 的剖面几何满足桥梁/地质工程要求；不能证明真实地形精度、跨领域（道路/河流/城市）集成兼容、大规模性能或跨 GPU 表现；对应 GAP-187 及历史 GAP-177/181 保持 OPEN。

## 5. 原 GEN-TER-01 回归保护

- 原文件未编辑，SHA256 与基线一致（见 `validation/generic_regression.json` `gen_ter_01_sha256`、`gen_ter_01_modified=false`）。
- 后续如要把 GEN-TER-02 能力合入 Stage 25 通用目录或调整为统一命名空间，必须另开任务并重新跑 Stage 25 全量回归，当前阶段不做。