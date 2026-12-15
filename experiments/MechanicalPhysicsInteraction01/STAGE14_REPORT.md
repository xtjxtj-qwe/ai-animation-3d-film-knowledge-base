# STAGE14_REPORT — 机械动画物理交互与混合动力学系统研究

- 仓库：`ai-animation-3d-film-knowledge-base`
- 分支：`learning/mechanical-physics-interaction-01`
- 基线：`e94814b1f5f705003b057b47ffe9b129ac42e3e4`（从该 commit 新建；未改 `main`，未合并）
- 日期：2026-12-15
- 主验证引擎：Rapier `@dimforge/rapier3d-compat@0.21.0`（WASM）；对照 cannon-es `0.20.0`；调研 Jolt `jolt-physics@1.1.2`
- 运行环境：Windows x64，Node `v22.23.2`，npm `10.9.8`，Python `3.13.16`，ffmpeg `9.1`，HeadlessChrome/158.0.0.0

> 所有数字来自 `validation/*.json`、`tests/*_test_results.json`、`logs/*.log`，可复跑；本报告不手工改写结果。

---

## 1. 目标达成总表

| 工作包 | 状态 | 证据 |
|--------|------|------|
| A 引擎调研/选型/最小基准 | TESTED | `knowledge/PHYSICS_ENGINE_RESEARCH.md`、`ENGINE_COMPARISON.md`、`reports/ENGINE_BENCHMARK_REPORT.md`、`validation/engine_benchmark.json` |
| B 通用物理适配层（6 模块） | IMPLEMENTED/TESTED | `src/physics/*`、`src/adapters/*`，F1/F2/F3/F7 测试 |
| C 固定步长与确定性 | TESTED（同进程） | `reports/DETERMINISM_REPORT.md`、`validation/determinism.json` |
| D 接触/摩擦/关节实验（D1/D2/D2b/D3） | TESTED（教学参数） | `validation/d1_feeder_push.json`、`d2_friction.json`、`d2b_obstacle_collision.json`、`d3_joints.json` |
| E Geneva+Feeder+工件综合场景 | IMPLEMENTED/TESTED | `src/scenes/`、`renders/keyframes/`、F5 复用测试 |
| F Node≥80 / 浏览器≥20 | TESTED | Node **94/94**（含 F8 D2b 6 项）、浏览器 **20/20** |
| G 6–8s 样片 + ≥5 关键帧 | TESTED（辅助渲染） | `renders/physics_interaction_6s.mp4`（144 帧/6.000s）、`contact_sheet.png`、6 张关键帧 |
| H 知识文档/索引/GAP | DONE | `knowledge/` 10 份、`reports/` 4 份、根 `00_Overview/{INDEX,CHANGELOG,GAPS}` |

未验证/受限能力统一进 `00_Overview/GAPS.md`（GAP-076 起），不在此表标 VERIFIED。

---

## 2. 技术选型（摘要）

三引擎均真实安装；Rapier 与 cannon-es 完成同一最小实验（固定地面 + 动态方块/球 + 运动学推块 + 重置复跑），Jolt 完成安装、ESM/WASM 加载与 API 调研（未跑同一基准，原因见研究文档，记 GAP）。

| 指标（本机，固定步长 1/120 s，与主场景一致） | Rapier 0.21 | cannon-es 0.20 |
|---|---|---|
| 初始化 ms | 88.9 | 139.5 |
| 平均单步 ms | 0.3248 | 0.3079 |
| 方块静止 z（m） | 0.3499 | 0.2472（碰撞体/外形建模差异，见报告） |
| 首次推动接触 step | 341 | 340 |
| 重复指纹一致 | 是 `f8ba5bb2a215d8bc` | 是 `dc3cc746fc44f612` |
| 关节类型 | revolute/prismatic/fixed/spherical | 需约束类组合，关节能力较弱 |
| 运动学刚体 | `kinematicPositionBased/VelocityBased` | kinematic body + 手动速度 |
| 快照 | `takeSnapshot()` / 静态 `restoreSnapshot()` | 无内建世界快照 |

**结论：保留 Rapier 为主验证引擎。** 理由：四类刚体角色齐全、`setNextKinematicTranslation` 适合“机构轨迹驱动推头”、内建 impulse joints 与世界快照、WASM 性能与浏览器/Node 双端一致。cannon-es 作为纯 JS 确定性/易读对照保留；Jolt 记录为“能力强但本阶段 WASM/API 接入成本与句柄模型不占优”的备选，不宣称其基准失败（安装成功，仅未完成同场基准）。

---

## 3. 混合系统架构（工作包 B/E）

单向数据流，禁止双向覆盖：

```
Master Timeline(frame f, 24fps)
  → Stage13/11 确定性机构数据（feeder offset=29, indexer offset=0；分度窗 0–14/58–72/116–129）
  → FeederKinematicBridge（只读；Rz180 + mount(0.495,0,0.022)；dataIndex=f+29）
  → PhysicsFrameDriver（每主帧 5 个 120Hz 子步；kinematic target 逐子步/末态给定）
  → Rapier World（table=STATIC, pusher=KINEMATIC_POSITION, workpiece=DYNAMIC）
  → PhysicsBodyRegistry / EventCollector / contact_geometry
  → PhysicsThreeAdapter（仅 DYNAMIC 写工件 Mesh；机构 Mesh 仍由数据驱动）
```

模块：

- `PhysicsWorldManager`：重力 `[0,0,-9.81]`、刚体/碰撞体/关节、固定步长、销毁重建、快照恢复后句柄重绑。
- `PhysicsBodyRegistry`：稳定 ID、角色、Three 对象绑定、重复/未知/保留命名空间校验、`reindexHandles()`。
- `PhysicsFrameDriver`：`reset/advance/gotoFrame/walk`，越界与非整数拒绝；`gotoFrame(f,{replay:true})` 全新世界重放；每子步 `onStep` 钩子。
- `PhysicsEventCollector`：碰撞开始/结束的稳定排序与序列化；接触力事件通道（本构建 0 条，标注未验证）。
- `PhysicsSnapshotManager`：配置哈希（FNV）+ 版本信封 + LRU；恢复校验帧号/配置。
- `contact_geometry`：纯函数 signed-X-gap、投影半宽、近接触阈值、接触区间、最大穿透。
- `PhysicsThreeAdapter`：物理→Object3D 单向同步，`onlyRoles` 保护 kinematic 视觉不被物理回写。
- `FeederKinematicBridge`：只读 Stage13 `feeder_data.js` 与 `scene_config.js`，不复制/不改运动学公式。

刚体角色：`STATIC / DYNAMIC / KINEMATIC_POSITION / KINEMATIC_VELOCITY`。**没有**每帧直接设置 DYNAMIC 体位置来伪造运动；D1 工件速度/位移全部来自积分与接触求解。

---

## 4. 物理实验结果（工作包 D，教学参数）

### D1 曲柄滑块送料推动动态工件（复用 Stage13 数据/桥，未重写公式）

- 工件 90×24×14 mm，密度 1000，μ=0.45，e=0.05，线性阻尼 0.05，开 CCD；桌面 μ=0.65；推头 μ=0.55。
- 24fps / 120Hz / 每帧 5 子步，模拟 f0–57。
- 初始 x `0.26127 m` → 末态 x `0.22260 m`，位移 **−38.67 mm**（朝 −X 工位）；最大速度 **0.1372 m/s**。
- 几何接触窗：step 167–231（约 frame 33.4–46.2；逐帧首次接触 f34、脱离 f47）；最大几何重叠 **0.073 mm**（亚毫米级，无明显穿透）。
- 原始 Rapier 配对事件：pusher-workpiece START 仅 1 条且在 step 0（预测流形），END 0 条；**不能作为精确接触时钟**。接触力事件 0 条，`contact_force_events_verified=false`。

### D2 重力/斜面/摩擦/碰撞

- 20° 斜面 + 平面；μ=0.05 沿斜面行程 **1.4117 m**，μ=0.8 仅 **0.0011 m**（高摩擦近似自锁/保持）。
- 平面初速 1 m/s：μ=0.05 停距 **1.0183 m** / 2.017 s（理论 `v²/(2μg)=1.0194 m`）；μ=0.8 停距 **0.0626 m** / 0.125 s（理论 0.0637 m）。三项对比布尔均为 true。低 μ 组另含动态球（高速滚出，记录于 JSON）。

### D2b 固定障碍物碰撞（补充修正新增）

D2 只覆盖重力/斜面/摩擦，缺独立 STATIC 障碍物撞击。新增 `src/experiments/exp_d2b_obstacle_collision.js`：无摩擦地面（STATIC）+ 固定墙（STATIC，面 x=0.58 m）+ 60 mm 动态方块（DYNAMIC，密度 800，CCD），一次性给定 1.5 m/s 初速后不再干预；120 Hz、360 步（3.0 s）。

| 用例 | 方块 e | 墙 e | 有效 e（平均合成） | 撞击 step | vx 前→后 | 实测 e |
|---|---|---|---|---|---|---|
| matched | 0.6 | 0.6 | 0.6 | 35 | 1.5 → **−0.8838** | 0.5892 |
| one-sided | 0.6 | 0.0 | 0.3 | 35 | 1.5 → **−0.4440** | 0.2960 |

- 几何接触：最小间隙 **0 mm**（step 35），最大穿透未超 3 mm 阈值；末态匹配组 x=−1.83618 m（已反弹离开墙面），单侧组 x=−0.64888 m。
- 原始事件单列：匹配组 started 2 / ended 1、接触力记录 **0 条**（`contact_force_events_verified=false`）；事件不当作接触力。
- 复现性：两次运行指纹 `43523ef0` 一致。
- 数值断言 **11/11 通过**（初速达标、速度反向、e 符合合成律、单侧 e 减半、几何接触存在、穿透有界、反弹后退、重复确定、START 事件存在、无传送跳变、事件与响应用分离）。
- 产物：`validation/d2b_obstacle_collision.json`、`logs/d2b_obstacle_collision.log`。

> 该 e 结果同时说明引擎细节：Rapier 默认按**两侧恢复系数平均值**合成，故单侧 0.6 只能得到 0.3 的有效反弹，必须两侧同时设置才能得到目标值。这是数值事实，不是参数错误。

### D3 关节（impulse joints）

- Revolute（Y 轴摆杆）：最大锚点漂移 **0.032 mm**，离轴角速度 0，摆杆确实摆动。
- Prismatic（Z 轴，限位 ±0.25 m）：横向漂移 **0 mm**，z 从 0.20 落到下限 −0.25 m。
- 关键修复：固定支座/导轨碰撞体设为 `sensor`，避免相连碰撞体互穿与约束求解打架（修复前 revolute 漂移约 50.9 mm）。
- 两次复跑指纹一致：revolute `bdff6f46`、prismatic `79ac3e38`。另接受 fixed/spherical 类型创建（F3）。

---

## 5. 确定性与时间轴（工作包 C/F4）

`validation/determinism.json`，固定 24fps / 120Hz / 5 子步 / 144 帧 = 720 物理步：

- 顺序 0→143：144 个状态哈希。
- 固定种子 `20261215` 随机 30 帧：全部匹配，`maxAbsDiff=0`。
- 15 个目标帧各重复 3 次：哈希一致，与顺序态差 0。
- 11 个目标帧用**全新世界独立重放**：全部一致，差 0。
- 快照：走到 f50 拍快照（15214 字节），恢复后 f50 差 0，续跑到 f80 差 0。

**范围声明**：这是同进程、同构建、同创建顺序的位级一致；未做跨浏览器进程/Node/OS/架构比对，未启用 Rapier 官方 `deterministic` 特性，因此**不宣称跨平台位级确定**（GAP-076）。物理确定性 ≠ 整个动画系统确定性（渲染/摄像机/IO 另算）。

测试：Node **94/94**（F1 18、F2 13、F3 11、F4 15、F5 15、F6 4、F7 12、F8 D2b 6）；浏览器真实 HeadlessChrome+WASM **20/20**。F5 经 Stage13 `validation/_harness.js` 的 `buildScene` 验证：offset 29/0、200 帧送料、144 帧 Geneva、Rz180/mount、`dataIndex=f+29`、源数据不被修改、互锁 walk 合法 0 违规、分度窗 44 帧、`carrier.delivered_frame===44`。

---

## 6. 综合场景 E 与渲染 G

`src/scenes/geneva_feeder_workpiece.html`（ESM 加载 Rapier，其余 UMD 只读引用 Stage13/11 资产）：

- Geneva 轮/曲柄销由 `GENEVA_DATA` 驱动；推头由桥驱动并作为 kinematic 体；工件为动态体；桌面静态；保留 Stage13 分度/送料时序与互锁结论（F5）。
- 四视角：`overview/contact/workpiece/top`；`?frame=N&view=...`、`window.seekFrame(n)`（全新重放）、`window.setView(v)`。
- 修复一个真实可视化 bug：槽轮圆柱 X 倾斜与逐帧 Z 自旋共用同一 Euler 导致轴倾斜、槽不随轮转；改为 `wheelSpin` 父组后俯视为水平四槽轮，分度期销入槽、轮转动。

渲染（**独立逐帧辅助渲染，非官方 HyperFrames Render**）：

- `tests/capture_scene.mjs` 用 CDP 驱动单个 headless Chrome，逐帧 `seekFrame` 截图 144 张（每帧确定性重放），ffmpeg 编码。
- `renders/physics_interaction_6s.mp4`：H.264，1280×720，24/1 fps，144 帧，6.000 s，约 184 KB。
- `renders/contact_sheet.png`（3×2，1fps）；关键帧 6 张：f20 总览、f36 接触开始、f42 推送中、f47 脱离、f64 推送后、f124 总览。
- 镜头：0–32 总览（含首次分度）、33–50 接触特写、51–60 工件脱离特写、其余总览（覆盖 58–72/116–129 分度窗）。
- 官方 HyperFrames Render：**NOT_ATTEMPTED / BLOCKED**——Stage14 场景未接入官方 HyperFrames 打包/渲染工程；未伪造官方产物。若后续接入，需按 Stage13 `scripts/assemble_official_project.py` 同款流程并保留官方日志（关联 GAP-061、新增 GAP）。

---

## 7. 知识库 H

新增 `knowledge/` 10 份：引擎调研、引擎对比、刚体与碰撞体、关节约束、接触与碰撞、固定步长、确定性物理、混合运动学/动力学、Three 适配、动画最佳实践。
新增 `reports/` 4 份：引擎基准、物理验证、确定性、视觉评审。
更新根 `00_Overview/INDEX.md`、`CHANGELOG.md`、`GAPS.md`（GAP-076 起）。

状态标签使用：`RESEARCHED`（Jolt 深度能力/跨平台）、`IMPLEMENTED`（适配层/场景）、`TESTED`（本机自动化与重放）、`VERIFIED` 仅用于有重复证据的同机数值/测试；未验证项不升级。

---

## 7b. 补充修正轮（物理实验完整性与交付入口）

本轮为小型补充修正，不重新开发第十四阶段：

1. **D2b 固定障碍物碰撞**：新增 `src/experiments/exp_d2b_obstacle_collision.js`，STATIC 墙 + DYNAMIC 方块真实撞击，11 项数值断言全通过；产物 `validation/d2b_obstacle_collision.json`、`logs/d2b_obstacle_collision.log`；Node 测试新增 `F8_d2b_obstacle_collision` 6 项，总数 88 → **94**。
2. **测试入口**：`package.json` 的 `test` 由占位失败命令改为 `node tests/run_node_tests.js`；新增 `test:browser`、`test:determinism`、`test:d2b`、`test:all`。失败时返回非零（已用缺失产物做过负向验证：退出码 1）。
3. **报告修正**：清除 `STAGE14_REPORT.md` 步长表格中残留的疑问标记，统一表述为“固定物理步长 1/120 秒”；`ENGINE_BENCHMARK_REPORT.md` 明确“固定物理步长 1/120 秒、24 fps 输出、每帧 5 个子步”。
4. **索引**：`00_Overview/INDEX.md` / `CHANGELOG.md` / `GAPS.md` 加入 D2b 条目与日志链接；原有 GAP-076~085 全部保留且未关闭（D2b 的新观察并入 GAP-077 说明）。

D1、D3、6 秒样片、适配层均未重写或重制。

---

## 8. 未解决问题（摘要，详见 GAPS）

1. 跨平台/跨浏览器位级确定性未验证，未启用官方 deterministic 特性（GAP-076）。
2. Rapier 0.21 本构建句柄对 index≥1 呈非规格化浮点；按 handle 回查 `getRigidBody/getCollider/contactPair` 不可靠；原始 START/STOP 为配对生命周期事件，接触力事件 0 条（GAP-077）。
3. 简化盒/柱碰撞体与真实机械接触面差异、潜在穿透与摩擦参数稳定性（GAP-078/079）。
4. 关节为 impulse 教学约束，漂移/限位/重载与真实导轨/轴承不同；快照不重绑关节包装，有关节场景走 rebuild 重放（GAP-080）。
5. 随机访问当前以“全新世界重放到目标帧”保证正确，长轴/高帧下耗时为 O(f)，快照加速仅对无关节体完成恢复验证（GAP-081）。
6. 未做复杂齿轮啮合、柔性体、高精度接触、流体/材料标定（GAP-082）。
7. 官方 HyperFrames 渲染未接入/未跑；当前 MP4 为辅助逐帧渲染（GAP-083，关联 GAP-061）。
8. E 场景工件未实现“入分度槽/随转盘携带/交接”，与 Stage13 GAP-068 同源；综合场景为教学级简化几何（GAP-084）。
9. 浏览器测试仅覆盖 headless Chromium 单版本，未覆盖 Firefox/Safari/真机 GPU（GAP-085）。
10. D2b 显示 Rapier 默认按平均律合成两侧恢复系数（单侧 0.6 → 有效 0.3）；接触仍是单帧短促撞击，未验证高速/多接触/连续接触时段（并入 GAP-077/078 说明，不新增关闭）。

---

## 9. 阶段边界

未修改 Stage13 已归档机构模块、运动学公式、配置、帧数据与渲染产物；未改 `main`；未合并分支；不进入 Stage15。提交与推送信息见交付汇报（完整 SHA、文件清单、diff）。
