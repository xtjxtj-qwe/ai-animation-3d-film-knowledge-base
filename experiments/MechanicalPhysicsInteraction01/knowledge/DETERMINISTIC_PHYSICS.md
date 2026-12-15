# 确定性物理与随机访问（Deterministic Physics）

状态：

- **同进程/同构建/同创建顺序的固定步长重放：TESTED**（144 顺序、30 随机、15×3、11 独立重放、f50 快照续跑，全部 `maxAbsDiff=0`）。
- **跨平台/跨浏览器/跨架构位级一致：NOT VERIFIED**（GAP-076）。

数据：`../validation/determinism.json`；脚本 `../validation/run_determinism.js`；日志 `../logs/determinism.log`。

## 1. 必须区分两种“确定性”

1. **物理引擎/数值确定性**：给定完全相同的初始状态、步长、输入轨迹、刚体/碰撞体/关节创建顺序、求解器参数与同一二进制，逐步积分是否得到相同位姿/速度。
2. **整个动画系统确定性**：还包括机构数据插值、主时间轴映射、摄像机、Three 矩阵、资源加载顺序、渲染器、截图编码、IO 与时间戳。

本阶段验证的是第 1 类在**同一台机器、同一 Node 进程/同一浏览器版本、同一 Rapier WASM 构建**内的可重放，以及第 2 类中“时间映射与桥接不引入随机/墙钟”的部分。**不能**据此宣称不同 CPU/OS/浏览器之间逐位一致；浮点归约、WASM 特性、线程、编译器与 `deterministic` 特性都可能造成差异。

## 2. 验证矩阵与结果

固定 24fps / 120Hz / 5 子步 / 144 帧（720 步），对每帧刚体状态做稳定哈希（位置、四元数、速度等量化/精确字段），并在需要时比较最大绝对差。

| 项目 | 规模 | 结果 |
|---|---|---|
| 顺序访问 | 0→143 共 144 帧 | 生成 144 个帧哈希 |
| 固定种子随机访问 | 种子 `20261215`，30 帧（含重复帧） | 全部匹配顺序哈希，`maxAbsDiff=0` |
| 重复访问 | 15 帧 × 每帧 3 次 | 哈希一致，与顺序态差 0 |
| 独立世界重放 | 11 个目标帧（12…143） | 全新 rebuild 后重放，全部一致，差 0 |
| 快照恢复 | f50 快照 15214 B | 恢复后 f50 差 0，续跑到 f80 差 0 |

> “随机访问”没有用缓存结果冒充：独立重放组在**全新物理世界**中从 step 0 积分到目标帧再比较。浏览器侧另有“两次全新运行在 f143 一致”的用例（20/20 之一）。

## 3. 实现确定性的工程要点

- 固定 `dt=1/120`，禁止用 `performance.now()`/`requestAnimationFrame` 间隔决定步数。
- 刚体、碰撞体、关节按稳定 ID 与固定顺序创建；注册表保持插入顺序，枚举顺序用于快照重绑。
- kinematic 输入是帧/步的纯函数（`bridge.poseAt(frame)` / provider），不依赖上一次交互或随机数；若使用随机扰动，必须注入固定种子（本阶段随机只用于“选帧”，不进入物理）。
- 事件收集器排序后再序列化，避免回调顺序造成哈希抖动。
- 休眠/接触流形/CCD 等引擎内部状态随世界一起重建或快照恢复，不跨目标帧残留。

## 4. 快照：能力、坑与当前边界

Rapier 0.21：

```js
const bytes = world.takeSnapshot();           // Uint8Array
const restored = R.World.restoreSnapshot(bytes); // 注意：静态方法，返回“新 World”
```

关键坑（已修复并测试）：

- `restoreSnapshot` **不是原地恢复**，而是返回新的 WASM world。只替换 `manager.world` 会让 `PhysicsBodyRegistry` 仍持有旧 body 包装：读到冻结变换，后续 `setNextKinematicTranslation` 写进已失效的旧世界，表现为恢复后续跑结果错误（修复前 f80 出现明显差异）。
- 修复：恢复后用 `restored.forEachRigidBody` 按**枚举顺序=创建顺序=registry.ids() 顺序**重新绑定 body，并用 `body.forEachCollider` 重绑 collider，重建 handle 映射（`Registry.reindexHandles()`）。
- `PhysicsSnapshotManager` 在字节外增加版本、帧号、配置哈希（FNV）与 LRU；配置变更后旧快照被拒绝，缺快照抛带 code 的错误。
- **关节包装不随快照自动重绑**（`_jointWrappersStale`）。因此含关节的 D3/未来关节场景，随机访问与重置走 `rebuild()` + 从头重放；不要把“刚体快照可恢复”夸大成“任意关节世界快照可恢复”（GAP-080）。

## 5. 如何做更强的跨平台确定性（后续，未完成）

- 启用/评估 Rapier 官方面向确定性的构建特性与文档约束（见调研链接），固定 WASM 二进制与版本、关闭不确定的并行/线程路径。
- 在 ≥2 种 OS/CPU 与 Node/浏览器间导出同一脚本的帧哈希/状态 CSV，先比较容差（位置、速度误差），再判断是否存在位级一致；不得在未跑前写“跨平台 VERIFIED”。
- 明确浮点容差策略：本阶段同进程为精确/近精确（报告 `maxAbsDiff=0`），跨平台应采用容差阈值并记录最大误差，而非承诺逐位相同。
- 把“物理哈希”和“渲染像素哈希”分开：像素还受字体、GPU 光栅化、编码器影响，跨机器通常不能逐像素一致。

## 6. 复现

```powershell
node validation/run_determinism.js
# 产物：validation/determinism.json，日志 logs/determinism.log
```

验收布尔位于 JSON `acceptance`：`sequential_144_frames / random_30 / repeat_15x3 / replay_10 / snapshot_restore / snapshot_continue` 均为 true。
