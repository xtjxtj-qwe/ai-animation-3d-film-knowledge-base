# 视觉评审与渲染记录（VISUAL_REVIEW）

- 日期：2026-12-15。
- 场景：`src/scenes/geneva_feeder_workpiece.html`（Geneva + Feeder + Dynamic Workpiece）。
- 产物：
  - 视频 `../renders/physics_interaction_6s.mp4`
  - 联系表 `../renders/contact_sheet.png`
  - 关键帧 `../renders/keyframes/f020_overview.png`、`f036_contact_start.png`、`f042_pushing.png`、`f047_workpiece_separating.png`、`f064_after_push.png`、`f124_overview.png`
- 渲染日志：`../logs/render_ffmpeg.log`；逐帧轨迹：`../validation/video_frame_trace.json`。

## 1. 技术参数（ffprobe 实测）

| 项 | 值 |
|---|---|
| 分辨率 | 1280×720 |
| 帧率 | 24/1 fps |
| 帧数 | 144 |
| 时长 | 6.000000 s |
| 编码 | H.264（yuv420p，+faststart） |
| 文件大小 | 187915 B（约 184 KB） |

## 2. 镜头设计

- 0–32：总览，覆盖首次 Geneva 分度窗（0–14）与送料接近。
- 33–50：接触特写，对应几何接触窗约 f34–46，推头接触并推动工件。
- 51–60：工件特写，表现脱离与摩擦减速后静止。
- 61–143：回到总览，覆盖后续分度窗 58–72、116–129 与推头退回/再循环。

画面中机构运动来自真实数据（非摄像机运动伪造）：Geneva 轮/销由 `GENEVA_DATA` 驱动，推头由 Stage13 桥驱动并作为 kinematic 物理体，工件位移/速度来自 Rapier。HUD 显示帧、数据索引（offset 29）、工件 x/速度、signed gap 与 INDEXING/DWELL。

## 3. 评审中发现并修复的问题

- **俯视相机退化**：`camera.up=(0,0,1)` 与俯视视线平行导致 lookAt 不稳定；top 视角改用 `(0,1,0)` 作屏幕向上。
- **日内瓦轮朝向/自旋错误**：圆柱几何 X 转 90° 与逐帧绕 Z 自旋写在同一 Euler，导致自转轴随角度倾斜、槽不随轮转。改为 `wheelSpin` 父组（位置+Z 自旋）+ 子 Mesh（几何轴向修正），槽挂入自旋组；修复后俯视呈水平四槽轮，f8 分度期销入槽、轮转动正确。

## 4. 已知视觉限制（不做无限返工，记 GAP）

- 几何为教学级简化盒/柱，材质与灯光朴素；特写构图在 f42 推头占比偏大，后续可优化机位（GAP-084/GAP-062）。
- 工件首次推送后停在台面，未实现入分度槽/随转盘携带与交接（与 Stage13 GAP-068 同源，GAP-084）。
- HUD 可读性、镜头剪辑节奏未经观众测试（沿用 GAP-064/075）。
- 无音轨、无运动模糊；本阶段目标是物理交互验证而非成片包装。

## 5. 官方 HyperFrames Render 状态

**NOT_ATTEMPTED / BLOCKED（不得标记为通过）。**

- Stage14 是独立实验目录，E 场景尚未接入 Stage13 的官方 HyperFrames 打包/`assemble_official_project.py` 与 video-state 钉版流程，因此未产生官方 Render 日志与产物。
- 本次 MP4 由 `tests/capture_scene.mjs` 驱动本机 HeadlessChrome 经 CDP 逐帧 `seekFrame` 截图（每帧确定性重放），再用 ffmpeg 合成，属于任务书允许的**独立逐帧辅助验证渲染**，不是官方 HyperFrames Render，也未冒充。
- 本机官方渲染已知环境问题见根 GAP-061（内置 chrome-headless-shell 崩溃、需系统 Chrome 与 `--no-browser-gpu`）。若后续要求官方产物，应单独接入并保留完整 CLI 日志、ffprobe 与 manifest 校验。

## 6. 复现

```powershell
node tests/capture_scene.mjs --mode=keyframes   # 6 张关键帧
node tests/capture_scene.mjs --mode=video       # 144 帧到 renders/frames（中间帧不入库）
ffmpeg -y -framerate 24 -i renders/frames/frame_%04d.png `
  -c:v libx264 -crf 20 -pix_fmt yuv420p renders/physics_interaction_6s.mp4
ffmpeg -y -i renders/physics_interaction_6s.mp4 -vf "fps=1,scale=426:-1,tile=3x2" `
  -frames:v 1 renders/contact_sheet.png
```
