# Stage 25 通用模块与桥梁专用模块索引

> 目的：明确区分**可跨领域复用的通用能力模块（GEN-\*）**与**只服务桥梁域的专用模块（BRDG-\*）**。未来机械、建筑、城市、地形等领域应直接调用 GEN-\* 模块，而不是复制桥梁代码。 ｜ 真实性等级 STRUCTURE_VALIDATED（模块接口、几何/关系/运动学契约已验证；无工程验算）。

## 1. 通用能力模块（跨领域）

| 能力 | 索引 ID | 模块路径 | 主要导出 API | 数据契约（schema/字段） | 桥梁中的使用者 | 未来用途 |
|------|---------|----------|--------------|--------------------------|----------------|----------|
| 构件装配系统 | `GEN-ASM-01` | `src/core/stage25/generic/assembly_system.js` | `createAssembly / deriveLocalPositions / validateAssembly / setAssemblyState / checkConstraints / nodeMap` | `schema: generic-assembly-v1`；nodes（`node_id / parent_id / world_position_mm / local_position_mm / local_frame / world_frame / explode_vector_mm / order_rank / layer`）、connections、assembly_order、disassembly_order、state_model | ASM、CMP（`bridge_assembly.js`） | 机械装配、建筑装配、设备安装、拆解动画 |
| 多阶段施工/流程序列系统 | `GEN-CON-01` | `src/core/stage25/generic/construction_sequence.js` | `createSequence / validateSequence / evaluateSequence / evaluateStageStatus / trajectoryPosition` | stages（`stage_no / stage_id / name / components / initial_positions_mm / target_positions_mm / component_windows / start_s / end_s / preconditions / trajectory / completion_state`）、`demonstration_kind` | CONB、CONC、CMP（`bridge_construction.js`） | 建筑施工、工业设施安装、设备装配流程、工艺流程演示 |
| 道路生成系统 | `GEN-ROAD-01` | `src/core/stage25/generic/road_generator.js` | `roadCrossSection / markingPositions / createRoad / validateRoad / buildRoad / roadZAtX` | `schema: generic-road-v1`；`x_from_mm / x_to_mm / z_from_mm / z_to_mm / length_mm / width_mm / grade / cross_slope / lanes / shoulders / median / markings` | ENVP、ENVV、ENVU、ANIM、CMP（`bridge_environment.js`） | 城市道路、地形道路、交通场景、园区道路 |
| 河流与水域系统 | `GEN-WAT-01` | `src/core/stage25/generic/water_river.js` | `createRiver / validateRiver / buildRiver / riverClearance / pierInWater` | `schema: generic-water-river-v1`；`x_min_mm / x_max_mm / bed_width_mm / bank_slope_width_mm / water_level_mm / riverbed_level_mm / y_half_mm` | ENVP、ENVV、ENVU、ANIM、CMP | 自然环境、城市滨水、河道演播、跨河工程 |
| 地形生成与融合系统 | `GEN-TER-01` | `src/core/stage25/generic/terrain.js` | `createTerrain / validateTerrain / terrainHeightAt / terrainZRange / buildTerrain / fitStructuresToTerrain` | `schema: generic-terrain-v1`；profile segments（`x_min_mm / x_max_mm / top_z_mm / thickness_mm`）、`y_half_mm` | ENVP、ENVV、ENVU、ANIM、CMP | 山地、峡谷、城市地形、综合场景、场地找平 |
| 构件运动与动画时间轴系统 | `GEN-KIN-01` | `src/core/stage25/generic/kinematics.js` | `createTimeline / validateTimeline / evaluateTimeline / sampleTrack / trackDisplacement / createPlayback / interpolate` | `schema: generic-kinematics-timeline-v1`；`duration_s / fps / tracks（kind=object|camera, role, target_id, keyframes[{t_s, offset_mm|position_mm/target_mm}], interpolation）/ events / constraints（fixed_offset, leader_id, follower_id, offset_mm, active_window_s）` | ANIM、CMP（`bridge_showcase.js`、`bridge_comprehensive.js`） | 工程动画、拆解动画、影视/广告动效、Remotion/Three.js/Blender 时间轴 |
| 场景组合系统 | `GEN-CMP-01` | `src/core/stage25/generic/scene_composer.js` | `createComposer / composeModule / finalizeComposer` | composer（`scene_id / modules[{module_id, domain, prefix, components, relations, start_index}] / component_groups / summary`） | CMP（`bridge_comprehensive.js`） | 城市、建筑、自然环境的模块化综合场景 |

### 通用能力复用方式（约定）

1. 只通过 `require('../src/core/stage25/generic/<module>.js')` 或浏览器全局 `BRIDGEPARAMS25.generic.<name>` 调用，不复制源码；
2. 输入输出为纯 JSON（mm、右手 Z 向上、可序列化），不依赖 Three.js/Blender；
3. 各模块 `validate*` 函数是契约检查，调用方应先校验再使用；
4. 跨领域使用时应重新验证（当前尚无机械/建筑/城市真实项目集成实例，GAP-181）。

## 2. 桥梁专用模块（仅桥梁域）

| 模块 | 索引 ID | 路径 | 职责 | 使用场景 | 课程 |
|------|---------|------|------|----------|------|
| 桥面系与附属设施生成器 | `BRDG-M09` | `src/core/stage25/bridge_deck.js` | 分层桥面（铺装/防水/桥面板/纵梁/横隔板）、附属设施、桥面系元数据 | DECK、ASM、ENVP、ENVV、ENVU、ANIM、CMP | BRDG-09 |
| 桥梁构件装配与连接定义 | `BRDG-M10` | `src/core/stage25/bridge_assembly.js` | 桥梁结构与桥面系构件 → 通用装配系统节点/连接/顺序/关键节点 | ASM、CMP | BRDG-10 |
| 桥梁施工阶段演示定义 | `BRDG-M11` | `src/core/stage25/bridge_construction.js` | 梁桥 6 阶段、斜拉桥 6 阶段施工序列（程序化演示） | CONB、CONC、CMP | BRDG-11 |
| 桥-路-河-地形-周边环境组合 | `BRDG-M12` | `src/core/stage25/bridge_environment.js` | 平原河流/山谷/城市三环境；调用 GEN-ROAD/WAT/TER；桥梁与环境空间台账 | ENVP、ENVV、ENVU、ANIM、CMP | BRDG-12 |
| 桥梁结构展示动画时间轴 | `BRDG-M13` | `src/core/stage25/bridge_showcase.js` | 单构件/协同组/分层显现/约束跟随/相机轨道/事件 | ANIM、CMP（HOIST 辅助） | BRDG-13 |
| 桥梁域综合场景与验证装配 | `BRDG-M14` | `src/core/stage25/bridge_comprehensive.js` | 组合既有模块 + 装配系统 + 2 阶段施工 + 8 s 动画 + 环境摘要 | CMP | BRDG-14 |
| 桥梁构件类型库 | （库） | `src/core/stage25/component_library25.js` | 约 50+ 构件类型定义、图层/拆解向量/关系类型/校验函数 | 全部 9 场景 | BRDG-09～14 |
| 统一模型入口 | （入口） | `src/core/stage25/model25.js` | `build / validateParams / query / hierarchy / applyVisibility / applyExplode / applyAssemblyState / evaluateAt / layersWithVectors` | 全部 | BRDG-09～14 |
| 统一参数源 | （参数） | `config/stage25_params.js` | `B25`：meta / variants / common / scenes / bounds / genericModules / bridgeModules / deckFamilyComparison | 全部 | BRDG-09～14 |

## 3. 通用 vs 专用边界规则

- **通用模块**不得出现 `girder / deck / pier / stay_cable` 等桥梁专有语义（只使用 `components / nodes / segments / stages / road / river / terrain / tracks` 等中性概念）；
- **专用模块**可调用通用模块，但通用模块不得反向依赖专用模块；
- 跨领域扩展时应新增专用模块（例如机械的 `MECH-Mxx`、建筑的 `ARCH-Mxx`），复用 `GEN-*` 通用能力，而不是复制 `GEN-*` 源码。

## 4. 验证证据

- 通用模块契约：`validation/stage25_model_structure_checks.json`（U 项与 A/C/T/E/M 项）、`validation/stage25_extra_tests.json`（`REGR-CONSTRUCTION-SEQ`、`REGR-KINEMATICS-TIMELINE`、`REGR-ASSEMBLY-ASM/CMP`、`REGR-ENV-*`）。
- 跨场景复用：`REUSE-DECK-ASM/ENVP/ENVU/ANIM/CMP`、`REUSE-DECK-ENVV`、`REUSE-STRUCT-ASM-CMP`、`REUSE-STRUCT-ENVP-ANIM`（`validation/stage25_extra_tests.json`）。
- 未关闭缺口：跨领域真实调用未验证（GAP-181）、通用装配无旋转/多级子装配（GAP-178）、地形/道路/河流为教学近似（GAP-177）。