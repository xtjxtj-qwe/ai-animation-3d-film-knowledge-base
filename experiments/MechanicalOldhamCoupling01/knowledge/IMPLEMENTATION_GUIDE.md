# Oldham 联轴器：实现指南

> 资产 ID：`MECH-OLH-K4` | 实验：`MechanicalOldhamCoupling01`

## 1. 目录

```
experiments/MechanicalOldhamCoupling01/
├── knowledge/      PRINCIPLES / GEOMETRY / KINEMATICS / IMPLEMENTATION_GUIDE
├── reusable/       oldham_geometry.py · oldham_motion.py · oldham_validation.py · README.md
├── examples/       minimal_example.py
├── validation/     run_oldham_tests.py · test_results.txt · validation_results.json
│                   blender_motion.json · blender_readback.json
│                   VALIDATION_REPORT.md · KNOWN_LIMITATIONS.md · source_metrics.json
├── scripts/        build_oldham.py · check_oldham.py
├── blend/          MechanicalOldhamCoupling01.blend
└── renders/        oldham_coupling_01.mp4 · oldham_contact_sheet.png · stills/
```

## 2. 纯 Python 调用（不依赖 Blender）

```powershell
cd experiments\MechanicalOldhamCoupling01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
python validation\run_oldham_tests.py
```

```python
import math, sys
sys.path.insert(0, REPO)                      # 仓库根目录
from experiments.MechanicalOldhamCoupling01.reusable import OldhamSpec, OldhamCoupling

spec  = OldhamSpec(offset_m=0.010)            # e = 10 mm，其余取默认
joint = OldhamCoupling(spec)

joint.output_ratio(0.7)                       # 1.0
joint.centre(0.3)                             # 盘心 (x, y)，半径恒为 e/2
joint.slide_input(0.3)                        # 榫 1 沿槽的位移
joint.slide_output(0.3)                       # 榫 2 沿槽的位移（沿 v 的正向）
joint.slot_residual(0.3)                      # 两个槽的投影残差，应 ≈ 0
joint.measures(samples=720)                   # 轨道半径、幅值、峰值滑速、盘心周期
joint.disc_frame(0.3)                         # 盘心 + 两条榫的端点，画图用
```

跨实验导入只有一种可行写法：`sys.path.insert(0, REPO)` 后 `from experiments.X.reusable...`。把 `reusable/` 直接塞进 `sys.path` 会因为相对 import 报 `attempted relative import with no known parent package`。

## 3. 场景构建与回读

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts\build_oldham.py -- --render
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts\check_oldham.py
ffmpeg -y -framerate 24 -i renders\frames\oldham_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 18 renders\oldham_coupling_01.mp4
```

`build_oldham.py` 只做三件事：建网格、按闭式解写关键帧、存 `.blend` 与 `blender_motion.json`（模型侧期望值）。`check_oldham.py` 重新打开 `.blend`，逐帧 `frame_set` 读 `matrix_world`，与模型比较后写 `blender_readback.json`。

**不要把 `blender_motion.json` 当实测数据**：它是模型值，`check` 的输出才是回读。

## 4. 场景要点

- **轴向沿 X**：这样在 Workbench 里轴的圆柱自然对着相机，槽开口朝上/侧，能看到榫。
- **对象层级**：`input_root` / `output_root` 各挂爪盘 + 轴 + 标记，`disc_root` 挂盘 + 两条榫。三个 root 都只做 `location + rotation`，子网格是静态的——这样回读只需读三个 root，网格不会互相污染矩阵。
- **四元数顺序**：Blender 是 `(w, x, y, z)`。写成 `(sin(θ/2), 0, 0, cos(θ/2))` 会把"绕 X 转 θ"变成"绕 Z 转 `π−θ`"，回读时三个对象的 twist 都差整整 180°，而画面看起来仍然"在转"，非常容易漏。本实验第一版就是这么错的，靠 `check_oldham.py` 的 `*_twist_tracks_theta` 抓到。
- **材质**：Workbench + `color_type="MATERIAL"` 时必须同时设 `mat.diffuse_color`，否则全灰。蓝=输入侧、钢灰=爪盘、金=中间盘与标记、红=输出侧。
- **教学放大**：盘两侧各留 3 mm 气隙（见 GEOMETRY §4），否则金色盘被爪盘完全遮住，"盘心在飘"看不见。
- **相机固定**：`(0.238, -0.222, 0.196)`、`lens 42`，视线斜 45°，既不顺着轴看（看不到槽），也不横着看（看不到盘）。

## 5. 换参数重跑

改 `build_oldham.py` 顶部的 `SPEC`（`offset_m`、`disc_radius_m`、`jaw_radius_m` …），同时改 `check_oldham.py` 顶部的 `SPEC`——两份必须一致，否则回读会整体差一个量级，且是"看起来像 bug 的参数不同步"。

若把 `offset_m` 提到 0.012，`jaw_radius_m` 必须 ≥ `0.012 + disc_radius_m`，否则 `OldhamSpec` 直接抛 `ValueError("jaw too small...")`。这是设计上的硬保护，不要用 try/except 绕过去。

## 6. 复用关系

| 复用对象 | 方式 | 说明 |
| --- | --- | --- |
| `MechanicalUniversalJoint01` | 未 import | 只复用**约定**：`(w,x,y,z)` 四元数、`atan2` 归一角差、回读从 `matrix_world` 反解 |
| `MechanicalRatchetPawl01` | 未 import | 复用 `mesh_cylinder`/`mesh_box` 的思想（本实验按轴向 X 重写了一份 `cyl_x`/`box`，因为原版是沿 Z 的） |
| `MechanicalIndexingAssembly01` | 未 import | 复用"教学放大 + 文档声明"的做法 |

本实验**没有**复制任何旧实验的源码：`oldham_geometry.py` 的 `mesh_box`/`mesh_cylinder` 是沿 Z 的通用构造（与旧实验接口一致的写法，但实现独立），场景脚本里的 `cyl_x`/`box`/`prism_x` 是轴向 X 的新代码。任务 5 若要把本模块装进轴系，应直接 `import OldhamCoupling`，不要再复制。

## 7. 交付前自检清单

1. `python validation\run_oldham_tests.py` → `SUMMARY: 48 PASS, 0 FAIL`
2. `blender -b -P scripts\check_oldham.py` → `BLENDER_READBACK_ALL_PASS`
3. `.blend` 能重新打开（`check` 本身就是打开它）
4. 样片里能看清：两根轴同步转、金色盘心在飘、榫在槽里滑
5. `renders\frames`、`__pycache__`、`*.blend1` 已删除（永久删除，不入回收站）
6. `00_Overview` 三件套已更新（第 26 节 / CHANGELOG 一条 / GAP-033）