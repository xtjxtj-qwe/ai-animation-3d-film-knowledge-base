# 棘轮与棘爪：实现指南

## 1. 调用入口

```python
from reusable import RatchetSpec, RatchetDrive, total_angle, validate_ratchet

spec = RatchetSpec(teeth=24)              # A 组
spec_b = RatchetSpec(teeth=36)            # B 组
drive = RatchetDrive(spec, teeth_per_step=1, drive_time_s=0.45, reset_time_s=0.15)
state = drive.sample(0.30)
print(state.wheel_angle_rad, state.phase)
```

所有长度单位：米；所有角度单位：弧度（对外参数中的角度字段为度）。

## 2. 生成几何

```python
from reusable import build_assembly
asm = build_assembly(spec)
```

返回：

- `wheel`：`MeshData`
- `drive_pawl` / `lock_pawl`：局部 `MeshData`
- `drive_pivot` / `lock_pivot`：世界坐标枢轴
- `drive_base_rot` / `lock_base_rot`：基础旋转角

## 3. Blender 装配

```python
wheel_root.rotation_euler[1] = state.wheel_angle_rad
drive_root.location = asm["drive_pivot"]
drive_root.rotation_euler[1] = state.drive_pawl_angle_rad
lock_root.location = asm["lock_pivot"]
lock_root.rotation_euler[1] = state.lock_pawl_angle_rad
```

样片脚本：`scripts/build_ratchet_pawl.py`。它逐帧写入模型状态，不手工摆关键姿态。

## 4. 参数修改

- 改齿数：`RatchetSpec(teeth=36)`，齿距角自动变为 10°。
- 改每次推进齿数：`RatchetDrive(spec, teeth_per_step=2)`。
- 改节拍：调整 `drive_time_s` 与 `reset_time_s`，周期自动求和。
- 非法参数会在构造时抛出 `ValueError`：齿数小于 8、半径顺序错误、枢轴半径小于齿顶、推进齿数越界、非正时长。

## 5. 复现

```powershell
python examples/minimal_example.py
python validation/run_ratchet_tests.py
blender -b -P scripts/build_ratchet_pawl.py -- --render
```

## 6. 复用关系

本实验独立实现，不依赖前三个阶段的齿轮/凸轮模块；后续综合装置可以复用 `RatchetDrive.sample()` 的“驱动—保持”相位写法，但不得把棘轮当作日内瓦分度使用。
