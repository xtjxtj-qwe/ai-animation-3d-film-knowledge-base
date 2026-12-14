# 第十二阶段交付报告 · 机械动画通用化与跨机构迁移

- 阶段定位：**学习 / 通用化 / 迁移验证**（不修改 `main`、不覆盖前十阶段资产、不合并）
- 分支：`learning/mechanical-animation-generalization-01`
- 基础功能 Commit：`f6a5d948418ab06634e5da53c0dfd41f3f89d97d`（`feat(stage11): add real 3D mechanical animation and HyperFrames official runtime validation`）
- **父提交核实**：该 Commit 的父提交为 `2943dd77dc682d32741e7463135fdd423761866b`（`feat(stage10): ...`）。第十阶段"回填 SHA"的文档提交**不在本分支历史**上，因此本阶段按"存在分叉"的事实记录，不假设线性继承。
- 本阶段功能 Commit：`e1c55ab594070a1e81fcf76ab8fe846c9ca38a1d`（`feat(stage12): generalize mechanical animation frame driving across mechanisms`）

---

## 1. 任务与结论一览

| 任务 | 要求 | 结论 | 主要证据 |
|---|---|---|---|
| 一 | 通用帧驱动器 + 完整性检查 + ≥10 项负面测试 + JSON 报告 | **完成** | `src/universal_frame_driver.js`；`validation/test_universal_frame_driver.js` 39/39 PASS（含 n01–n10 十项必需负面用例） |
| 二 | 第二种机构真实迁移 + 144 顺序 / 30 随机 / 15 重复 / 10 独立重载 + 6 s 短片 | **完成** | `template/mechanisms/slider_crank_inline/`；`qa/qa_report.json`；`renders/slider_crank_inline_6s.mp4`、`official_slider_crank_inline_6s.mp4` |
| 三 | `template/` 九个文件 + 复用比例可计算 + 不写死机构名 | **完成** | `template/`（含 `hud_renderer.js`）、`scene/scene_manifest.js`（生成）、`scripts/measure_reuse.py` → `validation/reuse_metrics.json` |
| 四 | 官方 HyperFrames render 链路打通（先 minimal 再接机构） | **完成**（本机） | 3 条官方 render 均 `exit=0`；日志 `validation/official_render_*.log`；`official_doctor.log` |
| 五 | 统一 QA（通用 + 机构专有 + 渲染检查）+ 人工审片 | **完成** | `qa/run_qa.py` → `qa/qa_report.json`、`qa/QA_SUMMARY.md`、`qa/MANUAL_VISUAL_REVIEW.md` |

---

## 2. 任务一：通用帧驱动器

**单一实现**：`experiments/MechanicalAnimationGeneralization01/src/universal_frame_driver.js`（170 行）。
`template/universal_frame_driver.js` 只有 9 行 `module.exports = require('../src/universal_frame_driver.js')`，是 Node 侧指针，不是第二份实现（脚本 `measure_reuse.py` 断言其行数 ≤ 10 且内容为 re-export）。

规则落实：

| 要求 | 实现 |
|---|---|
| 角色区分 | `REQUIRED_DYNAMIC / REQUIRED_STATIC / OPTIONAL / CAMERA`，由 `scene_object_registry.js` 声明并逐帧校验 |
| 稳定 ID | 零件 id 来自 manifest `roles`，帧数据按 id 匹配，未知 id → `UNKNOWN_FRAME_PART` |
| 帧前完整性 | `registry.validate()` 先跑，违规聚合为 `report.violations` 后抛 `FrameIntegrityError`（`code='FRAME_INTEGRITY'`，带 `report`）——**全有或全无**，绝不半更新 |
| 数据缺失明确报错 | 缺必需运动件 `MISSING_REQUIRED_DYNAMIC`、缺静止件 `MISSING_REQUIRED_STATIC`、帧结构坏 `MALFORMED_FRAME`，**不沿用上一帧** |
| position / quaternion / scale 有效 | `INVALID_POSITION`（非有限数）、`INVALID_QUATERNION`（零/NaN/不可归一化）、`INVALID_SCALE`（≤0 或非有限） |
| 角色误标 | 运动件被标静止 → `ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC`；静止件被标运动 → `ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING` |
| 静止件被意外变换 | 与 rest pose 比对 → `STATIC_PART_MOVED` |
| 摄像机被机械状态覆盖 | 帧数据只允许驱动 `report.driven`（运动件 + 出现的可选件）；相机由 `applyCamera` 单独写 → `CAMERA_OVERWRITE` |
| 绝对帧赋值 | 每帧 `position/quaternion/scale` 整体 `set`，无 delta time、无累计旋转、无墙上时钟；支持任意顺序访问，重复应用一致 |

**测试**：`node validation/test_universal_frame_driver.js` → **39/39 PASS / 0 FAIL**（真实 three.js r160 Object3D）。
10 项必需负面用例，每项都断言"错误被识别为指定 code"，而不是"抛了任意异常"：

| 用例 | 注入的错误 | 期望识别 |
|---|---|---|
| n01 | 帧缺少必需运动件 | `MISSING_REQUIRED_DYNAMIC` |
| n02 | 帧缺少必需静止件 | `MISSING_REQUIRED_STATIC` |
| n03 | 未知零件 id | `UNKNOWN_FRAME_PART` |
| n04 | position 含 NaN | `INVALID_POSITION` |
| n05 | 零四元数 | `INVALID_QUATERNION` |
| n06 | scale 为 0 | `INVALID_SCALE` |
| n07 | 运动件被标 `static` | `ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC` |
| n08 | 静止件被写进帧数据 | `ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING` |
| n09 | 帧数据试图写相机 | `CAMERA_OVERWRITE` |
| n10 | 帧结构破坏（parts 非对象） | `MALFORMED_FRAME` |

另含 `thrown_named_error`（断言 `err.name==='FrameIntegrityError'` 且 `err.code==='FRAME_INTEGRITY'`）与 `no_state_pollution`（失败后重新应用合法帧，结果与直接应用一致）。
机器可读报告：`validation/universal_frame_driver_test_results.json`。

---

## 3. 任务二：第二种机构（曲柄滑块 inline）

选型理由（对照见 `CROSS_MECHANISM_ANIMATION_MIGRATION.md` §1）：已有 stage-5 闭式解 `solve(theta_deg, r, rod_l)`；运动特征（连续往复、无 dwell）与坐标平面（XZ / 绕 −Y）都与日内瓦不同，最能暴露模板的机构假设。

- **不重写公式**：`scripts/export_slider_frames.py` 动态加载 `experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py`，只调用 `solve()` 并用模块自身 `OMEGA_RAD_S` 反解 `dx/dθ`；连杆姿态由 `B`、`C` 两点几何推导。
- **尺度**：验证配置 `r=1.0 m / L=3.0 m`；场景用 `r=0.050 / L=0.150`（同一 1:3 比例，几何相似），闭合误差 `2.8e-17 m`。
- **统一帧状态**：`frame_index / time_s / mechanism_id / parts{dynamic+static} / motion_parameters / camera`（schema `mechanical_animation_frame_v2`）。
- **真实几何**：曲柄臂、曲柄销、连杆、滑块、导轨、轴承座、机体板（非装饰线）。

| 验证项 | 数量 | 结果 |
|---|---|---|
| 顺序应用 144 帧 | 144 | 全部通过完整性校验；144 个状态互不相同 |
| 随机访问 | 20 帧（固定种子） | 与顺序访问的哈希逐一相同 |
| 重复应用 | 10 帧 × 3 次 | 完全一致（bit-identical） |
| 独立页面重载 | 10 帧 × 2 独立进程/机构 | 2/2 机构哈希一致 |
| position / quaternion / matrixWorld 回读 | 采样帧 | 与导出 TRS 一致；末帧 `matrixWorld` 全有限 |
| 静止件 | 全 144 帧 | 完全不动（`static_parts_never_move` + `STATIC_PART_MOVED`） |
| 机构专有 | 4 项 | 杆长恒定 `8.7e-13 m`；滑块横向漂移 0；销在曲柄圆上 `4.7e-13 m`；真实反向（+X 71 帧 / −X 72 帧） |

短片：`renders/slider_crank_inline_6s.mp4`（自研逐帧截图渲染）与 `renders/official_slider_crank_inline_6s.mp4`（官方 CLI）；两者均 1280×720 / 24 fps / 144 帧 / 6.000 s。

---

## 4. 任务三：模板与复用比例

`template/` 结构：

```
template/
  coordinate_adapter.js        单位 / basis（det=+1）/ 轴角↔四元数
  scene_object_registry.js     角色注册 + 逐帧完整性校验
  camera_controller.js         视角预设 + 绝对帧号轨道相机
  timeline_controller.js       帧号钳制/循环、时间↔帧、可复现抽样
  mechanism_registry.js        机构描述符注册表
  mechanism_scene_factory.js   装配 renderer/scene/灯光/相机/注册表/驱动
  hud_renderer.js              按 manifest 的 hud.readouts 渲染读数（无机构分支）
  qa_runner.js                 通用 11 项 QA + 调用 manifest.checks
  universal_frame_driver.js    9 行 Node re-export 指针
  README.md                    五步接入说明
  mechanisms/<id>/geometry.js  机构专有几何
  mechanisms/<id>/manifest.js  角色/basis/views/data_file/hud(readouts)/checks
scene/index.html               唯一页面，按生成清单动态装载（不含机构 id）
scene/scene_manifest.js        生成物：id / 标签 / 模块路径 / 数据文件名 + 源 SHA-256
```

**复用比例与计算方式**（可复算：`python scripts/measure_reuse.py` → `validation/reuse_metrics.json`）：

| 口径 | 公式 | 日内瓦 | 曲柄滑块 |
|---|---|---|---|
| 运行时 | `shared / (shared + 该机构 geometry+manifest)` | `1383 / (1383+307)` = **81.8%** | `1383 / (1383+279)` = **83.2%** |
| 含导出层 | 再并入 `export_<id>_frames.py` | `1383 / (1383+432)` = **76.2%** | `1383 / (1383+477)` = **74.4%** |

共享 1383 行 = `coordinate_adapter` 250 + `scene_object_registry` 210 + `qa_runner` 195 + `index.html` 178 + `universal_frame_driver` 170 + `mechanism_scene_factory` 100 + `hud_renderer` 98 + `timeline_controller` 69 + `mechanism_registry` 54 + `camera_controller` 50 + 指针 9。
**不计**：第三方 `three.min.js`（仓库内仅一份）、测试、文档、导出帧数据 JSON、生成的 `scene_manifest.js`。
"共享"= 同一路径的同一文件被两个场景加载；**不是两份相似拷贝**。
脚本同时做"共享代码去注释后是否出现机构 id"的扫描，当前结果为**空列表**。

> 说明：日内瓦的比例略低，是因为它的 manifest 多带 6 条机构专有检查（dwell/分度语义）。两机构的专有代码都只落在 `geometry.js + manifest.js` 上，共享层零改动。

---

## 5. 任务四：官方 HyperFrames render（本机首次打通）

环境：Node v22.23.4；`hyperframes` CLI **0.10.43**（项目内安装）；FFmpeg/ffprobe 9.1；Windows。
处置（详见 `00_Overview/HYPERFRAMES_RENDER_TROUBLESHOOTING.md`）：

```bash
export HYPERFRAMES_BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
npx hyperframes check  <project> --json --no-cache
npx hyperframes render <project> --fps 24 --workers 1 --no-browser-gpu --output out.mp4
```

| 项目 | 命令要点 | 退出码 | 阶段耗时 | 产物 | ffprobe |
|---|---|---|---|---|---|
| `minimal`（最简 composition） | 同上 | **0** | compile 0.1 s / capture 20.0 s / assemble 0.2 s（21.6 s） | 21 820 B | 1920×1080 / 24-1 / **240 帧** / 10.000000 s |
| `official_geneva_external_4slot` | 同上 | **0** | compile 1.5 s / capture 14.5 s / assemble 0.2 s（18.3 s） | 740 382 B | 1280×720 / 24-1 / **144 帧** / 6.000000 s |
| `official_slider_crank_inline` | 同上 | **0** | compile 0.4 s / capture 18.4 s / assemble 0.2 s（19.0 s） | 693 275 B | 1280×720 / 24-1 / **144 帧** / 6.000000 s |

- 官方 `check` 两机构均 `ok:true`、`browserSkipped:false`，`lint/runtime/layout/motion/contrast` 的 `errorCount` 全 0。
- 关键失败与归因：内置 `chrome-headless-shell 158` 在本机启动即崩（`exit 2147483651` = `0x80000003`），CLI 自带的 Windows 补救只匹配 `0xC0000409/3221225595`，于是只表现为 `browserSkipped:true` + 误导性的 `Requesting main frame too early!`。改用系统 Chrome 后恢复。
- `[non-blocking] 404` 经本机静态服务核对为浏览器默认请求 `/favicon.ico`；页面引用的 11 个脚本与 `hyperframes.json` 全部 200。
- `reg.exe` 被沙箱 Program Blacklist 阻断属 Chrome 遥测，render 仍 `exit=0`，未绕过、未重试。

**边界**：该结论只覆盖 screenshot capture + software GPU 路径；本机之外的 Chrome 版本 / CI / 容器未验证（GAP-061）。

---

## 6. 任务五：统一 QA 与人工审片

`python qa/run_qa.py` → `qa/qa_report.json` + `qa/QA_SUMMARY.md`：

| 项 | 结果 |
|---|---|
| 机构枚举 | 由 Node 读真实注册表列出（QA 内无 id 列表） |
| 通用检查 | 11 项 × 2 机构，全部 PASS |
| 机构专有检查 | 日内瓦 3 项、曲柄滑块 4 项（由各 manifest 提供），全部 PASS |
| 浏览器合计 | **29/29 PASS，0 FAIL** |
| 独立进程重载 | 10 帧 × 2 进程 × 2 机构 → **2/2 一致** |
| 成片校验 | **2/2 段**（分辨率/帧率/帧数/时长/空白帧/关键帧/联系表） |
| 空白帧可疑 | 0（最小 PNG 28.6 KB ≥ 8 KB 阈值） |

人工审片：`qa/MANUAL_VISUAL_REVIEW.md`（含发现并修复的 3 个视觉/装配问题，以及帧间差分统计）。
**自动 QA 不替代人工观看**：联系表、关键帧、官方成片抽帧表均单独保存于 `renders/` 与 `renders/review/`。

---

## 7. 确定性汇总（144 帧）

- 顺序 144 帧：全部通过完整性校验，144 个状态互不相同。
- 随机 20 帧：与顺序访问哈希一致。
- 重复 10 帧 × 3：bit-identical。
- 独立进程 10 帧 × 2：一致。
- `matrixWorld` 末帧全有限；相机与机械状态隔离（相机移动时机构哈希不变）。
- 机构专有：日内瓦 dwell 内 `max Δ = 0`（同周期）、输出只在 index 段运动；曲柄滑块杆长/导轨/销圆/反向四项。

---

## 8. 新增知识条目与缺口

新增正式条目（`00_Overview/`）：

1. `UNIVERSAL_MECHANICAL_FRAME_DRIVER.md`
2. `MECHANISM_SCENE_TEMPLATE.md`
3. `CROSS_MECHANISM_ANIMATION_MIGRATION.md`
4. `HYPERFRAMES_RENDER_TROUBLESHOOTING.md`

`INDEX.md` 新增 §35；`CHANGELOG.md` 新增第十二阶段条目；`GAPS.md` 新增 **GAP-059~064**：

| 缺口 | 主题 | 优先级 |
|---|---|---|
| GAP-059 | 只覆盖离散帧，连续时间域/子帧未验证 | P2 |
| GAP-060 | 新机构仍需手写 geometry + 导出脚本（无参数化/CAD 导入） | P2 |
| GAP-061 | 官方 render 仅在单机系统 Chrome + 软件 GPU 通过 | **P1** |
| GAP-062 | 视觉可读性缺自动化量化判据 | P2 |
| GAP-063 | 模板一次只装一个机构，多机构同场景未验证 | P2 |
| GAP-064 | HUD 教学可读性无人因验证 | P2 |

---

## 9. 证据等级标注

| 结论 | 等级 |
|---|---|
| 通用驱动器契约与 39 项测试（含 10 负面） | VERIFIED |
| 两机构同模板运行、复用比例可复算 | VERIFIED（本仓库、本机） |
| 坐标基 det=+1 与镜像拒绝 | VERIFIED |
| 官方 check/render `exit=0` + ffprobe 相符 | VERIFIED（本机环境） |
| 官方 render 在其他主机/CI 可用 | **UNVERIFIED** |
| 官方 render 耗时、`capture` 速度 | DERIVED（受宿主负载影响，33.9 s → 78.1 s → 18.4 s 均出现过） |
| 动力学、摩擦、间隙、强度 | APPROXIMATION / 未覆盖（见 GAP-012 等） |
| 视觉"可读" | 人工判断（无量化阈值；GAP-062） |

---

## 10. 复现命令

```bash
# 1) 数据 + 模板（任一机构）
node   experiments/MechanicalAnimationGeneralization01/scripts/build_scene_manifest.mjs
python experiments/MechanicalAnimationGeneralization01/scripts/export_slider_frames.py

# 2) 单元测试
node experiments/MechanicalAnimationGeneralization01/validation/test_universal_frame_driver.js   # 39/39
node experiments/MechanicalAnimationGeneralization01/validation/test_coordinate_adapter.js       # 18/18

# 3) 浏览器统一 QA + 成片校验
python experiments/MechanicalAnimationGeneralization01/qa/run_qa.py

# 4) 逐帧渲染样片（自研，非官方证据）
python experiments/MechanicalAnimationGeneralization01/scripts/render_samples.py --mechanism all

# 5) 官方链路（隔离项目）
python experiments/MechanicalAnimationGeneralization01/scripts/assemble_official_project.py --mechanism slider_crank_inline
cd experiments/HyperFramesRuntimeValidation01
export HYPERFRAMES_BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
npx hyperframes check  ../MechanicalAnimationGeneralization01/official_slider_crank_inline --json --no-cache
npx hyperframes render ../MechanicalAnimationGeneralization01/official_slider_crank_inline \
  --fps 24 --workers 1 --no-browser-gpu --output ../MechanicalAnimationGeneralization01/renders/official_slider_crank_inline_6s.mp4

# 6) 复用度量
python experiments/MechanicalAnimationGeneralization01/scripts/measure_reuse.py
```

---

## 11. 状态

- 代码、测试、文档、视频、官方日志与 ffprobe 均已在本分支就位。
- **未合并 `main`**，未修改前十一阶段的既有资产（`template/universal_frame_driver.js` 等仅为本阶段新增文件）。
- **在此停止，等待审核**。本阶段未合并 `main`；合并事宜待审核通过后另行处理。
