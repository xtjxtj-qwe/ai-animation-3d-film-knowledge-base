# MECHANICAL MOTION 01 — Airlock Dynamic Test

10 秒、1920×1080、24fps、240 帧的单镜机械气闸动态测试。

本轮目标不是做“漂亮成片”，而是验证一套可复用的机械动画方法：**父子层级 + 枢轴 + 约束 + F-Curve 时序 + 错帧 + 真实摄影机平移**。场景直接复用 `CinematicAirlock01` 的 C 版本，不重做模型。

## 1. 交付文件

| 文件 | 内容 |
|---|---|
| `blend/airlock_C_mechanical.blend` | 从上一轮复制、尚未动画的 C 版本源场景 |
| `blend/airlock_C_mechanical_animated.blend` | 本轮可编辑动画工程（240 帧，含控制空物体、约束、drivers） |
| `renders/MechanicalMotion01_10s.mp4` | 最终 10 秒 / 1080p / 24fps / 240 帧 MP4 |
| `renders/stills/` | 6 张关键帧半分辨率检查图 |
| `docs/motion_curves.png` | 门角/锁毂/辐条/摄影机/灯光曲线总览 |
| `docs/motion_curves_data.json` | 每 2 帧采样一次的实际求值数据 |
| `docs/fcurves.json` | DoorPivot / LockRotor / CameraRig / CameraTarget 的原始关键帧、插值与手柄类型 |
| `docs/motion_data.json` | 18 个关键时刻的求值快照（含 spoke 半径/scale、灯光） |
| `docs/contact_sheet.png` | 最终 MP4 的 6 帧接触表 |
| `docs/motion_energy.png` | 最终 1080p 帧序列的逐帧差能量图（实际运动证据） |
| `docs/motion_energy.json` | 239 个帧间差的 mean abs diff / changed pixel % |
| `docs/render_timing.txt` | 实际 240 帧渲染墙钟时间与设置 |
| `docs/audio_events.png` | 音频波形与事件帧对齐图 |
| `docs/mechanical_motion_audio.wav` | 与动作帧对齐的程序化占位音轨 |
| `docs/mechanism_notes.md` | 机械结构、枢轴、约束、错帧说明 |
| `docs/camera_notes.md` | 摄影机路径、视差、DOF 说明 |
| `docs/keyframes_and_curves.md` | 门/锁毂/辐条/锁销/相机关键帧表 |
| `docs/audio_sync.md` | 音频事件与画面帧的对应表 |
| `LEARNING_REPORT.md` | 本轮学习报告：有效/无效技术、限制、下一轮方向 |

## 2. 复现

Blender 路径：`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`（4.5.10 LTS）。

```powershell
cd G:\mywork\AI\Project\AI代码动画与3D影视制作知识库

$bl = "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"

# 1. 从 C 版本构建机械动画工程
& $bl --background experiments/MechanicalMotion01/blend/airlock_C_mechanical.blend `
  --python experiments/MechanicalMotion01/scripts/animate_airlock.py

# 2. 导出逐帧求值数据与 F-Curve 关键帧
& $bl --background experiments/MechanicalMotion01/blend/airlock_C_mechanical_animated.blend `
  --python experiments/MechanicalMotion01/scripts/export_motion.py

# 3. 渲染 240 帧（EEVEE Next / 16 TAA / 1080p / motion blur 0.45）
& $bl --background experiments/MechanicalMotion01/blend/airlock_C_mechanical_animated.blend `
  --python experiments/MechanicalMotion01/scripts/render_anim.py

# 4. 生成音轨
python experiments/MechanicalMotion01/scripts/make_audio.py

# 5. 编码 MP4（仓库交付用 CRF 27）
ffmpeg -framerate 24 -start_number 1 `
  -i experiments/MechanicalMotion01/frames/frame_%04d.png `
  -i experiments/MechanicalMotion01/docs/mechanical_motion_audio.wav `
  -c:v libx264 -crf 27 -preset slow -pix_fmt yuv420p `
  -c:a aac -b:a 192k -shortest -movflags +faststart `
  experiments/MechanicalMotion01/renders/MechanicalMotion01_10s.mp4
```

## 3. 场景来源与边界

- 来源：`experiments/CinematicAirlock01/blend/airlock_C_pbr.blend`。
- 复制到本实验目录后修改；**上一轮 CinematicAirlock01 未改动**。
- 没有人物模型；没有重做整套气闸；只补充了门枢轴、锁毂/辐条层级、锁销动画、门后小室和内部冷光。
- 分支从 `learning/cinematic-airlock-01` 的 `5fc5c63` 切出，不改 `main` / `knowledge-base-v1.1`。

## 4. 技术基线

- Blender 4.5.10 LTS，EEVEE Next。
- 1920×1080，24fps，帧 1–240（10.0 秒）。
- 16 TAA；motion blur 0.45；AgX Medium High Contrast；Exposure 0。
- 相机 35mm，sensor 36mm，f/2.8；DOF 聚焦 `CameraTarget`。
- Camera 使用原有 `Track To` 约束；`CameraRig` 空物体承担平移，镜头焦距不变。
- 门枢轴 `DoorPivot` 有 `LIMIT_ROTATION`（Z 轴 -92°–0°）。
- `B_Beacon` / `B_StatusGreen` 的能量由 `CTRL_Beacon` / `CTRL_Status` 自定义属性驱动。

## 5. 已知限制

- 锁销太小且位于画面边缘，收回动作可读性弱；主要可读的“解锁”来自 4 根辐条的旋转与收缩。
- 门是“整组绕枢轴旋转”，没有真实铰链、液压杆 IK 或接触约束；重量感主要来自时序与过冲，不是物理模拟。
- 门后小室是简化盒体，内部细节不足以支撑长镜头；本轮只验证“开门后有深度可看”。
- 音轨是程序化占位，用于检查动作/灯光/声音的基本同步，不是声音设计交付。
- 本轮只渲染一个动态版本，没有做 A/B 时序对照；因此不能把“某个参数一定更好”写成结论。
- `frames/` 是本地未提交的 PNG 序列，可由 `render_anim.py` 重建；MP4 已提交。
