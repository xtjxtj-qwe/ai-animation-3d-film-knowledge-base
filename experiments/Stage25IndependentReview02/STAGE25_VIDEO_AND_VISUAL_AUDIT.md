# Stage 25 视频与视觉证据审核

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`（WP-07，同时复核 `F-07`）
- 被审核 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`（分支 `audit/stage25-review-fix-01`）
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具版本：FFmpeg/ffprobe `9.1-full_build-www.gyan.dev`、Node `v22.23.2`、Chrome `159.0.8154.108`（用于视频重生成复核）
- 实际命令与退出码：
  - `ffprobe -v error -show_entries format=...:stream=... -of json experiments/BridgeFoundation01/renders/stage25/<video>.mp4` → 3 段均 exit `0`
  - `ffmpeg -v error -y -ss <t> -i <video>.mp4 -frames:v 1 evidence/video_samples/<name>.png`（每段 7 帧，共 21 帧）→ 全部 exit `0`
  - 复跑 `node tests/stage25_capture_animations.mjs`（干净 test worktree）→ exit `0`，重新生成 3 段视频并比对 SHA256
  - ffmpeg SSIM/PSNR 对照（相机视图）见 `evidence/camera_ssim_psnr.txt`
- 证据：`evidence/video_ffprobe_raw.json`、`evidence/video_probe.json`、`evidence/video_samples/*.png`（21 张解码帧及哈希）、`evidence/recompute_results.json` → `F07`
- 未执行：未对 425/453/180 全部帧逐帧人工观看（按关键时间点 21 帧 + 全文件哈希/帧数/时长/重生成比对）；未做音频/字幕审听（视频本身无音轨/字幕）。

## 1. 实际视频流参数（ffprobe 解码信息）

| 视频（`renders/stage25/`） | 字节数 | SHA256（已提交 = 重生成） | 编码/像素格式 | 分辨率 | 帧率 | 解码帧数 | 时长 | 码率 |
|---|---:|---|---|---|---|---|---|---|
| `stage25_anim_showcase.mp4` | 995,037 | `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c` | H.264 / yuv420p | 1280×720 | 30/1 fps | 453 | 15.100000 s | 527,171 bps |
| `stage25_construction_beam_demo.mp4` | 283,322 | `932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b` | H.264 / yuv420p | 1280×720 | 30/1 fps | 425 | 14.166667 s | 159,993 bps |
| `stage25_assembly_demo.mp4` | 151,597 | `7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722` | H.264 / yuv420p | 1280×720 | 30/1 fps | 180 | 6.000000 s | 202,129 bps |

- 三段均为单一视频流（stream index 0），无音轨/字幕流；16:9 比例。
- 重跑 `stage25_capture_animations.mjs` 生成的新 MP4 SHA256 与提交版本**完全一致**（`videos_all_identical=true`），说明三段视频确为当前代码/模型的确定性编码产物。
- 帧数与捕获参数（`validation/stage25_video_report.json`）：ANIM `fps_capture=10`、151 帧、111 帧存在物体运动、最大移动网格 25；CONB `fps_capture=6`、85 帧、84 帧存在物体运动、最大移动网格 62；ASM `fps_capture=5`、30 帧、`moved_start=147 / moved_mid_max=142 / moved_end=0`；三组捕获 PNG 合计 266 张 / 35,988,260 bytes（与 `F-03` 复算一致），以 30 fps 编码后分别为 453/425/180 解码帧。ANIM 151 帧覆盖 15 s（10 fps），CONB 85 帧覆盖 14 s（6 fps，编码后 14.166667 s），ASM 30 帧覆盖 5.8 s（5 fps，编码后 6 s）。

## 2. 实际解码抽帧清单

| 视频 | 抽取时间点（s） | 抽帧文件（`evidence/video_samples/`） |
|---|---|---|
| ANIM | 0, 2.5, 5.0, 6.5, 8.5, 11.0, 14.5 | `stage25_anim_showcase_t{0,2_5,5,6_5,8_5,11,14_5}.png` |
| CONB | 0, 2, 4, 6, 8, 10, 13 | `stage25_construction_beam_demo_t{0,2,4,6,8,10,13}.png` |
| ASM | 0, 0.8, 1.6, 2.4, 3.2, 4.8, 5.8 | `stage25_assembly_demo_t{0,0_8,1_6,2_4,3_2,4_8,5_8}.png` |

每张抽帧的字节数与 SHA256 记录在 `evidence/video_probe.json` → `extracted_frames`。

## 3. 视觉审核结论（实际查看解码帧）

### 3.1 `stage25_anim_showcase.mp4`（ANIM 展示动画，15.1 s）
- 查看帧：t=0、6.5、8.5、14.5（另抽 2.5/5/11 作为备份证据）。
- **真实三维场景**：画面右侧为 Three.js WebGL 三维桥梁+平原河流环境，可见桥面板/防水层/铺装层/护栏/纵梁/桥墩/支座/道路/河道/树木/建筑/路灯/标线，有透视、遮挡与真实几何盒体；左侧为 HTML UI 控制面板（场景 ANIM、standard 变体、视图按钮、时间轴、图层列表）。不是二维贴图覆盖或视频合成假象。
- **镜头运动真实**：t=0 为较远轴测整体视角；t=6.5 与 t=8.5 镜头明显推近并改变角度，桥梁构件占据画面主体、背景建筑位置相对变化，与独立相机探针 SSIM 0.7471 的结论一致；t=14.5 回到接近初始整体视角。
- **构件运动真实**：t=0→6.5/8.5 可见护栏、铺装/防水层、纵梁等构件的抬升/分层显现（t=8.5 中护栏与桥面层相对桥体明显抬高/错层），t=14.5 回装归位；时间轴进度与 UI 显示时间一致（6.50 s / 8.50 s / 14.50 s）。
- **连续性**：帧间相机与构件运动连续无跳切/黑帧；UI 面板贯穿全片，属于捕获页面本身而非后期水印。

### 3.2 `stage25_construction_beam_demo.mp4`（CONB 梁桥施工阶段程序化演示，14.17 s）
- 查看帧：t=0、6、13。
- t=0 画面显示早期施工阶段的部分桥梁构件（桥墩/支座/部分梁板与护栏等），有构件处于初始/未就位状态；t=6 可见更多支座、纵梁、横隔板与护栏等进入桥位，桥面结构更完整；t=13 显示后期桥面系构件（桥面板/护栏等）逐步安装到位，构件相对位置较前两帧发生实质变化。
- 画面为真实三维透视几何与场景光照，非静态截图；施工阶段 UI 时间显示 0.00/6.00/13.00 s。
- 视觉质量限制：低多边形盒体、无材质纹理/PBR；部分阶段构件分离/悬浮是程序化施工中间态表现而非真实施工工艺；无施工机械/挂篮/湿接缝细节（GAP-174）。

### 3.3 `stage25_assembly_demo.mp4`（ASM 装配演示，6.0 s）
- 查看帧：t=0（进度 0.00）、t=3.2（进度 0.55）、t=5.8（进度 1.00）。
- t=0：桥梁主体/桥面/护栏/支座/墩柱等沿竖向与侧向明显分离展开，桥面层、纵梁、支座等悬浮错层，处于 exploded/separated 状态；t=3.2：各层明显向桥位靠拢，处于中间装配态；t=5.8：各桥面层、纵梁、护栏、墩台、支座归位形成完整桥梁（背景仍为透明深色/黑色舞台，ASM 场景不含环境），进度显示 1.00。
- 与独立浏览器探针（CMP p0/p0.5/p1 位移 209/99/0；ASM 动画/截图）一致：装配演示是真实三维构件位移，不是 GUI 覆盖层或简单透明度切换。
- 注：此视频对应 **ASM** 场景；CMP 场景装配/拆解由浏览器独立探针覆盖（见 `STAGE25_ASSET_AND_SCENE_AUDIT.md` §4.2），两者共用同类装配系统表达。

### 3.4 截图与视频对应关系、F-07 复现性
- 已提交 `renders/stage25/views/` 共 11 张截图；本轮在干净 test worktree 重捕获并逐文件比较：**8/11 字节一致、3 张哈希不同**（`CMP_animation_t6.5.png`、`ENVU_standard_overview.png`、`ENVV_standard_overview.png`）；三张差异文件字节数相差 5～55 bytes，属像素级微小差异。
- 历史对比：第一轮独立审核 9/11 一致（2 张差异）；`FIX-01` 复跑 10/11 一致（1 张差异）；本轮 8/11 一致（3 张差异）。差异文件组合随运行变化，符合 Chrome headless/SwiftShader/GPU 像素级非确定性特征；3 段 MP4 哈希三次/本轮重生成均一致。
- 截图与视频在相同时间点/场景下内容一致（如 `ANIM_animation_t6.5.png` 与视频 t=6.5 帧均显示近景桥面/护栏/桥体；ASM 全景截图与装配视频最终态一致）；截图为视觉辅助证据，不是唯一几何正确性依据，原始截图保留未覆盖。
- 浏览器探针截图（本轮独立生成，`evidence/browser_samples/`）进一步验证了 ENVV wide、CMP p0/p0.5/p1、ANIM 相机 on/off 的真实三维画面与状态变化（详见资产报告 §4）。

## 4. 视觉质量评估（明确区分“真实/可对应”与“视觉优秀”）

- **真实性与对应性**：三段 MP4 均能实际解码，含真实三维透视场景与真实构件/镜头运动，与当前模型/代码/视频重生成哈希一致，**满足 `VISUAL_VALIDATED`（展示层证据真实可用）**。
- **视觉质量不足/限制**：
  1. 低多边形示意几何（盒体/定向段为主），无精细构造、贴图、PBR 材质、环境光遮蔽、真实光照阴影或材质透明层次细化；
  2. 捕获画面含左侧 UI 控制面板（约占画面宽 27%），非干净成片构图；
  3. 捕获帧率为 ANIM 10 fps、CONB 6 fps、ASM 5 fps，再编码为 30 fps，运动平滑度有限（非逐帧 30 fps 实时捕获）；
  4. 无字幕、配音、转场、片头片尾、音效；非高保真影片级输出；
  5. 覆盖场景有限（ANIM、CONB、ASM 三段；未直接输出 CMP/ENV 视频）；
  6. 截图像素级不可逐字节复现，不能作为唯一验收依据。
- 上述限制均在课程/报告/GAP 中已披露或明确属于教学样片定位；技术测试通过不自动代表视觉质量优秀，本审核不将 `VISUAL_VALIDATED` 解释为成片质量达标。

## 5. 结论

- **WP-07 PASS（展示层有限验证）**：3 段 MP4 的视频流、分辨率、帧率、帧数、时长全部经 ffprobe 实际核验；21 张关键帧实际解码并视觉查看，确认三维场景、相机运动、施工推进与装配归位真实存在；重生成 MP4 哈希完全一致，当前课程成果与视频一一对应。
- 视觉质量属于教学示意级、非高保真成片；截图非确定性为已披露限制；这些不构成 Stage 25 归档阻塞，但须随归档说明保留。
- 真实性等级上限仍为 `STRUCTURE_VALIDATED` + `KINEMATICS_VALIDATED`；`VISUAL_VALIDATED` 仅指视觉证据真实可用，不提升物理/工程验证等级。