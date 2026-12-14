# 主时间轴与工艺协调（Stage 13）

> 实现：`src/master_timeline.js`（244 行）、`src/payload_carrier.js`（203 行）、`src/process_interlock.js`（322 行）
> 配置：`config/scene_config.js`（`master_timeline` / `instances[].time_map` / `process`）
> 测试：`validation/test_determinism.js`（15/15）、`validation/test_interlock.js`（16/16）
> 原始数据：`validation/interlock_event_log.json`（144 帧逐帧事实）、`validation/interlock_results.json`

## 1. 主时间轴

```js
MasterTimeline.create({ fps, total_frames, instances: [{ id, data, time_map: { speed, offset_frames } }] })
```

- 主时钟：`fps=24`、`total_frames=144`（6.000 s）、**绝对帧号**。
- 显式映射：`data_frame = round(master_frame * speed + offset_frames)`（本阶段两实例 `speed=1.0`）。
- `evaluate(f)` 是**纯函数**：只依赖 `f`，不含游标/时间累加；测试 `timeline_evaluate_is_pure`
  断言 `evaluate(77)` 两次序列化字节相同，`mapping_table_stable` 断言 `mapTable()` 稳定。
- `coverage()` 证明映射是**全覆盖**：任何主帧 → 数据帧越界即抛 `TIME_MAP_OUT_OF_RANGE`，
  绝不静默 clamp（错误的时间映射必须大声失败，而不是机构冻结）。
- `sampleFrames(count, seed)` 委托 Stage 12 `TimelineController` 的 LCG（固定种子 `20261214`），
  浏览器 QA 与 Node 测试拿到**同一份帧列表**：
  `74 97 94 25 123 73 129 99 115 36 28 61 103 86 140 11 2 107 116 8 58 13 52 35 71 135 4 100 136 49`
  （前 15 帧用于重复测试）。

## 2. 数据源与时间映射

### 2.1 数据流

| 实例 | 数据 | 运动学源 | 帧数 / fps | 曲柄角速度 |
|---|---|---|---|---:|
| `indexer`（`IDX`） | `MechanicalAnimationGeneralization01/scene/geneva_data.js`（**未改**） | Stage 12 日内瓦导出 | 144 / 24 | **150 °/s** |
| `feeder`（`FEED`） | `scene/feeder_data.js`（本阶段导出） | Stage 5 `slider_kinematics.py::solve` | **200 / 24** | **150 °/s** |

- 日内瓦：每工位 90° 分度 + 270° 停歇、2.4 s/工位 → 曲柄 360°/2.4 s = 150 °/s；分度 0.600 s（14.4 帧）、
  停歇 1.800 s（43.2 帧）。导出数据里实测的相 `index` 窗口（整数帧）：
  `[0..14]`、`[58..72]`、`[116..129]`（15/15/14 帧，中点 7 / 65 / 122.5）。
- 曲柄滑块：Stage 12 导出是 120 °/s（4 °/帧）；本阶段从同一 `solve()` 以 **150 °/s（6.25 °/帧）**
  重新采样，使「一个主帧同时推进两根曲柄」成立（1:1 传动轴语义）。
  `theta = 6.25°·(i − 16)`，`i=16` 为曲柄 TDC（θ=0），范围 −100°…1143.75°（3.4549 转，覆盖 144 帧主窗口 + 最大 56 帧偏移）。
- 只改采样表、**不改运动学**：`export_feeder_frames.py` 与 Stage 12 `slider_frames.json` 在 **29 个相同曲柄角**
  上逐件对比，`max_dpos = 0.0 m`、`max_dang = 0.0 rad`（`validation/feeder_export_crosscheck.json`，PASS）。

### 2.2 为什么 `offset_frames = 29`

两实例转速相同后只剩一个常量帧偏移。偏移**由数据推导**，不是凭观感：

1. 分度窗口（来自 `geneva_data.js` 实测）：`[0,14]`、`[58,72]`、`[116,129]`。
2. 约束 A（互锁 R1/R2）：任何分度帧上推料面间隙 ≥ `face_clear_m = 0.075 m`，且分度起点前一帧也满足。
3. 约束 B（工艺）：整个送料推进 + 退回动作应落在停歇期内，且送达发生在停歇。
4. 扫描可得：`offset=29` 时，三个分度窗口首帧对应送料数据帧 29 / 87 / 145，曲柄角 81.25° / 84.75° / 88.0°
   （正在退回、且已在工位外侧），**整个 144 帧中分度帧的最小推料面间隙 = 95.77 mm**，
   高于阈值 75 mm，余量 **20.77 mm**；送料推进从主帧 32 左右开始、帧 44 送达、帧 54 进入 READY，
   全部落在停歇 15..57 内。

### 2.3 覆盖性

| 实例 | 主帧 0 → 数据帧 | 主帧 143 → 数据帧 | 数据总帧 | 未用数据帧 | 小数帧误差 |
|---|---:|---:|---:|---:|---:|
| indexer | 0 | 143 | 144 | 0 | 0 |
| feeder | 29 | 172 | 200 | 56（前 29 + 后 27） | 0 |

送料导出**故意长于**主窗口（200 帧），偏移与未来重定时无需重导；`in_range` 两次都 true。

## 3. 工艺事实（每帧全部来自导出数据，不手填）

`interlock.facts(f)` 读取：

- `indexer phase`：`'index' | 'dwell'`（来自 `geneva_data.js` 的 `mechanism.phase`）
- `feeder slider_x`：滑块局部 x（m）
- `feeder dx = x(f) − x(f−1)`（局部坐标，仅报告）
- `clearance`：推料**领先面**到工位中心的径向距离（m），由 `PayloadCarrier.clearanceAt(f)` 给出；
  `dclearance = clearance(f) − clearance(f−1)`（决定 FEEDING / RETRACTING；**与安装朝向无关**）
- `payload mode/position`：来自承载件
- `wheel_angle_deg`：槽轮角度（deg）

当前配置下的实测范围：

| 量 | 范围 |
|---|---|
| 推料面坐标 | 0.26752 … 0.36750 m |
| 推料面间隙（到工位中心） | 45.0 … 145.0 mm |
| 工件中心 x | 0.22252 … 0.27327 m（主窗口内实际平移 **50.75 mm**；见下方说明） |
| 分度帧最小间隙 | **95.77 mm**（阈值 75.00 mm，余量 20.77 mm） |
| 送达帧 | **44**（`fed_x − station < delivery_tolerance_m = 5e-4` 首次成立；状态为 FEEDING） |

## 4. 工艺互锁状态机

### 4.1 状态与合法图

状态：`READY / INDEXING / DWELL / FEEDING / RETRACTING / INTERLOCKED`（配置 `process.states`）。

```
START → INDEXING → DWELL → FEEDING → RETRACTING → READY → INDEXING → …
                ↘ READY（停歇但未送料/已在安全位）
INTERLOCKED：任何规则违规后的吸收态（walk 中只记一次转移，避免级联噪声）
```

`LEGAL`（`process_interlock.js` 导出）：

```js
{ START:['INDEXING','DWELL'], INDEXING:['DWELL'], DWELL:['FEEDING','READY'],
  FEEDING:['RETRACTING'], RETRACTING:['READY','FEEDING'], READY:['INDEXING'], INTERLOCKED:[] }
```

### 4.2 规则表

| 规则 | 错误码 | 判据 | 求值方式 |
|---|---|---|---|
| R1 | `INTERLOCK_FEED_DURING_INDEX` | `phase==='index'` 且 `clearance < face_clear_m` | 无状态（单帧可判，随机访问安全） |
| R2 | `INTERLOCK_INDEX_START_NOT_RETRACTED` | 上一帧 `dwell` 且其 `clearance < face_clear_m`、本帧进入 `index` | 顺序（walk） |
| R3 | `INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX` | 分度帧上工件 x 小于上一帧（被推料面在分度期推动） | 无状态（看相邻两帧） |
| R4 | `INTERLOCK_ILLEGAL_TRANSITION` | `state(f)` 不在 `LEGAL[state(f-1)]` 且不相等 | 顺序（walk） |
| R5 | `INTERLOCK_MISSING_STATE` | 事实不可用/非有限/phase 未知 | 无状态 |
| R6 | `INTERLOCK_MISSING_MECHANISM` | 配置引用的实例缺失（`UNKNOWN_INSTANCE` 等） | 构造期/求值期抛错 |

每条违规对象字段：`{ code, frame, time_s, instance_ids: ['indexer','feeder'], detail, ...证据 }`
（例如 R1 带 `clearance_m / face_clear_m / slider_x`，R3 带 `payload_x / previous_x`）。

**严格闸门**：`manager.applyMasterFrame(f)` 默认调用 `interlock.assertFrame(f)`（无状态规则），
违规抛 `PROCESS_INTERLOCK`（`err.frame`、`err.violations`），且**该帧不写入场景**（全有或全无）。
负向测试 `strict_gate_refuses_bad_mapping` 用错误 offset=16 的配置在帧 0 即被拒绝。

### 4.3 正向走查（`manager.interlock.walk()`，144 帧，0 违规）

状态计数：`INDEXING 44 / DWELL 55 / FEEDING 20 / RETRACTING 17 / READY 8`（合计 144；无 `INTERLOCKED`）。

12 次转移：

```
0:START>INDEXING  15:INDEXING>DWELL  36:DWELL>FEEDING   46:FEEDING>RETRACTING  54:RETRACTING>READY
58:READY>INDEXING 73:INDEXING>DWELL  93:DWELL>FEEDING  103:FEEDING>RETRACTING 112:RETRACTING>READY
116:READY>INDEXING 130:INDEXING>DWELL
```

即 3 个周期（index → dwell → feed → retract → ready），且每次 `INDEXING` 开始前都把状态机推回 `READY`。
逐帧事实与状态见 `validation/interlock_event_log.json`（每条含 `frame/state/indexer_phase/slider_x_m/dx/clearance_m/dclearance_m/payload_mode/payload_position_m`）。

### 4.4 负向测试（`validation/test_interlock.js`，16/16 PASS）

| 用例 | 触发方式 | 结果（错误码:次数，首帧） |
|---|---|---|
| 错相位（offset=16） | 配置 `time_map.offset_frames=16` 重建时间轴 | `FEED_DURING_INDEX:28`、`INDEX_START_NOT_RETRACTED:2`、`ILLEGAL_TRANSITION:1`，首帧 0；且 `strict_gate` 抛 `PROCESS_INTERLOCK@0` |
| 转速拉伸 1.03 | feeder `speed=1.03` | `FEED_DURING_INDEX:41`、`PAYLOAD_PUSHED_DURING_INDEX:7`、`ILLEGAL_TRANSITION:1`、`INDEX_START_NOT_RETRACTED:2`，首帧 0 |
| 缺事实 | 伪造 `facts` 返回 `ok:false` | `MISSING_STATE:1` |
| 非法状态跳转 | 11 组 `checkTransition(from,to)` | 11/11 正确分类（含 `INTERLOCKED` 无出边、自转为合法） |
| 分度期推工件 | 伪造承载件在分度帧前进 | `PAYLOAD_PUSHED_DURING_INDEX:1` |
| 分度起点未退回 | 伪造前一帧间隙 40 mm | `FEED_DURING_INDEX:2`、`ILLEGAL_TRANSITION:1`、`INDEX_START_NOT_RETRACTED:1` |

每条负向违规都断言含 `code/frame/time_s/instance_ids` 四要素（`negative_misphased_reports_instances`）。

**说明**：R1/R3/R5 为单帧/相邻帧判据，随机访问任意帧都能独立判定；R2/R4 依赖顺序，由 `walk()` 提供，
`walk()` 是时间轴的纯函数，不把运行期状态反馈进场景（场景只消费 `assertFrame`）。

## 5. 工件承载件（`PayloadCarrier`）

设计原则：**只有一个真实信号，没有自创编排**。

- 推料轴由两个 mount 推导：`axis = normalize(feeder_mount − wheel_centre)`；`align = (feeder 局部 +X)·axis`
  （180° 安装 → `align=−1`）。
- 领先面坐标（m，沿轴向外为正）：`face(f) = |feeder_mount − wheel_centre| + cx·align − sliderHalf`，
  `cx` 为滑块局部 x、`sliderHalf = slider_len_m/2 = 0.0275`。
- 工件位置：`fed_x(f) = max(station, runningMin_{k≤f}(face(k) − halfX))`，`halfX = size_m[0]/2 = 0.045`。
  物理含义：**推料面只能推不能拉，工位挡块挡住工件**。先一次性构建 144 行查表（`buildTable()`），
  `poseAt(f)` 纯查表，无时钟/无增量状态。
- 工件对象：`SCENE::payload`，`BoxGeometry(0.090, 0.024, 0.014)`，位于 `(fed_x, 0, 0.019)`，绕 z 不转（`angle_rad=0`）。
- 送达帧：`fed_x − station < delivery_tolerance_m(5e-4)` 首次成立 → **44**（此时状态 `FEEDING`）。

**为什么主窗口内工件只移动 50.75 mm 而不是 100 mm**：主帧 0 对应送料数据帧 29（曲柄 81.25°，处于退回中段），
推料面此时在 0.3183 m；工件的单调初始值取 `min(retracted_x_m=0.3225, face(0)−0.045)=0.27327`，
即"工件贴着当前推料面"（上一周期的推料动作在窗口开始前已把工件留在这里）。随后推料面继续退到
0.3675 m，再在停歇期（约主帧 32）追赶上工件并把它推进 50.75 mm 到工位 0.2225 m。
`retracted_x_m = station + 0.100` 是行程设计上界，不是窗口内实测位移；滑块全行程 100 mm 体现在
推料面范围 0.2675…0.3675 m。若把偏移改到让窗口从"完全退回"开始（如 offset=44），推料会在分度期
（主帧 1 起）就推动工件，触发 R3 `INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX`——所以 offset=29 是满足全部
互锁规则的取值。

### 未实现：工件由轮盘槽携带（GAP-13-02）

测量原因：若工件进入轮盘半径内随槽转，它会穿过 indexer 驱动扇区——曲柄腹板扫过的 `|p−C| ≤ 0.163`
覆盖轮盘角 177°…273°，且驱动销轨道在 0.1556 m 半径处正好经过；该扇区每转必过，携带盘会撞上。
因此工位放在轮缘外（工件内端面 0.1775 m，距 0.16876 m 轮缘 8.7 mm），工件**只做直线推送**，
不随轮盘转动（`mode` 恒为 `'fed'`，`describe().mode_per_frame` 144 个 `'fed'`）。
这是已记录的能力边界，不是渲染/文字掩盖。

## 6. 时间映射速查（节选）

| master | IDX data | FEED data | 状态（walk） |
|---:|---:|---:|---|
| 0 | 0 | 29 | INDEXING |
| 14 | 14 | 43 | INDEXING |
| 15 | 15 | 44 | DWELL |
| 36 | 36 | 65 | FEEDING（开始） |
| 44 | 44 | 73 | FEEDING（送达） |
| 46 | 46 | 75 | RETRACTING |
| 54 | 54 | 83 | READY |
| 58 | 58 | 87 | INDEXING |
| 65 | 65 | 94 | INDEXING（中段） |
| 73 | 73 | 102 | DWELL |
| 93 | 93 | 122 | FEEDING（第二次） |
| 116 | 116 | 145 | INDEXING |
| 130 | 130 | 159 | DWELL |
| 143 | 143 | 172 | DWELL |

完整 144 行：`manager.timeline.mapTable()` 或 `validation/determinism_results.json` 的 `mapping`。
