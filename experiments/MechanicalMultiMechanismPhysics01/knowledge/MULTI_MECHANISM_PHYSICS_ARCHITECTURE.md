# 多机构协同 + 真实物理的架构（Stage 15）

> 适用范围：`experiments/MechanicalMultiMechanismPhysics01/`
> 状态：IMPLEMENTED / TESTED（同进程同构建确定性 9/9、Node 42/42、浏览器 20/20、异常场景 4/4）
> 不是工程级机械设计验证，教学级参数见 `GAPS.md` GAP-086~098。
> 2026-12-15 STAGE15-FIX：拒绝分度不再靠"逐帧变慢"，改为机构时钟保持（第 4 节已重写）。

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
      │  纯查表：dataAngleAt(k) / localPoseAt(k)，k 是"机构时钟"而不是帧号
      │  data index 仍按既有 time_map 换算：送料 = clock×1 + 29，Geneva = clock×1 + 0
      ▼
Mechanism Coordination (src/coordination/process_state_machine.js)
      │  读机构实测位姿 + 物理工件实测状态 → permits.index / permits.feed / 违规码 / 周期结论
      ▼
Mechanism Scheduler (src/coordination/mechanism_scheduler.js)
      │  每输出帧只做一个决定：这台机构的时钟"前进 1 帧"还是"原地保持"
      │  保持只发生在运动边界（dwell 边界 / 行程起点），不冻结行程中段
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

关键约束：**箭头不可逆**。渲染层不能写 dynamic 刚体；状态机不能改工件位置；调度器只能决定"这台机构的时钟这一帧走不走"，不能改机构数据、不能改工件。

帧号 `f` 与机构时钟不再恒等：`clock_lag = f − clock` 就是互锁造成的延后量，逐帧记录在 `trace[f].delay_frames`。nominal 下调度器从不保持，`clock ≡ f`（因此 144 帧哈希与修正前逐位相同）。

## 3. 模块清单

| 层 | 文件 | 职责 |
|----|------|------|
| 配置 | `config/scene_config.js` | 唯一数据源：TIMING / 工件 / 台面 / 导轨 / 推头 / Geneva / 工艺阈值 / 接收区 / 允许区 / 四视角 / 颜色 / 复用清单 |
| 机构桥 | `src/adapters/geneva_kinematic_bridge.js` | 在 Stage 11 角度数据上提供 `poseAt(f)`、`appliedAngleAt(f)`、`crankAngleAt(f)`、`pinPositionAt(f)`；时间基由注入的 `clockAt(f)` 决定（默认恒等，即 `clock ≡ f`） |
| 机构桥 | `src/adapters/feeder_clock_bridge.js` | 包住 Stage 14 的 `FeederKinematicBridge`，只替换时间基：`poseAtClock`/`faceAtClock`/`wouldAdvanceAtClock`（前瞻）/`maxClock` |
| 协调 | `src/coordination/mechanism_scheduler.js` | 两个机构时钟（单位=输出帧）+ 三条调度规则；记录 `deferrals` / `feedHolds` / `requests`，可 `snapshot/restore` |
| 机构桥 | 复用 `MechanicalPhysicsInteraction01/src/adapters/feeder_kinematic_bridge.js` | 送料推头的 `poseAt(f)`、`leadingFaceX(f)`（未改动一行） |
| 协调 | `src/coordination/workpiece_zone.js` | 把 bodyState 变成 `in_zone / in_lane / at_rest / allowed_region / status`，缺数据一律 UNKNOWN |
| 协调 | `src/coordination/process_state_machine.js` | 8 状态机、permit 判定、违规码、周期结论、`snapshot/restore` |
| 校验 | `src/validation/obb.js` | 2.5D SAT 重叠、点到 OBB 距离、四元数 yaw、倾角 |
| 校验 | `src/validation/contact_classifier.js` | 按几何把配对分为 design / support / guard / unexpected，输出 7 种状态 |
| 校验 | `src/validation/scene_validator.js` | 每帧聚合 8 组配对 → 最差状态、最大护栏穿透、轮盘最小间隙 |
| 运行时 | `src/runtime/multi_mechanism_physics_runtime.js` | boot / reset / advanceOneFrame / advanceTo / gotoFrame / walk / snapshot / restore / summary，逐帧哈希 |
| 场景 | `src/scenes/multi_mechanism_physics.html` + `.js` | 统一 Three.js 场景，`window.seekFrame(f)` 确定性寻帧，固定相机四视角 |
| 场景矩阵 | `src/scenarios/scenario_defs.js` + `run_scenarios.js` | 6 个场景，产出 `validation/scenario_results.json` / `nominal_trace.json` / `process_cycles.json` |
| 异常矩阵 | `src/scenarios/abnormal_defs.js` + `run_abnormal.js` | 4 个异常时序场景（含用户指定的 offset=55），逐帧审计 + 断言，产出 `validation/abnormal_scenarios.json` |
| 复用工具 | `src/util/reuse.js` | 只读定位 Stage 13/14 目录与 Rapier 实例，`provenance()` 记录来源 |

## 4. 互锁怎么真的阻止动作（修正前后的差别）

原则：**拒绝必须以"真实动作"体现，既不能把工件瞬移，也不能把推头原地冻住**。

**修正前（已废弃，保留记录）**：拒绝第 n 次分度时调用 `genevaBridge.setDelay(n+1)`，轮角取 `dataAngleAt(f − delay)`。问题在 delay 的更新条件：`delay` 只在"本帧检测到仍在分度"时 +1，而角度一停 `moving` 就变假 → 本帧不再 +1 → 下一帧轮子又按 `data(clock)` 走一格，形成"走一帧、停一帧"的爬行。实测 `feed_during_index`（offset 55）里出现 29 帧 Geneva moving 与送料推进重叠，冲突被记成 `FEED_ADVANCE_DURING_INDEX` 违规后推头照走——这是"用违规记录冒充拦截"，不是互锁。

**修正后**：`mechanism_scheduler.js` 持两个机构时钟（单位=输出帧），每帧只决定这台机构的时钟"前进 1 帧"还是"保持"。三条规则：

- **R1**：Geneva 只有 `permits.index` 为真时才能进入运动段——轮子不允许在禁止窗口里起步；
- **R2**：已经开始的运动段必须走完（销在槽里，中途停 = 非物理跳变）；
- **R3**：只有当本帧 Geneva 不动时送料才允许推进，退回方向永远允许。

因此"保持"只发生在**运动边界**：轮子在 dwell 边界等，推头在行程起点等。四个异常场景里 `mid_stroke_holds` 全部为 0，这是逐帧审计字段，不是口头承诺。

互锁是**前瞻式**判定：用 `feederClock.wouldAdvanceAtClock(clock+1)` 和 `pusher.advancing_next` 问"如果这一帧放手，它会推进吗"，而不是等推头已经动了再喊停——反应式判定必然漏一帧。

被拒的请求不会消失：`runtime.requestFeed(f)` 返回 `{granted:false, deferred:true, reason, resolved_frame}`，请求进入 `scheduler.requests`，由后续合法停歇窗口认领（场景 C：f62/f63 请求 → `resolved_frame:74`）；若整段结束都无法执行，保持 `deferred` 如实报告，绝不自动推进。

工件永不因拒绝而移动。`no_blank_in_lane` 场景中工件 144 帧位移 −0.007 mm，系统给出 `BLOCKED_NO_WORKPIECE` 而不是"自动补料"。

仍然做不到的（GAP-091 剩余部分）：R2 让两侧都不可在行程中途被抢占，请求最迟在下一个机构边界生效，延后量取决于对侧剩余行程（场景 A 29 帧、B 10 帧）；没有伺服减速/力矩限制这类真实中止手段。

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
rt.requestFeed(62);                  // { granted:false, deferred:true, reason:'GENEVA_INDEXING', resolved_frame:74 }
rt.walk(0, 143);                     // 逐帧推进
rt.trace[47].workpiece.x;            // 0.222578（与 nominal 一致）
rt.trace[47].advancing_next;         // 前瞻：这一帧若放手，推头会不会推进
rt.trace[47].clock_frames;           // { geneva, feeder } 机构时钟
rt.clockLag();                       // { geneva: 0, feeder: 29 } 相对主时间轴的延后量
rt.feederClock.poseAt(47);           // 渲染跟随的推头位姿（按调度时钟，不是按 f）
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
- Stage 14 `MechanicalPhysicsInteraction01`：只读复用 `src/physics/*`、`src/adapters/*`、`contact_geometry`；其适配层未重写、未改。STAGE15-FIX 新增的 `feeder_clock_bridge.js` 只是在外面包一层时间基，`feeder_kinematic_bridge.js` 一行未动。
- Stage 11 `MechanicalAnimationGeneralization01`：Geneva 角度与几何数据来源，未改。