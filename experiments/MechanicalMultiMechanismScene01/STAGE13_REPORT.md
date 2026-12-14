# 第十三阶段报告 · 多机构同场景运行与运动协调

- 分支：`learning/mechanical-multi-mechanism-scene-01`
- 基础分支：`learning/mechanical-animation-generalization-01`
- 基础提交（开工前核实本地 HEAD 与远程分支一致）：`a8d4fb137b87dc4358c829c233edac0b751a79b7`
- 实验目录：`experiments/MechanicalMultiMechanismScene01/`
- `main` 未改动、未合并任何分支；未修改 Stage 12 及以前任何冻结文件；未开始第十四阶段。
- 功能提交 SHA：`cc09f95a0336dba87977835c6a90c40ecfd81839`（提交后回填于本文件与 `00_Overview/CHANGELOG.md`、`INDEX.md`）

---

## 1. 阶段目标是否达成（结论先行）

把已验证的两个机构（日内瓦槽轮 `geneva_external_4slot`、曲柄滑块 `slider_crank_inline`）接入**同一个**
`THREE.Scene`，共用一个主时间轴与场景级相机/灯光/HUD，工件（`SCENE::payload`）由两机构的真实帧状态驱动；
全场景可随机访问、可复算、可进入官方 HyperFrames 渲染链路。**未重写任何运动学公式**：送料数据只调用
Stage 5 `slider_kinematics.py::solve()`，日内瓦数据原样加载 Stage 12 `geneva_data.js`。

| 任务 | 结果 | 关键证据 |
|---|---|---|
| 1 多机构统一场景架构 | 完成 | `src/{scene_namespace,mechanism_instance_registry,master_timeline,multi_mechanism_frame_driver,multi_mechanism_scene_manager}.js`、`template/multi_mechanism_scene_factory.js`；`test_scene_structure` 27/27 |
| 2 统一时间轴与工艺协调 | 完成 | `src/{master_timeline,payload_carrier,process_interlock}.js`；`test_determinism` 15/15、`test_interlock` 16/16；`interlock_event_log.json` 144 帧 |
| 3 空间布局与场景组合 | 完成（含能力边界） | 两机构同 Scene；布局由几何实测推导（`scripts/layout_probe.js`）；空间分级结果 228 条；`test_scene_structure` 布局/相机/灯光项 |
| 4 自动化 QA 与确定性验证 | 完成 | Node **62/62**（27+15+16+4）+ `qa/run_qa.py` **16/16** + 空间 228 条分级 + 性能原始数据 |
| 5 样片 | 完成 | 官方 HyperFrames MP4 + 自研逐帧 MP4（均 1280×720 / 24 fps / 144 帧 / 6.000 s）+ 12 帧联系表 + 5 张静帧 + 人工审查记录 |

---

## 2. 布局推导中的两次真实修正（如实记录）

1. **第一轮**：初始直连布局（feeder 滑块朝外、mount 0.1025 m）空间检测暴露 `IDX::geneva_wheel` 与
   `FEED::drive_crank`、`FEED::base_frame` **19/19 帧三角面相交**——曲柄与底座板在 XY 上必然进入轮盘。
   处置：改为 **180° 安装（滑块朝轮、曲柄在外）**，并按底座板完整长度重算安装半径（0.440 m）。
2. **第二轮（本轮修正）**：复跑发现 `SCENE::payload | FEED::slider` 仍有 11/19 帧三角面相交。根因是
   `payload_carrier` 把滑块的**外侧端**当作推料面，而真正接触工件的是朝向工位的**领先面**，导致工件落在
   55 mm 滑块实体内部。处置：
   - `faceCoord = mount_radius + cx·align − sliderHalf`（领先端，对任意安装符号成立）；
   - 安装半径 `0.440 → 0.495 m`（= 0.2225 + 0.045 + 0.100 + 0.0275，由“推料面在滑块退回上限仍不越过
     滑块实体、全行程 100 mm 送达工位”反解）；
   - 修正后**全部协调派生数值不变**（面范围 0.2675…0.3675 m、间隙 45…145 mm、送达帧 44、
     状态计数 44/55/20/17/8、12 次转移）；空间检测变为：
     `payload|slider` 仅 3 个采样帧（0/36/43）为**设计接触**的 `COLLISION`（面重合，最小间隙 0.000 mm），
     其余 16 帧 SAFE；`payload|FEED::base_frame` 19/19 **UNKNOWN**；`APPROXIMATION` 0；`SAFE` 206。

最终布局（`config/scene_config.js` 内有完整推导注释）：

| 实例 | mount position (m) | rotZ | 说明 |
|---|---|---:|---|
| `indexer`（`IDX`） | `(-0.15556, -0.15556, 0)` | 45° | 使轮盘中心落原点 |
| `feeder`（`FEED`） | `(0.495, 0, 0.022)` | 180° | 滑块朝轮、曲柄/底座板在外；推料面 0.2675…0.3675 m |
| 工件 `SCENE::payload` | 工位 `(0.2225, 0, 0.019)`，行程 0.2225…0.2733 | — | 轮缘外 8.7 mm，不随轮盘转（GAP-13-02） |

空间检测能力边界：复用 `MechanicalSpatialAssembly01/reusable/spatial_validation`（AABB→真实 OBB/SAT→
三角面相交+实体包含），分级 `COLLISION/APPROXIMATION/UNKNOWN/SAFE` 原样保留；只检查 **19 个离散帧 × 12 对**，
不是连续扫掠体；`COLLISION` 的设计接触已按 `designed_contact` 标注；`UNKNOWN` 不升级为 SAFE。

---

## 3. 任务 1 · 多机构统一场景架构

- `SceneNamespace`：全局 ID `<NS>::<local>`；14 个机制零件 + 1 个场景工件；5 个重名局部 ID
  （`base_frame / drive_axis / drive_crank / drive_pin / axis_reference`）全部消歧，`IDX::`/`FEED::` 同名件为不同
  `Object3D`，同帧写入互不影响；重复命名空间抛 `DUPLICATE_NAMESPACE`。
- `MechanismInstanceRegistry`：每实例一个 `mountRoot`（唯一安装变换）→ Stage 12 `geometry.build()` →
  全局 ID 的 `SceneObjectRegistry`（角色来自 manifest；`captureRest()`）。
- 角色：indexer 3 动 3 静 1 可选；feeder 4 动 2 静 1 可选；无 `CAMERA` 角色；场景灯光 3 盏（manager 创建），
  机构不自建灯；每帧被驱动对象 **8 个**（7 动态 + 1 工件）。
- `MultiMechanismFrameDriver`：`validateAll()` 全实例先校验 → 任何违规抛 `SCENE_FRAME_INTEGRITY` 且
  **拒绝帧不写任何对象**（哈希前后一致）；通过后**只写** `per_instance[].driven` 列出的 ID，静件零漂移；
  工件位姿有限性校验；`scene.updateMatrixWorld(true)` 每帧一次；相机只由 `applyCamera` 写。
- `MultiMechanismSceneManager`：config → 灯光 → 实例 → 时间轴 → 承载件 → 工件 → 互锁 → 驱动器；
  默认严格闸门（互锁拒绝 → 整帧不应用）。

## 4. 任务 2 · 统一时间轴与工艺协调

- **一根主时间轴**：24 fps / 144 帧（6.0 s），绝对帧号；映射
  `data_frame = round(master_frame * speed + offset_frames)`；`IDX: speed 1, offset 0`（0→143）；
  `FEED: speed 1, offset 29`（29→172，数据共 200 帧，未用 56）；越界抛 `TIME_MAP_OUT_OF_RANGE`，无 clamp。
- **转速对齐依据**：Stage 12 日内瓦导出实测曲柄 150 °/s（90° 分度 + 270° 停歇 / 2.4 s 工位）；送料原导出 120 °/s，
  本阶段以同一 `solve()` 重采样为 6.25 °/帧 = 150 °/s（200 帧，θ −100°…1143.75°，TDC 在数据帧 16）；
  与 Stage 12 `slider_frames.json` 在 29 个相同角度逐件对比 `max_dpos=0.0`、`max_dang=0.0`（PASS）。
- **offset=29 的由来**：日内瓦导出数据的分度窗口 `[0..14]/[58..72]/[116..129]`；offset=29 使
  三个窗口内推料面最小间隙 95.77 mm ≥ 阈值 `face_clear_m=75 mm`（余量 20.77 mm），且完整送料
  （推进 36..45、送达 44、退回 46..53、READY 54..57）落在停歇 15..57 内；错相位/拉伸负向测试均被拒绝。
- **工艺互锁是真实状态数据**：`facts()` 全部来自导出帧（phase、slider_x、clearance、dclearance、payload）
  与 `PayloadCarrier`（leading-face 推料/running-min/工位挡块）。状态 `READY/INDEXING/DWELL/FEEDING/
  RETRACTING/INTERLOCKED` 与 `LEGAL` 合法图；6 条规则 + 错误码（`INTERLOCK_FEED_DURING_INDEX` 等）；
  正向 144 帧 0 违规、12 次合法转移；负向覆盖错相位、未退回启动分度、分度中推工件、非法转移 11 组、
  缺事实、严格闸门。**未用颜色/文字伪造互锁**：HUD 的 `interlock <state>` 直接读取 `walk().events`。
- **工件承载件**：`mode` 恒 `'fed'`（线性推料）；主窗口内工件 0.2733 → 0.2225 m（实际平移 50.75 mm；
  窗口起始送料数据处于退回中段，详见知识文档 §5）；未实现由轮盘槽携带（GAP-13-02，已测量说明
  携带会进入驱动扇区而被撞）。

## 5. 任务 3 · 空间布局与场景组合

- 同一 Scene：两机构实例根 + 场景级相机（4 个 preset + orbit）、3 盏灯、HUD、工件。
- 取景：`wide`（全景/协调过程，样片主镜头）、`index_closeup`（分度特写）、`feed_closeup`（送料特写）、
  `top`（诊断俯视，正交近似）；另有 `camera=orbit` 可选。
- 独立检查视图：`top` + `?mode=qa` 诊断输出（含互锁状态与哈希）。
- 工件运动由真实帧状态驱动（`state.payload` 查表），非关键帧动画。
- 视觉截图与人工审查见 `qa/MANUAL_VISUAL_REVIEW.md`（记录 HUD 遮挡等瑕疵，未做美术精修）。

## 6. 任务 4 · 自动化 QA 与确定性验证

| 套件 | 项 | 结果 | 原始数据 |
|---|---:|---|---|
| A 场景完整性 | 27 | 27 PASS | `validation/scene_structure_results.json` |
| B 时间轴确定性 | 15 | 15 PASS | `validation/determinism_results.json` |
| C 工艺互锁 | 16 | 16 PASS | `validation/interlock_results.json`、`interlock_event_log.json` |
| D 空间检查 | 228 条 | COLLISION 3（设计接触）/ UNKNOWN 19 / SAFE 206 / APPROX 0 | `validation/spatial_results.json` |
| E 性能 | 4 | 4 PASS | `validation/performance_results.json` |
| 浏览器 QA + 重载 + 成片 | 16 | 16 PASS | `qa/qa_report.json`、`qa/reload_consistency.json` |

- 确定性：144 帧顺序 144 个唯一哈希；30 随机帧（种子 `20261214`）与顺序逐实例 0 差异；15 帧 ×3 次重复哈希塌缩为 1；
  随机后回原帧 0 差异；双机构 vs 单机构 15 对 `matrixWorld` 0 差异；全部矩阵有限。
- 浏览器：`?mode=qa` 144 帧 `apply_errors=0`、144 唯一哈希、互锁 0 违规、状态与 Node 一致（WebGL2）；
  10 个主帧 × 2 个独立 Chrome 进程与 Node 顺序哈希 **10/10 逐位一致**。
- 性能（Node v22.23.4，不含渲染）：对象 14 注册 + 1 工件、`driven_per_frame=8`；
  双机构 144 帧中位 **10.276 ms = 0.0714 ms/帧**；576 帧（4× 拼接、不施加互锁，仅成本稳定性）0.0515 ms/帧；
  仅 indexer 0.0248、仅 feeder 0.0247 ms/帧；边际成本 ~0.0466 ms/帧。
- 浏览器侧（含页面构建后）：顺序应用 144 帧 `apply_ms_per_frame=0.1896`。

## 7. 任务 5 · 样片

| 类别 | 文件 | 规格 / 说明 |
|---|---|---|
| 官方 HyperFrames render | `renders/official_multi_mechanism_scene_6s.mp4` | 1280×720 / 24 fps / 144 帧 / 6.000 s / 583.8 KB；`check ok:true`（errorCount 全 0，`browserSkipped:false`）；render exit 0，15.5 s；日志 `validation/official_render_multi_mechanism.log` |
| 自研逐帧测试 | `renders/multi_mechanism_scene_6s.mp4`、`renders/multi_mechanism/frames/frame_0000..0143.png` | 每帧独立无头 Chrome 绝对帧号截图（4 并发，314.2 s）；ffmpeg libx264 crf 18；144 帧无空白（PNG 59 150–65 068 B） |
| 关键帧联系表 | `renders/multi_mechanism_scene_contact_sheet.png` | 12 帧：0/7/14/24/36/41/44/50/58/65/95/122（分度、停歇、送料、送达、退回、再分度） |
| 静帧 | `renders/stills/{wide_master044,wide_index_master007,index_closeup_master065,feed_closeup_master040,top_master065}.png` | 全景 / 全景分度中段 / 分度特写 / 送料特写 / 诊断俯视 |
| 人工视觉审查 | `qa/MANUAL_VISUAL_REVIEW.md` | 逐图记录；结论：能看出分度、送料与退回、时间协调；固定相机，无相机运动冒充 |

样片为 6–10 s（6.000 s）、≥1280×720、24 fps、真实机械部件运动（槽轮转动、推料面推进/退回、工件直线推进），
未使用摄像机运动冒充机械运动，未做静态场景。

---

## 8. 十个问题的明确回答

1. **是否同一 Scene？** 是。两个 `mountRoot` 直接挂在同一个 `THREE.Scene`，场景级相机/3 盏灯/HUD/工件各一份；
   `test_scene_structure` 断言 `both_mounted_under_same_scene`、`in_parts` 无相机、无机构自建灯。
2. **是否共用主时间轴？** 是。单一 `MasterTimeline`（24 fps/144 帧/绝对帧号）映射两实例数据帧
   （IDX `f+0`、FEED `f+29`），映射全覆盖且无小数帧；不存在两个独立 rAF 或帧号相加。
3. **是否有真实工艺互锁？** 是。6 条规则 + 合法状态图 + 严格闸门，判据全部来自导出帧事实与承载件；
   正向 144 帧 0 违规，负向 6 类全部被拒并带 `code/frame/time_s/instance_ids`；错误日志
   `validation/interlock_event_log.json`。
4. **是否复用原有运动学模块？** 是，且未改一行。日内瓦用 Stage 12 导出数据与几何/manifest；送料仅调用
   Stage 5 `slider_kinematics.py::solve()`（改采样不改公式），29 个角度与 Stage 12 导出差 0.0；共享层零机构名。
5. **是否全局 ID 唯一？** 是。14 个机制零件全局 ID 唯一、5 个重名局部 ID 已消歧；工件为 `SCENE::payload`；
   重复命名空间/重复全局 ID 抛错。
6. **是否完成确定性随机访问？** 是。144 顺序唯一、30 随机与顺序一致、15×3 重复一致、随机后回原帧一致、
   实例隔离 0 差异；浏览器 144 唯一哈希；10 帧 × 2 独立进程与 Node 哈希逐位一致（哈希表见 QA 文档 §7）。
7. **是否做空间检测及等级？** 是，分级：`COLLISION` 3 条（仅工件-滑块设计接触帧 0/36/43）、
   `APPROXIMATION` 0、`UNKNOWN` 19（工件-送料机架，保持 UNKNOWN）、`SAFE` 206；复用既有三角面检测模块；
   只覆盖 19 个离散帧，不宣称连续时间无碰撞（GAP-13-03）。
8. **是否完成官方 HyperFrames render？** 是。隔离项目 `official_multi_mechanism_scene/`（22 个脚本 + SHA-256 清单）；
   `check ok:true`，`render exit=0`，15.5 s，1280×720/24 fps/144 帧/6.000 s；已知限制仅在本机“系统 Chrome + 软件 GPU”路径
   通过，1 条 three.js 弃用 warning + craft warning（errorCount 0），`reg.exe` 遥测被沙箱阻断不影响结果。
9. **样片是否有真实机械运动？** 是。固定 `wide` 相机；槽轮分度（销入槽、槽位转动）、推料面推进 50.75 mm 后
   退回、工件白色块直线推进到工位；联系表 12 帧与 5 张静帧可逐帧核对 HUD 读数；人工审查已记录。
10. **未解决 GAP？** 新增 GAP-068~GAP-075（见 §10），并关闭 GAP-063（多机构同场景已验证）；
    其余沿用 GAP-044/056/061/064 等未关闭。

---

## 9. 交付物清单

| 交付物 | 路径 |
|---|---|
| 新分支 | `learning/mechanical-multi-mechanism-scene-01` |
| 源码 | `experiments/MechanicalMultiMechanismScene01/src/*.js`、`template/multi_mechanism_scene_factory.js`、`scene/index.html` |
| 场景配置 | `config/scene_config.js` |
| 机构时间映射配置 | `config/scene_config.js` → `instances[].time_map`；推导见 `knowledge/MASTER_TIMELINE_AND_COORDINATION.md` |
| 测试源码 | `validation/test_{scene_structure,determinism,interlock,performance}.js`、`validation/_harness.js`、`qa/run_qa.py` |
| 原始测试 JSON | `validation/scene_structure_results.json`、`determinism_results.json`、`interlock_results.json`、`performance_results.json`、`interlock_event_log.json`、`feeder_export_crosscheck.json` |
| 工艺互锁事件日志 | `validation/interlock_event_log.json`（144 帧逐帧事实/状态） |
| 空间检查结果 | `validation/spatial_results.json`、`validation/data/spatial_frames.json` |
| 性能原始数据 | `validation/performance_results.json` |
| 样片与联系表 | `renders/multi_mechanism_scene_6s.mp4`、`renders/multi_mechanism_scene_contact_sheet.png`、`renders/stills/*.png` |
| 官方链路证据 | `renders/official_multi_mechanism_scene_6s.mp4`、`validation/official_check_multi_mechanism.json`、`validation/official_render_multi_mechanism.log`、`official_multi_mechanism_scene/`（index.html、hyperframes.json、ASSEMBLY_MANIFEST.json；assets 与 .hyperframes 为构建产物不入库） |
| 知识文档 | `knowledge/MULTI_MECHANISM_SCENE_ARCHITECTURE.md`、`MASTER_TIMELINE_AND_COORDINATION.md`、`MULTI_MECHANISM_NAMESPACE.md`、`MULTI_MECHANISM_QA.md`、本文件 |
| 人工审查 | `qa/MANUAL_VISUAL_REVIEW.md`、`qa/QA_SUMMARY.md`、`qa/qa_report.json` |
| 渲染元数据 | `validation/render_results.json` |
| 知识库结算 | `00_Overview/INDEX.md` §36、`00_Overview/CHANGELOG.md`、`00_Overview/GAPS.md`（新增 GAP-068~075，GAP-063 CLOSED） |
| GitHub commit SHA | `cc09f95a0336dba87977835c6a90c40ecfd81839` |

## 10. GAP 结算（新增，不删旧 GAP；UNKNOWN 不改 PASS）

| 缺口 | 优先级 | 内容 |
|---|---|---|
| GAP-063（→ CLOSED） | P2 | 原“模板一次只装载一个机构，多机构同场景未验证”：本阶段两机构同一 Scene、命名空间/ID 冲突消歧、场景级相机/光照共享、逐帧校验成本均已实测（`test_scene_structure` 27/27、`test_performance` 4/4、浏览器 QA 16/16），关闭 |
| GAP-068 | P1 | 工件未被轮盘槽携带/交接未实现：工位在轮缘外，工件只做直线推料（`mode='fed'`）；携带会穿过 indexer 驱动扇区（实测曲柄腹板 \|p−C\|≤0.163 覆盖轮盘角 177°…273°） |
| GAP-069 | P1 | 工件与送料机架（`FEED::base_frame`）19/19 帧 `UNKNOWN`（OBB 重叠、三角面不相交、开放网格包含不可判；采样间隙 8.00–14.83 mm）；设计接触（面重合）的三角面判定对数值敏感（3 帧标 COLLISION，其余接触帧按 SAFE 记）——缺穿透深度与稳健接触判定 |
| GAP-070 | P1 | 空间检测只覆盖 19 个离散帧 × 12 对，顶点-三角面采样间隙，非扫掠体、无连续时间、无穿透深度/接触力/动力学（沿用 GAP-044） |
| GAP-071 | P1 | 互锁是运动学状态机：无真实传感器/PLC 扫描周期/响应延迟/接触力；未做卡料、缺料、断电、急停等故障注入与恢复 |
| GAP-072 | P2 | 仅验证 2 机构单工位；3+ 机构、同一 `mechanism_id` 多实例、跨场景批量复用与更大命名空间规模未验证 |
| GAP-073 | P1 | 几何为教学级程序化模型，无 CAD 公差/配合/紧固/强度/寿命；样片为演示级，不是工程级设计（沿用 GAP-056） |
| GAP-074 | P2 | 性能只在 Node 无渲染环境测量；浏览器仅一次汇总（0.1896 ms/帧）；更大场景、多 worker 官方 render 稳定性未测；576 帧为 4× 拼接且不施加互锁，仅用于成本稳定性 |
| GAP-075 | P2 | 视觉与镜头可读性无观众验证；特写/俯视 HUD 遮挡送料机构局部；主窗口工件实际行程 50.75 mm（非 100 mm）；无运动模糊、无音轨（沿用 GAP-064） |

## 11. 复现命令

```bash
cd experiments/MechanicalMultiMechanismScene01
for t in test_scene_structure test_determinism test_interlock test_performance; do node validation/$t.js; done
node scripts/export_spatial_frames.js && python scripts/run_spatial_check.py
python scripts/render_samples.py --workers 4
python qa/run_qa.py
# 官方链路
python scripts/assemble_official_project.py
cd ../HyperFramesRuntimeValidation01
export HYPERFRAMES_BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
npx hyperframes check  ../MechanicalMultiMechanismScene01/official_multi_mechanism_scene --json --no-cache
npx hyperframes render ../MechanicalMultiMechanismScene01/official_multi_mechanism_scene \
  --fps 24 --workers 1 --no-browser-gpu \
  --output ../MechanicalMultiMechanismScene01/renders/official_multi_mechanism_scene_6s.mp4
```

## 12. 状态

- 代码、配置、测试、原始 JSON、知识文档、样片、官方链路证据均在本分支就位。
- **未合并 `main`，未改 `main`，未修改/删除既有 GAP，未开始第十四阶段。**
- **在此停止，等待审核。**
