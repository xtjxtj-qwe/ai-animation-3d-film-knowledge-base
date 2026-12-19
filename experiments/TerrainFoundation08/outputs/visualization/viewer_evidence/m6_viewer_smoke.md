# M6 Three.js 动态场景烟测报告（自动生成）

- 时间：2026-12-19T08:26:44.600Z
- 数据：/outputs/visualization/m6_demo_visualization.json（60 帧真实求解器输出）
- 结果：20 PASS / 0 FAIL
- 浏览器：C:\Program Files\Google\Chrome\Application\chrome.exe

| 检查项 | 结果 | 详情 |
|---|---|---|
| 页面加载 60 帧真实数据 | PASS | `{"status":"已加载 60 帧真实数据 · t=200.0 s → 3.33 h · 物理/动画分离"}` |
| truth_label 保持 P2 | PASS | — |
| 无页面/控制台错误 | PASS | `{"consoleErrors":[]}` |
| setFrame(29) 返回原始帧一致 | PASS | `{"physical_time_s":6000,"H_center":89.96685014131705}` |
| HUD 数值来自当前帧 | PASS | `{"hmax":"90.378 m","vol":"352027.1 m³","frame":"30/60"}` |
| 播放推进帧 | PASS | `{"playedFrame":4}` |
| 暂停后帧号稳定 | PASS | `{"pausedA":30,"pausedB":30}` |
| 时间轴拖动定位到指定帧 | PASS | — |
| 倍速控件生效 | PASS | — |
| 垂直夸张显式显示 | PASS | — |
| 冰流通道可关闭/恢复 | PASS | `{"before":26,"off":0,"on":26}` |
| 重建场景无运行时错误 | PASS | — |
| 左键拖动旋转相机 | PASS | `{"cam0":[-25,2962.200378521362,7986.739649204961],"camRot":[-2569.656356856305,4508.13431543082,6971.117030297689]}` |
| 滚轮缩放相机 | PASS | — |
| 重置视角恢复初始相机 | PASS | `{"camReset":[-25,2962.200378521362,7986.739649204961]}` |
| 第 1 帧画布非空 | PASS | `{"width":1100,"height":900,"nonBackgroundRatio":0.12152323232323232}` |
| 第 30 帧画布非空 | PASS | `{"width":1100,"height":900,"nonBackgroundRatio":0.12133030303030302}` |
| 第 60 帧画布非空 | PASS | `{"width":1100,"height":900,"nonBackgroundRatio":0.12083737373737374}` |
| 帧步进 MP4 生成 | PASS | `{"status":0,"size":201026,"retries":0,"stderrTail":"p: 53% 34% 12%  1%\r\n[libx264 @ 000001c1b49d8380] Weighted P-Frames: Y:0.0% UV:0.0%\r\n[libx264 @ 000001c1b49d8380] ref P L0: 66.3%  4.7% 19.3%  9.8%\r\n[libx264 @ 000001c1b49d8380] ref B L0: 76.4% 18.7%  4.9%\r\n[libx264 @ 000001c1b49d8380] ref B L1: 90.0% 10.0%\r\n[libx264 @ 000001c1b49d8380] kb/s:796.46\r\n"}` |
| 烟测结束仍无运行时错误 | PASS | `{"consoleErrors":[]}` |

## 证据

- `viewer_evidence/frame_000.png`、`frame_029.png`、`frame_059.png`：真实帧页面截图。
- `viewer_evidence/canvas_*.png`：仅画布截图，用于非空像素检查。
- `viewer_evidence/m6_demo_frame_step.mp4`：30 个真实帧按 15 fps 帧步进合成；**非实时录屏**，仅作动态一致性证据。

> 视觉场景仍为 P2 教学近似；垂直夸张 ×8 仅用于显示，原始数值未修改。
