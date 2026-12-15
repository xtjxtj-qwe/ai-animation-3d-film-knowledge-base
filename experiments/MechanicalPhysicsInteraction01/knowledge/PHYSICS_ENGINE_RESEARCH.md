# 物理引擎调研：Rapier / Jolt / cannon-es

状态：**RESEARCHED + 本机最小基准 TESTED（Rapier、cannon-es）**；Jolt 为安装/API 调研（未跑同一基准）。
版本日期：2026-12-15。来源链接见文末，版本以 `package.json` / 实测为准。

## 1. 选型要回答的问题（任务书 A2）

1. 谁更适合“机械动画”而不只是游戏角色/场景？
2. 谁更适合固定步长逐帧离线渲染？
3. 谁支持刚体间关节约束？
4. 谁适合让运动学机构推动动态工件？
5. 相同初始条件能否重复？如何任意帧定位？
6. 如何避免随机访问依赖上一帧状态？
7. 物理输出如何安全转 Three.js 变换？
8. 如何避免物理覆盖既有运动学结果？
9. 哪些能力本阶段不值得引入？

## 2. 三引擎概览

### Rapier（`@dimforge/rapier3d-compat`，实测 0.21.0）

- Rust 实现、编译为 WASM；`-compat` 包内联/兼容不同打包目标，Node 与浏览器均可加载。
- 刚体：`RigidBodyDesc.fixed() / dynamic() / kinematicPositionBased() / kinematicVelocityBased()`。
- 碰撞体：`ColliderDesc.cuboid(hx,hy,hz) / ball(r) / cylinder(halfHeight,radius)`，可设密度、摩擦、恢复系数、sensor、active events、接触力阈值。
- 关节：`JointData.revolute / prismatic / fixed / spherical`，`world.createImpulseJoint(data, a, b, wakeUp)`。
- 事件：`EventQueue` + `drainCollisionEvents((h1,h2,started)=>...)`、`drainContactForceEvents(...)`。
- 时间：`world.timestep`，`world.step(eventQueue)`；步长完全由调用方控制（适合固定步长）。
- 快照：`world.takeSnapshot(): Uint8Array`；**静态** `World.restoreSnapshot(bytes): World`（返回新世界，见适配层重绑说明）。
- 确定性：官方有确定性说明与（原生侧）增强确定性特性；JS/WASM 默认构建的跨平台位级一致**本阶段未验证**。

### cannon-es（实测 0.20.0）

- 纯 JS（TypeScript 产物），无 WASM，易读、易调试、易做教学对照。
- `Body.STATIC / DYNAMIC / KINEMATIC`，`World`、`Material`、`ContactMaterial`、`NaiveBroadphase/SAPBroadphase`。
- 碰撞事件以 body 上的 `collide` 事件为主（begin 语义）；**没有内建统一的 collision-end 队列**（结束需自行用接触表/步进前后差分判定）。
- 约束：`HingeConstraint`、`PointToPointConstraint`、`DistanceConstraint`、`LockConstraint`、`ConeTwistConstraint` 等；移动关节/限位需用约束组合或自定义方程，不如 Rapier 的 `prismatic` 直接。
- 无内建世界状态快照；随机访问需“从初始配置重建并重放”。
- 单步性能与 Rapier 同量级（本最小场景甚至略快，见对比报告），但复杂堆体/关节稳定性与功能广度通常弱于 Rapier/Jolt。

### Jolt Physics（`jolt-physics`，实测 1.1.2，包名 `@synthesis.adsk/jolt-physics` 亦有分发）

- 源自 AAA 游戏引擎的 C++ 物理（JoltPhysics），WASM 绑定；性能、关节、车辆/角色等能力强。
- 本阶段在 Node 下以 ESM 方式 `await import('jolt-physics/wasm-compat')` 完成安装与加载调研。
- 接入心智更偏“物理引擎原生对象模型 + 工厂/设置对象 + WASM 内存生命周期”，API 面与 Rapier 不同；把它稳定封装进统一 `PhysicsWorldManager` 的工作量大于 Rapier。
- **未完成**与 Rapier/cannon 同一场最小基准、关节与快照对照；因此不给出“Jolt 慢/不稳定”之类无证据结论，只记录“本阶段接入成本与未验证项”，状态 RESEARCHED。

## 3. 与 Remotion / HyperFrames / 逐帧渲染的集成可行性

三者都是“给定时间步、可离线 `step`”的库，不依赖 `requestAnimationFrame` 或真实墙钟，因此都能用于逐帧渲染：

- 渲染帧 `f` 与物理步的关系必须由代码固定（本项目 24fps、120Hz、每帧 5 子步），不能用 `performance.now()` 累加。
- 随机访问不能靠“暂停在某帧的世界”，必须 reset+replay 或经过校验的快照恢复；否则速度/接触流形/休眠状态会残留。
- HyperFrames 官方渲染是浏览器逐帧截图/序列机制；物理在页面内按 `?frame=` 确定性 seek 即可工作。本阶段用等价的 headless Chrome + CDP 逐帧截图验证了这条路径，但**未接入官方 HyperFrames CLI**（GAP）。

## 4. 本阶段不引入的能力

- 柔性体/布料/流体/破碎：三引擎默认均非高精度 FEM/DEM，超出“刚体接触 + 简单约束”目标。
- 复杂齿轮啮合/凸轮接触动力学：继续用既有运动学，不把全部零件改成 dynamic body（不可控且无标定）。
- 车辆控制器、角色控制器、IK、网络同步：与本阶段目标无关。
- GPU 物理/大规模粒子：当前场景 < 数十刚体，无收益。

## 5. 官方资料（调研入口）

- Rapier 文档与确定性说明：`https://rapier.rs/docs/`、`https://rapier.rs/docs/user_guides/templates/determinism/`
- Rapier JS API（World/RigidBody/Collider/Joint/EventQueue）：`https://rapier.rs/javascript3d/`
- cannon-es：`https://www.npmjs.com/package/cannon-es`、`https://github.com/pmndrs/cannon-es`
- Jolt Physics.js：`https://www.npmjs.com/package/jolt-physics`、上游 `https://github.com/jrouwe/JoltPhysics`
- 引擎横向背景（PlayCanvas 物理选型，含 ammo 替代讨论）：`https://developer.playcanvas.com/user-manual/physics/ammo-alternatives/`

> 链接为 2026-12-15 可访问的官方/包页面；具体 API 以锁定版本 `package-lock.json` 与本机实测为准。
