# 工艺协调与互锁（Stage 15）

> 代码：`src/coordination/process_state_machine.js`、`src/coordination/workpiece_zone.js`、`src/coordination/mechanism_scheduler.js`
> 结果：`validation/process_cycles.json`、`validation/scenario_results.json`、`validation/abnormal_scenarios.json`
> 2026-12-15 STAGE15-FIX：许可不再只是标志，`permits` 直接驱动调度器的时钟保持（第 4 节已重写）。

## 1. 为什么不能按时钟判断

Stage 13 的互锁可以靠"窗口内/窗口外"的帧区间写死，因为工件是运动学携带的、位置可预测。
Stage 15 的工件是 dynamic：同一帧号下工件可能已经被推走、卡住、被挡住或者根本不在通道里。所以这里的**每一条许可条件都必须是状态量**：

| 判据 | 阈值（`config.PROCESS`） | 来源 |
|------|--------------------------|------|
| 推头是否安全退回 | `feeder_clear_face_x_m = 0.30`（推头前缘 ≥ 0.30 m） | `FeederKinematicBridge.leadingFaceX(f)` |
| 工件是否在送料通道 | `lane_x_m = [0.245, 0.320]`、`lane_half_y_m = 0.030` | `workpiece_zone.detect()` |
| 推头是否在推进 | `advance_rate_tol = 0.0004 m/帧` | 前缘差分 |
| 推头是否会推进（前瞻） | 同上 + 导出方向 | `pusher.advancing_next`、`FeederClockBridge.wouldAdvanceAtClock(clock+1)` |
| Geneva 是否在分度 | `geneva_motion_tol = 0.30 °/帧` | `GenevaKinematicBridge.appliedAngleAt()` 差分（按机构时钟） |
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

`requestIndex(frame)`（申请开始分度）与 `requestFeed(frame)`（申请送料冲程）。拒绝原因共五种，全部可机器判定：

| 码 | 含义 | 触发场景 |
|----|------|----------|
| `WORKPIECE_STATE_UNKNOWN` | 工件状态缺失/非有限/无法解释 | `state_unknown` |
| `WORKPIECE_NOT_SAFE` | 工件越出允许区（工位 + 停放区） | 任何越界 |
| `FEEDER_NOT_CLEAR` | 推头未退到 0.30 m 之外 | 送料未退即请求分度（场景 B） |
| `FEEDER_ADVANCING` | 推头正在推进，或导出方向表明下一帧会推进（前瞻） | 分度窗口与送料冲程重叠 |
| `WHEEL_KEEPOUT` | 工件进入轮盘禁区 | 侵入轮缘 |

`FEEDER_ADVANCING` 是 STAGE15-FIX 新增的：只判"rate < 0"是**反应式**的，会在冲程第一帧漏判，于是分度在送料起步前一帧启动，最后表现为分度中段送料插入。改成读 `advancing_next`（命令侧方向）后才能在最前面拦住。

**明确不把"工件停在送料通道内"作为拒绝理由**：Stage 13 的工艺本来就允许托盘停在工位等待分度，真正的规则是"推头必须退出"。把两者混为一谈会让 Geneva 在第一周期之后永久停摆——早期版本踩过这个坑（见 `README.md` 的排错记录）。

## 4. 拒绝如何变成真实动作（STAGE15-FIX 重写）

- **拒绝 = 这台机构的时钟本帧不前进**。`scheduler.plan()` 每帧读 `permits.index` / 推头前瞻状态，决定 `genevaClock` 与 `feederClock` 是 `+1` 还是保持。保持不改变位姿，所以既不是冻结（位姿不变但时钟会继续）也不是跳变（恢复时从同一姿态接着走）。
- **保持只发生在运动边界**：轮子在 dwell 边界等（R1：没有 index permit 不能进入运动段），推头在行程起点等（R3：轮子本帧在动就不许起步推进）。已经开始的行程必须走完（R2）。三个异常场景的 `mid_stroke_holds` 都是 0。
- **违规不再是补救手段**。修正前 `feed_during_index` 靠"记录 `FEED_ADVANCE_DURING_INDEX` + 把 Geneva 延迟 29 帧"收场，推头动作并没有被阻止。现在场景 A 的违规计数为 **0**、重叠帧 **0**，第一次分度被整体推迟 29 帧后在合法窗口执行（`index_starts=[30,88]`）。
- `FEED_ADVANCE_DURING_INDEX` 违规码仍保留，但角色变了：它是**回归哨兵**——如果调度器失效、推头再次在分度中推进，它会立刻触发。不能反过来拿"违规为 0"单独当互锁证据，证据是逐帧的 `geneva_moving × pusher_advancing` 交叉表（`abnormal_scenarios.json` 的 `per_frame`）。
- **请求不丢**：`requestFeed(f)` 在禁止窗口返回 `deferred:true` 并给 `resolved_frame`，由后续停歇窗口认领；无法认领则保持 deferred 并报 BLOCKED，绝不代跑。

仍然不能做的（GAP-091）：两侧都不可中途抢占，延后量取决于对侧剩余行程（A 29 帧、B 10 帧）；延后不追赶、不重同步（GAP-098）。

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
| `feed_during_index` | 0 违规、送料未在分度中推进、分度整体推迟 29 帧 | 异常输入被真正挡住：`index_starts=[30,88]`，`delivered=0`、`BLOCKED_NO_WORKPIECE@88` |
| `state_unknown` | 违规 `WORKPIECE_STATE_UNKNOWN` + delay 143 | 观测丢失时全程拒绝分度，绝不假设安全 |

### 7.1 异常时序四场景（`validation/abnormal_scenarios.json`）

| 场景 | 构造 | 互锁行为 | 结果 |
|------|------|----------|------|
| A `feed_during_index` | `feeder_offset_override=55`（用户指定保留） | 起始就在冲程中段 → R2 让它走完，第一次分度在 dwell 边界等 29 帧（`deferrals` 1–29，原因 `FEEDER_ADVANCING`+`FEEDER_NOT_CLEAR`） | 重叠帧 0、违规 0、`mid_stroke_holds` 0、瞬移 0；分度 `[30,88]` 各 14 帧完整；零件在第一周期开始前就已在接收区（`zone_at_start`），无周期可认领 → `BLOCKED_NO_WORKPIECE@88`，**不宣布成功** |
| B `index_while_feeder_not_retracted` | `feeder_offset_override=16` | 请求分度时推头面 0.2679 < 0.30 → 分度推迟 10 帧（`FEEDER_NOT_CLEAR`），推头单调退回 0.2679→0.3068，f11 才起分度 | `DELIVERED@127` + `BLOCKED_INCOMPLETE@69`（第一周期没料），worst SAFE、穿透 0 mm |
| C `feed_request_during_index` | nominal 相位 + `feed_request_frames:[62,63]` | 两次请求均 `granted:false`、`deferred:true`、`reason:GENEVA_INDEXING`，`resolved_frame:74` | 请求到解析之间无任何推进帧；请求被记录而非丢弃 |
| D `feed_gate_hold` | `feeder_offset_override=40` | 推头在行程起点被真正保持 f6–14（`impact:STROKE_START`），9 帧面位恒为 0.367492、`Δ≤1e-9`，同期轮子 9/9 帧在分度 | 解除后行程继续（rate −0.00028→−0.00148），`DELIVERED`；另有 f72 单帧保持 |

## 8. 扩展这份协调逻辑的最小步骤

1. 新判据先在 `scene_config.PROCESS` 里加阈值，不要写魔法数字。
2. 新拒绝原因加进 `PERMIT_CODES`，并在 `scenario_defs.js` 补一个能触发它的场景。
3. 新结论（如有）必须三值化并写清"何时判定"，不要用"看起来完成了"。
4. 跑 `npm run test:scenarios`，确认 `nominal` 的周期结论没被改坏。