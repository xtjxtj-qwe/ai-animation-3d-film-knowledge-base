# 蜗轮蜗杆验证报告

## 1. 范围

本报告覆盖 `MechanicalWormGear01` 的 A/B 两组蜗杆—蜗轮几何、传动比/转向运动学、交错轴关系、简化自锁指示与 B 组 Blender 样片。不包含真实共轭接触、摩擦、效率或寿命验证。

## 2. 参数

| 组 | p (m) | starts | lead (m) | D_worm (m) | length (m) | z_wheel | R_wheel (m) | width (m) | C (m) | λ |
|---|---|---|---|---|---|---|---|---|---|---|
| A | 0.011 | 1 | 0.011 | 0.020 | 0.100 | 30 | 0.065 | 0.018 | 0.075 | 9.93° |
| B | 0.012 | 2 | 0.024 | 0.022 | 0.120 | 40 | 0.075 | 0.020 | 0.086 | 19.15° |

B 组按 `p=12 mm, starts=2, d=22 mm` 得到 `λ=19.15°`；任务书目标 20°，此处记录实际值，没有强行改成 20°。

## 3. 自动测试

```powershell
python validation/run_worm_tests.py
```

结果：**88 PASS, 0 FAIL**。

覆盖：

- 传动比 `i=z/starts`；
- 每蜗杆一圈的蜗轮角度；
- 角速度比；
- 导程与导程角；
- 正转、反转、左旋；
- 蜗轮输入几何反算；
- 简化自锁指示；
- 主体/螺纹/轮盘/轮齿/中心距/轴关系；
- 两组参数；
- 非法输入拒绝。

## 4. 几何数据

A 组：

- 蜗杆主体 128 顶点；1 条螺纹带 1416 顶点。
- 蜗轮盘 128 顶点；30 个齿块，240 顶点。
- 中心距 `0.075 m`；螺纹轴向跨度 `0..0.100 m`。

B 组：

- 蜗杆主体 128 顶点；2 条螺纹带 784 / 704 顶点。
- 蜗轮盘 128 顶点；40 个齿块，320 顶点。
- 中心距 `0.086 m`；螺纹轴向跨度 `0..0.120 m`。

## 5. 运动学数据

A 组：

- `i=30`；`ω_worm=2π` → `ω_wheel=2π/30`。
- 蜗杆一圈 → 蜗轮 `12°`。
- `λ=9.93°`；`tanλ=0.175`。

B 组：

- `i=20`；`ω_worm=2π` → `ω_wheel=0.314159 rad/s`。
- 蜗杆一圈 → 蜗轮 `18°`。
- `λ=19.15°`；`tanλ=0.347`。
- 4 圈 → 蜗轮 `72°`。

## 6. Blender 实测

文件：

- `blend/MechanicalWormGear01_B.blend`
- `renders/MechanicalWormGear01_B_4s.mp4`

- 720×720，24 fps，96 帧，4.000 s。
- 蜗杆 4 圈；蜗轮 72°。
- 五个采样帧（1/24/48/72/96）实际蜗轮角度与 `worm_theta*starts/z` 最大误差约 `2.05e-6°`。
- 蜗杆红色标记随蜗杆旋转；蜗轮红色标记随蜗轮转动；轮轴沿 `+Y`，显示交错轴。
- 蜗杆与蜗轮在空间上为 90° 交错轴，中心距 `0.086 m`。

## 7. 实际遇到的错误与修正

1. `WormSpec` 同时有 `wheel_tooth_depth_m` 字段与同名 property，实例化时报 `AttributeError: property ... has no setter`。改为字段 `wheel_tooth_depth_override_m` + 只读 property `wheel_tooth_depth_m`。
2. 验证中把“大摩擦系数下自锁”固定用 `μ=0.30`，B 组 `tan19.15°=0.347` 仍为正值。改为 `μ=0.40` 判定，并保留 `μ` 值记录。
3. 第一版场景蜗轮几乎占满画面，轴线关系不够清楚。增加沿 `+Y` 的轮轴并后移相机，使蜗杆、蜗轮和轮轴同时可见；不改变几何参数。

## 8. 复现

```powershell
python validation/run_worm_tests.py
python examples/minimal_example.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts/build_worm_gear.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b blend/MechanicalWormGear01_B.blend -a
ffmpeg -y -framerate 24 -i renders/frames/worm_%04d.png -c:v libx264 -pix_fmt yuv420p renders/MechanicalWormGear01_B_4s.mp4
```

## 9. 分级

- 理论：成立。
- 代码：88 项测试通过。
- Blender：96 帧样片 + 5 帧角度数据。
- 工程：无。

## 10. 已知限制 / GAP

- 蜗杆螺纹是四点半梯形带，不是标准蜗杆齿形。
- 蜗轮齿是矩形/梯形块，不是共轭蜗轮齿面；齿块与轮盘几何重叠。
- 未求解接触线、接触斑、接触应力、重合度。
- 未建模摩擦、效率、温升、磨损、寿命、噪声。
- `tanλ<μ` 只是简化自锁指示，不能用于安全结论。
- `input_member="wheel"` 只做几何反算，不证明真实反向驱动可行。
