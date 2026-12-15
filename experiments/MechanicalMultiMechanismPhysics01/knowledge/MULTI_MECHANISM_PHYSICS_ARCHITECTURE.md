# 多机构协同 + 真实物理的架构（Stage 15）

> 适用范围：`experiments/MechanicalMultiMechanismPhysics01/`
> 状态：IMPLEMENTED / TESTED（同进程同构建确定性、Node 33/33、浏览器 18/18）
> 不是工程级机械设计验证，教学级参数见 `GAPS.md` GAP-086~096。

## 1. 这一层要解决什么问题

第十三阶段已经有了「多机构同场景 + 统一时间轴 + 工艺互锁」，但工件是运动学携带的：位置由公式算出，不需要力。
第十四阶段有了 Rapier 刚体世界，但只跑单机构推一个工件。

Stage 15 把两者接起来：**机构仍然由冻结的 Stage 11/13 数据驱动（kinematic），工件第一次真正由物理积分决定位置**。
一旦工件变成 dynamic，所有"工件在哪、能不能开始下一步"的判断都必须改从物理状态读，不能再读帧号——这是本阶段的主要设计压力。

## 2. 数据流（单向，七层）

```
Master Timeline (f = 0..143, 24 fps)
      │  只提供帧号与时间，不提供"现在该到哪一步"的结论
      ▼
Existing Mechanism Kinematics (Stage 11 geneva_data.js / Stage 13 feeder_data.js，只读)
      │  dataIndex = f + 29（送料相位偏移，沿用 Stage 14 结论）
      ▼
Mechanism Coordination (src/coordination/process_state_machine.js)
      │  读机构实测位姿 + 物理工件实测状态 → 允许/拒绝分度、记录违规、给周期结论
      ▼
Kinematic Rigid Bodies (feeder pusher, geneva wheel — KINEMATIC_POSITION)
      │  每个输出帧 5 次 setNextKinematicTranslation/Rotation
      ▼
Rapier Physics World (PhysicsWorldManager，接管 Stage 14 适配层)
      │  dt = 1/120 s，固定步长，144 × 5 = 720 子步（f0 为初始态，实测 715 步）
      ▼
Dynamic Workpieces (workpiece, workpiece_staged)
      │  位置只来自积分：代码中不存在任何 setTranslation(workpiece, ...) 的调用路径
      ▼
Physics State Validation (src/validation/*)
      │  逐帧把 8 组配对分类 → SAFE/UNSAFE/UNKNOWN，并量化穿透与轮盘间隙
      ▼
Three.js Rendering (src/scenes/multi_mechanism_physics.js)
        每帧只做"读物理 → 写 mesh"，没有任何反向写入
```

关键约束：**箭头不可逆**。渲染层不能写 dynamic 刚体；状态机不能改工件位置；分度拒绝只能改 Geneva 的运动学目标（见第 4 节），不能改物理世界。

## 3. 模块清单

| 层 | 文件 | 职责 |
|----|------|------|
| 配置 | `config/scene_config.js` | 唯一数据源：TIMING / 工件 / 台面 / 导轨 / 推头 / Geneva / 工艺阈值 / 接收区 / 允许区 / 四视角 / 颜色 / 复用清单 |
| 机构桥 | `src/adapters/geneva_kinematic_bridge.js` | 在 Stage 11 角度数据上提供 `poseAt(f)`、`appliedAngleAt(f)`（含 delay）、`crankAngleAt(f)`、`pinPositionAt(f)`、`setDelay(n)` |
| 机构桥 | 复用 `MechanicalPhysicsInteraction01/src/adapters/feeder_kinematic_bridge.js` | 送料推头的 `poseAt(f)`、`leadingFaceX(f)`（未改动一行） |
| 协调 | `src/coordination/workpiece_zone.js` | 把 bodyState 变成 `in_zone / in_lane / at_rest / allowed_region / status`，缺数据一律 UNKNOWN |
| 协调 | `src/coordination/process_state_machine.js` | 8 状态机、permit 判定、违规码、周期结论、`snapshot/restore` |
| 校验 | `src/validation/obb.js` | 2.5D SAT 重叠、点到 OBB 距离、四元数 yaw、倾角 |
| 校验 | `src/validation/contact_classifier.js` | 按几何把配对分为 design / support / guard / unexpected，输出 7 种状态 |
| 校验 | `src/validation/scene_validator.js` | 每帧聚合 8 组配对 → 最差状态、最大护栏穿透、轮盘最小间隙 |
| 运行时 | `src/runtime/multi_mechanism_physics_runtime.js` | boot / reset / advanceOneFrame / advanceTo / gotoFrame / walk / snapshot / restore / summary，逐帧哈希 |
| 场景 | `src/scenes/multi_mechanism_physics.html` + `.js` | 统一 Three.js 场景，`window.seekFrame(f)` 确定性寻帧，固定相机四视角 |
| 场景矩阵 | `src/scenarios/scenario_defs.js` + `run_scenarios.js` | 6 个场景，产出 `validation/scenario_results.json` / `nominal_trace.json` / `process_cycles.json` |
| 复用工具 | `src/util/reuse.js` | 只读定位 Stage 13/14 目录与 Rapier 实例，`provenance()` 记录来源 |

## 4. 拒绝分度时的行为（最容易做错的地方）

原则：**拒绝必须以"真实动作"体现，而不是把工件瞬移回去或把画面冻住**。

- Geneva 是数据驱动的 kinematic 轮。拒绝第 n 次分度时调用 `genevaBridge.setDelay(n+1)`，轮角取 `dataAngleAt(f − delay)`——角度连续，恢复时无跳变。
- 推头不做冻结：数据驱动 kinematic 中途冻结 = 非物理跳变（会与工件穿插或者凭空脱离）。因此送料冲突只做**检测 + 违规记录**（`FEED_ADVANCE_DURING_INDEX`），已登记 GAP-091。
- 工件永不因拒绝而移动。`no_blank_in_lane` 场景中工件 144 帧位移 −0.007 mm，系统给出 `BLOCKED_NO_WORKPIECE` 而不是"自动补料"。

## 5. Geneva 轮在物理世界里的角色

轮是 `KINEMATIC_POSITION` + **圆柱 sensor 碰撞体**，不模拟槽销接触、不打锁止弧：

- 它只用于侵入检测（`min_wheel_clearance_mm`，nominal 6.813 mm）与渲染；
- 真正的分度几何精度仍由 Stage 11 运动学负责，物理层不冒充它（GAP-087）；
- 如果给轮真碰撞体，销会推动工件并给出"看起来很像"的分度携带效果——那会是伪造，因为槽/锁止共轭面并没有建模（沿用 GAP-027）。

## 6. 时间步长与帧边界

| 项 | 值 | 校验点 |
|----|----|--------|
| 固定物理步长 | 1/120 s | `tests/browser_checks.js` B1、`nominal_trace.json` |
| 输出帧率 | 24 fps | 同上 |
| 每输出帧子步 | 5 | 帧 f 的 `physics_step = 5f`（f10 → 50） |
| 总帧数 | 144（f0..f143 = 6.000 s） | — |
| 物理步计数 | 715 | f0 是初始态，其后 143 帧 × 5 |

主时间轴只决定"第几帧"，物理子步由 `PhysicsFrameDriver.onStep` 逐个推进；两者不互相换算滑移。任何改变 1/120 / 24 / 5 的比例关系都会让 144 帧哈希全变，必须先跑确定性再谈结论。

## 7. 以后 Agent 怎么调用这套能力

```js
// Node 侧（无渲染）：确定性跑完一遍
const RT = require('./src/runtime/multi_mechanism_physics_runtime.js');
const rt = new RT.MultiMechanismPhysicsRuntime({ rapier: await require('./src/util/reuse.js').rapier(), deps, data, config, scenario: { id: 'probe' } });
await rt.boot(GenevaKinematicBridge);
rt.walk(0, 143);                     // 逐帧推进
rt.trace[47].workpiece.x;            // 0.222578（与 nominal 一致）
rt.summary().process.cycles;         // 周期结论
```

```js
// 浏览器侧：同一份代码，同一组哈希
window.seekFrame(47);                // { frame, workpiece_x, state, hash, ... }
window.__stage15.runAll();           // 144 帧哈希数组，可与 nominal_trace.json 逐项比对
```

新增一台机构时只需要：① 提供一个 `poseAt(f)` 的桥（kinematic 目标）；② 在 `scene_config.js` 注册静态/动态体；③ 在 `scenario_defs` 或状态机里加 permit 条件。**不要**在场景层写第二套运动学。

## 8. 与历史资产的关系

- Stage 13 `MechanicalMultiMechanismScene01`：只读复用 `feeder_data.js`、`geneva_data.js`、`scene_config.js` 与实例 mount 信息；其源码、公式、配置一行未改。
- Stage 14 `MechanicalPhysicsInteraction01`：只读复用 `src/physics/*`、`src/adapters/*`、`contact_geometry`；其适配层未重写、未改。
- Stage 11 `MechanicalAnimationGeneralization01`：Geneva 角度与几何数据来源，未改。