# BRDG-09～14 既有资产与进度审计（GATE B）

> 任务：`TASK-POST-STAGE35-ROADMAP-AUDIT` ｜ 审计日期：2026-12-20 ｜ 性质：只读审计（未修改任何桥梁文件、未创建 Stage36 分支）
> 审计基线：`archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0`

## 1. BRDG-09～14 的原始定义与学习目标

### 1.1 定义来源（均在工作树中实际存在）

| 来源 | 路径 | 内容 |
|---|---|---|
| 跨领域总路线 | `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`（BRDG 模块表，约 L186–202；进度板 L319） | BRDG-01～14 共 14 模块，BRDG-09～14 为桥梁基础第 3 阶段（Stage 25）模块：桥面系与附属设施、构件连接与空间装配、施工阶段、道路/河流/山地组合、结构展示动画、桥梁域综合验证；路线板仍标注“Stage25 待开展”（滞后） |
| 桥梁总索引 | `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` | Stage23（BRDG-01～04，正式归档）、Stage24（BRDG-05～08，**独立审核通过，尚未正式归档**）、Stage25（BRDG-09～14，**开发完成，等待独立审核**）；全体系 `STRUCTURE_VALIDATED`，Stage25 程序化运动学上限 `KINEMATICS_VALIDATED` |
| 历史规划修正 | `00_Overview/CHANGELOG.md` L237（Stage23 归档条目） | 桥梁阶段编号由原 Stage 20～22 修正为 Stage23（BRDG-01～04）、Stage24（BRDG-05～08）、Stage25（BRDG-09～14）；BRDG 14 模块全部必修，桥梁基础完成后才进入城市/人物等领域 |
| 课程文件 | `experiments/BridgeFoundation01/lessons/BRDG-09～14_*.md`（6 个文件，每个 2.7–3.2 KB） | BRDG-09 桥面系与附属设施；BRDG-10 桥梁构件连接与空间装配；BRDG-11 桥梁施工阶段；BRDG-12 桥梁与道路河流山地组合；BRDG-13 桥梁结构展示动画；BRDG-14 桥梁域综合验证 |
| 知识文档 | `experiments/BridgeFoundation01/knowledge/stage25/`（README + 6 篇专题，约 14–17 KB/篇；另有 `BRDG-09_桥面系与附属设施.md` 等独立知识文件） | 每门课的学习目标、概念、场景规模、验证、GAP 与边界 |
| 阶段报告/GAP | `experiments/BridgeFoundation01/STAGE25_REPORT.md`、`STAGE25_GAPS.md` | 交付清单、验证结果、工具研究结论、真实性边界、GAP-174～181 |
| 通用模块索引 | `experiments/BridgeFoundation01/GENERIC_MODULES_INDEX.md` | 7 个跨领域通用模块 `GEN-ASM-01 / GEN-CON-01 / GEN-ROAD-01 / GEN-WAT-01 / GEN-TER-01 / GEN-KIN-01 / GEN-CMP-01` 与 6 个桥梁专用模块 `BRDG-M09～M14` |

### 1.2 前置依赖

- BRDG-09～14（Stage25）报告记载基线：`7af74da443627712e10b94d992b08f886a38a01f`（Stage24 最终提交），上游为 Stage23 归档（BRDG-01～04，`learning/bridge-foundation-01`，审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`，归档提交 `ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`，最终审核 HEAD `5429362daebf063a882e64a8dc5763cfd698e835`）。
- BRDG-09～14 依赖 BRDG-01～08 的桥型/构件定义与 Stage24 统一构件库（40 类 `TYPE_DEFS`）；Stage25 新增统一构件库 `component_library25.js`（约 50+ 类型）、统一参数源 `config/stage25_params.js`、统一模型入口 `model25.js`。
- 依赖的工程/工具环境：Node.js、Three.js 场景 + 无头 Chrome QA、Blender 4.5.10 LTS（仅后台构建与几何/装配层级验证）、视频编码（ffmpeg）；不依赖 Cycles，不在 Stage25 引入 Remotion（GAP-179）。

## 2. 既有资产盘点（路径与规模均已现场核对）

### 2.1 模型、代码与知识资产（`experiments/BridgeFoundation01/`）

| 类别 | 路径/文件 | 现有内容与证据 |
|---|---|---|
| 参数源 | `config/stage25_params.js` | `B25`：meta / variants / common / scenes / bounds / genericModules / bridgeModules / deckFamilyComparison |
| 核心代码 | `src/core/stage25/`（`model25.js`、`component_library25.js`、`bridge_deck.js`、`bridge_assembly.js`、`bridge_construction.js`、`bridge_environment.js`、`bridge_showcase.js`、`bridge_comprehensive.js`、`generic/*.js`） | 9 场景（DECK、ASM、CONB、CONC、ENVP、ENVV、ENVU、ANIM、CMP）参数化构建 |
| Three.js 场景 | `src/scenes/stage25.html`、`src/scenes/stage25_scene.js` | 9 场景加载、分层显隐、拆解/装配、施工/动画时间轴、镜头/物体分离控制 |
| 模型导出 | `assets/stage25_model_dump.json`（5,085,064 B，SHA256 `3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62`；`STAGE25_REPORT.md` 记 4,880,395 B，为导出日志口径，与本工作树文件大小不同，使用前应重新校验） | 9 场景 standard 1594 构件 / wide 1689 构件 |
| Blender 资产 | `assets/BRIDGE01_stage25_library.blend`（12,645,437 B，SHA256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d`） | 9 collection / 1594 对象 / 几何失败 0；**仅静止资产 + 装配父子层级，无动画曲线、无 Cycles 渲染** |
| 历史 Blender 资产 | `assets/BRIDGE01_bridge_library.blend`（1,761,988 B）、`assets/BRIDGE01_stage24_library.blend`（4,898,251 B） | Stage23 / Stage24 资产，保留未动 |
| 截图（11） | `renders/stage25/views/*.png`（9 场景 overview + ANIM/CMP 动画时刻） | 浏览器 QA 产物 |
| 抽查：Stage25 动态样片（3） | `renders/stage25/stage25_anim_showcase.mp4`（15.1 s / 1280×720 / 30 fps / 453 帧 / SHA256 `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c`）<br>`renders/stage25/stage25_construction_beam_demo.mp4`（14.17 s / 425 帧 / `932cec8f…`）<br>`renders/stage25/stage25_assembly_demo.mp4`（6 s / 180 帧 / `7fbb2da9…`） | **Three.js 逐帧捕获 + 编码（fps_capture 5–10），不是 Blender/Cycles 渲染，也不是 Remotion 成片**；逐帧 PNG 序列按约定不入库（`.gitignore`） |
| Remotion | `src/remotion/index.tsx`、`package.json`（`remotion:render` 脚本）、`renders/BRIDGE01_bridge_foundation_lesson.mp4` | **仅 Stage23（BRDG-01～04）的 12 s（360 帧 / 30 fps / 1280×720）教学短片**；Stage25 未新增 Remotion 组合/渲染代码（GAP-179） |
| 知识/课程 | `lessons/BRDG-09～14_*.md`、`knowledge/stage25/*`、`GENERIC_MODULES_INDEX.md`、`BRDG_01_14_TOTAL_INDEX.md` | BRDG-09～14 课程与专题齐全 |
| 验证报告 | `validation/stage25_model_structure_checks.json`、`stage25_extra_tests.json`、`stage25_browser_qa_report.json`、`stage25_blender_geometry_report.json`、`stage25_video_report.json`、`stage25_document_check_report.json` | 见 §3 |
| 日志 | `logs/stage25_*.log` | 7 类执行日志 |

> 注：审计无头视图显示 `stage25_model_dump.json` 实际 4,880,395/5,085,064 B 两个口径差异来自报告统计时点（导出日志 vs 后续提交/打包），本审计仅记录现象，不修改文件；使用时应重新校验文件哈希而非硬编码大小。

### 2.2 Stage23～25 验证证据与可信状态

| 阶段 | 状态证据 | 验证结果（源自已提交报告/JSON） |
|---|---|---|
| Stage23（BRDG-01～04） | `experiments/BridgeFoundation01/validation/archive_consistency_report.json`：`status` 正式归档/已通过独立审核，审核 SHA `2d8627e…`，归档提交 `ea1113b…`；`STAGE23_REPORT.md` | 5 场景 S/C/H/A/P（standard/wide）+ Blender/Three.js/视频/文档一致性；本轮未重跑 |
| Stage24（BRDG-05～08） | 报告 `STAGE24_REPORT.md` 仍写“开发完成/待独立审核”；`BRDG_01_14_TOTAL_INDEX.md` 经提交 `03b745f1b84bd53221c5451332bc27abe4ed5219`（2026-12-17，`docs(bridge): fix stage 24 review status in BRDG total index`）改为“独立审核通过，尚未正式归档/待正式归档”；**无 archive/stage24-* 分支** | 模型检查 480 总项 PASS 260 / FAIL 0 / NA 220；Node 58/58；负向 48/48；变体 29/29；哈希 8/8；SVG 22 检查；Blender 16/16（537 对象）；浏览器 52/52 + 16 截图；短验证视频 ok（均见 `STAGE24_REPORT.md`，本轮未重跑） |
| Stage25（BRDG-09～14） | `STAGE25_REPORT.md`：开发完成，等待独立审核；分支 `learning/bridge-foundation-03`（基线 `7af74da…`，开发提交 58ad23b→fa24313→97678e9→101568c→ab731a6→074370b→b9b477b→e47142c，最新为 03b745f） | 模型结构：18 次运行 total=1080，applicable=444，**PASS=444 / FAIL=0**，NA=636，allOk=true；扩展/边界/哈希/复用/API/真实性 **81/81 PASS**；Blender 9 collection/1594 对象/几何失败 0/29 项检查 PASS；浏览器 QA **46/46 PASS**、页面异常 0、11 截图；动态样片 3 段 ok=true（真实逐帧构件位移）；文档一致性 `stage25_document_check_report.json` **45/45 PASS** |

## 3. 进度分类（严格区分“已有规划/自测完成/正式验收”）

| 对象 | 定义/文档 | 技术资产 | 验证证据 | 分类 | 说明 |
|---|---|---|---|---|---|
| BRDG-01～04（Stage23） | 有 | 有 | 有（独立审核通过并归档） | **已完成且有证据（已归档）** | 桥梁基础已正式归档 |
| BRDG-05～08（Stage24） | 有 | 有 | 有（独立审核通过，但无归档分支/归档提交） | **部分完成（技术/审核完成；归档未完成）** | 状态在 `BRDG_01_14_TOTAL_INDEX.md`、README、INDEX、CHANGELOG 间不一致（§5） |
| BRDG-09～14（Stage25 开发交付） | 有 | 有（9 场景 1594 构件、Blender 静止库、3 段 Three.js 样片） | 有开发期自测证据，**无独立审核、无正式归档** | **已完成但证据不足（按验收口径）**：开发交付物基本完成，自测证据充分但未独立审核，且存在覆盖边界（GAP-174～181） | 未修改任何既有文件；不得宣称已验收/已归档 |
| 桥梁 Blender 动画（对象/相机关键帧、材质动画） | 有文字建议（BRDG-13 §7） | 无（仅静止 `.blend`） | 无 | **仅有规划或文字描述** | GAP-179 |
| 桥梁 Cycles 静帧/序列渲染 | 仅有工具研究文字 | 无 Cycles 场景/渲染产物 | 无 | **尚未开始** | 全仓库 Cycles 实际渲染仅 Stage35 2 张静帧；桥梁域零 Cycles 产物 |
| 桥梁 Remotion 成片（Stage25 内容） | 有接口预留（timeline schema） | 仅 Stage23 旧教学短片 | Stage23 有视频报告；Stage25 无 | **部分完成（旧版有，新内容仅有规划）** | Stage25 未引入 Remotion 新代码，GAP-179 |
| 桥梁受力/荷载路径可视化 | BRDG-13/Stage25 文档声明程序化运动学、无受力验证 | 无受力计算/力学可视化模块 | 无 | **仅有规划或文字描述（且禁止编造受力结果）** | GAP-166/168/174 等保持 OPEN |
| 桥梁材料质感、灯光、成片级镜头 | 无系统课程 | 无 | 无 | **尚未开始** | Stage36 候选内容 |

## 4. 相关历史 GAP 与未完成验证（全局 `00_Overview/GAPS.md` 逐行核对）

- GAP-114（桥梁基础验证范围/阶段覆盖）OPEN；GAP-157～165（Stage23 桥梁基础缺口）全部 OPEN；GAP-166～173（Stage24 缺口，含 166 索体系教学几何未验算、167 悬链线教学近似、168 地基/支座未验算、169 构件库盒体近似、170 单机表达/无 IFC/性能基线、171 短验证视频为截图蒙太奇、172 综合验证范围有限/Stage25 未开展、173 SVG 非施工图）全部 OPEN。
- GAP-174～181（Stage25 新增，全部 OPEN）：174 施工仿真/工艺与悬索桥施工；175 桥面系附属工程验算；176 桥面系桥型覆盖；177 环境教学近似；178 装配无旋转/无子装配/无碰撞；179 动画未接 Remotion/Blender/wide 轨道；180 综合场景单一组合；181 通用模块跨领域调用与工程计算未验证。
- 未完成验证：任何承载力/抗震/抗风/疲劳/稳定/基础/支座力学验算、真实索力/找形、施工安全与规范符合性均未做；不得标记 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- 审计时全局表：CLOSED 仅 GAP-001～005、017、063 共 7 条；GAP-114、157～181 均为 OPEN。

## 5. 审计发现的桥梁状态不一致（只读记录，未修改）

| 编号 | 位置 | 表述 | 与事实/其他文件的冲突 |
|---|---|---|---|
| B-01 | `experiments/BridgeFoundation01/README.md` 首部 | Stage24“待独立审核”、Stage25“待开展” | 与 `BRDG_01_14_TOTAL_INDEX.md`（Stage24 审核通过未归档、Stage25 开发完成待审核）和 `STAGE25_REPORT.md` 矛盾；README 明显早于 Stage25 开发 |
| B-02 | `00_Overview/INDEX.md` L8、L2687；`00_Overview/CHANGELOG.md` L186/L188 | Stage24 仍为开发完成/待独立审核；INDEX 顶部“当前索引维护分支”仍指向 `learning/bridge-foundation-02` | 05b745f 之后 Stage24 已改为“独立审核通过，尚未正式归档”，但 INDEX/CHANGELOG 未同步；INDEX 无 Stage25 专节，CHANGELOG 无 Stage25 开发/待审核条目 |
| B-03 | `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 进度板 L319 | BRDG 行“Stage25 待开展” | 与 Stage25 已开发并提交的 9 场景/1594 构件/验证报告不符 |
| B-04 | `experiments/BridgeFoundation01/validation/archive_consistency_report.json` | 只覆盖 Stage23 归档一致性 | Stage24/25 无对应归档一致性报告，无法以自动化报告判定其归档状态 |
| B-05 | Stage24 审核结论来源 | 仅见提交 03b745f 的提交信息与 `BRDG_01_14_TOTAL_INDEX.md` 表格文案，未见独立审核报告文件或审核 SHA | Stage24“独立审核通过”的独立证据链不完整，需审核方确认 |

处理建议：上述均属历史文档同步问题；在未获独立审核确认前，不应在 Stage36 或路线文档中把 Stage24/25 写成“已归档”。本审计不修改它们。

## 6. GATE B 结论

1. **BRDG-09～14 不是“只有规划”**：课程文件（6 篇 lessons + 6 篇 knowledge + 索引）、参数化代码、9 场景模型、Blender 静止库、Three.js 场景、3 段动态样片、6 份 JSON 验证报告均已存在于仓库并随归档基线保留；开发期自测结果可查。
2. **BRDG-09～14 也远未到“已验收/已归档”**：未独立审核、未正式归档，且存在 GAP-174～181 的覆盖/验证边界；路线板“待开展”、README“待开展”均与事实不符，但不能反向当作验收结论。
3. **桥梁域已掌握**：桥型/结构体系/构件/装配/施工阶段/环境/运动学展示的代码化表达与几何-关系-运动学自测；Stage23 有 Remotion 旧教学短片经验。
4. **桥梁域仍缺失**：Blender 内动画驱动、Cycles 静帧与序列渲染、材质/灯光/电影级镜头、Remotion 新成片编排、受力与荷载路径的正确可视化边界、跨引擎（Blender/Three.js/源数据）逐元素数值一致性验证（Stage35 的方法可以借鉴，但桥梁域尚未做）。
5. **对下一主线的判断**：桥梁不是“需要从头再学一遍”的领域，但**非常适合作为 Stage36 的综合表现/渲染主线**（见 `STAGE36_PROPOSED_CURRICULUM.md`），前提是只读复用 BRDG-01～14 资产、不修改 Stage23～25 文件、不宣称未获审核的状态。

## 7. 证据清单

| 证据 | 路径 |
|---|---|
| 总路线/索引/变更记录 | `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`INDEX.md`、`CHANGELOG.md`、`GAPS.md` |
| 桥梁定义与状态 | `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md`、`README.md`、`GENERIC_MODULES_INDEX.md`、`STAGE24_REPORT.md`、`STAGE25_REPORT.md`、`STAGE24_GAPS.md`、`STAGE25_GAPS.md` |
| 课程与知识 | `experiments/BridgeFoundation01/lessons/BRDG-09～14_*.md`、`knowledge/stage25/*` |
| 验证 JSON | `experiments/BridgeFoundation01/validation/stage25_*.json`、`stage24_*.json`、`archive_consistency_report.json` |
| Git 证据 | `git ls-remote origin`；`git log learning/bridge-foundation-03`；`git show 03b745f1b84bd53221c5451332bc27abe4ed5219` |
| 样片/资产 | `experiments/BridgeFoundation01/renders/stage25/*.mp4`、`assets/BRIDGE01_stage25_library.blend`、`src/remotion/index.tsx`、`package.json` |