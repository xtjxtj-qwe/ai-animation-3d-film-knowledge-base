# Stage33 · M6 可视化数据契约（stage33-visualization-v1）

> 本文件只定义表现层消费接口。物理量含义仍以 `STAGE33_DATA_CONTRACT.md` 为准；本契约不新增物理过程、不改变求解器结果。

## 1. 顶层字段

| 字段 | 类型/约束 | 含义 |
|---|---|---|
| `schema_version` | 常量 `stage33-visualization-v1` | 版本锁；不匹配即拒绝 |
| `model_version` | string | 模型版本 |
| `solver_commit` | string | 生成时求解器提交 SHA，可追溯 |
| `parameter_set` | object | 实际归一化配置 |
| `grid_definition` | `{x: number[], dx_m: number, n: number}` | 1D 单元中心坐标；`x.length=n` |
| `physical_time` | `{t_start_s,t_end_s,dt_ice_s,dt_ero_s}` | 真实物理时间，单位 s |
| `animation_time` | `{frame_count,frame_duration_s,total_duration_s}` | 动画时间，与物理时间分离 |
| `time_scale` | `{acceleration_ratio,interpretation,vertical_exaggeration}` | `animation_time_s = physical_time_s / acceleration_ratio` |
| `spatial_units` | `m` | 水平单位 |
| `vertical_units` | `m` | 垂直单位；显示夸张不得改写此字段 |
| `data_channels` | array | 通道元数据（name/units/layout/truth/description） |
| `validation_status` | object | 校验状态与残差 |
| `truth_label` | 常量 `P2_TEACHING_APPROXIMATION` | 真实性标签，禁止在表现层升级 |
| `frames` | array | 真实帧序列 |

## 2. 帧结构

```json
{
  "frame_index": 29,
  "physical_time_s": 6000,
  "animation_time_s": 2.5,
  "is_final": false,
  "interpolated": false,
  "channels": { "...": "..." }
}
```

- `frame_index` 从 0 开始；`physical_time_s` 单调递增。
- `interpolated=false`：来自真实 `solver.history` 快照。
- `interpolated=true`：仅用于 UI 补间，必须显式标记，**不得作为物理证据**。
- `is_final=true` 且仅末帧；账本等于模拟总账。

## 3. 数据通道（13 项）

| 通道 | 布局 | 单位 | truth | 说明 |
|---|---|---|---|---|
| `z_b` | cell (n) | m | PHYSICS | 当前基岩床面 |
| `s` | cell (n) | m | PHYSICS | 冰面 = `z_b + H` |
| `H` | cell (n) | m | PHYSICS | 冰厚，非负 |
| `q_def` | face (n+1) | m²/s | PHYSICS | Glen 变形通量（有符号） |
| `q_slide` | face (n+1) | m²/s | PHYSICS | 底部滑动通量（有符号） |
| `u_b` | cell (n) | m/s | PHYSICS | 底部滑动标量大小；方向由 `q_slide` 给出 |
| `SMB` | cell (n) | m/s | PHYSICS | 表面质量平衡；负值是消融，不等于侵蚀 |
| `z_ELA` | scalar | m | PHYSICS | 平衡线高度 |
| `erosion_rate` | cell (n) | m/s | PHYSICS | 基岩侵蚀速率（教学参数化） |
| `delta_z_b` | cell (n) | m | PHYSICS | `z_b - z_b(0)`；负=下切 |
| `V_transit` | scalar | m³ | CONCEPTUAL_LEDGER | 在途碎屑概念账 |
| `V_deposit` | categories | m³ | CONCEPTUAL_LEDGER | `ground/lateral/terminal/outwash` 四类 |
| `V_export` | scalar | m³ | CONCEPTUAL_LEDGER | 出口输出概念账 |
| `V_ice` | scalar | m³ | PHYSICS | 冰体积（导出器附加帧字段，非 CHANNELS 13 项） |

> `V_ice` 位于 `frame.channels` 但不属于 `data_channels` 的 13 项必需元数据通道；导出器与消费者必须保留。

## 4. 强制不变量

导出器 `visualization/exporters/export_visualization.mjs` 在写出前逐帧检查；任一失败即抛错：

1. `z_b.length = s.length = H.length = n`；`q_def.length = q_slide.length = n+1`。
2. `all(H >= 0)` 且所有数值有限。
3. `|s - (z_b + H)| <= 1e-9 m`（逐格）。
4. `delta_z_b[i] = z_b[i] - z_b[0]`（逐格，除四舍五入误差）。
5. `physical_time_s` 严格递增，`animation_time_s = physical_time_s / acceleration_ratio`。
6. `SMB`、`erosion_rate`、`delta_z_b` 独立存在；不得用其中一个替代另一个。
7. `V_deposit` 四类均存在且非负有限。
8. 末帧 `is_final=true`；历史帧不得复制末帧账本。
9. 任何插值帧必须 `interpolated=true`。

负向测试覆盖：负冰厚、时间倒退、冰面失配、面布局错误、非有限账本。

## 5. 显示映射规则

| 映射 | 规则 | 是否改物理值 |
|---|---|---|
| 高程显示 | `y_display = elevation_m × vertical_exaggeration` | 否；HUD 显示倍率 |
| 带宽 | 展示用 z 宽度，按 x 跨度比例取景 | 否；不参与方程 |
| 冰流箭头 | 方向取 `sign(q)`，长度按本帧 `|q|/max|q|` 归一化 | 否；真实数值仍在 JSON |
| SMB 点 | 蓝=积累，橙=消融 | 否 |
| 侵蚀柱 | 高度按本帧最大 `|delta_z_b|` 归一化 | 否；`userData.delta_z_b_m` 保留原值 |
| 沉积柱 | 高度按本帧四类 `V_deposit` 总量归一化 | 否；`userData.volume_m3` 保留原值 |

显示归一化必须同时满足：

- UI 图例/HUD 明确写“仅显示”。
- 原始值不四舍五入、不被显示缩放覆盖。
- 不得据此反推真实侵蚀深度或真实沉积厚度。

## 6. 时间轴与插值

- 真实帧来自 `solver.history`，当前演示 `snapshotEvery=1`，无插值。
- 若未来需要补间，只能线性插值同一布局通道；face 与 cell 不得混插。
- 插值帧 `interpolated=true`，不得用于账本闭合、误差范数或论文级对照。
- 加速比只改动画播放速度，不改 `physical_time_s`。

## 7. Blender 消费约定

`visualization/blender/import_glacier.py`：

1. 读取顶层 JSON，校验 `schema_version` 与 `truth_label`。
2. 以 `grid_definition.x` 建立静态顶点 x 坐标。
3. 每帧按 `z_b`、`s` 更新网格顶点并 `keyframe_insert`。
4. 保留 `acceleration_ratio`、物理/动画时间、四类沉积账本与 `interpolated` 标记。
5. 不自动创建材质、灯光、镜头或成片；表现创作由后续阶段负责。

当前环境未运行 Blender；本契约只保证数据结构可读、脚本存在、字段完整。

## 8. 与其他契约的关系

- 求解器字段、单位、账本：`STAGE33_DATA_CONTRACT.md`。
- 验证状态与残差：`outputs/visualization/m6_demo_visualization.json` → `validation_status`。
- 场景实现与证据：`STAGE33_M6_VISUALIZATION.md`。
- .Schema 原文：`visualization/schema/VISUALIZATION_SCHEMA.json`。

## 9. 禁止表述

- “Blender 已验证” —— 否，未安装未运行。
- “MP4 是渲染成片/实时录屏” —— 否，是真实帧步进合成。
- “侵蚀柱高度=真实下切深度” —— 否，仅归一化显示。
- “沉积柱=真实冰碛地形” —— 否，是概念账本。
- “P2 可视化通过即物理验证通过” —— 否。
