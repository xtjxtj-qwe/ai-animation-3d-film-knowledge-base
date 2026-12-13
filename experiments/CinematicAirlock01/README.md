# CINEMATIC AIRLOCK 01

Blender Look Development 专项实验。目标不是制作成片，而是回答一个问题：

> 在同一套几何、机位、曝光和渲染设置下，只改变灯光或只改变 PBR 材质，一个简单的机械气闸能到什么程度？哪些问题是灯光/材质能解决的，哪些不能？

本实验属于 `learning/cinematic-airlock-01` 分支，从 `learning/the-last-signal-postmortem`（父提交 `4f80b8eeb24157ca1e6cc97a3bc7ab634ac51c13`）切出。知识库基准 `knowledge-base-v1.1` 未被修改，`main` 未合并。

## 交付物

| 文件 | 说明 |
|---|---|
| `renders/A_final.png` | A Baseline：简单材质 + 均匀柔光，1920×1080 / 64 TAA |
| `renders/B_final.png` | B Lighting：沿用 A 材质，只改灯光布局/光比/阴影 |
| `renders/C_final.png` | C PBR：沿用 B 灯光，只改 PBR 材质 |
| `docs/ABC_comparison.png` | A/B/C 横向对照板（带实验条件说明） |
| `renders/CinematicAirlock01_15s.mp4` | 15 秒 / 1920×1080 / 24fps / 360 帧单镜样片（C 版本） |
| `blend/airlock_A_baseline.blend` | A 源工程 |
| `blend/airlock_B_lighting.blend` | B 源工程 |
| `blend/airlock_C_pbr.blend` | C 源工程（最终版） |
| `docs/lighting_plan.png` | B 灯光俯视布置图 |
| `docs/material_node_graphs.png` | 关键材质节点结构图（从 .blend 重建，不是 UI 截图） |
| `docs/material_nodes.json` | 从 .blend 导出的节点/链接/输入默认值（可审计） |
| `docs/detail_porthole_ABC.png` | 舷窗局部 A/B/C 对照 |
| `docs/detail_warning_ABC.png` | 警示带局部 A/B/C 对照 |
| `docs/detail_console_ABC.png` | 控制台/屏幕局部 A/B/C 对照 |
| `docs/iteration_evidence.png` | 三个迭代状态证据：黑窗 / 过亮门缝 / 最终版 |
| `docs/video_contact_sheet.png` | 15 秒样片 6 帧接触表（1/72/144/216/288/360） |
| `docs/scene_manifest.json` | 相机、灯光、材质与渲染参数清单 |
| `docs/camera_parameters.json` | 镜头/机位/DOF/运动参数 |
| `docs/image_stats.json` | 三张成片的亮度/分位/饱和/近黑像素统计 |
| `docs/render_timing.txt` | 实测渲染时间与体积雾性能对比 |
| `LEARNING_REPORT.md` | 学习记录、A/B/C 差异、有效/无效参数、GAP、限制 |

## A/B/C 的隔离方式

- **同一场景、同一几何、同一机位、同一曝光、同一渲染设置。**
- A：`A_*` 简单 Principled 材质；两盏大面积柔光（700 W / 260 W），关闭阴影，World 0.40。
- B：保留 A 材质；只换成动机布光：冷主光 800 W、冷补光 360 W、前补光 110 W、右轮廓光 320 W、两盏顶部实用灯 160 W/120 W、舷窗暖光 45 W、门缝/状态小灯；World 0.06。
- C：保留 B 灯光；把 A 材质替换为程序化 PBR：漆面钢、裸金属、深色金属、橡胶、混凝土、黄黑警示、玻璃、自发光、屏幕。

B 只改灯光，C 只改材质。没有同时改两个变量；几何/机位/曝光在三版中一致。少量“修 bug”式几何调整（舷窗外环由实心圆柱改 torus、去掉穿过窗口的竖肋、屏幕改为薄发光面）在三版中同时生效，并在报告中单独说明，不计入 B/C 的实验变量。

## 技术参数

- Blender 4.5.10 LTS，EEVEE Next。
- 1920×1080，24 fps，360 帧（15 s）。
- 静帧 64 TAA；动画 16 TAA。
- AgX，Look `AgX - Medium High Contrast`，Exposure 0。
- 相机 35 mm，sensor 36 mm，f/2.8，6 叶片；起点 `(1.35, -9.00, 1.55)`，终点 `(1.25, -8.60, 1.62)`，Track To `(0.55, -0.15, 1.98)`。
- 输出 PNG RGB 8-bit；compositor 仅一个轻微 Fog Glow Glare（threshold 1.0, size 7, mix −0.82）。

## 复现

Windows PowerShell，仓库根目录执行。Blender 路径按本机安装调整。

```powershell
$bl = "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe"

# 1. 从空场景重建 A/B/C 三个 .blend 和 manifest
& $bl --background --factory-startup --python experiments/CinematicAirlock01/scripts/build_airlock.py

# 2. 渲染三张最终静帧（100% / 64 samples）
& $bl --background --python experiments/CinematicAirlock01/scripts/render_still.py -- 100 64 final A
& $bl --background --python experiments/CinematicAirlock01/scripts/render_still.py -- 100 64 final B
& $bl --background --python experiments/CinematicAirlock01/scripts/render_still.py -- 100 64 final C

# 3. 渲染 360 帧（C 版本，16 samples）
& $bl --background --python experiments/CinematicAirlock01/scripts/render_anim.py

# 4. 编码 15 秒 MP4
ffmpeg -framerate 24 -start_number 1 -i experiments/CinematicAirlock01/frames/frame_%04d.png `
  -c:v libx264 -pix_fmt yuv420p -crf 27 -movflags +faststart `
  experiments/CinematicAirlock01/renders/CinematicAirlock01_15s.mp4
```

仓库交付 MP4 使用 CRF 27 控制体积；本地归档可用 CRF 18 重编。`frames/` 未提交，但可由 `render_anim.py` 重建。

可选：重新生成对照板/灯光图/节点图/统计（需要 Python 3 + Pillow + numpy）：

```powershell
python experiments/CinematicAirlock01/scripts/make_docs.py
```

材质节点精确导出（Blender 4.5）：

```powershell
& $bl --background --python experiments/CinematicAirlock01/scripts/dump_materials.py
```

## 运行与硬件

- GPU：NVIDIA GTX 1060 6 GB；CPU i7-7700；32 GB RAM。
- EEVEE Next 后台渲染可用；1080p / 64 TAA 静帧约 13 s，1080p / 16 TAA 动画约 2.7–3.4 s/帧。
- 带 World Volume Scatter（0.004）时，960×540 / 24 TAA 从约 4 s 涨到 68 s，因此本轮不做体积雾。

## 已知限制

- 这不是 photoreal 成片。C 版本是“可信的风格化科幻 look”，不是电影最终品质。
- 舷窗仍偏“背光圆盘”，缺少窗内结构/视差；这是本轮最大的未解决问题。
- 墙面/地面仍偏干净，缺少接触污渍、边缘磨损和真正的表面叙事。
- C 有约 11.5% 像素 luma < 5（主要在顶棚和门体凹槽），按 `QC-002` TH-012 的 p5≥13 不通过；本轮声明为低 key 风格，但承认暗部细节不足。
- 15 秒样片只有 0.40 m 的极轻推镜（Bezier ease-in/out），没有机械开合动作；它验证的是画面稳定性，不是运动设计。
- MP4 附一段极低音量的占位工业 hum（55/110 Hz + 低通噪声），只用于让样片可观看，不是声音设计交付。
- 材质节点图是按 .blend 节点树重绘的结构图，不是 Blender UI 截图（headless 模式无法可靠截 UI）。

## 纪律

- 不制作人物模型；不制作完整故事片。
- A/B/C 完成后停止，不为了“更好看”无限堆灯/堆细节。
- 不修改 `knowledge-base-v1.1`；不合并 `main`。
- 所有实验文件在 `experiments/CinematicAirlock01/`，没有仓库外的第二套项目目录。
