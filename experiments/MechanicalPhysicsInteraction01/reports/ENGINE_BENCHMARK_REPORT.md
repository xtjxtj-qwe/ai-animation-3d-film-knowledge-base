# 引擎基准报告（ENGINE_BENCHMARK_REPORT）

- 日期：2026-12-15；主机 Windows x64，Node v22.23.2。
- 脚本：`src/experiments/engine_benchmark.js`
- 机器结果：`../validation/engine_benchmark.json`；日志：`../logs/engine_benchmark.log`
- 状态：Rapier/cannon-es **TESTED**；Jolt **RESEARCHED（未跑同场基准）**。

## 1. 实验设置

同一最小场景：固定地面、动态方块、动态球、周期运动 kinematic 推块；固定物理步长 **1/120 秒（120 Hz）**（对应 24 fps 输出时每帧 5 个物理子步）；落球 240 步（2.0 s）、推动 180 步（1.5 s）；推块速度 1.2 m/s；每引擎跑两次并对末态量化指纹。

时间约定（全实验统一）：

- 固定物理步长 `dt = 1/120 s`；
- 输出 24 fps；
- 每输出帧 5 个物理子步（`120 / 24 = 5`），144 帧 = 720 物理步。

## 2. 结果

| 指标 | Rapier 0.21.0 | cannon-es 0.20.0 |
|---|---|---|
| init_ms | 88.9 | 139.53 |
| avg_step_ms | 0.3248 | 0.3079 |
| max_step_ms | 95.602 | 4.182 |
| box_rest_z | 0.3499 | 0.2472 |
| box_end | `[0.7898,-0.0027,0.3499]` | `[0.7975,0.004,0.2472]` |
| sphere_end | `[1.2882,0.0001,0.3498]` | `[1.2971,-0.0009,0.25]` |
| 首次接触 step | 341 | 340 |
| collision started/ended | 4 / 0 | 4 / 无内建结束队列 |
| 指纹 run1/run2 | `f8ba5bb2a215d8bc` 一致 | `dc3cc746fc44f612` 一致 |

说明：

- 两引擎都能完成“重力下落—静止—kinematic 推块接触—物体位移—重置复现”闭环；平均步长同量级，Rapier 首次最大步长抖动来自 WASM/分配，不代表稳态性能。
- 静止 z 与末位差异来自碰撞外形/接触裕量/微转动建模差异，**不用于精度排名**；跨引擎数值不可互换。
- “ended=0/null”与持续接触及事件模型有关，不能解读为没有分离；精确接触判定见 D1 与接触知识文档。

## 3. Jolt

`jolt-physics@1.1.2` 安装成功，Node ESM（`await import('jolt-physics/wasm-compat')`）加载与基础 API 可访问。本阶段未把它封装进统一管理器，也未跑同一基准；因此只记录“可安装/可加载、API 模型更重、能力强”，不给出性能或稳定性结论（GAP：Jolt 同场基准与快照/关节对照未完成）。

## 4. 选型

主引擎 **Rapier**：四类刚体、kinematic 轨迹驱动、原生关节、世界快照、Node/浏览器同 WASM。cannon-es 保留为纯 JS 对照；Jolt 为备选。详见 `../knowledge/ENGINE_COMPARISON.md`。
