# Stage35 FIX-01 · FIX-B 跨引擎逐元素数值验证报告

> 本轮只做跨引擎数值一致性验证，不改变 Stage35 真实性等级（`P2_EMPIRICAL_PROCESS`，教学近似），不升级为物理验证。
> 三类数据源严格区分：**payload 原始数据** = `outputs/payloads/stage32_payload.json`；**Three.js 实际运行时读取** = Chrome WebGL2 真实渲染后从 BufferGeometry/InstancedMesh 回读；**Blender 独立读取** = 重开 `.blend` 后从对象顶点/多边形读取，不复用导入时内存状态。

## 1. 数据源与命令

| 数据源 | 产物 | 获取方式 |
|---|---|---|
| payload 原始 | `outputs/payloads/stage32_payload.json` | Stage32 已验证 schema `stage35-visualization-v1`；文件 SHA256 与 WP-03 manifest 一致 |
| Three.js 运行时 | `outputs/wp04/stage32_runtime_elements.json` | CDP 驱动 Chrome headless + WebGL2(swiftshader)，加载真实 viewer，对 7 帧逐帧 `getRuntimeElements()` 回读 |
| Blender 重开 | `outputs/wp05/blender_validate_report.json` | `blender --background --factory-startup outputs/wp05/stage35_stage32.blend --python visualization/blender/validate_stage35.py`，不重建 `.blend` |
| 三向对照 | `outputs/wp05/cross_engine_comparison.json` | `node scripts/wp05_cross_engine.mjs` |

7 个真实快照：`source_step = 0, 20, 40, 60, 80, 100, 120`；`physical_time_s = 0, 6000, …, 36000`。无插值帧。

## 2. 五个通道逐元素结果（7 帧汇总）

| 通道 | 最大绝对误差 (m) | 允许容差 (m) | Three.js 误差来源 | Blender 误差来源 |
|---|---|---|---|---|
| `bed_elevation_m` | 9.5255e-7 | 2e-6 | float32 BufferAttribute 回读 | float32 顶点坐标 |
| `sand_thickness_m` | 1.4292e-6 | 2e-6 | float32 回读 | float32 顶点坐标 |
| `surface_elevation_m` | 9.5343e-7 | 2e-6 | float32 回读 | float32 顶点坐标 |
| `erosion_m` | 0（逐单元值精确） | 2e-6 | 单元值从 payload 写入 InstancedMesh，回读一致 | 逐 quad 重建期望序列，XY 0 / Z <1e-6 |
| `deposition_m` | 0（逐单元值精确） | 2e-6 | 同上 | 同上 |

每个通道在 `elementwise_comparison` 中记录：`max_abs_diff_m`、`max_diff_index`、`grid_xy_m`（最大差异网格坐标）、`relative_error`、`tolerance_m`、`frame_index`、`source_step`、`physical_time_s`。Blender float32 误差单独记录，未为通过而放宽容差。

## 3. 床面 / 沙层 / 侵蚀 / 沉积覆盖范围

- 床面：每帧 400 顶点全量对照（20×10 单元中心网格）。
- 沙层：每帧 400 顶点全量对照。
- 侵蚀 / 沉积：逐单元核对 XY 位置、对应 cell index 与高度，非仅数量/总量/最大值。
  - 帧 6 示例：`erosion` 200 单元，`max_xy_diff_m=0`，`max_z_diff_m=9.5275e-7`，`cell_mismatch=0`；`deposition` 40 单元，`max_xy_diff_m=0`，`max_z_diff_m=9.0924e-7`，`cell_mismatch=0`。
  - 账本与 `source_step` 逐帧一致。
- Blender 重开独立校验：**104/104 PASS**。
- Three.js 浏览器回读：**15/15 检查 PASS**，7 帧 × 400 顶点 + 侵蚀/沉积单元。
- 三向对照总计：**127/127 PASS**（原 83 项 + 逐元素 + 负向）。

## 4. 位置篡改负向测试（关键）

| 测试 | 操作 | 保持量 | 结果 |
|---|---|---|---|
| 侵蚀 | cell 50 → cell 0，值 0.0040474488 m 迁移 | 单元数 200→200，总量 0.1088365744→0.1088365744 | **detected=true（失败）** |
| 沉积 | cell 92 → cell 0，值 5.2442e-7 m 迁移 | 单元数 40→40，总量 0.0064810331→0.0064810331 | **detected=true（失败）** |

两者数量、总量均未变，仅位置错误，逐元素 cell index 对照仍检出。证明通过依据不是数量/总量/最大值聚合检查。

## 5. 结论与边界

- Stage32 主案例 7 帧跨引擎逐元素数值对照：**PASS**。
- 不宣称 Stage29/31/33/34 完成全量跨引擎逐帧对照；这些阶段仍为契约 + 冒烟，GAP-223 保持 OPEN。
- Three.js 为软件渲染（swiftshader）回读，不代表 GPU 硬件路径；WebGL 画面存在即记录，不改变物理数据。
