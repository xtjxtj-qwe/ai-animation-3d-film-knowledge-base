# MechanicalScrewDrive01 — 丝杆螺母传动学习实验

## 目的

研究**旋转—直线**的丝杆螺母传动：螺距、导程、头数、旋向、两种安装方式、背隙死区与简化自锁判据，并建立不依赖 Blender 的可复用 Python 模块。

## 关键结论

- 单头 `lead = p`；多头 `lead = starts * p`。
- 理想无滑动：`x = lead*θ/(2π)`，`v = lead*ω/(2π)`；每圈一个导程。
- 丝杆固定/螺母移动与螺母固定/丝杆移动的相对位移相同，只是世界坐标中的运动对象不同。
- 右旋正转使螺母相对丝杆向 `+X`；左旋正转反向。
- 简化自锁指示 `tanλ < μ` 只是几何/摩擦判据，不是工程自锁结论。
- B 组 4 头、导程 16 mm、导程角 10.38°；A 组单头、导程 5 mm、导程角 4.94°。

## 参数

| 组 | p (m) | 头数 | lead (m) | 大径 (m) | 长度 (m) | 导程角 | 旋向 |
|---|---|---|---|---|---|---|---|
| A | 0.005 | 1 | 0.005 | 0.020 | 0.120 | 4.94° | 右 |
| B | 0.004 | 4 | 0.016 | 0.030 | 0.160 | 10.38° | 右 |

B 组样片 2 圈，螺母从 `x=0.045 m` 到 `0.077 m`，行程 `0.032 m`。

## 交付资产

```text
knowledge/      SCREW_PRINCIPLES.md, SCREW_GEOMETRY.md, SCREW_KINEMATICS.md
reusable/       screw_geometry.py, screw_motion.py, screw_validation.py, README.md
examples/       minimal_example.py
validation/     run_screw_tests.py, screw_validation_results.json,
                screw_test_results.txt, VALIDATION_REPORT.md,
                blender_motion.json, make_contact_sheet.py
scripts/        build_screw_drive.py
blend/          MechanicalScrewDrive01_B.blend
renders/        MechanicalScrewDrive01_B_4s.mp4, frames/, stills/, contact sheet
```

## 运行

```powershell
cd experiments/MechanicalScrewDrive01
python validation/run_screw_tests.py
python examples/minimal_example.py
```

测试实际结果 `97 PASS, 0 FAIL`；最小示例实际输出 `SCREW_EXAMPLE_OK`。

## Blender 复现

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts/build_screw_drive.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b blend/MechanicalScrewDrive01_B.blend -a
ffmpeg -y -framerate 24 -i renders/frames/screw_%04d.png -c:v libx264 -pix_fmt yuv420p renders/MechanicalScrewDrive01_B_4s.mp4
```

样片：720×720，24 fps，96 帧，4.000 s。螺母前端开窗是视觉剖切，不是螺母真实结构。

## 证据分级

- 理论：`lead=starts*p`、`x=leadθ/(2π)`、`v=leadω/(2π)`。
- 代码：97 项测试通过；A/B 两组；两种安装方式；正反转；背隙；网格边界。
- Blender：B 组 96 帧样片；5 个采样帧螺母位置与理论最大误差 `1.79e-9 m`。
- 工程：无。没有真实接触、摩擦、效率、寿命与自锁实验。

## 边界

- 螺纹是四点半梯形带，不是标准米制/梯形/滚珠牙型。
- 螺母内螺纹为 clearance-biased 简化带，不表示共轭接触。
- 未建模真实牙侧接触、预紧、摩擦、温升、磨损、振动、临界转速。
- 简化自锁判据不能用于安全或选型结论。
