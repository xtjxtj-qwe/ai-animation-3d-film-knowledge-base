# Stage34 Blender 与 Cycles 衔接（Gate 6，FIX-E）

> 任务：`TASK-STAGE34-01-FIX-01`｜日期：2026-12-19｜真实性：P2（表达层，不参与物理真实性判断）

## 1. 数据导入接口

`visualization/blender/import_stage34.py` 只读消费 `outputs/*.json`（与 Three.js **同源**，schema `stage34-coastal-v1`）。FIX-E 后真正消费：

1. `shoreline.xs`：驱动逐帧海岸带 mesh；
2. `beach_profile.xc` / `beach_profile.z`：逐帧构建真实横剖面 mesh，并应用 `shoreline_shift_m`；
3. `shoreline.erosion` / `shoreline.deposition`：逐帧生成检查用标记 mesh，对象属性记录总量与最大值；
4. `time.frame` / `time.t`：Blender 帧号 = 模型帧索引 + 1；
5. `units` / `provenance` / `authenticity`：作为对象 JSON 属性保留，含同源 SHA256。

**保持 SI 单位**：`scene.unit_settings.system='METRIC'`、`scale_length=1.0`，1 Blender unit = 1 m；真实水平尺度（1000 m 岸段 × 80 m 横岸带）。显示缩放记录为 `display_scale=1.0`，无夸张。

## 2. 逐帧显隐修复

旧实现的 `hide_render` 只在 fi 帧打开而不在后续帧关闭，会累积叠加。FIX-E 改为：

- 每个对象在全部 1..N 帧都写入 `hide_render` 与 `hide_viewport` 关键帧；
- 仅当 `bf == fi+1` 时可见（布尔插值 `CONSTANT`）；
- 岸线、剖面、侵蚀、沉积对象使用同一机制；
- 视口与渲染通道同时检查。

验证命令：
```bash
blender -b --python visualization/blender/import_stage34.py -- \
  --verify outputs/stage34_fix01.blend --expected-frames 6
```
重开 `.blend` 后逐帧检查：每帧恰好 1 个海岸对象与 1 个剖面对象可见，帧 1/3/6 均为唯一对象，无累积叠加。日志见 `evidence/blender_verify_fix01.json`。

## 3. 静态检查、实际导入、重开检查（分开记录）

| 检查 | 状态 | 证据 |
|---|---|---|
| 静态检查（纯 Python，不启动 Blender） | PASS | 6 帧、grid_n=41、11 个消费字段、数组/有限性/时间序列/账本检查全过 |
| 实际 Blender 导入 | PASS | Blender 4.5.10 LTS；6 帧、19 对象；`outputs/stage34_fix01.blend` |
| 保存后关闭并重开验证 | PASS | 6 帧逐帧唯一显隐；`evidence/blender_verify_fix01.json` |

汇总见 `evidence/blender_qa.json`（10/10 PASS）。

## 4. Cycles 测试（视觉表达与渲染验证）

- 实际运行 Cycles：32 samples，960×540，约 6.8 s；`evidence/cycles_fix01.png`。
- 使用水平正交相机、面积光与世界环境光，渲染图显示水平展开的蓝海洋 + 黄褐沙滩 + 绿陆地分层，右端可见沉积标记。
- 修复记录：CLI 标志由 `--cycles` 改为 `--cycles-render`（避免 Blender 自身参数歧义）；渲染输出使用绝对路径保存到仓库 `evidence/`，并修正相机四元数朝向使沿岸轴水平。
- **Cycles 只属视觉表达，不提升过程真实性**。

## 5. 同源一致性与真实性边界

- Blender 与 Three.js 均使用 `outputs/example_viz_flux.json` 的 `xs`、时间步、单位、真实性标签；同源 SHA256 保留在对象属性。
- 不修改 Stage27 原始资产；本阶段 `.blend` 写入 `outputs/`。
- 海岸过程仍 `P2_EMPIRICAL_PROCESS`、未标定、合成波浪边界；`GEOMETRY_VALIDATED` 不传递。
