# MechanicalCamFollower01

径向凸轮—直动滚子从动件运动学研究实验。

本实验不属于成片制作，目标是把“从动件运动规律 → 节曲线 → 滚子包络工作轮廓 → 实际接触验证”这条链条走通，并留下可编辑工程、逐帧数据和实际渲染片。

## 1. 实验定位

- 机构：平面径向凸轮 + 直动滚子从动件 + 固定竖直导轨。
- 坐标：X-Z 平面；凸轮绕固定 Y 轴旋转；从动件沿世界 +Z 直线移动。
- 主运动规律：3-4-5 多项式；升程 0°–90°，高停歇 90°–150°，回程 150°–270°，低停歇 270°–360°。
- 对照：Rb=2.0 m 的轮廓/压力角/曲率对照；简谐运动规律的数值对照。
- 不包含：真实弹簧动力学、接触力求解、完整发动机、燃烧/排气、复杂外壳或电影化特效。

## 2. 参数

| 参数 | 数值 |
|---|---:|
| 基圆半径 Rb | 1.50 m |
| 滚子半径 Rr | 0.25 m |
| 最大升程 h | 1.00 m |
| 凸轮转速 | 0.5 rev/s |
| 动画长度 | 8.0 s |
| 帧率 | 24 fps |
| 帧数 | 192 |
| 渲染分辨率 | 1280×720 |
| 凸轮中心 | (0, 0, 2.0) |
| 从动件轴线 | X=0, Y=0, 沿 +Z |

一个凸轮周期 2 s；8 s 包含 4 个完整周期。采样角度步长为 `7.5°/帧`，192 帧覆盖 `0°–1432.5°`；循环播放时补上最后 7.5° 达到 1440°。

## 3. 轮廓与接触

从动件位移为 `s(θ)`。反转法中，节曲线为

\[
P(\theta)=(R_b+R_r+s(\theta))(\sin\theta,\cos\theta)
\]

工作轮廓为节曲线沿外法向的内偏置：

\[
C(\theta)=P(\theta)-R_r\,\mathbf n(\theta)
\]

`docs/cam_profile.csv` 同时保存节曲线、法向、工作轮廓与曲率半径，明确区分二者。实际 Blender 凸轮网格由 1440 个工作轮廓点闭合挤出。

接触验证不是“让滚子跟随预设曲线”：逐帧取 Blender 中 `Cam` 的实际前表面网格顶点，变换到世界坐标，求 `Roller` 中心到实际轮廓折线的最短距离，再减去 `Rr` 得到间隙。

## 4. 交付物

```
MechanicalCamFollower01/
├── README.md
├── LEARNING_REPORT.md
├── blend/
│   └── MechanicalCamFollower01.blend
├── renders/
│   ├── MechanicalCamFollower01_8s.mp4
│   └── stills/                 # 6 张实际渲染检查帧
├── docs/
│   ├── mechanism_data.csv
│   ├── cam_profile.csv
│   ├── contact_analysis.csv
│   ├── pressure_angle_analysis.csv
│   ├── ratio_comparison.csv
│   ├── law_comparison.csv
│   ├── motion_curves.png
│   ├── contact_sheet.png
│   ├── mechanism_analysis.md
│   ├── mechanism_summary.json
│   ├── video_info.txt
│   └── verification.txt
└── scripts/
    ├── cam_kinematics.py
    ├── build_cam_follower.py
    ├── export_mechanism.py
    ├── render_stills.py
    ├── render_anim.py
    ├── make_docs.py
    ├── check_contact.py
    ├── inspect_bounds.py
    └── verify_delivery.py
```

## 5. 运行方法

在实验目录下，使用 PowerShell：

```powershell
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts\build_cam_follower.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts\export_mechanism.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts\render_stills.py
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --python scripts\render_anim.py
```

编码 MP4：

```powershell
& "C:\Users\lms89\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe" `
  -y -framerate 24 -i frames\frame_%04d.png `
  -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -movflags +faststart `
  renders\MechanicalCamFollower01_8s.mp4
```

生成曲线与接触表（需要 Pillow）：

```powershell
python scripts\make_docs.py
```

完整校验：

```powershell
python scripts\verify_delivery.py
```

## 6. 已核对的关键结果

| 项目 | 结果 |
|---|---:|
| 视频 | H.264, 1280×720, 24 fps, 192 帧, 8.000 s |
| 凸轮轮廓自交 | 0 |
| A 轮廓最小曲率半径 | 1.2006 m |
| B 轮廓最小曲率半径 | 1.5983 m |
| 最大压力角（A） | 28.477° @ θ=40.25° |
| 最大压力角（B） | 23.774° @ θ=41.25° |
| 最大滚子-轮廓穿透 | 8.06×10⁻⁷ m |
| 最大滚子-轮廓分离 | 6.11×10⁻⁷ m |
| 从动件 X/Y 漂移 | 0 |
| 从动件旋转 | 0 |
| 凸轮旋转中心漂移 | 0 |
| 滚子自转 | 0（固定朝向） |

更详细的数据、逐帧表和限制说明见 `docs/mechanism_analysis.md` 与 `LEARNING_REPORT.md`。

## 7. 结论

凸轮工作轮廓确实由 3-4-5 从动件运动规律反求生成；滚子半径通过法向包络进入实体轮廓；实际网格接触误差比 0.001 m 要求小三个数量级；升程、停歇、回程、停歇在 8 秒视频中完整可见。

本轮不做真实弹簧动力学，也不把滚子自转当作接触证据。滚子保持固定朝向，接触由实际凸轮网格反验。

## 8. Git

- 分支：`learning/mechanical-cam-follower-01`
- 不修改 `main`、`knowledge-base-v1.1` 或既有实验目录。
- 基础审核提交：`8251d1a4c85f40d30c2254233a11cc77c404fea4`。
- 归档提交 SHA 与本轮变更文件数由最终交付回复报告；仓库 Git 历史保留准确记录。

## 9. 知识资产归档（2026-12-14）

本轮实验的长期学习库入口已增加到实验目录内：

- [knowledge/CAM_FOLLOWER_PRINCIPLES.md](knowledge/CAM_FOLLOWER_PRINCIPLES.md)
- [knowledge/MOTION_LAWS.md](knowledge/MOTION_LAWS.md)
- [knowledge/IMPLEMENTATION_GUIDE.md](knowledge/IMPLEMENTATION_GUIDE.md)
- [reusable/README.md](reusable/README.md) 与 `reusable/cam_motion.py`、`cam_profile.py`、`cam_validation.py`
- [reusable/examples/minimal_example.py](reusable/examples/minimal_example.py)
- [validation/VALIDATION_REPORT.md](validation/VALIDATION_REPORT.md) 与 [validation/KNOWN_LIMITATIONS.md](validation/KNOWN_LIMITATIONS.md)
- [validation/PRESSURE_ANGLE_FIX.md](validation/PRESSURE_ANGLE_FIX.md)（压力角接口修正记录）
- [validation/test_results.txt](validation/test_results.txt)（A–F 实际测试记录）

总索引中的机械实验资产入口见 `00_Overview/INDEX.md` 第 8 节。
