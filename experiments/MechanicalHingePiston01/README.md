# MECHANICAL HINGE / PISTON 01

独立学习实验：验证 Blender 中重型铰链门 + 单根液压缸/活塞杆的真实运动学关系。

- 分支：`learning/mechanical-hinge-piston-01`
- 时长：8.0 秒 / 192 帧 / 24fps
- 分辨率：1280×720，EEVEE Next，24 samples
- 镜头：固定侧向 3/4 机位，不做大范围相机运动
- 主体：一扇重型机械门、一个固定铰链轴、一个液压缸体、一根独立活塞杆、两端铰接点、简单固定支架
- 没有人物，没有锁销，没有复杂场景，没有灯光系统重做，没有无关特效

## 1. 核心机构

世界坐标：

| 部件 | 位置 |
|---|---|
| 固定铰链轴 H | `(-0.80, 0.00, 1.25)` |
| 液压缸固定端 B | `(1.55, -0.95, 1.35)` |
| 门体上的铰接点 P（相对 H） | `(0.50, -0.18, 0.15)` |
| 缸体有效长度 | `0.80 m` |

门的打开方向是绕世界 Z 轴正向旋转，0° → 95°；液压缸固定端在门右前侧，门打开时 P 点远离 B，活塞杆伸出。不是“先分别给缸体和活塞杆 K 帧，再靠视觉对齐”。

## 2. 为什么杆始终连着门

对象层级是：

```text
HingePivot (fixed at H, Z rotation 0..95 deg)
├── DoorLeaf / ribs / hinge barrels
└── DoorClevis (local P = 0.50, -0.18, 0.15; green pin)

CylinderBase (fixed at B, red pin)
CylinderAim (empty at B, TRACK_TO -> DoorClevis, TRACK_Y / UP_Z)
├── CylinderBody (local Y 0..0.80)
└── PistonRod (local origin at Y=0.80, mesh 0..1, Y scale driven)
    └── RodTip (local Y=1.0; green rod-end pin)
```

- `DoorClevis` 与门共享同一个 `HingePivot` 旋转，所以它一定跟着门走。
- `CylinderAim` 的 `TRACK_TO` 约束始终把缸体本地 +Y 指向 `DoorClevis`。
- `PistonRod` 的 `scale.y` 由 Driver 计算：`span - 0.80`，其中 `span` 是 `CylinderAim` 到 `DoorClevis` 的世界距离。
- `RodTip` 在杆的本地 Y=1.0 处，因此杆端世界位置始终等于 `B + aim_dir * (0.80 + scale.y)`，也就是 `DoorClevis`。
- 数据核对：最大连接间隙 `3e-7 m`，最大铰链漂移 `7e-8 m`，无负向伸缩帧。

## 3. 门角 → 活塞长度

门体上 P 点世界坐标：

\[
P(\theta)=H+R_z(\theta)\,P_{\text{local}}
\]

缸体固定端 B 到 P 的欧氏距离：

\[
D(\theta)=\lVert P(\theta)-B\rVert
\]

活塞杆可见伸出长度：

\[
L_{\text{rod}}(\theta)=D(\theta)-0.80
\]

所以杆长不是独立关键帧，而是由门角通过空间距离决定。完整数据：`docs/motion_data.json`、`docs/door_piston_curve.csv`。

## 4. 已导出的检查

`docs/mechanism_check.json`：

- 192 帧，24fps
- 门角：f1 = 0°，f24 = 0°，f144 = 95°，f192 = 95°
- 跨度：`2.00447 m` → `2.65483 m`
- 杆伸出：`1.20447 m` → `1.85483 m`
- 最大杆速：`0.24029 m/s`
- 连接间隙最大：`3e-7 m`
- 铰链漂移最大：`7e-8 m`
- 负向伸缩帧：0
- 单调非递减：true

注意：`duration_s = 7.958` 是最后一帧的 PTS；视频本身是 192 帧 / 24fps，即 8.0 秒。

## 5. 运行/复现

Blender：`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`（4.5.10 LTS）。

```powershell
cd G:\mywork\AI\Project\AI代码动画与3D影视制作知识库
$bl = "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"

# 1. 构建场景，保存源工程
& $bl --background --python experiments/MechanicalHingePiston01/scripts/build_hinge_piston.py

# 2. 逐帧求值门角、跨度、杆长、速度、连接误差、铰链漂移
& $bl --background experiments/MechanicalHingePiston01/blend/MechanicalHingePiston01.blend `
  --python experiments/MechanicalHingePiston01/scripts/export_motion.py

# 3. 生成 6 张检查帧
& $bl --background experiments/MechanicalHingePiston01/blend/MechanicalHingePiston01.blend `
  --python experiments/MechanicalHingePiston01/scripts/render_stills.py

# 4. 渲染 192 帧
& $bl --background experiments/MechanicalHingePiston01/blend/MechanicalHingePiston01.blend `
  --python experiments/MechanicalHingePiston01/scripts/render_anim.py

# 5. 编码 8 秒验证视频
ffmpeg -framerate 24 -start_number 1 `
  -i experiments/MechanicalHingePiston01/frames/frame_%04d.png `
  -c:v libx264 -crf 23 -preset slow -pix_fmt yuv420p -movflags +faststart `
  experiments/MechanicalHingePiston01/renders/MechanicalHingePiston01_8s.mp4
```

## 6. 交付文件

| 文件 | 内容 |
|---|---|
| `blend/MechanicalHingePiston01.blend` | 可编辑 Blender 工程 |
| `renders/MechanicalHingePiston01_8s.mp4` | 8 秒、1280×720、24fps 验证视频 |
| `renders/stills/` | 6 张检查帧 |
| `docs/contact_sheet.png` | 最终视频 6 帧接触表 |
| `docs/door_piston_curves.png` | 门角、跨度、杆速度曲线 |
| `docs/mechanism_schematic.png` | 俯视机构几何图 |
| `docs/motion_data.json` | 192 帧逐帧数据 |
| `docs/door_piston_curve.csv` | 精简 CSV |
| `docs/mechanism_check.json` | 连接/漂移/反向伸缩检查 |
| `docs/driver_setup.json` | Driver 与约束配置 |
| `docs/mechanism_notes.md` | 结构、枢轴、缸体、杆端说明 |
| `docs/constraint_driver_notes.md` | 约束/Driver 选择与限制 |
| `docs/motion_analysis.md` | 门角—杆长非线性分析 |
| `LEARNING_REPORT.md` | 本轮学习报告 |

## 7. 已知限制

- 这是**运动学**验证，不是液压动力学：没有油压、流量、负载、惯性、摩擦、泄漏、缸体屈曲。
- 缸体是一整段刚体，由 `TRACK_TO` 指向门；没有做球铰的三自由度、基座销轴的侧向摆动约束或实际轴承。
- 杆的 `scale.y` 是驱动出来的长度，不是实体活塞的碰撞体积；没有做杆/缸内壁穿模检测，只做了连接点误差检查。
- 没有做门与门框的接触、门到位冲击、液压缓冲；门角是输入 F-Curve，杆是输出。
- 摄像机固定，没有音轨；本轮不以画面美观评分。
- 机械关系的首次几何配置在门打开初段出现了 21 帧负向伸缩；把 B 点从 `(1.55,-0.55,1.35)` 移到 `(1.55,-0.95,1.35)` 后变为单调。这个修正已记录在 `LEARNING_REPORT.md`。
