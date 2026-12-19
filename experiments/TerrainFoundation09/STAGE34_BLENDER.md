# Stage34 Blender 与 Cycles 衔接（Gate 6）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19｜真实性：P2（表达层，不参与物理真实性判断）

## 1. 数据导入接口

`visualization/blender/import_stage34.py`：
- 只读消费 `outputs/*.json`（与 Three.js **同源**，schema `stage34-coastal-v1`）。
- 读取：岸线序列（每帧 `shoreline.xs`）、海滩剖面（`beach_profile`）、地形网格（由岸线生成的 X-Z 带）、侵蚀/沉积（`shoreline.erosion/deposition` 元数据字段）、时间映射（`time.frame`）、单位与来源元数据（`units` / `sources` / `provenance`）。
- **保持 SI 单位**：`scene.unit_settings.system='METRIC'`、`scale_length=1.0`；1 Blender unit = 1 m；真实水平尺度（1000 m 岸段 × 80 m 横岸带）。
- **显示缩放单独记录**：对象自定义属性 `display_scale=1.0`（无夸张）。
- **关键帧 = 模型时间步**：`blender_frame = model_frame_index + 1`，每帧岸线对象按 `hide_render` 关键帧切换。
- 每个岸线对象带元数据：`truth_label`、`frame`、`t_s`、`units_length`、`display_scale`、`source_sha256`。

## 2. 静态检查与实际导入分开记录（任务要求）

| 检查 | 状态 | 证据 |
|---|---|---|
| 静态检查（纯 Python，不启动 Blender） | PASS | `python import_stage34.py --static-check outputs/example_viz_short.json` → 20 帧、grid_n=41、7 项检查全过；日志 `evidence/blender_qa.json` |
| 实际 Blender 导入（后台运行） | PASS | Blender 4.5.10 LTS 实跑；5 帧、6 对象；`outputs/blender/stage34_coast.blend` |
| 重开 .blend 验证 | PASS | 元数据（truth_label=P2、frame、t_s、units_length=m、display_scale=1.0、sha256）、492 顶点/123 面、3 材质全部保留 |

## 3. Cycles 测试（视觉表达与渲染验证，不参与物理判断）

- Blender 环境可用，实际运行 Cycles：`evidence/cycles_test.png`（500×950，32 samples，4.91 s）。
- 检查：基础材质（海/滩/陆三色 Principled diffuse）、灯光（Sun）、相机（正俯视正交）、采样与渲染时间。
- 渲染图清晰显示纵向海岸带：蓝海洋 + 黄褐沙滩 + 绿陆地分层。**Cycles 只属视觉表达，不提升海岸过程真实性**。
- 修复记录：初次渲染相机沿条带长轴、水面平面方向错误导致空白/细条；已修正水面为 X-Z 平面网格、相机正俯视，重跑得到可见海岸带（见截图）。

## 4. 同源一致性

- Blender 与 Three.js 使用同一 `outputs/example_viz_short.json`；岸线 `xs`、时间步、单位、真实性标签一致。
- 不修改 Stage27 原始 `.blend`；本阶段 `.blend` 写入 `outputs/blender/`。

## 5. 真实性边界

`Cycles 渲染质量 ≠ 过程物理真实性`。本阶段海岸模型仍 `P2_EMPIRICAL_PROCESS`、未标定、合成波浪边界；Blender/Cycles 仅做数据导入与视觉渲染验证。
