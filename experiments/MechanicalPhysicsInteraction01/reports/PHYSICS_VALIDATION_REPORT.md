# 物理验证报告（PHYSICS_VALIDATION_REPORT）

- 日期：2026-12-15；引擎 Rapier 0.21.0（Node + 浏览器 WASM）。
- 数据：`../validation/d1_feeder_push.json`、`d2_friction.json`、`d3_joints.json`；测试 `../tests/node_test_results.json`、`../tests/browser_test_results.json`。
- 性质：**教学演示参数**，非材料/载荷标定，不构成工程结论。

## 1. D1 机构推动动态工件

复用 Stage13 `feeder_data.js` 与 `scene_config.js`（FEED speed=1 offset=29，mount Rz180、r=0.495、z=0.022），未重写曲柄滑块公式。24fps/120Hz/5 子步，f0–57。

| 指标 | 值 |
|---|---|
| 工件初始 x | 0.26127 m |
| 工件末态 x | 0.222602 m |
| 位移 | **−38.67 mm**（朝 −X 工位） |
| 最大速度 | 0.1372 m/s |
| 最大几何重叠 | 0.073 mm |
| 几何接触区间 | step167–231（约 f33.4–46.2；逐帧 f34–46） |
| 脱离（间隙>skin） | f47（2.1 mm） |
| 原始 pusher-wp START | step0 一条（预测配对，caveat） |
| 原始 END / 接触力事件 | 0 / 0（力事件未验证） |

工件速度在接触窗内上升并随推头减速/摩擦回落，脱离后静止；不是复制推头位移。逐帧 trace 完整保存在 JSON。

## 2. D2 重力、斜面、摩擦

20° 斜面 + 水平面；低/高 μ 对照：

| 场景 | μ=0.05 | μ=0.8 |
|---|---|---|
| 斜面沿程位移 | 1.4117 m | 0.0011 m（近似保持） |
| 平面 1m/s 停距 | 1.0183 m / 2.017 s | 0.0626 m / 0.125 s |
| 理论停距 v²/(2μg) | 1.0194 m | 0.0637 m |

对比布尔 `low_mu_slides_more / high_mu_holds_or_limited / low_mu_longer_stopping_distance` 均 true。低 μ 组另记录动态球滚出（末态高速/远距，见 JSON）。

## 3. D3 关节

| 关节 | 关键结果 |
|---|---|
| Revolute（Y） | 最大锚点漂移 0.032 mm，离轴角速度 0，摆杆摆动；指纹 `bdff6f46` 两次一致 |
| Prismatic（Z，限位 ±0.25） | 横向漂移 0 mm，z 0.20→−0.25 到下限；指纹 `79ac3e38` 两次一致 |

关键修复：固定支座/导轨碰撞体设为 `sensor`，消除相连碰撞体互穿与关节求解对抗（修复前漂移约 50.9 mm / 23 mm）。另验证 fixed/spherical 可创建（F3）。

## 4. 自动化测试

- Node：**94/94 通过**。分组 F1 刚体管理 18、F2 碰撞接触 13、F3 关节 11、F4 时间轴 15、F5 混合/Stage13 复用 15、F6 证据产物 4、F7 适配器/快照 12、**F8 D2b 障碍物碰撞 6**。
- 浏览器（HeadlessChrome/158 + WASM）：**20/20 通过**，含重力、碰撞 START/END、kinematic 推箱 >30mm、关节摆动、5 子步、两次全新运行 f143 一致、offset=29/200 帧/`f+29` 映射。
- F5 经 Stage13 `_harness.buildScene`：互锁 walk 合法 0 违规；状态 INDEXING44/DWELL55/FEEDING20/RETRACTING17/READY8；`carrier.delivered_frame===44`。
- 统一入口：`npm test`（Node 94）、`npm run test:browser`、`npm run test:determinism`、`npm run test:d2b`、`npm run test:all`；失败返回非零（已负向验证）。

## 4b. D2b 固定障碍物碰撞（补充）

见 `../validation/d2b_obstacle_collision.json`。无摩擦地面 + STATIC 墙（面 x=0.58 m）+ 60 mm 方块（e=0.6，v0=1.5 m/s，120 Hz，360 步）：

| 用例 | 墙 e | 有效 e | 撞击 step | vx 前→后 | 实测 e |
|---|---|---|---|---|---|
| matched | 0.6 | 0.6 | 35 | 1.5 → −0.8838 | 0.5892 |
| one-sided | 0.0 | 0.3 | 35 | 1.5 → −0.4440 | 0.2960 |

几何最小间隙 0 mm、穿透有界；原始事件 started 2 / ended 1、接触力 0 条（未验证）；重复指纹 `43523ef0` 一致；11/11 断言通过。结论：Rapier 默认按两侧恢复系数**平均值**合成，单侧设置只能得到一半反弹。

## 5. 未通过/未验证项（不掩盖）

- Rapier 本构建按 handle 回查流形/刚体不可靠；原始 START 提前、STOP 延迟；接触力事件 0 条。D1 接触时段依赖几何采样 + 速度证据（GAP-077）。
- 摩擦/停距与库仑理论接近但仍是教学参数；未做材料标定、磨损、噪声、柔性体、复杂接触。
- 关节为 impulse 约束，非真实轴承/导轨；快照不重绑关节包装，关节场景走 rebuild 重放。
