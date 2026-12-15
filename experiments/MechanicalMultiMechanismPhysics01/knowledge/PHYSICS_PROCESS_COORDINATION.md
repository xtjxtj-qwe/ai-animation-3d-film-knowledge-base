# 工艺协调与互锁（Stage 15）

> 代码：`src/coordination/process_state_machine.js`、`src/coordination/workpiece_zone.js`
> 结果：`validation/process_cycles.json`、`validation/scenario_results.json`

## 1. 为什么不能按时钟判断

Stage 13 的互锁可以靠"窗口内/窗口外"的帧区间写死，因为工件是运动学携带的、位置可预测。
Stage 15 的工件是 dynamic：同一帧号下工件可能已经被推走、卡住、被挡住或者根本不在通道里。所以这里的**每一条许可条件都必须是状态量**：

| 判据 | 阈值（`config.PROCESS`） | 来源 |
|------|--------------------------|------|
| 推头是否安全退回 | `feeder_clear_face_x_m = 0.30`（推头前缘 ≥ 0.30 m） | `FeederKinematicBridge.leadingFaceX(f)` |
| 工件是否在送料通道 | `lane_x_m = [0.245, 0.320]`、`lane_half_y_m = 0.030` | `workpiece_zone.detect()` |
| 推头是否在推进 | `advance_rate_tol = 0.0004 m/帧` | 前缘差分 |
| Geneva 是否在分度 | `geneva_motion_tol = 0.30 °/帧` | `GenevaKinematicBridge.appliedAngleAt()` 差分 |
| 接触判据 | `contact_skin_m = 0.0015` | 几何 signed gap |
| 允许穿透上限 | `max_penetration_m = 0.0015` | validator |

帧号只出现在日志里，用于追溯，不参与任何判定。

## 2. 状态机

```
BOOT → INDEXING → DWELL_READY → FEED_ADVANCE → FEED_CONTACT → FEED_PUSH → FEED_RETURN
                     ▲                                                        │
                     └──────────── RETRACTED_SAFE ←──────────────────────────┘
                                     │
                                     └→ INDEXING …
```

| 迁移 | 触发条件（实测，非帧号） | 名义样例帧 |
|------|--------------------------|------------|
| BOOT → INDEXING | Geneva 轮在动 | 1 |
| INDEXING → DWELL_READY | 轮角速率 < 0.30 °/帧，连续 2 帧 | 16 |
| DWELL_READY → FEED_ADVANCE | 推头前缘推进 > 0.4 mm/帧 | 18 |
| FEED_ADVANCE → FEED_CONTACT | 推头—工件几何间隙 ≤ 1.5 mm | 34 |
| FEED_CONTACT → FEED_PUSH | 工件速度 > 0 且仍在接触 | 35 |
| FEED_PUSH → FEED_RETURN | 推头前缘速率反向 | 46 |
| FEED_RETURN → RETRACTED_SAFE | 前缘 ≥ 0.30 m | 55 |
| RETRACTED_SAFE → INDEXING | 轮开始转动 | 59 |

注意 f1 就开始 INDEXING 而不是 f0：Stage 11 的 Geneva 数据在 f0 是静止端点，f1 才出现非零角速率（与 GAP-074 的窗口定义一致）。

## 3. 两类许可与四类拒绝原因

`requestIndex(frame)`（申请开始分度）与 `requestFeed(frame)`（申请送料冲程）。拒绝原因只有四种，全部可机器判定：

| 码 | 含义 | 触发场景 |
|----|------|----------|
| `WORKPIECE_STATE_UNKNOWN` | 工件状态缺失/非有限/无法解释 | `state_unknown` |
| `WORKPIECE_NOT_SAFE` | 工件越出允许区（工位 + 停放区） | 任何越界 |
| `FEEDER_NOT_CLEAR` | 推头未退到 0.30 m 之外 | 送料未退即请求分度 |
| `WHEEL_KEEPOUT` | 工件进入轮盘禁区 | 侵入轮缘 |

**明确不把"工件停在送料通道内"作为拒绝理由**：Stage 13 的工艺本来就允许托盘停在工位等待分度，真正的规则是"推头必须退出"。把两者混为一谈会让 Geneva 在第一周期之后永久停摆——早期版本踩过这个坑（见 `README.md` 的排错记录）。

## 4. 违规（violation）与拒绝的区别

- **拒绝**：许可不成立，系统不推进那一步（行为后果：Geneva 相位延迟）。
- **违规**：数据驱动的机构本身走完了动作，与工艺规则冲突，系统只能记录，不能改写。
  名义数据里送料冲程在 `feed_during_index` 场景被覆盖成 55 帧偏移，导致 Geneva 分度期间推头推进 → `FEED_ADVANCE_DURING_INDEX`，同时 Geneva 被延迟 29 帧作为补救。
  
这条边界是有意的：把 kinematic 推头按帧冻结会在中途制造非物理跳变（工件被瞬间穿过或脱离），所以选择"检测 + 延迟 Geneva"而不是"冻结推头"（GAP-091）。

## 5. 周期结论：三值，不允许含糊

| 结论 | 定义 | 名义样例 |
|------|------|----------|
| `DELIVERED` | 工件进入接收区、稳定停住、推头安全退出 | 周期 #0，判定帧 59 |
| `BLOCKED_NO_WORKPIECE` | 冲程跑了但通道里没有工件（`empty_stroke`） | 周期 #1，判定帧 117 |
| `BLOCKED_INCOMPLETE` | 有工件但没在接收区停稳 | 未在名义出现（`no_blank_in_lane` 也不出现，因为连工件都没有） |

两条硬规则：

1. `zone_at_start = true` 的周期**不得**再宣称 DELIVERED。否则第二循环会因为"工件本来就在接收区"而误报成功——这是修复过的真实 bug。
2. 判定时机是"下一次 INDEXING 开始"或"最后帧"，不是"进入接收区的瞬间"，因为只有那时才知道工件是否稳定留下。

## 6. 名义时间线（可对照 `process_cycles.json`）

| 帧 | 事件 | 数值 |
|----|------|------|
| 16 | 第一次 dwell 开始 | 轮角 −90° 稳定 |
| 18 | 送料推进 | 推头前缘 0.3640 m |
| 34 | 首次几何接触 | gap ≤ 1.5 mm，工件 x 0.2484 |
| 38 | 进入接收区 | x ∈ [0.215, 0.240] |
| 45 | 推到终点 | x 0.22258，峰值速度 0.137 m/s |
| 46 | 推头回退 | — |
| 49 | 停稳确认（速度 < 0.02 m/s 连续 5 帧） | — |
| 55 | 推头安全退出 | 前缘 0.300 m |
| 59 | 判定 `DELIVERED`，Geneva 开始第二次分度 | 轮角 −90° → −180° |
| 74 | 第二次 dwell | — |
| 101 | 第二循环推头再次轻触已交付工件（`recontact`） | 不改变工件位置 |
| 113 | 推头安全退出 | — |
| 117 | 判定 `BLOCKED_NO_WORKPIECE` | `empty_stroke` |

第二循环的"再接触"是数据决定的（送料数据在 144 帧里有两个完整冲程），它被单独标注为 `recontact`，不得计入 `DESIGN_CONTACT`——否则接触统计会把"空推一次"当成有效送料。

## 7. 六个场景说明了什么

| 场景 | 结果 | 说明 |
|------|------|------|
| `nominal` | DELIVERED + BLOCKED_NO_WORKPIECE，delivered 1 | 正常送一个、第二循环无料 |
| `no_blank_in_lane` | 两周期都 BLOCKED_NO_WORKPIECE，工件位移 −0.007 mm | 没料绝不宣布成功，也不瞬移补料 |
| `lateral_drift_guard` | GUARD_CONTACT + 仍 DELIVERED | 横向注入 0.30 m/s，被导轨挡住，不是"意外碰撞" |
| `backstop_impact` | 60 cm/s 直冲端挡，停靠 0.221041，穿透 0.0162 mm | 端挡真实拦住工件 |
| `feed_during_index` | 违规 `FEED_ADVANCE_DURING_INDEX` + delay 29 | 工艺冲突被记录，分度被推迟而非取消 |
| `state_unknown` | 违规 `WORKPIECE_STATE_UNKNOWN` + delay 143 | 观测丢失时全程拒绝分度，绝不假设安全 |

## 8. 扩展这份协调逻辑的最小步骤

1. 新判据先在 `scene_config.PROCESS` 里加阈值，不要写魔法数字。
2. 新拒绝原因加进 `PERMIT_CODES`，并在 `scenario_defs.js` 补一个能触发它的场景。
3. 新结论（如有）必须三值化并写清"何时判定"，不要用"看起来完成了"。
4. 跑 `npm run test:scenarios`，确认 `nominal` 的周期结论没被改坏。