# BRDG-13 桥梁结构展示动画

> Stage 25 · Bridge Foundation 03 ｜ 课程编号 BRDG-13 ｜ 场景前缀 `ANIM`（并在 `CMP` 中复用动画时间轴） ｜ 运动学上限 **KINEMATICS_VALIDATED**（仅时间顺序、位姿、约束、轨迹），模型整体 **STRUCTURE_VALIDATED** ｜ 禁止用静态截图拼接冒充动画。

## 1. 学习目标

建立适合三维工程纪录片、工程科普和结构展示影片使用的桥梁动画能力，并研究/整理：

- 动画类型：整体结构展示、构件分解与组合、内部构件逐层显现、施工顺序演示、跨越地形环境展示、局部节点特写、不同结构类型对比、构件运动与装配过程；
- 动画技术：时间轴管理、关键帧、插值方式、路径运动、构件定位、约束运动、父子对象运动、多构件协同运动、场景状态切换、镜头运动、运动节奏、动画事件触发、动画暂停/继续/回放；
- 制作并验证一段 **16:9** 短展示动画：画面清楚、构件层级明确；至少一次真实构件运动、一次多构件协同运动、一次结构拆解/组合、一次桥梁与环境空间展示；镜头运动与物体运动可分别控制；
- 研究 Blender / Three.js / Remotion 各自适合负责的部分。

## 2. 基础概念

- **时间轴（timeline）**：`generic/kinematics.js` 定义 `generic-kinematics-timeline-v1`：`timeline_id / duration_s / fps / tracks / events / constraints`。
- **轨道（track）**：`kind='object'`（物体轨道，目标为构件 ID）或 `kind='camera'`（镜头轨道，关键帧含 `position_mm / target_mm`）；两种轨道严格分离、可分别开关（`T02/T08`）。
- **角色（role）**：`single_component_motion`（单构件位移）、`multi_component_coordinated`（多构件协同）、`layer_reveal`（分层显现/拆解）、`constraint_follower`（约束跟随）、镜头轨道无 role。
- **关键帧与插值**：关键帧 `{t_s, offset_mm}` 或相机 `{t_s, position_mm, target_mm}`；插值支持 `linear / easeInOutCubic / easeInOutSmooth`，本项目主体使用 `easeInOutCubic`（缓入缓出，节奏柔和）。
- **约束运动**：`fixed_offset`（刚性随动）：在 `active_window_s` 内 follower 偏移 = leader 偏移 + `offset_mm`，窗口外按自身轨道；窗口边界连续（`T06`）。
- **事件触发**：`events`（`phase / stage_switch / explode / camera_motion`）按时间触发一次、不重复（`T07/T09`）。
- **播放控制**：`createPlayback(timeline)` 提供 `play / pause / resume / replay / seek / step / evaluate`，`t` 越界钳制。
- **按需开关**：`evaluateTimeline(timeline, t, {cameraMotion, objectMotion})` 可分别关闭镜头或物体偏移，同时返回 `camera` 与 `object_offsets`。

## 3. 结构组成

`ANIM` 场景（standard）**215 构件 / 125 关系**，环境为 `plain_river`（地形 7 patch，x −30000～54000；河流 4；道路 48；周边 8）；含 1 个动画专用辅助构件 `ANIM-HOIST-01`（`hoist_block`，`construction_aux` 层，位于 2 号纵梁中心上方 2300 mm）。哈希：`339bc016`（standard）/ `528feb13`（wide，233 构件）。

时间轴 `ANIM-SHOWCASE-TIMELINE`：**15 s / 30 fps / 26 条轨道（25 物体 + 1 镜头）**：

| 轨道组 | 数量 | role | 内容 |
|--------|------|------|------|
| 防撞护栏 | 4 | `multi_component_coordinated` | 4 片护栏（`ANIM-BARRIER-L-S1 / R-S1 / L-S2 / R-S2`）同组同步抬升/回装（`deck_accessory_layer`） |
| 铺装层 | 8 | `layer_reveal` | 8 块铺装层分层抬升/回装（`pavement_layer_group`） |
| 防水层 | 8 | `layer_reveal` | 8 块防水层分层抬升/回装（`waterproof_layer_group`） |
| 纵梁协同组 | 3 | `multi_component_coordinated` | 3 片纵梁同步提升 1800 mm（`girder_group_lift`） |
| 单构件运动 | 1 | `single_component_motion` | `ANIM-GIRDER-S1-02` 提升 1400 mm（`TRK-OBJ-GIRDER-S1-02`） |
| 约束跟随 | 1 | `constraint_follower` | `ANIM-HOIST-01` 自身静止轨道，在 [4, 12.5] s 内随 `ANIM-GIRDER-S1-02` 刚性随动 |
| 镜头 | 1 | — | `kind=camera`，3 个关键帧路径运动（可单独关闭） |

事件 9 个：`EVT-01 phase(0) / EVT-02 stage_switch(1.5) / EVT-03 phase(2) / EVT-04 explode(4) / EVT-05 phase(4) / EVT-06 phase(7.5) / EVT-07 phase(11) / EVT-08 phase(13) / EVT-09 camera_motion(15)`。约束：`ANIM-CONSTRAINT-HOIST`（`fixed_offset`，leader=`ANIM-GIRDER-S1-02`，follower=`ANIM-HOIST-01`，`offset_mm=[0,0,0]`，窗口 [4, 12.5] s）。`animation_info` 提供 `coordinated_groups / single_motion_target / constraint_leader / constraint_follower / phases / camera_separately_controllable / object_motion_separately_controllable` 等摘要。

## 4. 常见类型与工具分工（研究结论）

| 动画类型 | 本阶段实现方式 |
|----------|----------------|
| 桥梁整体结构展示 | `ANIM` 环境 + 主体/桥面系全模型，镜头轨道环绕展示 |
| 构件分解与组合 | 护栏协同抬升、纵梁提升、铺装/防水分层显现后回装（`T04/T05`） |
| 内部构件逐层显现 | 铺装/防水层分层轨道 + 浏览器图层显隐 |
| 施工顺序演示 | 由 BRDG-11 的 `CONB/CONC` 施工序列承担（`ANIM` 不重复施工内容） |
| 跨越地形环境展示 | `ANIM` 内置 `plain_river` 环境（河/路/地形/周边） |
| 局部节点特写 | 装配系统 `assembly_demo.critical_joints` + 浏览器视图切换/缩放（教学可用；未单独做成时间轴轨道） |
| 不同结构类型对比 | 通过场景切换（DECK/ASM/CONC/ENVP/ENVV/ENVU）与 Stage 23/24 各桥型对照；未做同屏分屏对比动画 |

**Blender / Three.js / Remotion 分工评估**：

- **Three.js（已实际用于本阶段样片）**：实时场景、分层显隐、装配状态与时间轴驱动的逐帧渲染，适合教学交互验证与逐帧捕获。
- **Blender（已用于资产与几何验证）**：高保真离线渲染、复杂材质灯光与正式成片；本阶段只导出静止态资产，未做 Blender 动画驱动（GAP-179）。
- **Remotion（未在本阶段引入依赖）**：适合影片级时间轴编排（字幕、转场、多片段剪辑、配音对位）。当前通过 `timeline` 的 `schema` 与 `events/constraints` 数据结构为未来 Remotion 接入预留接口；本阶段不引入新依赖（GAP-179）。

## 5. 三维建模方法

- 场景复用 `ENV.buildEnvironment`（plain_river）+ 桥面系/结构构件；动画专用 `ANIM-HOIST-01`（2600×1400×600 mm 盒体）以 `Lib.box` 生成，`attrs.animation_only=true`，标明“吊装/约束跟随示意块体，不代表真实设备”。
- **运动定义方式**：不在几何上打关键帧，而是把每个构件的位移轨迹写成时间轴 `tracks[].keyframes[].offset_mm`；示例（单构件）：`0 s [0,0,0] → 4 s [0,0,0] → 6 s [0,0,1400] → 10.5 s [0,0,1400] → 12.5 s [0,0,0] → 15 s [0,0,0]`。
- **约束建模**：`constraints` 定义 `fixed_offset`；`evaluateTimeline` 先求各物体轨道偏移，再在窗口内覆盖 follower 偏移为 `leader + offset_mm`，并记录 `active_constraints`。
- **事件建模**：`events` 按 `t_s` 排序，求值时筛选 `event.t_s <= t` 的事件作为 `fired_events`（不重复触发）。
- **相机路径**：镜头轨道关键帧位置/目标点（mm，Z 向上），由展示层换算为 m。

## 6. 参数化设计方法

- 参数：`ANIM.duration_s=15`、`fps=30`（`B25.bounds.duration_s ∈ [2,120]`、`fps ∈ [24,60]`，非正数被拒绝）；环境参数同 ENVP 但范围缩小（`terrain_x_min_mm=-30000`、`terrain_x_max_mm=54000`、`terrain_patch_count_per_side=3`，树 3/侧、建筑 2）。
- `track` 关键帧与构件 ID 由 `bridge_showcase.js` 按构件生成规则推导（护栏/铺装/防水/纵梁 ID 列表），不手写构件坐标。
- `model25.build('ANIM',{variant:'wide'})` 自动扩展至 233 构件（加宽桥面新增铺装/防水/护栏/纵梁相关构件是否进入轨道由 builder 决定；当前 wide 变体构件数增加但对轨道成员表不变——见 §15 GAP-179 备注）。
- 边界：关键帧时间必须单调非降、位移向量有限；`validateTimeline` 校验轨道/关键帧/事件/约束合法性（`T01`、`REGR-KINEMATICS-TIMELINE`）。

## 7. 空间关系

- 坐标系/单位与其他场景一致（mm，X 顺桥向、Y 横桥向、Z 向上；桥面 0）。物体轨道仅叠加 `offset_mm`，不改基础几何。
- 单构件/协同组的位移方向为 Z 向抬升（护栏/纵梁/铺装/防水），拆解演示后回装归零；`ANIM-HOIST-01` 初始位于纵梁 S1-02 中心上方 2300 mm，随动窗口内与纵梁保持固定相对位置（同偏移）。
- 相机轨道以 `position_mm / target_mm` 在场景空间（m 换算后）运动；关闭镜头运动后，时间轴不再覆盖相机位姿（`camera_override_defined=false`），但相机不会自动复位，而是停留在最后一次镜头 override 位姿，需点击视图按钮（`setView`）或切换场景才恢复默认视角；关闭物体运动后构件回到静止位（`T08`）。
- 场景内环境（地形/河/路/周边）与结构构件空间关系继承 BRDG-12（不穿地、净空为正、引道衔接）。

## 8. 动画或交互方法

- **时间轴 API**：`Kin.createTimeline / validateTimeline / sampleTrack / evaluateTimeline / trackDisplacement / createPlayback / interpolate`。
- **浏览器交互**：`stage25.html` 选择 ANIM 后显示时间轴分区：时间滑条、播放/暂停/继续/回放、镜头运动复选框、物体运动复选框；`window.BRIDGE25` 提供 `setTime / play / pause / resume / replay / advance / setCameraMotion / setObjectMotion / getInfo / probe / meshPositions`。
- **逐帧样片**：`renders/stage25/stage25_anim_showcase.mp4`：15 s、1280×720（16:9）、30 fps 输出（按 10 fps 捕获 151 帧逐帧渲染后编码为 30 fps H.264，`validation/stage25_video_report.json`：151 帧中 111 帧存在位移中的构件、单帧最多 25 个构件位移、`ANIM-GIRDER-S1-02` 出现 31 个不同位置、同一 t=6.5 s 重复求值 0 节点差异）。
- **截图**：`renders/stage25/views/ANIM_standard_overview.png`、`ANIM_animation_t6.5.png`。

## 9. Blender 实现方法

- 资产：`STAGE25_ANIM` collection 215 对象（含 `ANIM-HOIST-01`），全部闭合网格，几何失败 0；构件自定义属性与模型一致，便于在 Blender 内按轨道目标重建关键帧动画。
- 本阶段**未在 Blender 内生成/导出动画**（未验证 Blender 动画曲线、材质动画、Eevee/Cycles 渲染），仅验证静止资产可读（`GAP-179`）。
- 建议未来路径：把 `animation.tracks` 的 `offset_mm` 关键帧映射为 Blender 对象 `location` 关键帧（m 单位、+Z 向上），镜头轨道映射为相机 `location / rotation_euler` 运动，再用 Eevee 做离线渲染。

## 10. Three.js 实现方法

- `stage25_scene.js` 在 `mode='timeline'` + `timelineSource='animation'` 时调用 `Model.evaluateAt(currentModel, t, {cameraMotion:true})`：
  - `object_offsets` 叠加到各网格 `baseCenter`（`objectMotionEnabled=false` 时强制置零）；
  - `camera`（`defined=true`）时用 `position_mm/target_mm` 覆盖相机位姿（`cameraMotionEnabled=false` 时忽略该覆盖、不再随轨道更新，但不会自动恢复默认相机位姿，需 `setView`/视图按钮或切换场景复位；并非自动切换到另一套独立的“用户轨道视角”）；
  - 时间由 `requestAnimationFrame` 的 `delta` 驱动 `playback.step(dt)`，`advance(seconds)` 用于自动化步进。
- `probe()` 返回 `movedMeshes` 作为逐帧“物体是否真实运动”的度量。
- 浏览器 QA（`validation/stage25_browser_qa_report.json`）：`ANIM` 的 `timeline_motion` 与 `motion_channels` 均 PASS（物体关闭→`movedMeshes=0`；镜头关闭→`camera_override_defined=false`；play→advance 推进 2 s、pause/resume/replay 状态正确）。

## 11. 常见错误

1. **用静态截图拼接/镜头推拉冒充构件动画**：`T03/C07` 校验物体 `offset_mm` 真实变化；样片 `validation/stage25_video_report.json` 逐帧统计位移网格数。
2. **镜头轨道与物体轨道混在同一通道**：`T02` 要求 `kind=camera` 与 `kind=object` 分离；`T08` 验证开关互不影响。
3. **约束跟随窗口边界跳变**：`fixed_offset` 若在窗口外不连续（如 leader 在边界有位移）会跳位；`T06` 校验窗口边界连续性；`ANIM` 将约束 `offset_mm` 设为 `[0,0,0]`、leader 在窗口起止时刻偏移为 0，保证连续。
4. **多构件协同运动不同步**：同组构件的位移向量/时序不一致会“散架”；`T04` 检查同组同步；`ANIM` 把铺装层与防水层拆为两个独立协同组（`pavement_layer_group`、`waterproof_layer_group`）避免不同位移混组。
5. **拆解后不回装**：`T05` 要求“抬升→保持→回装归零”。
6. **事件重复触发或时间倒流**：`T07/T09` 检查事件按时间触发且不重复、`t` 越界钳制。
7. **宽变体轨道目标缺失**：`wide` 变体构件数增加，但轨道成员表未自动扩展——目前仅用于展示标准变体动画；不可用 wide 样片声称覆盖全部新增构件（GAP-179 备注）。

## 12. 验证方法

- **模型检查**：T01–T09（`src/validation/stage25_checks.js` → `validation/stage25_model_structure_checks.json`），ANIM standard/wide 适用 29 项全 PASS；CMP 动画相关 T 项全部 PASS。
- **扩展测试**：`REGR-KINEMATICS-TIMELINE`（ANIM/CMP `validateTimeline` ok，约束数 ≥1）等（`validation/stage25_extra_tests.json`）。
- **浏览器**：`tests/stage25_browser_qa.mjs` → `validation/stage25_browser_qa_report.json`（46/46 PASS，含 `motion_channels`）。
- **逐帧视频**：`tests/stage25_capture_animations.mjs` → `validation/stage25_video_report.json`（`ANIM_showcase ok=true`；151 帧、111 帧有位移、31 个不同位姿、确定性 diff=0）。
- **可复现性**：同 t 两次求值逐节点比较 0 差异（样片脚本记录 + `T09`）。

## 13. 可复用模块

- **通用能力 `GEN-KIN-01`**：`src/core/stage25/generic/kinematics.js`（`createTimeline / validateTimeline / evaluateTimeline / sampleTrack / trackDisplacement / createPlayback / interpolate`），不依赖桥梁语义，可用于工程动画、拆解动画、影视/广告动效时间轴，也作为 Remotion/Blender 时间轴的中间数据格式。
- **桥梁专用 `BRDG-M13`**：`src/core/stage25/bridge_showcase.js`（`buildShowcase / validate`），定义具体场景的轨道、约束与事件。
- 接口约定：timeline 的 `tracks/events/constraints` 与 `evaluateTimeline` 返回值结构（`object_offsets / camera / active_constraints / fired_events / tracks_state`）可被其他展示层（Remotion 组件、Blender 关键帧生成脚本）直接消费。

## 14. 与其他课程的关联

- **BRDG-09**：护栏/铺装/防水层轨道直接使用 DECK 构件 ID 与图层语义；`layer_reveal` 轨道演示 DECK 结构分层。
- **BRDG-10**：约束跟随（`fixed_offset`）复用装配系统的位置固定概念；装配状态（asm）与动画状态（kin）是两套独立但可结合的演示。
- **BRDG-11**：施工演示（`CONB/CONC`）与展示动画共享 `generic/kinematics.js` 播放控制器与 `evaluateTimeline` 的 `objectMotion` 开关。
- **BRDG-12**：`ANIM` 内置 `plain_river` 环境完成“桥梁跨越地形”空间展示。
- **BRDG-14**：`CMP` 复用同一 `kinematics.js` 数据结构（8 s 动画：护栏协同、纵梁协同 + 单构件、吊装块体约束跟随、3 镜头关键帧、5 事件）。
- **Stage 24**：Stage 24 的短预览视频为截图蒙太奇（GAP-171）；本阶段用真实逐帧构件位移视频回应了该缺口（但仍未做 Remotion/Blender 成片）。

## 15. 尚未解决的问题

- **Remotion 未接入**：无影片级时间轴编排、字幕、转场、多片段剪辑与配音对位；Remotion 依赖未引入（GAP-179）。
- **Blender 动画未验证**：Blender 仅导出静止资产，未生成/渲染动画（GAP-179）。
- **wide 变体动画轨道未扩展**：`wide` 场景新增构件未纳入轨道目标，宽桥展示动画只覆盖 standard 成员（GAP-179 备注）。
- **局部节点特写与桥型对比分屏动画未做时间轴化**：仅提供场景切换与装配 `critical_joints` 数据，未制作专门特写镜头序列。
- **物理/工程未验证**：所有运动为程序化运动学（缓动 + 关键帧），无惯性、碰撞、吊装动力学或受力验证，不得标记 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **视频编码帧率策略**：为控制体积，样片按 10 fps 捕获逐帧截图后以 30 fps 编码（时间轴按 30 fps 定义）；如需 30 fps 原生逐帧，可按 `frame = t × 30` 提高捕获量（脚本已参数化，未默认执行）。