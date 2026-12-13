# MECHANICAL FOUR-BAR 01

独立学习实验：验证平面四杆机构（曲柄摇杆）的闭环几何、传动角、死点附近运动和 Blender 中的可靠实现方式。

- 分支：`learning/mechanical-four-bar-01`
- 机构：Ground AD / Crank AB / Coupler BC / Rocker CD
- 几何：A=(0,0)，D=(4,0)，AB=1.5，BC=3.1，CD=2.6，AD=4.0（X-Z 平面，单位 m）
- 动画：192 帧 / 24fps / 8.000 秒；输入曲柄 0°→720°，共 2 周
- 机构条件：最短杆 AB=1.5 与最长杆 AD=4.0 相邻；`1.5+4.0=5.5 < 3.1+2.6=5.7`，满足 Grashof，AB 可整周旋转
- 渲染：Blender 4.5.10 LTS，EEVEE Next，1280×720，32 TAA samples
- 相机：正交侧视，固定机位；不通过相机运动掩盖机构问题

## 1. 实验目标

不是做产品级机械设计，也不是做电影化场景，而是验证：

1. 四根杆件在运动中保持固定长度；
2. A/B/C/D 四个铰接点始终闭合；
3. 曲柄整周旋转时，摇杆产生清楚的往复摆动；
4. C 点圆交点求解不发生装配分支跳变；
5. 记录传动角、死点附近输出速度、闭环误差和摇杆角速度。

## 2. 闭环求解

曲柄角 θ 给定时：

\[
B=A+R_z(\theta)\,[AB,0]
\]

C 点是两个圆的交点：

\[
\lVert C-B\rVert=BC,\qquad \lVert C-D\rVert=CD
\]

先求 B→D 方向上的投影点 M，再用圆交点的半弦高 h 得到 C：

\[
M=B+a\,\frac{D-B}{\lVert D-B\rVert}
\]

\[
C=M+s\,h\,n,\qquad n=\frac{(-(D_z-B_z),D_x-B_x)}{\lVert D-B\rVert}
\]

其中 `s=+1` 是固定的装配分支，`h` 是半弦高。θ=0 时，`+1` 分支把 C 放在有向线 B→D 的左侧（上方）；整个周期不切换到 `-1`。`docs/mechanism_analysis.md` 记录分支选择与死点分析。

## 3. 杆件和铰接关系

四根杆件都是刚体网格，网格局部 X 从 0 到对应杆长；没有缩放关键帧。

| 对象 | 局部原点 | 长度 | 运动 |
|---|---|---:|---|
| `Ground_AD` | A | 4.0 | 固定 |
| `Crank_AB` | A | 1.5 | 绕 A 旋转 |
| `Coupler_BC` | B | 3.1 | 平移到 B，并旋转到 B→C 方向 |
| `Rocker_CD` | D | 2.6 | 绕 D 旋转 |

- `Joint_A`、`Joint_D` 固定在机架上。
- `Joint_B` 是 `Crank_AB` 的子级，位于曲柄局部 X=1.5。
- `Joint_C` 是 `Coupler_BC` 的子级，位于连杆局部 X=3.1。
- 因此 B/C 销不需要各自独立 K 帧；它们随所属杆件运动。
- `Ground_AD` 在 Y 方向偏移 0.15 m，仅用于避免与运动杆件的视觉重叠；运动学仍在 X-Z 平面求解，杆长和铰点坐标不受影响。

## 4. 数据与检查

当前 `docs/mechanism_check.json` 的实测结果：

| 检查 | 结果 |
|---|---:|
| 帧数 | 192 |
| 输入范围 | 0° → 720.00002°（2 周） |
| 输出摇杆范围 | 94.412934° → 166.202188° |
| 输出摆幅 | 71.789254° |
| 最大杆长误差 | 3.359880e-7 m |
| 最大闭环误差 / 铰点间隙 | 7.633119e-7 m |
| 固定铰点漂移 | 2.384186e-8 m |
| 最大摇杆角速度 | 63.882372°/s |
| 最大单帧输出变化 | 2.665476° |
| 分支跳变 | 0 |
| 杆件缩放偏差 | 0.0 |
| 传动角原始范围 | 51.112625° → 149.422464° |
| 传动角有效锐角范围 | 30.577536° → 89.955443° |

闭环误差阈值目标为 `0.001 m`；实测最大 `7.63e-7 m`，低于阈值三个数量级。误差来源是 Blender 网格/对象矩阵的 float32 精度以及逐帧变换求值，不是求解公式失败。

## 5. 运行/复现

Blender：`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`（4.5.10 LTS）。

```powershell
cd G:\mywork\AI\Project\AI代码动画与3D影视制作知识库
$bl = "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"

# 1. 构建场景并写入 192 帧关键帧
& $bl --background --python experiments/MechanicalFourBar01/scripts/build_fourbar.py

# 2. 逐帧读取实际对象变换，导出 CSV/闭合检查
& $bl --background experiments/MechanicalFourBar01/blend/MechanicalFourBar01.blend `
  --python experiments/MechanicalFourBar01/scripts/export_mechanism.py

# 3. 渲染 6 张检查静帧
& $bl --background experiments/MechanicalFourBar01/blend/MechanicalFourBar01.blend `
  --python experiments/MechanicalFourBar01/scripts/render_stills.py

# 4. 渲染 192 帧动画
& $bl --background experiments/MechanicalFourBar01/blend/MechanicalFourBar01.blend `
  --python experiments/MechanicalFourBar01/scripts/render_anim.py

# 5. 编码 8 秒验证视频
ffmpeg -y -framerate 24 -start_number 1 `
  -i experiments/MechanicalFourBar01/frames/frame_%04d.png `
  -c:v libx264 -crf 18 -preset slow -pix_fmt yuv420p -movflags +faststart `
  experiments/MechanicalFourBar01/renders/MechanicalFourBar01_8s.mp4

# 6. 生成曲线和接触表
python experiments/MechanicalFourBar01/scripts/make_docs.py
```

`frames/`、渲染日志和 `.blend1` 是本地中间文件，不提交。

## 6. 交付文件

| 文件 | 内容 |
|---|---|
| `blend/MechanicalFourBar01.blend` | 可编辑 Blender 工程 |
| `renders/MechanicalFourBar01_8s.mp4` | 8 秒、1280×720、24fps 验证视频 |
| `renders/stills/` | 6 张检查帧 |
| `docs/mechanism_data.csv` | 192 帧逐帧数据 |
| `docs/mechanism_analysis.md` | 传动角、死点、闭环误差分析 |
| `docs/motion_curves.png` | 输入/输出、传动角、摇杆角速度、闭环误差曲线 |
| `docs/contact_sheet.png` | 最终视频 6 帧接触表 |
| `docs/mechanism_check.json` | 自动检查统计 |
| `docs/ffprobe.txt` | 视频编码与时长核验 |
| `scripts/` | 求解、构建、导出、渲染、文档脚本 |

## 7. 已知限制

- 这是运动学验证，不是动力学：没有质量、惯性、摩擦、间隙、弹性变形、驱动力矩和轴承载荷。
- 杆件是刚性矩形代理，不做真实截面、倒角、轴承孔和装配公差；铰点用圆柱销表示。
- 地面杆在 Y 方向偏移 0.15 m 只是视觉分层；不是严格共面的物理装配。
- 相机固定、正交、无声；不能用来评价电影化画面质量。
- 本轮只验证一个固定装配分支；未实现自动选择最近分支，也未做全周多分支切换。
- 没有做杆件之间的 mesh 级 BVH 碰撞检测；只检查铰点闭合、杆长和视觉帧。
