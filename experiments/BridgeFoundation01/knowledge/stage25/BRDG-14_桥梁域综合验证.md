# BRDG-14 桥梁域综合验证

> Stage 25 · Bridge Foundation 03 ｜ 课程编号 BRDG-14 ｜ 场景前缀 `CMP` ｜ 真实性等级 **STRUCTURE_VALIDATED**；程序化施工/动画部分运动学上限 **KINEMATICS_VALIDATED** ｜ 不得标记 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. 学习目标

验证 BRDG-01～13 是否形成一个**可复用、可扩展、可调用**的桥梁基础知识与资产体系：

- 建立一座综合桥梁场景，至少包含：桥梁主体结构、桥面系、附属设施、桥墩与基础、支座、主要连接节点、道路、河流/水域、地形、周边环境、至少一个施工阶段、至少一个动态结构展示过程；
- 按模型/装配/动画/场景/资产五个维度做验证（构件完整性与唯一标识、几何有效、坐标单位统一、空间冲突；连接关系、定位、拆解组合、状态可复现；运动真实发生、起终点/顺序正确、协同、无跳变、可复现；桥路衔接、桥河匹配、桥地协调、无明显穿地悬空错位；Blender 可读、Three.js 可加载、复用 Stage 23/24 资产、不重复造轮子、可从统一数据结构重建）；
- 沉淀“桥梁域总索引（BRDG-01～14）”与“通用模块 / 专用模块索引”，为跨领域（机械、建筑、城市、地形）共享技术底座。

## 2. 基础概念

- **综合场景（comprehensive scene）**：由多个独立模块通过 `generic/scene_composer.js` 组合而成：`createComposer → composeModule(module) → finalizeComposer()`；组合时检测模块 ID 冲突、关系引用完整性，并返回模块索引（`module_id / domain / prefix / components / relations / start_index`）。
- **统一数据源（single source of truth）**：`model25.build('CMP')` 从参数与模块生成统一模型 → 同一份 JSON dump 驱动 Blender、Three.js、测试与文档；`hash / hash_full` 用于确定性校验。
- **可复用性（reuse）**：CMP 不新建一套结构/桥面/环境，而是直接调用 BRDG-09（桥面系）、BRDG-10（结构与装配）、BRDG-12（环境）模块；对应检查 M05。
- **真实验证等级**：`truthfulness_level = STRUCTURE_VALIDATED`、`grading_ceiling = KINEMATICS_VALIDATED`，教学假设标记 `teaching_assumption = true`；DECK/ASM/CON*/ENV*/ANIM/CMP 全场景均扫描不得出现 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 文本（`truth_labels` 12 项测试 PASS）。

## 3. 结构组成

`CMP`（standard）**221 构件 / 125 语义关系**，哈希 `1b3e315f`（wide：239 构件、`22cb8283`）。由 3 个组合模块生成：

| 模块 ID | 来源 | 构件数 | 关系数 | 起始索引 | 内容 |
|---------|------|--------|--------|----------|------|
| `BRDG-M09-M10-STRUCTURE-AND-DECK` | BRDG-10 结构 + BRDG-09 桥面系 | 147 | 123 | 0 | 桩基/承台/墩柱/盖梁/桥台/台帽/支座/纵梁/横隔板/桥面板/防水/铺装/伸缩缝/护栏/人行道/路缘石/排水/照明/标线/标志/检修通道/电缆管线/引道衔接 |
| `BRDG-M12-ENVIRONMENT` | BRDG-12 环境 | 73 | 2 | 147 | 地形 patch（9）、河流（4）、道路（48）、周边环境（树 4/侧、建筑 4 等） |
| `BRDG-M13-HOIST-AUX` | BRDG-13 动画辅助 | 1 | 0 | 220 | `CMP-HOIST-01`（吊装/约束跟随示意块体，非真实设备，初始位于 2 号纵梁顶上方 2300 mm） |

分组：`comprehensive.component_groups` = `structure_and_deck / accessories / environment`。图层分布：foundation 5、substructure 7、bearing 12、deck_slab 8、girder 8、diaphragm 18、pavement 8、waterproof 8、joint 3、barrier 4、sidewalk 4、curb 4、drain 18、lighting 12、marking 10、sign 4、walkway 4、conduit 8、approach 2、terrain 9、river 4、road 48、surrounding 11、construction_aux 1。

综合场景同时携带四套系统：`assembly_system`（221 节点，装配/拆解演示）、`construction`（2 阶段，7 s 施工片段）、`animation`（8 s 展示时间轴）、`environment`（环境摘要）。

## 4. 常见类型

- **施工片段（`CMP-S1 / CMP-S2`，0–7 s）**：
  - `CMP-S1` 第一跨纵梁吊装（`lift_travel_lower`，起升高度 6500 mm，0–4.2 s）；
  - `CMP-S2` 防撞护栏安装（4.2–7 s）。
- **展示时间轴（8 s / 30 fps / 11 轨道：10 物体 + 1 镜头）**：
  - 6 条 `multi_component_coordinated`（护栏组 4 构件、纵梁协同组 2 构件、铺装组 2 构件、防水组 2 构件等）；
  - 1 条 `single_component_motion`（`CMP-GIRDER-S1-02`，提升 1400 mm，2–7 s）；
  - 1 条 `constraint_follower`（`CMP-HOIST-01`）；
  - 2 条 `layer_reveal`（铺装/防水分层）；
  - 1 条 `kind=camera`（3 个关键帧）。
  - 约束：`CMP-CONSTRAINT-HOIST`（`fixed_offset`，leader=`CMP-GIRDER-S1-02`，follower=`CMP-HOIST-01`，`offset_mm=[0,0,0]`，窗口 [2, 7] s）。
  - 事件：`EVT-01 phase(0) / EVT-02 phase(1) / EVT-03 phase(2) / EVT-04 phase(5) / EVT-05 camera_motion(8)`。
- **装配演示**：直接复用 `ASM` 的通用装配系统表达（221 节点，节点 ID = 构件 ID）。
- **环境**：`env_type = plain_river`，`pier_in_water: P1 in_water=true`；桥面 0 mm、地形顶 -1500 mm、水位 -2600 mm、河中心 x=12000、桥长 24000、左右引道各 20000、纵坡 ±0.075。

## 5. 三维建模方法

- `src/core/stage25/bridge_comprehensive.js`（`BRDG-M14`）：
  1. `Cmp.createComposer({scene_id:'CMP', …})`；
  2. `composeModule` 依次加入结构与桥面模块（`Asm.buildBridgeStructure` + `Deck.buildDeckAccessories`）、环境模块（`Env.buildEnvironmentGeometry(tmp, p, info)`）、吊装辅助模块（查找 `CMP-GIRDER-S1-02` 中心后在其上方 2300 mm 生成 `CMP-HOIST-01`）；
  3. `finalizeComposer(composer)` 将模块构件/关系合并到 `out` 并写入 `comprehensive.composer_summary / modules / component_groups`；
  4. 基于合并后的 221 构件构建装配系统与装配演示（`Asm.buildAssemblySystem` + `buildAssemblyDemo`）；
  5. 生成 2 阶段施工序列（`Seq` 通用建设序列结构）与 8 s 动画时间轴（`Kin` 通用时间轴结构）。
- 所有构件保持统一字段（`id / type / category / group / layer / bbox / center / connection_points / attrs / display`）与统一坐标系/单位（mm，X 顺桥向、Y 横桥向、Z 向上）。

## 6. 参数化设计方法

- 参数源：`B25.scenes.CMP` 继承 `common` 与 `variants`（standard/wide），场景专有参数包括 `terrain_x_min_mm=-36000 / terrain_x_max_mm=60000 / terrain_patch_count_per_side=4 / building_count=4 / tree_count_per_side=4 / road_grade=0.075`、`construction_duration_s=7`、`animation_duration_s=8`、`fps=30`。
- `validateParams('CMP', …)` 统一检查未知键、bounds、正时长/帧率与非有限值（`tests/stage25_extra_tests.mjs` 中 `girder_width_mm=-900` 被拒绝、合法 `pavement_thickness_mm` 覆盖改变哈希）。
- 模块化参数：结构与桥面模块读取同一组桥面/下部参数，环境模块读取地形/河流/道路/周边参数；`wide` 变体自动得到 239 构件。
- 确定性：同一参数重复构建，`hash/hash_full`、全部构件 JSON 完全一致（`M04`、`HASH-DET-CMP`）。

## 7. 空间关系

- 坐标/单位：全部构件统一 mm，桥面铺装顶面 = 0 mm；数据层 mm、展示层 m（Three.js 场景与 Blender 脚本唯一换算点）。
- 桥—路：左右引道内端与桥台/桥面衔接（`E05` 同类检查在 CMP 中由环境模块的 spatial 台账与通用检查覆盖）。
- 桥—河—地形：P1 位于河道中、基础按河床顶面校核、桥面板不穿地（环境模块继承 BRDG-12 检查逻辑；CMP 的 `env_summary` 与 `structure_refs` 提供对位证据）。
- 构件间空间冲突：通过统一 bbox/角点一致性（`U03`）、结构关系覆盖（`U11`，无孤立结构构件）与装配约束（221 节点 `validateAssembly` ok）验证无“明显空间冲突/错位”；未做精确碰撞检测（GAP-178）。
- 装配/施工/动画对位的坐标系一致：施工目标位=装配静止位=动画 `offset=0` 起始位。

## 8. 动画或交互方法

- **三模式交互**（`stage25_scene.js`）：CMP 同时具备装配、施工序列、动画时间轴三个分区——装配分区可拖动装配/拆解进度；时间轴分区可在“施工序列（7 s）”与“动画时间轴（8 s，含镜头轨道与物体轨道开关）”之间切换，支持播放/暂停/继续/回放。
- **API**：`window.BRIDGE25` 的 `setAssemblyState / setTimelineSource / setTime / play / pause / resume / replay / advance / setCameraMotion / setObjectMotion / probe / meshPositions`；Node 侧 `model25.evaluateAt(model, t)` 可分别求值施工（`r.construction`）与动画（`r.animation`），同一模型互不干扰（`M03`）。
- **浏览器实测**（`validation/stage25_browser_qa_report.json`）：CMP 的 load / layer_visibility / explode / assembly_demo / timeline_motion（construction + animation）/ motion_channels / variant 全部 PASS；截图 `renders/stage25/views/CMP_standard_overview.png`、`CMP_animation_t6.5.png`。
- **复现性**：同一 t 重复求值结果一致；`meshPositions` 可用于逐构件核对。

## 9. Blender 实现方法

- `tests/stage25_blender_check.py` 读取 dump，为 `STAGE25_CMP` 建立 collection（221 对象，含 `CMP-HOIST-01`），全部闭合网格、几何失败 0、包围盒最大误差 ≤ 0.001614 mm；
- 建立 `ASM_ROOT_CMP` 装配父子层级（221 节点全部对应本场景对象，装配/拆解顺序各 221 项）；
- 资产 `assets/BRIDGE01_stage25_library.blend`（9 collection / 1594 对象），Blender 4.5.10 后台读取并保存成功，SHA256 记录在 `validation/stage25_blender_geometry_report.json`。

## 10. Three.js 实现方法

- `src/scenes/stage25.html` + `stage25_scene.js`：窗口 `BRIDGE25` 就绪条件 `window.BRIDGE25.ready === true && window.__ready === true`；CMP 加载后 `probe()`：`nonBackgroundRatio=0.3084`、`glError=0`、`meshCount=221`。
- Three.js 场景只从 `model25.js` 取数据，不复制任何建模逻辑；展示层以 `MeshStandardMaterial` 盒体渲染，透明/非结构构件透明度受限。
- 回归验证：`stage25_browser_qa.mjs` 逐场景切换并做图层/拆解/装配/时间轴/变体与页面异常检查，46/46 PASS，`pageErrors=[]`。

## 11. 常见错误

1. **综合场景另起一套建模代码**：会导致与 BRDG-09～13 不一致、重复造轮子；本阶段 CMP 只通过 `scene_composer` 组合既有模块（M05、`REUSE-DECK-*`、`REUSE-STRUCT-ASM-CMP` 验证）。
2. **组合模块 ID 冲突/关系引用断裂**：`composeModule/finalizeComposer` 与 `model25.build` 会检测并抛错；M01/M06 校验无重复、无跨模块 ID 冲突。
3. **综合场景声称“全部验证通过”**：只能声明 `STRUCTURE_VALIDATED` + 运动学上限 `KINEMATICS_VALIDATED`；不能出现 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
4. **把 CMP 的 2 阶段施工片段当成完整施工**：它只是综合场景中的代表性片段，完整施工演示在 `CONB/CONC`。
5. **只验证单一数据源而跳过资产/浏览器链路**：必须同时通过模型检查、Blender、Three.js、浏览器 QA、视频与文档一致性检查，形成可追溯证据链。
6. **忽略空间冲突检查的边界**：本阶段验证的是关系与包围盒/装配位姿层，未做精确几何碰撞（GAP-178）。

## 12. 验证方法

| 验证维度 | 方法 / 证据 | 结果 |
|----------|-------------|------|
| 模型验证 | U01–U12、M02/M06；`stage25_checks.js`；`validation/stage25_model_structure_checks.json` | 全部 PASS |
| 装配验证 | A01–A09 在 CMP 适用；`validateAssembly` ok；浏览器 `assembly_demo` PASS；Blender 装配层级 221 节点 | PASS |
| 动画/施工验证 | C01–C08（施工 2 阶段）、T01–T09（动画 11 轨道）；CMP `timeline_motion`（construction+animation）与 `motion_channels` PASS | PASS |
| 场景验证 | 环境模块 E 项在 CMP 适用（env 标志）；`env_summary / spatial`；REGR-ENV 三环境 PASS | PASS |
| 资产验证 | Blender 9 collection / 1594 对象 0 失败；Three.js 9 场景加载 0 错误；Stage 23/24 坐标与单位复用（`meta.stage23_24_reuse`） | PASS |
| 综合/回归 | M01–M06；`tests/stage25_extra_tests.mjs`（reuse 15、api 6、hash 19、truth 12、boundary 29） | 81/81 PASS |
| 文档/证据一致性 | `tests/stage25_check_documents.mjs` → `validation/stage25_document_check_report.json` | 见报告 |

- 汇总数字：模型检查 18 次运行 total=1080 / applicable=444 / PASS=444 / FAIL=0；extra tests 81/81；browser QA 46/46；Blender 29 项检查 PASS；动态样片 3 个 `ok=true`。

## 13. 可复用模块

- **通用模块（全领域）**：`GEN-ASM-01`（装配系统）、`GEN-CON-01`（多阶段施工/流程序列）、`GEN-ROAD-01`（道路）、`GEN-WAT-01`（河流与水域）、`GEN-TER-01`（地形）、`GEN-KIN-01`（运动与时间轴）、`GEN-CMP-01`（场景组合）。索引见 `experiments/BridgeFoundation01/GENERIC_MODULES_INDEX.md` 与 `knowledge/stage25/README.md`。
- **桥梁专用模块**：`BRDG-M09`（桥面系）、`BRDG-M10`（装配定义）、`BRDG-M11`（施工定义）、`BRDG-M12`（环境组合）、`BRDG-M13`（展示时间轴）、`BRDG-M14`（综合组合）。
- **综合场景本身**是复用示范：结构+桥面（M09/M10）+环境（M12）+动画辅助（M13-HOIST）经 `scene_composer` 组合为一个 221 构件、带装配/施工/动画/环境四套系统的场景。

## 14. 与其他课程的关联

- **BRDG-09～13**：CMP 是所有前序课程的集成验证对象——桥面系（DECK）、装配（ASM）、施工（CONB/CONC 的通用序列结构）、环境（ENVP 环境参数与模块）、动画（ANIM 的 kinematics 数据结构）。
- **BRDG-01～04（Stage 23）**：桥梁分类/组成/总体布置/梁桥与拱桥概念、坐标系与命名规范（`CONVENTIONS.md`）、`ARCHKB.units` 与 `classifier.js` 被继承使用。
- **BRDG-05～08（Stage 24）**：斜拉桥/悬索桥/下部结构/构件库的分类型、分图层、接口与证据链模式被本阶段沿用；`stay_cable` 构件类型与 Stage 24 拉索语义对齐；Stage 24 的 GAP-171/172 在本阶段得到部分推进（真实逐帧动画、综合场景），但旧 GAP 不关闭。
- **BRDG-01～14 总索引**：见 `BRDG_01_14_TOTAL_INDEX.md`（本阶段新增）。
- **未来领域**：通过 `GENERIC_MODULES_INDEX.md` 的通用能力表，机械/建筑/城市/地形领域可直接调用 `GEN-*` 模块，而不复制桥梁代码。

## 15. 尚未解决的问题

- **综合场景只有一种桥型/环境组合**：`CMP` 为“两跨梁桥 + 平原河流”，未覆盖斜拉桥/悬索桥/山谷/城市同场综合，也未建立“多桥型同场地”场景（GAP-180）。
- **跨领域真实调用未验证**：`GEN-*` 通用模块尚无机械/建筑真实项目的集成实例，仅通过 API 契约与桥梁场景间接验证（GAP-181）。
- **精确碰撞/空间冲突检测缺失**：目前用关系、包围盒、装配位姿与“不穿地/不悬空”近似判断，未做网格级碰撞或拆解路径碰撞（GAP-178）。
- **综合场景动画仅覆盖 standard 轨道成员**，未对 wide 变体扩展轨道；CMP 施工片段仅 2 阶段，非完整施工流程（GAP-179/GAP-174）。
- **未做工程计算与规范审查**：全体系真实性上限为 `KINEMATICS_VALIDATED`（仅程序化运动学），未做承载力、稳定、索力、施工安全、排水/照明/防撞等级等任何工程验算（GAP-175/GAP-181）。