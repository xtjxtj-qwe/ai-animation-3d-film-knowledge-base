# Stage35 FIX-01 · FIX-C 真实三维镜头序列报告

> 镜头来自 Stage35 已有 Three.js viewer（Chrome headless + WebGL2 real GL context）对 Stage32 真实快照的实时渲染；相机时间轴与物理时间轴分离。无新增求解器、无伪造物理帧、无地形数值插值。

## 1. 序列规格

| 项 | 值 |
|---|---|
| 帧数 / FPS / 时长 | 300 / 30 / 10.0 s |
| 分辨率 | 960×540（16:9，源序列；Remotion 内 upscale 至 1920×1080 成片） |
| 源序列 | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png` |
| 相机清单 | `outputs/wp06/cinematic_frames/camera_manifest.json`（`stage35-cinematic-camera-v1`） |
| 渲染日志 | `outputs/wp06/logs/cinematic_render.log` |
| 渲染方式 | CDP + Node 22 内置 WebSocket 驱动真实 Chrome WebGL2；逐帧 `setCamera()` 后截图，低字节帧自动重试 |

## 2. 相机关键帧表（连续相机时间轴）

| t | 相机位置 [x,y,z] | 观察目标 | FOV |
|---|---|---|---|
| 0.00 | [360, 300, 720] | [95, 22, 290] | 42° |
| 0.25 | [-60, 260, 620] | [95, 22, 290] | 40° |
| 0.50 | [150, 220, 560] | [95, 22, 290] | 38° |
| 0.75 | [470, 240, 200] | [95, 22, 290] | 42° |
| 1.00 | [180, 460, 780] | [95, 22, 290] | 46° |

镜头段与快照映射（地形只允许在真实快照间切换）：

| 帧范围 | 真实快照 | source_step | 物理时间 (s) | 镜头语言 |
|---|---|---|---|---|
| 0–49 | frame 0 | 0 | 0 | 初始地形·高位斜视建立空间 |
| 50–99 | frame 1 | 20 | 6000 | 风向展示·相机向侧面移动 |
| 100–174 | frame 3 | 60 | 18000 | 侵蚀阶段·推进至侵蚀区 |
| 175–239 | frame 5 | 100 | 30000 | 沉积阶段·绕地形移动 |
| 240–299 | frame 6 | 120 | 36000 | 结束·拉远呈现完整地形 |

真实快照帧 2、4 未在 10 s 镜头中使用（未插值、未补帧）；物理时间仅取上述 5 个真实值。

## 3. 逐帧画面有效性检测

脚本：`node scripts/wp06_cinematic_validate.mjs` → `outputs/wp06/cinematic_validation.json`。
检测对象为 **WebGL canvas 区域**（960×540 页面内 x=10..570 / y=20..520），非整个页面 UI；每帧采样 17,500 点，暖色地形像素判定 `r>90 && r>g+8 && g>b+8`，阈值 2%。

| 指标 | 结果 |
|---|---|
| 帧数 | 300 |
| 有效帧 | 300 |
| 异常帧 / 孤立闪烁帧 | 0 / 0 |
| 地形像素比例 min / mean / max | 0.21994 / 0.38764 / 0.56994 |

首轮渲染曾出现 139 个空帧（截图时机竞态，非 WebGL context lost；诊断确认 `isContextLost()=false`，`setFrame(5/6)` 单独渲染正常）。修复方式：渲染脚本在每次截图后检测 PNG 字节数，低于 70 KB 则重置相机并重试（最多 4 次）。重渲染后 300/300 有效。

## 4. 编码与 Remotion 接入

- 无损/高质量编码：`scripts/wp06_cinematic_prepare.mjs` 用 ffmpeg `libx264 -crf 14 -pix_fmt yuv420p` 从 300 张真实 PNG 生成 `visualization/remotion/public/stage35_cinematic_3d.mp4`（960×540，30 fps，300 帧，10 s）。
- 数据文件：`visualization/remotion/src/cinematic_data.json`，含逐帧相机位置/目标/FOV、镜头段、`source_step`、`physical_time_s`、快照表、视频 SHA256、源序列校验报告哈希。
- Remotion：`Lesson.tsx` 新增 CH9（帧 1050–1350，10 s），`OffthreadVideo` 播放上述真实序列；CH8 压缩至 90 帧（960–1050）；总时长 1350 帧 / 45 s。字幕同时显示镜头时间与真实快照物理时间，明确标注两者分离。
- CH9 静帧编译检查：`remotion still --frame=1200` 成功，输出 `outputs/wp06/stills/ch9_test.png`（镜头 5.00 s，frame 3 / step 60 / 物理时间 18000 s）。

## 5. 边界

- 相机运动是连续视觉时间轴，**不代表物理过程连续**；地形只在 5 个真实快照之间硬切换。
- 三维镜头不升级真实性等级；`P2_EMPIRICAL_PROCESS` 保持不变。
- Cycles 全序列渲染仍为 GAP-221（OPEN）；本轮三维镜头使用 Three.js WebGL，不宣称 Cycles 全序列完成。
