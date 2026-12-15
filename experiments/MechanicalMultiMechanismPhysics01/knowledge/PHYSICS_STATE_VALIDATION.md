# 物理状态校验（Stage 15）

> 代码：`src/validation/scene_validator.js`、`src/validation/contact_classifier.js`、`src/validation/obb.js`
> 结果：`validation/nominal_trace.json` 每帧 `validation` 字段、`validation/scenario_results.json`

## 1. 为什么需要独立一层

Rapier 只回答"两个碰撞体是否重叠"，不回答"这次接触是不是设计意图"。如果直接把引擎事件当结论，会出现三类错误：

1. 工件擦到 Geneva 轮（不该碰）被记成"送料接触"；
2. 工件被导轨挡住（应该发生）被记成"意外碰撞"导致整段判失败；
3. 观测丢失（拿不到 bodyState）时默认"没问题"。

校验层的任务就是把这三类错误挡在报告之外：**按几何分类 + 悲观聚合 + 不把 UNKNOWN 当 SAFE**。

## 2. 配对分类（几何判据，不读时钟）

monitored pairs（8 组）：

| # | 配对 | kind | 允许的接触状态 |
|---|------|------|----------------|
| 1 | pusher ↔ workpiece | design | `DESIGN_CONTACT`（推进相位）/ `RE_CONTACT`（工件已在接收区时的再接触） |
| 2 | workpiece ↔ table | support | `SUPPORT_CONTACT` |
| 3 | workpiece ↔ rail_high | guard | `GUARD_CONTACT` + 穿透测量 |
| 4 | workpiece ↔ rail_low | guard | 同上 |
| 5 | workpiece ↔ backstop | guard | 同上 |
| 6 | workpiece ↔ geneva_wheel | unexpected | 只允许 `SEPARATED` |
| 7 | workpiece ↔ workpiece_staged | unexpected | 只允许 `SEPARATED` |
| 8 | pusher ↔ rail_* / backstop | unexpected | 只允许 `SEPARATED` |

分类器输出 7 种状态：`SEPARATED / DESIGN_CONTACT / RE_CONTACT / GUARD_CONTACT / SUPPORT_CONTACT / UNEXPECTED_COLLISION / UNKNOWN`。

几何用 2.5D SAT（把 OBB 投影到 XY 平面，考虑 yaw，忽略 z 向堆叠）＋点到 OBB 距离。选择 2.5D 的理由：本场景所有接触都发生在同一平面层，3D SAT 会引入 z 向薄片误差却没有额外信息。

## 3. 聚合规则（悲观）

```
任一 UNEXPECTED_COLLISION                → UNSAFE
任一 UNKNOWN（配对或体状态）              → UNKNOWN
护栏穿透 > max_penetration_m (1.5 mm)    → UNSAFE (PENETRATION_LIMIT)
否则                                      → SAFE
```

三条硬约束：

1. **UNKNOWN 永远不升级为 SAFE**。`workpiece_zone.detect()` 在缺数据时返回 `known:false`，下游 permit 直接拒绝（`state_unknown` 场景：全程拒绝分度，delay 143）。
2. **不通过扩大碰撞体间隙掩盖穿透**。validator 用的就是建物理世界时那组 half extents，没有额外的 skin 减法。
3. **不用"看起来没碰到"代替测量**。所有 gap 由 bodyState 计算，命令轨迹不参与。

## 4. 每帧输出

`validation/nominal_trace.json` 的 `trace[f].validation`：

```json
{ "status": "SAFE", "worst_pair": null, "max_guard_penetration_m": 0, "min_wheel_clearance_m": 0.006813,
  "pairs": [ { "name": "pusher_workpiece", "kind": "design", "status": "DESIGN_CONTACT", "gap_m": -0.000054 }, ... ] }
```

汇总（`scenario_results.json` → `summary.validation`）：`worst_status`、`max_guard_penetration_mm`、`min_wheel_clearance_mm`。

## 5. 六个场景的校验结果

| 场景 | 最差状态 | 护栏穿透 | 轮间隙 | 说明 |
|------|----------|----------|--------|------|
| nominal | SAFE | 0 mm | 6.813 mm | 144 帧全 SAFE |
| no_blank_in_lane | SAFE | 0 mm | 145.955 mm | 工件停在停放区，无接触 |
| lateral_drift_guard | SAFE | 0.0662 mm | 6.817 mm | 横向注入被导轨挡住，判 GUARD 而非 UNEXPECTED |
| backstop_impact | SAFE | 0.0162 mm | 5.258 mm | 0.6 m/s 撞端挡，穿透有界 |
| feed_during_index | SAFE | 0 mm | 6.813 mm | 违规由工艺层记录，空间仍安全（STAGE15-FIX 后该场景违规数为 0，见 5.1） |
| state_unknown | SAFE | 0 mm | 6.813 mm | 空间 SAFE，但**工件观测 UNKNOWN** → 拒绝分度 |

最后一行是本阶段最重要的分离：**空间安全 ≠ 工艺可继续**。`state_unknown` 的空间校验是 SAFE（几何确实没问题），但工件状态 UNKNOWN 使 permit 全部拒绝。把两者混在一起会得到"因为 SAFE 所以可以分度"的错误结论。

### 5.1 四个异常时序场景的校验（STAGE15-FIX）

| 场景 | 最差状态 | 护栏穿透 | 轮间隙 | 说明 |
|------|----------|----------|--------|------|
| A `feed_during_index`（offset 55） | SAFE | 0 mm | 6.813 mm | 互锁只推迟分度，不改变几何 |
| B `index_while_feeder_not_retracted`（offset 16） | SAFE | 0 mm | 6.776 mm | 推头在 0.30 m 线附近等待与退回，无挤压 |
| C `feed_request_during_index` | SAFE | 0 mm | 6.813 mm | 请求排队期间机构停在同一姿态 |
| D `feed_gate_hold`（offset 40） | SAFE | 0 mm | 6.760 mm | 起点保持 9 帧，面位不变 |

互锁不引入新的空间风险：四个场景的 `worst_status` 都是 SAFE。按本文件的悲观聚合规则（任一对 UNSAFE 即整帧 UNSAFE），SAFE 等价于全程没有 `UNEXPECTED_COLLISION`/`UNSAFE` 配对。反过来说，**互锁本身不改变空间判断**——它只改变"机构什么时候动"，空间校验仍独立读几何。

注意逐帧审计文件 `abnormal_scenarios.json` 的 `per_frame` 不含 validate 结果（字段是 `f/gclk/fclk/mv/ang/face/rate/advNext/holdG/holdF/wpX/wpSpd/inZone/state/permI/reason`），空间结论在每场景的 `summary.validation` 里，这是两套独立记录。

## 6. 空间与碰撞测试（Node 侧断言）

`tests/run_node_tests.js` 中 C 组：

- 非预期碰撞不会被判为设计接触（构造成轮盘重叠，断言 `UNEXPECTED_COLLISION` 且聚合 UNSAFE）；
- `UNKNOWN` 不会被判为 `SAFE`（丢观测后断言 `status === 'UNKNOWN'` 且 permit 拒绝）；
- 不通过扩大间隙掩盖穿透（同一 bodyState 下，配置 half extents 不变则穿透值不变；测试比对两个不同间隙设置的分类差异）。

## 7. 扩展方式

1. 新静态体 → 在 `scene_config.RAILS`（或新增数组）注册，`SceneValidator` 自动纳入。
2. 新可控接触 → 在 validator 的 pairs 列表加一行并指定 `kind`。
3. 新状态 → 必须在聚合规则里明确它的归属（升 UNSAFE / 降 UNKNOWN / 保持 SAFE），并在 `npm test` 加一条断言。
4. 任何"为了让测试通过而放宽穿透上限"的改动都视为降低断言，不允许（`STAGE15_REPORT.md` 禁止事项）。