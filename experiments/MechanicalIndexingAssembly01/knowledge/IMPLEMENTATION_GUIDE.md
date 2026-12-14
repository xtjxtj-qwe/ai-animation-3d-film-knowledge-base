# 实现指南

## 1. 目录

```text
experiments/MechanicalIndexingAssembly01/
├── knowledge/
├── reusable/
│   ├── indexing_assembly_geometry.py
│   ├── indexing_assembly_motion.py
│   ├── indexing_assembly_validation.py
│   ├── phase_controller.py
│   └── __init__.py
├── examples/minimal_example.py
├── validation/
├── scripts/build_indexing.py
├── scripts/check_indexing.py
├── blend/MechanicalIndexingAssembly01.blend
└── renders/
```

## 2. 模块接口

```python
from reusable import IndexingSpec, IndexingAssemblyDrive

spec = IndexingSpec()
drive = IndexingAssemblyDrive(spec)
state = drive.sample(1.6)

print(state.phase, state.table_angle_rad, state.pusher_x_m)
print(state.workpieces[0].x_m, state.workpieces[0].z_m)
```

`AssemblyState` 字段：

| 字段 | 含义 |
| --- | --- |
| `time_s` / `cycle_index` / `cycle_fraction` | 绝对时间、周期号、周期内比例 |
| `phase` | `feed_enter` / `index` / `locate` / `approach` / `push` / `retract` / `idle` |
| `table_angle_rad` | 累计工作台角 |
| `index_fraction` | Geneva 分度进度 0–1 |
| `cam_lift_m` | 凸轮升程 |
| `pusher_x_m` / `pusher_front_x_m` | 推料杆中心/前缘 |
| `workpieces` | 当前工件状态元组 |

`WorkpieceState`：`cycle_index`、`x_m`、`z_m`、`on_table`、`released`、`drop_m`。

## 3. 依赖与复用路径

本实验**真实 import** 了两个旧模块，没有复制代码：

```python
from experiments.MechanicalGenevaDrive01.reusable.geneva_geometry import GenevaSpec
from experiments.MechanicalGenevaDrive01.reusable.geneva_motion import GenevaDrive
from experiments.MechanicalCamFollower01.reusable.cam_motion import CamMotion, PhaseConfig
```

| 旧模块 | 复用内容 | 位置 |
| --- | --- | --- |
| `geneva_geometry.py` | `GenevaSpec`、`build_geneva_wheel`、`build_lock_cam`、`build_crank_arm` | `experiments/MechanicalGenevaDrive01/reusable/` |
| `geneva_motion.py` | `GenevaDrive.wheel_at`、`sample` | 同上 |
| `cam_motion.py` | `CamMotion`、`PhaseConfig`、3-4-5 升程 | `experiments/MechanicalCamFollower01/reusable/` |

未复用：

- `MechanicalGearPair01` / `RackPinion01`：本装置不需要额外速比或直线齿条；
- `MechanicalSliderCrank01`：推料用凸轮获得低停程，曲柄滑块无法在分度窗口保持完全退回；
- `MechanicalDifferential01`：没有双输出差速需求；
- `MechanicalToggleLinkage01`：用作夹紧会与推料冲突，本实验用 Geneva 锁止弧定位。

这是刻意取舍，不是“复制改名”。

## 4. 相位控制器

`phase_controller.py` 是纯常量表，不依赖时间：

```python
from reusable.phase_controller import PHASES, phase_at, check_phase_table
phase_at(0.5)       # push
check_phase_table() # [] 表示无缝覆盖
```

修改节拍时先改 `PHASES`，再跑 `check_phase_table()`；不要只改动画关键帧。

## 5. 最小示例

```powershell
cd experiments\MechanicalIndexingAssembly01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
```

预期最后一行 `INDEXING_EXAMPLE_OK`，并打印 8 个时刻的相位、台角、推料杆与工件位置。

## 6. 测试

```powershell
python validation\run_indexing_tests.py
```

输出 `SUMMARY: 44 PASS, 0 FAIL`，写：

- `validation/indexing_assembly_validation_results.json`
- `validation/indexing_assembly_test_results.txt`

## 7. Blender 重建

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts\build_indexing.py -- --render
```

参数：192 帧、24 fps、720×720、Workbench、8.0 s。

编码：

```powershell
ffmpeg -y -framerate 24 -i renders\frames\indexing_%04d.png `
  -c:v libx264 -pix_fmt yuv420p -crf 18 renders\indexing_assembly_01.mp4
```

## 8. Blender 回读

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" `
  -b blend\MechanicalIndexingAssembly01.blend -P scripts\check_indexing.py
```

输出 `INDEXING_BLENDER_READBACK_OK`，写 `validation/blender_readback.json`。

## 9. 已踩坑

- **模块导入**：`geneva_motion.py` 用相对 import，不能把 `reusable/` 直接加到 `sys.path` 后按顶层模块导入。必须把仓库根加入 `sys.path`，用 `experiments.MechanicalGenevaDrive01.reusable...` 包路径导入。
- **Geneva 轮双层偏移**：把 `wheel_root` 放在 `(0.220,0,0)` 又 parent 到同样位置的 `table_root`，轮子被移到 `0.440`，视觉上飞出工作台。父级已在中心时，子对象局部位置必须为 0。
- **推料杆早推**：接触空行程算成负值时，推料杆会把台面顶部的工件误推。只有 `contact>0` 才允许产生推位移。
- **周期边界工件消失**：新周期开始时上一工件已经落到 `z=-0.24`，镜头外；不要试图保留它在同一位置，否则会与下一工件重叠。

## 10. 修改参数检查清单

1. 改 `IndexingSpec` 后先跑 `validate_assembly`；
2. 确认 `x_ret+lift > table_center+table_radius`；
3. 确认退回前缘与工件左面仍有正间隙；
4. 确认 Geneva 分度窗口仍落在凸轮低停程；
5. 重新生成 blend、MP4、接触表和回读 JSON；
6. 更新 `source_metrics.json` 与总索引。
