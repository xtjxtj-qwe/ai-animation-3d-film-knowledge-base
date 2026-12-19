# 知识库总索引（V1.1）

> Agent 首读入口。任务开始 → 读本文件 → 判断领域 → 读条目 → 按状态与规则类别使用 → 验证后交付。

- 版本：V1.15（第三十五阶段：**Stage 35 / ERO-07「侵蚀沉积过程的三维表现与综合动画」正式验收通过，已归档**（归档分支 `archive/stage35-ero-07`，自 FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647` 创建；归档日期 2026-12-20；实验目录 `experiments/TerrainFoundation10/`；结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，状态 `ARCHIVED`；真实性原样保留：Stage29 `P1_KINEMATIC_MASS_TRANSFER` / Stage30 `R0_RESEARCH` / Stage31 `P2_KINEMATIC_MASS_TRANSFER` / Stage32 `P2_EMPIRICAL_PROCESS` / Stage33 `P2_TEACHING_APPROXIMATION` / Stage34 `P2_EMPIRICAL_PROCESS`；交付 45 秒正式成片 1920×1080 / 30 fps / 1350 帧 + 300 帧真实三维镜头；GAP-215～224 全部保持 OPEN；详见 §55；2026-12-20）。此前 V1.14 记录：第二十六阶段 Stage 26 / TERR-01～03 独立审核通过并正式归档（详见 §46）。
- 最后更新：2026-12-20
- 主规范：[../AI%20代码动画与%203D%20影视制作知识库.md](../AI%20代码动画与%203D%20影视制作知识库.md)（V1.0，追加 V1.1 说明）
- 当前索引维护分支：`learning/bridge-foundation-02`（**桥梁基础主线 Stage 24 / BRDG-05～08 开发完成 / 待独立审核**，实验目录 `experiments/BridgeFoundation01/`，基线 `5429362daebf063a882e64a8dc5763cfd698e835`；四课 BRDG-05～08 + `knowledge/stage24/`（索引 + 6 专题）+ 唯一参数源 `config/stage24_params.js` + 统一构件库 40 类；五场景 CS/CSH/SB/SUB/LIB + standard/wide（537 构件）；模型检查 480 总项 PASS 260 / FAIL 0 / NOT_APPLICABLE 220，Node 58/58、负向 48/48、参数变体 29/29、哈希 8/8、SVG 17 文件/22 检查、Blender 5 collection 537 对象、浏览器 52/52+16 截图、短验证预览 28.77 s；真实性等级 **STRUCTURE_VALIDATED**；新增 GAP-166～173 全部 OPEN；未提前标记正式通过或归档；详见 §45）。Stage 23 归档分支保留：`learning/bridge-foundation-01`（**Stage 23 / BRDG-01～04 正式归档 / 已通过独立审核**，审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`，归档提交 `ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`，最终审核 HEAD `5429362daebf063a882e64a8dc5763cfd698e835`，详见 §44）。ARCH-19 归档分支保留：`learning/architecture-foundation-07`（**ARCH-19 楼盖体系与楼板类型 正式通过 / 已归档**，实验目录 `experiments/ArchitectureFoundation07/`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`，技术审核基线 `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准；八课 ARCH-19-01～08 + 术语表 + 8 份知识文档；六场景 A～F 参数化模型，standard 63/63 + wide 63/63 模型检查、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender 230 对象、浏览器 29/29、视频 10/10、文档一致性 8/8；真实性等级 **STRUCTURE_VALIDATED**；GAP-123～148 全部保持 OPEN，GAP-149～156 全部保持 OPEN；详见 §43）。此前归档分支保留：`learning/architecture-foundation-06`（**ARCH-18 地下结构、防水与回填 正式通过 / 已归档**（正式审核通过 2026-12-16；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`，SHA 回填提交为分支最终 HEAD），实验目录 `experiments/ArchitectureFoundation06/`，详见 §42）；`learning/architecture-foundation-05`（**ARCH-17 地基与基础工程 正式通过 / 已归档**（2026-12-16），详见 §41）；`learning/architecture-foundation-04`（**Stage 19 正式通过 / 已归档**，详见 §40）；`learning/architecture-foundation-03`（**Stage 18 正式通过 / 已归档**，详见 §39）；`learning/architecture-foundation-02`（ARCH-05～09 已完成并审核通过，归档提交 `4360717`）；`learning/architecture-foundation-01`（A01–A04 已归档 `412e078`）；知识库基础分支 `knowledge-base-v1.1`（不修改 main）

## 0. 必读入口

| 文件 | 用途 |
|------|------|
| [STATUS_SYSTEM.md](./STATUS_SYSTEM.md) | 状态体系、证据等级、升级/降级条件、TC-001 边界 |
| [METADATA_SCHEMA.md](./METADATA_SCHEMA.md) | 统一字段、冲突规则、迁移示例 |
| [AGENT_USAGE.md](./AGENT_USAGE.md) | Agent 十步工作流与规则类别处理 |
| [VALIDATION_MATRIX.md](./VALIDATION_MATRIX.md) | 11 领域 × LEVEL 1-4 验证任务 |
| [QC_THRESHOLDS.json](./QC_THRESHOLDS.json) | 通用 QC 规则 v2（12 项；跨项目复用，不含项目路径/帧数） |
| [QC_PROFILES/TC-001.json](./QC_PROFILES/TC-001.json) | 项目 QC Profile 示例：TC-001 参数 + 13 项项目专用检查 |
| [tests/](./tests/) | 自动化用例：metadata 22 项、QC 边界 17 项、最终汇总 14 项 |
| [TECH_BASELINE.md](./TECH_BASELINE.md) | 工具版本范围、验证锚点、升级触发 |
| [ALIASES.md](./ALIASES.md) / `aliases.json` | 中文自然语言 → 条目 ID |
| [GAPS.md](./GAPS.md) / [CHANGELOG.md](./CHANGELOG.md) | 未解决缺口与变更记录 |
| [MULTI_DOMAIN_3D_LEARNING_ROADMAP.md](./MULTI_DOMAIN_3D_LEARNING_ROADMAP.md) | **跨领域六域路线总规划**（Stage 16 起；做任何非机械领域任务前必读） |
| [CROSS_DOMAIN_3D_FOUNDATION.md](./CROSS_DOMAIN_3D_FOUNDATION.md) | 跨领域共用技术底座（10 项能力状态、工具职责、接口协议、复用红线） |
| [DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md](./DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md) | 领域基础模块统一验收标准（九项检查 + 六级标签 + 升级红线） |
| [V1.1_REVIEW_REPORT.md](./V1.1_REVIEW_REPORT.md) | 本轮审查发现与修改理由（含第二轮修复） |
| [V1.1_VALIDATION_REPORT.md](./V1.1_VALIDATION_REPORT.md) | 自动化校验结果与未完成验证（含 V1.2 14/14） |
| [V1.2_FILE_CHANGES.md](./V1.2_FILE_CHANGES.md) | 第二轮修复文件变更清单 |

### 机械实验资产快速入口（2026-12-14）

| 资产 | 入口 | 适用 |
|------|------|------|
| 凸轮—滚子原理 | [CAM_FOLLOWER_PRINCIPLES.md](../experiments/MechanicalCamFollower01/knowledge/CAM_FOLLOWER_PRINCIPLES.md) | 径向凸轮、滚子从动件、反转法、节曲线/工作轮廓、压力角 |
| 运动规律 | [MOTION_LAWS.md](../experiments/MechanicalCamFollower01/knowledge/MOTION_LAWS.md) | 3-4-5、简谐运动、升程/停歇/回程、端点连续性 |
| Blender 实现 | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalCamFollower01/knowledge/IMPLEMENTATION_GUIDE.md) | 网格、旋转、导轨、滚子、接触测量、数据导出 |
| 可复用代码 | [reusable/README.md](../experiments/MechanicalCamFollower01/reusable/README.md) | `cam_motion.py`、`cam_profile.py`、`cam_validation.py` |
| 验证边界 | [VALIDATION_REPORT.md](../experiments/MechanicalCamFollower01/validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS.md](../experiments/MechanicalCamFollower01/validation/KNOWN_LIMITATIONS.md) | 已验证数据、失败条件、动力学/制造 GAP |
| 外啮合直齿轮原理 | [GEAR_PRINCIPLES.md](../experiments/MechanicalGearPair01/knowledge/GEAR_PRINCIPLES.md) | 标准直齿轮、中心距、传动比、转向、渐开线、压力角 |
| 渐开线齿廓 | [INVOLUTE_GEOMETRY.md](../experiments/MechanicalGearPair01/knowledge/INVOLUTE_GEOMETRY.md) | 基圆、齿顶/齿根、齿顶 land/space、采样与齿根近似 |
| 齿轮副运动学 | [GEAR_KINEMATICS.md](../experiments/MechanicalGearPair01/knowledge/GEAR_KINEMATICS.md) | `i=z2/z1`、`ω2=-ω1 z1/z2`、初始相位、Blender 关键帧 |
| 齿轮可复用代码 | [reusable/README.md](../experiments/MechanicalGearPair01/reusable/README.md) | `gear_geometry.py`、`gear_motion.py`、`gear_validation.py` |
| 齿轮验证与边界 | [VALIDATION_REPORT.md](../experiments/MechanicalGearPair01/validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS.md](../experiments/MechanicalGearPair01/validation/KNOWN_LIMITATIONS.md) | A/B/C 参数、36 相位筛查、96 帧实测、接触/制造 GAP |
| 齿轮齿条原理 | [RACK_PINION_PRINCIPLES.md](../experiments/MechanicalRackPinion01/knowledge/RACK_PINION_PRINCIPLES.md) | 齿条节线、模数/齿距、`x=rθ`、方向、导轨/间隙 |
| 齿轮齿条几何 | [RACK_GEOMETRY.md](../experiments/MechanicalRackPinion01/knowledge/RACK_GEOMETRY.md) | 齿条梯形齿、齿顶/齿根宽、初始相位、采样与重叠筛查 |
| 齿轮齿条运动学 | [RACK_KINEMATICS.md](../experiments/MechanicalRackPinion01/knowledge/RACK_KINEMATICS.md) | `v=rω`、一圈 `z p`、4 s 正反向、Blender 关键帧、实测 |
| 齿轮齿条可复用代码 | [reusable/README.md](../experiments/MechanicalRackPinion01/reusable/README.md) | `rack_geometry.py`、`rack_motion.py`、`rack_validation.py` |
| 齿轮齿条验证与边界 | [VALIDATION_REPORT.md](../experiments/MechanicalRackPinion01/validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS.md](../experiments/MechanicalRackPinion01/validation/KNOWN_LIMITATIONS.md) | A/B/C 参数、96 帧实测、接触/导轨 GAP |
| 行星齿轮原理 | [PLANETARY_PRINCIPLES.md](../experiments/MechanicalPlanetaryGear01/knowledge/PLANETARY_PRINCIPLES.md) | 太阳/行星/齿圈/行星架、`Zr=Zs+2Zp`、Willis、三种固定状态、内外啮合 |
| 行星齿轮几何与装配 | [PLANETARY_GEOMETRY_AND_ASSEMBLY.md](../experiments/MechanicalPlanetaryGear01/knowledge/PLANETARY_GEOMETRY_AND_ASSEMBLY.md) | 中心距、齿顶/齿根、齿槽相位、`(Zs+Zr)/n`、A 组非等分限制、内齿圈近似 |
| 行星齿轮运动学 | [PLANETARY_KINEMATICS.md](../experiments/MechanicalPlanetaryGear01/knowledge/PLANETARY_KINEMATICS.md) | `ωc`、`ωp`、A/B/C 传动比、方向、4 s 样片实测 |
| 行星齿轮可复用代码 | [reusable/README.md](../experiments/MechanicalPlanetaryGear01/reusable/README.md) | `planetary_geometry.py`、`planetary_kinematics.py`、`planetary_validation.py` |
| 行星齿轮验证与边界 | [VALIDATION_REPORT.md](../experiments/MechanicalPlanetaryGear01/validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS.md](../experiments/MechanicalPlanetaryGear01/validation/KNOWN_LIMITATIONS.md) | A/B 组、34 项测试、24 步干涉、96 帧实测、内齿圈/接触 GAP |
| 带传动原理 | [BELT_PRINCIPLES.md](../experiments/MechanicalBeltDrive01/knowledge/BELT_PRINCIPLES.md) | 开口/交叉带、`v=ωR`、传动比、包角、带长、张紧与打滑 |
| 带传动几何 | [BELT_GEOMETRY.md](../experiments/MechanicalBeltDrive01/knowledge/BELT_GEOMETRY.md) | 公切线构造、切点、包角、精确长度、近似公式、闭合/连续性 |
| 带传动运动学 | [BELT_KINEMATICS.md](../experiments/MechanicalBeltDrive01/knowledge/BELT_KINEMATICS.md) | `ω2/ω1=±R1/R2`、方向、带速、标记路径、4 s 实测 |
| 带传动可复用代码 | [reusable/README.md](../experiments/MechanicalBeltDrive01/reusable/README.md) | `belt_geometry.py`、`belt_motion.py`、`belt_validation.py` |
| 带传动验证与边界 | [VALIDATION_REPORT.md](../experiments/MechanicalBeltDrive01/validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS.md](../experiments/MechanicalBeltDrive01/validation/KNOWN_LIMITATIONS.md) | A/B、66 项测试、两条 4 s 样片、标记误差、柔性/打滑 GAP |
| 链传动原理 | [CHAIN_PRINCIPLES.md](../experiments/MechanicalChainDrive01/knowledge/CHAIN_PRINCIPLES.md) | 链/带差别、节距、链轮齿数、啮合、多边形效应、错误清单 |
| 链轮与链条几何 | [CHAIN_GEOMETRY.md](../experiments/MechanicalChainDrive01/knowledge/CHAIN_GEOMETRY.md) | `R=p/(2sin(π/z))`、节圆多边形、整数链节、中心距反求、A/B 数值 |
| 链传动运动学 | [CHAIN_KINEMATICS.md](../experiments/MechanicalChainDrive01/knowledge/CHAIN_KINEMATICS.md) | `ω2/ω1=z1/z2`、`v=pzω/(2π)`、`v=ωRcosφ`、瞬时/平均速度 |
| 链传动可复用代码 | [reusable/README.md](../experiments/MechanicalChainDrive01/reusable/README.md) | `chain_geometry.py`、`chain_motion.py`、`chain_validation.py` |
| 链传动验证与边界 | [VALIDATION_REPORT.md](../experiments/MechanicalChainDrive01/validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS.md](../experiments/MechanicalChainDrive01/validation/KNOWN_LIMITATIONS.md) | A/B、54 项测试、96 帧 B 组样片、接触/张力 GAP |

> 机械实验资产是**独立实验资产**，不占下方 30 条领域知识条目的计数。入口与检索规则的完整说明见第 8–10 节。

### 物理交互 / 混合动力学资产（2026-12-15 · Stage14）

> 实验目录：[`experiments/MechanicalPhysicsInteraction01/`](../experiments/MechanicalPhysicsInteraction01/)；分支 `learning/mechanical-physics-interaction-01`；基线 `e94814b`，补充修正基线 `3fc39ef`。状态：适配层/固定步长/同进程确定性/Node94+浏览器20/D2b 为 **TESTED**；跨平台确定性、接触力事件、官方 HyperFrames Render 为 **NOT VERIFIED/BLOCKED**（见 [GAPS.md](./GAPS.md) GAP-076~085）。

| 主题 | 入口 | 适用 |
|------|------|------|
| 阶段总报告 | [STAGE14_REPORT.md](../experiments/MechanicalPhysicsInteraction01/STAGE14_REPORT.md) | 选型、架构、D1/D2/D3、确定性、测试、渲染、GAP 总览 |
| 引擎调研/对比 | [PHYSICS_ENGINE_RESEARCH.md](../experiments/MechanicalPhysicsInteraction01/knowledge/PHYSICS_ENGINE_RESEARCH.md) · [ENGINE_COMPARISON.md](../experiments/MechanicalPhysicsInteraction01/knowledge/ENGINE_COMPARISON.md) | Rapier/cannon-es/Jolt、选型证据、版本与链接 |
| 刚体/碰撞体 | [RIGID_BODY_AND_COLLIDER.md](../experiments/MechanicalPhysicsInteraction01/knowledge/RIGID_BODY_AND_COLLIDER.md) | STATIC/DYNAMIC/KINEMATIC、碰撞体、单位四元数、注册与快照重绑 |
| 关节约束 | [JOINT_CONSTRAINTS.md](../experiments/MechanicalPhysicsInteraction01/knowledge/JOINT_CONSTRAINTS.md) | revolute/prismatic/fixed/spherical、sensor 防互撞、漂移与重置 |
| 接触与碰撞 | [CONTACT_AND_COLLISION.md](../experiments/MechanicalPhysicsInteraction01/knowledge/CONTACT_AND_COLLISION.md) | 事件生命周期、几何 signed-gap、Rapier 句柄/接触力限制、恢复系数平均合成律 |
| 固定步长 | [FIXED_TIMESTEP_SIMULATION.md](../experiments/MechanicalPhysicsInteraction01/knowledge/FIXED_TIMESTEP_SIMULATION.md) | 24fps/120Hz/5 子步、帧边界、随机访问重放 |
| 确定性 | [DETERMINISTIC_PHYSICS.md](../experiments/MechanicalPhysicsInteraction01/knowledge/DETERMINISTIC_PHYSICS.md) | 144/30/15×3/11 重放/快照、同进程范围、跨平台未验证 |
| 混合运动学+动力学 | [HYBRID_KINEMATICS_DYNAMICS.md](../experiments/MechanicalPhysicsInteraction01/knowledge/HYBRID_KINEMATICS_DYNAMICS.md) | Master→机构→kinematic 体→Rapier→动态工件→Three、复用 Stage13 offset=29 与互锁 |
| Three 适配 | [PHYSICS_THREE_ADAPTER.md](../experiments/MechanicalPhysicsInteraction01/knowledge/PHYSICS_THREE_ADAPTER.md) | 单向同步、z-up、相机 up、自旋分组 |
| 最佳实践 | [PHYSICS_ANIMATION_BEST_PRACTICES.md](../experiments/MechanicalPhysicsInteraction01/knowledge/PHYSICS_ANIMATION_BEST_PRACTICES.md) | 推工件检查清单、防穿透/抖动、镜头与措辞红线 |
| 验证报告 | [ENGINE_BENCHMARK_REPORT.md](../experiments/MechanicalPhysicsInteraction01/reports/ENGINE_BENCHMARK_REPORT.md) · [PHYSICS_VALIDATION_REPORT.md](../experiments/MechanicalPhysicsInteraction01/reports/PHYSICS_VALIDATION_REPORT.md) · [DETERMINISM_REPORT.md](../experiments/MechanicalPhysicsInteraction01/reports/DETERMINISM_REPORT.md) · [VISUAL_REVIEW.md](../experiments/MechanicalPhysicsInteraction01/reports/VISUAL_REVIEW.md) | 基准/D1-D3/确定性/视觉与官方渲染阻断记录 |
| 可复用代码 | `experiments/MechanicalPhysicsInteraction01/src/physics/`、`src/adapters/` | WorldManager、BodyRegistry、FrameDriver、EventCollector、SnapshotManager、contact_geometry、ThreeAdapter、FeederKinematicBridge |
| D2b 固定障碍物碰撞 | [exp_d2b_obstacle_collision.js](../experiments/MechanicalPhysicsInteraction01/src/experiments/exp_d2b_obstacle_collision.js) · [d2b_obstacle_collision.json](../experiments/MechanicalPhysicsInteraction01/validation/d2b_obstacle_collision.json) · [d2b 日志](../experiments/MechanicalPhysicsInteraction01/logs/d2b_obstacle_collision.log) | STATIC 墙 + DYNAMIC 方块真实撞击；11/11 数值断言（速度反向、e 合成律、穿透有界、重复一致），事件与响应分离 |
| 测试入口 | [package.json](../experiments/MechanicalPhysicsInteraction01/package.json) · [tests/node_test_results.json](../experiments/MechanicalPhysicsInteraction01/tests/node_test_results.json) | `npm test`（94 项）· `test:browser`（20 项）· `test:determinism` · `test:d2b` · `test:all`；失败非零退出 |
| 样片/关键帧 | [physics_interaction_6s.mp4](../experiments/MechanicalPhysicsInteraction01/renders/physics_interaction_6s.mp4) · [contact_sheet.png](../experiments/MechanicalPhysicsInteraction01/renders/contact_sheet.png) | 1280×720/24fps/144 帧/6.000s；独立逐帧辅助渲染，非官方 HyperFrames |

### 多机构 × 真实物理资产（2026-12-15 · Stage15）

> 实验目录：[`experiments/MechanicalMultiMechanismPhysics01/`](../experiments/MechanicalMultiMechanismPhysics01/)；分支 `learning/mechanical-multi-mechanism-physics-01`，基础 `cccc083e31df889c02eb5050a16d9b498ca44019`（第十四阶段最终提交）。状态：多机构协同、物理交互、空间校验、同进程确定性、**异常时序互锁（时钟保持）**、Node 42/42、浏览器 20/20、确定性 9/9、异常场景 4/4 为 **TESTED**；跨平台确定性、接触力事件、官方 HyperFrames Render、入槽携带、互锁不可抢占为 **NOT VERIFIED / OPEN**（见 [GAPS.md](./GAPS.md) GAP-086~098）。
>
> **2026-12-15 STAGE15-FIX**：`FEED_ADVANCE_DURING_INDEX` 曾是"检测但不拦截"，现在由 `src/coordination/mechanism_scheduler.js` 用机构时钟保持在运动边界真正拦住（不冻结行程中段、不瞬移工件）；`logs/render_ffmpeg.log` 由空文件补为真实执行日志，并用同一命令重编码得到与入库 MP4 逐字节相同的文件。详见 [STAGE15_REPORT.md](../experiments/MechanicalMultiMechanismPhysics01/STAGE15_REPORT.md) 第 3.4 / 5.1 / 10 节。

| 主题 | 入口 | 适用 |
|------|------|------|
| 阶段总报告 | [STAGE15_REPORT.md](../experiments/MechanicalMultiMechanismPhysics01/STAGE15_REPORT.md) | 场景组成、复用清单、物理/工艺结果、**互锁修正前后对照**、测试与渲染、GAP 总览 |
| 多机构物理架构 | [MULTI_MECHANISM_PHYSICS_ARCHITECTURE.md](../experiments/MechanicalMultiMechanismPhysics01/knowledge/MULTI_MECHANISM_PHYSICS_ARCHITECTURE.md) | 七层数据流（Master→机构→协调→**调度器**→kinematic 体→Rapier→动态工件→校验→Three）、互锁如何真的阻止动作、轮盘 sensor 角色 |
| 工艺协调与互锁 | [PHYSICS_PROCESS_COORDINATION.md](../experiments/MechanicalMultiMechanismPhysics01/knowledge/PHYSICS_PROCESS_COORDINATION.md) | 8 状态机、5 类拒绝码（UNKNOWN/NOT_SAFE/NOT_CLEAR/**ADVANCING**/KEEPOUT）、拒绝=时钟保持、四场景互锁结果、三值周期结论 |
| 多体接触研究 | [MULTI_BODY_CONTACT_RESEARCH.md](../experiments/MechanicalMultiMechanismPhysics01/knowledge/MULTI_BODY_CONTACT_RESEARCH.md) | 两台 kinematic 共存、几何接触 vs 接触力、稳定性指标（yaw/穿透/抖动）、摩擦参数现状、保持期间不产生接触 |
| 物理状态校验 | [PHYSICS_STATE_VALIDATION.md](../experiments/MechanicalMultiMechanismPhysics01/knowledge/PHYSICS_STATE_VALIDATION.md) | 8 组配对分类、悲观聚合、UNKNOWN 不升 SAFE、六场景 + 四异常场景校验值 |
| 确定性边界 | [PHYSICS_DETERMINISM_LIMITS.md](../experiments/MechanicalMultiMechanismPhysics01/knowledge/PHYSICS_DETERMINISM_LIMITS.md) | 逐帧哈希定义、9 项检查、机构时钟对确定性的影响、Node/浏览器 144 帧 parity、不宣称项、编码可复现性 |
| 可复用代码 | `experiments/MechanicalMultiMechanismPhysics01/src/` | `coordination/mechanism_scheduler.js`、`adapters/feeder_clock_bridge.js`、`runtime/multi_mechanism_physics_runtime.js`、`coordination/process_state_machine.js`、`coordination/workpiece_zone.js`、`validation/{obb,contact_classifier,scene_validator}.js`、`adapters/geneva_kinematic_bridge.js`、`scenes/multi_mechanism_physics.{html,js}` |
| 场景矩阵 | [scenario_results.json](../experiments/MechanicalMultiMechanismPhysics01/validation/scenario_results.json) · [nominal_trace.json](../experiments/MechanicalMultiMechanismPhysics01/validation/nominal_trace.json) · [process_cycles.json](../experiments/MechanicalMultiMechanismPhysics01/validation/process_cycles.json) | 6 场景（nominal / no_blank_in_lane / lateral_drift_guard / backstop_impact / feed_during_index / state_unknown），144 帧逐帧 x、速度、哈希 |
| 异常时序矩阵 | [abnormal_scenarios.json](../experiments/MechanicalMultiMechanismPhysics01/validation/abnormal_scenarios.json) · [日志](../experiments/MechanicalMultiMechanismPhysics01/logs/abnormal_scenarios.log) | 4 场景（feed_during_index offset55 / index_while_feeder_not_retracted / feed_request_during_index / feed_gate_hold），逐帧 `gclk/fclk/mv/ang/face/rate/advNext/holdG/holdF` + 61 项断言 |
| 确定性 | [determinism.json](../experiments/MechanicalMultiMechanismPhysics01/validation/determinism.json) · [determinism 日志](../experiments/MechanicalMultiMechanismPhysics01/logs/determinism.log) | 9/9：顺序重复、30 帧随机访问、15×3 重复、11 次独立重放、f50 快照续跑、**调度器状态随快照恢复**、**nominal 与修正前基线逐位一致**、无关体不污染、哈希含工艺状态 |
| 测试入口 | [package.json](../experiments/MechanicalMultiMechanismPhysics01/package.json) · [node_test_results.json](../experiments/MechanicalMultiMechanismPhysics01/tests/node_test_results.json) · [browser_test_results.json](../experiments/MechanicalMultiMechanismPhysics01/tests/browser_test_results.json) | `npm test`（42 项/483 断言，含 F7 互锁组）· `test:browser`（20 项，含 144 帧 hash parity 与 B6 互锁复现）· `test:determinism` · `test:scenarios` · `test:abnormal` · `test:all`；失败非零退出 |
| 样片/关键帧 | [physics_multi_6s.mp4](../experiments/MechanicalMultiMechanismPhysics01/renders/physics_multi_6s.mp4) · [contact_sheet.png](../experiments/MechanicalMultiMechanismPhysics01/renders/contact_sheet.png) · [render_manifest.json](../experiments/MechanicalMultiMechanismPhysics01/validation/render_manifest.json) · [render_encode.json](../experiments/MechanicalMultiMechanismPhysics01/validation/render_encode.json) · [ffmpeg 真实日志](../experiments/MechanicalMultiMechanismPhysics01/logs/render_ffmpeg.log) | 1280×720/24fps/144 帧/6.000s，固定单相机（探针 f0==f143）；**自研 CDP 逐帧适配器，非官方 HyperFrames Render**；编码可复现（同参数重编码 sha256 一致） |
| 排错记录 | [README.md](../experiments/MechanicalMultiMechanismPhysics01/README.md) | 12 条真实踩坑（导轨压入工件、轮盘穿透、单侧导轨、zone_at_start 误报、面间隙忽略 Y、delay 爬行、反应式判据漏帧、导出表长度、手写基线哈希等） |


## 1. 状态定义（摘要）

| 状态 | 含义 | 证据 |
|------|------|------|
| DRAFT | 草稿，未审核 | E0 |
| REVIEWED | 内容审查完成，缺实践验证 | E1 |
| VERIFIED | 来源或技术验证通过 | E2 |
| LIMITED_PRODUCTION | 有限场景验证，范围必须写明 | E3 |
| PRODUCTION | 完整生产流程验证 | E4 |
| DEPRECATED | 过时或被替代 | — |

V1.2 起状态与证据为**严格一一映射**（DRAFT=E0 / REVIEWED=E1 / VERIFIED=E2 / LIMITED_PRODUCTION=E3 / PRODUCTION=E4）；DEPRECATED 独立，必须指向存在的替代 ID。完整规则见 `STATUS_SYSTEM.md`。禁止只看状态不看 `verification_scope`。

## 2. 领域索引

| 编号 | 领域 | 前缀 | 条目数 |
|------|------|------|--------|
| 00 | Overview | — | — |
| 01 | Animation_Principles | AP | 1 |
| 02 | Cinematography | CINE | 1 |
| 03 | Visual_Design | VD | 1 |
| 04 | Lighting_Materials_Rendering | LMR | 1 |
| 05 | Directing_Storytelling | DS | 1 |
| 06 | Technical_Art | TA | 1 |
| 07 | Motion_Graphics | MG | 1 |
| 08 | Quality_Control | QC | 2 |
| 09 | Reference_Cases | RC | 11 |
| 10 | Failure_Cases | FC | 1 |
| 11 | Character_Animation_Rigging | CA | 3 |
| 12 | Visual_Effects_Simulation | VFX | 3 |
| 13 | Post_Production_Sound_Design | PP | 3 |

## 3. 条目总表（30 条）

> 状态分布：9 `LIMITED_PRODUCTION` / 2 `VERIFIED` / 19 `REVIEWED`。**当前无 PRODUCTION**：TC-001 只支撑有限验证。
> 机械实验资产（第 8 节）是独立目录资产，不占本表 30 条计数。

| ID | 标题 | 状态 | 路径 |
|----|------|------|------|
| AP-001 | Timing 与 Spacing | LIMITED_PRODUCTION | `01_Animation_Principles/AP-001_Timing_and_Spacing.md` |
| CINE-001 | 景别与焦距的选择 | LIMITED_PRODUCTION | `02_Cinematography/CINE-001_Shot_Size_and_Focal_Length.md` |
| VD-001 | 视觉层级与视觉引导 | LIMITED_PRODUCTION | `03_Visual_Design/VD-001_Visual_Hierarchy_and_Guidance.md` |
| LMR-001 | 三点布光 | LIMITED_PRODUCTION | `04_Lighting_Materials_Rendering/LMR-001_Three_Point_Lighting.md` |
| DS-001 | 180 度线与空间连续性 | LIMITED_PRODUCTION | `05_Directing_Storytelling/DS-001_180_Degree_Rule_and_Spatial_Continuity.md` |
| TA-001 | 程序化动画的时间基准与确定性 | LIMITED_PRODUCTION | `06_Technical_Art/TA-001_Procedural_Animation_Time_Base.md` |
| MG-001 | 文字动画的节奏与可读性 | LIMITED_PRODUCTION | `07_Motion_Graphics/MG-001_Text_Animation_Rhythm.md` |
| QC-001 | 逐帧审片与交付前质量检查 | LIMITED_PRODUCTION | `08_Quality_Control/QC-001_Frame_by_Frame_Review.md` |
| QC-002 | 量化视觉验收阈值清单 | LIMITED_PRODUCTION | `08_Quality_Control/QC-002_Quantitative_Acceptance_Thresholds.md` |
| RC-001 | 参考案例拆解方法 | VERIFIED | `09_Reference_Cases/RC-001_Reference_Dissection_Method.md` |
| RC-002 | Spring · 诗性角色表演 | REVIEWED | `09_Reference_Cases/RC-002_Spring_Poetic_Character_Performance.md` |
| RC-003 | Sprite Fright · 制作复盘 | REVIEWED | `09_Reference_Cases/RC-003_Sprite_Fright_Production_Lessons.md` |
| RC-004 | Charge · 动作/PBR/VFX | REVIEWED | `09_Reference_Cases/RC-004_Charge_Action_PBR_VFX.md` |
| RC-005 | Cosmos Laundromat · 空间与镜头 | REVIEWED | `09_Reference_Cases/RC-005_Cosmos_Laundromat_Cinematic_Space.md` |
| RC-006 | Remotion Showcase · 动态图形 | REVIEWED | `09_Reference_Cases/RC-006_Remotion_Showcase_Motion_Graphics.md` |
| RC-007 | Three.js 角色动画示例 | REVIEWED | `09_Reference_Cases/RC-007_ThreeJS_Skinning_Realtime_Character.md` |
| RC-008 | Three.js 粒子与 GPGPU 示例 | REVIEWED | `09_Reference_Cases/RC-008_ThreeJS_Particles_GPGPU_VFX.md` |
| RC-009 | Three.js 后处理示例 | REVIEWED | `09_Reference_Cases/RC-009_ThreeJS_Postprocessing_Pipeline.md` |
| RC-010 | Big Buck Bunny · 灯光材质 | REVIEWED | `09_Reference_Cases/RC-010_Big_Buck_Bunny_Lighting_Material.md` |
| RC-011 | Remotion Showcase · 声画同步 | REVIEWED | `09_Reference_Cases/RC-011_Remotion_Showcase_Sound_Sync.md` |
| FC-001 | 全程线性插值导致运动僵硬 | VERIFIED | `10_Failure_Cases/FC-001_Linear_Interpolation_Stiff_Motion.md` |
| CA-001 | 角色绑定层级与控制层设计 | REVIEWED | `11_Character_Animation_Rigging/CA-001_Rig_Hierarchy_and_Control_Layer.md` |
| CA-002 | 身体动力学、重心与步态 | REVIEWED | `11_Character_Animation_Rigging/CA-002_Body_Mechanics_Weight_and_Walk.md` |
| CA-003 | 面部绑定与表演节奏 | REVIEWED | `11_Character_Animation_Rigging/CA-003_Facial_Rig_and_Performance.md` |
| VFX-001 | 有向粒子效果与生命周期控制 | REVIEWED | `12_Visual_Effects_Simulation/VFX-001_Directed_Particle_Effects.md` |
| VFX-002 | 刚体与破坏效果的确定性缓存 | REVIEWED | `12_Visual_Effects_Simulation/VFX-002_Rigid_Body_Destruction_Cache.md` |
| VFX-003 | 程序化 Shader 与 Geometry Nodes | REVIEWED | `12_Visual_Effects_Simulation/VFX-003_Procedural_Shader_Geometry_Nodes.md` |
| PP-001 | 剪辑节奏与声画连续性 | REVIEWED | `13_Post_Production_Sound_Design/PP-001_Editing_Rhythm_Audio_Visual_Continuity.md` |
| PP-002 | 镜头匹配调色与分层合成 | REVIEWED | `13_Post_Production_Sound_Design/PP-002_Shot_Matching_Grade_and_Compositing.md` |
| PP-003 | 声音设计、拟音与混音层级 | REVIEWED | `13_Post_Production_Sound_Design/PP-003_Sound_Design_Foley_and_Mix.md` |

## 4. 验证用例

| ID | 标题 | 状态 | 证据边界 |
|----|------|------|----------|
| TC-001 | 首个成片验证用例 · Bounce & Title | PASSED | 150 帧、3 镜头、单球 + HTML 标题；仅支撑 LIMITED_PRODUCTION |

详见 [TC-001](./TC-001_First_Production_Validation.md) 与 `STATUS_SYSTEM.md` 第 6 节。

## 5. 按任务类型推荐阅读路径

| 用户任务 | 必读 | 加读 |
|----------|------|------|
| 角色/物体动画 | 01、11 | 08、09 |
| 镜头与运镜设计 | 02、05 | 03 |
| 整体视觉风格 | 03、04 | 09 |
| 灯光/渲染/材质 | 04、12 | 03、08 |
| 分镜与叙事 | 05、13 | 02、01 |
| Blender 程序化 | 06、12 | 01、04 |
| Three.js / Web 动画 | 06、12 | 01、02、09 |
| Remotion 动态图形 | 07、13 | 01、03、09 |
| 成片审查/返修 | 08、13 | 10、09、VALIDATION_MATRIX |
| 失败复盘 | 10 | 对应专业领域 |
| 判断某条知识是否可用 | STATUS_SYSTEM | METADATA_SCHEMA、条目 frontmatter |

## 6. 中文检索

用户口语描述 → 先查 `ALIASES.md` / `aliases.json` → 得到 ID → 回本表找路径。歧义词按 `ALIASES.md` 第 3 节判定主次。

## 7. 命名与写入流程

- 条目文件：`{前缀}-{三位序号}_{英文短名}.md`。
- 元数据：按 `METADATA_SCHEMA.md`，宁缺勿编。
- 新条目：DRAFT → REVIEWED → VERIFIED → LIMITED_PRODUCTION → PRODUCTION，每级需证据。
- 降级：证据不足或字段冲突即降级，见 `STATUS_SYSTEM.md`。
- 参考案例新增 `research_progress`（DISCOVERED → SOURCE_VERIFIED → CONTENT_REVIEWED → SHOT_ANALYZED → REPRODUCTION_TESTED）与 `study_type`（作品研究 / 技术示例研究）；模板见 `09_Reference_Cases/_TEMPLATE_参考案例.md`。
- 每次变更更新 `CHANGELOG.md`、`GAPS.md`、本 INDEX；自动校验：
  - `node 00_Overview/metadata_validator.mjs`
  - `node 00_Overview/tests/test_metadata_validator.mjs`
  - `node 00_Overview/link_checker.mjs`
  - `node artifacts/TC-001/src/validate_qc.mjs --project TC-001`（通用 runner 读取 Profile）
  - `node 00_Overview/tests/run_final_tests.mjs`（汇总 14 项）

## 8. 机械实验资产：MechanicalCamFollower01

> 资产标识：`MECH-CAM-001`
> 实验目录：[experiments/MechanicalCamFollower01](../experiments/MechanicalCamFollower01)
> 基础审核提交：`8251d1a4c85f40d30c2254233a11cc77c404fea4`
> 状态：实验验证（E2，范围仅限平面径向凸轮、直动滚子、刚体运动学/几何接触）

### 8.1 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-CAM-K1` | [CAM_FOLLOWER_PRINCIPLES.md](../experiments/MechanicalCamFollower01/knowledge/CAM_FOLLOWER_PRINCIPLES.md) | 径向凸轮组成、升程/停歇/回程、反转法、节曲线与工作轮廓、滚子半径、压力角、曲率/自交/根切风险 |
| `MECH-CAM-K2` | [MOTION_LAWS.md](../experiments/MechanicalCamFollower01/knowledge/MOTION_LAWS.md) | 3-4-5 多项式、简谐运动、位移/速度/加速度公式、归一化、端点连续性与适用场景 |
| `MECH-CAM-K3` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalCamFollower01/knowledge/IMPLEMENTATION_GUIDE.md) | Blender 网格、旋转、导轨、滚子、接触测量、压力角、导出与自动化；逐项标注已验证/理论/GAP |

### 8.2 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [cam_motion.py](../experiments/MechanicalCamFollower01/reusable/cam_motion.py) | 升程/停歇/回程/低停歇；3-4-5 与简谐运动；`s/ds/d²s/v/a` | Python 标准库 |
| [cam_profile.py](../experiments/MechanicalCamFollower01/reusable/cam_profile.py) | 节曲线、法向、实际工作轮廓、闭合/自交/曲率、压力角 | Python 标准库 |
| [cam_validation.py](../experiments/MechanicalCamFollower01/reusable/cam_validation.py) | 滚子中心到轮廓的距离、gap、穿透/分离、实际接触压力角 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalCamFollower01/reusable/examples/minimal_example.py) | 运动 → 轮廓 → 接触验证的最小独立示例 | 无 Blender |
| [reusable/README.md](../experiments/MechanicalCamFollower01/reusable/README.md) | 输入单位、返回结构、独立/Blender 调用方式、限制 | — |

> 压力角接口已统一为 `0°–90°` 无符号锐角（`acos(abs(dot))`），边界测试见 `validation/test_results.txt` 的 Test F。

### 8.3 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalCamFollower01/validation/VALIDATION_REPORT.md) | 验证目标、方法、参数、实际结果、误差、成功/失败条件 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalCamFollower01/validation/KNOWN_LIMITATIONS.md) | 滚子自转、预设驱动、弹簧/接触力/摩擦/惯性、无符号压力角、离散采样、制造边界 |
| [source_metrics.json](../experiments/MechanicalCamFollower01/validation/source_metrics.json) | 从原始 CSV/JSON 重读的指标与 SHA-256 证据 |
| [PRESSURE_ANGLE_FIX.md](../experiments/MechanicalCamFollower01/validation/PRESSURE_ANGLE_FIX.md) | 压力角接口修正、负点积边界与回归证据 |
| [test_results.txt](../experiments/MechanicalCamFollower01/validation/test_results.txt) | A–F 测试的实际运行记录 |

### 8.4 检索词

未来 Agent 可用以下中文/英文词定位本轮资产：

- 径向凸轮 / Radial Cam
- 滚子从动件 / Roller Follower
- 3-4-5 多项式运动 / 3-4-5 Polynomial Motion
- 简谐运动 / Harmonic Motion
- 节曲线 / Pitch Curve
- 凸轮工作轮廓 / Cam Working Profile
- 压力角 / Pressure Angle
- 滚子接触验证 / Roller Contact Validation
- 反转法 / Inversion Method
- 升程·停歇·回程 / Rise-Dwell-Return
- 轮廓自交·曲率·根切 / Self-intersection·Curvature·Undercut
- 凸轮—滚子运动学 / Cam-Follower Kinematics

词表是**检索入口**，不是适用性保证。新任务必须先在 `CAM_FOLLOWER_PRINCIPLES.md` 第 8 节和 `KNOWN_LIMITATIONS.md` 中核对机构条件。

### 8.5 历史实验关联

| 实验 | 关联 | 可组合方式 |
|------|------|------------|
| [MechanicalMotion01](../experiments/MechanicalMotion01/README.md) | 运动曲线、时间基准、确定性 | 用其时间/曲线规范约束凸轮采样与动画时长 |
| [MechanicalHingePiston01](../experiments/MechanicalHingePiston01/README.md) | 铰接副、往复导轨、活塞式约束 | 把滚子从动件的直线导轨与铰接/往复约束组合 |
| [MechanicalFourBar01](../experiments/MechanicalFourBar01/README.md) | 连杆几何、闭环装配、角度—位移关系 | 用四杆闭环方法处理“运动规律驱动几何”的同类问题 |
| [MechanicalSliderCrank01](../experiments/MechanicalSliderCrank01/README.md) | 曲柄—连杆—滑块闭环、导轨约束、逐帧误差验证 | 凸轮从动件 + 滑块/导轨约束，或对比“周期旋转→往复直线”的两种实现 |

**组合建议：**

- 凸轮从动件 + 滑动约束：适合需要“旋转输入 → 精确往复位移”的机构。
- 运动规律 + 几何接触验证：先定义 `s(θ)`，再生成轮廓并检查滚子接触，适合凸轮类执行器。
- 四杆/曲柄滑块 + 凸轮：可做复合机构，但必须重新做闭环求解、干涉和接触检查；不能直接把两个实验的关键帧拼接。

### 8.6 Agent 调用说明

1. 任务涉及凸轮、滚子、周期运动、往复从动件或类似机构时，先读本节与 `MECH-CAM-K1`/`K2`。
2. 需要生成轮廓或检查接触时，优先调用 `reusable/` 的纯 Python 模块；不要复制整段原实验 `scripts/`。
3. 若机构条件不是“平面径向凸轮 + 直动滚子 + 刚性 + 规定运动”，先判断方法是否适用；摆动从动件、偏置从动件、轴向凸轮、弹簧动力学和制造公差不能盲目套用。
4. 只能把本轮结论用于运动学、几何筛查、教学演示和动画几何驱动；真实载荷、弹簧、摩擦、惯性、疲劳和噪声必须另做动力学/工程验证（见 `GAP-012`）。
5. 复用前先运行 `python experiments/MechanicalCamFollower01/validation/run_asset_tests.py`，确认当前环境的模块与测试仍为 PASS。

## 9. 机械实验资产：MechanicalGearPair01

> 资产标识：`MECH-GEAR-001`
> 实验目录：[experiments/MechanicalGearPair01](../experiments/MechanicalGearPair01)
> 实验分支：`learning/mechanical-gear-pair-01`
> 状态：实验验证（E2，范围仅限标准外啮合直齿轮、刚体运动学/离散几何筛查）

### 9.1 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-GEAR-K1` | [GEAR_PRINCIPLES.md](../experiments/MechanicalGearPair01/knowledge/GEAR_PRINCIPLES.md) | 外啮合直齿轮组成、模数/齿数/分度圆/中心距、传动比、反向原因、渐开线、压力角、齿顶/齿根、根切、干涉与错误清单 |
| `MECH-GEAR-K2` | [INVOLUTE_GEOMETRY.md](../experiments/MechanicalGearPair01/knowledge/INVOLUTE_GEOMETRY.md) | 基圆、渐开线方程、齿顶 land/space、齿根近似、采样密度、自交/局部重叠检查 |
| `MECH-GEAR-K3` | [GEAR_KINEMATICS.md](../experiments/MechanicalGearPair01/knowledge/GEAR_KINEMATICS.md) | `i=z2/z1`、`ω2=-ω1 z1/z2`、转角关系、初始相位、Blender 关键帧、实测数据 |

### 9.2 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [gear_geometry.py](../experiments/MechanicalGearPair01/reusable/gear_geometry.py) | `SpurGear`、齿廓、分度圆/基圆/齿顶/齿根、齿顶 land/space、渐开线参数 | Python 标准库 |
| [gear_motion.py](../experiments/MechanicalGearPair01/reusable/gear_motion.py) | `standard_external_pair`、中心距、传动比、反向角速度、角度/速度采样 | Python 标准库 |
| [gear_validation.py](../experiments/MechanicalGearPair01/reusable/gear_validation.py) | 中心距/传动比/方向检查、自交、齿顶间隙、36 相位局部重叠筛查 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalGearPair01/reusable/examples/minimal_example.py) | 齿轮生成 → 中心距/传动比 → 局部重叠最小示例 | 无 Blender |
| [reusable/README.md](../experiments/MechanicalGearPair01/reusable/README.md) | 输入参数、单位、返回结构、独立/Blender 调用、限制 | — |

### 9.3 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalGearPair01/validation/VALIDATION_REPORT.md) | A/B/C 三组参数、中心距、传动比、转向、自交、局部重叠、96 帧实测 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalGearPair01/validation/KNOWN_LIMITATIONS.md) | 无真实接触、齿根近似、齿侧间隙、奇数从动轮、变位/斜齿等边界 |
| [source_metrics.json](../experiments/MechanicalGearPair01/validation/source_metrics.json) | A/B/C 关键参数、Blender 实测、视频元数据 |
| [test_results.txt](../experiments/MechanicalGearPair01/validation/test_results.txt) | `21 PASS, 0 FAIL` 实际记录 |
| [gear_validation_results.json](../experiments/MechanicalGearPair01/validation/gear_validation_results.json) | 完整结构化测试结果 |
| [blender_motion.csv](../experiments/MechanicalGearPair01/validation/blender_motion.csv) | 96 帧物体旋转实测 |

### 9.4 检索词

- 外啮合直齿轮 / External Spur Gear Pair
- 直齿轮传动 / Spur Gear Drive
- 渐开线齿廓 / Involute Profile
- 分度圆·基圆·齿顶圆·齿根圆 / Pitch·Base·Addendum·Root Circle
- 中心距 / Center Distance
- 传动比 / Transmission Ratio
- 齿轮反向 / Opposite Rotation
- 齿顶 land·齿顶间隙 / Tip Land·Tip Space
- 根切 / Undercut
- 齿轮局部重叠筛查 / Gear Local Overlap Screen
- 运动学齿轮 / Kinematic Gear

### 9.5 历史实验关联

| 实验 | 关联 | 可组合方式 |
|------|------|------------|
| [MechanicalCamFollower01](../experiments/MechanicalCamFollower01/README.md) | 轮廓驱动往复运动；凸轮从动件与滚子接触 | 凸轮 + 齿轮减速输入：先做定传动比减速，再用凸轮轮廓驱动从动件；两套模块需分别验证 |
| [MechanicalMotion01](../experiments/MechanicalMotion01/README.md) | 运动曲线、时间基准、确定性 | 用其时间/采样规范约束齿轮 96 帧样片 |
| [MechanicalHingePiston01](../experiments/MechanicalHingePiston01/README.md) | 铰接、往复导轨 | 齿轮输出 + 导轨/活塞，适合做减速—往复复合机构 |
| [MechanicalFourBar01](../experiments/MechanicalFourBar01/README.md) | 多构件平面闭环 | 齿轮副可作为四杆输入级；闭环求解和干涉需另做 |
| [MechanicalSliderCrank01](../experiments/MechanicalSliderCrank01/README.md) | 旋转—直线转换 | 与齿轮副串联可做“齿轮减速 + 曲柄滑块”复合机构；不能把两者混为同一模块 |

### 9.6 Agent 调用说明

1. 任务涉及外啮合直齿轮、减速箱、齿轮传动、渐开线齿形、中心距、传动比或反向旋转时，先读本节与 `MECH-GEAR-K1/K2/K3`。
2. 需要齿廓或齿轮副时，优先调用 `reusable/gear_geometry.py`、`gear_motion.py`；不要复制整段 `scripts/build_gear_pair.py`。
3. 新任务的模数、齿数、压力角、中心距若与本实验不同，先跑 `python experiments/MechanicalGearPair01/validation/run_gear_tests.py`，再修改参数；不要假设现有齿根/相位对奇数齿、变位齿、斜齿仍然适用。
4. 本实验只支持“标准全齿高、20° 压力角、外啮合、偶数从动轮”的简化相位；其他条件必须重新验证。
5. 只能把本轮结论用于运动学、几何筛查、教学演示和动画几何驱动；真实接触、重合度、齿侧间隙、强度、噪声、制造公差必须另做工程验证（见 `GAP-013`、`GAP-014`、`GAP-015`）。

## 10. MechanicalRackPinion01 齿轮齿条实验资产

> 资产 ID 前缀：`MECH-RACK`
> 实验目录：[experiments/MechanicalRackPinion01](../experiments/MechanicalRackPinion01/)
> 实验分支：`learning/mechanical-rack-pinion-01`
> 状态：实验验证（E2，范围仅限标准 20° 直齿条/直齿轮、刚体运动学/离散几何筛查）

### 10.1 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-RACK-K1` | [RACK_PINION_PRINCIPLES.md](../experiments/MechanicalRackPinion01/knowledge/RACK_PINION_PRINCIPLES.md) | 齿轮齿条组成、节线/分度圆、模数/齿距、`x=rθ`、方向、导轨/间隙、与曲柄滑块区别 |
| `MECH-RACK-K2` | [RACK_GEOMETRY.md](../experiments/MechanicalRackPinion01/knowledge/RACK_GEOMETRY.md) | 齿条梯形齿、齿顶/齿根宽、齿中心/齿槽、初始相位、闭合轮廓、采样与重叠筛查 |
| `MECH-RACK-K3` | [RACK_KINEMATICS.md](../experiments/MechanicalRackPinion01/knowledge/RACK_KINEMATICS.md) | `v=rω`、一圈 `2πr=z p`、正反向、4 s 关键帧、Blender 实测、与曲柄滑块差异 |

### 10.2 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [rack_geometry.py](../experiments/MechanicalRackPinion01/reusable/rack_geometry.py) | `PinionGear`、`Rack`、闭合 X-Z 轮廓、节距/齿顶/齿根、齿中心/齿槽 | Python 标准库 |
| [rack_motion.py](../experiments/MechanicalRackPinion01/reusable/rack_motion.py) | `standard_rack_pinion`、中心高度、`x=rθ`、`v=rω`、一圈/周期采样 | Python 标准库 |
| [rack_validation.py](../experiments/MechanicalRackPinion01/reusable/rack_validation.py) | 中心高度、齿距、位移/速度误差、自交、初始相位、36 相位局部重叠筛查 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalRackPinion01/reusable/examples/minimal_example.py) | 齿条生成 → 运动 → 接触/相位检查最小示例，含 B 组参数 | 无 Blender |
| [reusable/README.md](../experiments/MechanicalRackPinion01/reusable/README.md) | 输入参数、单位、返回结构、独立/Blender 调用、限制 | — |

### 10.3 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalRackPinion01/validation/VALIDATION_REPORT.md) | A/B/C 三组参数、中心高度、齿距、位移/速度、自交、局部重叠、96 帧实测 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalRackPinion01/validation/KNOWN_LIMITATIONS.md) | 无真实接触、零侧隙、无导轨/负载/摩擦、齿根近似、有限齿条等边界 |
| [source_metrics.json](../experiments/MechanicalRackPinion01/validation/source_metrics.json) | A/B/C 关键参数、Blender 实测、视频元数据 |
| [test_results.txt](../experiments/MechanicalRackPinion01/validation/test_results.txt) | `23 PASS, 0 FAIL` 实际记录 |
| [rack_validation_results.json](../experiments/MechanicalRackPinion01/validation/rack_validation_results.json) | 完整结构化测试结果 |
| [blender_motion.csv](../experiments/MechanicalRackPinion01/validation/blender_motion.csv) | 96 帧齿轮转角/齿条位移实测 |
| [MechanicalRackPinion01_4s.mp4](../experiments/MechanicalRackPinion01/renders/MechanicalRackPinion01_4s.mp4) | 4 s、1280×720、24 fps、96 帧正反向样片 |

### 10.4 检索词

- 齿轮齿条 / Rack and Pinion
- 齿条节线 / Rack Pitch Line
- 齿距 / Circular Pitch `p=πm`
- 齿轮分度圆 / Pinion Pitch Circle
- 旋转—直线转换 / Rotary-to-Linear
- 齿条位移 / Rack Displacement
- 齿条速度 / Rack Velocity
- 齿条齿槽相位 / Rack Gap Phase
- 齿轮齿条自交/局部重叠 / Rack-Pinion Self-Intersection·Local Overlap
- 正向/反向齿条 / Forward-Reverse Rack

### 10.5 历史实验关联

| 实验 | 关联 | 可组合方式 |
|------|------|------------|
| [MechanicalGearPair01](../experiments/MechanicalGearPair01/README.md) | 旋转—旋转传动；齿轮几何/渐开线同源 | 齿轮副减速 + 末级齿轮齿条：先定传动比，再把末级齿轮转角送入 `x=rθ`；两套模块分别验证 |
| [MechanicalSliderCrank01](../experiments/MechanicalSliderCrank01/README.md) | 同为旋转—直线转换，但曲柄滑块是非线性闭环 | 保留两个独立模块：齿条用于线性行程/长行程，曲柄滑块用于往复/死点；不可混成同一模块 |
| [MechanicalCamFollower01](../experiments/MechanicalCamFollower01/README.md) | 轮廓驱动往复；滚子/接触几何 | 凸轮做周期升程，齿条做直线输出；传动链需分别检查相位和行程 |
| [MechanicalHingePiston01](../experiments/MechanicalHingePiston01/README.md) | 直线导轨、铰接/活塞 | 齿条输出接导轨/活塞；导轨间隙和支撑需另做 |
| [MechanicalFourBar01](../experiments/MechanicalFourBar01/README.md) | 多构件平面闭环 | 齿轮齿条可作为四杆输入/输出级；闭环和干涉另做 |
| [MechanicalMotion01](../experiments/MechanicalMotion01/README.md) | 时间基准、确定性采样 | 用其 24 fps/96 帧规范约束齿条样片 |

### 10.6 Agent 调用说明

1. 任务涉及齿轮齿条、齿条行程、旋转—直线、长行程直线输出、齿条相位/齿距时，先读本节与 `MECH-RACK-K1/K2/K3`。
2. 需要齿条/齿轮轮廓时，优先调用 `reusable/rack_geometry.py`；需要位移/速度时调用 `rack_motion.py`；不要复制整个 `scripts/build_rack_pinion.py`。
3. 新任务的模数、齿数、齿条长度若不同，先跑 `python experiments/MechanicalRackPinion01/validation/run_rack_tests.py`，再改参数；齿条长度会被吸附到偶数齿距，不能假设任意长度/任意相位仍正确。
4. 本实验只支持“标准 20°、直齿条、外啮合、齿轮在齿条上方、零侧隙”的简化条件；其他布置必须重新推导方向与相位。
5. 齿条与曲柄滑块都能旋转—直线，但约束/位移关系不同：**不得合并模块，也不得把 `x=rθ` 当成曲柄滑块公式**。
6. 只能把本轮结论用于运动学、几何筛查、教学演示和动画几何驱动；真实接触、重合度、导轨间隙、侧隙、负载/摩擦、强度、制造公差必须另做工程验证（见 `GAP-016`）。

## 11. MechanicalTransmissionAPI 传动模块接口加固

> 资产 ID：`MECH-API-001`
> 目录：[experiments/MechanicalTransmissionAPI](../experiments/MechanicalTransmissionAPI/)
> 分支：`learning/mechanical-transmission-api-guard-01`
> 状态：接口验证（E2；仅构造期参数兼容性 + 运动方向字段，不含真实接触）

### 11.1 结论

- `ExternalGearPair` 现在拒绝模数、压力角、齿顶高系数、齿根高系数或初始相位不一致的齿轮副。
- `RackPinionPair` 现在拒绝模数、压力角、齿顶高系数、齿根高系数或初始相位不一致的齿轮齿条。
- `RackPinionPair.sample()` 用 `displacement_positive_x` 与 `velocity_positive_x` 分开表达位移/速度方向，旧字段 `direction_positive_x` 已移除。
- 既有齿轮/齿条 A/B/C 组结果不变。

### 11.2 验证资产

| 文件 | 用途 |
|------|------|
| [README.md](../experiments/MechanicalTransmissionAPI/README.md) | 接口变更与调用说明 |
| [API_GUARD_REPORT.md](../experiments/MechanicalTransmissionAPI/validation/API_GUARD_REPORT.md) | 参数组合、方向边界、回归结果 |
| [run_api_guard_tests.py](../experiments/MechanicalTransmissionAPI/validation/run_api_guard_tests.py) | 可复现测试 |
| [api_guard_results.json](../experiments/MechanicalTransmissionAPI/validation/api_guard_results.json) | `22 PASS, 0 FAIL` 结构化结果 |
| [test_results.txt](../experiments/MechanicalTransmissionAPI/validation/test_results.txt) | 实际运行记录 |

### 11.3 检索词

- 传动模块接口 / Transmission API Guard
- 齿轮副参数兼容 / Gear Pair Compatibility
- 压力角一致 / Pressure Angle Match
- 齿顶高系数 / Addendum Coefficient
- 齿根高系数 / Dedendum Coefficient
- 齿条方向字段 / Rack Direction Fields
- 位移方向 vs 速度方向 / Displacement vs Velocity Sign

### 11.4 Agent 调用说明

未来任务构造齿轮副或齿轮齿条时，应让主动/从动件共享模数、压力角、齿顶高系数和齿根高系数；不匹配会直接抛 `ValueError`。读取 `sample()` 时必须使用 `displacement_positive_x` / `velocity_positive_x`，不能用位移符号推断速度方向。

## 12. MechanicalPlanetaryGear01 行星齿轮实验资产

> 资产 ID 前缀：`MECH-PLANET`
> 实验目录：[experiments/MechanicalPlanetaryGear01](../experiments/MechanicalPlanetaryGear01/)
> 实验分支：`learning/mechanical-planetary-gear-01`
> 状态：实验验证（E2，范围仅限标准简单行星排、刚体 Willis 运动学/二维离散几何筛查）

### 12.1 结论

- 建立 `Zr=Zs+2Zp` 的标准简单行星排：太阳轮、3 个行星轮、内齿圈、行星架。
- A 组 `m=0.020, Zs=20, Zp=20, Zr=60`，`a=0.400 m`；`(Zs+Zr)/3=80/3` 非整数，3 个行星轮用 `0°/126°/234°` 非等分装配，已显式记录，不冒充等分。
- B 组 `m=0.025, Zs=24, Zp=18, Zr=60`，`a=0.525 m`；`(24+60)/3=28`，`0°/120°/240°` 等分通过。
- A/B 两组的 Willis 残差、A/B/C 传动比、方向、相位、自交、24 步离散重叠均通过；自动测试 `34 PASS, 0 FAIL`。
- 4 s / 96 帧 / 24 fps / 1080×1080 样片：太阳轮旋转、行星轮公转+自转、行星架转动、内齿圈固定均可观察。

### 12.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-PLANET-K1` | [PLANETARY_PRINCIPLES.md](../experiments/MechanicalPlanetaryGear01/knowledge/PLANETARY_PRINCIPLES.md) | 构件、`Zr=Zs+2Zp`、内外啮合、Willis、三种固定状态、与普通齿轮副区别、错误清单 |
| `MECH-PLANET-K2` | [PLANETARY_GEOMETRY_AND_ASSEMBLY.md](../experiments/MechanicalPlanetaryGear01/knowledge/PLANETARY_GEOMETRY_AND_ASSEMBLY.md) | 中心距、齿顶/齿根、相位约定、等间距条件、A 组非等分、内齿圈近似、离散筛查 |
| `MECH-PLANET-K3` | [PLANETARY_KINEMATICS.md](../experiments/MechanicalPlanetaryGear01/knowledge/PLANETARY_KINEMATICS.md) | `ωc`、`ωp`、A/B/C 比值与方向表、采样、4 s 实测参数 |

### 12.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [planetary_geometry.py](../experiments/MechanicalPlanetaryGear01/reusable/planetary_geometry.py) | `PlanetaryGearSet`、`ExternalGear`、太阳/行星/内齿圈轮廓、中心距、行星角度 | Python 标准库 |
| [planetary_kinematics.py](../experiments/MechanicalPlanetaryGear01/reusable/planetary_kinematics.py) | `PlanetaryKinematics`、Willis、A/B/C 状态、传动比、时间采样 | Python 标准库 |
| [planetary_validation.py](../experiments/MechanicalPlanetaryGear01/reusable/planetary_validation.py) | 齿数/中心距/相位/自交/24 步离散重叠/Willis/传动比验证 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalPlanetaryGear01/reusable/examples/minimal_example.py) | A/B 两组几何 → 三状态 → 验证最小示例，实际运行通过 | 无 Blender |
| [reusable/README.md](../experiments/MechanicalPlanetaryGear01/reusable/README.md) | 参数、单位、相位、调用、限制 | — |

### 12.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalPlanetaryGear01/validation/VALIDATION_REPORT.md) | A/B 参数、34 项测试、Willis/传动比、24 步干涉、96 帧实测 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalPlanetaryGear01/validation/KNOWN_LIMITATIONS.md) | 内齿圈近似、A 组非等分、仅运动学、无接触/载荷/强度 |
| [planetary_validation_results.json](../experiments/MechanicalPlanetaryGear01/validation/planetary_validation_results.json) | 完整结构化结果 |
| [test_results.txt](../experiments/MechanicalPlanetaryGear01/validation/test_results.txt) | `34 PASS, 0 FAIL` 实际记录 |
| [blender_motion.csv](../experiments/MechanicalPlanetaryGear01/validation/blender_motion.csv) | 96 帧太阳/行星架/行星轮角度与中心实测 |
| [blender_metrics.json](../experiments/MechanicalPlanetaryGear01/validation/blender_metrics.json) | 角度/半径误差 |
| [source_metrics.json](../experiments/MechanicalPlanetaryGear01/validation/source_metrics.json) | 参数、版本、样片元数据、证据等级 |
| [MechanicalPlanetaryGear01_4s.mp4](../experiments/MechanicalPlanetaryGear01/renders/MechanicalPlanetaryGear01_4s.mp4) | 4 s、1080×1080、24 fps、96 帧行星样片 |
| [planetary_contact_sheet.png](../experiments/MechanicalPlanetaryGear01/renders/planetary_contact_sheet.png) | 5 帧接触表 |

### 12.5 检索词

- 行星齿轮 / Planetary Gear
- 太阳轮 / Sun Gear
- 行星轮 / Planet Gear
- 内齿圈 / Ring Gear
- 行星架 / Carrier
- Willis 公式 / Willis Equation
- `Zr=Zs+2Zp`
- 行星传动比 / Planetary Ratio
- 自转与公转 / Spin and Orbit
- 等间距装配 / Equal Spacing Assembly
- 非等分装配 / Non-equal Spacing
- 内啮合 / Internal Mesh

### 12.6 历史实验关联

| 实验 | 关联 | 可组合方式 |
|------|------|------------|
| [MechanicalGearPair01](../experiments/MechanicalGearPair01/README.md) | 旋转—旋转传动；外齿轮几何/渐开线同源 | 行星排作为减速级，齿轮副作为定轴级；两套模块分别验证 |
| [MechanicalRackPinion01](../experiments/MechanicalRackPinion01/README.md) | 旋转—直线传动 | 行星架输出接齿轮齿条，可做“行星减速 + 直线输出”；不能把行星排和齿条混成一个运动模块 |
| [MechanicalCamFollower01](../experiments/MechanicalCamFollower01/README.md) | 轮廓驱动往复 | 行星架输出可驱动凸轮；相位和负载需另做 |
| [MechanicalSliderCrank01](../experiments/MechanicalSliderCrank01/README.md) | 旋转—直线转换 | 行星架输出可接曲柄滑块；非线性闭环与行星 Willi 关系必须分开验证 |
| [MechanicalFourBar01](../experiments/MechanicalFourBar01/README.md) | 多构件平面闭环 | 行星架可驱动四杆；闭环求解另做 |
| [MechanicalHingePiston01](../experiments/MechanicalHingePiston01/README.md) | 铰接/直线导向 | 行星输出 + 铰接/活塞；导轨和支承另做 |

### 12.7 Agent 调用说明

1. 任务涉及行星齿轮、太阳轮/行星轮/内齿圈/行星架、Willis 公式、自转/公转、等间距装配时，先读本节与 `MECH-PLANET-K1/K2/K3`。
2. 需要行星几何时调用 `planetary_geometry.py`；需要传动比/角速度时调用 `planetary_kinematics.py`；不要复制 `scripts/build_planetary_gear.py` 的场景代码。
3. 新参数必须先满足 `Zr=Zs+2Zp`，再检查 `(Zs+Zr)/n` 与行星轮相位；A 组 `(20+60)/3` 非整数，不能直接用 120° 等分。
4. 本实验只支持标准简单行星排、偶数 `Zp`、刚性运动学、20° 压力角、二维离散干涉筛查；复合行星排、锥齿轮、真实接触、载荷、强度、制造公差必须另做。
5. 内齿圈轮廓是示意近似，不能用于制造或接触应力分析；`Willis` 残差为 0 不等于真实动力学成立。
6. 读取 Blender 数据时注意：`rotation_euler.y = -angle`；`sample()` 的角度是相对初始姿态的刚体转角，几何轮廓已经带 `180/Zs`、`180/Zr` 相位，不能重复叠加。

## 13. MechanicalBeltDrive01 带传动实验资产

> 资产 ID：`MECH-BELT-001`
> 实验目录：[experiments/MechanicalBeltDrive01](../experiments/MechanicalBeltDrive01/)
> 实验分支：`learning/mechanical-belt-drive-01`
> 状态：实验验证（E2，范围仅限两带轮、同平面、理想无滑动中心线）

### 13.1 结论

- 建立开口带与交叉带的**公切线 + 包角圆弧**闭合路径，不用椭圆/样条代替真实带路。
- A 组 `R1=0.10, R2=0.20, C=0.50`：开口 `L=1.962545 m`、包角 `156.926°/203.074°`、`ω2/ω1=+0.5`；交叉 `L=2.128578 m`、包角 `253.740°/253.740°`、`ω2/ω1=-0.5`。
- B 组 `R1=0.15, R2=0.25, C=0.65`：开口 `L=2.572052 m`、`ω2/ω1=+0.6`；交叉 `L=2.811631 m`、`ω2/ω1=-0.6`。
- 自动测试 `66 PASS, 0 FAIL`；切点、切线垂直、闭合、切向连续、包角、带长、速度、方向、路径间隙均通过。
- 两条 4 s / 96 帧 / 24 fps / 1080×1080 样片：开口带同向、交叉带反向；两个带轮和 20 个带标记连续运动；标记位置与理论路径误差约 `3e-8 m`。

### 13.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-BELT-K1` | [BELT_PRINCIPLES.md](../experiments/MechanicalBeltDrive01/knowledge/BELT_PRINCIPLES.md) | 开口/交叉带、无滑动速度、传动比、包角、长度、张紧轮、打滑、错误清单 |
| `MECH-BELT-K2` | [BELT_GEOMETRY.md](../experiments/MechanicalBeltDrive01/knowledge/BELT_GEOMETRY.md) | 公切线、切点、包角、精确带长、近似公式、闭合/连续性、A/B 数值 |
| `MECH-BELT-K3` | [BELT_KINEMATICS.md](../experiments/MechanicalBeltDrive01/knowledge/BELT_KINEMATICS.md) | `ω2/ω1`、方向、带速、路径坐标、标记运动、4 s 参数 |

### 13.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [belt_geometry.py](../experiments/MechanicalBeltDrive01/reusable/belt_geometry.py) | `make_belt_path`、开口/交叉带切线+圆弧、切点、包角、长度、`point_at`/`tangent_at` | Python 标准库 |
| [belt_motion.py](../experiments/MechanicalBeltDrive01/reusable/belt_motion.py) | `BeltDrive`、`ω2=±R1/R2 ω1`、带速、标记位置、采样 | Python 标准库 |
| [belt_validation.py](../experiments/MechanicalBeltDrive01/reusable/belt_validation.py) | 闭合、切点、切线垂直、切向连续、包角、长度、速度、方向、路径间隙 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalBeltDrive01/reusable/examples/minimal_example.py) | A/B × 开/交叉四组最小示例，实际运行通过 | 无 Blender |
| [reusable/README.md](../experiments/MechanicalBeltDrive01/reusable/README.md) | 参数、单位、调用、限制 | — |

### 13.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalBeltDrive01/validation/VALIDATION_REPORT.md) | A/B 参数、66 项测试、包角/长度、两条样片实测 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalBeltDrive01/validation/KNOWN_LIMITATIONS.md) | 中心线模型、无带厚/打滑/张力/摩擦/张紧轮 |
| [belt_validation_results.json](../experiments/MechanicalBeltDrive01/validation/belt_validation_results.json) | 完整结构化结果 |
| [test_results.txt](../experiments/MechanicalBeltDrive01/validation/test_results.txt) | `66 PASS, 0 FAIL` 实际记录 |
| [blender_motion_open.csv](../experiments/MechanicalBeltDrive01/validation/blender_motion_open.csv) · [blender_motion_crossed.csv](../experiments/MechanicalBeltDrive01/validation/blender_motion_crossed.csv) | 96 帧带轮角度/带偏移 |
| [blender_markers_open.json](../experiments/MechanicalBeltDrive01/validation/blender_markers_open.json) · [blender_markers_crossed.json](../experiments/MechanicalBeltDrive01/validation/blender_markers_crossed.json) | 20 个标记的 96 帧位置与误差 |
| [blender_metrics.json](../experiments/MechanicalBeltDrive01/validation/blender_metrics.json) | 带轮角度/标记误差汇总 |
| [source_metrics.json](../experiments/MechanicalBeltDrive01/validation/source_metrics.json) | 参数、版本、样片元数据、证据等级 |
| [MechanicalBeltDrive01_open_4s.mp4](../experiments/MechanicalBeltDrive01/renders/MechanicalBeltDrive01_open_4s.mp4) | 开口带 4 s 样片 |
| [MechanicalBeltDrive01_crossed_4s.mp4](../experiments/MechanicalBeltDrive01/renders/MechanicalBeltDrive01_crossed_4s.mp4) | 交叉带 4 s 样片 |

### 13.5 检索词

- 带传动 / Belt Drive
- 开口带 / Open Belt
- 交叉带 / Crossed Belt
- 带轮 / Pulley
- 包角 / Wrap Angle
- 带长 / Belt Length
- 公切线 / Common Tangent
- `v=ωR`
- 传动比 / Ratio
- 打滑 / Slip
- 张紧轮 / Tensioner
- 带标记 / Belt Marker

### 13.6 历史实验关联

| 实验 | 关联 | 可组合方式 |
|------|------|------------|
| [MechanicalGearPair01](../experiments/MechanicalGearPair01/README.md) | 旋转—旋转传动 | 齿轮副减速 + 带传动二级；两套传动比分别计算，不能混用齿轮的 `z2/z1` 与带轮的 `R1/R2` |
| [MechanicalPlanetaryGear01](../experiments/MechanicalPlanetaryGear01/README.md) | 行星减速/差速 | 行星架输出可驱动带轮；带传动只承受运动学输入，真实负载另做 |
| [MechanicalRackPinion01](../experiments/MechanicalRackPinion01/README.md) | 旋转—直线 | 带传动输出可接齿轮齿条；两种转换公式分别验证 |
| [MechanicalChainDrive01](../experiments/MechanicalChainDrive01/README.md) | 带/链对比 | 带传动靠摩擦、可有打滑；链传动靠啮合、有多边形效应；不能合并模块 |
| [MechanicalCamFollower01](../experiments/MechanicalCamFollower01/README.md) | 轮廓驱动 | 带轮输出可驱动凸轮；相位和张力另做 |
| [MechanicalSliderCrank01](../experiments/MechanicalSliderCrank01/README.md) | 旋转—直线 | 带传动作为输入级，曲柄滑块作为末级；两者公式独立 |

### 13.7 Agent 调用说明

1. 任务涉及带传动、开口/交叉带、带轮半径、中心距、包角、带长、打滑、张紧轮时，先读本节与 `MECH-BELT-K1/K2/K3`。
2. 需要路径几何时调用 `belt_geometry.py`；需要速度/方向/标记时调用 `belt_motion.py`；不要复制 `scripts/build_belt_drive.py` 的场景代码。
3. 开口与交叉带必须分别构造：交叉带 `α=asin((R1+R2)/C)`、两轮包角 `π+2α`；不能用开口带公式套。
4. 本实验只支持两轮、同平面、刚性中心线、无滑动；带厚、弹性、初张力、打滑、摩擦、张紧轮、功率、寿命必须另做。
5. 带体是静态网格，20 个标记沿路径运动；这不是柔性带仿真。需要带体纹理连续运动时另做 UV/纹理。
6. 不能把 `ω2/ω1=±R1/R2` 当作真实负载下的效率或打滑结论；它只是理想无滑动运动学。

---

## 14. MechanicalChainDrive01 链传动实验资产

> 资产 ID：`MECH-CHAIN-001`
> 实验目录：[experiments/MechanicalChainDrive01](../experiments/MechanicalChainDrive01/)
> 实验分支：`learning/mechanical-chain-drive-01`
> 状态：实验验证（E2，范围仅限两链轮、同平面、刚性中心线、整数链节）

### 14.1 结论

- 链轮节圆 `R=p/(2sin(π/z))`；节圆多边形边长严格等于链节距 p。
- 开口链两轮**同向**：`ω2=+ω1 z1/z2`；A/B 两组均为 `i=0.5`。
- 平均链条速度 `v_avg=p z ω/(2π)`；A 组 `0.1905 m/s`，B 组 `0.28575 m/s`。
- 多边形效应采用刚性模型 `v(φ)=ωR cosφ`，`φ∈[-π/z,+π/z]`；一个齿距内平均严格回到 `p z ω/(2π)`。
- 链条路径由节圆弧 + 公切线构成，链节数取偶数整数；反求中心距使精确路径长度等于 `N p`：
  - A 组 `p=0.0127, z1=15, z2=30, N=70, C=0.299576 m`，标称 `0.300 m`，误差 `-0.424 mm`；
  - B 组 `p=0.015875, z1=18, z2=36, N=78, C=0.401703 m`，标称 `0.400 m`，误差 `+1.703 mm`。
- 自动测试 `54 PASS, 0 FAIL`。
- Blender B 组样片 1080×1080、24 fps、96 帧、4.000 s；链节位置最大误差 `1.36e-8 m`，朝向误差 `1.12e-5°`；主动轮末帧 `1425°`，从动轮 `712.5°`。

### 14.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-CHAIN-K1` | [CHAIN_PRINCIPLES.md](../experiments/MechanicalChainDrive01/knowledge/CHAIN_PRINCIPLES.md) | 链/带差别、节距、链轮、啮合、多边形效应、适用条件、错误清单 |
| `MECH-CHAIN-K2` | [CHAIN_GEOMETRY.md](../experiments/MechanicalChainDrive01/knowledge/CHAIN_GEOMETRY.md) | 节圆公式、节圆多边形、开口链切线/包角、整数链节、中心距反求 |
| `MECH-CHAIN-K3` | [CHAIN_KINEMATICS.md](../experiments/MechanicalChainDrive01/knowledge/CHAIN_KINEMATICS.md) | 传动比、同向、平均速度推导、`v=ωRcosφ`、A/B 数值、边界 |

### 14.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [chain_geometry.py](../experiments/MechanicalChainDrive01/reusable/chain_geometry.py) | `pitch_radius`、`Sprocket`、`make_chain_path`、整数链节、切线路径、多边形瞬时速度 | Python 标准库 |
| [chain_motion.py](../experiments/MechanicalChainDrive01/reusable/chain_motion.py) | `ChainDrive`、同向传动比、平均链速、链节采样、瞬时速度 | Python 标准库 |
| [chain_validation.py](../experiments/MechanicalChainDrive01/reusable/chain_validation.py) | 节圆、节圆多边形、长度/闭合、链节间距、中心距、传动比、多边形极值/平均 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalChainDrive01/reusable/examples/minimal_example.py) | A 组最小调用，实际运行 `MINIMAL_EXAMPLE_OK` | 无 Blender |
| [reusable/README.md](../experiments/MechanicalChainDrive01/reusable/README.md) | 参数、单位、调用、边界 | — |

### 14.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalChainDrive01/validation/VALIDATION_REPORT.md) | A/B 参数、54 项测试、多边形效应、Blender B 组实测 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalChainDrive01/validation/KNOWN_LIMITATIONS.md) | 无滚子接触/张力/摩擦/寿命；齿形与路径近似 |
| [chain_validation_results.json](../experiments/MechanicalChainDrive01/validation/chain_validation_results.json) | 完整结构化结果 |
| [test_results.txt](../experiments/MechanicalChainDrive01/validation/test_results.txt) | `54 PASS, 0 FAIL` 实际记录 |
| [blender_motion.csv](../experiments/MechanicalChainDrive01/validation/blender_motion.csv) | 5 帧 × 8 链节位置 + 两轮角度 |
| [blender_metrics.json](../experiments/MechanicalChainDrive01/validation/blender_metrics.json) | 链节/链轮误差汇总 |
| [source_metrics.json](../experiments/MechanicalChainDrive01/validation/source_metrics.json) | 参数、测试、样片元数据、证据等级 |
| [MechanicalChainDrive01_B_4s.mp4](../experiments/MechanicalChainDrive01/renders/MechanicalChainDrive01_B_4s.mp4) | B 组 4 s 链传动样片 |
| [chain_B_contact_sheet.png](../experiments/MechanicalChainDrive01/renders/chain_B_contact_sheet.png) | 5 帧接触表 |

### 14.5 检索词

- 链传动 / Chain Drive
- 链轮 / Sprocket
- 链条 / Roller Chain
- 节距 / Chain Pitch
- 节圆 / Pitch Circle
- 多边形效应 / Polygon Effect / Chordal Action
- 整数链节 / Integer Link Count
- `R=p/(2sin(π/z))`
- `v=pzω/(2π)`
- `v=ωRcosφ`
- 同向传动 / Same-direction Drive
- 链节 / Chain Link

### 14.6 历史实验关联

| 实验 | 关联 | 可组合方式 |
|------|------|------------|
| [MechanicalBeltDrive01](../experiments/MechanicalBeltDrive01/README.md) | 带/链对比 | 带靠摩擦、可打滑；链靠啮合、有多边形效应；几何/运动学模块不能合并 |
| [MechanicalGearPair01](../experiments/MechanicalGearPair01/README.md) | 旋转—旋转 | 齿轮副可作为链传动前级；齿轮用模数/齿数，链轮用节距/齿数，公式不可互换 |
| [MechanicalPlanetaryGear01](../experiments/MechanicalPlanetaryGear01/README.md) | 行星减速 | 行星架输出可驱动链轮；链传动平均速度/多边形效应另算 |
| [MechanicalRackPinion01](../experiments/MechanicalRackPinion01/README.md) | 旋转—直线 | 链传动是旋转—旋转，齿条是旋转—直线；两者不可混为同一模块 |
| [MechanicalSliderCrank01](../experiments/MechanicalSliderCrank01/README.md) | 旋转—直线 | 链传动不产生直线输出；曲柄滑块才是旋转—直线，公式独立 |
| [MechanicalCamFollower01](../experiments/MechanicalCamFollower01/README.md) | 轮廓驱动 | 链传动可作为凸轮实验的输入级；凸轮相位/轮廓另做 |

### 14.7 Agent 调用说明

1. 任务涉及链传动、链轮、链条、节距、多边形效应时，先读本节与 `MECH-CHAIN-K1/K2/K3`。
2. 需要几何/整数链节时调用 `chain_geometry.py`；需要速度/方向/采样时调用 `chain_motion.py`；不要复制 `scripts/build_chain_drive.py` 的场景代码。
3. 先确定 `p,z1,z2` 和标称中心距，再让 `make_chain_path` 选偶数链节并反求中心距；必须把 `center_distance_error_m` 记录给用户。
4. 不要把平均链速 `pzω/(2π)` 当作瞬时链速；需要脉动时调用 `polygon_effect_metrics`。
5. 本实验只支持两轮开口链、刚性中心线、整数链节、示意链轮齿形；滚子接触、销轴间隙、张力、摩擦、下垂、张紧轮、寿命必须另做。
6. 链条路径是节圆弧+切线，不是滚子中心真实多边形坐齿路径；不能用它做链轮加工或接触应力结论。

### 14.8 第三批细化：相位一致多边形位移

分支 `learning/mechanical-chain-polygon-refine-01`，基线 `0818a587af9248f29bbe6689504725035d128765`。

- 新增 `PolygonChainPath`、`PolygonChainDrive`：链节位置推进改用解析积分 `s(θ)=kp+p/2+Rsinφ`，不再用 `v_avg t`。
- 新增 `AverageSpeedChainDrive` 仅作旧平均速度模型对照；旧 `ChainDrive` 保留。
- `validate_polygon_chain` 覆盖路径、积分、齿距边界、正反转、两轮相位。
- A 组 `N=70,L=0.889 m,C_fit=0.300092 m`（误差 `+0.092 mm`）；B 组 `N=78,L=1.23825 m,C_fit=0.402230 m`（误差 `+2.230 mm`）。
- `62 PASS, 0 FAIL`；数值积分一圈 `0.1904999998 m` 对 `0.1905 m`；有限差分速度误差 `1.18e-8 m/s`。
- 知识文档：[POLYGON_REFINEMENT.md](../experiments/MechanicalChainDrive01/knowledge/POLYGON_REFINEMENT.md)。
- 验证报告：[POLYGON_REFINE_REPORT.md](../experiments/MechanicalChainDrive01/validation/POLYGON_REFINE_REPORT.md)。
- 模块：[chain_geometry.py](../experiments/MechanicalChainDrive01/reusable/chain_geometry.py)、[chain_motion.py](../experiments/MechanicalChainDrive01/reusable/chain_motion.py)、[chain_validation.py](../experiments/MechanicalChainDrive01/reusable/chain_validation.py)。
- 最小示例：[polygon_minimal_example.py](../experiments/MechanicalChainDrive01/examples/polygon_minimal_example.py)，实际 `POLYGON_EXAMPLE_OK`。
- 曲线：[polygon_phase_curves.png](../experiments/MechanicalChainDrive01/validation/polygon_phase_curves.png)。
- 本轮未重渲染；旧 `MechanicalChainDrive01_B_4s.mp4` 是平均速度版本样片，不能标为精细相位样片。






## 15. MechanicalScrewDrive01 — 丝杆螺母传动

### 15.1 核心结论

- 单头 `lead=p`；多头 `lead=starts*p`。A 组单头 `p=5 mm, lead=5 mm`；B 组 4 头 `p=4 mm, lead=16 mm`。
- 理想运动学 `x=lead*θ/(2π)`，`v=lead*ω/(2π)`；每圈一个导程。
- 丝杆固定/螺母移动与螺母固定/丝杆移动的相对位移相同，只是世界坐标中的运动对象不同。
- 右旋正转向 `+X`；左旋正转向 `-X`。
- 简化自锁指示 `tanλ<μ` 只作几何/摩擦提示；A 组 `λ≈4.94°`、B 组 `λ≈10.38°`。真实自锁还取决于牙型、材料、润滑、载荷与刚度。
- B 组样片：720×720、24 fps、96 帧、4.000 s；2 圈，螺母行程 `0.032 m`，采样帧位置误差最大 `1.79e-9 m`。

### 15.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-SCREW-K1` | [SCREW_PRINCIPLES.md](../experiments/MechanicalScrewDrive01/knowledge/SCREW_PRINCIPLES.md) | 螺距/导程/头数、两种安装、旋向、自锁/背隙/摩擦边界 |
| `MECH-SCREW-K2` | [SCREW_GEOMETRY.md](../experiments/MechanicalScrewDrive01/knowledge/SCREW_GEOMETRY.md) | 螺旋线、梯形带扫掠、丝杆主体、螺母环、简化内螺纹、限制 |
| `MECH-SCREW-K3` | [SCREW_KINEMATICS.md](../experiments/MechanicalScrewDrive01/knowledge/SCREW_KINEMATICS.md) | 转角—位移、速度、两种安装、背隙、A/B 数值、Blender 实测 |

### 15.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [screw_geometry.py](../experiments/MechanicalScrewDrive01/reusable/screw_geometry.py) | `ScrewSpec`、螺旋线、螺纹带、丝杆主体、螺母环、简化内螺纹、`build_screw_assembly` | Python 标准库 |
| [screw_motion.py](../experiments/MechanicalScrewDrive01/reusable/screw_motion.py) | `ScrewDrive`、`ScrewState`、`rotation_to_linear`、`linear_speed` | Python 标准库 |
| [screw_validation.py](../experiments/MechanicalScrewDrive01/reusable/screw_validation.py) | 导程、运动、网格边界、两种安装、背隙、简化自锁检查 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalScrewDrive01/examples/minimal_example.py) | B 组最小调用，实际 `SCREW_EXAMPLE_OK` | 无 Blender |
| [reusable/README.md](../experiments/MechanicalScrewDrive01/reusable/README.md) | 单位、调用、字段、边界 | — |

### 15.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalScrewDrive01/validation/VALIDATION_REPORT.md) | 参数、97 项测试、几何/运动数据、错误修正、限制 |
| [run_screw_tests.py](../experiments/MechanicalScrewDrive01/validation/run_screw_tests.py) | 可复现测试脚本 |
| [screw_validation_results.json](../experiments/MechanicalScrewDrive01/validation/screw_validation_results.json) | 结构化测试结果 |
| [screw_test_results.txt](../experiments/MechanicalScrewDrive01/validation/screw_test_results.txt) | `97 PASS, 0 FAIL` 实际记录 |
| [blender_motion.json](../experiments/MechanicalScrewDrive01/validation/blender_motion.json) | 5 帧丝杆角度/螺母位置/理论对比 |
| [source_metrics.json](../experiments/MechanicalScrewDrive01/validation/source_metrics.json) | 参数、测试、样片 SHA256、证据等级 |
| [MechanicalScrewDrive01_B_4s.mp4](../experiments/MechanicalScrewDrive01/renders/MechanicalScrewDrive01_B_4s.mp4) | B 组 4 s 样片 |
| [screw_B_contact_sheet.png](../experiments/MechanicalScrewDrive01/renders/screw_B_contact_sheet.png) | 5 帧接触表 |

### 15.5 检索词

- 丝杆 / 丝杠 / Lead Screw
- 螺母 / Nut
- 螺距 / Pitch
- 导程 / Lead
- 多头螺纹 / Multi-start Thread
- 左旋 / 右旋 / Left-hand / Right-hand
- 滚珠丝杆 / Ball Screw
- 背隙 / Backlash
- 自锁 / Self-locking
- `lead=starts*p`
- `x=lead*θ/(2π)`

### 15.6 Agent 调用说明

1. 先读本节与 `MECH-SCREW-K1/K2/K3`，确认“螺距”和“导程”没有混用。
2. 几何/网格调用 `screw_geometry.py`；运动/方向/两种安装调用 `screw_motion.py`。
3. 必须记录 `lead`、`starts`、`hand`、`mode`；不要只传 `pitch`。
4. 自锁只能引用 `tanλ-μ` 作为简化指示，并明确材料、润滑、载荷未验证。
5. 本实验只支持刚性理想螺旋副、简化梯形带；真实牙侧接触、效率、寿命、滚珠丝杆预压必须另做。

## 16. MechanicalWormGear01 — 蜗轮蜗杆传动

### 16.1 核心结论

- 交错轴 90°：蜗杆轴 `+X`，蜗轮轴 `+Y`，中心距 `C=R_worm+R_wheel`。
- 传动比 `i=z_wheel/starts`；每蜗杆一圈，蜗轮转 `360°*starts/z_wheel`。
- A 组：1 头 / 30 齿，`i=30`，每圈 `12°`，`λ≈9.93°`。
- B 组：2 头 / 40 齿，`i=20`，每圈 `18°`，`λ≈19.15°`（目标 20°，按实际参数记录）。
- 右旋正转定义蜗轮正转；左旋反向。
- `tanλ<μ` 只是简化自锁指示；`input_member="wheel"` 只是几何反算，不证明真实反驱可行。
- B 组样片：720×720、24 fps、96 帧、4.000 s；蜗杆 4 圈，蜗轮 72°，采样帧角度误差最大 `2.05e-6°`。

### 16.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-WORM-K1` | [WORM_PRINCIPLES.md](../experiments/MechanicalWormGear01/knowledge/WORM_PRINCIPLES.md) | 交错轴、头数/齿数、传动比、导程角、正反驱、自锁边界 |
| `MECH-WORM-K2` | [WORM_GEOMETRY.md](../experiments/MechanicalWormGear01/knowledge/WORM_GEOMETRY.md) | 蜗杆螺旋带、蜗轮轮盘/齿块、轴与中心距、非共轭限制 |
| `MECH-WORM-K3` | [WORM_KINEMATICS.md](../experiments/MechanicalWormGear01/knowledge/WORM_KINEMATICS.md) | 传动比/角速度、转向、几何反算、A/B 数值、Blender 实测 |

### 16.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [worm_geometry.py](../experiments/MechanicalWormGear01/reusable/worm_geometry.py) | `WormSpec`、蜗杆螺旋带、蜗轮盘/齿块、`build_worm_assembly` | Python 标准库 |
| [worm_motion.py](../experiments/MechanicalWormGear01/reusable/worm_motion.py) | `WormDrive`、`WormState`、传动比/角速度/转向 | Python 标准库 |
| [worm_validation.py](../experiments/MechanicalWormGear01/reusable/worm_validation.py) | 传动比、导程角、几何、轴关系、简化自锁指示 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalWormGear01/examples/minimal_example.py) | B 组最小调用，实际 `WORM_EXAMPLE_OK` | 无 Blender |
| [reusable/README.md](../experiments/MechanicalWormGear01/reusable/README.md) | 单位、调用、字段、边界 | — |

### 16.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalWormGear01/validation/VALIDATION_REPORT.md) | 参数、88 项测试、几何/运动数据、错误修正、限制 |
| [run_worm_tests.py](../experiments/MechanicalWormGear01/validation/run_worm_tests.py) | 可复现测试脚本 |
| [worm_validation_results.json](../experiments/MechanicalWormGear01/validation/worm_validation_results.json) | 结构化测试结果 |
| [worm_test_results.txt](../experiments/MechanicalWormGear01/validation/worm_test_results.txt) | `88 PASS, 0 FAIL` 实际记录 |
| [blender_motion.json](../experiments/MechanicalWormGear01/validation/blender_motion.json) | 5 帧蜗杆/蜗轮角度与轴位置 |
| [source_metrics.json](../experiments/MechanicalWormGear01/validation/source_metrics.json) | 参数、测试、样片 SHA256、证据等级 |
| [MechanicalWormGear01_B_4s.mp4](../experiments/MechanicalWormGear01/renders/MechanicalWormGear01_B_4s.mp4) | B 组 4 s 样片 |
| [worm_B_contact_sheet.png](../experiments/MechanicalWormGear01/renders/worm_B_contact_sheet.png) | 5 帧接触表 |

### 16.5 检索词

- 蜗轮蜗杆 / Worm Gear
- 蜗杆 / Worm
- 蜗轮 / Worm Wheel
- 交错轴 / Crossed Axes
- 头数 / Starts
- 导程角 / Lead Angle
- 传动比 / Ratio
- 自锁 / Self-locking
- 反驱 / Back-driving
- `i=z_wheel/starts`
- `tanλ=lead/(πd)`

### 16.6 Agent 调用说明

1. 先读本节与 `MECH-WORM-K1/K2/K3`；确认头数、蜗轮齿数、旋向和轴方向。
2. 几何调用 `worm_geometry.py`；传动比/转向调用 `worm_motion.py`。
3. 必须记录 `starts`、`z_wheel`、`lead`、`lead_angle`、中心距和轴定义。
4. `tanλ<μ` 只能作简化自锁指示；必须说明材料、润滑、载荷未验证。
5. 本实验的蜗轮齿不是共轭齿面；不能用它做接触、效率、寿命或制造结论。

## 17. MechanicalBevelGear01 — 标准直齿锥齿轮

### 17.1 核心结论

- 90° 相交轴，节锥顶点重合；主动轮轴 `+X`，从动轮轴 `+Z`。
- `tanδ1=z1/z2`、`tanδ2=z2/z1`、`δ1+δ2=90°`；`R=m/2*sqrt(z1²+z2²)`。
- `i=z2/z1`；两轮转向相反，节圆线速度相等。
- A 组：`m=.02, z1=20, z2=40`，`δ1=26.565°`、`δ2=63.435°`、`R=.447214 m`、`i=2`。
- B 组：`m=.025, z1=30, z2=30`，`δ1=δ2=45°`、`R=.530330 m`、`i=1`。
- 样片 A 组：主动轮 2 圈、从动轮 -1 圈；720×720、24 fps、96 帧、4.000 s；最大角度误差 `3.81e-5°`。

### 17.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-BEVEL-K1` | [BEVEL_PRINCIPLES.md](../experiments/MechanicalBevelGear01/knowledge/BEVEL_PRINCIPLES.md) | 90° 节锥、锥距、传动比、适用/不适用条件、失败记录 |
| `MECH-BEVEL-K2` | [BEVEL_GEOMETRY.md](../experiments/MechanicalBevelGear01/knowledge/BEVEL_GEOMETRY.md) | 坐标系、节锥、轮体/齿块/轴、装配、几何筛查、制造差异 |
| `MECH-BEVEL-K3` | [BEVEL_KINEMATICS.md](../experiments/MechanicalBevelGear01/knowledge/BEVEL_KINEMATICS.md) | 转角/角速度、A/B 数值、Blender 实测、证据等级 |

### 17.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [bevel_geometry.py](../experiments/MechanicalBevelGear01/reusable/bevel_geometry.py) | `BevelSpec`、节锥齿轮网格、轴、`build_bevel_pair` | Python 标准库 |
| [bevel_motion.py](../experiments/MechanicalBevelGear01/reusable/bevel_motion.py) | `BevelPair`、`BevelState`、转角/角速度/线速度 | Python 标准库 |
| [bevel_validation.py](../experiments/MechanicalBevelGear01/reusable/bevel_validation.py) | 节锥角、锥距、传动比、轴关系、网格与粗筛 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalBevelGear01/examples/minimal_example.py) | A 组最小调用，实际 `BEVEL_EXAMPLE_OK` | 无 Blender |
| [reusable/README.md](../experiments/MechanicalBevelGear01/reusable/README.md) | 单位、调用、字段、边界 | — |

### 17.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalBevelGear01/validation/VALIDATION_REPORT.md) | 参数、108 项测试、几何/运动数据、错误修正、限制 |
| [run_bevel_tests.py](../experiments/MechanicalBevelGear01/validation/run_bevel_tests.py) | 可复现测试脚本 |
| [bevel_validation_results.json](../experiments/MechanicalBevelGear01/validation/bevel_validation_results.json) | 结构化测试结果 |
| [bevel_test_results.txt](../experiments/MechanicalBevelGear01/validation/bevel_test_results.txt) | `108 PASS, 0 FAIL` 实际记录 |
| [blender_motion.json](../experiments/MechanicalBevelGear01/validation/blender_motion.json) | 5 帧双轴角度与残差 |
| [source_metrics.json](../experiments/MechanicalBevelGear01/validation/source_metrics.json) | 参数、测试、样片 SHA256、证据等级 |
| [MechanicalBevelGear01_A_4s.mp4](../experiments/MechanicalBevelGear01/renders/MechanicalBevelGear01_A_4s.mp4) | A 组 4 s 样片 |
| [bevel_A_contact_sheet.png](../experiments/MechanicalBevelGear01/renders/bevel_A_contact_sheet.png) | 5 帧接触表 |

### 17.5 检索词

- 直齿锥齿轮 / Straight Bevel Gear
- 节锥 / Pitch Cone
- 节锥角 / Cone Angle
- 锥距 / Cone Distance
- 相交轴 / Intersecting Axes
- 轴交角 / Shaft Angle
- 90° 转向 / Right-angle Drive
- 传动比 / Ratio
- `tanδ1=z1/z2`
- `R=m/2*sqrt(z1²+z2²)`

### 17.6 Agent 调用说明

1. 先读本节与 `MECH-BEVEL-K1/K2/K3`；确认轴交角、齿数、模数与节锥定义。
2. 几何调用 `bevel_geometry.py`；转向/传动比调用 `bevel_motion.py`。
3. 必须记录 `z1`、`z2`、`m`、`δ1`、`δ2`、`R`、`i`、两条轴的方位。
4. 本实验齿块不是共轭齿面；不能用于接触、强度、噪声、寿命或制造结论。
5. 只覆盖 90° 轴交角标准直齿锥齿轮；螺旋锥、准双曲面、非 90° 轴需另建实验。

## 18. MechanicalDifferential01 — 开放式锥齿轮差速器

### 18.1 核心结论

- 开放式对称差速器：`ω_L+ω_R=2ω_C`；两侧速度平均等于壳体速度。
- 直线：`ω_L=ω_R=ω_C`；转弯：两侧不同但平均不变。
- 行星轮随壳体公转，并相对壳体自转；本教学模型等齿数时 `ω_p=-ω_rel`。
- 四种工况：直线、左转、右转、左固定；左固定时右输出 `2ω_C`。
- 样片工况 B（`k=-0.5`）：壳体 2 圈、左 1 圈、右 3 圈、行星轮相对自转 1 圈；720×720、24 fps、96 帧、4.000 s；最大残差 `2.73e-5°`。
- 扭矩分配未建模；不能据此得出真实 `T_L≈T_R` 工程结论。

### 18.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-DIFF-K1` | [DIFFERENTIAL_PRINCIPLES.md](../experiments/MechanicalDifferential01/knowledge/DIFFERENTIAL_PRINCIPLES.md) | 结构、速度约束、自转/公转、四种工况、理想扭矩、适用边界、失败记录 |
| `MECH-DIFF-K2` | [DIFFERENTIAL_GEOMETRY.md](../experiments/MechanicalDifferential01/knowledge/DIFFERENTIAL_GEOMETRY.md) | 45° 节锥布局、任务 4 复用、行星架、几何筛查、制造差距 |
| `MECH-DIFF-K3` | [DIFFERENTIAL_KINEMATICS.md](../experiments/MechanicalDifferential01/knowledge/DIFFERENTIAL_KINEMATICS.md) | 公式、四工况数值、行星轮自转、Blender 实测、证据等级 |

### 18.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [differential_geometry.py](../experiments/MechanicalDifferential01/reusable/differential_geometry.py) | `DifferentialSpec`、左右半轴/上下行星轮、行星架、十字轴 | 显式复用任务 4 `bevel_geometry.py` |
| [differential_motion.py](../experiments/MechanicalDifferential01/reusable/differential_motion.py) | `OpenDifferential`、四工况、行星轮自转 | Python 标准库 |
| [differential_validation.py](../experiments/MechanicalDifferential01/reusable/differential_validation.py) | Willis 关系、残差、几何、非法输入 | Python 标准库 |
| [minimal_example.py](../experiments/MechanicalDifferential01/examples/minimal_example.py) | 四工况最小调用，实际 `DIFFERENTIAL_EXAMPLE_OK` | 无 Blender |
| [reusable/README.md](../experiments/MechanicalDifferential01/reusable/README.md) | 单位、调用、字段、复用关系、边界 | — |

### 18.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalDifferential01/validation/VALIDATION_REPORT.md) | 参数、157 项测试、四工况、几何/运动数据、错误修正、限制 |
| [run_differential_tests.py](../experiments/MechanicalDifferential01/validation/run_differential_tests.py) | 可复现测试脚本 |
| [differential_validation_results.json](../experiments/MechanicalDifferential01/validation/differential_validation_results.json) | 结构化测试结果 |
| [differential_test_results.txt](../experiments/MechanicalDifferential01/validation/differential_test_results.txt) | `157 PASS, 0 FAIL` 实际记录 |
| [blender_motion.json](../experiments/MechanicalDifferential01/validation/blender_motion.json) | 5 帧壳体/左右/行星轮角度与残差 |
| [source_metrics.json](../experiments/MechanicalDifferential01/validation/source_metrics.json) | 参数、测试、样片 SHA256、复用关系、证据等级 |
| [MechanicalDifferential01_4s.mp4](../experiments/MechanicalDifferential01/renders/MechanicalDifferential01_4s.mp4) | 4 s 样片 |
| [differential_contact_sheet.png](../experiments/MechanicalDifferential01/renders/differential_contact_sheet.png) | 5 帧接触表 |

### 18.5 检索词

- 差速器 / Differential
- 开放式差速器 / Open Differential
- 锥齿轮差速器 / Bevel Gear Differential
- 行星轮 / Planet Pinion
- 半轴齿轮 / Side Gear
- 差速 / Differential Action
- 自转 / Spin
- 公转 / Orbit
- `ω_L+ω_R=2ω_C`
- `ω_p=-ω_rel`

### 18.6 Agent 调用说明

1. 先读本节与 `MECH-DIFF-K1/K2/K3`；确认开放式、对称、等齿数教学模型。
2. 几何调用 `differential_geometry.py`；速度与工况调用 `differential_motion.py`。
3. 必须记录 `ω_C`、`k`、`ω_L`、`ω_R`、行星轮自转/公转。
4. 不得把本实验用于扭矩分配、限滑、托森、电子差速或承载结论。
5. 颜色区分上下行星轮仅为观察公转，不代表不同零件。

## 19. MechanicalRatchetPawl01 — 棘轮与棘爪

### 19.1 核心结论

- 齿距角 `δθ=2π/N`；每次推进 `k` 齿时 `Δθ=k·2π/N`。
- A 组 24 齿，15°/步；B 组 36 齿、每次 2 齿，20°/步。
- 一个周期 0.60 s：0.45 s 驱动前进、0.15 s 抬爪复位且棘轮保持。
- 反向请求不产生负向轮角，表达几何单向性；不是接触力/冲击模型。
- 样片 720×720、24 fps、108 帧、4.500 s；7.5 个周期累计约 113.6°；Blender 轮角最大误差 `1.6e-6°`。

### 19.2 知识资产

| 资产 ID | 文件 | 内容 |
|---------|------|------|
| `MECH-RATCHET-K1` | [PRINCIPLES.md](../experiments/MechanicalRatchetPawl01/knowledge/PRINCIPLES.md) | 单向分度、齿距角、A/B 参数、边界 |
| `MECH-RATCHET-K2` | [GEOMETRY.md](../experiments/MechanicalRatchetPawl01/knowledge/GEOMETRY.md) | 锯齿轮廓、棘爪、枢轴、装配与可见性 |
| `MECH-RATCHET-K3` | [KINEMATICS.md](../experiments/MechanicalRatchetPawl01/knowledge/KINEMATICS.md) | 驱动/复位、抬升、反向阻断、连续性 |
| `MECH-RATCHET-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalRatchetPawl01/knowledge/IMPLEMENTATION_GUIDE.md) | 调用、单位、Blender 装配、复现 |

### 19.3 可调用模块

| 模块 | 用途 | 依赖 |
|------|------|------|
| [ratchet_geometry.py](../experiments/MechanicalRatchetPawl01/reusable/ratchet_geometry.py) | `RatchetSpec`、锯齿轮、棘爪、装配 | Python 标准库 |
| [ratchet_motion.py](../experiments/MechanicalRatchetPawl01/reusable/ratchet_motion.py) | `RatchetDrive`、`RatchetState`、反向请求 | `ratchet_geometry` |
| [ratchet_validation.py](../experiments/MechanicalRatchetPawl01/reusable/ratchet_validation.py) | 几何/运动自检与指标 | 上述两模块 |
| [minimal_example.py](../experiments/MechanicalRatchetPawl01/examples/minimal_example.py) | 最小调用，实际 `RATCHET_EXAMPLE_OK` | 无 Blender |
| [reusable/README.md](../experiments/MechanicalRatchetPawl01/reusable/README.md) | 单位、接口、边界 | — |

### 19.4 验证资产

| 文件 | 用途 |
|------|------|
| [VALIDATION_REPORT.md](../experiments/MechanicalRatchetPawl01/validation/VALIDATION_REPORT.md) | 83 项测试、Blender 采样、限制 |
| [run_ratchet_tests.py](../experiments/MechanicalRatchetPawl01/validation/run_ratchet_tests.py) | 可复现测试 |
| [ratchet_validation_results.json](../experiments/MechanicalRatchetPawl01/validation/ratchet_validation_results.json) | 结构化结果 |
| [ratchet_test_results.txt](../experiments/MechanicalRatchetPawl01/validation/ratchet_test_results.txt) | `83 PASS, 0 FAIL` 实际记录 |
| [blender_motion.json](../experiments/MechanicalRatchetPawl01/validation/blender_motion.json) | 6 帧轮/爪角与误差 |
| [ratchet_pawl_01.mp4](../experiments/MechanicalRatchetPawl01/renders/ratchet_pawl_01.mp4) | 4.5 s 样片 |
| [ratchet_contact_sheet.png](../experiments/MechanicalRatchetPawl01/renders/ratchet_contact_sheet.png) | 5 帧接触表 |

### 19.5 检索词

- 棘轮 / Ratchet
- 棘爪 / Pawl
- 单向分度 / One-way Indexing
- 反向锁止 / Backstop
- 齿距角 / Tooth Pitch Angle
- 抬爪 / Pawl Lift
- `δθ=2π/N`
- `Δθ=k·2π/N`

### 19.6 Agent 调用说明

1. 先读本节与 `MECH-RATCHET-K1~K4`；确认只表达理想分度。
2. 角度用 `ratchet_geometry`，步进/保持用 `ratchet_motion`。
3. 必须记录齿数、每次推进齿数、周期相位和累计转角。
4. 不得把本实验用于接触力、冲击、弹跳、寿命或自锁安全结论。
5. 样片橙色标记只用于观察旋转，不是机构零件。

## 20. MechanicalGenevaDrive01 — 外日内瓦槽轮

### 20.1 核心结论

- 分度角 `Δθ=2π/n`；A 组 4 槽 90°，B 组 6 槽 60°。
- `α=π/n`，销半径 `r=d sinα`，进入/退出半角 `β=π/2-α`。
- 曲柄分度区间 `2β=π-2α`：A 组 90°，B 组 120°；其余为停歇。
- 槽线角 `φ=atan2(r sinθ, r cosθ-d)`；入口/出口速度比为 0。
- A 组峰值速度比 2.414，B 组 1.000；分度积分与 `Δθ` 误差 `5.1e-8 rad`。
- 样片 A 组 720×720、24 fps、108 帧、4.500 s，曲柄 2.5 圈，槽轮 225°。

### 20.2 知识资产

| 资产 ID | 文件 | 内容 |
|---|---|---|
| `MECH-GENEVA-K1` | [PRINCIPLES.md](../experiments/MechanicalGenevaDrive01/knowledge/PRINCIPLES.md) | 槽数、销半径、分度/停歇、速度比 |
| `MECH-GENEVA-K2` | [GEOMETRY.md](../experiments/MechanicalGenevaDrive01/knowledge/GEOMETRY.md) | 槽轮轮廓、锁止凸轮、轴向分层 |
| `MECH-GENEVA-K3` | [KINEMATICS.md](../experiments/MechanicalGenevaDrive01/knowledge/KINEMATICS.md) | 分度/停歇、边界连续、反向、积分 |
| `MECH-GENEVA-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalGenevaDrive01/knowledge/IMPLEMENTATION_GUIDE.md) | 调用、装配、参数与复现 |

### 20.3 可调用模块

| 模块 | 用途 | 依赖 |
|---|---|---|
| [geneva_geometry.py](../experiments/MechanicalGenevaDrive01/reusable/geneva_geometry.py) | `GenevaSpec`、槽轮、锁止凸轮、曲柄臂 | Python 标准库 |
| [geneva_motion.py](../experiments/MechanicalGenevaDrive01/reusable/geneva_motion.py) | `GenevaDrive`、`GenevaState`、速度比 | `geneva_geometry` |
| [geneva_validation.py](../experiments/MechanicalGenevaDrive01/reusable/geneva_validation.py) | 几何/运动自检 | 上述两模块 |
| [minimal_example.py](../experiments/MechanicalGenevaDrive01/examples/minimal_example.py) | 4/6 槽最小调用，实际 `GENEVA_EXAMPLE_OK` | 无 Blender |

### 20.4 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalGenevaDrive01/validation/VALIDATION_REPORT.md) | 100 项测试、几何/运动数据 |
| [run_geneva_tests.py](../experiments/MechanicalGenevaDrive01/validation/run_geneva_tests.py) | 可复现测试 |
| [geneva_validation_results.json](../experiments/MechanicalGenevaDrive01/validation/geneva_validation_results.json) | 结构化结果 |
| [geneva_test_results.txt](../experiments/MechanicalGenevaDrive01/validation/geneva_test_results.txt) | `100 PASS, 0 FAIL` |
| [blender_motion.json](../experiments/MechanicalGenevaDrive01/validation/blender_motion.json) | 7 个曲柄角采样 |
| [geneva_drive_01.mp4](../experiments/MechanicalGenevaDrive01/renders/geneva_drive_01.mp4) | 4.5 s 样片 |
| [geneva_contact_sheet.png](../experiments/MechanicalGenevaDrive01/renders/geneva_contact_sheet.png) | 5 帧接触表 |

### 20.5 检索词

- 日内瓦机构 / Geneva Drive
- 槽轮 / Maltese Cross
- 间歇分度 / Intermittent Indexing
- 停歇 / Dwell
- 锁止圆弧 / Locking Arc
- 驱动销 / Drive Pin
- `Δθ=2π/n`
- `r=d sinα`

### 20.6 Agent 调用说明

1. 先读 `MECH-GENEVA-K1~K4`；确认是外啮合、理想运动学。
2. 输入是曲柄角，输出是槽轮角；必须记录 `phase` 与 `index_fraction`。
3. 锁止凸轮是近似 C 形环，不得当作共轭锁止面或接触证明。
4. 综合装置可调用 `GenevaDrive.sample()` 的 `index/dwell` 相位，但必须显式 import。

## 21. MechanicalWhitworthQuickReturn01 — Whitworth 急回机构

### 21.1 核心结论

- 极位由 `OP⊥QP` 相切条件确定：`sinβ=r/h`，曲柄极位 `β` 与 `π-β`。
- 工作角 `π+2β`，回程角 `π-2β`，急回比 `K=(π+2β)/(π-2β)`。
- A 组 `r=0.055 m, h=0.100 m`：`β=33.367°`，工作 246.734°、回程 113.266°，`K=2.1784`，行程 0.28936 m。
- B 组 `r=0.065 m`：`β=40.542°`，`K=2.6394`，行程 0.33307 m。
- 摇杆角 `α=atan2(r sinθ-h, r cosθ)`；滑块由连杆闭链求解，过中心无跳变。
- 样片 720×720、24 fps、108 帧、4.500 s，曲柄 2 圈。

### 21.2 知识资产

| 资产 ID | 文件 | 内容 |
|---|---|---|
| `MECH-WITHWORTH-K1` | [PRINCIPLES.md](../experiments/MechanicalWhitworthQuickReturn01/knowledge/PRINCIPLES.md) | 极位、急回比、闭链公式 |
| `MECH-WITHWORTH-K2` | [GEOMETRY.md](../experiments/MechanicalWhitworthQuickReturn01/knowledge/GEOMETRY.md) | 长槽摇杆、连杆长度、轴向分层 |
| `MECH-WITHWORTH-K3` | [KINEMATICS.md](../experiments/MechanicalWhitworthQuickReturn01/knowledge/KINEMATICS.md) | 摇杆/滑块、工作/回程时间 |
| `MECH-WITHWORTH-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalWhitworthQuickReturn01/knowledge/IMPLEMENTATION_GUIDE.md) | 参数、装配、复现 |

### 21.3 可调用模块

| 模块 | 用途 | 依赖 |
|---|---|---|
| [whitworth_geometry.py](../experiments/MechanicalWhitworthQuickReturn01/reusable/whitworth_geometry.py) | `WhitworthSpec`、长槽摇杆、曲柄盘、滑块 | Python 标准库 |
| [whitworth_motion.py](../experiments/MechanicalWhitworthQuickReturn01/reusable/whitworth_motion.py) | `WhitworthDrive`、极位、急回比、滑块位置 | `whitworth_geometry` |
| [whitworth_validation.py](../experiments/MechanicalWhitworthQuickReturn01/reusable/whitworth_validation.py) | 闭链、行程、连续性自检 | 上述两模块 |
| [minimal_example.py](../experiments/MechanicalWhitworthQuickReturn01/examples/minimal_example.py) | A/B 最小调用，`WHITWORTH_EXAMPLE_OK` | 无 Blender |

### 21.4 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalWhitworthQuickReturn01/validation/VALIDATION_REPORT.md) | 70 项测试、A/B 数值、Blender 采样 |
| [run_whitworth_tests.py](../experiments/MechanicalWhitworthQuickReturn01/validation/run_whitworth_tests.py) | 可复现测试 |
| [whitworth_validation_results.json](../experiments/MechanicalWhitworthQuickReturn01/validation/whitworth_validation_results.json) | 结构化结果 |
| [whitworth_test_results.txt](../experiments/MechanicalWhitworthQuickReturn01/validation/whitworth_test_results.txt) | `70 PASS, 0 FAIL` |
| [blender_motion.json](../experiments/MechanicalWhitworthQuickReturn01/validation/blender_motion.json) | 6 个曲柄角采样 |
| [whitworth_quick_return_01.mp4](../experiments/MechanicalWhitworthQuickReturn01/renders/whitworth_quick_return_01.mp4) | 4.5 s 样片 |
| [whitworth_contact_sheet.png](../experiments/MechanicalWhitworthQuickReturn01/renders/whitworth_contact_sheet.png) | 5 帧接触表 |

### 21.5 检索词

- Whitworth / 惠氏急回
- 急回机构 / Quick Return
- 长槽摇杆 / Slotted Lever
- 急回比 / Quick Return Ratio
- 极位 / Extreme Position
- `K=(π+2β)/(π-2β)`
- `sinβ=r/h`

### 21.6 Agent 调用说明

1. 先读 `MECH-WITHWORTH-K1~K4`；不要把它当普通曲柄滑块。
2. 急回比必须由 `β` 计算，不得手写固定节奏。
3. 滑块位置是闭链结果，不能只移动滑块网格。
4. 不得用本实验推导切削力、扭矩或功率。





## 22. MechanicalToggleLinkage01 · 肘节机构与过中心锁止（第四阶段任务 4）

### 22.1 核心结论

- 平面两杆肘节：固定铰 `F=(0,0.105)`、曲柄中心 `O=(0,-0.030)`、`r=0.035`、`a=0.095`、`b=0.075`，死点 `J=(0,0.010)`。
- 死点条件 `f_y-a=o_y-r+b`；两圆交点按 `sign(φ)` 选支，避免过中心时 `Jx` 跳变。
- A 组止于死点 `φ=0`，理论间隙 `0.0001 m`，增益封顶 `1e6`；不能保持。
- B 组到 `φ=0.160 rad`，`J=(0.008569,0.010387)`，`Jx>0`，间隙 `0.000487 m`，几何锁止。
- 增益 `φ=-0.3→3.747`、`-0.2→5.703`、`-0.1→11.503`、`-0.01→115.346`；这是位移比，不是夹紧力。
- 样片 108 帧 / 4.5 s，前 3.0 s 扫过死点，后 1.5 s 保持锁止。

### 22.2 知识资产

| 资产 ID | 文件 | 内容 |
|---|---|---|
| `MECH-TOGGLE-K1` | [PRINCIPLES.md](../experiments/MechanicalToggleLinkage01/knowledge/PRINCIPLES.md) | 肘节、死点、过中心、虚功与真实边界 |
| `MECH-TOGGLE-K2` | [GEOMETRY.md](../experiments/MechanicalToggleLinkage01/knowledge/GEOMETRY.md) | 两圆交点、分支、夹紧垫、装配 |
| `MECH-TOGGLE-K3` | [KINEMATICS.md](../experiments/MechanicalToggleLinkage01/knowledge/KINEMATICS.md) | 输入输出、增益表、连续性、残差 |
| `MECH-TOGGLE-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalToggleLinkage01/knowledge/IMPLEMENTATION_GUIDE.md) | 模块接口、复现、踩坑、复用关系 |

### 22.3 可调用模块

| 模块 | 用途 | 依赖 |
|---|---|---|
| [toggle_geometry.py](../experiments/MechanicalToggleLinkage01/reusable/toggle_geometry.py) | `ToggleSpec`、死点位置、夹紧垫、几何自检 | Python 标准库 |
| [toggle_motion.py](../experiments/MechanicalToggleLinkage01/reusable/toggle_motion.py) | `ToggleDrive`、曲柄销、两圆交点、增益、锁止 | `toggle_geometry` |
| [toggle_validation.py](../experiments/MechanicalToggleLinkage01/reusable/toggle_validation.py) | 参数、闭环、增益、限位、连续性 | 上述两模块 |

调用入口：

```python
from reusable import ToggleSpec, ToggleDrive
drive = ToggleDrive(ToggleSpec(), allow_over_center=True)
state = drive.sample(0.08)
```

### 22.4 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalToggleLinkage01/validation/VALIDATION_REPORT.md) | 69 项测试、A/B 数值、Blender 回读 |
| [run_toggle_tests.py](../experiments/MechanicalToggleLinkage01/validation/run_toggle_tests.py) | 可复现测试 |
| [blender_motion.json](../experiments/MechanicalToggleLinkage01/validation/blender_motion.json) | 6 帧回读，最大误差 `4.63e-10 m` |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalToggleLinkage01/validation/KNOWN_LIMITATIONS.md) | 理论增益、摩擦、弹性、限位边界 |

### 22.5 检索词

- 肘节机构 / Toggle Linkage
- 过中心 / Over-centre
- 死点 / Dead Centre
- 机械增益 / Mechanical Advantage
- 夹紧自锁 / Clamping Lock
- 两圆交点 / Circle-Circle Intersection
- `F_out/F_in=dx_in/dy_out`

### 22.6 Agent 调用说明

1. 先读 `MECH-TOGGLE-K1~K4`；不要把理论增益当夹紧力。
2. 选支必须用曲柄角符号，不得用“离上一帧最近”代替。
3. A 组只到死点，B 组才允许 `+0.160 rad`；两者不可混用。
4. 过中心是几何条件，不是自锁证明。
5. 第五阶段可 import 本模块做推料/定位，不得复制改名。


## 23. MechanicalIndexingAssembly01 · 机械间歇送料组合装置（第四阶段任务 5）

### 23.1 核心结论

- 主输入轴 3.0 s/圈，四槽外 Geneva 每周期分度 90°，五个周期累计 -450°。
- 凸轮 3-4-5 升程：0–90° 低停程（覆盖分度），150–210° 高停程（覆盖推料），210–270° 回程。
- 推料杆退回 0.318 m，最远 0.458 m；前缘 0.465 m，越过台面边缘 0.455 m，工件被推到 0.490 m 后落下。
- 分度时推料头前缘 0.325 m 与工件左面 0.355 m 保持 0.030 m 间隙。
- 样片 192 帧 / 8.0 s，两个完整循环。

### 23.2 相位表

| u | 阶段 | 台角 | 推料杆 |
|---|---|---|---|
| 0–0.04 | 工件进入 | 0→-14° | 0.318 |
| 0.04–0.25 | 分度 | →-90° | 0.318 |
| 0.25–0.28 | 停歇定位 | -90° | 0.318 |
| 0.28–0.4167 | 接近 | -90° | →0.458 |
| 0.4167–0.5833 | 推料 | -90° | 0.458 |
| 0.5833–0.75 | 退回 | -90° | →0.318 |
| 0.75–1.0 | 空闲 | -90° | 0.318 |

### 23.3 知识资产

| 资产 ID | 文件 | 内容 |
|---|---|---|
| `MECH-INDEX-K1` | [PRINCIPLES.md](../experiments/MechanicalIndexingAssembly01/knowledge/PRINCIPLES.md) | 组合原理、六阶段、硬约束 |
| `MECH-INDEX-K2` | [GEOMETRY.md](../experiments/MechanicalIndexingAssembly01/knowledge/GEOMETRY.md) | 工作台、推料、行程、分层 |
| `MECH-INDEX-K3` | [KINEMATICS.md](../experiments/MechanicalIndexingAssembly01/knowledge/KINEMATICS.md) | 台角、凸轮、工件、五周期 |
| `MECH-INDEX-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalIndexingAssembly01/knowledge/IMPLEMENTATION_GUIDE.md) | 模块、复用路径、踩坑 |

### 23.4 可调用模块

| 模块 | 用途 | 依赖 |
|---|---|---|
| [indexing_assembly_geometry.py](../experiments/MechanicalIndexingAssembly01/reusable/indexing_assembly_geometry.py) | `IndexingSpec`、工位、推料行程 | Geneva 几何 |
| [indexing_assembly_motion.py](../experiments/MechanicalIndexingAssembly01/reusable/indexing_assembly_motion.py) | `IndexingAssemblyDrive`、台角、凸轮、工件 | Geneva/Cam 运动 |
| [indexing_assembly_validation.py](../experiments/MechanicalIndexingAssembly01/reusable/indexing_assembly_validation.py) | 相位、五周期、几何、连续性 | 上述模块 |
| [phase_controller.py](../experiments/MechanicalIndexingAssembly01/reusable/phase_controller.py) | 阶段表与无缝覆盖检查 | Python 标准库 |

调用入口：

```python
from reusable import IndexingSpec, IndexingAssemblyDrive
state = IndexingAssemblyDrive(IndexingSpec()).sample(1.6)
```

### 23.5 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalIndexingAssembly01/validation/VALIDATION_REPORT.md) | 44 项测试、相位、Blender 回读 |
| [run_indexing_tests.py](../experiments/MechanicalIndexingAssembly01/validation/run_indexing_tests.py) | 可复现测试 |
| [blender_readback.json](../experiments/MechanicalIndexingAssembly01/validation/blender_readback.json) | 9 帧回读 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalIndexingAssembly01/validation/KNOWN_LIMITATIONS.md) | 接触、摩擦、分度重叠等边界 |

### 23.6 复用关系

| 旧模块 | 复用什么 |
|---|---|
| `MechanicalGenevaDrive01/reusable/geneva_geometry.py` | `GenevaSpec`、`build_geneva_wheel`、`build_lock_cam`、`build_crank_arm` |
| `MechanicalGenevaDrive01/reusable/geneva_motion.py` | `GenevaDrive` |
| `MechanicalCamFollower01/reusable/cam_motion.py` | `CamMotion`、`PhaseConfig` |

明确未用：GearPair、RackPinion、SliderCrank、Differential、Toggle。原因是本装置不需要额外速比/齿条/曲柄滑块/差速/夹紧，硬塞会增加自由度。

### 23.7 检索词

- 间歇送料 / Indexing Feed
- 分度工作台 / Indexing Table
- 日内瓦 + 凸轮组合 / Geneva Cam Assembly
- 相位控制 / Phase Control
- 推料机构 / Pusher
- 五周期验证 / Five-cycle Validation

### 23.8 Agent 调用说明

1. 先读 `MECH-INDEX-K1~K4` 和第 22 节 Geneva、凸轮条目。
2. 分度窗口内推料杆必须为 0.318 m，不能只靠视觉判断。
3. 推料行程必须越过 0.455 m 台面边缘，否则工件会被下一分度带回。
4. 第五周期结束后停止，不自动合并 main。

## 24. MechanicalUniversalJoint01 · 十字轴万向节（第五阶段任务 1）

### 24.1 核心结论

- 两根相交轴通过十字轴传递旋转，输出转角满足 `tanφ = cosα·tanθ`，实现时用 `atan2(cosα·sinθ, cosθ)` 处理象限。
- 瞬时角速度比 `ω_out/ω_in = cosα/(1-sin²α·sin²θ)`；极值 `cosα`（θ=0）与 `1/cosα`（θ=90°），周期 π，即一圈两次速度波动。
- 三组夹角 0°/15°/30°：ratio 分别为恒定 1 / `0.965926…1.035276` / `0.866025…1.154701`；30° 时瞬时速度偏差约 ±15.5%。
- 输入一圈输出一圈（`∫ratio dθ = 2π`），但 `mean(dθ/dφ) = (1-sin²α/2)/cosα ≠ 1`（30° 时 1.010363）。这两条必须分开验证。
- 耳轴相位约定：θ=0 时主动耳轴沿 `+Z`（垂直于两轴平面），φ=0 时从动耳轴沿 `(sinα,−cosα,0)`（在两轴平面内）。此约定下 `a·b ≡ 0` 当且仅当 φ 正确，几何正交性因此成为运动学的独立校验。
- 样片 108 帧 / 4.5 s，输入两圈；相机固定，运动全部来自物体变换。

### 24.2 参数与 A/B/C 组

| 组 | 夹角 | ratio 范围 | 用途 |
|---|---|---|---|
| A | 0° | 1.000000 恒定 | 等速基准，φ≡θ |
| B | 15° | 0.965926 … 1.035276 | 常用工况量级 |
| C | 30° | 0.866025 … 1.154701 | 样片工况，波动可见 |

样片显示参数：`fork_radius 0.050`、`cross_half_span 0.068`、`arm_width 0.013`、`tube_radius 0.017`、两侧轴长 `0.145`。模块默认值为 `0.042 / 0.052 / 0.016 / 0.018 / 0.230`，两组参数互不覆盖。

### 24.3 知识资产

| 资产 ID | 文件 | 内容 |
|---|---|---|
| `MECH-UJ-K1` | [PRINCIPLES.md](../experiments/MechanicalUniversalJoint01/knowledge/PRINCIPLES.md) | 机构构成、二倍频波动成因、平均转速、二次力矩缺失、常见误解 |
| `MECH-UJ-K2` | [GEOMETRY.md](../experiments/MechanicalUniversalJoint01/knowledge/GEOMETRY.md) | 坐标约定、耳轴相位、尺寸自检、网格构造、装配关系、干涉筛查边界 |
| `MECH-UJ-K3` | [KINEMATICS.md](../experiments/MechanicalUniversalJoint01/knowledge/KINEMATICS.md) | `tanφ` 关系、ratio 推导、积分恒等式与测度、数值微分、Blender 实现、角度比较写法 |
| `MECH-UJ-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalUniversalJoint01/knowledge/IMPLEMENTATION_GUIDE.md) | 目录、调用方式、跨实验导入、渲染命令、场景要点、参数经验、改动前检查 |

### 24.4 可调用模块

| 文件 | 导出 | 依赖 |
|---|---|---|
| [universal_joint_geometry.py](../experiments/MechanicalUniversalJoint01/reusable/universal_joint_geometry.py) | `UJSpec`、`cross_trunnion_axes`、`build_tube`、`build_fork`、`build_cross`、`MeshData` | Python 标准库 |
| [universal_joint_kinematics.py](../experiments/MechanicalUniversalJoint01/reusable/universal_joint_kinematics.py) | `UniversalJoint`、`UJState` | 上述 geometry |
| [universal_joint_validation.py](../experiments/MechanicalUniversalJoint01/reusable/universal_joint_validation.py) | `validate_universal_joint()` | 上述两模块 |

调用入口：

```python
from reusable import UJSpec, UniversalJoint, cross_trunnion_axes

spec  = UJSpec(angle_rad=math.radians(30.0))
joint = UniversalJoint(spec)
state = joint.sample(math.radians(90.0))
state.ratio                   # 1.154701
state.phi_out_unwrapped_rad   # 连续输出角，可直接做关键帧
```

跨实验导入必须用 `sys.path.insert(0, <repo root>)` + `from experiments.MechanicalUniversalJoint01.reusable... import ...`；把 `reusable/` 直接加进 `sys.path` 会因相对 import 失败。

### 24.5 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalUniversalJoint01/validation/VALIDATION_REPORT.md) | 50 项测试分组、关键数值、回读公差 |
| [run_universal_joint_tests.py](../experiments/MechanicalUniversalJoint01/validation/run_universal_joint_tests.py) | 可复现测试入口 |
| [blender_readback.json](../experiments/MechanicalUniversalJoint01/validation/blender_readback.json) | 108 帧实际变换回读（E2） |
| [blender_motion.json](../experiments/MechanicalUniversalJoint01/validation/blender_motion.json) | 写入场景的期望角度，供对照 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalUniversalJoint01/validation/KNOWN_LIMITATIONS.md) | 动力学、二次力矩、面级干涉、适用范围 |
| [source_metrics.json](../experiments/MechanicalUniversalJoint01/validation/source_metrics.json) | 参数、测试计数、回读误差、样片指标 |

回读结论：叉耳方向最大偏差 `0.0237°`、耳轴正交性偏差 `0.000024°`、回读比值与模型比值最大差 `0.00044`；残差为 float32 量化。

### 24.6 复用关系

| 方向 | 说明 |
|---|---|
| 上游复用 | 无。本库此前没有相交轴关节模块，引用齿轮/带/链模块改名即违反复用规则 |
| 下游供用 | 第五阶段任务 2 `MechanicalDoubleUniversalJoint01` 通过公开接口调用 `UniversalJoint`、`UJSpec`、`cross_trunnion_axes` |
| 后续供用 | 任务 5 `MechanicalDrivetrainAssembly01` 的输入段 |

### 24.7 检索词

- 十字轴万向节 / Cardano joint / Hooke joint / U-joint
- 相交轴传动 / intersecting-axis drive
- 不等速传动 / non-constant velocity
- 速度波动 / two-per-revolution velocity fluctuation
- 叉架相位 / yoke phase
- 二次力矩 / secondary couple

### 24.8 Agent 调用说明

1. 需要"两根有夹角的轴怎么传旋转"时用本条目，不要用齿轮副（平行轴定比）替代。
2. 报结论时必须带上夹角：α=0 才等速，任何 α>0 都有二倍频波动。禁止写成"万向节等速传动"。
3. 需要等速时不要改本模块，改用任务 2 的双万向节（平行轴 + 等夹角 + 正确相位三个条件同时成立）。
4. 只能声称运动学与 Blender 回读已验证；动力学、承载、二次力矩、面级干涉均未验证，见 GAP-031。
5. 样片看不出速度波动，速度波动的证据在 `validation/test_results.txt`，不要用视频代替数值。

## 25. MechanicalDoubleUniversalJoint01 · 双万向节与等速补偿（第五阶段任务 2）

### 25.1 核心结论

- 两个单节串联，输出角由几何正交约束解出：`φ_out = atan2(-cos b·cos s, sin s)`，`s = φ_mid + ψ`。
- 等速条件三条**同时**成立：输入输出轴平行、两节夹角相等、中间轴两叉架同相位（ψ=0 或 180°）。
- A 组（20°/20°/ψ=0）：整链比值恒 1（`max|ratio-1| = 4.4e-16`），`φ_out − θ` 恒为 −90°（极差 `1.8e-15`）。
- B 组（ψ=90°）：波动 `0.249452`，恰为单节 20° 波动（0.1245）的两倍——同相波动叠加。
- C 组（15°/25°）：残留波动 `0.127502`。
- 等速时中间轴仍不匀速：`0.9397…1.0642`（摆幅 0.1245）。波动被关在中间轴里，这是样片可见的证据。
- 输出相对输入的 −90° 是装配钟位，不是误差；报"等速"要报"比值恒 1 + 偏移为常数"。
- 样片 108 帧 / 4.5 s，输入两圈；相机固定。

### 25.2 三工况

| 工况 | 夹角 A/B | ψ | 比值范围 | 波动 | 判定 |
|---|---|---|---|---|---|
| A | 20°/20° | 0° | 1.000000…1.000000 | 0.000000 | 等速 |
| B | 20°/20° | 90° | 0.883022…1.132474 | 0.249452 | 波动叠加 |
| C | 15°/25° | 0° | 0.938279…1.065781 | 0.127502 | 残留波动 |

### 25.3 知识资产

| 资产 ID | 文件 | 内容 |
|---|---|---|
| `MECH-DUJ-K1` | [PRINCIPLES.md](../experiments/MechanicalDoubleUniversalJoint01/knowledge/PRINCIPLES.md) | 抵消三条件、为何抵消、不能称 CV、失效边界 |
| `MECH-DUJ-K2` | [GEOMETRY.md](../experiments/MechanicalDoubleUniversalJoint01/knowledge/GEOMETRY.md) | Z 型布置、ψ 定义、叉架 roll、尺寸自检、网格复用路径 |
| `MECH-DUJ-K3` | [KINEMATICS.md](../experiments/MechanicalDoubleUniversalJoint01/knowledge/KINEMATICS.md) | 第二节约束推导、闭式解、局部/整链比值、等速恒等式 |
| `MECH-DUJ-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalDoubleUniversalJoint01/knowledge/IMPLEMENTATION_GUIDE.md) | 模块调用、与单节复用、场景构建、踩坑 |

### 25.4 可调用模块

| 文件 | 导出 | 依赖 |
|---|---|---|
| [double_universal_geometry.py](../experiments/MechanicalDoubleUniversalJoint01/reusable/double_universal_geometry.py) | `DoubleUJSpec`、`trunnion_axes`、`yoke_local_roll`、`mid_shaft_rotation`、`out_shaft_rotation`、`rot_x`、`rot_z` | 标准库 |
| [double_universal_kinematics.py](../experiments/MechanicalDoubleUniversalJoint01/reusable/double_universal_kinematics.py) | `DoubleUniversalJoint`、`DoubleUJState` | 上述 geometry |
| [double_universal_validation.py](../experiments/MechanicalDoubleUniversalJoint01/reusable/double_universal_validation.py) | `validate_double_universal_joint()` | 上述两模块 |

调用入口：

```python
from experiments.MechanicalDoubleUniversalJoint01.reusable import DoubleUJSpec, DoubleUniversalJoint

spec  = DoubleUJSpec(angle_a_rad=math.radians(20), angle_b_rad=math.radians(20), phase_rad=0.0)
joint = DoubleUniversalJoint(spec)
joint.output_uniformity_error()              # 4.4e-16 -> 等速
joint.sample(math.radians(30)).out_ratio     # 1.0
```

### 25.5 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalDoubleUniversalJoint01/validation/VALIDATION_REPORT.md) | 52 项分组、三工况数值、回读公差 |
| [run_double_universal_joint_tests.py](../experiments/MechanicalDoubleUniversalJoint01/validation/run_double_universal_joint_tests.py) | 测试入口 |
| [blender_readback.json](../experiments/MechanicalDoubleUniversalJoint01/validation/blender_readback.json) | 108 帧回读（E2） |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalDoubleUniversalJoint01/validation/KNOWN_LIMITATIONS.md) | 结论边界、未做样片的工况、范围 |
| [source_metrics.json](../experiments/MechanicalDoubleUniversalJoint01/validation/source_metrics.json) | 参数、测试计数、回读误差、样片指标 |

回读：中间轴扭转 `1.8e-5°`、输出 `1.7e-5°`、十字轴正交 `1.6e-5°`、耳轴方向 `0.021°`、比值 `3e-6`、两轴轴线零漂移。

### 25.6 复用关系

| 方向 | 说明 |
|---|---|
| 上游复用 | `MechanicalUniversalJoint01`：`UJSpec`、`build_fork`、`build_cross`、`build_tube`（真 import，未复制源码） |
| 下游供用 | 任务 5 `MechanicalDrivetrainAssembly01` 的中间传动段 |

### 25.7 检索词

- 双万向节 / double Cardan / double universal joint
- 等速补偿 / constant velocity compensation
- 叉架相位 / yoke phasing
- 中间传动轴 / intermediate shaft
- 二倍频波动叠加 / second-order fluctuation
- Z 型布置 / Z-arrangement

### 25.8 Agent 调用说明

1. 需要"两根平行轴之间等速传动"时优先用本模块，而不是给单节万向节硬凑。
2. 报结论必须带上三条件；只说"双万向节等速"是错的，见 `KNOWN_LIMITATIONS.md` 第 2 节。
3. 夹角会随工况变化时（悬架、转向），不要引用本模块的等速结论。
4. B 组（ψ=90°）只有数值没有样片，若要在 ψ=90° 下建模，必须先做几何筛查。
5. 只能声称运动学与 Blender 回读已验证；二次力矩、中间轴临界转速、承载未验证。

## 26. MechanicalOldhamCoupling01 · Oldham（十字滑块）联轴器（第五阶段任务 3）

平行偏置轴之间的等速联轴器：两片带直槽的爪盘 + 一片带两条垂直凸榫的浮动盘。偏心 e = 2 / 5 / 10 mm 三组同模型对照，108 帧 Blender 样片 + 逐帧回读。

### 26.1 核心结论

- 输出角 `φ = θ`，比值恒为 1，**与 e 无关**；等速是"两榫互相垂直 + 两槽随各自轴刚转"的结构结果。
- 盘心轨迹 `C(θ) = (e/2·cos2θ, e/2·sin2θ)`：半径 `e/2`、角速度 `2ω`、位置周期 `π`（轴半圈）。
- 两榫沿槽滑动 `e·cosθ` 与 `e·sinθ`，幅值 ±e、相位差 90°、峰值滑速 `e·ω`。
- 盘自身 1:1 同向旋转，但盘心在公转，所以盘的瞬心既不在盘心也不在原点。

### 26.2 资产清单

| 资产 ID | 文件 | 内容 |
| --- | --- | --- |
| `MECH-OLH-K1` | [PRINCIPLES.md](../experiments/MechanicalOldhamCoupling01/knowledge/PRINCIPLES.md) | 机构构成、三条核心结论、滑动摩擦代价、常见误解、与万向节的边界 |
| `MECH-OLH-K2` | [GEOMETRY.md](../experiments/MechanicalOldhamCoupling01/knowledge/GEOMETRY.md) | 模块/场景坐标映射、e 与 e/2 两种口径、三条尺寸关系、轴向分层、弓形槽构造 |
| `MECH-OLH-K3` | [KINEMATICS.md](../experiments/MechanicalOldhamCoupling01/knowledge/KINEMATICS.md) | 两槽约束求交、闭式 C(θ)、滑动正负号推导、四次换向、回读要点 |
| `MECH-OLH-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalOldhamCoupling01/knowledge/IMPLEMENTATION_GUIDE.md) | 目录、调用、场景层级、四元数顺序坑、换参数重跑、自检清单 |

### 26.3 调用入口

```python
from experiments.MechanicalOldhamCoupling01.reusable import OldhamSpec, OldhamCoupling

spec  = OldhamSpec(offset_m=0.010)          # e = 两轴中心距
joint = OldhamCoupling(spec)
joint.output_ratio(0.7)                     # 1.0
joint.centre(0.3)                           # 盘心，半径恒为 e/2
joint.slide_input(0.3), joint.slide_output(0.3)   # e·cosθ, e·sinθ
joint.disc_frame(0.3)                       # 盘心 + 两榫端点，供渲染器直接画
```

### 26.4 三工况

| 工况 | e | 轨道半径 | 滑动幅值 | 比值 | 最小槽长 |
| --- | --- | --- | --- | --- | --- |
| A | 2 mm | 1.0 mm | 2.0 mm | 1.0 | 92 mm |
| B | 5 mm | 2.5 mm | 5.0 mm | 1.0 | 98 mm |
| C | 10 mm | 5.0 mm | 10.0 mm | 1.0 | 108 mm |

### 26.5 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalOldhamCoupling01/validation/VALIDATION_REPORT.md) | 48 项分组、三工况数值、回读公差、本轮修掉的三处问题 |
| [run_oldham_tests.py](../experiments/MechanicalOldhamCoupling01/validation/run_oldham_tests.py) | 测试入口 |
| [blender_readback.json](../experiments/MechanicalOldhamCoupling01/validation/blender_readback.json) | 108 帧回读（E2） |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalOldhamCoupling01/validation/KNOWN_LIMITATIONS.md) | 摩擦/间隙/不平衡未验证、C 组才有样片 |
| [source_metrics.json](../experiments/MechanicalOldhamCoupling01/validation/source_metrics.json) | 参数、测试计数、回读误差、样片指标 |

回读：三个旋转件扭转 `1.1e-5°`、盘心位置/轨道半径/两向滑动 `0.0 mm`、榫—槽共线 `6e-8`、两榫正交 `0.0`。

### 26.6 复用关系

| 方向 | 说明 |
|---|---|
| 上游复用 | 无源码 import；沿用 `MechanicalUniversalJoint01` 的四元数顺序与 twist 回读约定、`MechanicalIndexingAssembly01` 的"教学放大必须声明"做法 |
| 下游供用 | 任务 5 `MechanicalDrivetrainAssembly01` 的"电机与中间轴之间存在装配偏心"段 |

### 26.7 检索词

- Oldham 联轴器 / 十字滑块联轴器 / Oldham coupling / double-slider coupling
- 平行偏置轴 / parallel offset shaft / 偏心联轴器
- 浮动盘 / floating disc / 榫槽 / tongue and slot
- 盘心公转 / 二倍频位置 / orbit at twice shaft frequency
- 等速联轴器 / constant velocity coupling

### 26.8 Agent 调用说明

1. 需要"两根平行但不同心的轴之间等速传动"时用本模块；有轴线夹角必须换万向节，两者不可互换。
2. `offset_m` 是**两轴中心距**，盘心轨迹半径是 `offset_m/2`（见 GEOMETRY §2，任务书里的"半径 e"是另一种口径）。
3. 改 `offset_m` 时必须同步检查 `jaw_radius_m ≥ offset_m + disc_radius_m`，否则 `OldhamSpec` 直接抛 `ValueError`——不要 try/except 绕过。
4. 引用样片必须说明是 C 组（e = 10 mm），模块默认是 5 mm，两者互不覆盖。
5. 只能声称理想运动学与 Blender 回读已验证；摩擦磨损、间隙空程、盘不平衡、扭矩容量未验证（GAP-033）。

## 27. MechanicalClutchBrake01 · 多片摩擦离合器与盘式制动器（第五阶段任务 4）

同一根轴上的两个摩擦装置：3 片从动盘的多片离合器（z=6 摩擦面）与 φ190 盘式制动器（两侧摩擦块，z=2）。离合器把从动侧拉到同步，制动器把轴拖停，两者竞争由转矩比算出。

### 27.1 核心结论

- **容量是代数，不是动力学**：`T = z·μ·F·r_mean`。z 是摩擦面数（3 片全封闭片包 → 6），不是片数；差一就错 1/z。
- **两种 `r_mean` 必须二选一声明**：均匀磨损 `(ro+ri)/2 = 57.500 mm`，均匀压力 `(2/3)(ro³−ri³)/(ro²−ri²) = 59.275 mm`，差 3.09%（容量 251.16 → 258.915 N·m）。
- **同步时间由容量与惯量决定，滑摩功与容量无关**：`t ≈ I·Δω/T`，`E_slip = ½I·Δω²`。容量加倍只让时间减半，滑摩功不变（本库 14.38 J）。
- **制动器能不能停住轴，看转矩比**：`T_brake > T_clutch(engagement)` 才减速；本场景阈值 `engagement < 8.29%`，所以"摩擦块夹上了但轴还在转"是真实结果，不是动画遗漏。
- **制动器 `z = 2` 已含两侧**，F 是单侧法向力；写成 `2·μ·(2F)·r` 是双倍错误。

### 27.2 资产清单

| 资产 ID | 文件 | 内容 |
| --- | --- | --- |
| `MECH-CLB-K1` | [PRINCIPLES.md](../experiments/MechanicalClutchBrake01/knowledge/PRINCIPLES.md) | z 的算法、两种平均半径的推导、盘式制动同构性、教学模型边界、常见误解 |
| `MECH-CLB-K2` | [GEOMETRY.md](../experiments/MechanicalClutchBrake01/knowledge/GEOMETRY.md) | 片包构成与轴向尺寸链、背板锚定、摩擦环比例、场景布局与放大声明 |
| `MECH-CLB-K3` | [KINEMATICS.md](../experiments/MechanicalClutchBrake01/knowledge/KINEMATICS.md) | 三态状态机、接合三阶段、制动解析解、转矩竞争阈值、时间线、增量回读口径 |
| `MECH-CLB-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalClutchBrake01/knowledge/IMPLEMENTATION_GUIDE.md) | 目录、上手代码、三层职责边界、Blender 搭场要点、回读写法、换参重跑、自检清单 |

### 27.3 调用入口

```python
from experiments.MechanicalClutchBrake01.reusable import (
    ClutchSpec, ClutchDrive, BrakeSpec, BrakeDrive, CombinedDrive,
)

ClutchSpec().capacity()                     # 251.16 N*m（均匀磨损）
ClutchSpec().capacity(uniform_pressure=True)  # 258.915 N*m
BrakeSpec().torque()                        # 93.708 N*m（两侧）

ClutchDrive().run(0.2, 1e-5, lambda t: 25.0, lambda t: 1.0).time_to_lock_s
BrakeDrive().run(0.1, 1e-5, 25.0, lambda t: True).stop_time_s

run = CombinedDrive(ClutchSpec(), BrakeSpec(), inertia_kgm2=0.045).run(
    4.5, 1e-4, lambda t: 6.0,
    engagement_profile=lambda t: 1.0 if 0.4 < t < 2.2 else 0.0,
    brake_profile=lambda t: 2.2 <= t <= 3.35,
)
run.at(3.2).omega
```

### 27.4 三组对照（模块默认参数）

| 项目 | 离合器 | 制动器 |
| --- | --- | --- |
| 有效摩擦面 z | 6 | 2 |
| 平均半径 磨损 / 压力 | 57.500 / 59.275 mm | 68.500 / 69.825 mm |
| 理想容量（磨损 / 压力） | 251.160 / 258.915 N·m | 93.708 / 95.520 N·m |
| 面压 | 205.6 kPa（整环） | 829.5 kPa（只算块面积） |
| 解析特征时间（I=0.045，25 rad/s） | 接合 4.48 ms | 停止 12.01 ms，转角 8.60° |

### 27.5 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalClutchBrake01/validation/VALIDATION_REPORT.md) | 76 项分组、关键数值、回读公差、本轮修掉的 9 处问题 |
| [run_clutch_brake_tests.py](../experiments/MechanicalClutchBrake01/validation/run_clutch_brake_tests.py) | 测试入口 |
| [blender_readback.json](../experiments/MechanicalClutchBrake01/validation/blender_readback.json) | 108 帧回读（8 项全 PASS） |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalClutchBrake01/validation/KNOWN_LIMITATIONS.md) | 摩擦动力学/热/磨损/标定未验证清单 |
| [source_metrics.json](../experiments/MechanicalClutchBrake01/validation/source_metrics.json) | 参数、测试计数、回读误差、样片指标、复用导出 |

回读：输入角 `1.5e-5°`、输出角 `1.2e-5°`、压力盘位置 `1e-6 mm`、摩擦块间隙 `6e-6 mm`、同步帧角增量差 `0.0229°/帧`、静止帧角增量 `0.0°`；帧状态 同步 59 / 打滑 49 / 静止 19。

### 27.6 复用关系

| 方向 | 说明 |
|---|---|
| 上游复用 | 无源码 import；沿用 `MechanicalUniversalJoint01`/`MechanicalOldhamCoupling01` 的四元数 `(w,x,y,z)` 与 `atan2(m[2][1], m[1][1])` 回读约定、"教学放大必须声明"做法、"check 从 build 导入参数防漂移"做法 |
| 下游供用 | 任务 5 `MechanicalDrivetrainAssembly01` 用 `CombinedDrive` 作为轴系动力学内核（电机—万向节—联轴器—离合器—负载中的"离合器 + 制动"段） |

### 27.7 检索词

- 多片离合器 / multi-plate clutch / 摩擦片 / friction plate / 压紧盘 / pressure plate
- 转矩容量 / torque capacity / 摩擦面数 / effective friction faces
- 均匀磨损 / uniform wear / 均匀压力 / uniform pressure / 平均摩擦半径
- 接合过程 / engagement / 滑摩 / slip / 同步 / synchronisation / 滑摩功 / slip energy
- 盘式制动器 / disc brake / 卡钳 / caliper / 制动转矩 / braking torque / 制动热
- 静态保持 / static hold / 制动打滑 / brake slip

### 27.8 Agent 调用说明

1. 要"能扛多少转矩"用 `ClutchSpec.capacity()` / `BrakeSpec.torque()`，**不要**从 `run()` 反推容量。
2. 要"多久同步/多久停"用 `ClutchDrive.run()` / `BrakeDrive.run()`；能接受的表述只有"教学级 1-DOF 量级"，不能说"已验证接合时间"。
3. 要"一根轴上两者互相牵制"用 `CombinedDrive`，它自己判定锁定/打滑/静止保持；**不要**用关键帧 if/else 假装。
4. `z` 是摩擦面数，`stack_members = z+1`；`BrakeSpec.faces=2` 已含两侧，F 是单侧法向力。
5. 角度回读必须用**增量**比较（同步、静止都一样），绝对角差值里含滑摩累计角（本场景 161.17°），那是物理不是误差。
6. 场景气隙 4 mm、片厚 4 mm、制动惯量 2.5 kg·m²、摩擦块行程 8 mm 都是教学放大，引用时必须声明；模块默认值是 1.2 mm / 3.5 mm / 0.045 / 0.2–0.5 mm 量级。
7. 只能声称"理想容量 + 运动学 + 场景一致"已验证；摩擦动力学、热衰退、粘滑、压力建立、磨损、真实夹紧力标定未验证（GAP-034）。

## 28. MechanicalDrivetrainAssembly01 · 完整轴系动力传动组合（第五阶段任务 5）

第五阶段综合：电机 → 十字轴万向节（12°）→ 中间轴 → Oldham（e=8 mm）→ 多片离合器（z=6）→ 负载轴（制动盘 + 卡钳 + 飞轮）→ 三轴承座 + 底座，共 577.5 mm。前四项能力不再是四个实验，而是一条有因果的链：万向节的 2 倍频纹波经 Oldham 原样传到离合器输入端，离合器给出转矩上限，制动器用另一个转矩在同一根轴上竞争，胜负由转矩比算出。

### 28.1 核心结论

- **角一一对映，角速度被调制，转矩靠博弈**：`φ = atan2(cos α sin θ, cos θ)` 可逆；`r(θ) = cos α/(1−sin²α sin²θ)` 把 4.4% 的纹波带进下游；离合器/制动器谁赢由 `T_brake / T_cap(eng)` 决定。
- **`mean(r) = 1` 但 `mean(1/r) ≠ 1`**：`∫₀^{2π} r dθ = 2π` 严格成立（一圈进一圈出），`mean(1/r) = (1−sin²α/2)/cos α = 1.000244`（α=12°）。方向搞反是常见误判。
- **Oldham 只补偿平移，不调制速度**：`φ_out = φ_in`，盘心走半径 `e/2` 的圆、2 倍频；它的作用是让下游轴心偏 `e` 一次，且全链只允许偏这一次。
- **制动阈值是算出来的常数**：`eng* = 33.696/128.520 = 26.218%`。接合度高于它，制动只能减速拉不到零（会持续打滑磨）；本场景把 `release` 排在 `brake` 之前，容量归零，才保证停住——这是设计选择，不是物理必然。
- **串联链最怕"两处真源"**：`alpha_deg` 与 `uj.angle_rad` 各存一份，就出现"夹角设 0 却仍有 12°"；`__post_init__` 用 `replace()` 强制同步后消失。

### 28.2 资产清单

| 资产 ID | 文件 | 内容 |
| --- | --- | --- |
| `MECH-DRV-K1` | [PRINCIPLES.md](../experiments/MechanicalDrivetrainAssembly01/knowledge/PRINCIPLES.md) | 组合为何比单机难、链路拓扑、三转矩源与三态判定、相位调度原理、能量视角、适用边界、常见误解 |
| `MECH-DRV-K2` | [GEOMETRY.md](../experiments/MechanicalDrivetrainAssembly01/knowledge/GEOMETRY.md) | `(s, lateral, lift)` 唯一坐标系、九站位、各段尺寸、Oldham 槽长槽宽推导、包络筛查、相机与可视性 |
| `MECH-DRV-K3` | [KINEMATICS.md](../experiments/MechanicalDrivetrainAssembly01/knowledge/KINEMATICS.md) | 链式关系表、UJ 映射与比值、纹波传导、打滑/锁死动力学、制动解析解、容量竞争、时间离散、角度回读口径 |
| `MECH-DRV-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalDrivetrainAssembly01/knowledge/IMPLEMENTATION_GUIDE.md) | 三步跑通、改参顺序、`Rz(α)@Rx(φ)` 硬约定、回读写法、7 条排错表、加新部件清单、渲染设置、交付自检 |

### 28.3 调用入口

```python
from experiments.MechanicalDrivetrainAssembly01.reusable import (
    DrivetrainSpec, Drivetrain, CycleSchedule, validate_drivetrain,
)

spec  = DrivetrainSpec()                       # alpha 12 deg, e 8 mm, 577.5 mm
drive = Drivetrain(spec=spec)                  # schedule 默认 CycleSchedule(2.5 s)

drive.torque_capacity(1.0)                      # 128.520 N*m
drive.brake_torque()                            # 33.696 N*m
drive.brake_wins_below()                        # 0.262185
drive.clutch_input_speed(6.0, 0.0)              # 5.868886 rad/s（theta=0）
drive.clutch_input_speed(6.0, 1.5707963)        # 6.134044 rad/s（theta=90 deg）

res = drive.run(7.5, dt=5e-4)
res.at(1.0).phase                               # 'drive'
res.cycle(1)[0].t                               # 2.5
res.final_load_angle                            # 25.458886 rad
spec.screen()                                   # 包络重叠筛查（mm）
```

### 28.4 五组关键数（场景参数）

| 项目 | 值 |
| --- | --- |
| 轴线夹角 α / `axis` | 12.0° / `(0.978148, 0.207912, 0)` |
| 万向节比 min / max / mean | 0.978148 / 1.022341 / 1.000000 |
| Oldham e / 盘心轨道 / 滑动幅值 | 8 / 4 / 8 mm |
| 离合器 3 片 → z / 容量（磨损 / 压力） | 6 / 128.520 / 132.226 N·m |
| 制动 两侧 z=2 / 转矩（磨损 / 压力） | 2 / 33.696 / 34.294 N·m |
| 制动获胜阈值 / 制动减速度 / t_stop | 26.218% / 28.08 rad/s² / 0.214 s（实测 0.216） |
| 相位 2.5 s | idle 0.30 + engage 0.50 + drive 0.80 + release 0.15 + brake 0.40 + hold 0.35 |

### 28.5 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalDrivetrainAssembly01/validation/VALIDATION_REPORT.md) | 四档证据等级、85 项分组、14 项回读、关键数值交叉验证、复现步骤 |
| [run_drivetrain_tests.py](../experiments/MechanicalDrivetrainAssembly01/validation/run_drivetrain_tests.py) | 测试入口（85 项） |
| [blender_readback.json](../experiments/MechanicalDrivetrainAssembly01/validation/blender_readback.json) | 180 帧逐帧回读（14 项全 PASS） |
| [blender_motion.json](../experiments/MechanicalDrivetrainAssembly01/validation/blender_motion.json) | 逐帧模型状态（同帧对账用） |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalDrivetrainAssembly01/validation/KNOWN_LIMITATIONS.md) | 模型四层级边界、9 条限制、升级路径 |
| [source_metrics.json](../experiments/MechanicalDrivetrainAssembly01/validation/source_metrics.json) | 参数、相位表、测试计数、回读误差、样片指标、复用导出 |

回读（180 帧）：电机 `1.49e-4°`、万向节输出 `1.93e-4°`、离合器输入 `1.93e-4°`、负载 `1.33e-4°`、飞轮与制动盘 `0.0°`、Oldham 盘心 `0.0 mm`、压盘 `1e-6 mm`、摩擦块间隙 `0.0 mm`、十字轴正交残差 `7.6e-8`、锁死帧增量 `5.46e-4°`、静止帧 `0.0°`；帧状态 锁死 89 / 打滑 91 / 静止 60，覆盖 `[0,1,2]` 三周期。

### 28.6 复用关系

| 方向 | 说明 |
|---|---|
| 上游复用（真 import） | `MechanicalUniversalJoint01`：`UJSpec`、`UniversalJoint`、`build_fork`、`build_cross`、`build_tube`、`cross_trunnion_axes`；`MechanicalOldhamCoupling01`：`OldhamSpec`、`OldhamCoupling`、`mesh_box`、`mesh_cylinder`；`MechanicalClutchBrake01`：`ClutchSpec`、`BrakeSpec`、`CombinedDrive`、`clutch_stack_offsets` |
| 未并入（有意） | `MechanicalGearPair01`（只加速度比，不增轴系知识）、`MechanicalDifferential01`（需双输出负载，与单负载拓扑冲突） |
| 下游供用 | 任何需要"带纹波的角速度输入 + 摩擦接合 + 制动"的 Blender / Three.js / Remotion 场景，可直接 `Drivetrain.run()` 取逐帧状态驱动根对象 |

### 28.7 检索词

- 轴系 / shaft line / 传动链 / drivetrain / 动力传递 / power transmission
- 组合机构 / mechanism assembly / 多机构协调 / phase coordination / 相位调度
- 万向节纹波 / universal joint ripple / 2 倍频 / second-order ripple / 速度波动传导
- Oldham 偏置 / parallel offset / 轴心偏移 / 联轴器 / coupling
- 离合器接合 / clutch engagement / 打滑 / slip / 锁死 / lock-up / 制动 / brake
- 转矩竞争 / torque competition / 阈值接合度 / brake override
- 轴系回读 / transform readback / 四元数 / quaternion / Rz@Rx

### 28.8 Agent 调用说明

1. 要"整机怎么动"直接用 `Drivetrain.run()` 取 `states`，**不要**在 Blender 里另写一套角度公式；`scripts/` 只允许读状态、不允许造状态。
2. 要"这个参数下制动能不能停住"用 `brake_wins_below()`，不要目测样片；阈值随 μ、F、半径自动变。
3. 下游根对象的世界朝向必须写 `(Rz(α) @ Rx(φ)).to_quaternion()`。只写 `Rx(φ)` 会把轴线偏转覆盖掉，画面"还在转"但整机歪了（本任务实测因此差 0.633°）。
4. 角度回读用"垂直于轴的平面内投影 + `atan2`"，多圈不解缠；判"同步"用角增量、判"静止"用零增量，绝不用帧差。
5. Oldham 在本链路 e=8 mm，盘心只走 ±4 mm，全景下不可辨——细节请看 `MechanicalOldhamCoupling01` 的单机样片（e=10 mm），不要把"看不清"当成"没动"。
6. 只能声称"布局 + 运动学链 + 相位调度 + 场景一致"已验证（E2）；轴系动力学、承载、结构、热、装配未验证（GAP-035，上游 GAP-034）。
7. 样片 180 帧 / 7.5 s 恰好 3 个 2.5 s 周期；改 `FRAMES` 时保持 `DURATION = (FRAMES−1)/FPS`，否则最后一帧会落到周期边界上凭空多出一个"第 4 周期"。


## 29. MechanicalSceneAutoAssembly01 · 机械场景自动构建与多机构组合（第六阶段）

第六阶段收口：把前五阶段的机构模块变成一套**可检索、可规划、可组合、可回读**的系统。综合案例是「电机驱动的间歇送料与夹紧装置」——电机（60 rpm）→ 12/36 齿轮副（减速轴 1 转/周期）→ 4 槽日内瓦分度盘（+90°/周期）→ 同轴推料凸轮（升程 75 mm）+ 肘节夹紧（行程 3.41 mm），8 s / 2.67 个周期 / 192 帧逐帧回读。

一句话验收问题：**下一次让它做一台完全不同的机械装置，它能不能只写一份新的场景 JSON，而不重写机构代码？** 本轮答案是可以——规划器与运行时里没有为这个场景写过任何特例分支。

### 29.1 核心结论

- **三层分工是硬边界**：注册表决定"有什么"，规划器决定"用谁"，运行时决定"怎么动"，Blender 只把位姿写成关键帧再把位姿读回来。`build_scene.py` 里没有一行运动公式，`check_scene.py` 里没有一行"应该动多少"。
- **等级参与决策，而不只是标签**：`min_verification=DERIVED` 让 APPROXIMATION 的曲柄滑块（`MECH-SLC-001`）被**拒绝**并留下理由，而不是为凑够三种机构就用上。
- **一根分配轴挂三个负载**：齿轮副输出同时驱动日内瓦曲柄、推料凸轮、夹紧凸轮，相位天然同步；三者的相位差靠凸轮轮廓角（50.4°–122.4° / 21.6°–144°）与日内瓦装配偏移（−3.4243 rad）体现。
- **周期顺序是物理约束**：夹紧 → 推料 → 退回 → 松开 → **再分度**。第一版把分度排在推料前，回读抓到 18 帧、最深 51 mm 的"推头穿过工件"——顺序错了，机构再正确也是错的。
- **回读口径会骗人**：`acos(dot)` 在 0 附近把 float32 噪声放大成 0.12° 假偏差；首末四元数相减会把 270° 说成 90°。改用 `2·atan2(‖a−b‖,‖a+b‖)` 与累加包裹差分后，192 帧实测最大偏差 0.001 mm / 0.000°。
- **符号不许在 adapter 里"修正"**：电机顺时针 → 齿轮副反成逆时针 → 日内瓦输出正向 90°。任何一层偷偷取负，画面"也在转"但工件流向全错。

### 29.2 资产清单

| 资产 ID | 文件 | 内容 |
| --- | --- | --- |
| `MECH-SAA-K1` | [PRINCIPLES.md](../experiments/MechanicalSceneAutoAssembly01/knowledge/PRINCIPLES.md) | 为什么是三层、三个"不许"、等级如何参与决策、if/else 堆场景为何失败、系统边界 |
| `MECH-SAA-K2` | [GEOMETRY.md](../experiments/MechanicalSceneAutoAssembly01/knowledge/GEOMETRY.md) | XZ 平面 / Y 层深约定、层深表、布局数值、圆环台面、工件圆弧路径、命名约定 |
| `MECH-SAA-K3` | [KINEMATICS.md](../experiments/MechanicalSceneAutoAssembly01/knowledge/KINEMATICS.md) | 通道图、数值链与符号、相位窗口、凸轮相位推导、日内瓦装配偏移、肘节力-位移、工件流转、回读口径 |
| `MECH-SAA-K4` | [IMPLEMENTATION_GUIDE.md](../experiments/MechanicalSceneAutoAssembly01/knowledge/IMPLEMENTATION_GUIDE.md) | 九步落地、最小示例、加新机构改哪里、13 条排错表、渲染与 ffmpeg、交付自检 |
| 使用指南 | [SCENE_AUTO_ASSEMBLY_GUIDE.md](SCENE_AUTO_ASSEMBLY_GUIDE.md) | 未来 Agent 的入口：查资产 → 写 JSON → 规划 → 校验 → 取位姿 → 建场 → 回读 → 交付 |

### 29.3 调用入口

```python
from experiments.MechanicalSceneAutoAssembly01.reusable import coordinate_system as cs  # noqa: F401
from experiments.MechanicalSceneAutoAssembly01.reusable.asset_registry import (
    load_registry, search_assets, get_asset, validate_registry,
)
from experiments.MechanicalSceneAutoAssembly01.reusable.scene_planner import (
    load_spec, plan_scene, save_plan,
)
from experiments.MechanicalSceneAutoAssembly01.reusable.scene_validator import (
    validate_spec, validate_plan, validate_against_runtime,
)
from experiments.MechanicalSceneAutoAssembly01.reusable.motion_runtime import MotionRuntime
from experiments.MechanicalSceneAutoAssembly01.reusable.scene_controller import SceneController

reg  = load_registry("experiments/MechanicalSceneAutoAssembly01/reusable/asset_registry.json")
spec = load_spec("experiments/MechanicalSceneAutoAssembly01/scenes/intermittent_feeding_machine.json")
plan = plan_scene(spec, reg)
save_plan(plan, "experiments/MechanicalSceneAutoAssembly01/validation/scene_plan.json")

[ (s["requirement"], s["asset_id"]) for s in plan["selections"] ]
# [('continuous_motor_input', None), ('speed_reduction', 'MECH-GPR-001'),
#  ('intermittent_indexing', 'MECH-GNV-001'), ('linear_pushing', 'MECH-CAM-001'),
#  ('clamping', 'MECH-TGL-001')]
[ (r["asset_id"], r["reason"]) for r in plan["rejected"] ]
# [('MECH-IDX-001', 'no input port of kind rotation'),
#  ('MECH-SLC-001', 'verification APPROXIMATION below required DERIVED')]

runtime = MotionRuntime(plan)
state   = runtime.sample(1.25)          # {"time","objects","mechanism_states","events"}
runtime.frames()                        # (frame, t, state) 逐帧
runtime.motion_samples(stride=1)        # 可直接落盘的逐帧 JSON

ctrl = SceneController(runtime)
ctrl.play(); ctrl.advance(0.5); ctrl.pause(); ctrl.resume(); ctrl.seek(2.0); ctrl.reset()
```

Blender 侧（哑执行 + 回读）：

```bash
blender -b -P scripts/build_scene.py -- --render --detail   # 建场 + 双路渲染，约 80 s
blender -b -P scripts/check_scene.py                        # 重开 .blend 逐帧回读
python validation/run_scene_tests.py                        # A–E 五组测试
```

### 29.4 关键数值（场景参数）

| 项目 | 值 |
| --- | --- |
| 电机 / 减速轴 | 60 rpm（ω=2π）→ 12/36 齿轮副 → 20 rpm，1 转/周期（3 s） |
| 齿轮比（回读） | −0.3333（driver +2865.0° / driven −955.0°） |
| 日内瓦 | 4 槽，中心距 0.255 m，分度 +90°/周期，装配偏移 −3.4243 rad |
| 分度窗 / 停歇 | 周期比例 0.42–0.67 / 71.2%（理论 75%） |
| 推料 | 凸轮升程 75.00 mm，推头 x 0.2190–0.2940（局部坐标） |
| 夹紧 | φ −0.48→0，间隙 3.507→0.100 mm，垂直行程 **3.41 mm** |
| 台面 | 圆环 r 0.190–0.235，4 工位 r = 0.200，中心 (0.255, 0) |
| 工件 | 28×28×36 mm × 4，预置在工位，位移 0.145 / 0.440 / 0.574 / 0.284 m |
| 时间轴 | 8 s / 24 fps / 192 帧 / 2.67 周期（周期 3 s） |
| 回读一致性 | 192 帧 × 16 对象，位置 0.001 mm，姿态 0.000° |

### 29.5 验证资产

| 文件 | 用途 |
|---|---|
| [VALIDATION_REPORT.md](../experiments/MechanicalSceneAutoAssembly01/validation/VALIDATION_REPORT.md) | 四档等级、55 项分组、交叉验证表、复现步骤 |
| [test_results.txt](../experiments/MechanicalSceneAutoAssembly01/validation/test_results.txt) | 最近一次运行：**PASS 54 / FAIL 0 / KNOWN 1 / SKIP 0** |
| [blender_readback.json](../experiments/MechanicalSceneAutoAssembly01/validation/blender_readback.json) | 192 帧 × 16 对象 `matrix_world` 回读（12 项全 PASS） |
| [asset_discovery_results.json](../experiments/MechanicalSceneAutoAssembly01/validation/asset_discovery_results.json) | 24 条资产、fingerprint `0e5a77360f11c49c`、检索探针 |
| [scene_plan.json](../experiments/MechanicalSceneAutoAssembly01/validation/scene_plan.json) | 4 机构 / 7 连线 / 21 对象 / 25 静态 / 14 GAP / 12 验证项 |
| [assembly_validation.json](../experiments/MechanicalSceneAutoAssembly01/validation/assembly_validation.json) | spec / plan / runtime / graph / controller 校验 |
| [motion_samples.json](../experiments/MechanicalSceneAutoAssembly01/validation/motion_samples.json) | 逐帧位姿（stride 8） |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalSceneAutoAssembly01/validation/KNOWN_LIMITATIONS.md) | 模型四层级、9 条限制、升级路径 |

回读要点：齿轮比 −0.3333、分度 +269.62°（3×90°）、停歇 71.2%、推程 75.00 mm、夹紧 3.41 mm、周期重复 0.000 mm、16/16 对象非静止；**已知干涉** 6 帧 / 最大 81.8 mm（工件沿圆弧扫过压脚占位，记为 KNOWN 与 GAP-036）。

### 29.6 复用关系

| 方向 | 说明 |
|---|---|
| 上游复用（真 import，经 adapter） | `MechanicalGearPair01`：`standard_external_pair`/`SpurGear`；`MechanicalGenevaDrive01`：`GenevaSpec`/`GenevaDrive`/`build_geneva_wheel`/`build_lock_cam`/`build_crank_arm`；`MechanicalCamFollower01`：`CamMotion`/`PhaseConfig`；`MechanicalToggleLinkage01`：`ToggleSpec`/`ToggleDrive` |
| 未并入（有意） | `MechanicalSliderCrank01`（APPROXIMATION，被等级约束拒绝，作为"不凑数"的证据）；`MechanicalIndexingAssembly01`（组合级资产，无 rotation 输入端口，被拒并记录原因） |
| 下游供用 | 任何"多机构定相位协同 + 需要逐帧位姿"的场景：换一份 `scenes/*.json` 即可复用整套规划与运行时 |

### 29.7 检索词

- 场景自动构建 / scene auto assembly / 机构组合 / mechanism composition
- 资产注册 / asset registry / 能力检索 / capability search / 证据等级 / verification level
- 多机构同步 / phase scheduling / 相位窗口 / 分配轴 / distribution shaft
- 间歇送料 / intermittent feeding / 分度 + 推料 + 夹紧 / index-push-clamp
- 逐帧回读 / matrix_world readback / 四元数 / quaternion / 符号连续性
- 适配层 / adapter / 端口图 / assembly graph / 统一时间基 / one time base

### 29.8 Agent 调用说明

1. **先 `search_assets`，再写代码**。命中后读 `limitations`，它比 `capabilities` 更能决定方案能不能用。
2. **场景描述只写功能词与节拍**，不要写机构名；规划器的 `rejected` 列表必须看，那是"为什么没选更合适的那个"。
3. **不要在 adapter 里改方向或单位以外的东西**；符号属于机构，`build_scene.py` 只执行。
4. **回读口径照抄**：累加包裹差分求角度、`2·atan2(‖a−b‖,‖a+b‖)` 求姿态差、平台段折叠后数换向。
5. **周期顺序不能改**：夹紧 → 推料 → 退回 → 松开 → 分度。改顺序会出现"推头穿过工件"，且只在回读里可见。
6. 只能声称"组合 + 相位 + 接口 + 回读"已验证；力学、结构、精度、上料、真实夹紧力未验证（GAP-036～GAP-040）。
7. 样片 8 s / 192 帧恰好 2.67 个 3 s 周期；改时长时保持 `frames = duration × fps`，否则最后一帧会落在分度窗中间。

---

## 30. MechanicalSceneTransferValidation01 · 机械场景迁移与自动构建能力验证（第七阶段）

第七阶段回答第六阶段留下的问题：**换一台完全不同的机器，这套框架还能不能用？** 新机器是「机械往复搬运—定位—夹紧单元」——电机（48 rpm）→ 主动 12 齿 / 从动 24 齿直齿轮副（减速 2:1、外啮合反向、运动学 −0.5）→ Whitworth 急回滑座（行程 120.1 mm，慢去 1.500 s / 快回 1.000 s）→ 工件单侧推动到工作位 → 肘节夹紧（3.41 mm）→ 滑座先退回、工件由夹钳保持 → 松开卸料 → 料仓塌落，9 s / 3 个完整周期 / 216 帧逐帧回读。

与第六阶段的区别不是参数而是**机构与拓扑**：日内瓦间歇分度 + 凸轮推料 + 圆台 4 工位流转，换成了 Whitworth 急回 + 直线推料 + 料仓/出 rails 流转；三种机构分别由 `MECH-GPR-001`、`MECH-WQR-001`、`MECH-TGL-001` 承担，全部经知识库能力检索选出（`positioning` 无候选 → GAP，不伪造）。

### 30.1 核心结论

- **迁移成立**：24 条资产重扫 fingerprint 仍为 `0e5a77360f11c49c`；`discover_assets → search_assets → plan_scene → assembly_graph → MotionRuntime → Blender → matrix_world 回读` 全链路在新机器上跑通，运行位姿与 `.blend` 最大偏差 **0.001 mm**。
- **复用有边界**：复用的是 8 个 reusable 模块 + schema + `build_scene.py`；新写的是 1 个 Whitworth adapter（调用已有几何/运动学，不复制公式）、1 个工件模型（只消费机制通道）与 1 份场景 profile，没有第二套框架。
- **六级扩展点向后兼容**：`register_adapter` / `register_requirements` / `register_scene_profile` / `register_workpiece_model` / profile 驱动的 timeline+synthesise+camera+validation_items+scene_gaps / `--bootstrap`；第六阶段不指定 profile 走原分支，回归 `TOTAL 55: PASS 54 / FAIL 0 / KNOWN 1`，F 组 9/9。
- **校验器的问题被如实记录**：`validate_plan` 的三条送料机专用相位规则在本机器标 SKIPPED（不是 PASS、也不是 FAIL），本机器的 5 条排序规则由 `timeline.phase_invariants` 数据驱动并全部 PASS。
- **真回读而非复述**：重开 `.blend` 读 216 帧 × **21 个动画对象**（plan 覆盖 21/21），14 项检查全 PASS；夹紧期间工件位移 0.000000 mm 而滑座后退 20.62 mm，证明是夹钳在保持而不是滑座拖着走。第一次回读漏掉的 `clamp_yoke` 已补齐：z 行程 3.41 mm、与压脚相对位移 0.0000 mm，D01 现断言不得再漏对象。

### 30.2 入口与交付

| 文件 | 用途 |
|---|---|
| [MIGRATION_VALIDATION_REPORT.md](../experiments/MechanicalSceneTransferValidation01/MIGRATION_VALIDATION_REPORT.md) | 迁移验证主报告（A 复用 / B 迁移性 / C 对比 / D 回读 / E 文档） |
| [ASSET_SELECTION_REPORT.md](../experiments/MechanicalSceneTransferValidation01/ASSET_SELECTION_REPORT.md) | 检索候选、选型理由、为什么排除曲柄滑块 |
| [VALIDATION_REPORT.md](../experiments/MechanicalSceneTransferValidation01/VALIDATION_REPORT.md) | 两类验证器区分、数字、复现命令 |
| [KNOWN_LIMITATIONS.md](../experiments/MechanicalSceneTransferValidation01/KNOWN_LIMITATIONS.md) | 16 条未证明事项 |
| [MECHANICAL_SCENE_MIGRATION_GUIDE.md](./MECHANICAL_SCENE_MIGRATION_GUIDE.md) | 可复制的最小迁移示例（下一台机器照此做） |
| [blender_readback.json](../experiments/MechanicalSceneTransferValidation01/validation/blender_readback.json) | 216 帧 × 21 对象回读，14 PASS / 0 FAIL（含 clamp_yoke） |
| [assembly_validation.json](../experiments/MechanicalSceneTransferValidation01/validation/assembly_validation.json) | spec 5/5、plan 20/23（3 SKIPPED）、runtime 6/6 |
| [asset_discovery_results.json](../experiments/MechanicalSceneTransferValidation01/validation/asset_discovery_results.json) | 24 资产重扫、5 功能、`workpiece_locating` 0 候选 |
| [scene_plan.json](../experiments/MechanicalSceneTransferValidation01/validation/scene_plan.json) | 3 机构 / 6 连线 / 21 动画对象 / 20 静态 / 15 GAP |
| [object_list.md](../experiments/MechanicalSceneTransferValidation01/validation/object_list.md) / [event_timetable.md](../experiments/MechanicalSceneTransferValidation01/validation/event_timetable.md) | 对象清单与 29 个事件时刻表 |
| `renders/MechanicalSceneTransferValidation01_9s.mp4` / `renders/contact_sheet.png` | 1280×720 / 9 s / 24 fps 主镜头 + 画中画特写，12 帧接触表 |

### 30.3 检索词

- 场景迁移 / scene transfer / 跨场景泛化 / transferability / 零改码迁移
- Whitworth 急回 / quick return / 慢去快回 / β 角 / 快回比
- 往复搬运 / 单侧推料 / one-sided push / 定位夹紧 / 料仓塌落
- profile 扩展点 / scene profile / phase_invariants / SKIPPED 校验
- matrix_world readback / 逐帧回读 / 216 帧 / 3 周期

### 30.4 Agent 调用说明

1. 先跑 `scripts/discover_transfer_assets.py` 看候选与 GAP，再决定是否写 profile；不要在 spec 里手写机构名。
2. 新机器若需要第六阶段没有的 adapter，写在自己实验目录的 `transfer/`，用 `register_adapter()` 注册；**调用**已有几何/运动学模块，不复制公式。
3. 工件运动写成模型：只接机制通道，禁止接时间轴或写关键帧。
4. 相位顺序写成 `phase_invariants` 数据，让校验器通用求值；窗口对不上的旧规则会明确 SKIPPED。
5. 交付前必须重开 `.blend` 跑 `check_transfer_scene.py`；未回读的数字不能标 VERIFIED。
6. 未覆盖：`GAP-040` 仍 OPEN（10+ 异构需求、冲突消解、空间机构、拓扑变化未验证）；本阶段新增 `GAP-041`（定位能力缺失）。

---

## 31. MechanicalSpatialAssembly01 · 复杂机械场景空间结构与自动装配系统（第八阶段）

第八阶段回答第七阶段留下的问题：**机构能在数学上组合运动，不等于它们已在三维空间中正确装配。** 新阶段建立独立的机械装配数据层（Part / SubAssembly / Assembly / Joint / Datum / Constraint），把前七阶段已有的齿轮、曲柄滑块、凸轮机构模块组织成一台「齿轮驱动曲柄滑块夹紧工作单元」。所有世界位姿由「局部安装变换 + 层级 + 约束 + 机构解算」导出，不手工写世界坐标。

### 31.1 核心结论

- 数据提交 SHA：`1991b4edb0c3a535f0b59db1c1de1fd379e11593`（`learning/mechanical-spatial-assembly-01`）。
- **装配结构**：16 Part / 6 SubAssembly / 1 Assembly / 14 Joint（fixed 7、revolute 5、prismatic 2）；缺失引用 0、重复 ID 0、结构冲突 0、192 帧求解违规 0。
- **坐标与约束独立表达**：Blender 集合只表达可视层级；16 个 Part 均无 Blender parent；机械约束保存在 `assembly.json`，不是把父子关系包装成 Joint。
- **机构复用**：`ExternalGearPair`（中心距 0.144 m）、`slider_kinematics.solve`（最大闭合误差 2.78e-17 m）、`CamMotion`（升程 0.018 m）三个既有模块直接复用，未重写运动公式。
- **真实回读**：重开 `.blend` 读取 192 帧 × 16 Part；最大位置误差 8.26e-09 m，最大相对四元数角误差 9.66e-06°；齿轮 50.004/25.002 rad、滑块 0.110 m、夹紧 0.018 m 均由回读测得。
- **几何空间验证**：192 帧 × 11 对象对 = 2112 次检查；AABB/真实 OBB 逐帧、精确三角面、封闭实体包含与间隙采样按帧抽样；非预期精确碰撞 0，齿轮副精确碰撞 0，实体包含 0，`unknown` 0；116 次精确相交全部是设计接触对（表面 68 / 部分体积 48）。
- **补充修正**：修正 OBB 由世界 AABB 退化的缺陷，改为局部包围盒 + 真实 `matrix_world` 旋转；新增封闭流形点在体检测，完全包含判为实体干涉，开放/非流形网格返回 UNKNOWN。原 6 类 + 新增 T7–T15 共 15/15 PASS，两组独立统计。
- **迁移实证**：用本阶段装配模块读取第七阶段场景，导入 41 Part / 8 SubAssembly / 29 个已映射 Joint，世界位置重建误差 0.0 m；12 个 `point2d/orbit/point_link/workpiece` 绑定记为 GAP，不伪造为机械约束。

### 31.2 入口与交付

| 文件 | 用途 |
|---|---|
| [ASSEMBLY_KNOWLEDGE.md](../experiments/MechanicalSpatialAssembly01/knowledge/ASSEMBLY_KNOWLEDGE.md) | 装配层级与数据结构知识 |
| [COORDINATE_SYSTEM_GUIDE.md](../experiments/MechanicalSpatialAssembly01/knowledge/COORDINATE_SYSTEM_GUIDE.md) | 世界/装配/局部坐标与米制约定 |
| [JOINT_CONSTRAINT_GUIDE.md](../experiments/MechanicalSpatialAssembly01/knowledge/JOINT_CONSTRAINT_GUIDE.md) | Fixed/Revolute/Prismatic 等约束的自由度与限制 |
| [MECHANICAL_ASSEMBLY_GUIDE.md](../experiments/MechanicalSpatialAssembly01/knowledge/MECHANICAL_ASSEMBLY_GUIDE.md) | 可复制的自动装配调用流程与禁止项 |
| [assembly.json](../experiments/MechanicalSpatialAssembly01/validation/assembly.json) | 装配树、基准、约束、局部变换 JSON |
| [assembly_validation.json](../experiments/MechanicalSpatialAssembly01/validation/assembly_validation.json) | 结构与约束验证结果 |
| [blender_readback.json](../experiments/MechanicalSpatialAssembly01/validation/blender_readback.json) | 192 帧重开回读，16 Part |
| [scene_collision_results.json](../experiments/MechanicalSpatialAssembly01/validation/scene_collision_results.json) | 逐帧空间验证原始记录 |
| [collision_test_results.json](../experiments/MechanicalSpatialAssembly01/validation/collision_test_results.json) | 原六类 + 补充 T7–T15，分别 6/6 与 9/9 PASS |
| [stage07_assembly_import.json](../experiments/MechanicalSpatialAssembly01/validation/stage07_assembly_import.json) | 第七阶段迁移探针结果 |
| [ASSEMBLY_VALIDATION_REPORT.md](../experiments/MechanicalSpatialAssembly01/validation/ASSEMBLY_VALIDATION_REPORT.md) | 装配树与约束验证报告 |
| [SPATIAL_VALIDATION_REPORT.md](../experiments/MechanicalSpatialAssembly01/validation/SPATIAL_VALIDATION_REPORT.md) | 空间干涉与碰撞验证报告 |
| [AUTOMATION_CAPABILITY_REPORT.md](../experiments/MechanicalSpatialAssembly01/validation/AUTOMATION_CAPABILITY_REPORT.md) | 自动装配能力 7 问评估 |
| `blend/MechanicalSpatialAssembly01.blend` / `renders/MechanicalSpatialAssembly01.mp4` | 1280×720 / 8 s / 24 fps / 192 帧样片；保留 5 张关键帧（0001/0048/0096/0144/0192） |

### 31.3 检索词

- 机械装配 / mechanical assembly / assembly tree / 装配层级 / Part-SubAssembly-Assembly
- 基准 / datum / 轴线 / 安装面 / 局部坐标系 / 齐次变换 / 世界变换
- 装配约束 / fixed / revolute / prismatic / 自由度 / 过约束 / 欠约束
- 空间干涉 / static interference / motion collision / clearance / AABB / 真实 OBB / BVH / triangle intersection
- 实体包含 / point-in-solid / closed manifold / open mesh / UNKNOWN / 离散采样 / swept volume
- matrix_world 回读 / 192 帧 / 自动装配能力 / 跨场景迁移 / 机械约束与 Blender 父子关系区别

### 31.4 Agent 调用说明

1. 先读 `assembly_scene.json`，长度单位一律 m；禁止跨模块混用 mm。
2. 用 `AssemblyTree` 建层级、用 `Joint` 表达约束；闭环件用 `mark_world_driven()` 显式登记。
3. 世界位姿只能来自 `AssemblySolver`；不要把关键帧当成运动源。
4. `build_assembly.py` → `build_blender_assembly.py` → `readback_blender.py` → `run_scene_spatial_validation.py` 顺序不可跳。
5. AABB 结果只能写候选；真实 OBB 分离可排除假阳性（`safe_by_obb`），但 OBB 命中仍是候选。只有表面相交或封闭实体包含才可写碰撞；开放网格写 `unknown`。
6. 回读必须重开 `.blend`；192 帧实测误差按 float32 阈值判定，不用 `acos(dot)`。
7. 新项目尺寸仍是 PROJECT_PARAMETER；未覆盖的需求记 GAP（GAP-042/043/044）。
8. 运动碰撞仅为离散帧采样，不是连续扫掠体检测；报告必须声明。

### 31.5 补充修正验收要点

- 修正提交 SHA：见 `CHANGELOG.md` 2026-12-14 补充修正条目。
- 不重建场景、不重渲染 MP4；`blender_readback.json` 复跑 SHA256 不变，`all_pass=true`。
- `scene_collision_results.json` 已用真实 OBB + 实体包含逻辑重跑：2112 pair-check、非预期碰撞 0、UNKNOWN 0。
- 新增 GAP-044：连续扫掠体检测与复杂拓扑包含判定仍未实现。

## 32. MechanicalScenePlanningLayout01 · 机械场景智能规划与空间布局（第九阶段）

> 分支：`learning/mechanical-scene-planning-layout-01`；基线提交：`bbdba1deea7fa982fe9a26f677d9edffd0a11cdd`；状态：实验验证（待 GPT 审核）
> 核心结论：从功能需求到机构方案与空间布局的链路已自动化；定位能力缺失被诚实保留为 `UNMET_REQUIREMENT`。

### 32.1 知识资产

| 资产 ID | 文件 | 内容 |
|---|---|---|
| `MECH-SPL-K1` | [REQUIREMENT_MODEL.md](../experiments/MechanicalScenePlanningLayout01/knowledge/REQUIREMENT_MODEL.md) | 需求结构、13 参数、provenance、5 分类桶、4 条冲突规则 |
| `MECH-SPL-K2` | [FUNCTION_DECOMPOSITION_GUIDE.md](../experiments/MechanicalScenePlanningLayout01/knowledge/FUNCTION_DECOMPOSITION_GUIDE.md) | 12 类功能分解、禁止从功能反推机构 |
| `MECH-SPL-K3` | [MECHANISM_PLANNING_GUIDE.md](../experiments/MechanicalScenePlanningLayout01/knowledge/MECHANISM_PLANNING_GUIDE.md) | 能力映射、候选比较、可配置评分、拒绝机制 |
| `MECH-SPL-K4` | [SPATIAL_LAYOUT_GUIDE.md](../experiments/MechanicalScenePlanningLayout01/knowledge/SPATIAL_LAYOUT_GUIDE.md) | 自动布局算法、7 基准、7 类冲突、AABB/OBB 边界 |
| `MECH-SPL-K5` | [PLANNING_CONFLICT_GUIDE.md](../experiments/MechanicalScenePlanningLayout01/knowledge/PLANNING_CONFLICT_GUIDE.md) | 11 类冲突、5 状态、迭代策略 |

### 32.2 可调用模块

| 模块 | 用途 |
|---|---|
| `reusable/requirement_parser.py` | 自然语言 → 结构化需求（未知参数不得标已知） |
| `reusable/candidate_evaluation.py` | 7 维启发式评分，权重可配，逐维标注 basis |
| `reusable/mechanism_planner.py` | 复用第六阶段注册系统检索、组合、拒绝、UNMET |
| `reusable/layout_constraints.py` / `layout_solver.py` / `layout_validation.py` | 约束+BBox+图 BFS 自动布局；复用第八阶段 AABB/OBB |
| `reusable/conflict_resolver.py` / `planning_iteration.py` | 冲突检测、策略、迭代闭环 |
| `README.md` / `reusable/examples/minimal_example.py` | 最小运行示例、参数说明、失败案例 |

### 32.3 验证资产

| 文件 | 用途 |
|---|---|
| [AUTOMATED_PLANNING_CAPABILITY_REPORT.md](../experiments/MechanicalScenePlanningLayout01/validation/AUTOMATED_PLANNING_CAPABILITY_REPORT.md) | 能力评估与最终 8 问 |
| `validation/requirement_test_results.json` | 10 需求 / 61 检查 / 61 PASS |
| `validation/planning_test_results.json` | 10 案例 / 120 检查 / 120 PASS |
| `validation/layout_test_results.json` | 10 案例 / 234 检查 / 234 PASS |
| `validation/conflict_test_results.json` | 9 冲突 / 52 检查 / 52 PASS |
| `validation/CASE_A_blender_readback.json` · `CASE_B_blender_readback.json` | 各 144 帧真实 `matrix_world` 回读 PASS |
| `blend/CASE_A.blend` · `CASE_B.blend`；`renders/CASE_A_6s.mp4` · `CASE_B_6s.mp4` | 6 s / 1280×720 / 24 fps 样片与关键帧 |

### 32.4 检索词

机械功能需求 / requirement structuring · 机构能力检索 / capability retrieval · 方案评分 / candidate scoring · 拒绝机制 / rejection · 自动空间布局 / automatic layout · 安装基准 / mounting datum · 工作空间 / workspace · 冲突处理 / conflict resolution · 定位能力缺失 / missing locating asset · UNMET_REQUIREMENT

### 32.5 Agent 调用说明

1. 需求只写功能，不写机构名与零件世界坐标；先 `parse_requirement` 再 `iterate`。
2. 优先复用第六阶段 `load_registry` / `discover_assets` / `search_assets`，不复制机构公式。
3. 布局位置必须 `position_source=computed`；手工坐标禁止冒充自动布局。
4. `workpiece_locating` 0 候选时必须返回 `INFEASIBLE`，不得把夹紧冒充定位。
5. AABB 只作粗筛，OBB 分离可驳回假阳性；离散运动检查不是连续碰撞检测。
6. 新增 GAP-045~050；功能提交 SHA `eb28df0663d5ec49a5def9cc0de0160ba90413fe`，回填记录见 CHANGELOG 第九阶段条目与能力评估报告。

---

## 33. 第十阶段 · 机械动画确定性时间轴与 HyperFrames 学习验证

- 基础分支：`learning/mechanical-scene-planning-layout-01`；基础提交 `a98ee1ff218ab2184dd58279a28578c98e530aa6`。
- 新分支：`learning/mechanical-animation-timeline-hyperframes-01`。不修改 main 与前九阶段已验收资产。
- 正式知识：[ANIMATION_TIMELINE_PRINCIPLES.md](ANIMATION_TIMELINE_PRINCIPLES.md)（统一帧接口、复用边界、框架无关分层、QA）。
- 官方研究：`references/HyperFrames/` 六份文档（项目分析、Agent Skills、Seekable Animation、Component Catalog、Video QA、采纳建议）。
- 实验：`experiments/MechanicalAnimationTimeline01/`（帧接口、schema、组件目录、QA、路线对比）；`experiments/HyperFramesSeekableAnimation01/`（本地自研 frame adapter、144 帧验证、样片）。

### 33.1 关键结论

1. 选择已验证外日内瓦槽轮（100 PASS）作验证机构；不重写运动学公式。
2. 统一接口 `evaluate_frame(frame_index, fps, config)`：无历史、无累计 delta、无墙钟、无随机；摄像机与机械状态分离。
3. 用户决定**不安装** HyperFrames 与任何第三方依赖：官方 `lint/check/snapshot/render` 未运行，QA 记 SKIPPED，不得写 PASS。
4. 自研兼容 frame adapter 完成 144 顺序 / 20 随机 / 10 重复 / 10 独立进程一致性测试；机械部件真实运动，摄像机独立。
5. 不默认新工具更优；Remotion 参考案例与 skills 保留，统一帧接口可喂给不同呈现层。

### 33.2 验证资产

| 文件 | 用途 |
|---|---|
| `experiments/MechanicalAnimationTimeline01/validation/frame_interface_test_results.json` | 帧接口 17/17 PASS |
| `experiments/HyperFramesSeekableAnimation01/validation/seekable_frame_tests.json` | 浏览器 22/22 PASS |
| `experiments/MechanicalAnimationTimeline01/validation/catalog_test_results.json` | 组件 10/10 PASS |
| `experiments/MechanicalAnimationTimeline01/qa/qa_report.json` | 59 项 / 57 PASS / 0 FAIL / 2 SKIPPED |
| `experiments/HyperFramesSeekableAnimation01/renders/seekable_geneva_6s.mp4` · `contact_sheet.png` | 6 s / 1280×720 / 24 fps 验证片与关键帧联系表 |
| `experiments/MechanicalAnimationTimeline01/REMOTION_VS_HYPERFRAMES.md` | 路线对比与五个决策回答 |

### 33.3 检索词

确定性时间轴 / deterministic timeline · seekable animation · frame adapter · 随机帧访问 / random frame access · 重复帧一致性 · 机械运动真实性 · 摄像机独立性 · Agent Skills · Component Catalog · Video QA · HyperFrames · Remotion 对比

### 33.4 调用说明

1. 动画任务先读 `ANIMATION_TIMELINE_PRINCIPLES.md`，再读 `experiments/MechanicalAnimationTimeline01/README.md`。
2. 帧值必须由 `evaluate_frame()` 求出；禁止用 GSAP/摄像机补间伪装机械运动。
3. 任何新呈现层都必须通过乱序与重复帧测试后才可称确定性。
4. 自动 QA 不替代人工观看；必须查看关键帧联系表。
5. 新增 GAP-051~054；功能提交 SHA 回填于 CHANGELOG 第十阶段条目与交付报告。

## 34. 第十一阶段 · 真实三维机械动画与 HyperFrames 官方运行时验证（部分通过）

### 34.1 正式知识条目
- `THREEJS_MECHANICAL_SCENE_ADAPTER.md`：真实 Three.js 三维机械场景构建、槽口几何、对象层级、渲染边界（DERIVED / VERIFIED / APPROXIMATION）
- `COORDINATE_AND_TRANSFORM_ADAPTER.md`：机械状态 → Three.js TRS、单位/轴/Euler/父子/相机隔离（VERIFIED 10/10）
- `MECHANICAL_3D_FRAME_DRIVING.md`：绝对帧驱动规范、禁用 delta、随机访问、matrixWorld 回读（VERIFIED）
- `HYPERFRAMES_RUNTIME_VALIDATION.md`：官方 CLI 真实执行记录与自研分离对比（CLI VERIFIED；render UNVERIFIED）

### 34.2 实验资产
- `experiments/Mechanical3DRenderingHyperFrames01/`：三维场景、几何、帧驱动、坐标适配器、144 帧数据导出、模板、QA、6 s 样片与关键帧
- `experiments/HyperFramesRuntimeValidation01/`：隔离安装 `hyperframes@0.10.43`（node_modules 由 .gitignore 排除）、官方 init/lint/check/snapshot/负面测试记录；官方 render 被环境阻断并如实记录

### 34.3 关键结论
1. 机械运动只来自 stage-10 `evaluate_frame()`；JS 无第二套运动学，槽轮为真实挤出槽口几何（非装饰线）。
2. 所有被驱动件挂在未旋转 `mechanismRoot`；销用帧状态绝对坐标，避免父子重复旋转。
3. 确定性：浏览器 11/11 + 独立进程 10/10 + 144 帧顺序唯一 + matrixWorld 回读；摄像机与机械状态隔离。
4. 官方 HyperFrames CLI 的 `check` 全绿、`snapshot` 显示正确三维状态、乱序重复帧像素一致、负面测试有效；但官方 `render` 因沙箱 `reg.exe` 黑名单 + Chrome GPU 崩溃被阻断，**阶段结论为部分通过**。
5. 样片 `geneva_3d_6s.mp4` 来自自研确定性逐帧渲染，不得称为官方 HyperFrames 输出。

### 34.4 检索词
真实三维机械动画 / Three.js mechanical scene · matrixWorld 回读 · 确定性帧驱动 · 坐标适配 · 父子系统 · HyperFrames 官方运行时 · hf-seek · lint/check/snapshot/render · 负面测试

### 34.5 调用说明
1. 新机构接入按 `experiments/Mechanical3DRenderingHyperFrames01/template/README.md` 五步走。
2. 先跑坐标适配器 10 项 → 浏览器 11 项 → 独立进程 10 帧 → QA 23 项，全过才可称确定性。
3. 官方与自研结论分开记录；官方 render 未运行不得写 PASS。
4. 新增 GAP-055~058；功能提交 SHA 回填于 CHANGELOG 第十一阶段条目与交付报告。

## 35. 第十二阶段 · 机械动画通用化与跨机构迁移（HyperFrames 官方 render 打通）

### 35.1 正式知识条目
- `UNIVERSAL_MECHANICAL_FRAME_DRIVER.md`：绝对帧驱动器契约、角色制度、10 项必需负面测试 + 12.1 加固用例与错误码（VERIFIED **124/124** Node 测试；12.0 基线 39/39）、双机构确定性 20/20
- `MECHANISM_SCENE_TEMPLATE.md`：模板分层、坐标基、复用度量与新增机构五步（VERIFIED 两机构同模板实跑）
- `CROSS_MECHANISM_ANIMATION_MIGRATION.md`：把已验证运动学迁入模板的真实改动、四个坑 + 一个展示层坑（VERIFIED）
- `HYPERFRAMES_RENDER_TROUBLESHOOTING.md`：官方 render 阶段判读、6 类失败模式与归因、最小诊断流程（VERIFIED 本机 / UNVERIFIED 其他主机）

### 35.2 实验资产
- `experiments/MechanicalAnimationGeneralization01/`：`src/universal_frame_driver.js`（单一实现）、`template/`（7 个共享模块 + `hud_renderer.js` + 两机构 geometry/manifest）、`scene/`（唯一页面 + 生成清单）、`scripts/`（导出/装配/渲染/复用度量/清单生成）、`qa/`（统一入口 + 人工审片）、`validation/`（测试与官方日志）、`renders/`（官方成片 + 自研样片 + 联系表）
- `experiments/HyperFramesRuntimeValidation01/`：官方 CLI 隔离安装（0.10.43 项目内），doctor 记录 `chrome-headless-shell 158` 不稳定

### 35.3 关键结论
1. 两机构（日内瓦 / 曲柄滑块）共用同一驱动器、适配器、注册表、工厂、摄像机、HUD、QA；共享层 1383 行，运行时复用 **81.8% / 83.2%**（含导出层 76.2% / 74.4%），由 `scripts/measure_reuse.py` 可复算。
2. 共享代码（去注释后）不含任何机构 id；页面按生成的 `scene/scene_manifest.js` 动态装载机构，HUD 读数由 manifest 的 `hud.readouts` 声明。
3. 确定性（12.1 加固后为最终结果）：通用驱动器 **124/124**、坐标适配器 **18/18**、双机构确定性 **20/20**、浏览器 QA **29/29**（日内瓦 14 + 滑块 15）、每机构 **10 帧 × 2 独立进程**重载一致、**144 帧顺序唯一**；每机构 **144 顺序 + 30 随机 + 15 帧 ×3 次重复**（固定种子 `20261214`），随机列表与浏览器 QA 同一份。Node 侧合计 **162 PASS / 0 FAIL**（124 + 18 + 20）。12.0 基线为 39/39 + 18/18 + 20 随机 / 10 重复，已由 12.1 取代。
4. **官方 HyperFrames render 首次真正打通**：minimal（1920×1080/240 帧/10 s）与两机构（1280×720/144 帧/6 s）均 `exit=0`，ffprobe 相符；关键处置是 `HYPERFRAMES_BROWSER_PATH` + `--no-browser-gpu`。
5. 官方冒烟不等于运动学正确：机构正确性由通用 QA + 机构专有检查器负责；自研逐帧样片与官方成片分目录、分命名，不互相冒充。

### 35.4 检索词
通用帧驱动器 / universal frame driver · 对象角色契约 · 负面测试 · 跨机构迁移 · 复用比例 · 坐标基 det=+1 · 曲柄滑块闭式解 · HyperFrames 官方 render · HYPERFRAMES_BROWSER_PATH · 联系表 / 人工审片

### 35.5 调用说明
1. 先跑 `node validation/test_universal_frame_driver.js`（**124 项**）、`test_coordinate_adapter.js`（**18 项**）、`test_mechanism_determinism.js`（**20 项**），再跑 `python qa/run_qa.py`（浏览器 **29/29**）。12.0 基线中驱动器为 39 项、随机/重复为 20/10，均已由 12.1 提升。
2. 新机构接入按 `template/README.md` 五步走，最后必须执行 `node scripts/build_scene_manifest.mjs`。
3. 官方 render 结论必须同时给出退出码、日志阶段与 ffprobe；仅"能出文件"不算通过。
4. 新增 GAP-059~064；功能提交 SHA `e1c55ab594070a1e81fcf76ab8fe846c9ca38a1d`（亦见 CHANGELOG 第十二阶段条目与 `experiments/MechanicalAnimationGeneralization01/REPORT.md`）。12.1 补充修正的 SHA 与最终测试数字见 §35.6。

### 35.6 第十二阶段补充修正（12.1）· 校验加固

- **修复的两个漏洞**（均属"只判有没有字段、不判值能不能用"）：
  1. `rotation_rad` 只要 `Array.isArray` 就放行 → `[]`/长度 2/长度 4/`NaN`/`±Infinity`/字符串/`null` 会生成全 `NaN` 的 `matrixWorld`，零件静默消失且无异常。现报 `INVALID_ROTATION_RAD`（长度、元素类型、有限性逐项检查，`detail` 指明第几个元素）；无任何旋转表示另立 `MISSING_ROTATION`。
  2. 帧内 `role` 只查两种矛盾声明 → 缺字段、未知字符串、`OPTIONAL` 的 role 均可静默通过。现要求 `role ∈ {moving, static}`，缺失 `MISSING_PART_ROLE`、未知 `INVALID_PART_ROLE`、矛盾沿用 `ROLE_MISMATCH_*`，全部带 `part_id`。
- **错误码别名**：`ROLE_MISMATCH_DYNAMIC_PART` / `ROLE_MISMATCH_STATIC_PART` / `CAMERA_IN_MECHANISM_PARTS` 以 `violation.alias` 给出，`code` 保持 12.0 已发布的精确码，旧断言零改动。
- **测试**：驱动器 `39 → 124`（新增 85：rotation_rad 47、role 34、n09 加固 4），124/124 PASS；新增 `validation/test_mechanism_determinism.js` 20/20 PASS（两机构各 144 顺序 + 30 随机 + 15×3 重复 + 返回原帧 + 交替切换不污染）。
- **随机列表（种子 20261214，与浏览器 QA 相同）**：`74 97 94 25 123 73 129 99 115 36 28 61 103 86 140 11 2 107 116 8 58 13 52 35 71 135 4 100 136 49`；重复取前 15 帧。
- **未做**：未改运动学模块、未重渲 MP4、未动 `main`、未合并；官方 render 证据仅确认仍在（`validation/official_render_*.log`、`renders/official_*_6s.mp4`）。
- **新增 GAP**：GAP-065（量纲/物理量程未校验）、GAP-066（导出端与消费端两套手写规则、无 JSON Schema）、GAP-067（校验开销未测量）。
- **功能提交 SHA**：`5b7ca61d7ac98127909470425d2aeae36ac2e701`（`fix(stage12.1): harden frame integrity validation for rotation_rad and part roles`）。

## 36. 第十三阶段 · 多机构同场景运行与运动协调（同一 Scene + 主时间轴 + 工艺互锁）

### 36.1 正式知识条目
- `experiments/MechanicalMultiMechanismScene01/knowledge/MULTI_MECHANISM_SCENE_ARCHITECTURE.md`：多机构场景分层、场景图/角色、全有或全无校验、布局推导（VERIFIED 两机构同 Scene；节点/浏览器一致）
- `MASTER_TIMELINE_AND_COORDINATION.md`：单主时间轴与显式整数帧映射（150 °/s 同轴重采样、offset=29 由数据推导）、工艺事实、互锁状态机与 6 条规则、承载件模型（VERIFIED 正向 144 帧 + 负向 6 类）
- `MULTI_MECHANISM_NAMESPACE.md`：`<NS>::<local>` 全局 ID、5 个重名局部件消歧、注册位置与错误码（VERIFIED 27/27 场景结构）
- `MULTI_MECHANISM_QA.md`：五类 QA（A 27 / B 15 / C 16 / D 228 条分级 / E 4）、浏览器 QA 16/16、三类证据区分（VERIFIED 本机；离散采样/教学级边界已注明）
- `experiments/MechanicalMultiMechanismScene01/STAGE13_REPORT.md`：阶段报告（10 问回答、交付清单、GAP 结算）

### 36.2 实验资产
- `experiments/MechanicalMultiMechanismScene01/`：`config/scene_config.js`；`src/` 7 个 Stage 13 模块；`template/multi_mechanism_scene_factory.js`；`scene/index.html` + `feeder_data.js`；`scripts/`（导出/空间/布局探针/截图/官方组装/样片渲染）；`validation/`（4 套测试 + `_harness.js` + 原始 JSON + 数据）；`qa/`（统一 QA + 人工审片）；`knowledge/` 4 篇；`renders/`（官方 MP4、自研 MP4/144 帧/联系表/5 静帧）；`official_multi_mechanism_scene/`（隔离官方项目：index.html、hyperframes.json、ASSEMBLY_MANIFEST.json；assets 为构建产物不入库）
- 复用（只读未改）：Stage 12 `template/{coordinate_adapter,scene_object_registry,mechanism_registry,timeline_controller,camera_controller,hud_renderer}.js`、两机构 `geometry.js/manifest.js`、`scene/geneva_data.js`；Stage 5 `slider_kinematics.py::solve`；Stage 8 `reusable/spatial_validation`；Stage 11 `three.min.js`

### 36.3 关键结论
1. 两机构（日内瓦 `IDX` / 曲柄滑块 `FEED`）同一 `THREE.Scene`、同一主时间轴（24 fps/144 帧）、场景级 3 盏灯 + 相机 + HUD；14 个机制零件 + 1 个工件，每帧驱动 8 个对象；5 个重名局部 ID 经命名空间消歧，静件零漂移；拒绝帧不写任何对象。
2. 时间映射：`data_frame = round(f·speed + offset)`，`IDX f+0`（0→143）、`FEED f+29`（29→172 / 200，未用 56），无小数帧；送料重采样 150 °/s（6.25°/帧）与 Stage 12 导出 29 角 `max_dpos=0.0`、`max_dang=0.0`。分度窗口 `[0..14]/[58..72]/[116..129]`；分度帧最小间隙 95.77 mm ≥ 75 mm（余量 20.77 mm）；送达帧 44；状态 `INDEXING 44 / DWELL 55 / FEEDING 20 / RETRACTING 17 / READY 8`、12 次合法转移、0 违规。
3. 确定性：Node **62/62**（27 场景 + 15 确定性 + 16 互锁 + 4 性能）；144 顺序唯一哈希、30 随机（种子 20261214）/15×3 重复/回原帧/隔离 0 差异；浏览器 `?mode=qa` 144 帧 0 错误、144 唯一哈希、WebGL2；10 帧 × 2 独立 Chrome 进程与 Node 顺序哈希 **10/10 逐位一致**；统一 QA 16/16。
4. 空间（复用既有三角面模块，19 帧 × 12 对 = 228 条）：`COLLISION` 3（仅工件-滑块设计接触帧 0/36/43）、`APPROXIMATION` 0、`UNKNOWN` 19（工件-送料机架，保持 UNKNOWN）、`SAFE` 206；布局两轮修正（180° 安装；领先面 + 0.495 m 安装半径）；仅离散采样，不宣称连续时间无碰撞。
5. 性能（Node v22.23.4，不含渲染）：双机构 144 帧中位 10.276 ms = **0.0714 ms/帧**；576 帧（4× 拼接、不施加互锁）0.0515；仅 indexer 0.0248 / 仅 feeder 0.0247；边际 ~0.0466 ms/帧；浏览器顺序应用 0.1896 ms/帧。
6. 官方 HyperFrames 链路：`check ok:true`（lint/runtime/layout/motion/contrast/craft/audio errorCount 全 0，`browserSkipped:false`）；`render exit=0`、15.5 s、1280×720/24 fps/144 帧/6.000 s。自研逐帧 MP4（144 独立进程截图）与官方 MP4 分列；人工审查 `qa/MANUAL_VISUAL_REVIEW.md` 记录“能看出分度、送料与退回、协调”。

### 36.4 检索词
多机构同场景 / multi-mechanism scene · 主时间轴与时间映射 · 工艺互锁状态机 · 互锁错误码 · 命名空间全局 ID · 领先面推料 / running-min · 分级空间检测 / 设计接触 / UNKNOWN · 固定种子随机访问 · 跨进程哈希一致 · 官方 HyperFrames render / check · 联系表与静帧

### 36.5 调用说明
1. 验证：`node validation/test_{scene_structure,determinism,interlock,performance}.js`（27/15/16/4）→ `node scripts/export_spatial_frames.js && python scripts/run_spatial_check.py` → `python qa/run_qa.py`（16/16）。
2. 官方链路：`python scripts/assemble_official_project.py` 后在 `experiments/HyperFramesRuntimeValidation01` 设 `HYPERFRAMES_BROWSER_PATH` 跑 `npx hyperframes check` 与 `render --fps 24 --workers 1 --no-browser-gpu`（`.hyperframes/` 或 `~/.cache/hyperframes/locks/render.lock` 残留会触发 post-render 清理提示，重跑前清理缓存可得干净日志）。
3. 布局/映射改动后必须按 `validation/` 断言复核：送达帧、状态计数、最小间隙与空间分级均为数据派生，不得手填。
4. GAP：**GAP-063 CLOSED**（多机构同场景已验证）；新增 **GAP-068~075**（工件槽内携带未实现、工件-机架 UNKNOWN、离散帧空间检测、互锁无传感器/故障注入、3+ 机构未验证、教学级几何、性能仅 Node、镜头可读性无观众验证）。所有 `UNKNOWN` 保持 UNKNOWN，未改 PASS。
5. 功能提交 SHA `cc09f95a0336dba87977835c6a90c40ecfd81839`；未改 `main`、未合并、未开始第十四阶段，等待审核。

## 37. 第十六阶段 · 跨领域三维基础体系规划与建筑基础学习启动（ARCH-01~04）

### 37.1 正式知识条目
- `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`：六域路线总规划（机械回顾 + 建筑 16 + 桥梁 14 + 地形 13 + 城市 11 + 人物车辆 10 个模块）、依赖与并行规则、阶段拆分、统一进阶门槛
- `00_Overview/CROSS_DOMAIN_3D_FOUNDATION.md`：10 项共用能力（7 EXECUTABLE / 3 DOC_ONLY / 0 MISSING）、工具职责边界（Blender 建模 / Three.js 表达 / Remotion+HyperFrames 时间轴）、跨域接口协议、5 条复用红线、跨域验证诚实清单
- `00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md`：九项强制检查、六级标签（VISUAL_ONLY→ENGINEERING_VALIDATED）、逐级升级条件、6 条禁止升级红线、证据包与验收记录模板
- `experiments/ArchitectureFoundation01/knowledge/A01_SPACE_AND_SCALE.md`：轴网/层高/截面空间参数化、尺度量级口径（不来自规范条文）
- `experiments/ArchitectureFoundation01/knowledge/A02_DRAWING_TO_MODEL.md`：图纸由模型派生、三视图表达边界、E1-E6 交叉校验设计
- `experiments/ArchitectureFoundation01/knowledge/A03_BASE_MEMBERS.md`：221 构件与 404 条支承关系（板四边 144 条）、竖向标高恒等式、墙贴柱外侧定位、结构/非结构区分
- `experiments/ArchitectureFoundation01/knowledge/A04_INTEGRATED_SCENE.md`：四视图、拆解分层错位、参数变体、测试矩阵、等级判定理由
- `experiments/ArchitectureFoundation01/knowledge/BUILDING_TERMINOLOGY.md`：建筑术语（本项目口径 + 易错点）
- `experiments/ArchitectureFoundation01/knowledge/COMMON_ERRORS.md`：13 条真实踩坑与修法 + 下阶段预警（第 13 条：板只连两条边梁却称四边支承）
- `experiments/ArchitectureFoundation01/knowledge/ACCEPTANCE_ARCH-01_03.md`：按统一模板填写的验收记录（31 项已验证 / 9 条假设 / 9 项未验证）
- `experiments/ArchitectureFoundation01/STAGE16_REPORT.md`：阶段报告

### 37.2 实验资产
- `experiments/ArchitectureFoundation01/`：`config/{building_default,variants}.js`；`src/core/{units,grid,params,model}.js`；`src/components/members.js`；`src/validation/{geometry,checks,slab_support,grading}.js`；`src/drawings/{builders,svg,drawing_checks}.js`；`src/runtime/{assembly,views}.js`；`src/scenes/building_scene.{html,js}`；`tests/` 7 个脚本（含 `replay_legacy_defect.js` 负向对照）；`tools/` 3 个（含 `stamp_log.mjs`）；`drawings/` 5 张 SVG；`renders/`（7 关键帧 + 5 图纸预览 + 120 帧 + 5s MP4 + contact sheet）；`validation/` 6 份 JSON；`logs/` 9 份日志（含 2 份失败记录）；`knowledge/` 7 篇
- 复用（只读未改）：`experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js`；CDP 捕获思路（重写）；`seekFrame` 帧驱动协议

### 37.3 关键结论
1. 默认建筑 `ARCH-FOUNDATION-A04-DEMO`：轴网 x 6000/6000/5400/5400（22800，轴 1–5）、y 6000/3600/6000（15600，轴 A–D）；层高 3900/3900/3600，总高 11400；构件 221（FND 20 / COL 60 / BMX 48 / BMY 45 / SLB 36 / WAL 12），关系 404（基础-柱 20 / 梁端-柱 186 / 板-梁 **144** / 墙-柱 54），hash `3d09aef2`（STAGE16-FIX：板由每块 2 条边梁补为四边各 1 条，关系纳入哈希）。
2. 竖向恒等式 `柱顶 + 板厚 = 上层柱底`（3780+120=3900 / 11280+120=11400）；梁顶=板底，板顶=楼层标高；净高 3180/3180/2880（下限 2200）。
3. 图纸全部由模型派生且可反推：E1 柱切 20/20、E2 外包 (-450,-450)~(23250,16050)、E3 楼层线 0/3900/7800/11400、E4 柱 15/15 基础 5/5、E5 覆盖 20/20·60/60·12/12、E6 由图纸反推参数重建 221=221。
4. 测试：Node **29/29**（T23–T29 为板边支承专项，含单删 144 次与同板双删 216 组的变异测试）、浏览器 **10/10**（hash/构件/关系/检查/图纸五项对齐，关系 404/404；9 帧 Node↔浏览器逐位一致；f119=f0=`a2412d9c`）、图纸 **6/6**、模型检查 **22/22**（含 C7-SLAB-EDGE-SUPPORT）、渲染产物 4 项通过；参数变体 `variant_wide`(90 构件/156 关系)/`variant_tall`(207 构件/372 关系) 均 22/22，关系数由 `4×板数` 公式推导而非写死。
5. 样片：1280×720 / 24 fps / 120 帧 / 5.000 s / h264 / 722843 B / sha256 `1a7cf6b1…a1a38`；图纸 SVG 两次导出逐字节一致。
6. 等级：ARCH-01/02 `GEOMETRY_VALIDATED`，ARCH-03/04 `STRUCTURE_VALIDATED`；**不声称** KINEMATICS/PHYSICS/ENGINEERING（拆解为展示位移，无运动副与物理求解，无规范依据）。

### 37.4 检索词
跨领域三维路线 · 六域基础体系 · 建筑空间与尺度 · 轴网/层高/开间/进深 · 平面立面剖面 · 图纸可回溯 provenance · 模型往返一致 roundtrip · 框架结构基础构件 · 独立基础/梁柱板墙 · 支承关系 contact · 传力路径 · 结构/非结构构件 · 拆解 explosion 分层错位 · 正交取景 fitOrtho · 质量等级 GEOMETRY/STRUCTURE_VALIDATED · 教学剖视

### 37.5 调用说明
1. 验证：`cd experiments/ArchitectureFoundation01` → `node tests/run_node_tests.js`（29）→ `node tests/run_browser_qa.mjs`（10）→ `node tools/build_drawings.mjs`（5 SVG + E1-E6）→ `node tests/capture_scene.mjs --mode=keyframes|video` → `node tests/encode_video.mjs` → `node tests/write_render_manifest.mjs` → `node tests/replay_legacy_defect.js`（负向对照，须 FAIL）。NODE: `node tools/stamp_log.mjs --log=logs/xxx.log --command="..." --exit=0` 给日志加"命令/环境/退出码"戳。
2. 改尺寸只改 `config/building_default.js`；构件位置一律派生，禁止在 `src/` 内写死坐标。改完必须重跑 Node 全量 + 图纸校验，两者会交叉暴露错误。
3. 建筑尺寸为教学量级，不来自规范条文；引用时必须同时说明"非规范值"。门窗/楼梯/幕墙/次梁/节点构造均未建模。
4. GAP：新增 **GAP-099~108**（099~106 见首轮；STAGE16-FIX 新增 107 板四边支承只到几何接触层、108 超大网格关系生成/校验性能未验证）。建筑域仅完成 ARCH-01~04，后续 ARCH-05~16 见路线文档第 3 节。
5. 功能提交 SHA `82f2a6bdefc6e03a4e52ca0bdc66c890463691a5`（代码 + 三份总纲）、`3972870fae48ff9dab27c674d66117ee6d73a23b`（图纸/渲染/校验产物）、`b2e6fb3`（知识文档/阶段报告/索引更新）；基于 Stage 15 归档 `6bec435`，未改 `main`、未合并。

### 37.6 STAGE16-FIX 复核修正（2026-12-15）

复核发现两处问题，只修这两处，未重做实验、未改跨域路线规划：

1. **楼板支承关系遗漏**：原每块板只连 2 条边梁（72 条），而 A03/A04 文档声称「板四周落在梁上」；C1 的期望公式同样是 `2×板数`，属于用错的公式验证错的实现。现改为四条边界各一条（`REL-SLB-<层>-<分格>-Y_MIN|Y_MAX|X_MIN|X_MAX`），关系 72→**144**、总数 332→**404**；公式改 `4×板数`，变体 wide 156 / tall 372 全部由公式推导，**不写死 404**。关系纳入模型哈希，hash `a7328e8b` → **`3d09aef2`**。
2. **支承完整性证据**：新增 `src/validation/slab_support.js` 与检查 **C7-SLAB-EDGE-SUPPORT**（模型检查 21→22 项）。判定不看关系自带的 `edge` 标签，而是**从梁坐标反推它属于哪条边界**，再与「该板该边界应有的梁 ID」比对；同时核查梁存在、类型、同层、梁顶=板底（≤0.5 mm）、接触轴为 z、接触面积>0、沿边搭接长度>0。测试 T23–T29 含**逐条删除 144 次**与**同板双删 216 组**的变异测试，另留 T29 负向对照（回退旧实现必须 FAIL）。
3. **运行日志入库**：`tools/stamp_log.mjs` 给日志统一加「命令 / CWD / 环境 / 输出 / 退出码 / 结论」，本次实际产出 9 份入 `logs/`（node_tests、browser_qa、drawings、capture_keyframes、capture_video、render_ffmpeg、render_manifest、legacy_defect_replay、capture_try1），保留 capture 首跑超时与 browser_qa 首跑失败（场景漏加载 `slab_support.js`）的原始记录和修复过程；根 `.gitignore` 的全局 `*.log` 已加反例放行本实验日志。
4. **回归**：Node **29/29**、浏览器 **10/10**（关系 404/404）、图纸 **6/6**、模型检查 **22/22**、样片重渲 722843 B / sha256 `1a7cf6b1…a1a38`；等级不变（ARCH-03/04 仍 `STRUCTURE_VALIDATED`），新增 GAP-107/108。
5. 修正提交：`295a0ec`（四边支承 + C7 + T23–T29 + 日志工具 + gitignore 放行）、`0d2a411`（9 份日志 + 回归 JSON + 重渲染）、`9b51ecd`（知识文档/报告/INDEX/CHANGELOG/GAPS）；基于 `a86a859`，未改 `main`、未合并。

## 38. 第十七阶段 · 建筑结构体系与竖向空间组织（ARCH-05~09）

### 38.1 正式知识条目
- `experiments/ArchitectureFoundation02/knowledge/ARCH05_STRUCTURE_SYSTEMS.md`：六类结构体系（砌体/框架/剪力墙/框架-剪力墙/框架-核心筒/钢框架）的构件组成、空间特点、适用形态与三维表达方法对照
- `experiments/ArchitectureFoundation02/knowledge/ARCH06_FRAME_STRUCTURE.md`：柱网↔梁网对应、主次梁层级、梁柱交接位置、边跨/中跨/角部、框架与填充墙分离、参数化生成与裸框架视图
- `experiments/ArchitectureFoundation02/knowledge/ARCH07_SHEAR_WALL_CORE.md`：剪力墙布置、墙肢与连梁、核心筒组成（楼梯井+电梯井+走道板）、框剪与框筒差异、墙体开洞表达、"身份不靠厚度"判据
- `experiments/ArchitectureFoundation02/knowledge/ARCH08_VERTICAL_CONTINUITY.md`：楼层标高 vs 结构标高、层高/净高/构件高度关系、柱墙分段与连续性关系、屋面结构、剖面连续性、4 类竖向异常与自动识别
- `experiments/ArchitectureFoundation02/knowledge/ARCH09_VERTICAL_CIRCULATION.md`：双跑楼梯构成（26 个 150 高差 / 280 踏面，每跑 12 踏面 + 13 高差）、构造类型（梁式楼梯 vs 板式楼梯的选择理由与真实性等级）、踏面板/踢面板 + 两侧锯齿形梯梁、段间连接构造（内侧拼接板，§1.2）、梯段支承路径 E7 + 段间连接 E8、平台标高推导、电梯井/层门/轿厢空间关系、楼梯井与梁板冲突检查
- `experiments/ArchitectureFoundation02/STAGE17_REPORT.md`：阶段报告（含 27 条修复过程、等级判定、GAP、§21 STAGE17-FIX / §22 STAGE17-FIX2 / §23 STAGE17-FIX3 补充修正）
- `experiments/ArchitectureFoundation02/README.md`：复现入口与真实结果表

### 38.2 实验资产
- `experiments/ArchitectureFoundation02/`：`config/demo.js`；`src/core/model.js`（1348 构件/1952 关系/hash `7621a315`）；`src/validation/checks.js`（27 项 A–G，含 E7 梯段支承路径、E8 段间连接构造）；`src/systems/samples.js`（6 体系样本）；`src/scenes/demo_scene.{html,js}`（三状态、180 帧纯函数时间线）；`tests/` 9 个脚本 + 2 份结果 JSON；`tools/` 2 个（日志封装、归档只读检查）；`logs/` 9 份真实日志；`renders/`（9 关键帧 + 6 体系图 + 楼梯平面/侧面/三维/接缝局部四组对比 + 180 帧 + 6 s MP4）；`validation/` 8 份 JSON
- 复用（只读未改）：`ArchitectureFoundation01/src/core/{units,grid}.js`、`src/validation/{geometry,slab_support}.js`；`Mechanical3DRenderingHyperFrames01/src/three.min.js`
- 新增薄粘合：`tests/browser_harness.mjs`（Stage 16 版写死实验目录，复用会把截图写回归档，故重写约 150 行 CDP 层，不含模型/校验逻辑）

### 38.3 关键结论
1. 六层教学建筑 `Six-Storey-Structural-Systems-Demo`：轴网 x 6000/7800/6000（19800）、y 6000/6600/6000（18600），6 层、层高 3900、总高 23400；构件 1348（基础 16 / 柱 96 / BMX 72 / BMY 72 / 次梁 36 / 板 49 / 核心筒楼面 10 / 外围护 24 / 隔墙 12 / 剪力墙 12 / 筒壁 48 / 平台 12 / 踏面 144 / 踢面 144 / 梯梁 288 / 内侧拼接板 264 / 井壁 36 / 层门 12 / 轿厢 1），关系 1952，hash `7621a315`（`STAGE17-FIX3` 前为 1084/1424/`77a5b717`，`STAGE17-FIX` 前为 652/842/`49c3bd29`，`STAGE17-FIX` 后为 940/848/`9b9ebbf9`）。
2. 板四边支承沿用 Stage 16 STAGE16-FIX 的 `4×板数` 公式：49 板 → `slab_on_beam` **196**，逐边校验接触面/方向/面积（复用 `slab_support.js`，未改一行）；次梁托板另记 36 条。期望值全部由参数推导，3 层变体 419、8 层变体 1134，未写死。
3. 27 项检查（A1–A4 / B1–B3 / C1–C3 / D1–D4 / E1–E8 / F1–F4 / G1）全部几何判定：梁端真实落在柱面（独立重算，不信关系表）、柱链/墙链/井壁链逐层对接、板顶=楼层标高且梁顶=板底、核心筒楼面 100 mm 真实 z 向嵌入、核心筒无梁穿越、楼梯 26 个高差逐级 + 踏面/踢面尺寸与方向 + **梯梁支承链连续性（E7）** + **段间连接构造真实性（E8：板存在/双侧贴面/单侧覆盖 ≥60/竖向覆盖 ≥90/板厚 ≥6/断点定位）**、轿厢四侧净距 ≥100 且不跨层、体系身份不靠厚度。
4. 测试：Node **57/57**（含 T24–T33 + T36–T43 共 20 项结构负向、T46 梯梁链正算 + T47–T51 五项梯段支承负向、T52–T56 五项拼接板负向 + T57 264 块逐一正算、4 类渲染清单元数据破坏；逐条抽掉 196 条板边关系每条都须报错）；浏览器 **14/14**（hash/构件/关系/检查四项 Node↔浏览器一致，浏览器内 27/27）；参数变体 3 层 682/971 `67ea4142`、8 层 1792/2606 `e106d31f`、核心筒换尺寸 1348/1952 `48a6960c`，均 27/27。
5. 六体系样本：masonry 22 / frame 70 / shear_wall 26 / frame_shear 74 / frame_core 76 / steel_frame 70 构件，哈希各异，`renders/systems/*.png` 为实拍不是手绘。
6. 样片：1280×720 / 30 fps / 180 帧 / 6.000 s / H.264 / 1150829 B / sha256 `648b0afc…fe2be64d`；三状态 A 完整 → B 结构裸露 → C 分层拆解，轿厢 48–104 帧上行 7.8 m，同帧两次求值位级一致。
7. 等级：ARCH-05 `GEOMETRY_VALIDATED`，ARCH-06~09 `STRUCTURE_VALIDATED`；**不声称** KINEMATICS/PHYSICS/ENGINEERING——拆解是渲染位移、轿厢是展示位移、无配筋/无内力/无构造判定。

### 38.4 检索词
结构体系分类 · 砌体/框架/剪力墙/框剪/框筒/钢框架 · 柱网梁网 · 主梁次梁 · 梁柱节点 · 剪力墙墙肢连梁 · 核心筒 · 楼梯井电梯井 · 楼层标高与结构标高 · 竖向连续性 · 柱链墙链 · 双跑楼梯 26×150 · 轿厢净距 · 分层拆解 · 结构裸露 · 六层教学建筑

### 38.5 调用说明
1. 验证：`cd experiments/ArchitectureFoundation02` → `node tools/run_with_log.mjs --log=logs/node_tests.log --node=tests/run_node_tests.js`（57）→ `--node=tests/run_browser_qa.mjs`（14）→ `--node=tools/check_archives.mjs`（Stage 16 只读 + 5 图纸 SHA256）→ `--node=tests/capture_scene.mjs` → `--node=tests/capture_scene.mjs --frames` → `--node=tests/encode_video.mjs` → `--node=tests/write_render_manifest.mjs` → `--node=tests/stair_compare.mjs`。
2. 改尺寸只改 `config/demo.js`；构件与关系数量、检查期望值全部派生，禁止在 `src/` 内写死 404/196/9200 这类常数（核心筒楼面已改为 `p.derived.core_walk` 推导）。改完必须重跑 Node 全量 + 浏览器 QA，哈希不一致会立刻暴露双端差异。
3. 场景是 Z-up 模型进 Y-up 场景，换轴在 `box()` 内完成（`BoxGeometry(sx, sz, sy)`、`position(x, z, -y)`），**不要**对根节点做 `rotation.x`，否则立面会出现伪透视。
4. 参数为教学假设，不来自规范条文；不得表述为"符合规范"。门窗幕墙、屋顶构造、设备层、配筋、承载力均未做。
5. GAP：新增 **GAP-109~117**（教学假设参数、墙下基础/地下结构缺失、墙身份靠标签+厚度、梁柱节点无构造判定、拆解与轿厢位移非动力学、ARCH 编号口径冲突、屋面楼梯洞口未开、连续斜板/斜梁受 AABB 内核限制未建、拼接板为教学级连接表达无螺栓/焊缝/承载力验算）。GAP-114、GAP-115、GAP-116 保留未关闭——路线图原定的地基基础与楼盖板型仍未学习，顶层屋面出口仍未开洞，连续斜梁仍未实现。建筑域已完成 9/16 模块，仍为未完成态。
6. 功能提交 SHA 见 §38.6；基于 Stage 16 归档 `412e078`，未改 `main`、未合并。经 `STAGE17-FIX`（§38.7）、`STAGE17-FIX2`（§38.8）、`STAGE17-FIX3`（§38.9）三轮修正后**已完成并审核通过**，归档提交 `4360717f89bd3f78b53d1cd1997e74a35774dfa0`，作为第十八阶段基线。

### 38.6 提交与保护
- 分支 `learning/architecture-foundation-02`（基于 `412e078`），`main` 保持 `2e09056` 未变。
- 代码与证据提交 `fdc063d63388f245bca2a9faac6de49270dda8e5`；文档提交 `63421d1f02744f2c66014ac9196cbc464fe82f76`；`STAGE17-FIX` 代码与证据提交 `936a5429dc9f26bf0ef9e9b1b90360f34b7252bc`、文档 `0b4b2eeb8cea5bde158236268842b280f3b77c6a`；`STAGE17-FIX2` 代码与证据提交 `7b96c9a23647b5e3f5d993e678378a72dada023b`，其文档提交见 §38.8。
- Stage 13/14/15/16 归档目录零改动：`tools/check_archives.mjs` 实跑 Stage 16 `git status` clean，5 张图纸逐个 SHA256 与 `validation/drawing_model.json` 一致（`svg-ok unchanged`）。

### 38.7 STAGE17-FIX 补充修正（针对首轮审核）

审核提出三项问题，已在本分支修正，未推翻六层模型、未重做六体系样本、未改归档：

| 优先级 | 问题 | 修正 | 证据 |
|--------|------|------|------|
| P0 | 楼梯每级是从楼面堆到该级顶部的实体块（`model.js` 320–331） | 改为踏面板 280×1200×60 + 踢面板 30×1200×90 + 梯段板 250×1200×120；平台板厚 = 踢面高，侧向 30 mm 外伸形成真实面接触；E1/E2/E3 重写；新增 8 项楼梯负向测试 T36–T43 | `renders/compare/stair_before_after.png`、`validation/stair_compare.json`、`logs/node_tests.log` |
| P1 | 关键帧/渲染清单 `model.hash = null`、counts = 0 却 `ok = true` | 主场景 `waitReady` 后立即取 info 并校验；`write_render_manifest.mjs` 重写为与 `model_checks.json` 逐项比对、不符即 exit 1；新增 `manifest_negative.mjs`（4 坏例） | `validation/manifest_negative_results.json`、`validation/render_manifest.json`（`9b9ebbf9/940/848`）、T44 |
| P1 | 核心筒楼面写死 9200 / 9700 | 改为 `p.derived.core_walk` 由电梯井 + 井壁 + 楼梯井 + `core.walk.embed` 推导；新增 `E_CORE_WALK_*` 校验与换尺寸变体 | T45（变体 940/848 `1b422ba8`，25/25，楼面分界改变） |

修正后全量：Node 45/45、检查 25/25、浏览器 14/14（hash 与 Node 同为 `9b9ebbf9`）、归档保护 `protected_violations=0`、关键帧/体系图/180 帧重抓、样片重编码 1149359 B `973bad97…ebd54789`、渲染清单 `ok=true`、楼梯对比图已生成。新增 GAP-115（屋面楼梯洞口未开），GAP-109~114 全部保留。

### 38.8 STAGE17-FIX2 梯段支承结构修正（针对复审）

复审指出：`stair_waist` 仍是逐级独立的水平支承块，未形成连续斜向梯段板、也没有梯梁或侧向支承关系，E2 只验证"每块垫块托住对应踏面"。已在同分支修正，踏步尺寸/标高、楼梯井位置、六层模型、六体系样本、归档均未改动：

| 项 | 内容 |
|----|------|
| 构造类型 | 选定 **梁式楼梯**（锯齿形梯梁 + 独立踏面/踢面），板式斜板未采用，理由与真实性等级写入 ARCH-09 §1.1 |
| 几何 | 每跑两侧各一根 `stair_stringer`，每侧 12 段，梁 150×300，梁顶 = 该级踏面底；梁高 300 > 踢面 150 ⇒ 段间竖直接缝重叠 150 mm，12 段首尾相接成连续支承链；梁段 1 端面抵平台竖向侧面（重叠 150 = 平台厚）；踏面两端各压在梁顶（150×280）；上端经末级踏面接到达平台 |
| 构件角色 | 结构支承 = 梯梁；踏步几何 = 踏面 + 踢面（踢面夹在净宽 900 内，不碰井壁）；平台 = 到达面兼梁端支承 |
| 检查 | 新增 **E7-STAIR-STRINGER-PATH**（总 26 项）：段间连续 + 下端抵平台 + 上端接平台 + 每级双梁支承 + 梯梁不穿墙板平台；`E2` 改为抽检梁宽/梁高/梁顶，`E_STAIR_STR_W/D` 禁止"梁高 ≤ 踢面"这种会让链断的配置 |
| 负向 | `T46` 正算（24 条链 / 264 处接缝独立重算）＋ `T47` 删一段梁、`T48` 梁下移 60、`T49` 梁挪离平台 200、`T50` 删一整侧梁、`T51` 踏面移出支承范围（并断言失败原因必须是支承缺失） |
| 对比图 | `renders/compare/stair_before_after.png`：平面 x–y / 侧面 x–z / 三维轴测 三视图 × 前后两版（基线 `936a5429` 的 `9b9ebbf9`），数据 `validation/stair_compare.json` |

修正后全量：构件 **1084**、关系 **1424**、hash **`77a5b717`**；检查 **26/26**；Node **51/51**；浏览器 **14/14**（hash 与 Node 一致，浏览器内 26/26）；变体 3 层 550/707 `5c9830bf`、8 层 1440/1902 `6cd11ad9`、核心筒换尺寸 1084/1424 `0486b1c6`，全部 26/26；归档保护 `protected_violations=0`；样片重编码 1149319 B / sha256 `74948be6691bf8e8b249603ef086d76afde018d841a7bfc90a954074f538a483`；渲染清单 `ok=true`（`77a5b717/1084/1424`）。新增 **GAP-116**（连续斜板/斜梁受 AABB 内核限制未建，现为锯齿近似），GAP-109~115 全部保留（含 GAP-114、GAP-115）。代码与证据提交 `7b96c9a23647b5e3f5d993e678378a72dada023b`（文档提交以它为父提交）。

### 38.9 STAGE17-FIX3 梯梁段间连接构造修正（针对第二次复审）

复审指出：锯齿梁仍由 12 段独立长方体组成，相邻段只有几何端面接触，模型中没有连接构件，"连续支承"仅存在于关系表标签。已在同分支修正，踏步尺寸/标高、楼梯井位置、六层模型、六体系样本、归档均未改动：

| 项 | 内容 |
|----|------|
| 方案选择 | A 一体式锯齿形梯梁**不可行**（构件 schema 为单 AABB，内核只有 AABB 判定，拼成"一体"会被 A3 判穿插）→ 采用 **B 分段式 + 显式连接构造**，局限如实记录 |
| 几何 | 每处接缝一块 `stair_stringer_splice`（200×12×150），贴梯梁**内侧腹板面**，与前后段各 100 mm 单侧跨接、竖向覆盖 150 mm 重叠区；零体积面接触，不用体积叠合冒充连接；6 层×2 跑×2 侧×11 = **264 块**，关系 `stair_splice_on_stringer` **528** 条 |
| 排除的两种摆法 | 跨缝夹板会与两段各叠 135 000 mm³（违反无穿插）；外侧贴板会穿进筒壁（楼梯井外 y 6600…6800） |
| 检查 | 新增 **E8-STAIR-STRINGER-JOINTS**（总 **27** 项）：板存在 + 双侧 y 向贴面（面积>0）+ 单侧覆盖 ≥60 + 竖向覆盖 ≥90 + 板厚 ≥6 + 路径首尾；**不把单纯 AABB 相交当结构连接**；梁段缺失时报出断点 ID 与坐标 |
| 负向 | `T52` 删一块板、`T53` 板移出接触 60、`T54` 缩到单侧覆盖 40、`T55` 减薄到 2 mm、`T56` 删中段梁验证断点定位；`T57` 正算 264 块逐一验证 + 路径首尾。`T47–T51` 原样保留未放宽 |
| 对比图 | `renders/compare/stair_before_after.png`：平面 / 侧面 / 整跑轴测 / **接缝局部三维** 四组 × 前后两版（基线 `7b96c9a2` 的 `77a5b717`，无连接板），数据 `validation/stair_compare.json` |

修正后全量：构件 **1348**、关系 **1952**、hash **`7621a315`**；检查 **27/27**；Node **57/57**；浏览器 **14/14**（hash 与 Node 一致，浏览器内 27/27）；变体 3 层 682/971 `67ea4142`、8 层 1792/2606 `e106d31f`、核心筒换尺寸 1348/1952 `48a6960c`，全部 27/27；归档保护 `protected_violations=0`；关键帧 9 + 体系图 6 + 180 帧重抓；样片重编码 1150829 B / sha256 `648b0afc946417c2ed782007f78451bb9df7db95444c19b43d0e312bfe2be64d`；渲染清单 `ok=true`（`7621a315/1348/1952`，checks 27/27），4 个坏清单全部 exit 1。新增 **GAP-117**（拼接板为教学级连接表达，无螺栓/焊缝/承载力验算），**GAP-116 保持开放**（加连接板 ≠ 实现连续斜梁），GAP-114、GAP-115 保留未关闭。真实性等级仍为 STRUCTURE_VALIDATED。

### 38.10 未完成与后续
- 地基基础、地下结构、地下室（GAP-110，路线图原 ARCH-05）
- 楼盖板型与单向/双向板判定（GAP-107，路线图原 ARCH-08）
- ARCH 编号口径冲突未收口（GAP-114，保留）
- 屋面楼梯洞口与出屋面构造（GAP-115，保留）
- 连续斜向梯段板/斜梁与 OBB/SAT 验证能力（GAP-116，保留）
- 梯梁连接板的教学级表达 vs 真实节点设计（GAP-117）
- 结构进阶（节点构造、配筋、内力）、动画进阶（结构动力学）均未做

**Stage 17 已完成并审核通过（三轮修正 `STAGE17-FIX` / `FIX2` / `FIX3`），归档提交 `4360717f89bd3f78b53d1cd1997e74a35774dfa0`，作为 Stage 18 基线；后续见 §39。**

---

## 39. 第十八阶段 · 建筑围护系统、材料与室内空间基础（ARCH-10~12）

### 39.1 正式知识条目
- `experiments/ArchitectureFoundation03/knowledge/ARCH10_DOORS_WINDOWS_CURTAIN_WALL.md`：门的三种类型与平开门的铰链轴/开启方向、门框-门扇-门槛-五金的尺寸关系（框=洞内轮廓、扇≠洞宽）、窗的四种类型与旋转轴差异（平开绕 z / 上悬绕 x 且枢轴在顶边 / 推拉沿轨道）、窗台高即窗下墙高、幕墙三件套（立柱-横梁-面板）与胶缝公式、幕墙必须连接主体结构而非贴表皮、连接件 360 高的双面接触设计、采样扫掠净空判定及其局限
- `experiments/ArchitectureFoundation03/knowledge/ARCH11_BUILDING_MATERIALS_SURFACES.md`：材料 ≠ 颜色的论证、15 种材质/10 个物理类别的矩阵、六个 PBR 参数的物理含义与常见误解（尤其 opacity vs transmission）、几何哈希与全量哈希分离、类型→材质绑定规则与分层件例外、三组分层样板（A-WALL 250 / A-FLOOR 80 / A-CEIL 50）的层序物理含义、剖切只读原则、`M7` 迫使粗糙度拉开梯度的设计意图
- `experiments/ArchitectureFoundation03/knowledge/ARCH12_INTERIOR_SPACES_CONSTRUCTION.md`：层高 ≠ 净高的推导（3900−120−620−20−80=3060）、房间/走廊/门厅/设备井四类空间的围合方式与"走廊为何不封闭"、隔墙到吊顶 vs 到板底的取舍、吊顶设备空腔与主梁避让、地面三层构造的层序意义、家具作为人体尺度标尺、通行拓扑与室内外过渡、踢脚线未建的取舍理由
- `experiments/ArchitectureFoundation03/knowledge/00_CROSS_MODULE_REUSE.md`：三课共用的九项能力清单（未重复造轮子的证据）、接口边界四条规则、坐标对齐三条硬约束、关系表五种 kind 的语义与"禁止用 supported_by 表达挨着"、验证分组归属、综合场景"改一处全套检查响应"的可计算含义、复用带来的五项限制
- `experiments/ArchitectureFoundation03/STAGE18_REPORT.md`：阶段报告（含编号统一过程、三模块逐项、9 条真实缺陷修复记录、范围外表、等级判定、GAP）
- `experiments/ArchitectureFoundation03/README.md`：复现入口与真实结果表

### 39.2 实验资产
- `experiments/ArchitectureFoundation03/`：`config/demo.js`（洞口表/幕墙/室内/材料样板/时间轴，唯一参数真值）；`src/core/model.js`（1731 构件/2092 关系/hash `3ddaa824`/hash_full `990955ee`（STAGE18-FIX 后），`wallSegments()` 切墙 + `buildDoor()`/`buildWindow()` + 幕墙段 + 室内段 + 材料样板段）；`src/materials/library.js`（15 材质/10 类 + `TYPE_MAP` + `LIMITS`）；`src/validation/checks.js`（DW1–DW10 / M1–M8 / IN1–IN8 共 26 项 + `refit()` 变异工具）；`src/scenes/demo_scene.{html,js}`（材质驱动外观、真实物体运动、7 视图预设、`ARCH03.getInfo/probe/probeDoor/setDoorToDeg/setView/seekFrame/snapshot`）；`tests/` 10 个脚本；`tools/` 2 个；`logs/` 9 份真实日志；`renders/`（8 关键帧 + 7 视图 + 240 帧 + 8 s MP4）；`validation/` 8 份 JSON
- 复用（只读未改）：`ArchitectureFoundation01/src/core/{units,grid}.js`、`src/validation/geometry.js`；`ArchitectureFoundation02/src/core/model.js`（作为 `base` 直接调用）
- 新增薄粘合：`tests/browser_harness.mjs`（由 Exp02 复制）、`tests/manifest_negative.mjs`、`tools/check_archives.mjs`

### 39.3 关键结论
1. 模型 1731 构件 / 2092 关系 / 几何 hash `3ddaa824` / 全量 hash `990955ee`；基底 Stage 17 的 1348/1952/`7621a315` 原样未改（`S01` 每轮核对）。新增：`facade_wall` 25（南 F1–F3 参数化分段墙）、`opening` 8、门族 `door_frame/leaf/hardware/threshold` 6/4/4/2、窗族 `window_frame/mullion/sash/glass` 24/5/40/11、幕墙 `curtain_mullion/transom/panel/bracket` 36/96/64/36、室内 `interior_partition/door_frame/ceiling/floor_layer` 6/3/2/6、`furniture` 4、`assembly_layer` 8。
2. **洞口是真空缺**：内核无 CSG，改用"整片墙替换 + 按洞口表切成 pier/spandrel/lintel"。实际移除 7 片基底整片外墙（`WAL-ENV-S1-S/S2-S/S2-N/S3-S/S3-N/S4-N/S5-N`），洞口体积内无任何墙段；`DW2` 用 `Σ墙段+Σ洞口 = (W+2×offset)×层净高` 面积平铺反证（总面积由参数推导，非由墙段包围盒推导——这是本轮修掉的一个会让负向测试失效的坑）。
3. **幕墙连接不是贴表皮**：北立面 F2–F5 去墙后立柱在 y 18700…18800；连接件 `curtain_bracket` 150×100×**360** 同时与楼板边（y=18600，18000 mm²）和立柱背面（y=18700，18000 mm²）面积接触，并桥接上下层立柱 120 缺口；`DW8` 用面积阈值 5000 mm²，36 个连接件最小实测 18000 mm²。
4. 门窗运动学：门绕 z 竖轴 90°、平开窗绕 z 60°、上悬窗绕 x（枢轴扇顶边）45°、推拉窗沿 x 平移 520（两扇 y 错开 40 分占双轨）。净空用绝对跨度等分采样扫掠（±5°）+ 2D SAT。STAGE18-FIX：双扇门左右外框各一铰链、自由边中间会合、两扇反向旋转；`swing` 经 `to_deg=door_deg×dirX×(in?+1:−1)` 真正驱动方向；室内门外开由走廊空间关系推导（见 §39.7）。
5. 材料与几何分离：几何 `hash` 排除全部材质字段，另存 `hash_full`；绑定由类型→材质推导，仅分层件用 `attrs.material` 覆盖；三组样板 A-WALL 250（砖 200+岩棉 38+涂料 12）、A-FLOOR 80（面层 20+找平 30+垫层 30）、A-CEIL 50。
6. 室内：F2 东南角会议室 2350×3600（x 14300–16650 / y 900–4500），四道 120 厚隔墙，`P-E` 上开 900×2100 室内门通走廊；净高 **3060**（3900−120−620−20−80），空腔 620 容纳 600 深主梁；家具 4 件落在完成面 3980。
7. 检查 **26/26**（DW 10 / M 8 / IN 8；STAGE18-FIX 新增 DW10），每一项都是几何或参数判定。Node **50/50**（含 `S01–S08` 基线 8 项、ARCH-10 正向 5 项、负向 `N1–N7`+`N20` 8 项、门方向正向 `D01–D04` 4 项 + 负向 `N21–N26` 6 项、ARCH-11 正向 3 + 负向 5、ARCH-12 正向 5 + 负向 6）。浏览器 **20/20**（含 Δrot_y 1.571 rad、Δrot_x 0.785 rad、Δx 0.520 m、幕墙 Δz −0.900 m、材料层距 0.119→0.379 m、全帧扫描 4 类构件位移，及门专项 B15–B20：双扇反向旋转、枢轴固定、自由边张开、外门内开进 +Y/反转进 −Y、室内门进走廊）。渲染清单负向 **5/5** 识别。
8. 参数变体：幕墙 `cols=6` 后仍全绿（面板数按公式变）、吊顶空腔 720 后净高 2960 且 `IN` 组仍全绿——证明分格与净高是推导值不是常量。
9. 样片（STAGE18-FIX 重渲）：1280×720 / 30 fps / 240 帧 / **8.000 s** / H.264 / **1,383,301 B** / sha256 `3d10e5a3ed9e78254f8dde8efb5e44f632441e2911d25982df886965fa7cf75b`；时间轴以物体运动为主（门 10–70、平开窗 60–110、上悬窗 100–150、幕墙拆解 140–190、材料层展开 180–225），相机运动独立，不以镜头平移冒充物体运动。
10. **ARCH 编号统一（GAP-114 处理）**：路线图 B 组 ARCH-05～09 只保留 Stage 17 实际执行的定义，新增 §3.1 编号历史；新增 F 组登记 **ARCH-17 地基与基础工程 / ARCH-18 地下结构、防水与回填 / ARCH-19 楼盖体系与楼板类型**（必修，不得删除）；进度看板 ARCH 总数 16→19，已完成 12、未完成 7。

### 39.4 检索词
门窗洞口 · 真空调 vs 贴片 · 洞口表 · pier/spandrel/lintel · 门框门扇门槛五金 · 铰链轴与开启方向 · 开启净空扫掠 · 平开窗上悬窗推拉窗固定窗 · 中梃 · 窗台即窗下墙 · 幕墙立柱横梁面板 · 玻璃分格与胶缝 · 幕墙连接件 · 双面面积接触 · 材质不靠颜色 · PBR 参数 · transmission vs opacity · 几何材质分离 · 双哈希 · 分层构造 · A-WALL/A-FLOOR/A-CEIL · 剖切只读 · 净高推导 · 吊顶设备空腔 · 地面层序 · 人体尺度家具 · 综合场景 · 8 s 竖向围护样片 · ARCH-17/18/19 编号迁移

### 39.5 调用说明
1. 验证：`cd experiments/ArchitectureFoundation03` → `node tools/run_with_log.mjs --log=logs/node_tests.log --node=tests/run_node_tests.js`（50）→ `--node=tests/run_browser_qa.mjs`（20）→ `--node=tests/capture_scene.mjs --views` → `--node=tests/capture_scene.mjs --frames` → `--node=tests/encode_video.mjs` → `--node=tests/write_render_manifest.mjs` → `--node=tests/manifest_negative.mjs`。
2. 改洞口/分格/室内尺寸只改 `config/demo.js`；墙段、框、扇、面板数量与检查期望值全部派生，禁止在 `src/` 内写死。改完必须重跑 Node 全量 + 浏览器 QA + 关键帧/240 帧/编码/清单，否则清单负向测试会因指向旧哈希而红。
3. 场景是 Z-up 模型进 Y-up 场景，换轴在 `box()` 内完成，**不要**对根节点做 `rotation.x`。
4. 材质由 `src/materials/library.js` 单一真值驱动外观，场景内不得硬编码颜色；分层件用 `attrs.material` 覆盖是唯一允许的实例级绑定点。
5. 参数为教学假设，不来自规范条文；不得表述为"符合规范"。转角幕墙、推拉门、踢脚线、设备层实体、疏散与声光热环境均未做。
6. GAP：新增 **GAP-118~122**（AABB 无布尔挖洞 / 围护整片替换非构件级口缺 / 材质仅视觉参数 / 幕墙连接教学级 / 开启净空采样扫掠）。GAP-114 编号已统一但**保持 OPEN**（待 ARCH-17~19 真正完成），GAP-115、GAP-116、GAP-117 **全部保留未关闭**。建筑域已完成 12/16（+3 追加必修），仍为未完成态。
7. 提交 SHA 见 §39.6 与 §39.8；基于 Stage 17 审核通过提交 `4360717`，未改 `main`、未合并、**未启动 Stage 19**，状态为**正式通过 / 已归档**（2026-12-15）。

### 39.6 提交与保护
- 分支 `learning/architecture-foundation-03`（基于 `4360717`），`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未变。
- 代码与证据提交 `332596f`（源码 / 测试 / 工具 / 验证 JSON / 渲染 / 日志 / .gitignore）；文档提交 `0f271abcb5f8c80b1ab82f0766f1859bd475ddff`（知识文档 + 跨模块复用 + README + STAGE18_REPORT + 本索引与总览更新；STAGE18-FIX 前远程实际文档提交，原误记为 `4475632`）。
- Stage 16 归档 `412e078`、Stage 17 成果 `4360717` 零改动：`tools/check_archives.mjs` 实跑 `protected_violations=0`、5 张图纸逐个 SHA256 `unchanged`；`S01` 每轮核对基底 hash/构件/关系/检查。

### 39.7 STAGE18-FIX（门扇铰链 / 双扇构造 / 内外开方向定点修正）
- 基线 = 本分支 HEAD `0f271ab`（原文档提交 SHA 由误记 `4475632` 更正为 `0f271abcb5f8c80b1ab82f0766f1859bd475ddff`）；未改 main / Stage16 / Stage17，未重建项目、未删知识文档/测试/GAP。
- 修正：`buildDoor()` 双扇左右外框各一铰链、自由边中间会合、把手贴自由边、两扇独立 `hingeSide/pivot/to_deg`（门厅左 +90°@x=17563 / 右 −90°@x=19237，中缝 3 mm）；外门 `swing` 经 `to_deg=door_deg×dirX×(in?+1:−1)` 真正驱动，`dirX=(hinge==='x0'?+1:−1)`，兼容左右铰链/单双扇；室内门 `D-INT`（hinge y1、swing out）按走廊空间关系得 +90°，自由边 x 16690→17484 进走廊而非会议室。动画驱动本就读取 `to_deg`，新增 `probeDoor()/setDoorToDeg()` 供浏览器按世界坐标验证。
- 新增 `DW10`（用 `rotPt(to_deg)` 算自由边落点判方向，非读 `swing` 字符串）+ 正向 `D01–D04` + 负向 `N21–N26`（铰链移中缝 / 把手错边 / 外门旋向反转 / 室内门反转 / 枢轴偏移 / 双扇旋向反转）；浏览器新增 `B15–B20`（双扇反向、枢轴固定、自由边张开、内开进 +Y/反转进 −Y、室内门进走廊）。
- 复测：hash `0fb2179d`→**`3ddaa824`**（hash_full `64175b9d`→`990955ee`），构件/关系 1731/2092 不变；检查 25→**26**、Node 40→**50**、浏览器 14→**20**。
- 文档：横梁数量统一为每层 3 道（底/窗台/顶），路线图 ARCH-19 移除"自身"循环前置；GAP-118~122 **全部保持 OPEN**，真实性等级未提升（不达 PHYSICS/ENGINEERING_VALIDATED）。
- 本轮修正提交 `7d981448293c657a57d9683976448770600bde06`（源码/测试/文档/重渲/日志），其后仅有一次 SHA 回填文档提交；前文 `332596f` / `0f271abcb5f8c80b1ab82f0766f1859bd475ddff` 为修正前历史提交，保持不变。GAP-118~122 保持 OPEN；此后 STAGE18-DOC-FINAL 完成文档数字同步（提交 `9ee97d5ad4bf302b61ccaa45ec09618162c48e83`），状态见 §39.8。

### 39.8 STAGE18-ARCHIVE：Stage 18 正式通过 / 已归档（2026-12-15）

- **状态**：`正式通过 / 已归档`。学习范围：ARCH-10 门窗与幕墙、ARCH-11 建筑材料、表面与材质表达、ARCH-12 室内空间与内部构造。归档只更新文档状态，不触碰源码、模型参数、测试逻辑或渲染产物。
- **归档数据**：1731 构件 / 2092 关系 / 几何 hash `3ddaa824`（hash_full `990955ee`）；结构检查 **26/26**（DW10+M8+IN8）、Node **50/50**、浏览器 **20/20**、渲染清单负向 **5/5**；8 s 样片 sha256 `3d10e5a3ed9e78254f8dde8efb5e44f632441e2911d25982df886965fa7cf75b`。
- **真实性等级**：仍为 **STRUCTURE_VALIDATED**（仅几何/运动学/局部支承链层面的证据），未提升，未达到且不得宣称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。本阶段不构成建筑工程设计认证。
- **未闭环项**：GAP-114～122 全部保持各自原有 OPEN 状态；ARCH-13～16 与 ARCH-17～19 仍未完成，不因 Stage 18 通过而关闭任何 GAP，也不提前启动 Stage 19。
- **保护核对**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage 16 `412e078`、Stage 17 `4360717` 归档未修改，`tools/check_archives.mjs` 实测 `protected_violations=0`、5 张图纸 SHA256 `unchanged`。本轮归档提交 SHA 以推送后的分支 HEAD 为准，不预写未产生 SHA。

---

## 40. 第十九阶段 · 建筑群体、场地布局、施工过程与程序化场景（ARCH-13~16）

> Stage 18 归档时“不提前启动 Stage 19”的记录保持不变；Stage 19 是归档后用户另行下达的任务，基线 `f6439506fd79092f9ef8a873c89a5ae183c119fd`。当前状态：**正式通过 / 已归档**（正式审核通过 2026-12-16；技术基线 `62d2b94350a7bf7e12034cc09b28c50d7d0bb857`）。ARCH-17~19 仍未开始，未启动 Stage20。

### 40.1 正式知识条目
- `experiments/ArchitectureFoundation04/knowledge/ARCH13_SITE_LAYOUT_BUILDING_GROUP.md`：红线/控制线/退界、两台地与 1:12 坡道、环路与出入口接路、广场绿地、A/B/C 建筑群布局、边界轮廓渲染口径；STAGE19-FIX 增补整栋 90° 统一变换与真实倾斜坡面几何
- `experiments/ArchitectureFoundation04/knowledge/ARCH14_CONSTRUCTION_PROCESS_STATE_MACHINE.md`：P0–P5 六阶段、类型级依赖链、临设标记、吊装三要素、塔吊回转、时间窗与真实物体运动；STAGE19-FIX 增补 bbox 推导安装中心、柱底/梁端支承校验与 P3 逐层时间轴
- `experiments/ArchitectureFoundation04/knowledge/ARCH15_URBAN_BLOCK_SCALE.md`：4 地块、3 体量模块、12 栋街区体量、A/B/C 分布、冲突时地块内沿 y 搜索避让；STAGE19-FIX 增补按 module 分组的 InstancedMesh、三档 LOD 与 12/100/500 浏览器实测基线
- `experiments/ArchitectureFoundation04/knowledge/ARCH16_PROCEDURAL_GENERATION_CAMERA.md`：轴网/楼层/截面生成器、506/320 模型身份、双哈希、6 视图与相机路径、物体运动与相机运动分离、PG 组与负向证据；STAGE19-FIX 补齐相机 f160 完整关键帧并新增 PG9/PG10
- `experiments/ArchitectureFoundation04/knowledge/00_CROSS_MODULE_REUSE.md`：四课共用底座、接口边界、坐标与渲染层序硬约束、分组归属与复用限制
- `experiments/ArchitectureFoundation04/STAGE19_REPORT.md`：阶段报告（含 STAGE19-FIX 七项修正前后对照、旋转/吊装/逐层/坡面/实例化的数值证据、负向证据、等级判定、GAP 与范围外）
- `experiments/ArchitectureFoundation04/README.md`：复现入口与结果表

### 40.2 实验资产
- `experiments/ArchitectureFoundation04/`：`config/demo.js`（唯一参数真值）；`src/core/model.js`（506 构件 / 320 关系 / hash `e92ecf33` / hash_full `915f7ac2`）；`src/validation/checks.js`（SP/CS/UB/PG 共 37 项 + `refit()`）；`src/scenes/demo_scene.{html,js}`（逐层显隐、物体运动、相机路径、InstancedMesh/LOD、6 视图）；`tests/` 9 个脚本（含 `run_fix_tests.js`、`run_hash_tests.js`）；`validation/` 11 份 JSON + `_baseline_fix/` / `_baseline_final/` 修正前源码；`renders/`（8 关键帧 + 6 视图 + 240 帧 + 8 s MP4）；`logs/final_run_STAGE19-FINAL-FIX.log` 最终真实执行日志，`logs/README.md` 标注历史日志口径。
- 复用（未改）：`ArchitectureFoundation01/src/core/units.js` 的单位、容差与哈希；Stage16–18 的对象 schema、关系表达、CDP 渲染链与负向测试范式。
- 新增薄粘合：`tests/browser_harness.mjs` 适配 Stage19 端口/profile；`tests/write_render_manifest.mjs` 把视图期望改为 6 张。

### 40.3 关键结论
1. 模型 **506 构件 / 320 关系 / 几何 hash `e92ecf33` / 全量 hash `915f7ac2`**（FIX 后 P3 逐层步骤参与全量哈希）；构件分组：场地 17、结构 417、围护 39、室内 9、街区 16、临设 8。关系：`gate_to_road` 2、`column_on_foundation` 42、`beam_end_on_column` 198、`slab_on_beam` 66、`building_on_parcel` 12。
2. 场地：180000×140000 教学红线，控制线内缩 12000，两台地高差 600；坡道为 4 顶点/2 三角形倾斜面，水平投影 7200、高差 600、宽 3000，坡比 1:12 仅教学假设。布局 C 配楼 90° 旋转后 footprint 12×18 m，基础/柱/梁/板/围护/屋面全部同源变换。
3. 施工：P0–P5 六阶段覆盖 0–240 帧；P3 内部按真实依赖生成 36 个逐层步骤（柱→主梁→次梁→板），可双向确定性重放。浏览器实测可见构件 `23→26→69→241→482→494` 单调增加。
4. 运动：吊装柱世界位移 18.54 m，安装目标由 bbox 推导（柱底 gap=0、梁端 gap=0，容差 50 mm）；塔吊 Δrot_y 1.571 rad、吊臂端点位移 16.97 m；相机四关键帧有效，独立位移 74.7 m，f159→f161 局部仅 1.86 m。物体运动与相机运动分别探测。
5. 街区：4 地块 × 3 模块 = 12 栋 box-only 体量；三种分布坐标真实不同；渲染层用 3 组 `InstancedMesh`（12 实例，ID 全映射）+ 三档 LOD。权威数据 `experiments/ArchitectureFoundation04/validation/performance_results.json`（B23 最终数据，每组 12 次，HeadlessChrome/158）：12/100/500 实测 draw calls Mesh 12/100/500 → Instanced 1/1/1；avg 帧耗时 Mesh 0.283/0.492/1.825 ms → Instanced 0.242/0.242/0.258 ms；p50 0.1/0.3/1.7→0/0/0 ms、p95 2.6/2.7/4.2→2.5/2.7/2.9 ms，geometries 421、textures 0、userAgent 均以原始 JSON 为准；GPU 显存不可测，`gpu_memory_bytes=null`，不编造。
6. 检查 **37/37**（SP 9 / CS 10 / UB 8 / PG 10）；Node **37/37**（11 正向 + 26 负向）；FIX 专项 **22/22**（20 项负向）；hash 专项 **5/5**（4 项篡改负向 + 确定性/几何敏感性）；浏览器 **23/23**（B01–B23）；渲染清单负向 **5/5**。
7. 样片：1280×720 / 30 fps / 240 帧 / **8.000 s** / H.264 / **1,078,466 B** / sha256 `7e5fb5aac1ca810fca10ea9cdf2f6fee7e3f3d9b55e15b3327a2214e90152c71`。
8. 真实修复：先修出入口接路、广场压楼、吊装 ID、街区重叠、阶段覆盖、依赖顺序、相机 target、红线实体板、吊臂不可读、清单视图数、参数克隆污染；STAGE19-FIX 再修整栋旋转、安装中心、逐层施工、真实坡面、Instancing/LOD/性能、相机 f160 与证据链版本绑定；STAGE19-FINAL-FIX 补齐 full hash 12 类字段覆盖（4 类篡改可检出）、统一性能数据原始源、区分历史与最终日志，均附负向检出证据。
9. **GAP-114～122 全部保持 OPEN**；ARCH-17/18/19 仍未开始。真实性等级保持 `STRUCTURE_VALIDATED`，未达到 PHYSICS/ENGINEERING_VALIDATED。

### 40.4 检索词
场地红线 · 建筑控制线 · 退界 · 台地与坡道 · 道路接出入口 · 建筑群布局 A/B/C · 施工阶段状态机 P0–P5 · 构件依赖链 · 临时设施 · 吊装三要素 · 塔吊回转 · 街区地块 · 高度分布 · box-only LOD · 程序化轴网 · 楼层驱动 · 双哈希 · 物体运动与相机运动分离 · 6 视图 · 8 s 群体施工样片 · ARCH-13~16

### 40.5 调用说明
1. 复现：`node tests/run_node_tests.js` → `node tests/run_fix_tests.js` → `node tests/run_hash_tests.js` → `node tests/run_browser_qa.mjs` → `node tests/capture_scene.mjs` → `node tests/capture_scene.mjs --frames` → `node tests/write_render_manifest.mjs` → `node tests/manifest_negative.mjs`（在 `experiments/ArchitectureFoundation04/` 下执行；`encode_video.mjs` 仅在几何/渲染内容变化时重编码）。`node tests/check_doc_consistency.mjs`（文档↔JSON 一致性 13 项）。最终同源运行记录见 `logs/final_run_STAGE19-FINAL-FIX.log`；`browser_qa.final*.log` 等只到 B14 的记录是历史测试，不得当最终 23/23。
2. 改场地、建筑、街区、施工或镜头参数只改 `config/demo.js`；构件、关系、哈希、检查与渲染清单随之派生。改完必须重跑全量验证与重渲，不能用旧帧配新模型。
3. 红线/控制线必须保持轮廓渲染；贴地要素必须保持层序偏移；塔吊臂必须保持可见子构件；坡道必须是倾斜网格而非水平盒；旋转建筑所有构件必须走同一变换；吊装路径点必须是构件中心。浏览器 `B15`/`B16`/`B19`/`B20`/`B21` 与 `SP9`/`PG10`/`CS9`/`CS10` 是防回归证据。
4. 参数为教学假设，不得表述为符合规划、消防、日照、施工组织或工程规范。未做 ARCH-17 地基基础、ARCH-18 地下结构防水回填、ARCH-19 楼盖板型。
5. 状态为**正式通过 / 已归档**（2026-12-16 正式审核通过，技术基线 `62d2b94350a7bf7e12034cc09b28c50d7d0bb857`）；未启动 ARCH-17～19 或下一阶段。原代码与证据提交 `eeffa76d00105887c6b5d469dd7318ab6f0cc381`；后续提交见 §40.6。

### 40.6 提交与保护
- 分支 `learning/architecture-foundation-04`，基线 `f643950`；`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未变。
- Stage 16 `412e078`、Stage 17 `4360717`、Stage 18 `7a80633` / `f643950` 未修改；所有新文件限于 Stage19 实验目录与总览文档。
- 代码与证据提交 `eeffa76d00105887c6b5d469dd7318ab6f0cc381`（72 文件，5648 行新增；源码 / 测试 / 知识文档 / 验证 JSON / 渲染 / 日志 / 总览文档）。
- STAGE19-FIX 修正提交：`810faa208bb386a79c6b5e0edb8d62a2f677bba8`（46 文件；FIX-01～07，全量重验与重渲）；SHA 回填提交 `8cc7336ec9864eb2c3f0cfeabeeeba9aec98d6ef`。
- STAGE19-FINAL-FIX 修正提交：`990089f8ca2f634c754fb5d3a93ed21379cb9b36`（23 文件；FIX-08～10，全量 hash 覆盖、性能数据一致性、日志口径；`main` 与 Stage16～18 不动）；其后 SHA 回填提交 `a6237d9ecc4a021493b3084d7e81d0da8e097dfd`。
- STAGE19-DOC-FINAL：`3b24e15c25747cbc6927977882d9d586c96b4f5f` + 回填 `f1dee15de99eb76482317264951d7864333eb112`；STAGE19-ROADMAP-FINAL：`62d2b94350a7bf7e12034cc09b28c50d7d0bb857`（路线图进度表同步、文档检查 11 项）。
- **STAGE19-ARCHIVE 归档技术基线**：`62d2b94350a7bf7e12034cc09b28c50d7d0bb857`（2026-12-16 正式审核通过；归档前最终技术状态，不是归档提交）。
- **STAGE19-ARCHIVE 正式归档提交**：`e5c6bd3b3d6ed52d50863dea4b05b19b95221f4e`（只同步状态文档与一致性检查，不改模型/参数/测试/性能 JSON/视频/GAP/等级）。
- **STAGE19-ARCHIVE SHA 回填提交**：`d5b973f95d10b06f7666f642d801249b052deb66`（只回填 CHANGELOG 归档提交 SHA；本轮元数据补齐前的分支 HEAD）。

---

## 41. 第二十阶段 · 地基与基础工程（ARCH-17）

> 分支 `learning/architecture-foundation-05`，基线 `6ad12469b32d41e232a84ddeedd12927d3ed9de4`（Stage 19 归档后的 `learning/architecture-foundation-04`）；实验目录 `experiments/ArchitectureFoundation05/`。当前状态：**正式通过 / 已归档**（正式审核通过 2026-12-16；技术审核 HEAD `c80ea1550af4c1b0766489ad9af5dd8b48e7b291`、FIX-01 修正提交 `822ea6216e4f46df9a257a0ead3bd45958c65643`、归档提交 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`；ARCH-18、ARCH-19 仍各自独立“未开始”，未合并且未删减）。任务书要求“先理解真实构造，再建模”；本阶段是建筑基础课程与可复用资产，不是工程设计。

### 41.1 课程与正式知识条目
- **八课文档**（`experiments/ArchitectureFoundation05/lessons/`）：
  - `ARCH-17-01-foundation-overview.md`：地基/基础定义与区别、上部结构—基础—地基关系与传力路径、持力层/基础底面/埋深/场地标高与地下空间关系。
  - `ARCH-17-02-shallow-foundations.md`：独立、条形、联合、筏板、箱形五类浅基础 + 基础梁；每类记录结构组成、几何形态、与柱墙连接、与地基接触、典型布置、适用条件与常见错误。
  - `ARCH-17-03-deep-foundations-piles.md`：预制桩/灌注桩、单桩/群桩/桩承台、桩—承台连接、桩径/桩长/桩距/嵌入、桩与地层关系；明确指出承台垫层未单独建模（GAP-129）。
  - `ARCH-17-04-soil-strata-groundwater.md`：五层土分层（回填土/持力层粉质黏土/软弱下卧层/持力层砂/风化岩）、地下水位、基坑边界、土体剖切/透明分层、土层与基础类型关系；土层颜色/厚度标为视觉假设。
  - `ARCH-17-05-foundation-details-rebar.md`：垫层、基础底板、基础梁、柱插筋、钢筋网抽样、保护层、模板、预埋件概念与基础构造爆炸图；钢筋参数均为教学示意。
  - `ARCH-17-06-foundation-construction.md`：独立基础/筏板/桩基三套 10 阶段流程、对象级变化（土体移除、钢筋/模板出现、混凝土浇筑、回填）、施工前后对比与工艺差异。
  - `ARCH-17-07-foundation-superstructure.md`：多层框架+独立基础、剪力墙+筏板、桩基础+承台的连接检查、分解动画与连续剖切（A 基础上部梁每层 17 根 ×3=51）。
  - `ARCH-17-08-procedural-foundation-system.md`：配置/生成/检查/场景/视频全链路的可复现说明、API、常见错误与能力边界。
  - `GLOSSARY.md`：地基基础术语表（30+ 条，含模型对应关系）。
- **三类正式知识沉淀**（`experiments/ArchitectureFoundation05/knowledge/`）：
  - `KNOWLEDGE_ARCH17_FOUNDATION_SYSTEMS.md`（A 领域专业知识：分类与原理、构造与连接、施工、常见错误、工程边界、概念资料线索）。
  - `PROCEDURAL_FOUNDATION_MODELING.md`（B 三维建模与程序化表达：唯一参数源、坐标映射、生成器、土层/钢筋/模板、施工状态机、Three.js/React/Blender/Remotion 链路、复用规则）。
  - `VALIDATION_AND_AUTHENTICITY.md`（C 真实性与质量验证：等级判定、50 项检查矩阵、负向/哈希/浏览器/Blender/视频证据、未验证事项与 GAP）。
- **报告与入口**：`experiments/ArchitectureFoundation05/README.md`、`STAGE17_REPORT.md`、`logs/README.md`、`logs/final_run_ARCH17.log`。

### 41.2 模型、场景与资产
- **唯一参数源**：`config/foundation.js`（尺寸/柱网/墙线/土层/水位/钢筋/模板/时间轴/视角；含 `validateParams`）。
- **五类综合场景**（同一模型、同一套 50 项检查）：

| 场景 | 内容 | 构件/关系 | 几何哈希 / 全量哈希 | z 范围 (mm) |
|---|---|---|---|---|
| A | 多层框架 + 独立基础（12 柱 + 12 独立基础 + 17 基础梁 + 3 层梁板 + 10 阶段施工） | 420 / 523 | `05b7b95d` / `6206fecc` | -1700 ~ 10800 |
| B | 剪力墙 + 筏板基础（26000×17000×800） | 63 / 50 | `4dbe12d9` / `104d9080` | -1900 ~ 9900 |
| C | 框架 + 桩基础 + 多桩承台（4 承台 × 4 桩） | 261 / 311 | `8b5ced93` / `0c7e11ee` | -22000 ~ 6200 |
| D | 地层剖面 + 基坑 + 地下基础（18 土层段/4 水位段） | 144 / 138 | `e12c072a` / `7313f3ed` | -22000 ~ 1200 |
| TYPES | 浅基础与桩基础对比（6 站） | 208 / 234 | `a9725a3d` / `8cf2cb03` | -22000 ~ 1400 |

- **关键概念参数（均为教学假设）**：独立基础 3200×3200×350 + 2200×2200×350，垫层 100mm 外伸 100；条基 1000×400；联合基础 5200×3000×600；筏板 800 厚、3 道墙线；箱形 6000×4000×2500（空腔）；桩 d=500、L=16000、桩距 1800（3.6d）、嵌入承台 100、承台 3400×3400×1000；5 层土至 -22000；地下水位 -2000；保护层 40、名义筋 16mm、视觉加粗 60mm、模板厚 40/间隙 30；360 帧 @30fps。
- **资产**：`assets/foundation_library.blend`（7,777,289 B）、`assets/foundation_library.glb`（1,671,212 B）、`assets/model_dump.json`；Blender 4.5.10 LTS 内 1096 对象、28/28 检查。
- **图纸**：`drawings/` 6 张 SVG（`overview_upper_foundation_soil`、`shallow_foundation_types`、`pile_cap_detail`、`rebar_cover_section`、`soil_strata_groundwater`、`construction_timeline`）。
- **场景/面板**：`src/scenes/{index.html,scene.js,control_panel.bundle.js}`（Three.js r160、双裁剪平面、D 水平下扫、爆炸、7 视角、高亮、`window.ARCH17`）；`src/ui/FoundationPanel.tsx`（React+TS，strict 通过）。
- **视频**：`renders/ARCH17_foundation_lesson.mp4`（Remotion 4 `FoundationLesson`，360 张 WebGL 逐帧底片 + TSX 字幕叠层），H.264 / 1280×720 / 30 fps / 360 帧 / **12.000 s** / 1,926,504 B / sha256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`；无音轨；章节 CH-A 0–108 / CH-B 108–184 / CH-C 184–252 / CH-D 252–308 / CH-T 308–360。对象状态变化由 `src/core/simulation.js` 驱动（开挖收缩消失、垫层/基础/承台底锚长高、钢筋按序揭示、模板滑入/拆出、桩与上部结构落位、回填从底增长、爆炸真实位移）。

### 41.3 验证结果（全部来自最终重跑，结果 JSON 为权威源）
| 检查 | 结果 | 文件 |
|---|---|---|
| 模型结构检查（OV5/SH8/DP7/SG6/RB6/CS6/SS6/PG6） | 5 场景各 50/50，共 **250/250** | `validation/model_structure_checks.json` |
| Node 测试 | **56/56**（50 项结构检查 + N01–N06 配置/模拟/确定性） | `validation/node_test_results.json` |
| 负向测试 | **38/38**（NEG-01～NEG-38，每项真实变异并断言目标检查失败） | `validation/negative_test_results.json` |
| 哈希/确定性 | **9/9**（H01–H09；schema `arch17-full-v1`；attrs 纳入全量哈希） | `validation/hash_test_results.json` |
| 浏览器 QA | **29/29**（B01–B17；五场景 hash/Mesh/像素/施工状态/面板交互/视角/无页面错误） | `validation/browser_qa_report.json`、`browser_construction_samples.json` |
| 截图/关键帧 | **23/23**（8 视图 + 15 关键帧，nonBg>0.05、glError=0） | `validation/scene_screenshots.json`、`renders/views/`、`renders/keyframes/` |
| Blender 几何检查 | **28/28**（1096 对象；数量/尺寸≤2mm/命名/关系端点/竖向范围；BLEND+GLB） | `validation/blender_geometry_report.json` |
| 渲染底片 | 360 帧 JPEG 1280×720 q82，28,572,399 B，49.2 s，五章 hash 绑定 | `validation/plate_render_report.json` |
| 视频检查 | **6/6**（H.264 1280×720 30fps 360 帧 12.000 s；6 解码帧互异；无 ≥0.5 s 冻结；hash 绑定） | `validation/video_render_report.json` |
| 渲染清单 | 通过（关键文件 SHA256、图纸、23 截图、模型与验证汇总） | `validation/render_manifest.json` |
| 最终一致性审计 | **27/27**（当前模型 hash、浏览器 vs Node、视频 SHA、清单、文档与日志交叉核对） | `validation/final_audit.json` |

- 关键真实修复：浏览器配置全局补齐；`fullHashPayload` 增补 `attrs`；SH8/RB5/CS4/PG3 改用当前场景模型；DP6 改取最深 bearing 层顶面；`helpers.js` 变异后重算哈希；Three.js `BoxGeometry(sx, sz, sy)` 轴映射修正（水平楼板不再显示为竖墙）；B06/B08/B10 证据与断言修正；Blender 关系端点接受土层 key/空间 id。最终轮另记录一次 Blender 参数 flag 写法错误并更正。
- 复现与命令见 `STAGE17_REPORT.md` §14 与 `README.md` §2。

### 41.4 真实性等级、GAP 与保护
- **真实性等级：STRUCTURE_VALIDATED**（同时满足 GEOMETRY_VALIDATED）；**未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED**。依据：几何尺寸、分类、传力链、空间对齐、土层/水位、钢筋/保护层、施工阶段顺序与状态变化、确定性哈希均通过自动与可视化检查；但无地勘、材料强度/本构、荷载组合与任何承载力/沉降/抗浮/渗流/支护/结构计算或规范符合性结论。几何正确 ≠ 地基承载力满足。
- **新增 GAP（全部 OPEN，已登记 `GAPS.md`）**：GAP-123 参数教学假设无勘察设计依据；GAP-124 未做工程计算与规范符合性；GAP-125 钢筋抽样示意；GAP-126 桩为直桩几何示意；GAP-127 剖切/土体近似；GAP-128 施工阶段未建模工期/机械/支护/降水/安全；GAP-129 承台垫层与桩头细部未单独建模。
- **ARCH-18 / ARCH-19**：仍为独立的“未开始”必修课程，未合并、未删减；GAP-114 保持 OPEN。
- **保护**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage 16～19 归档提交与 ARCH-01～16 实验目录未修改；用户未跟踪的 `.miora` 文件未提交；分支 `learning/architecture-foundation-05` 的提交/推送与 HEAD 见 §41.5 与 `STAGE17_REPORT.md` §15。

### 41.5 提交与调用
- 当前分支 `learning/architecture-foundation-05`；基线与提交链、推送结果见 `STAGE17_REPORT.md` §15 与 §18；技术审核 HEAD `c80ea1550af4c1b0766489ad9af5dd8b48e7b291`、FIX-01 修正提交 `822ea6216e4f46df9a257a0ead3bd45958c65643`、归档提交 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`（SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准；本索引不预写未产生的 SHA）。
- 复现入口：`experiments/ArchitectureFoundation05/README.md` §2；最终同源运行记录 `logs/final_run_ARCH17.log`；分项历史与最终日志口径见 `logs/README.md`。
- 调用规则：改尺寸/土层/水位/钢筋/阶段只改 `config/foundation.js` 并重跑全部测试与重渲；新增检查须在 `tests/run_negative_tests.js` 同步加入可失败的变异用例；任何视觉简化必须保留 `teaching_assumption` / `visual_only` / `teaching_only` 标记并登记 GAP；不得用旧视频/旧截图配新模型。
- 检索词：地基与基础 · 独立基础 · 条形基础 · 联合基础 · 筏板基础 · 箱形基础 · 基础梁 · 桩基础 · 预制桩 · 灌注桩 · 群桩 · 桩承台 · 桩顶嵌入 · 持力层 · 软弱下卧层 · 地下水位 · 基坑 · 混凝土垫层 · 保护层 · 柱插筋 · 模板 · 回填 · 验槽 · 施工阶段状态机 · 爆炸视图 · 连续剖切 · 双哈希 `arch17-full-v1` · ARCH-17-01～08 · 12 s 地基基础教学短片

---

## 42. 第二十一阶段 · 地下结构、防水与回填（ARCH-18）

> 分支 `learning/architecture-foundation-06`；基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`（远程 `learning/architecture-foundation-05` 归档后 HEAD）；实验目录 `experiments/ArchitectureFoundation06/`。当前状态：**正式通过 / 已归档**（正式审核通过日期 2026-12-16；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；ARCH-18-FIX-01 `64e9277d478a1a0cd9969d5d9283e571d2a59802`、ARCH-18-FIX-02 `5312c5660e99a9365a25e7458a92286ac9a7736a`、ARCH-18-FIX-02-CLOSEOUT `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`，SHA 回填提交为分支最终 HEAD）。ARCH-19 楼盖体系与楼板类型仍为独立“未开始”必修课程，完整定义保留，未合并、未删减；建筑基础体系总课程数仍为 19（16 原定 + 3 追加），已完成并归档 18 门（ARCH-01～18），未完成 1 门（ARCH-19）。真实性等级保持 **STRUCTURE_VALIDATED**；GAP-123～148 全部保持 OPEN。统一接口见该目录 `CONVENTIONS.md`。

### 42.1 课程与正式知识条目
- **八课文档**（`experiments/ArchitectureFoundation06/lessons/`）：`ARCH-18-01-underground-space-basics`（地下空间与地坪/首层/基础关系、平面剖面、出入口）、`02-basement-structure`（底板/外墙/内墙/柱梁/顶板与上部结构）、`03-wall-slab-roof-construction`（分层构造与交接）、`04-waterproofing-system`（WP_A 外贴卷材 / WP_B 涂料+结构自防水、内外防水、保护层与连续性）、`05-joints-penetrations`（施工缝/后浇带/止水钢板/止水带/穿墙套管）、`06-excavation-groundwater-backfill`（基坑/水位/肥槽/分层回填/覆土）、`07-construction-stages`（S00～S09 阶段状态机与互斥）、`08-procedural-modeling-validation`（参数化综合场景与验证）；`GLOSSARY.md` 术语表。
- **五类正式知识**（`knowledge/`）：`KNOWLEDGE_UNDERGROUND_STRUCTURE.md`、`KNOWLEDGE_WATERPROOF_SYSTEMS_AND_NODES.md`、`KNOWLEDGE_CONSTRUCTION_SEQUENCE.md`、`KNOWLEDGE_PROCEDURAL_BASEMENT_MODELING.md`、`KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md`。每份均含学习目标、关键概念、真实构造逻辑、三维建模方法、常见错误、验证方法、可复用资产与未解决问题。
- **报告与入口**：`experiments/ArchitectureFoundation06/README.md`、`STAGE18_REPORT.md`、`CONVENTIONS.md`、`logs/final_run_ARCH18.log`。

### 42.2 模型、场景与资产
- **唯一参数源**：`config/basement.js`；场地 60000×44000 mm，地下室 36000×24000 mm，默认 1 层（支持 1~2 层）；底板顶 -5200 / 底 -6042，顶板 -1100~-600，外墙 350；基坑底 -7200、肥槽 800、水位 -2000；回填 5×1440；全部为教学假设。
- **十场景**：`FULL`、`SECTION`、`WP_A`、`WP_B`、`NODE_WALL_SLAB`、`NODE_JOINT`、`NODE_PIPE`、`BACKFILL_BEFORE`、`BACKFILL_DURING`、`BACKFILL_AFTER`。
- **两套防水体系**：WP_A 外贴卷材 8 + 保护层 50；WP_B 找平层 24 + 涂料 4 + 保护层 30；叠合总厚均 58 mm；均表达底板下防水、侧墙外防水（四面完整）、**顶板防水 + 保护层 + 覆土层次**、保护层及 `wp_continuous` 连续关系；`waterproof.wall_top` 为 -600，侧墙防水上翻至顶板顶。
- **三类节点**：墙—底板交接（附加层 + 止水钢板）、施工缝/后浇带（后浇带 + 止水带）、穿墙管道（套管 + 管道 + 翼环沿 Y 穿墙 + 大面防水 `NODE_PIPE_WP_WALL` + 四个管根收头 `NODE_PIPE_WP_ROOT_W/E/S/N`）；`R_PIPE_RING` 使用 `waterstops`，不冒充 `wp_continuous`；均为独立构件与关系。
- **核心代码**：`src/core/model18.js`（双哈希 `arch18-full-v1`；土体坑内/坑外分段）、`src/core/simulation18.js`（`stateAtProgress(stageId, progress, scenario)` 阶段内真实构件进度，`stateAt` 为 `progress=0.02` 旧语义）、`src/validation/checks.js`（58 项检查，按场景三分类 PASS/FAIL/NOT_APPLICABLE，必需构件缺失判 FAIL）。
- **渲染与图纸**：`drawings/` 地下空间剖面、结构分层、防水体系对比、三类节点、施工时间轴、基坑回填剖面；`renders/` 教学短片与视图/关键帧；`assets/` Blender 分层构造与节点资产。
- **节点阶段语义（ARCH-18-FIX-02）**：墙底节点 `SLAB_BASE`/`WP_A_MEM_SLAB`/`NODE_WS_PLATE` 为 **S04 已完成结构**（S05 追加 `WALL_EXT_1`；S07 出现 `WP_A_MEM_WALL_1` 0.1–0.6 与 `NODE_WS_EXTRA` 0.4–0.8）；后浇带节点 `WALL_EXT_1/2` 为 **S05 已完成结构**（S07 才出现 `NODE_JOINT_STRIP`/`NODE_JOINT_BAND`，模型未模拟后浇带混凝土浇筑全过程）；穿墙管道 `WALL_EXT_1`/`NODE_PIPE_SLEEVE`/`BODY`/`RING` 为 **S05 已安装完成**（S07 出现 `NODE_PIPE_WP_WALL` 0.15–0.7 与 `NODE_PIPE_WP_ROOT_W/E/S/N` 0.62–1）。视频章节 CH-A～CH-F，**CH-F 330–360 为防水节点特写**；防水构件渲染配色按 `CONVENTIONS.md` §7.3 分色（主防水层/保护层/附加层不同色）。

### 42.3 验证结果（以 `validation/*.json` 为权威源）
- 模型层：58 项检查按场景三分类，10 场景合计 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**（FULL/SECTION 各 58 适用 +1 NA；WP_A 50+9；WP_B 51+8；NODE_WALL_SLAB 25+34；NODE_JOINT 19+40；NODE_PIPE 27+32；BACKFILL_BEFORE 45+14；BACKFILL_DURING 49+10；BACKFILL_AFTER 50+9）；NOT_APPLICABLE 不计入通过数。
- 专项层：负向测试 20/20（含 NEG-15～20：顶板防水/保护层缺失、管根收头缺失、翼环冒充防水连续、WP_B 找平层局部块、坑内土体缺失）；进度采样 PG-01～07 7/7（`validation/progress_state_tests.json`）；逐帧构件状态证据 360 帧、`component_state_changes=359`、`camera_motion_used=false`（`validation/component_progress_evidence.json`）；Node 67/67、哈希 8/8、浏览器 33/33（含 B13～B15 固定相机证据）、Blender 87/87。
- 视频与审计层（ARCH-18-FIX-02 后）：视频 5/5（12 s / 360 帧 / **freezedetect hits=0** / sha256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1` / 1,877,162 B，两次渲染字节一致）；渲染清单 `allOk=true`（含 `node_subtitle_evidence`）；**最终审计 36/36**（新增 AUD-16：节点字幕阶段语义 + CH-F 章节范围 330–360 + `plate_report.json` 的 `subtitle_revision='ARCH-18-FIX-02'` 与 `node_subtitle_semantics`）。
- 其余截图、视频、最终审计与文档一致性检查的结果、日志与 SHA 见 `STAGE18_REPORT.md` §5–§8、§14 与 `validation/` 权威 JSON。
- 8/8 等文档检查属于文档一致性层，不得与模型/结构测试混为一谈。

### 42.4 真实性等级、GAP 与保护
- **真实性等级：STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；**未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED**。
- **未验证**：地勘、水压力/渗流、抗浮、土压力、结构承载力与沉降、防水等级与规范符合性、基坑支护稳定、回填压实度、配筋与裂缝、施工机械与安全。
- **GAP**：**GAP-123～148 全部保持 OPEN**；其中 GAP-130～148 由本阶段登记（GAP-144～148 由 ARCH-18-FIX-01 登记），未被关闭、覆盖或重编号；GAP-123～129 保持 OPEN；GAP-114 保持 OPEN。归档不关闭任何 GAP。
- **保护**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～17 实验目录与归档提交未修改；ARCH-17 模型、参数、视频、资产与验证证据未动；ARCH-19 未启动；用户未跟踪 `.miora` / `.miora` 类文件未提交；归档同步**未改动** ARCH-18 的 `config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js`、模型源码、参数、几何、资产、视频、既有测试结果与历史日志；真实性等级仍为 `STRUCTURE_VALIDATED`。

### 42.5 提交与调用
- 分支 `learning/architecture-foundation-06`，实验目录 `experiments/ArchitectureFoundation06/`，基线与提交链见 `STAGE18_REPORT.md` §11、§14、§16；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`、FIX-01 `64e9277d478a1a0cd9969d5d9283e571d2a59802`、FIX-02 `5312c5660e99a9365a25e7458a92286ac9a7736a`、FIX-02-CLOSEOUT `ea393ed10b0dbe970797fbdfd03808f5c65f7442`、归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准。
- 复现入口：`experiments/ArchitectureFoundation06/README.md` §2；调用规则：改参数只改 `config/basement.js` 并重跑全部检查与重渲；新增检查须同步加入可失败负向用例；视觉简化必须保留真实性标记并登记 GAP；节点特写字幕改动须同步更新 `plate_report.json` 的 `node_subtitle_semantics` 并通过 AUD-16。

---

## 43. 第二十二阶段 · 楼盖体系与楼板类型（ARCH-19）

> 分支 `learning/architecture-foundation-07`；基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`（ARCH-18 正式归档后 HEAD）；技术审核基线 `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；实验目录 `experiments/ArchitectureFoundation07/`。阶段状态：**正式通过 / 已归档**（正式审核通过日期 2026-12-16；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准）。真实性等级 **STRUCTURE_VALIDATED**；GAP-123～148 全部保持 OPEN；GAP-149～156 全部保持 OPEN。建筑基础体系 19 门全部正式通过 / 已归档（ARCH-01～19）。统一接口见该目录 `CONVENTIONS.md`。
> ARCH-19 归档记录与证据索引见 §43.5。归档前历史状态记录（仅历史记录，非当前状态）：ARCH-19 楼盖体系与楼板类型 开发完成 / 待独立审核；归档前历史计数：已归档 18 门、待独立审核 1 门（2026-12-16 正式归档后已更新为已归档 19 门）。

### 43.1 课程与正式知识条目
- **八课文档**（`experiments/ArchitectureFoundation07/lessons/`）：`ARCH-19-01` 楼盖体系概论与基本组成；`02` 单向板与双向板；`03` 梁板式楼盖与主次梁体系；`04` 肋梁楼盖与井字梁楼盖（含密肋）；`05` 无梁楼盖；`06` 压型钢板组合楼板；`07` 预制楼板及其他楼板形式；`08` 楼盖体系综合建模与验证；`GLOSSARY.md` 术语表。
- **八份知识文档**（`knowledge/`，每份含 11 节：学习目标/基本原理/真实构件组成/典型构造/三维建模方法/参数和量级/常见错误/已验证内容/教学假设/未验证内容/参考资料与来源链接）：`01_floor_system_classification.md`、`02_one_way_two_way_plate.md`、`03_beam_slab_support_load_path.md`、`04_rib_waffle_flat_slab.md`、`05_composite_steel_deck.md`、`06_precast_floor.md`、`07_openings_boundary_continuity.md`、`08_modeling_errors_and_checks.md`。
- **入口与报告**：`README.md`、`STAGE22_REPORT.md`、`CONVENTIONS.md`、`tests/README.md`、`logs/final_run_ARCH19.log` / `logs/final_audit.log`。

### 43.2 模型、六场景与表达
- **唯一参数源**：`config/floor_system.js`（schema `arch19-floor-v1`；standard/wide 两套教学参数；10 行跨度—板厚/梁高量级表；判别阈值 3.0 仅教学辅助；数据层 mm、Z 向上右手系，场景层统一换算 m）。
- **六类独立综合场景**（`src/core/model19.js`，每类独立参数/构件清单/关系清单/洞口/检查/哈希）：
  - A 普通梁板式：14 构件 / 24 关系 / 2 洞口 / hash `11d1a128`（wide `23e1b98c`）。
  - B 单向板与双向板对比：5 块对照板，40 / 55 / 0 / hash `f1df52a1`（wide `0e33878b`）。
  - C 肋梁与井字梁/密肋：三子体系，53 / 147 / 0 / hash `6b720092`（wide `f7fb19ea`）。
  - D 无梁楼盖：Flat Plate / 柱帽 / 局部加厚板，37 / 34 / 0 / hash `0a87efaf`（wide `779a3b3c`）。
  - E 钢结构组合楼盖：59 / 84 / 0 / hash `4c82f18c`（wide 67 / 95 / 0 / hash `a4d464ed`）。
  - F 预制楼盖：27 / 52 / 16 void / hash `89a9d31a`（wide `f1e0c29d`）。
- **图纸/资产/动画**：`drawings/` 9 张 SVG；`assets/model_dump.json`、`assets/ARCH19_floor_library.blend`（6 场景 230 对象）；`renders/ARCH19_floor_system_lesson.mp4` 12.0s / 360 帧 / 30fps / 1280×720 / H.264，A/C/E 固定正交相机真实构件装配；`renders/views/` 7 张截图、`renders/keyframes/` 13 张关键帧、`renders/video_frames/` 18 张采样帧；`src/scenes/index.html` 六场景独立查看 + `compare.html` 统一对比视图 + React+TS 控制面板。

### 43.3 验证结果（以 `validation/*.json` 为权威源）
- 模型/结构关系检查：standard 63/63 PASS、wide 63/63 PASS（合计 126/126；NOT_APPLICABLE 135 单列不计入 PASS；缺失必需构件 FAIL）；负向 20/20；Node 22/22；哈希 18/18；参数变体 126/126；进度状态 7/7。
- Blender：6 场景 230 对象，拓扑/尺寸/非流形检查通过。浏览器 QA：29/29（双变体、5 视角、面板切换、进度、统一对比视图、零页面错误），截图 7 张。视频：10/10（无 ≥0.5s freezedetect；A/C/E 各 119/119 帧对对象几何变化；SHA256 与渲染清单一致）。
- 文档一致性 8/8 PASS；渲染清单 `allOk=true`；最终审计结果见 `validation/final_audit.json` 与 `logs/final_run_ARCH19.log` / `logs/final_audit.log`。8/8 等文档检查属于文档一致性层，不与模型/结构检查混为一谈。

### 43.4 真实性等级、GAP 与保护
- **真实性等级：STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED；未做承载力/配筋/冲切/抗震/防火/耐久/施工阶段验算或规范符合性结论。
- **GAP**：历史 GAP-123～148 全部保持 OPEN；新增 **GAP-149～156** 全部 OPEN（参数教学假设；未做结构计算；判别器/边界教学简化；洞口样本有限；组合楼板几何示意；预制吊装接缝未验证；无梁柱帽冲切未验算；像素级运动学/BIM/性能未评估）；GAP-114 保持 OPEN。
- **保护**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～18 历史实验目录与归档提交未修改（含 ARCH-18 正式归档成果，未重渲 ARCH-18）；跨领域统一验收标准未修改；未启动建筑以外领域，未创建额外分支或项目目录；用户未跟踪 `.miora` 文件未提交。

### 43.5 正式归档记录、提交与证据索引
- **正式归档状态**：ARCH-19 楼盖体系与楼板类型已通过独立技术审核，阶段状态为 **正式通过 / 已归档**（正式审核通过日期：2026-12-16）；未开发新功能、未重跑技术测试、未重渲视频。
- **分支与目录**：沿用 `learning/architecture-foundation-07`，实验目录 `experiments/ArchitectureFoundation07/`；基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`，技术审核基线 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`。
- **提交链**：技术审核基线 `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；正式归档提交（第一次提交，归档文档同步）`f89887dd3e7973a8674c49ab800c38f3645eaab0`；SHA 回填提交（第二次提交，将正式归档提交 SHA 回填至报告、README、INDEX、路线图与 CHANGELOG）为分支最终 HEAD，以 `git rev-parse HEAD` 为准。
- **归档保护**：仅修改归档状态、报告、索引、路线图与 CHANGELOG（以及真实执行文档一致性检查产生的报告/日志）；未修改 `main`、ARCH-01～18 历史成果、ARCH-19 模型源码/参数/几何/视频/图纸/测试源码/其余技术验证结果、跨领域统一验收标准与历史 GAP 状态；未创建新分支或项目目录。
- **证据索引**：`experiments/ArchitectureFoundation07/STAGE22_REPORT.md` §12（正式归档记录）、`README.md`、`CONVENTIONS.md`、`tests/README.md`、`validation/*.json`（含 `final_audit.json`、`document_consistency_report.json`）、`logs/*.log`（含 `final_run_ARCH19.log`、`final_audit.log`、`document_consistency.log`）、`renders/ARCH19_floor_system_lesson.mp4`（SHA256 `14285f6cf010607a6ade619f6177e4a5ba1e60f6a8114bbcf4004f5d49782724`）、`assets/ARCH19_floor_library.blend`、`drawings/`、`renders/`；总览证据见 `00_Overview/{CHANGELOG,MULTI_DOMAIN_3D_LEARNING_ROADMAP,GAPS}.md`。

---

## 44. 第二十三阶段 · 桥梁基础主线 Stage 23（BRDG-01～04）

> 分支 `learning/bridge-foundation-01`；上游建筑基础归档基线 `caec301e747959042ecdb8e9ccc5442291e95637`（ARCH-19 归档后 `learning/architecture-foundation-07` HEAD）；实验目录 `experiments/BridgeFoundation01/`。阶段状态：**正式归档 / 已通过独立审核**（归档日期 2026-12-16；审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`；本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`）。真实性等级 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达 PHYSICS/ENGINEERING）。跨领域路线桥梁阶段编号已修正为 **Stage 23（BRDG-01～04）/ Stage 24（BRDG-05～08）/ Stage 25（BRDG-09～14）**；BRDG 基础体系 14 模块全部必修，Stage 23 四门正式归档，Stage 24/25 待开展。阶段入口 `experiments/BridgeFoundation01/README.md`、报告 `experiments/BridgeFoundation01/STAGE23_REPORT.md`，统一接口见 `experiments/BridgeFoundation01/CONVENTIONS.md`。

### 44.1 课程与知识文档

- **四课文档**（`experiments/BridgeFoundation01/lessons/`）：`BRDG-01.md` 桥梁类型与基本组成；`BRDG-02.md` 桥梁总体布置与孔径；`BRDG-03.md` 梁桥；`BRDG-04.md` 拱桥；`GLOSSARY.md` 桥梁基础术语表。
- **八份知识文档**（`knowledge/`）：`01_bridge_principles_and_composition.md`、`02_bridge_components_dictionary.md`、`03_classification_logic.md`、`04_layout_and_alignment_method.md`、`05_girder_bridge_modeling.md`、`06_arch_bridge_modeling.md`、`07_validation_and_truthfulness.md`、`08_parameters_sources_and_assumptions.md`。
- **入口与报告**：`README.md`、`CONVENTIONS.md`、`STAGE23_REPORT.md`、`tests/README.md`、`logs/*.log`。

### 44.2 模型、五场景与表达

- **唯一参数源**：`config/bridge_params.js`（5 场景 S/C/H/A/P、standard/wide 两变体、14 个 BRDG 模块及 Stage 23/24/25 映射、六类桥型分类表与教学假设声明；数据层 mm、X 纵向/Y 横向/Z 向上、桥面 0 mm 基准，场景层 m）。
- **五类独立参数化场景**（`src/core/model.js`，每类独立参数、构件、关系、洞口、检查与哈希）：
  - S 简支 T 梁桥：**33 构件 / 30 关系 / 0 洞口 / hash `e89a586d`**（wide `a4705e52`）。
  - C 连续箱梁桥：**35 / 35 / 0 / `48530166`**（wide `2e804027`），两跨 18000+22000，中墩 19200 mm。
  - H 空心板梁桥：**40 / 52 / 6 void / `306aaa89`**（wide `4abcccbf`），6 块空心板 + 5 道湿接缝。
  - A 实腹式拱桥：**57 / 64 / 0 / `b69145e7`**（wide `2a91f500`），圆弧拱轴，32 旋转拱段 + 8 块实腹填充。
  - P 空腹式拱桥：**97 / 116 / 0 / `cefc40a3`**（wide `405b7092`），抛物线拱轴，40 旋转拱段 + 16 立柱 + 8 横向联系 + 16 腹拱段。
- **生成器/判别器**：`src/core/layout.js`（BRDG-02 总体布置）、`src/core/arch_axis.js`（圆弧/抛物线/悬链线拱轴）、`src/core/classifier.js`（六类桥型判别 + 25 类构件四分法）、`src/core/simulation.js`（逐构件装配与旋转拱段真实生长）。
- **图纸/资产/动画**：`drawings/` 21 张 SVG（15 模型视图 + 6 桥型示意 `type_beam/arch/rigid_frame/cable_stayed/suspension/composite.svg`）；`assets/model_dump.json`、`assets/BRIDGE01_bridge_library.blend`（5 场景 262 对象）；`renders/BRIDGE01_bridge_foundation_lesson.mp4` 12.0 s / 360 帧 / 30 fps / 1280×720 / H.264，固定相机 S/C/P 真实构件装配；`renders/views/` 6 张截图、`renders/keyframes/` 13 张关键帧、`renders/video_frames/` 18 张采样帧；`src/scenes/{index,compare}.html` + `scene.js`。

### 44.3 验证结果（以 `validation/*.json` 为权威源）

- **模型结构检查**：5 场景 × 2 变体 × 48 项 = **480 总项；PASS 266 / FAIL 0 / NOT_APPLICABLE 214**（NA 单列不计 PASS；standard：S 25+23NA、C 26+22NA、H 25+23NA、A 28+20NA、P 29+19NA，wide 同结构）。
- **专项测试（审核通过版本）**：Node **66/66**；负向 **27/27**（原 22 项 + NEG-23～27 均真实触发预期 FAIL）；哈希 **39/39**（五场景 standard/wide 零坡度哈希基线不变）；参数变体 **73/73**；SVG 参数对应 **78/78**；文档路径检查 **538/538 PASS（17 份 Markdown，FAIL 0）** + 自检 7/7；归档状态一致性检查 24/24（`experiments/BridgeFoundation01/validation/archive_consistency_report.json`）。
- **Blender**：5 场景 **262 对象**（33/35/40/57/97），拓扑/非流形/包围盒复核 `ok=true`。
- **浏览器 QA**：**28/28**，6 张截图（5 场景 overview + compare_view），零页面错误。
- **视频**：**10/10**（12.0 s / 360 帧 / 30 fps / 1280×720；SHA256 `8697365cf83de9ad76dc388d1170d39634dad007feb942ce5cfb6f27be67bc26`；freezedetect 无冻结；固定相机 S/C/P 各 119/119 帧对对象几何变化、`unchangedPairs=0`、`camera_motion_used=false`）。
- **文档一致性与渲染清单**：归档前文档一致性 26/26 保留为历史证据（`experiments/BridgeFoundation01/validation/document_consistency_report.json`）；归档后状态一致性见 `experiments/BridgeFoundation01/validation/archive_consistency_report.json` 与 `experiments/BridgeFoundation01/logs/archive_consistency.log`；文档路径 `experiments/BridgeFoundation01/validation/document_path_report.json`；渲染清单 `experiments/BridgeFoundation01/validation/render_manifest.json`、`experiments/BridgeFoundation01/logs/render_manifest.log`。

### 44.4 真实性等级、GAP 与保护

- **真实性等级：STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；未达且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED；不宣称承载力/抗震/抗风/疲劳/稳定/预应力/材料本构/施工安全/规范符合性验证通过；全部参数为教学假设。
- **GAP**：历史 GAP-123～156 全部保持 OPEN（不改动/不合并/不重编号）；**GAP-157～164** 全部 OPEN（结构验算未做、参数教学假设、基础/河床冲刷仅示意、拱桥离散分段与推力未验证、斜拉/悬索/刚构/组合仅分类示意、桥面系/支座/施工阶段简化、Stage 编号跨域复用冲突待重排、跨 GPU/BIM/规范审查未做）；**GAP-165**（引道纵坡仅几何表达，未做道路纵断面/竖曲线/排水/规范验算）保持 OPEN；GAP-114 保持 OPEN；归档不关闭任何 GAP。
- **保护**：`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～19 历史实验目录、机械历史成果与跨领域统一验收标准未修改；本轮未新建仓库或额外项目目录；用户 3 个未跟踪 `.miora` 文件未提交；未启动 ARCH-20、Stage 24/25 或地形/城市/人物车辆等其他领域课程。

### 44.5 提交、证据索引与后续

- **分支与基线**：`learning/bridge-foundation-01`，基线 `caec301e747959042ecdb8e9ccc5442291e95637`；提交按 `feat(bridge)`（模型/场景/配置）、`test(bridge)`（测试/验证/资产/图纸/渲染/日志）、`docs(bridge)`（四课/知识文档/索引/阶段报告）分组；各提交 SHA 以 `git log learning/bridge-foundation-01` 与 `STAGE23_REPORT.md` §9 为准。
- **证据索引**：`experiments/BridgeFoundation01/{README,CONVENTIONS,STAGE23_REPORT}.md`、`tests/README.md`、`lessons/BRDG-01~04.md`、`lessons/GLOSSARY.md`、`knowledge/*.md`、`config/bridge_params.js`、`src/**`、`tests/**`、`validation/*.json`、`logs/*.log`、`drawings/`、`renders/`、`assets/`；总览证据见 `00_Overview/{MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG,GAPS}.md`。
- **后续（归档前历史记录）**：独立技术审核已通过并于 2026-12-16 正式归档，见 §44.7；不启动 ARCH-20、Stage 24/25 或任何其他课程。
### 44.6 独立审核修正（BRDG-STAGE23-REVIEW-FIX-01）

- **任务与基线**：在既有分支 `learning/bridge-foundation-01`、基线 `566c1c3df1ffda15901d4f0f14a01fce405d361b` 上完成审核修正；不修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）、ARCH-01～19 历史成果、机械历史成果与跨领域统一验收标准；不重建目录、不删除或重渲既有资产。
- **三项修正**：① `src/core/classifier.js` 刚构桥必须同时具备主梁、桥墩与刚性连接标志，组合体系必须为两个不同已知主体系且各自主体系基本结构特征齐全；② `src/core/layout.js` 支持统一/左右独立引道纵坡，采用“+ 引道远离桥台方向远端升高、− 降低”的约定，按长度计算远端标高并生成坡面几何，`validateLayout()` 校验实际高程差、水平长度、计算坡度、连接连续性和 4% 上限；非零坡度模型生成 `ramp_slab` 几何，零坡度保持原字段与原几何；③ 修复 `lessons/BRDG-01.md` 错误引用为 `knowledge/08_parameters_sources_and_assumptions.md`，新增 `tests/check_document_paths.mjs` 检查 Stage 23 全部 Markdown 本地路径引用（外部 URL 排除，缺失/已删除文件与目录误写判 FAIL，内置 7 项自检）。
- **回归结果**：Node **66/66**、模型结构检查 **PASS 266 / FAIL 0 / NOT_APPLICABLE 214**（480 总项）、负向 **27/27**（新增 NEG-23～27 均真实触发预期 FAIL）、哈希 **39/39**、参数变体 **73/73**、SVG **78/78**、文档路径检查 **325/325 PASS（17 份 Markdown，FAIL 0）**、自检 7/7（审核修正当时口径；归档新增文档引用后重跑为 **538/538 PASS**，见 §44.7）、文档一致性 **26/26**（归档前历史）、渲染清单 **11/11**。
- **零坡度哈希保持**：五场景 standard 保持 S `e89a586d`、C `48530166`、H `306aaa89`、A `b69145e7`、P `cefc40a3`，wide 保持 `a4705e52` / `2e804027` / `4abcccbf` / `2a91f500` / `405b7092`；原有五场景模型导出、Blender 262 对象、21 SVG、12 秒 MP4、13 关键帧、18 采样帧、6 浏览器视图未受影响。
- **边界与状态**：新增 **GAP-165（OPEN）**——引道纵坡仅几何表达，未做道路纵断面/竖曲线/排水/规范验算；GAP-157～164 保持 OPEN，历史 GAP-123～156 与 GAP-114 保持 OPEN；真实性等级保持 **STRUCTURE_VALIDATED**；阶段状态在审核修正期保持开发完成 / 待独立审核；2026-12-16 独立技术审核通过后转为 **正式归档 / 已通过独立审核**，见 §44.7。

### 44.7 正式归档记录（BRIDGE-STAGE23-FINAL-ARCHIVE-01）

- **归档状态**：**Stage 23 正式归档完成**；阶段状态：**正式归档 / 已通过独立审核**（审核日期：2026-12-16；审核结论：独立技术审核通过）。
- **阶段范围**：阶段编号 Stage 23，课程范围 BRDG-01～04（桥梁类型与基本组成、总体布置与孔径、梁桥、拱桥），四个课程全部必修并完整保留；未压缩为单阶段，未修改 ARCH-01～19 归档状态。
- **SHA 记录**：最终审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`；本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`（归档提交仅同步状态/文档/索引/证据引用，不冒充审核通过 SHA；SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准）。
- **阶段入口与证据导航**：
  - 阶段总入口：`experiments/BridgeFoundation01/README.md`（四课学习顺序、五模型入口、验证/日志/渲染证据入口）
  - 阶段报告与归档记录：`experiments/BridgeFoundation01/STAGE23_REPORT.md`（§12 正式归档记录与逐项证据索引）
  - 四门课程：`experiments/BridgeFoundation01/lessons/BRDG-01.md`、`experiments/BridgeFoundation01/lessons/BRDG-02.md`、`experiments/BridgeFoundation01/lessons/BRDG-03.md`、`experiments/BridgeFoundation01/lessons/BRDG-04.md`、`experiments/BridgeFoundation01/lessons/GLOSSARY.md`
  - 五个模型与资产：`experiments/BridgeFoundation01/assets/model_dump.json`、`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`；交互入口 `experiments/BridgeFoundation01/src/scenes/index.html`、`experiments/BridgeFoundation01/src/scenes/compare.html`
  - 归档验证报告：`experiments/BridgeFoundation01/validation/archive_consistency_report.json`、`experiments/BridgeFoundation01/logs/archive_consistency.log`；文档路径 `experiments/BridgeFoundation01/validation/document_path_report.json`、`experiments/BridgeFoundation01/logs/document_path_check.log`；渲染清单 `experiments/BridgeFoundation01/validation/render_manifest.json`
- **主要验证结果（沿用审核通过版本真实执行）**：模型结构检查 480 总项 PASS 266 / FAIL 0 / NOT_APPLICABLE 214；Node 66/66；负向 27/27；参数变体 73/73；哈希 39/39（五场景 zero-grade standard/wide 哈希不变）；SVG 78/78；Blender 262 对象；浏览器 28/28；视频 10/10；归档状态一致性检查 24/24；文档路径检查 538/538 PASS（17 份 Markdown，FAIL 0）+ 自检 7/7。
- **GAP 与真实性边界**：GAP-157～164 全部 OPEN，GAP-165 保持 OPEN，历史 GAP-123～156 与 GAP-114 保持 OPEN；不关闭任何未完成工程验证缺口；真实性等级保持 **STRUCTURE_VALIDATED**，未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
- **后续阶段**：Stage 24（BRDG-05～08）待开展；Stage 25（BRDG-09～14）待开展；本归档任务完成后停止，等待下一步指令。









## 45. 第二十四阶段 · 桥梁基础主线 Stage 24（BRDG-05～08）

> 分支 `learning/bridge-foundation-02`；上游基线 `5429362daebf063a882e64a8dc5763cfd698e835`（Stage 23 最终审核 HEAD）；实验目录 `experiments/BridgeFoundation01/`。阶段状态：**开发完成 / 待独立审核**，尚未正式归档。真实性等级 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达 PHYSICS/ENGINEERING）。Stage 23（BRDG-01～04）保持 **正式归档 / 已通过独立审核**（见 §44）；Stage 25（BRDG-09～14）待开展，未启动。

### 45.1 课程与知识文档

- **四门课程**（`experiments/BridgeFoundation01/lessons/`）：`BRDG-05_CABLE_STAYED_BRIDGE.md` 斜拉桥、`BRDG-06_SUSPENSION_BRIDGE.md` 悬索桥、`BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md` 桥墩/桥台/支座与基础、`BRDG-08_BRIDGE_COMPONENT_MODELING.md` 桥梁主要构件三维表达。
- **知识索引与专题**（`experiments/BridgeFoundation01/knowledge/stage24/`）：`README.md` 索引 + `01_cable_stayed_modeling.md`、`02_suspension_modeling.md`、`03_substructure_bearings_foundations.md`、`04_component_library_and_interfaces.md`、`05_validation_truthfulness_and_roadmap.md`、`06_sources_and_references.md`。
- **阶段报告与 GAP**：`experiments/BridgeFoundation01/STAGE24_REPORT.md`、`experiments/BridgeFoundation01/STAGE24_GAPS.md`；入口 `README.md`、`CONVENTIONS.md`、`tests/README.md`。

### 45.2 模型、构件库与表达资产

- **唯一参数源**：`config/stage24_params.js`；**统一构件库**：`src/core/stage24/component_library.js`（40 类 `TYPE_DEFS`，`box`/`oriented_segment`，`buildTowerAssembly` 支持 H/A/门形/塔柱+横梁）；**统一模型入口**：`src/core/stage24/model24.js`（CS/CSH/SB/SUB/LIB；五场景 standard 合计 537 构件）。
- **五场景基线**（standard / wide）：
  - CS 双塔扇形斜拉桥：168 构件 / 262 关系 / 2 装配，hash `7dfc3804`（full `e5a12916`），wide `a7191fa4`（full `5eb8ee02`）。
  - CSH 双塔竖琴形斜拉桥（对比）：168 / 262 / 2，hash `a224820d`（full `b5bc30f3`），wide `096f3015`（full `65e79457`）。
  - SB 双塔悬索桥：126 / 162 / 2，hash `d9fa9381`（full `0bc8d395`），wide `1101ee0f`（full `cfc140f3`）。
  - SUB 下部结构/支座/基础装配：36 / 41 / 0，hash `18eaed87`（full `7d9edbf5`），wide `3320c10e`（full `7c647eea`）。
  - LIB 统一构件库目录：39 / 12 / 4，hash `a796dad9`（full `c78f20c3`），wide `d99efe7b`（full `958c162d`）。
- **资产与展示**：`assets/stage24_model_dump.json`（5 场景 537 构件）；`assets/BRIDGE01_stage24_library.blend`（5 collection / 537 对象，SHA256 `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649`）；`src/scenes/stage24.html` + `stage24_scene.js`（Three.js 统一场景，`window.BRIDGE24`）；`drawings/stage24/` 17 SVG；`renders/stage24/views/` 16 截图；`renders/stage24/stage24_validation_preview.mp4` 28.77 s / 1280×720 / 30 fps / H.264 截图蒙太奇（非施工/受力动画，SHA256 `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b`）。

### 45.3 验证结果（以 `validation/stage24_*.json` 为权威源）

- **模型结构检查**：5 场景 × 2 变体 × 48 项 = **480 总项；PASS 260 / FAIL 0 / NOT_APPLICABLE 220**（NA 单列不计 PASS；CS/CSH/SB 各 28+20NA，SUB 26+22NA，LIB 20+28NA）；`allOk=true`。
- **专项测试**：Node **58/58**；负向 **48/48**（逐项真实破坏并确认目标检查 FAIL）；参数变体 **29/29**；哈希 **8/8**；SVG **17 文件 / 22 检查 PASS**；文档/证据自检见 `validation/stage24_document_check_report.json`。
- **Blender**：5 collection / 537 对象（168/168/126/36/39），几何失败 0，16/16 检查 PASS，最大包围盒误差 ≤ 0.003052 mm；**浏览器 QA**：52/52 PASS + 16 截图、0 页面异常（WebGL glError=0，与 Node 模型 hash/计数同步、overrides/查询/显隐/拆解/面板切换全部通过）；**短验证视频**：`validation/stage24_video_report.json` `ok=true`（28.77 s / 1280×720 / 30 fps / H.264）。

### 45.4 真实性等级、GAP 与保护

- **新增 GAP-166～173 全部 OPEN**：索体系教学几何与未验算（166）、悬索桥悬链线教学近似/未做线形与锚固设计（167）、下部结构/支座/基础未做地基与支座力学验算（168）、构件库盒体近似与节点细部未建（169）、单机表达与未做跨 GPU/IFC/性能基线（170）、短验证视频为截图蒙太奇未做施工/结构动画（171）、综合验证范围有限/Stage 25 未开展（172）、SVG 为投影示意非施工图（173）。
- **历史 GAP**：GAP-157～165、GAP-123～156、GAP-114 全部保持 OPEN；GAP-161 部分进展（斜拉/悬索已有独立模型，但刚构/组合等未闭环且关闭需审核）仍 OPEN。
- **保护**：`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；未修改 Stage 23 受保护核心算法/验证逻辑/五模型/旧 Blender/SVG/视频/关键帧/历史测试报告/零坡度哈希基线；未新建项目目录；3 个用户原有未跟踪 `.miora` 文件未提交；未启动 Stage 25（BRDG-09～14）。

### 45.5 提交与后续

- 分支 `learning/bridge-foundation-02`，按 `feat(bridge)` / `test(bridge)` / `docs(bridge)` 主题提交并推送；具体提交 SHA 以 `experiments/BridgeFoundation01/STAGE24_REPORT.md` 与 `git log` 为准。
- 当前状态 **开发完成 / 待独立审核**；完成后停止，等待独立审核，不自动启动 Stage 25。

## 46. 第二十六阶段 · 地形基础与空间表达（Stage 26 / TERR-01～03，独立审核通过 / 正式归档完成）

> 分支 `learning/terrain-foundation-01`；基线 `03b745f1b84bd53221c5451332bc27abe4ed5219`；实验目录 `experiments/TerrainFoundation01/`。阶段状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`；最终归档 HEAD 为其后 SHA 回填提交，以交付消息与 `git rev-parse HEAD` 为准）。真实性等级上限 **GEOMETRY_VALIDATED**（教学合成高程 + 参数化教学地貌；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。

### 46.1 课程与文档

- 地形领域总索引：`experiments/TerrainFoundation01/TERRAIN_TOTAL_INDEX.md`；通用模块扩展说明：`experiments/TerrainFoundation01/GENERIC_MODULES_EXTENSION.md`；入口 `README.md`、`CONVENTIONS.md`。
- `TERR-01 地形坐标、高程与地形数据`：`knowledge/TERR-01_地形坐标高程与地形数据.md`、`lessons/TERR-01.md`。
- `TERR-02 地貌学基础与地貌分类`：`knowledge/TERR-02_地貌分类与参数化模型.md`、`lessons/TERR-02.md`。
- `TERR-03 地形网格、拓扑与三维表达`：`knowledge/TERR-03_地形网格拓扑与三维表达.md`、`lessons/TERR-03.md`。
- 阶段报告与 GAP：`experiments/TerrainFoundation01/reports/STAGE26_REPORT.md`、`reports/STAGE26_TEST_REPORT.md`、`reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md`、`GAPS/STAGE26_GAPS.md`；证据 `evidence/EVIDENCE_INDEX.md`、`validation/karst_normal_anomaly_report.json`、原始快照 `validation/karst_original_blender_geometry_report.json`。

### 46.2 模块、资产与验证摘要

- **唯一参数源**：`config/terrain_params.js`（T26）；核心模块：`src/core/geo_reference.js`、`teaching_data.js`、`elevation_grid.js`、`terrain_analysis.js`、`terrain_mesh.js`、`landforms.js`；通用模块：`src/generic/gen_terrain_02.js`（GEN-TER-02，`.legacy` 透传 GEN-TER-01；原 GEN-TER-01 文件未修改）。
- **教学数据**：33×33、30 m 格距、960 m 范围合成高程（含 3 nodata + 1 个 9999 m 异常；清洗后 18.34–378.72 m），来源 `synthetic_teaching_sample`，不代表真实地点。
- **地貌模型**：9 类（山地、丘陵、平原、高原、盆地、河谷、峡谷、喀斯特峰林、冰川谷），确定性参数函数 + 特征规则 9/9 PASS；非成因/演化模拟。
- **网格与资产**：规则网格 1089v/2048t、TIN 1089v/2048t、LOD0/1/2=1089/289/81 顶点、2×2 分块 4 块接缝零差（法线容差 1e-4）；`assets/terrain_meshes.json` 约 1.24 MB（SHA256 `df651134…`，最终审核未改）；`assets/TERRAIN01_stage26_library.blend` 16 对象/12416 顶点/23168 三角形（4 collection，重开验证通过；`.blend` SHA256 `9311e192301e631f9f7d986c237229d517f80a53fb4827ea7467094613f070e4`）；陡峰 3 个法线异常三角形（polygon 0-based `[361,1135,1686]`）经最终审核确认 XY 有向面积均 +450 m²、面法线 nz>0、属解析顶点法线不匹配而非 winding 错误，保留现状并记录为限制（GAP-186 OPEN）。
- **性能数据**：`knowledge/TERR-03` §7 与阶段报告 §8 已按 `validation/mesh_metrics.json` 顶层 `timings.*` 精确同步（regular 3.89/1.039/0.26 ms、TIN 200.417/28.836 ms、LOD 1.746/0.456/0.194 ms、2×2 tiles 3.002 ms、9 地貌 0.259–2.008 ms 逐项列出），由 DOC-11 自动核验。
- **Three.js**：`src/scenes/terrain.html` + `terrain_scene.js`（`window.TERRAIN26`）；headless Chrome QA 12/12 PASS + 9 张截图 + 0 页面异常。
- **测试**：TERR-01 18/18、TERR-02 10/10、TERR-03 14/14、GEN-TER 回归 12/12、浏览器 QA 12/12、文档检查 11/11；全量 6/6 套件 77/77 PASS；详见 `validation/stage26_test_summary.json`。每条检查含 `cannot_prove` 边界说明。

### 46.3 GAP、真实性与后续

- **新增 GAP-182～190 全部 OPEN**：合成数据非真实 DEM/假定垂直基准（182）、投影/基准有限（183）、坡度/等高线为教学算法未与 GIS 交叉验证（184）、地貌为参数化形态非成因模拟/覆盖有限（185）、网格无自适应/流式/简化误差界/GPU 位移及陡峰法线不连续（186）、GEN-TER-01 未合并与跨模块未重验（187）、单机 Blender/Three.js 验证（188）、未下载核验真实公开 DEM（189）、知识未逐条核对现行规范（190）。历史 GAP-163/177/181 等全部保持 OPEN，未关闭、未重编号。
- **状态**：**独立审核通过，正式归档完成**（2026-12-17）。归档严格保持现有 `learning/terrain-foundation-01` 分支，不修改 `main`，不覆盖 Stage 23～25 技术成果与资产，不启动 Stage 27；归档沿用最终审核收尾 6/6 套件 77/77 PASS 的真实结果，保留完整调查/Blender/Three.js/性能/测试报告及修正前证据；新增独立归档审计 `tests/check_stage26_archive.mjs` → `validation/archive_consistency_report.json`；GAP-182～190 全部保持 OPEN，历史 GAP-163/177/181 等保持 OPEN，真实性等级保持 `GEOMETRY_VALIDATED`；3 个用户原有未跟踪 `.miora` 文件未提交。
- **归档前后状态**：归档前 `开发完成，等待独立审核` → 归档后 `独立审核通过，正式归档完成`；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`，本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`，详细归档记录见 `experiments/TerrainFoundation01/reports/STAGE26_REPORT.md` §16。
- 后续 Stage 27 建议：先做公开真实 DEM 接入对比实验、约束 TIN/法线平滑、跨模块 GEN-TER/ROAD/WAT/CMP 集成回归，再进入地貌演化/侵蚀模板与地表材质。

## 47. 第二十七阶段 · 峡谷、河流与地表材质基础（Stage 27 / TERR-04～06 + TASK-A/B/C，独立审核通过 / 正式归档完成）

> 分支 `learning/terrain-foundation-02`；基线 `bb775ff7ad267064d7d2550829d5de1f02264aad`（Stage 26 正式归档 HEAD）；实验目录 `experiments/TerrainFoundation02/`。阶段状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档前审核基线 HEAD `c92749bbccf69908a203692b51ff462eae37dca1`；归档仅同步文档/索引/审计证据，不修改技术内容，不启动 Stage 28）。真实性等级上限 **GEOMETRY_VALIDATED**（教学合成/参数化地形、水体、材质；TASK-A 真实 DEM 仅限采样与可视化管线验证；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。

### 47.1 课程与文档

- 地形领域总索引：`TERRAIN_TOTAL_INDEX.md`；通用模块扩展说明：`GENERIC_MODULES_EXTENSION.md`；入口 `README.md`、`CONVENTIONS.md`；GAP：`GAPS/STAGE27_GAPS.md`。
- `TERR-04 峡谷、悬崖与陡坡`：`knowledge/TERR-04_峡谷悬崖与陡坡.md`、`lessons/TERR-04.md`、`TERR_04/README.md`。
- `TERR-05 河流、湖泊与海岸`：`knowledge/TERR-05_河流湖泊与海岸.md`、`lessons/TERR-05.md`、`TERR_05/README.md`。
- `TERR-06 岩石、土壤与地表材质`：`knowledge/TERR-06_岩石土壤与地表材质.md`、`lessons/TERR-06.md`、`TERR_06/README.md`。
- 专项报告：`reports/STAGE27_REPORT.md`、`reports/STAGE27_TEST_REPORT.md`、`reports/STAGE27_ARCHIVE_REPORT.md`、`reports/TASK_A_REAL_DEM_REPORT.md`、`reports/DEM_X_Y_SPACING_INVESTIGATION.md`、`reports/TASK_B_MESH_ADVANCED_REPORT.md`、`reports/TASK_C_CROSS_MODULE_REPORT.md`；证据 `evidence/EVIDENCE_INDEX.md`、`validation/archive_consistency_report.json`。

### 47.2 模块、资产与验证摘要

- **唯一参数源**：`config/terrain_params.js`；核心模块：`src/core/canyon_cliff.js`（`TF27.canyonCliff`）、`water_system.js`（`TF27.water`）、`surface_material.js`（`TF27.surface`）、`dem_adapter.js`（`TF27.dem`）、`mesh_advanced.js`（`TF27.meshAdvanced`）；跨模块适配器：`src/generic/terrain27_cross_modules.js`（只读复用 Stage 25/26 原模块，未修改原文件）。
- **TERR-04**：V/U/箱形峡谷（49×49、10 m，2401v/4608t；max slope 58.967°/63.345°/81.415°；flat_floor_fraction 0.10/0.364/0.714）；近垂直崖壁/陡坡/崩积坡（49×41、8 m，2009v/3840t；max slope 81.336°/50.034°/81.155°；陡坡诊断 mismatch 0）。
- **TERR-05**：河流上游→下游水位 36→8 m、宽 37.44→66.04 m、深 4.9→9.1 m（水面 98v/96t）；湖泊湖心 18 m、水位 42 m、最大水深 24 m、岸线 122 段、几何容量代理 850836.8（水面 49v/48t）；海岸岸线 45 段、沙滩最大坡度 8.03°、崖带 74.691°（水面 170v/288t）；3 个水体材质预设校验 ok。教学形态表达，**非真实水文/水力计算**。
- **TERR-06**：5 PBR 材质（rock/soil/grass/sand/gravel）、5 混合模式（elevation/slope/aspect/height_slope/combined）；无负权重、权重和误差 0、接缝一致性 max_delta=0、三平面权重和=1；combined 最大邻接权重差 0.812（≤0.9），slope 在离散陡崖处阶跃 1.0 属几何阶跃并拆分报告字段；岩层 4 层/节理 2 组/平均裂隙密度 0.295。
- **TASK-A 真实 DEM（含 DEM-XY-01 修正）**：Open-Meteo Elevation API（底层 Copernicus DEM GLO-90；3 arcsec/约 90 m；EPSG:4326；EGM2008；DSM；Free & Open）；Mount Rainier 窗口 17×17=289 点。**DEM-XY-01**：网格由统一平均 `cell_size_m=233.3 m` 修正为 X/Y 独立局部米制非等距网格 `dx=190.332348 m`、`dy=276.35 m`（`x(i)=i*dx, y(j)=j*dy, z=原始高程`；物理范围 **3045.3176×4421.6 m**，Y/X 宽高比 1.451934，dx/dy≈0.688737；`cell_size_m=null`、`non_uniform_grid=true`），旧错误平面范围 3732.8×3732.8 m 与平均格距末列/末行误差约 ±688.141216 m 保留为修正前证据；高程 2882–4399 m，relief 1517 m，mean 3688.315 m；获取时间 2026-12-16T18:47:23.319Z，SHA256 前缀 `75db08811f2b4005`；网格 289v/512t、CCW 512/512、法线 invalid 0；几何报告 `validation/dem_nonuniform_geometry_report.json`、修正前快照 `validation/pre_fix_dem_geometry_snapshot.json`、旧报告副本 `reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md`；局部等距圆柱近似仅适用于当前教学小窗口 lat 46.83～46.87 / lon −121.78～−121.74，不代表标准投影/测绘/工程精度；GAP-183、GAP-189 保持 OPEN。
- **TASK-B 网格进阶**：面积加权法线使 karst 失配 3→0（min dot −0.1078→0.0798，**不改拓扑/不翻转**，Stage 26 原始 3 异常记录保留）；约束 TIN box_canyon 2466v/4736t、约束边 64/64；红绿细分 talus 3840→4160t、2170v、非流形 0、tjunction false；独立崖面 160v/80t、顶/脚接缝误差 0、ok=true；GAP-186 保持 OPEN。
- **TASK-C 跨模块**：3 模块 / 85 构件（49 terrain_patch + 32 road + 4 river）/ 2 关系；道路–地形最大间隙 0 m（容差 0.05）；河道中心地形 15 m < 水位 22 m、两岸 32.698/32.696 m > 水位；原模块哈希回归通过；GAP-187/181 保持 OPEN。
- **资产/Blender**：`assets/TERRAIN02_stage27_library.blend` 18/18 对象 ok、28933 顶点/54976 三角形、`winding_negative_total=0`、重开验证通过；10 材质全部含 Principled BSDF，5 PBR 材质含 TexCoord→Mapping→Noise/Voronoi→Bump 节点；`validation/stage27_blender_report.json`。
- **Three.js**：`src/scenes/terrain27.html` + `terrain27_scene.js`（`window.TERRAIN27`）；headless Chrome QA 11/11 PASS + 12 张截图 + 0 页面异常；`validation/browser_qa_report.json`。
- **测试**：TERR-04 10/10、TERR-05 10/10、TERR-06 10/10、DEM 19/19（含 DEM-XY-01 新增 DEM-10～19）、网格进阶 9/9、GEN-TER 回归 6/6、跨模块 6/6、浏览器 QA 11/11、文档检查 11/11；全量 9/9 套件 **92/92 PASS**；详见 `validation/stage27_test_summary.json`；TERR-03 §7 旧性能数字一致性由 DOC-11（`validation/terr03_perf_sync.json`）核验。
- **DEM-XY-01 独立审核修正**：非等距 X/Y 网格实现（`gridSpacingMeters`、`buildNonUniformDemMesh`、`nonUniformGeometryReport`）、Blender `dem_spacing_check` bounds `[0, 0, 2882, 3045.3176, 4421.6, 4399]`、Three.js WEB-05 断言 dx/dy/extents/aspect/display scale、原始数据未修改、Stage 26 源码/资产哈希不变（DEM-18/19）；修正前证据保留；不关闭 GAP-183/189，不提升真实性等级；已纳入独立审核通过与正式归档范围，归档不修改技术内容。

### 47.3 GAP、真实性与后续

- **GAP-182～190 全部保持 OPEN**（说明更新见 `GAPS/STAGE27_GAPS.md` 与根 `00_Overview/GAPS.md`）；历史 GAP-163/177/181 等保持原状态 OPEN，未关闭、未重编号。
- **状态**：**独立审核通过，正式归档完成**（归档日期 2026-12-17；归档前状态：开发完成，等待独立审核；归档前审核基线 HEAD `c92749bbccf69908a203692b51ff462eae37dca1`）；实现提交 `089e093955785af521471d6a1cc8318fd28507c6`，DEM-XY-01 修正提交 `5d88328115614d081682db2452724bd7885617aa`，内容冻结提交 `d0dd7aa3d29646ac0813482bc5ff5b709a17f857`（技术内容与资产自此冻结），前序文档收尾提交 `056d4e0a064ed7376b63076582626f077a095c90`（仅文档）；归档提交 SHA 与最终分支 HEAD 由交付报告记录（不在提交自身文件中自引用）；未修改 `main`、未修改/覆盖 Stage 23～26 归档成果、未新建仓库、未启动 Stage 28；3 个用户原有未跟踪 `.miora` 文件未提交；真实性等级保持 `GEOMETRY_VALIDATED`。
- **正式归档审计**：仅同步归档状态、文档、索引与审计证据，不重新开发、不修改技术源码/模型/参数/资产/测试证据；新增 `reports/STAGE27_ARCHIVE_REPORT.md` 与 `validation/archive_consistency_report.json`（由 `tests/check_stage27_archive.mjs` 生成，归档后独立一致性检查；归档前 `validation/document_check_report.json` 11/11 保留为历史快照，不冒充归档后检查或技术测试）。

## 48. 第二十八阶段 · 地貌侵蚀与沉积（Stage 28 / TERR-04～06 后续自然过程，研究/课程设计第一阶段）

> 分支 `learning/terrain-foundation-03`；基线 `4de651edad276a6929c2a1520d9ae227efaaef53`（Stage 27 正式归档 HEAD）；实验目录 `experiments/TerrainFoundation03/`（任务书表格曾写 TerrainFoundation01，为避免覆盖 Stage 26 归档成果改新建 TerrainFoundation03）。阶段状态：**研究/课程设计完成（第一阶段），未写核心代码，未正式归档，等待独立审核**。真实性等级 **R0_RESEARCH**（仅文献/工具/算法/课程设计文档与文档一致性检查；无新增模拟代码/技术资产/物理验证；既有 Stage 26/27 仍 GEOMETRY_VALIDATED，不提升为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。

### 48.1 研究范围与交付

- 六大知识模块：A 地貌侵蚀基本原理（风化 vs 侵蚀、物理/化学风化、侵蚀—搬运—沉积、坡度/岩性/土壤、高度场表达、物质守恒）；B 水力侵蚀与河流地貌（降雨径流、汇流、沟谷、下切/侧蚀、河道弯曲、泥沙搬运、冲积扇/河漫滩/三角洲、Hydraulic Erosion 局限）；C 重力侵蚀与坡面运动（崩塌/滑坡/滑塌/倾倒/泥石流、堆积体、坡脚侵蚀与失稳；禁止贴图冒充）；D 风力侵蚀与沉积（风蚀、颗粒起动/搬运、风沙沉积、沙丘形成/迁移、长期演化）；E 冰川与海岸侵蚀（冰流/刨蚀/磨蚀/冰碛；海浪侵蚀、岸线变化、海岸沉积）；F 侵蚀沉积三维表现（高度场动态更新、网格变形、泥沙颗粒、水流路径/流速、侵蚀沟、堆积体、剖面、相机）。
- 交付入口：`experiments/TerrainFoundation03/README.md`、`CONVENTIONS.md`、`TERRAIN_TOTAL_INDEX.md`。
- 核心研究：`STAGE28_RESEARCH.md`（全面资料研究；非等距单格面积修正为 \(190.332348\times276.35=52{,}598.3443698\ \text{m}^2\)）、`STAGE28_TOOLS.md`（成熟工具及 GitHub 项目对比）、`STAGE28_ALGORITHMS.md`（算法研究；公式/变量/单位/源汇与真实性分类修正）、`STAGE28_REFERENCES.md`（R-01～R-18 学术参考资料与 DOI/链接/适用范围）、`STAGE28_CURRICULUM.md`（五层 7 门课程 ERO-01～07 × 10 项要素与子阶段；ERO-03 更名“坡面重力再分配与休止角松弛”）、`GAPS/STAGE28_GAP.md`（GAP-191～200）、`STAGE28_ROADMAP.md`（建议 Stage 29～35 后续路线）。
- 证据：`evidence/EVIDENCE_INDEX.md`、`tests/check_stage28_docs.mjs`、`validation/stage28_docs_check.json`（文档/引用结构/GAP/保护一致性检查 18/18 PASS，不冒充技术测试）。
- 独立审核定点修正（TASK-01～05，2026-12-17）：修正水力连续/泥沙质量/Exner 公式与全部变量单位源汇；补全粒子容量公式与 MPM 无量纲—有量纲转换；明确区分图形学 Thermal Relaxation、地貌学热侵蚀（冻土过程）与坡面重力再分配；新增 `STAGE28_REFERENCES.md` 18 条并关联算法章节；核对 Stage 27 非等距网格面积（52,598.3443698 m²）与体积/质量口径；新增引用完整性检查，仍待独立复审，不关闭任何 GAP、不启动 Stage 29。

### 48.2 工具调研与算法结论

- 工具：Blender（GPL，离线资产/渲染验证，非求解器）、Houdini HeightField（商业闭源，影视高度场工作流参考）、Gaea（商业闭源/EULA 限制无头服务，视觉参考）、World Machine（商业闭源，高度图/侵蚀视觉参考）、Landlab（MIT，Python 地貌组件/流路由/SPL/扩散/沉积，优先学习）、Fastscape（顶层 BSD-3-Clause，Fastscapelib 组件 GPL-3.0，优选学习需注意许可）、Badlands（LGPL/GPL 混合，长期流域/沉积演化参考，依赖重）、Three.js（MIT，实时/QA/交互，无侵蚀求解器）；补充 BlenderGIS、WhiteboxTools/Next Gen、RichDEM、AeoLiS（GPL-3.0 风沙过程）、iSOSIA（研究代码，许可未核实）、GOSPL。
- 算法：Hydraulic Erosion（粒子/虚拟管道，物理近似与艺术混合）、Thermal Erosion（休止角/扩散经验近似）、Stream Power Law \(E=KA^mS^n\)（经验降阶长期模型）、Sediment Transport（Shields/MPM + Exner 守恒）、Aeolian Erosion（Bagnold/饱和通量/Exner，CA 对照）、Slope Failure（无限斜坡 FS + 滑移/泥石流近似）、Glacial Erosion（SIA/滑动/磨蚀拔蚀参数化）；补充 Flow Routing/Depression Handling 与 Coastal Shoreline（一线模型）；明确区分物理过程模型、经验模型、艺术近似，动画表现不得冒充物理真实。

### 48.3 课程体系、GAP 与边界

- 五层：L1 基础原理（ERO-01）→ L2/L3 单一过程/搬运沉积（ERO-02～06）→ L4 复杂演化（ERO-03/05/06）→ L5 三维动画（ERO-07）；Stage 29（ERO-01）已于 2026-12-17 通过独立审核并正式归档（见 §49），Stage 30（ERO-02）已于 2026-12-17 通过审核并正式归档（见 §50），Stage 31（ERO-03）已于 2026-12-17 通过技术验收并正式归档（见 §51），Stage 32（ERO-04）已于 2026-12-17 通过技术验收并正式归档（见 §52），Stage 33（ERO-05）已于 2026-12-19 通过技术验收并正式归档（见 §53，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，真实性 P2_TEACHING_APPROXIMATION），Stage 34 及后续对应阶段**仍未启动**；Stage 28 内部 28-R1 完成，28-R2 等待独立审核，28-R3 不启动。
- **新增 GAP-191～200 全部 OPEN**（侵蚀核心求解器/数据契约与质量账本、非等距 dx/dy 算法、水力基准、重力失稳、风蚀、冰川/海岸、三维表达、参数台账、工具许可/环境、真实性自动治理）；**GAP-182～190 及历史 GAP 均保持 OPEN**，不关闭/不合并/不重编号。
- 保护：未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）、未修改/覆盖 Stage 23～27 归档成果、未新建仓库、未写核心代码/侵蚀引擎/Demo、未把植被/道路/隧道/建筑/桥梁工程耦合混入；与 Stage 26/27 关联为只读初始条件与数据契约，与机械/桥梁通用模块仅保留未来接口关联，不迁移其工程/运动学等级。

## 49. 第二十九阶段 · 地貌侵蚀基本原理与高度场守恒（Stage 29 / ERO-01）

> 分支 `learning/terrain-foundation-04`；基线 `2339c06f8b8953967c77b45e996d132cfea07b8c`（Stage 28 最终 HEAD）；实验目录 `experiments/TerrainFoundation04/`。阶段状态：**已通过独立审核，正式归档**（归档日期 2026-12-17；归档前历史状态：开发完成，等待独立审核（未正式归档）；最终审核提交 SHA `890cd583d6dbf4b588059095983915e24bcc10f2`；不启动 Stage 30）。真实性等级 **P1_KINEMATIC_MASS_TRANSFER**（仅 DEM 几何契约、D8 拓扑、Priority-Flood、汇流与体积/质量代数账本；不是真实水文/侵蚀/泥沙模拟；未达 PHYSICS_VALIDATED/ENGINEERING_VALIDATED）。

### 49.1 交付与实现

- 统一数据契约：`STAGE29_DATA_CONTRACT.md`、`src/grid_contract.js`（`terrain-erosion-grid-v1`；独立 `dx_m`/`dy_m`、`cellArea_m2=dx*dy`、`rowOrder=south_to_north`、`nodata=null`、`samplingLayout=cell_centered|grid_nodes`、来源/许可/精度/真实性/哈希；Stage 27 只读适配）。
- Stage 27 真实 DEM 只读接入：17×17 节点，`dx=190.332348 m`、`dy=276.35 m`、单格面积 52,598.3443698 m²；物理网格足迹 13,465,176.1586688 m²（16×16），采样计费包络 15,200,921.5228722 m²（17×17）；X 范围 3045.317568 m、Y 4421.6 m；源文件/高程哈希运行前后不变。
- 算法：`STAGE29_ALGORITHMS.md`、`src/terrain_algorithms.js`：非等距中心/单侧差分坡度坡向、D8 物理坡降与平坦区 BFS/环流检测、Priority-Flood 填洼、Kahn 拓扑汇流累积、体积/填洼/质量代数账本；未实现 D∞/MFD/破洼/侵蚀引擎。
- 工具调研/对照：`STAGE29_TOOLS.md`；Landlab 2.12.0（4/4 PASS：LL-01～03 为数值逐格对照，LL-04 为 `cell_area_at_node` 语义差异核对，不宣称面积总和一致）、WhiteboxTools 二进制 v2.4.0（3/3 PASS，含 BreachDepressions 非物理异常检测并拒绝）；RichDEM/TauDEM/GRASS GIS/GDAL 等未实际运行原因与许可（GPL/MIT）记录清晰。
- 学术参考：`STAGE29_REFERENCES.md` R29-01～R29-06（D8、D∞、MFD、Priority-Flood、伪洼地/内插、有限差分，DOI 经 Crossref 核验）+ O-01～O-08 官方文档/数据；关联研究/算法章节。
- 真实 DEM/账本：`STAGE29_MASS_LEDGER.md`、`STAGE29_EXPERIMENTS.md`；真实窗口 open_edge 填洼 changed=0/filledVolume=0（仅该小窗口，不推广），账本守恒；5×5 合成洼地中心 0→4 m、体积 400 m³；质量教学算例 ρb=1590 kg/m³、636,000 kg。
- Blender 4.5.10 LTS（4/4 PASS）与 Three.js r160 headless Chrome（10/10 PASS，7 张截图）读取同一 `data/stage29_visualization_payload.json` 与 `data/compare_square_5x5.json`，科学尺度 1:1、哈希一致、显示不修改科学数据；真实 DEM 填洼差异为 0，差异展示仅用合成夹具，不伪造。
- 自动化检查：算法 22/22、真实 DEM 6/6、节点权重/汇流 8/8、节点体积账本 7/7、几何负向 15/15、Landlab 4/4、Whitebox 3/3、Blender 4/4、Three.js/跨引擎 10/10、文档 21/21；全量汇总 **100/100 PASS**（`experiments/TerrainFoundation04/validation/stage29_test_summary.json`）；文档/引用/索引/GAP/保护检查见 `validation/stage29_docs_check.json`（仅结构检查，不代表物理验证）。TASK-06/07/08 修正均已纳入最终审核提交 `890cd583d6dbf4b588059095983915e24bcc10f2`。

### 49.2 GAP、保护与边界

- 新增 **GAP-201～207 全部 OPEN**（D∞/MFD 未实现、破洼/平坦策略、真实 DEM 代表性/局部投影、工具对照/许可、质量参数、三维表达/时间轴、河网/边界策略）；**GAP-182～190、GAP-191～200 及历史 GAP 全部保持 OPEN**，未关闭/合并/重编号。
- 保护：未修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）；未修改/覆盖 Stage 26/27/28 目录；Stage 27 源文件 SHA 不变；3 个用户 `.miora` 未提交；Stage 29 已正式归档，Stage 30 仍未启动。
- 证据入口：`experiments/TerrainFoundation04/evidence/EVIDENCE_INDEX.md`、`README.md`、`CONVENTIONS.md`、`STAGE29_GAP.md`、`STAGE29_REPORT.md` §0、`validation/stage29_test_summary.json`、`validation/stage29_docs_check.json`。

### 49.3 知识复用入口（后续河流/山体侵蚀、泥石流、地貌沉积）

Stage 29 归档成果可作为后续 ERO-02～07 的**地形计算基础**直接检索，但不得当作已验证的完整物理模型：

- DEM 数据契约与网格面积权重：`STAGE29_DATA_CONTRACT.md`、`src/grid_contract.js`、`validation/stage29_node_area_weights.json`；明确 `cell_centered` 与 `grid_nodes`，节点控制面积角 A/4、边 A/2、内 A。
- 坡度与坡向、D8 流向、Priority-Flood、汇流累积：`STAGE29_ALGORITHMS.md`、`src/terrain_algorithms.js`、`validation/stage29_algorithm_tests.json`、`validation/stage29_real_dem_check.json`。
- 体积与质量账本：`STAGE29_MASS_LEDGER.md`、`validation/stage29_node_volume_ledger.json`、`validation/stage29_task06_summary.json`；`ΔV=Σ((z_after−z_before)*w_k)`，`volumeLedger` 15 字段几何一致性检查。
- 成熟工具对照：`STAGE29_TOOLS.md`、`validation/landlab_comparison.json`、`validation/whitebox_comparison.json`；Landlab 3 项数值对照 + 1 项语义核对，WhiteboxTools 3/3 含非物理输出拒绝。
- Blender/Three.js 同源验证：`STAGE29_EXPERIMENTS.md`、`evidence/EVIDENCE_INDEX.md`、`validation/blender_report.json`、`validation/threejs_report.json`；同一 payload、哈希一致、显示不改科学数据。
- 真实性边界与未解决 GAP：真实性 `P1_KINEMATIC_MASS_TRANSFER`，仅为 DEM 几何/拓扑/代数账本，不是水文/侵蚀/泥沙物理模拟；GAP-201～207 与 GAP-182～200 全部 OPEN，见 `00_Overview/GAPS.md` 与 `experiments/TerrainFoundation04/STAGE29_GAP.md`。
- Stage 28 依赖：Stage 29 以 Stage 28 最终 HEAD `2339c06f8b8953967c77b45e996d132cfea07b8c` 为基线，继承 ERO-01～07 课程设计与工具调研，Stage 27 真实 DEM 只读接入；不启动 Stage 30、不新增未经审核算法。

## 50. 第三十阶段 · 水力侵蚀与河流地貌基础研究（Stage 30 / ERO-02）

> 分支 `learning/terrain-foundation-05`；基线 `d93430a4e1ce7442d3448a551a1121145c8e88aa`；实验目录 `experiments/TerrainFoundation05/`。阶段状态：**已通过审核，正式归档**（归档日期 2026-12-17；归档前历史状态：研究完成，等待独立审核（未正式归档））；性质：研究、知识整理、技术路线评估；**不开发完整侵蚀算法、不制作正式样片、不做物理验证**。真实性等级 **R0_RESEARCH**（未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。

### 50.1 交付与研究结论

- 六份研究/评估报告：`STAGE30_RUNOFF_RESEARCH.md`（径流形成：控制体拆分为地表/土壤/合并，入渗为内部通量并在合并控制体抵消，水量平衡速率/累计形式、超渗/饱和产流、降雨盈余、变量单位、Manning n 量纲 s·m⁻¹ᐟ³ 及经典公式与阻力闭合区分、Landlab 坡面流组件研究；明确 **Stage 29 D8 汇流不是水流流量**）、`STAGE30_RIVER_GEOMORPHOLOGY.md`（河床下切≠河岸侧蚀、中心线变化≠高程变化、几何变化≠过程模拟）、`STAGE30_EROSION_MODELS.md`（USLE/RUSLE、SPL、Stream Power 三指标 \(\Omega_{\mathrm{total}}\) W / \(\Omega\) W/m / \(\Omega/B\) W/m² / \(\omega\) W/m²（整段总功率须乘河段长度，功率指标≠侵蚀速率）、Shields/MPM/Wong-Parker、Exner、浅水与 Manning 公式单位/适用条件；经验/过程/几何三类对照）、`STAGE30_TOOLS_RESEARCH.md`（9 类工具官方资料核对；FastScape 许可分层；CAESAR-Lisflood DOI；Landlab 三组件阻力参数；区分 6 类工具能力）、`STAGE30_3D_VISUALIZATION_DESIGN.md`（科学/视觉数据分离、场组织、时间序列、Blender/Three.js/Remotion 路线）、`STAGE30_TECHNICAL_ASSESSMENT.md`（模型/工具对比矩阵、工具覆盖与类型区分、公式与单位审核摘要、OverlandFlow vs D8 有条件结论与选型建议）。
- 引用与证据：`STAGE30_REFERENCES.md`（R-30-01～20、O-30-01～15、S-30-01～02）；`evidence/EVIDENCE_INDEX.md`；所有来源标注访问日期与支撑结论。
- 与 Stage 29 衔接：继承 `terrain-erosion-grid-v1`、独立 dx/dy、节点控制面积、D8/Priority-Flood、`massLedger`；**未修改 Stage 29 任何文件**；接口不足（降雨/入渗/糙率/河道中心线）记录为兼容性 GAP-208/GAP-210；Landlab 非等距网格（dx=190.332348 m，dy=276.35 m）适配未验证，仅提出 A1～A7 适配实验设计。
- 工具核对要点：Landlab（MIT，`StreamPowerEroder` 源码 \(E=KA^mS^n-sp_{crit}\)，无 sediment flux 表述；`OverlandFlow`/`OverlandFlowBates`/`KinwaveImplicitOverlandFlow` 静态源码核对，未运行）；CAESAR-Lisflood（CSDMS 条目确认，论文 DOI `10.1002/esp.3478`，Earth Surface Processes and Landforms 38(15), 1897–1906, 2013；原 GitHub URL 404，未安装运行）；CHILD（CSDMS，TIN，许可待核）；Badlands（LGPL-3.0+，长期演化）；FastScape（**顶层 BSD-3-Clause；核心依赖 fastscapelib-fortran 与 fastscapelib 为 GPL-3.0**，运行时依赖 xarray-simlab BSD-3/numba BSD/numpy BSD-3，不得由顶层 BSD 推断整个依赖栈为 BSD，法务待确认）；GRASS GIS `r.sim.water`（Saint Venant 坡面流，输出水深/流量；`rain` = rainfall excess 源项）；WhiteboxTools（已标记 legacy 迁移 Next Gen）；Whitebox Next Gen（open-core，700+ 工具，非 LEM）。
- 文档一致性检查：`tests/check_stage30_docs.mjs` → `validation/stage30_docs_check.json`（20 项：结构/引用/GAP/保护 + 控制体与入渗抵消、\(G_{\mathrm{in}}\)/\(D\) 方向、Stream Power 三定义、Manning 经典/阻力闭合区分等关键公式表述；不代表物理验证，不能替代人工公式审核）。
- 审核修正记录：第一轮 TASK-01～06（水量平衡量纲、Manning n 单位、OverlandFlow 研究、FastScape 许可分层、CAESAR DOI、公式单位表）；第二轮 TASK-07～09（控制体拆分与入渗抵消、Stream Power 三定义与量纲、Manning 经典关系与阻力闭合区分）；TASK-10（\(G_{\mathrm{in}}\) = 外部地下水进入土壤控制体的输入、\(D\) = 离开土壤控制体的输出，土壤水向地下水补给计入 \(D\)、毛管上升计入 \(G_{\mathrm{in}}\)）；归档前历史状态为研究完成、等待独立审核（未归档）；现已通过审核并正式归档（归档日期 2026-12-17，依据提交 `5807ba899c084c6d168b63b5a3b842c94134cef2` 与 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`），仍属 R0_RESEARCH。

### 50.2 GAP、保护与边界

- 新增 **GAP-208～214 全部 OPEN**（产流/契约字段、侵蚀/输沙求解器与参数、河岸侧蚀/曲流、工具运行与许可、三维动画契约、泥沙供应/参数场、非等距多过程耦合）；**GAP-182～207 及历史 GAP 全部保持 OPEN**。
- 保护：未修改 `main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）；未修改 Stage 26/27/28/29；Stage 29 归档提交 `ac61dabbaf710233470267dbb91a32dc57e4b43f` 未改；3 个用户 `.miora` 未提交；Stage 30 已通过审核并正式归档（2026-12-17，仅同步状态与索引，不改统计口径）；Stage 31 已通过技术验收并正式归档（2026-12-17，仅同步状态与索引，不改统计口径）；Stage 32 已通过技术验收并正式归档（2026-12-17，见 §52，仅同步状态与索引，不改统计口径）；Stage 33 已通过技术验收并正式归档（2026-12-19，见 §53，仅同步状态与索引，不改统计口径）；未启动 Stage 34。
- 边界：严禁声称已实现真实水力侵蚀/河流地貌演化/泥沙输运/通过物理验证；高度变化≠泥沙输运量（需 Stage 29 `massLedger` 的 \((1-\lambda)\) 换算）；不能通过修改高度贴图声称完成真实水力侵蚀。
- 证据入口：`experiments/TerrainFoundation05/README.md`、`STAGE30_REPORT.md`、`STAGE30_GAP.md`、`evidence/EVIDENCE_INDEX.md`、`validation/stage30_docs_check.json`。

### 50.3 正式归档记录（2026-12-17）

- 审核通过日期 2026-12-17；正式归档日期 2026-12-17；审核依据：TASK-11 内容提交 `5807ba899c084c6d168b63b5a3b842c94134cef2` 与最新验证证据提交 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`（归档前复核远程 HEAD）。
- 文档一致性检查 `validation/stage30_docs_check.json`：20/20 PASS（D-01～D-20），仅文档/结构/关键表述检查，**不代表物理验证**，不替代人工科学审核。
- 真实性等级保持 **R0_RESEARCH**；阶段性质为研究与知识整理，不代表物理验证或算法验证。归档不新增科学内容、不改公式与数值例子、不关闭 GAP-208～214、不改其他阶段状态与统计口径。

## 51. 第三十一阶段 · 坡面重力再分配与休止角松弛（Stage 31 / ERO-03）

> 分支 `learning/terrain-foundation-06`；从 Stage30 归档 HEAD `e8a46fa46f863d105dab94d8ee3ae86402794953` 创建；实验目录 `experiments/TerrainFoundation06/`。**技术验收通过（2026-12-17）**，最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`。阶段状态：**已通过技术验收，正式归档（归档日期 2026-12-17；归档前历史状态：开发完成 / 最终审核修正已完成 / 等待再次独立审核（未归档））**。真实性逐项 **P1/P2**（运动学/经验与极限平衡判据）；**物理模型验证、真实参数标定、多过程物理耦合均未完成**，归档不构成物理或工程验证。

### 51.1 交付与验收证据

- 交付：非等距网格上的休止角松弛（面积加权、多邻居来源上限、开放/封闭边界、NoData、floor、同步/顺序）、线性/非线性坡面扩散对照、无限斜坡安全系数 FS、受控滑移—堆积运动学质量转移、同源可视化 payload；只读复用 Stage29 `terrain-erosion-grid-v1`，未修改 Stage29。
- 自动化证据：`node tests/run_all.mjs` → `logs/stage31_tests.log`、`validation/stage31_test_summary.json`（**86/86 PASS，0 FAIL**）；几何独立验证 `RF6-GEO-01～06` 直接断言面长预期/实际，不依赖账本闭合；逐源账本 `sourceDetails[]` 可分别核对。
- 三维证据：Three.js r160 几何投影 `renders/stage31_terrain_3d.html`；`logs/stage31_render.log` 8/8 CHECK PASS；HTML/payload/日志同源 hash `412465db…` 一致。该页不是 WebGL/Blender 光栅渲染。
- 修正链：TASK-REVIEW-FIX-01～06 已完成；修正前后对比 `evidence/REVIEW_FIX_DIFF.md`，冻结副本 `evidence/pre_fix_baseline/` 与 `evidence/pre_fix_baseline/round2/`。

### 51.2 边界、GAP 与保护

- 能力边界：已实现坡面扩散、休止角松弛、滑移—堆积运动学质量转移、无限斜坡 FS 判据；**未完成**完整滑坡物理验证、真实参数标定、多过程物理耦合、Landlab/Badlands/TRIGRS 完整实际对照。FS<1 只是稳定性判据，不生成滑速/滑距/堆积范围。
- GAP：GAP-194/197/198/199/200/214 与 GAP-208～214 全部保持 **OPEN**；GAP-182～207 及历史 GAP 未改，未关闭、未合并、未重编号。
- 保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage26～30、Stage30 归档状态与验证证据未改；未修改已验收算法、参数、数据契约、测试与历史日志；未创建 Stage32。
- TERR 统计口径不变：Stage31 归档**不改变** `13 / 7 / 0 / 6`，ERO-03 不计为已完成课程。
- 证据入口：`experiments/TerrainFoundation06/README.md`、`STAGE31_REPORT.md`、`STAGE31_GAP.md`、`evidence/EVIDENCE_INDEX.md`、`logs/stage31_tests.log`、`logs/stage31_render.log`。归档完成后停止，等待用户审核。

## 52. 第三十二阶段 · 风力侵蚀、沙丘形成与迁移（Stage 32 / ERO-04）

> 分支 `learning/terrain-foundation-07`；从 Stage31 正式归档提交 `269378bdda0055d79ab56f6ecce7f8f4a691939f` 创建；实验目录 `experiments/TerrainFoundation07/`。**技术验收通过（2026-12-17）**，技术验收基线（最终验收 HEAD）`d264a6674a28d0bae95123f46d2e1d4a3e102282`。阶段状态：**已通过技术验收，正式归档（归档日期 2026-12-17；归档前历史状态：开发完成 / 已按 TASK-STAGE32-FIX-01 与 FIX-02 完成审核修正 / 等待独立审核（未正式归档））**；归档提交为 `docs(stage32): formally archive ERO-04 technical stage`（`296f8635dc6947ab36fb91db2781c74bd757215d`，分支 `learning/terrain-foundation-07`）。真实性等级 **P2_EMPIRICAL_PROCESS**（风场经验关系、阈值/Bagnold 经验闭合、饱和松弛教学模型；坡度—风速反馈为未标定教学启发式；CA 对照为 P0/P1 教学近似）；**不是** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`，归档不构成物理或工程验证。

### 52.1 交付与验收证据

- 交付：风场/摩阻速度、Bagnold 起动阈值与饱和通量、饱和松弛、1D/2D Exner 有限体积教学原型（非等距 `dx/dy`、`cell_centered`/`grid_nodes`、NoData、风向旋转/交替/斜向风、有限沙源）、夹零更新共享函数、1D 沙板 CA 对照、同源三维可视化 payload；只读复用 Stage29 `terrain-erosion-grid-v1`，未修改 Stage29。
- 自动化证据：`node tests/run_all.mjs` → `logs/stage32_tests.log`、`validation/stage32_test_summary.json`（**67/67 PASS，0 FAIL**：W 11 / D1 17 / D2 24 / CA 9 / V 6）。
- 三维证据：Three.js r160 几何投影 `renders/stage32_dune_3d.html`（439942 字节，sha256 `8646667899ae29d1…`）；`logs/stage32_render.log` **10/10 一致性检查 PASS**；载荷 `data/stage32_visualization_payload.json` 内嵌哈希 `c21f93db00931a60…` 一致；`validation/stage32_cross_engine_report.json` 记录 `webgl_raster_executed=false`。该页使用 **Canvas 2D** 绘制几何投影，**不是 WebGL 光栅渲染**；**Blender 未安装、未运行**（`blender.executed=false`），无 Blender 截图或跨引擎像素对照。
- 修正链：TASK-STAGE32-FIX-01（夹零量非负诊断语义、2D 斜向风有效输运距离上限、CA 真实整数沙板初始状态与量化误差单列）与 TASK-STAGE32-FIX-02（稳定性科学口径复核，方案 B：参考步长启发式）。

### 52.2 边界、GAP 与保护

- 能力边界：已实现风场 → 起动 → 输沙通量 → 侵蚀/沉积 → 沙丘形态变化与迁移的教学链路与质量账本；**稳定性口径** `dtMax_s` 基于全局 `h_ref=max(h_k)` 与实际有效输运距离 `ds=A/W_eff`，仅为参考步长启发式（`dtMaxGuarantee=none_reference_heuristic_only`），**不构成逐控制体局部 CFL 周转保证**，未实现逐单元局部步长约束（方案 A），负厚度由有限沙源截断保护。
- 尚未完成：AeoLiS/Landlab 实际运行与数值对照、参数标定（`A`/`C_B`/`L_s`/`beta` 等均为合成教学值）、活性层厚度演化、多过程物理耦合、Blender/WebGL/Remotion 完整对照、真实风洞/野外观测验证。不得描述为已完成真实物理验证或工程预测。
- GAP：GAP-195/197/198/199/214 与全部历史 GAP 保持 **OPEN**，未关闭、未合并、未重编号；归档不改变任何 GAP 状态。
- 保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage26～31 及 Stage31 归档状态与证据未改；未修改已验收算法、参数、源代码、数据契约、测试与运行日志；Stage33 当前状态见 §53，未启动 Stage34。
- TERR 统计口径不变：Stage32 归档**不改变** `13 / 7 / 0 / 6`，ERO-04 不计为已完成课程。
- 证据入口：`experiments/TerrainFoundation07/README.md`、`STAGE32_REPORT.md`、`STAGE32_GAP.md`、`evidence/EVIDENCE_INDEX.md`、`logs/stage32_tests.log`、`logs/stage32_render.log`。归档完成后停止，等待独立审核。

## 53. 第三十三阶段 · 冰川运动与冰川侵蚀（Stage 33 / ERO-05，V12 + M6，已通过技术验收 / 正式归档）

> 分支 `learning/terrain-foundation-08`（Stage33 正式归档分支；源于 Stage32 归档 `b4a9de7d`）；实验目录 `experiments/TerrainFoundation08/`。**正式验收结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；技术验收通过并正式归档（归档日期 2026-12-19；归档前历史状态：开发完成 / 已完成 TASK-STAGE33-04 整体最终验收准备 / 等待独立审核（未正式归档））**；归档前基线（最终验收准备 HEAD）`0c5c3088e338d8363bb68dfd2976f97c917d590b`；归档提交 `aa18371ac9c8e5e337bd9c74988d6278c521f034` — `docs(stage33): formally archive ERO-05 glacier dynamics`（回填提交为分支最终 HEAD，其自身 SHA 不预写，以远程 ref 的 `git rev-parse` 为唯一判定依据）。前序分支 `learning/terrain-foundation-08-final-acceptance-prep`（基线 `905cfc2ca30657ccadf21e08e713b97f02127d93`）、`…v12-m6-fix05-final`（基线 `2317cf3a061439742110799794c3115ba2158268`）、`…fix04-final`、`…fix03-final`、`…fix02`、`…fix01`、`…m6-01`（审核基线 `9591f0604ea81089883387b13ad6b96d80e731b0`）。阶段状态：**M1–M5 教学求解器与 FIX-02～FIX-07 已完成；V12-BUELER-1D PASS、V12-CISM NOT_RUN、原始 V12 NOT_RUN；M6 真实数据动态可视化原型完成并完成 FIX-01～FIX-05 校验加固；TASK-STAGE33-04 最终验收准备完成；TASK-STAGE33-05 正式归档完成**。归档不代表完成真实冰川预测/标定/CISM 对照/Blender 实际导入/Cycles 渲染/外部科学专家审阅；不启动 Stage34。真实性保持 **P2_TEACHING_APPROXIMATION**，不是 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

### 53.1 交付与验证证据

- 求解器：1D SIA/Glen + SMB + Weertman 型滑动 + 独立侵蚀/概念沉积账本；四账本分离，表面下降≠基岩侵蚀。稳定性为经验性保守步长控制，不是严格全局稳定证明。
- V12 拆分：`V12-BUELER-1D` 32/32 PASS（Bueler 2005 Result 2 一维等温 SIA 相似解；γ=1/11、`h1` SI 单位 `m·s^γ`、三组网格、冰缘钉扎误差主导、体积闭合）；`V12-CISM` NOT_RUN（官方 `CISM/cism`、2.0.x/论文 v2.1、Fortran/CMake/netCDF，未安装未运行；2D 径向测试非本 1D 直接对照）。**原始 V12 占位保持 NOT_RUN，不因 Bueler 子项 PASS 改写为整体 PASS。**
- M6 数据层：`stage33-visualization-v1` 契约、13 通道、60 帧真实 `solver.history`、Three.js 本地 vendored viewer、Blender 导入脚本。FIX-01 后 Schema 由本地锁定版验证器 `stage33-jsonschema-lite-v1` 真正解释执行；缺失诊断不再静默补零，零值须有显式模块关闭契约与逐帧来源标记；Blender 基底前后排/冰体四排逐帧更新，逐帧时间元数据独立可读，FPS 映射显式。FIX-02 抽出唯一通道身份源 `CHANNEL_IDENTITY.json`，JS/Python 双端对共享 fixture、非法输入与正向输入判断一致；FIX-03 为 13 通道逐一绑定 `allowed_source_policies`，强制六项时间元数据，加固 Python 异常安全；FIX-04 对齐 Python 与 Schema 全部必需字段/范围/额外字段规则，修复超大整数 OverflowError，将 cell/face/scalar/categories 布局统一到唯一身份文件（`V_ice` 保持 Schema 独立字段），共享 fixture 扩至 31 类 + 16 类数值/布局边界，双端判断一致；FIX-05 对齐 Python `_check_int()` 与 JS 有限 Number 整数语义（拒超大整数，不引入 2^53 安全整数限制），新增 4 类整数字段超大值共享 fixture + 15 项整数边界双端测试，共享 fixture 达 35 类，双端判断一致。**Blender 本体未安装，实际导入 NOT_RUN。**
- M6 浏览器烟测 20/20 PASS；3 张帧截图、3 张画布截图与 30 帧帧步进 MP4（`m6_demo_frame_step.mp4`，由真实 JSON 帧逐步渲染合成，明确非实时录屏、非成片）。
- 全量回归：`node tests/run_all.mjs` → `outputs/test_log.json` / `test_summary.md`，FIX-05 后 **64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**（NOT_RUN：原始 V12 占位、V12-CISM、Blender 实际导入）。专项：M6 9 组 PASS、Blender 静态/数据 2 组 PASS + 1 组 NOT_RUN、双端一致性 8 组 PASS（35 类共享 fixture + 21 类原负向 + 32 类畸形边界 + 9 类数值边界 + 7 类布局/来源边界 + 15 类整数边界 + 3 组正向 + 2 类输入错误）、浏览器烟测 20/20 PASS。M6 载荷两次生成 SHA 同为 `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`，60 帧，冰残差 `-2.328e-10 m³`、碎屑残差 `-1.066e-14 m³`。

### 53.2 边界、GAP 与保护

- 能力边界：P2 教学近似；未标定、未做真实冰川数据同化、未运行 CISM/Glimmer、未做 Blender 实渲染或影视级成片 QC。冰碛/沉积为概念账本，非真实沉积动力学；显示垂直夸张与侵蚀/沉积柱归一化只用于可见性，不改物理值。
- GAP：所有历史 GAP 保持 **OPEN**，未关闭/合并/重编号；V12、M6、FIX-01～FIX-05 进展写入 `STAGE33_GAP.md` §11/§12/§13/§14/§15/§16，TASK-STAGE33-04 审计进展写入 §16b。
- TASK-STAGE33-04 最终验收准备：统一验收矩阵 `STAGE33_FINAL_ACCEPTANCE_MATRIX.md`（12 部分、六层证据分级）、开放项 `STAGE33_FINAL_OPEN_ITEMS.md`（当前无 BLOCKER）、建议 `STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`（`READY_WITH_DISCLOSED_LIMITATIONS`）；本轮 5 测试入口真实复跑，64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN（`2026-12-19T08:24:41.015Z`），M6 载荷 SHA `dd1a32a9…` 一致，NOT_RUN 如实保留。不得复制历史结果冒充本轮。
- 保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改；Stage26～32 归档与 Stage28 原始文档未修改；M1–M5 求解器核心方程/算法与 V12 数值结果未改；M6 双端校验器实现未改；未降低断言/删测试/改口径；未启动 Stage34。Stage33 已于 2026-12-19 由 TASK-STAGE33-05 正式归档，详见 §53.3。

### 53.3 正式归档（TASK-STAGE33-05，2026-12-19）

- 正式验收结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；真实性 **P2_TEACHING_APPROXIMATION**（不升级）。归档分支 `learning/terrain-foundation-08`（原 HEAD `65acd95` 为归档前基线 `0c5c308` 的直系祖先，以 `--ff-only` 快进纳入全部已审核历史，未覆盖/强推/改写提交）；归档提交 `aa18371ac9c8e5e337bd9c74988d6278c521f034` — `docs(stage33): formally archive ERO-05 glacier dynamics`（回填提交为分支最终 HEAD，其自身 SHA 不预写，以远程 ref `git rev-parse` 为唯一判定依据）。
- 沿用已审核证据（**非归档任务重跑**）：全量 64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN（`2026-12-19T08:24:41.015Z`）；V12-BUELER-1D 32/32 PASS；V12-CISM / 原始 V12 / Blender 实际导入 NOT_RUN；M6 9 组 PASS、双端 8 组 PASS、Blender 静态/数据 2 PASS + 1 NOT_RUN、Three.js 烟测 20/20 PASS；M6 载荷 SHA `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。
- 必须披露限制：真实冰川数据标定/同化/对照未完成；CISM/Glimmer 独立对照未运行；Blender 实际导入未运行；Cycles 深入学习与渲染未完成（FUTURE_LEARNING）；严格全局稳定性证明未完成；完整 2D SIA 求解器未完成；真实沉积动力学未完成；外部科学专家审阅未完成。
- GAP：所有历史 GAP 保持 OPEN，未关闭/合并/重编号/删除；开放项分类见 `STAGE33_FINAL_OPEN_ITEMS.md`（当前无 BLOCKER）。归档报告 `STAGE33_ARCHIVE_REPORT.md`。
- 保护核验：`main` `2e090561…`、Stage26～32 归档与 Stage28 原始文档未改；M1–M5 核心方程/数值、V12 数值、M6 校验器未改；未安装 CISM/Blender；Stage34 未启动。
- 证据入口：`experiments/TerrainFoundation08/README.md`、`STAGE33_ARCHIVE_REPORT.md`、`STAGE33_V12_BUELER_VALIDATION.md`、`STAGE33_V12_CISM_RESEARCH.md`、`STAGE33_VISUALIZATION_DATA_CONTRACT.md`、`STAGE33_M6_VISUALIZATION.md`、`STAGE33_FIX01_REPORT.md`～`STAGE33_FIX05_REPORT.md`、`STAGE33_TEST_REPORT.md`、`STAGE33_GAP.md`、`STAGE33_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE33_FINAL_OPEN_ITEMS.md`、`STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`、`outputs/m6_dual_validation_log.json`、`outputs/visualization/viewer_evidence/`。归档完成后停止，等待独立审核。

## 54. 第三十四阶段 · 海岸侵蚀、岸线变化与沉积（Stage 34 / ERO-06，ARCHIVED）

> 正式开发分支 `learning/terrain-foundation-09`（基线 Stage33 归档 HEAD `7ff90d107b3819971a33a65f6aa85fe64b6769c7`，归档前 HEAD `057243cecccf66772ae33a98fe6d07948acac8dc`，保留不删除）；归档分支 `archive/stage34-ero-06`；实验目录 `experiments/TerrainFoundation09/`。真实性 **P2_EMPIRICAL_PROCESS**（CERC 经验 + 一线降阶模型，未标定，非工程岸线预测）。状态：**ARCHIVED**（2026-12-19 由 `TASK-STAGE34-ARCHIVE-01` 正式归档，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；V14 保持 PARTIAL；不启动 Stage35）。

### 54.1 交付与验证证据
- 核心：CERC 沿岸输沙 + 一线岸线模型 + 简化海滩剖面（几何表达层）+ 泥沙收支账本；零外部依赖、SI 单位、确定性；数据契约 `stage34-coastal-v1` + JSON Schema。
- 验证（FIX-02 后）：`node tests/run_all.mjs` **50 项 = 49 PASS + 1 PARTIAL（V14）+ 0 FAIL**；FIX-01 全部测试无回退；V14-N1…N6 负向测试全部拒绝错误映射；解析解 L1=6.32e-5/L2=1.27e-4/L∞=4.68e-4；确定性 SHA256 一致。
- 可视化：Three.js 数据驱动动态海岸（岸线进退/剖面/波向/输沙/侵蚀沉积/账本/时间轴），FIX-02 后浏览器烟测 13/13 PASS；Blender 同源导入 + 重开 + Cycles 视觉渲染 10/10 PASS（`evidence/cycles_fix01.png`），Blender 实跑非 NOT_RUN。
- 证据入口：`experiments/TerrainFoundation09/README.md`、`STAGE34_FINAL_REPORT.md`、`STAGE34_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE34_TEST_REPORT.md`、`outputs/test_log.json`、`evidence/EVIDENCE_INDEX.md`、`evidence/v14_geometry_mapping_fix02.json`、`evidence/viz_qa.json`、`evidence/blender_qa.json`。

### 54.2 边界、GAP 与保护
- 边界：未标定、无真实波浪数据、无波浪传播/折射、无跨岸输沙与沙坝/沙嘴三维演化；Bruun 类海平面关系仅条件性几何表达；不适用岩岸/风暴/工程岸线设计。Stage27 海岸几何只读且 `GEOMETRY_VALIDATED` 不传递。FIX-02 后 V14 为 PARTIAL：Stage27 仅 beach/rock_cliff 两类、与 Stage34 无一一单元对应；特征点映射可失败验证通过，第三类缺失登记为 OPEN_GAP。
- GAP：所有历史 GAP 保持 OPEN，未关闭/合并/重编号；Stage34 进展仅写入 `STAGE34_GAP.md`。开放项分类见 `STAGE34_FINAL_OPEN_ITEMS.md`（无 BLOCKER）。
- 保护：`main` 保持 `2e090561…` 未改；Stage26～33 归档与 Stage28 原始文档未改；Stage27 海岸资产 SHA256 未变；未安装大型求解器；Stage34 已于 2026-12-19 正式归档（见 §54.3），未启动 Stage35。归档结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，归档前最终建议 `READY_WITH_DISCLOSED_LIMITATIONS`。

### 54.3 正式归档记录（TASK-STAGE34-ARCHIVE-01）
- 归档分支：`archive/stage34-ero-06`，从开发 HEAD `057243cecccf66772ae33a98fe6d07948acac8dc` 创建；归档提交信息 `archive(stage34): preserve ERO-06 accepted deliverables`，自身 SHA 不预写，以 `git rev-parse origin/archive/stage34-ero-06` 判定。
- 阶段状态：`ARCHIVED`；主题：`ERO-06：海岸侵蚀、岸线变化与沉积`；结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；真实性仍为 `P2_EMPIRICAL_PROCESS`。
- V14 保持 `PARTIAL`，V14-N1…N6 负向测试与第三类地貌/一一单元对应两项 OPEN_GAP 原样保留；不把 PARTIAL 写成 PASS，不升级真实性。
- 归档记录：`experiments/TerrainFoundation09/STAGE34_ARCHIVE_REPORT.md`、`STAGE34_ARCHIVE_MANIFEST.md`、`STAGE34_FIX_RECORDS.md`。仓库无顶层 `archive/` 规范，沿用 Stage27/33 实验目录内归档惯例，不另建重复目录。
- 保护核验：`main`、Stage26～33 归档、Stage27 原始几何、Stage28 原始课程文档、Stage30/32/33 求解器均未改；历史 GAP 全 OPEN；开发分支保留；Stage35 未启动。

## 55. 第三十五阶段 · 侵蚀沉积过程的三维表现与综合动画（Stage 35 / ERO-07，正式验收通过 / 已归档）

> 任务 `TASK-STAGE35-ERO-07-01`（开发）→ `TASK-STAGE35-ERO-07-FIX-01-CONTINUE`（FIX-01）→ `TASK-STAGE35-ARCHIVE-01`（正式归档）；开发分支 `learning/terrain-foundation-10-fix-01`（FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`；原始分支 `learning/terrain-foundation-10` @ `3662f14f965c71dbf03ab6c8f93a76bf3545c94d` 保留）；归档分支 `archive/stage35-ero-07`（从 FIX-01 最终开发 HEAD 创建）；基线 `archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`（未变）；实验目录 `experiments/TerrainFoundation10/`。状态：**正式验收通过，已归档（ARCHIVED）**。验收结论：**ACCEPTED_WITH_DISCLOSED_LIMITATIONS**（带披露限制验收，不代表 GAP-215～224 已关闭）。真实性等级原样保留：Stage29 `P1_KINEMATIC_MASS_TRANSFER`、Stage30 `R0_RESEARCH`、Stage31 `P2_KINEMATIC_MASS_TRANSFER`、Stage32 `P2_EMPIRICAL_PROCESS`、Stage33 `P2_TEACHING_APPROXIMATION`、Stage34 `P2_EMPIRICAL_PROCESS`（V14 仍 PARTIAL）。定位：**只读表现层**，不新建侵蚀求解器；通过六个独立适配器把 Stage29～34 已有成果接入统一契约 `stage35-visualization-v1`，Three.js / Blender-Cycles / Remotion 消费同一份数据；表现层不修改科学数据、不改变真实性等级。

### 55.1 交付与验证证据（FIX-01 最终成果）

- 契约（WP-01）：独立 JSON Schema `stage35-visualization-v1`、通道身份表（含 Stage33 第 14 通道 `V_ice`）、可执行验证器 `validate_payload.mjs`、`STAGE35_DATA_CONTRACT.md`；FIX-A 后契约与负向测试 **20/20 PASS**（含 null/非有限数值按 layout 校验；CT-N12 重哈希后按 `channel_values_numeric` 失败）。
- 适配器（WP-02）：`src/adapters/` 六阶段只读适配器 + 公共模块 + 注册表 + `scripts/build_payloads.mjs`；`outputs/payloads/` 六个 payload 全部通过验证器且 `payload_hash` 可复算、上游文件 SHA256 未变；**39/39 PASS**。Stage29 `P1_KINEMATIC_MASS_TRANSFER`（静态 17×17 `grid_nodes`，账本 unavailable）；Stage30 `R0_RESEARCH`（`research_only`，0 帧 0 通道，不制造数据）；Stage31 `P2_KINEMATIC_MASS_TRANSFER`（单步 before/after，不虚构时间轴）；Stage32 `P2_EMPIRICAL_PROCESS`（7 真实快照）；Stage33 `P2_TEACHING_APPROXIMATION`（60 帧，14 通道，conceptual 账本）；Stage34 `P2_EMPIRICAL_PROCESS`（20 帧，bulk 账本闭合，V14 仍 PARTIAL）。
- 主案例（WP-03）：Stage32 风成输运真实快照（20×20 `cell_centered`，dx=10 m / dy=30 m，step 0/20/…/120，物理 0–36000 s，`interpolated=false`）；独立重算 **52/52 PASS**（`max_volume_diff=3.27e-11 m³`、`max_closure_diff=0`、剖面与上游差 0）。
- Three.js（WP-04）：独立 viewer（vendored three r160，`display_scale=1`），6 payload 可读；真实 Chromium WebGL2 浏览器 QA **39/39 PASS**、0 控制台错误、URL 随机访问可复现；10 张关键帧截图；FIX-B Three.js 运行时回读 **15/15 PASS**（7 帧 × 400 顶点 + 侵蚀/沉积单元）。
- Blender / Cycles（WP-05）：Blender 4.5.10 LTS 读取同一 payload，7 帧 × 9 对象逐帧显隐；`.blend` 重开独立校验 **104/104 PASS**（float32 容差 1e-5 m，实测 <1e-6 m）；Cycles 实际渲染 frame 6/0 两张 PNG（GPU CUDA GTX 1060 6GB，48 samples，OIDN，1280×720，AgX）；FIX-B Three.js ↔ Blender ↔ payload 逐元素对照 **127/127 PASS**（五通道：bed 9.53e-7 m、sand 1.43e-6 m、surface 9.53e-7 m、erosion/deposition 0；侵蚀、沉积位置篡改负向测试在数量/总量不变时均检出）。
- 三维镜头（FIX-C）：300 帧真实 Three.js WebGL2 实时截图序列（`outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png`，30 fps / 10.0 s）；逐帧有效性 **300/300 有效帧**、异常帧 0；相机 5 段连续运动、地形只在 5 个真实快照（frame 0/1/3/5/6）间硬切换；编码为 `visualization/remotion/public/stage35_cinematic_3d.mp4`（SHA256 `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73`）。
- Remotion（WP-06）：`Stage35Lesson` **45.0 s / 1920×1080 / 30 fps / 1350 帧**（CH1–CH7 数据驱动 + CH8 来源 + CH9 三维 10 s）；**正式成片** `outputs/wp06/stage35_lesson_full_45s.mp4`（SHA256 `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191`，6,189,090 B，h264 High）与代理版 `outputs/wp06/stage35_lesson_proxy_45s.mp4` 均 **RENDERED**；静帧随机访问 8/8 一致；11 张视频关键帧（含 CH9 开始/中间/结束）已抽取。
- 综合验证（WP-07）：Gate A–E **38/38 PASS**（A 10 / B 8 / C 5 / D 7 / E 8）；`outputs/wp07/verification_report.json` 的 `git.head` 为验证执行时快照 `7a790a7fbefac21e69b12974d786ee2d70935cdd`。证据入口：`experiments/TerrainFoundation10/outputs/wp07/verification_report.json`、`STAGE35_ARCHIVE_REPORT.md`、`STAGE35_ARCHIVE_MANIFEST.md`、`STAGE35_TEST_REPORT.md`、`STAGE35_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE35_FIX01_DELIVERY_REPORT.md`、`STAGE35_FIX01_FIX_B_ELEMENTWISE.md`、`STAGE35_FIX01_FIX_C_CAMERA.md`、`STAGE35_VISUAL_REVIEW.md`、`evidence/EVIDENCE_INDEX.md`、`README.md`。

### 55.2 边界、GAP 与保护

- 边界：Stage35 是只读表现层，不新建侵蚀求解器、不做跨过程物理耦合；Stage32 为合成教学沙丘、参数未标定；Three.js 与 Blender 数值一致不等于物理正确；Cycles 仅完成两张静态渲染，不代表全序列渲染；CH9 是离线逐帧 WebGL 渲染，不是实时三维录制；Stage29/31/33/34 尚未完成全量逐帧跨引擎比较；不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`、P3、工程依据或预测能力。
- GAP：**GAP-215～224 全部保持 OPEN**（表达层无跨过程耦合、Stage30 无求解输出、Stage29/31 无时间序列、Stage32 未标定、Stage33 动画时间矛盾与 conceptual 账本、Stage34 V14 PARTIAL、Cycles 仅 2 帧、Remotion 未实时三维录制、跨引擎全量对照仅 Stage32、标定与外部科学审阅未完成）；GAP-001～214 的历史状态保持归档前原样，未统一重置或覆盖；其中原已 CLOSED 的条目继续 CLOSED，原 OPEN 的条目继续 OPEN。GAP-215～224 全部 OPEN。本次归档不关闭、不合并、不重编号任何 GAP。
- 保护：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未改；Stage26～34 历史归档与 Stage28 原始课程文档未改；上游 Stage29～34 六个输入文件 SHA256 未变；原始 Stage35 分支 `learning/terrain-foundation-10` 与 FIX-01 分支均保留、未被覆盖或删除；未启动 Stage36；未执行项目清理。

### 55.3 正式归档记录（TASK-STAGE35-ARCHIVE-01，2026-12-20）

- 归档分支：`archive/stage35-ero-07`，从 FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647` 创建（未从 `main` 创建，未合并到 `main`，未改写历史）；主要技术证据提交 `7a790a7fbefac21e69b12974d786ee2d70935cdd`；WP-07 复跑与 HEAD 回填提交 `823f6ea4fc8601b8695ebb65ad91b6d413efc4f5`；交付报告元数据修订提交 `74f77af2eca7b81d2d181afb4d8d58d8c0731647`（仅改交付报告，未改 `verification_report.json`）。
- 归档提交：`archive(stage35): preserve ERO-07 accepted deliverables`；归档提交 SHA：`db7705d2b52a15cd825e4a313f829c156b3d63fc`；**初始归档最终 HEAD**（TASK-STAGE35-ARCHIVE-01 完成时）：`00c9edb6d15afd0d9f17552e94098a45f26799c1`（SHA 回填提交 `docs(stage35): backfill archive commit SHA`；初始归档最终 HEAD ≠ 归档提交）。
- HEAD 元数据：FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`；主要技术证据提交 `7a790a7fbefac21e69b12974d786ee2d70935cdd`；归档提交 `db7705d2b52a15cd825e4a313f829c156b3d63fc`；初始归档最终 HEAD `00c9edb6d15afd0d9f17552e94098a45f26799c1`；本次文档修正基线 `00c9edb6d15afd0d9f17552e94098a45f26799c1`；归档后文档修正提交 `769dd700c2e820dda0cf4c2bfc5ee7883a3ed95e`（TASK-STAGE35-ARCHIVE-02-FIX）；文档修正提交后的当前 HEAD 以最终推送后的远程分支 ref 为准（TASK-STAGE35-ARCHIVE-03-FIX 不预写自身 SHA，精确 SHA 见交付报告与远程分支核验）。
- 结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；阶段状态 `ARCHIVED`；真实性等级原样保留、不升级；GAP-215～224 全部保持 OPEN。
- 归档记录：`experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md`、`STAGE35_ARCHIVE_MANIFEST.md`、`STAGE35_ARCHIVE_PREPARATION.md`（最终版）、`evidence/EVIDENCE_INDEX.md`（最终版）；`STAGE35_FIX01_DELIVERY_REPORT.md` 已修正 HEAD 关系（`7a790a7` 主要技术证据提交 / `74f77af` 交付报告元数据修订提交 = FIX-01 最终开发 HEAD；`verification_report.json` 的 `git.head` 仍为 `7a790a7`）。
- 保护核验：`main` 未改、`archive/stage34-ero-06` 未改、Stage26～34 历史归档与 Stage28 原始课程文件未改、原 Stage35 分支与 FIX-01 分支未改；归档分支变更仅限 Stage35 归档文档、三份同步修复文件与全局索引/状态同步文件；未启动 Stage36。