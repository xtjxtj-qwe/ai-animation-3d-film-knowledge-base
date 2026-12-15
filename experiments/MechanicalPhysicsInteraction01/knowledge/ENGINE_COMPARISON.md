# 物理引擎对比与选型结论

状态：**TESTED（本机最小基准，Rapier/cannon-es）**；Jolt 为 RESEARCHED。
原始数据：`../validation/engine_benchmark.json`；日志 `../logs/engine_benchmark.log`；脚本 `../src/experiments/engine_benchmark.js`。

## 1. 同一最小实验

固定地面 + 一个动态方块 + 一个动态球 + 一个周期运动的 kinematic 推块；脚本内固定步长（基准计时 `dt=1/120`，落球 240 步、推动 180 步，推块速度 1.2 m/s）；每个引擎跑两次并对末态取指纹，验证重置复现。

## 2. 实测对比（Windows x64 / Node v22.23.2）

| 项目 | Rapier 0.21.0 | cannon-es 0.20.0 |
|---|---|---|
| 初始化耗时 | 88.9 ms | 139.53 ms |
| 平均单步 | 0.3248 ms | 0.3079 ms |
| 最大单步 | 95.602 ms（含 WASM/首次分配抖动） | 4.182 ms |
| 方块静止 z | 0.3499 m | 0.2472 m |
| 方块末位 xyz | `[0.7898,-0.0027,0.3499]` | `[0.7975,0.004,0.2472]` |
| 球末位 | `[1.2882,0.0001,0.3498]` | `[1.2971,-0.0009,0.25]` |
| 首次推动接触步 | 341 | 340 |
| 碰撞事件 started/ended | 4 / 0 | started 4；ended 无内建队列（null） |
| 两次指纹 | `f8ba5bb2a215d8bc` 一致 | `dc3cc746fc44f612` 一致 |

> 静止 z 差异主要来自两引擎碰撞体外形/初始姿态/接触裕量与方块是否微转，不是“谁算错”；该基准只用于同机可运行性、事件与复现性，不用于精度排名。末位 x 相差约 8 mm，说明**跨引擎数值不可直接互换**，参数与结论绑定所选引擎。

## 3. 能力矩阵

| 能力 | Rapier | cannon-es | Jolt（调研） |
|---|---|---|---|
| STATIC/DYNAMIC | 有 | 有 | 有 |
| KINEMATIC_POSITION / VELOCITY 区分 | 明确两类 | 单一 KINEMATIC（速度驱动为主） | 有 kinematic 体与运动接口 |
| 盒/球/柱碰撞体 | 有 | 有（Cylinder 需近似/形状处理） | 丰富 |
| 摩擦/恢复/阻尼/CCD | 有 | 有（ContactMaterial） | 有 |
| 碰撞开始/结束事件 | EventQueue（配对生命周期，需甄别） | collide 开始；结束需自算 | 接触监听/回调丰富 |
| 接触力事件 | 有接口（本构建实测 0 条，见接触文档） | 可从接触方程取乘子 | 有接触回调/力信息 |
| Revolute/Prismatic/Fixed/Spherical | 原生 JointData | Hinge/Lock/PointToPoint 等，prismatic 需组合 | 原生约束体系，类型多 |
| 世界快照 | 内建 take/restore | 无 | 有状态保存/恢复能力（需进一步验证） |
| 纯 JS 易读/易调试 | 否（WASM） | 是 | 否（WASM） |
| Node + 浏览器同 API | 是（compat） | 是 | 是（wasm 包，加载方式需适配） |
| 维护活跃度 | 活跃 | 维护较慢但稳定 | 非常活跃 |

## 4. 选择与理由

**主引擎：Rapier。**

1. 机械混合场景最关键的“机构轨迹 → kinematic 刚体”是一等公民（`setNextKinematicTranslation/Rotation`），不需要每帧传送 dynamic 体。
2. 关节类型覆盖 D3 要求的 revolute/prismatic/fixed/spherical，且 prismatic 带内建限位，适合学习约束。
3. 固定步长 + 内建世界快照，利于随机访问与（未来）快照加速。
4. Node 与浏览器同一 WASM 包，88 项 Node 与 20 项浏览器测试共用适配层。

**保留 cannon-es 的用途：** 纯 JS 对照引擎与教学参考；当需要阅读接触方程/快速验证某个力学现象时使用。未把适配层抽象成“三引擎可插拔”——任务书未要求，过度抽象会掩盖各引擎语义差异（事件、关节、快照并不等价）。

**Jolt 暂不切换：** 安装与加载成功，未发现硬性阻断；但本阶段没有证据表明其在“固定步长 + kinematic 推料 + 快照重放”上显著优于 Rapier，而完整封装与同场基准成本更高。记为备选与后续 GAP，不写“Jolt 不推荐”的无依据结论。

## 5. 尚未验证

- 三引擎在复杂堆体、高速穿透、长时间漂移上的系统对比。
- Jolt 同场基准、关节与快照。
- 任意引擎的跨平台位级确定性（见 `DETERMINISTIC_PHYSICS.md`）。
- 接触力/冲量在 Rapier 本构建的可用性（见 `CONTACT_AND_COLLISION.md`）。
