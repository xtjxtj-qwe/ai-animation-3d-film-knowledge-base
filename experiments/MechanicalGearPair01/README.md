# MechanicalGearPair01：外啮合标准直齿轮

本实验建立一个可观察、可验证、可复用的外啮合直齿轮副：

- 主动轮 `z1=20`，从动轮 `z2=30`；
- 模数 `m=0.02 m`，压力角 `20°`；
- 标准中心距 `a=0.500 m`；
- 主动轮 4 s 转一圈，从动轮反向转 `−240°`；
- 齿形采用渐开线，不是方块/三角形代替。

## 交付文件

```
experiments/MechanicalGearPair01/
├── README.md
├── knowledge/
│   ├── GEAR_PRINCIPLES.md
│   ├── INVOLUTE_GEOMETRY.md
│   └── GEAR_KINEMATICS.md
├── reusable/
│   ├── gear_geometry.py
│   ├── gear_motion.py
│   ├── gear_validation.py
│   ├── README.md
│   ├── __init__.py
│   └── examples/
│       ├── minimal_example.py
│       └── minimal_example_result.json
├── validation/
│   ├── VALIDATION_REPORT.md
│   ├── KNOWN_LIMITATIONS.md
│   ├── source_metrics.json
│   ├── gear_validation_results.json
│   ├── blender_motion.csv
│   ├── test_results.txt
│   └── run_gear_tests.py
├── scripts/
│   ├── build_gear_pair.py
│   └── render_gear_pair.py
├── blend/
│   └── MechanicalGearPair01.blend
└── renders/
    ├── MechanicalGearPair01_4s.mp4
    └── stills/
```

## 已实际运行

### 纯 Python 最小示例

```powershell
cd experiments\MechanicalGearPair01
python reusable\examples\minimal_example.py
```

实际输出包含：

- 中心距 `0.5 m`；
- 传动比 `1.5`；
- 从动轮角速度 `−1.047197551 rad/s`；
- 641/961 个轮廓点；
- 所有几何检查 PASS；
- 另一组 `m=0.03, z1=18, z2=24` 也 PASS；
- 最后打印 `MINIMAL_EXAMPLE_OK`。

### 完整测试

```powershell
python validation\run_gear_tests.py
```

实际 `21 PASS, 0 FAIL`。记录见 `validation/test_results.txt`。

### Blender 重建与渲染

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts\build_gear_pair.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts\render_gear_pair.py
```

然后用 ffmpeg 把 `frames/gear_%04d.png` 编码为 24 fps 视频。当前样片：

- 1280×720；
- 24 fps；
- 4.000 s；
- 96 帧；
- `renders/MechanicalGearPair01_4s.mp4`。

## 已验证

- A 组中心距 `0.500000000000 m`，误差 0；
- 传动比 `1.5`，从动轮 `ω2=-1.047197551 rad/s`；
- 两轮反向；
- A/B/C 三组轮廓自交 0；
- A/B/C 三组 36 相位局部重叠 0；
- Blender 实测主动轮 span 360.000010°，从动轮 −240.000007°，速度比 1.500000；
- 短样片可以看到主动轮逆时针、从动轮顺时针、从动轮较慢。

## 未验证 / 限制

- 没有真实齿面接触、接触力、摩擦、惯性；
- 齿根过渡曲线是近似，不是展成齿根；
- 没有齿侧间隙和制造公差；
- 只验证 20° 标准全齿高、偶数从动轮、三种模数/齿数组合；
- 局部重叠筛查不是接触求解器。

详见 `validation/KNOWN_LIMITATIONS.md`。

## 样片

视频：`renders/MechanicalGearPair01_4s.mp4`

关键帧：

- `renders/stills/gear_f001.png`
- `renders/stills/gear_f024.png`
- `renders/stills/gear_f048.png`
- `renders/stills/gear_f072.png`

## 知识关联

- `MechanicalCamFollower01`：凸轮轮廓驱动往复运动，与本实验的定传动比旋转副不同；
- `MechanicalFourBar01`：多构件运动学；
- `MechanicalSliderCrank01`：旋转—直线转换，与本实验的旋转—旋转不同；
- `MechanicalRackPinion01`：旋转—直线转换，与本实验共享模数/压力角/齿距基础，但齿条模块独立。
