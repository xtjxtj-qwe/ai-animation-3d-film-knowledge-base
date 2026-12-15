# 固定时间步长与逐帧模拟（Fixed Timestep）

状态：**IMPLEMENTED + TESTED**（F4 15 项、确定性脚本）。
代码：`../src/physics/physics_frame_driver.js`、`physics_world_manager.js`。

## 1. 为什么物理不能“按真实流逝时间”驱动离线渲染

普通运动学可以直接算第 `f` 帧：`x = f(f)`，与过程无关。刚体物理是数值积分，结果依赖：

- 积分步长 `dt`（步长不同，误差、接触、摩擦、休眠都可能不同）；
- 调用次数与顺序；
- 上一帧的速度、接触流形、休眠状态。

离线逐帧渲染若用墙钟 `deltaTime`，不同机器/负载下步数不同，结果不可复现，也无法随机定位。因此本项目采用**与墙钟解耦的固定步长**。

## 2. 本项目的时间配置

| 量 | 值 |
|---|---|
| 输出/主时间轴 FPS | 24 |
| 物理频率 | 120 Hz |
| 每主帧物理子步 | 5（`120/24`） |
| 主时间轴帧数 | 144（帧号 0–143，时长 6.0 s） |
| 物理 `dt` | `1/120 s` |
| 144 帧总物理步 | 720 |

`PhysicsWorldManager` 创建世界后设置 `world.timestep = 1/120`；`PhysicsFrameDriver` 每推进一个主帧固定调用 5 次 `world.step(eventQueue)`，不做“不足一个物理步的插值/累加器”——因为输出帧与物理帧恰好整数倍对齐，无需插值。

```js
// 概念等价实现（实际代码含事件收集、onStep、状态快照）
for (let s = 0; s < substeps; s++) {
  kinematicProvider?.(currentStep);      // 给定该子步/末态 kinematic 目标
  world.step(eventQueue);
  collector.drain(eventQueue, step);
}
```

> 若未来输出 FPS 不能整除物理频率（如 30fps 配 120Hz 仍为整数 4；但 60fps 配 120Hz 为 2），需明确“每帧固定 N 步”还是“累加器 + 插值”。本阶段只支持整数子步，并在驱动里固化，避免不同帧步数不一致。

## 3. 帧索引与边界

- `frame` 为整数，范围 `[0, maxFrames]`（本场景 `maxFrames=143`）。
- `advance()` 推进 1 帧并执行 5 步；`gotoFrame(f)` 定位；`reset()` 回到初始配置与 step 0。
- 非整数帧、负帧、超过 `maxFrames`、`advance` 越过上限都抛错（F4），不做静默 clamp——静默截断会让渲染序列缺帧却看似成功。
- 主帧 `f` 与送料数据的关系由桥处理：`dataIndex = f + 29`（FEED `offset_frames=29`，speed=1）；INDEX `offset=0`。物理子步使用连续/末态目标，主帧哈希在整数帧采样。

## 4. 随机访问的正确做法

物理没有“直接跳到第 100 帧”的解析解。`gotoFrame(f, {replay:true})` 的可工作方案：

1. `manager.rebuild()` 用初始规格得到全新世界（或恢复到已校验的早期快照）；
2. 从 step 0 按固定步走到目标帧；
3. 中途逐子步喂入 kinematic 轨迹（机构数据是确定的时间函数，可任意重放）；
4. 输出目标帧刚体变换/速度与事件。

不能仅因为“缓存了上次顺序播放的帧结果”就声称支持随机访问：缓存命中只是读结果，没有证明从初始状态可复现。C 阶段专门用“清空状态/新世界重放”做独立比对（见 `DETERMINISTIC_PHYSICS.md`）。

## 5. 子步采样钩子

接触峰值可能发生在两个输出帧之间。`PhysicsFrameDriver` 提供 `onStep(step, bodyStates)`：

- D1 在每个物理子步后计算 signed-gap，得到 `startStep=167/endStep=231` 的接触区间，而不是只看 24fps 整数帧。
- 帧级 `evaluate()` 输出位置、四元数、线/角速度；`frameSummary()` 汇总该帧事件计数。

## 6. 性能与成本

- 144 帧 × 5 步在本机为秒级以内（引擎平均单步约 0.3ms 量级，见基准报告）。
- 全新重放到第 `f` 帧是 O(f) 步；逐帧截图时每帧独立重放，144 次总步数约 `5×(1+…+144)`，仍可在单浏览器内完成。
- 长轴（数千帧）或频繁随机定位时，全量重放会变慢；快照加速是优化方向，但有关节世界的快照恢复尚需重绑（GAP），当前不夸大为“任意帧 O(1)”。
