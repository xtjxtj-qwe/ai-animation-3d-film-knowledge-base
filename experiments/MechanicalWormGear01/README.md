# MechanicalWormGear01 — 蜗轮蜗杆传动学习实验

## 目的

研究**交错轴**蜗杆—蜗轮传动：头数、蜗轮齿数、传动比、导程角、转向、蜗杆驱动/蜗轮反驱的几何关系与简化自锁判据，并建立不依赖 Blender 的可复用 Python 模块。

## 关键结论

- 传动比 `i = z_wheel / starts`。
- 蜗杆一圈，蜗轮转过 `360° * starts / z_wheel`。
- 本实验 A 组单头/30 齿 → `i=30`，每圈 `12°`；B 组 2 头/40 齿 → `i=20`，每圈 `18°`。
- 两轴 90° 交错；本模型蜗杆轴 `+X`、蜗轮轴 `+Y`，中心距 `C=R_worm+R_wheel`。
- 简化自锁指示 `tanλ < μ` 只是几何/摩擦提示，不是工程结论。
- B 组实际导程角 `19.15°`（目标 20°，按 `p=12 mm, starts=2, d=22 mm` 取整后记录），没有强行凑数。

## 参数

| 组 | p (m) | starts | lead (m) | D_worm (m) | 长度 (m) | z_wheel | R_wheel (m) | 轮宽 (m) | C (m) | λ |
|---|---|---|---|---|---|---|---|---|---|---|
| A | 0.011 | 1 | 0.011 | 0.020 | 0.100 | 30 | 0.065 | 0.018 | 0.075 | 9.93° |
| B | 0.012 | 2 | 0.024 | 0.022 | 0.120 | 40 | 0.075 | 0.020 | 0.086 | 19.15° |

## 交付资产

```text
knowledge/      WORM_PRINCIPLES.md, WORM_GEOMETRY.md, WORM_KINEMATICS.md
reusable/       worm_geometry.py, worm_motion.py, worm_validation.py, README.md
examples/       minimal_example.py
validation/     run_worm_tests.py, worm_validation_results.json,
                worm_test_results.txt, VALIDATION_REPORT.md,
                blender_motion.json, make_contact_sheet.py
scripts/        build_worm_gear.py
blend/          MechanicalWormGear01_B.blend
renders/        MechanicalWormGear01_B_4s.mp4, stills/, contact sheet
```

## 运行

```powershell
cd experiments/MechanicalWormGear01
python validation/run_worm_tests.py
python examples/minimal_example.py
```

测试实际 `88 PASS, 0 FAIL`；最小示例实际 `WORM_EXAMPLE_OK`。

## Blender 样片

- 720×720，24 fps，96 帧，4.000 s。
- 蜗杆 4 圈；蜗轮 72°。
- 蜗杆轴 `+X`，蜗轮轴 `+Y`；中心距 `0.086 m`。
- 采样帧蜗轮角度与几何关系最大误差约 `2.05e-6°`。
- 红色标记分别显示蜗杆旋转和蜗轮转动；轮轴用于显示交错轴。

## 证据分级

- 理论：`i=z/starts`、每圈角度、`tanλ=lead/(πd)`。
- 代码：88 项测试；A/B 两组；正反转；几何；自锁指示。
- Blender：96 帧样片 + 5 帧角度数据。
- 工程：无。没有真实接触、效率、寿命或自锁实验。

## 边界

- 蜗杆螺纹为四点半梯形带；蜗轮齿为矩形/梯形块，不是共轭齿面。
- 未建模真实接触、摩擦、效率、温升、磨损、寿命、振动。
- `tanλ<μ` 不能用作自锁安全结论。
- `input_member="wheel"` 只是几何反算，不证明真实反驱可行。
