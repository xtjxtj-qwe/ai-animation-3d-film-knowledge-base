# MECHANICAL SLIDER CRANK 01

## 实验定位

这是 `ai-animation-3d-film-knowledge-base` 仓库中的独立 Blender 机械运动学学习实验。目标不是制作正式影片，而是验证：

- 曲柄连续旋转如何通过刚性连杆转化为滑块的直线往复运动；
- 连杆长度约束如何决定滑块位置；
- 上止点 / 下止点附近的速度与加速度变化；
- 不同连杆长度（L = 3.0 m 与 L = 2.0 m）对运动规律的影响；
- Blender 中用“几何求解 + 烘焙关键帧 + 铰接标记”实现平面机构的方法与局限。

## 机构与参数

| 参数 | 数值 |
|---|---|
| 曲柄半径 r | 1.0 m |
| 连杆长度 L（主实验） | 3.0 m |
| 连杆长度（对照） | 2.0 m |
| 曲柄转速 | 1 rev/s（24 帧 / 转） |
| 曲柄中心 A | 世界坐标 (0, 0, 2.40) |
| 滑块导轨 | 水平 X 轴，z = 2.40；滑块只沿 X 平移，不旋转 |
| 动画长度 | 192 帧 @ 24 fps，视频 8.000 s |
| 角度采样 | 帧 1–192：0°–2865°；循环回帧 1 补足最后 15°，形成 8 个完整转圈 |
| 渲染 | 1280×720，EEVEE Next，32 samples |

机构为**共线曲柄滑块**：

\[
A=(0,0),\quad B=(r\cos\theta,\ r\sin\theta),\quad C=(x,0)
\]

连杆长度约束：

\[
(x-r\cos\theta)^2+(r\sin\theta)^2=L^2
\]

固定选择 `+sqrt` 分支：

\[
x=r\cos\theta+\sqrt{L^2-r^2\sin^2\theta}
\]

主实验始终满足 \(L>r\)，根号内非负；滑块不会跳到曲柄另一侧。

## 运行方式

在仓库根目录执行（Blender 4.5.10 LTS）：

```powershell
blender --background --python experiments/MechanicalSliderCrank01/scripts/build_slider_crank.py
blender --background experiments/MechanicalSliderCrank01/blend/MechanicalSliderCrank01.blend --python experiments/MechanicalSliderCrank01/scripts/export_mechanism.py
blender --background experiments/MechanicalSliderCrank01/blend/MechanicalSliderCrank01.blend --python experiments/MechanicalSliderCrank01/scripts/render_stills.py
blender --background experiments/MechanicalSliderCrank01/blend/MechanicalSliderCrank01.blend --python experiments/MechanicalSliderCrank01/scripts/render_anim.py
python experiments/MechanicalSliderCrank01/scripts/make_docs.py
```

然后用 ffmpeg 将 `frames/frame_%04d.png` 编码为 `renders/MechanicalSliderCrank01_8s.mp4`。仓库只保留最终视频和六张检查静帧；192 张中间帧不提交。

## 关键实现

- `scripts/slider_kinematics.py`：纯 Python 闭式运动学，输出 B/C、杆长、连杆角、滑块位移、解析速度和加速度。
- `scripts/build_slider_crank.py`：建立刚性曲柄、刚性连杆、滑块、固定导轨、铰接销和固定侧视相机；逐帧写入 Blender 关键帧。
- `scripts/export_mechanism.py`：从 Blender 求值后的 **object matrices** 读取真实 B/C 坐标、实际杆长、连杆端点闭合误差和滑块约束误差，不依赖关键帧参数“看起来对”。
- 曲柄旋转：`Crank_AB` 绕 A 旋转，`rotation_euler.y = -theta`。
- 连杆：`ConnectingRod_BC` 以 B 为原点、长度固定为 L，旋转角由 B→C 的实际方向决定。
- 滑块：`Slider_C` 只改变 X 位置，Y/Z 固定，rotation 固定为 0。
- 铰接：`Joint_B` 作为曲柄子物体，`Joint_C` 作为滑块子物体；连杆两端分别与两个销轴中心对齐。
- 渲染层序：连杆相对曲柄有 **0.0001 m** 的 Y 向层序偏置，仅用于避免共线时 z-fighting；平面闭合误差仍小于 0.001 m。

## 交付清单

| 路径 | 内容 |
|---|---|
| `README.md` | 本文件：目标、参数、运行方式 |
| `LEARNING_REPORT.md` | 学习结论、成功与失败方案、10 个必答问题 |
| `blend/MechanicalSliderCrank01.blend` | 可编辑 Blender 工程 |
| `renders/MechanicalSliderCrank01_8s.mp4` | 8.000 s，1280×720，24 fps，192 帧 |
| `renders/stills/` | 6 张实际渲染检查帧 |
| `docs/mechanism_data.csv` | 192 帧逐帧数据 |
| `docs/mechanism_analysis.md` | 止点、速度、加速度、杆长比分析 |
| `docs/motion_curves.png` | 位移、连杆角、速度、加速度曲线 |
| `docs/ratio_comparison.csv` | L = 3.0 m 与 L = 2.0 m 对照数据 |
| `docs/contact_sheet.png` | 6 帧接触表 |
| `docs/mechanism_summary.json` | 误差与极值汇总 |
| `scripts/` | 求解、构建、导出、渲染和文档脚本 |

## 验收快照

- 曲柄连续完整旋转；曲柄中心误差最大 `9.54e-8 m`。
- 曲柄长度固定；最大误差 `1.38e-7 m`。
- 连杆长度固定；最大误差 `2.89e-7 m`。
- 连杆两端闭合误差（3D 端点）最大 `1.00e-4 m`；其中包含 0.0001 m 的渲染层序偏置。
- 滑块横向漂移 `0 m`，滑块旋转 `0 rad`，导轨 Z 偏移最大 `9.54e-8 m`。
- 位移范围 `2.000–4.000 m`，行程 `2.000 m`；上止点 θ=0° 附近，下止点 θ=180° 附近。
- 闭环分支固定为 `+sqrt`，192 帧无装配分支跳变。

## 边界

本实验只验证平面几何运动学，不包含质量、惯性力、摩擦、轴承间隙、碰撞、润滑、液压/气动执行器或真实发动机结构。视频是技术验证片，不是产品渲染，也不是电影镜头。
