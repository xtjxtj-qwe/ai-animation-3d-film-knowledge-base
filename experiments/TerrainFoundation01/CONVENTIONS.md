# Stage 26 地形阶段约定（CONVENTIONS）

## 1. 坐标与单位

| 项 | 约定 |
|---|---|
| 平面坐标 | 局部工程坐标：**X = 东向 (m)，Y = 北向 (m)，Z = 高程向上 (m)**（右手系，与 Blender Z-up 一致；Three.js 场景显示时按 Three.js 约定映射/展示） |
| 高程单位 | 米 (m)；`elevation_unit = "m"` |
| 栅格行序 | `row_order = "south_to_north"`：`data[j * width + i]` 中 `i` 为东向列，`j` 为北向行 |
| 教学格网 | 33×33 顶点、30 m 格距、覆盖 960 m × 960 m（`i,j ∈ [0,32]`，坐标 `i*30 m`, `j*30 m`） |
| 地理坐标 | WGS84 经纬度 `EPSG:4326`（度）；教学原点经度 118.10°E、纬度 24.45°N（**仅局部锚点，不指代真实地点**） |
| 投影坐标 | Web Mercator `EPSG:3857`（m）；UTM（WGS84，6° 带，m）；局部切平面 EN（m） |
| 垂直基准 | 教学样例：`synthetic_local_datum`；地貌参数模型：`synthetic_parametric_datum`；剖面转换：`profile_relative_datum (unknown)`。**均非真实垂直基准** |
| 垂直夸张 | 仅用于视觉显示；`applyVerticalExaggeration` 返回 `display_only = true`；不得用于坡度/面积/体积/工程计算 |

## 2. 数据真实性标签

统一使用知识库六级标签：`VISUAL_ONLY < GEOMETRY_VALIDATED < STRUCTURE_VALIDATED < KINEMATICS_VALIDATED < PHYSICS_VALIDATED < ENGINEERING_VALIDATED`。

- 本阶段教学高程样例、参数化地貌模型、网格资产统一声明 `truthfulness_level = "GEOMETRY_VALIDATED"`、`teaching_assumption = true`。
- 教学地貌模型通常只能达到 `VISUAL_ONLY` 或 `GEOMETRY_VALIDATED`；本阶段因其拓扑/法线/特征规则通过检查，标为 `GEOMETRY_VALIDATED`，**不代表真实地理还原**。
- 禁止因画面精美或测试数量多而上调等级；未做物理/工程计算前禁止声明 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- 若未来接入公开真实地形数据：必须记录数据源、版本/年份、坐标参考系（含 datum）、分辨率、许可、裁剪/重采样/坐标转换处理过程与误差评估（见 GAP-189）。

## 3. 数据来源字段（source）

每个栅格/网格对象必须带 `source`：

```json
{
  "type": "synthetic_teaching_sample | synthetic_parametric_landform | converted_from_gen_ter_01_profile | real_dem_<provider>",
  "generator": "脚本或模块路径",
  "url": "真实数据必填；教学数据为 null",
  "license": "许可说明",
  "real_world_accuracy": "none (teaching ...) | 真实数据需写明精度来源"
}
```

## 4. 文件命名与目录

- 课程 ID 前缀：`TERR-01_` / `TERR-02_` / `TERR-03_`（知识文档、SVG 示意图）；课程导读放 `lessons/TERR-0x.md`。
- 参数唯一源：`config/terrain_params.js`（全局 `TERRAIN_PARAMS26`）；禁止在其他文件散落魔法数字（测试断言中的示例/容差除外）。
- 测试报告：`validation/*.json` 为机器可读权威证据；`logs/*.log` 为文本摘要；截图放 `renders/views/`。
- 每个测试检查必须记录：`id / area / target / method / expected / actual / pass / cannot_prove`，其中 `cannot_prove` 说明该测试**不能证明什么**。

## 5. 通用模块边界

- GEN-TER-01 原文件位置：`experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js`，**本阶段只读、不修改**。
- GEN-TER-02 扩展位置：`experiments/TerrainFoundation01/src/generic/gen_terrain_02.js`；通过 `.legacy` 原样暴露 GEN-TER-01 API；新增能力仅做增量，不改变原有分段剖面语义。
- 任何对通用模块的扩展必须补原有功能回归测试（`tests/test_generic_regression.mjs`）。

## 6. 代码与依赖

- 运行时：Node v22（ESM `.mjs` 脚本 + CommonJS `.js` 模块，双模式兼容 `globalThis` 挂载，供浏览器复用）。
- Three.js：复用 `experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js`，不升级版本、不引入新依赖。
- Blender：Windows 本地 Blender 4.5 LTS 后台运行，输出 `.blend` 可打开资产与几何检查报告。
- 不修改 `main`、不覆盖 Stage 23/24/25 已归档/既有资产、不提交用户未跟踪的 `.miora` 文件。

## 7. 状态与审核

- 本阶段状态：**独立审核通过，正式归档完成**（2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`）。归档不关闭任何 GAP，不提升真实性等级。
- GAP 编号：新增 GAP-182～190 全部保持 OPEN；历史 GAP 不关闭、不重编号、不合并。
- 提交风格：`feat(terrain)` / `test(terrain)` / `docs(terrain)`，独立小提交推送至 `learning/terrain-foundation-01`。