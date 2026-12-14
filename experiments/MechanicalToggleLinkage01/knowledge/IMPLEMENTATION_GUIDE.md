# 实现指南

## 1. 目录

```text
experiments/MechanicalToggleLinkage01/
├── knowledge/           # 原理、几何、运动学、本指南
├── reusable/            # 几何、运动、验证、__init__
├── examples/            # minimal_example.py
├── validation/          # 测试、JSON、报告、限制、Blender 数据
├── scripts/             # Blender 构建、回读校验
├── blend/               # 可编辑 .blend
└── renders/             # mp4、接触表、stills
```

## 2. 模块接口

```python
from reusable import ToggleSpec, ToggleDrive, validate_toggle

spec = ToggleSpec()                       # 默认 A/B 共用几何
a = ToggleDrive(spec, allow_over_center=False)   # A：止于死点
b = ToggleDrive(spec, allow_over_center=True)    # B：允许过中心

state = b.sample(0.08)
print(state.joint, state.clamp_gap_m, state.mechanical_gain, state.locked)
```

`ToggleState` 字段：

| 字段 | 含义 |
| --- | --- |
| `crank_angle_rad` | 实际曲柄角（可能被限位夹紧） |
| `pin` | 曲柄销 `(x,y)` |
| `joint` | 肘节铰 `(x,y)` |
| `input_link` / `output_link` | 两杆端点 |
| `clamp_gap_m` | 垫片与工件理论间隙 |
| `mechanical_gain` | 位移比增益 |
| `over_center` | 是否越过死点 |
| `locked` | 是否到达过中心止挡 |
| `stop_limited` | 输入是否被限位 |

`ToggleSpec` 关键默认值：

```text
crank_radius_m=0.035
crank_pivot_y_m=-0.030
input_link_m=0.095
output_link_m=0.075
workpiece_top_y_m=0.0029
over_center_stop_rad=0.160
near_dead_stop_rad=-0.004
```

## 3. 最小示例

```powershell
cd experiments\MechanicalToggleLinkage01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
```

预期最后一行 `TOGGLE_EXAMPLE_OK`。示例会打印 `φ=-0.2…+0.04` 的铰点、间隙、增益和过中心标志。

## 4. 测试

```powershell
python validation\run_toggle_tests.py
```

输出 `SUMMARY: 69 PASS, 0 FAIL`，并写 `toggle_validation_results.json`、`toggle_test_results.txt`。

## 5. Blender 重建

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts\build_toggle.py -- --render
```

- 108 帧、24 fps、720×720、Workbench；
- 自动保存 `blend\MechanicalToggleLinkage01.blend`；
- 渲染 `renders\frames\toggle_%04d.png`。

MP4：

```powershell
ffmpeg -y -framerate 24 -i renders\frames\toggle_%04d.png `
  -c:v libx264 -pix_fmt yuv420p -crf 18 renders\toggle_linkage_01.mp4
```

## 6. Blender 数据回读

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" `
  -b blend\MechanicalToggleLinkage01.blend -P scripts\check_blender.py
```

输出 `BLENDER_TOGGLE_DATA_OK` 并写 `validation\blender_motion.json`。检查项：

- 肘节销世界位置；
- 夹紧垫世界位置；
- 曲柄角；
- 与 Python 闭式解的最大误差。

## 7. 模块复用关系

本实验的几何/运动/验证模块**没有**从旧实验直接 import。原因：

- 旧库没有“两杆肘节 + 过中心分支”模块；
- 直接把四连杆模块改名会违反“不得复制改名冒充复用”。

本实验只继承了知识库的两条通用约定：

1. 平面机构用闭式几何求解，不用手工关键帧；
2. 验证必须同时包含解析值、数值残差和 Blender 回读。

后续第五阶段 `MechanicalIndexingAssembly01` 可直接 import：

```python
from experiments.MechanicalToggleLinkage01.reusable import ToggleDrive, ToggleSpec
```

用于推料/定位机构的过中心保持，而不是复制本目录的代码。

## 8. 修改参数时的检查清单

1. 修改 `ToggleSpec` 后先运行 `validate_toggle`；
2. 确认死点方程 `f_y-a=o_y-r+b` 仍成立，否则死点不在 `φ=0`；
3. 确认 `over_center_stop_rad` 下仍有圆交点（`q≥0`）；
4. 确认垫片间隙不为负（不穿透工件）；
5. 重新生成 Blender 场景和 MP4，不能只改文档；
6. 更新 `source_metrics.json` 和总索引。

## 9. 已踩过的坑

- **曲柄销相位错 90°**：最初把销放在局部 `(+r,0,0)` 并绕 `Y` 转 `+φ`，销轨迹变成 `(r cosφ, -r sinφ)`，与模型 `(r sinφ, -r cosφ)` 不一致，导致输出杆和销视觉脱开。修正为局部 `(0,0,-r)`、父级转 `-φ`。
- **B 组被错误夹到近死点**：`ToggleDrive` 原来对所有工况都用 `near_dead_stop_rad=-0.004` 作为下限，导致 `sample(-0.3)` 实际返回 `-0.004`，动画几乎不动。修正为：允许过中心时下限取 `-0.5`，只有 A 组才夹到近死点。
- **接触表看不出过中心**：增加固定红色死点参考线，让 `x=0` 可见；否则两杆近共线时横向 `8.6 mm` 位移很难辨认。
