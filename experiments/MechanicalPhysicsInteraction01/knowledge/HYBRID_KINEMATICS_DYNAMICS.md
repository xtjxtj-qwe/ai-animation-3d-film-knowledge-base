# 混合系统：确定性运动学 + 物理动力学（Hybrid Kinematics/Dynamics）

状态：**IMPLEMENTED + TESTED**（F5 15 项、D1、E 场景、浏览器 hybrid 用例）。
目标：在**不重写、不修改** Stage13 机构运动学与互锁的前提下，让运动机构推动动态工件。

## 1. 职责链（单向）

```
Master Timeline (f, 24fps, 144 帧)
  → 机构数据/运动学（Stage11 Geneva、Stage13 Feeder；只读）
  → FeederKinematicBridge（局部→世界；时间映射 offset；mount Rz180）
  → PhysicsFrameDriver（120Hz，每帧 5 子步；kinematic target）
  → Rapier：pusher=KINEMATIC_POSITION，workpiece=DYNAMIC，table=STATIC
  → 工件状态（位置/四元数/速度/事件/几何间隙）
  → PhysicsThreeAdapter 只写动态工件 Mesh
机构 Mesh 仍由同一帧数据直接驱动；摄像机独立时间轴，不参与物理。
```

禁止：

- 同一物体同时被运动学数据和物理引擎写变换（推头是 kinematic，只由桥写目标；工件是 dynamic，只由物理写，适配器单向同步）。
- 物理回写/修改 Stage13 源数据、时间映射、互锁状态机。
- 用预制工件轨迹冒充 dynamic 响应，或每帧传送 dynamic 体位置。
- 用摄像机运动伪造“机构在动”。

## 2. 时间映射（与 Stage13 一致，测试锁定）

- 主时间轴 24fps、144 帧；送料源数据 200 帧，重采样速度 150°/s。
- `IDX: speed=1, offset=0`；`FEED: speed=1, offset=29`。
- 桥：`dataIndexAt(f) = f*speed + offset`（本场景即 `f+29`），并按 Stage13 `mount` 做世界变换：
  - `mount.position=[0.495,0,0.022]`，`rotation_z_deg=180`。
- 分度窗口：`0–14、58–72、116–129`（共 44 帧 INDEXING），其余 DWELL/送料工艺段。

> Stage13 送料数据在主帧 0 对应 data 29，且该时刻滑块处于行程中段；因此 D1 前若干帧推头先向 +X 回退、再返回推送，这是**真实数据形状**，不是符号错误。初始工件 x 取 `0.26127`（相对 Stage13 参考承载 x `0.27327` 预留约 12 mm 初始间隙），避免 step0 即深度重叠。

## 3. 桥的接口

`FeederKinematicBridge`（`../src/adapters/feeder_kinematic_bridge.js`）：

- 构造注入 `data / speed / offset / mount / bodyId`，不修改传入数据（F5 断言源对象不变）。
- `dataIndexAt(masterFrame)`：连续数据帧索引（可插值/取帧由数据访问约定决定）。
- `poseAt(frameOrDataIndex)`：返回世界 `{translation:[x,y,z], rotation:{x,y,z,w}}`，Rz180 + 平移。
- `halfExtents` / `leadingFaceX(pose)`：推头碰撞半尺寸与沿推送轴的前缘，供几何接触判定。
- `provider()`：返回 `(stepOrFrame)=>target`，直接交给 `PhysicsFrameDriver` 作为 kinematic 输入；key 为 body id `pusher`。

Node 侧通过 `src/util/stage13_loader.js` 以 `vm` 沙箱加载 Stage13 浏览器全局数据与 UMD 模块；浏览器侧用 `<script>` 只读引用 `official_multi_mechanism_scene/assets/` 与 `scene/`、`config/`。**两条路径都不写 Stage13 目录。**

## 4. 与工艺互锁共存

Stage13 的 `process_interlock` / `multi_mechanism_scene_manager` 仍由其自身测试与 `validation/_harness.js` 驱动。Stage14 不复制互锁规则，而是：

- F5 用 `buildScene({})` 跑 `manager.interlock.walk()`，断言合法、0 violations；
- 断言状态序列包含 `INDEXING=44 / DWELL=55 / FEEDING=20 / RETRACTING=17 / READY=8`（以实测 JSON/测试为准），`carrier.delivered_frame===44`；
- E 场景的 Geneva/Feeder 画面来自同一数据与时间窗，HUD 标注 INDEXING/DWELL；物理只负责“推头—工件”接触响应，不改变分度/送料时序。

这样即使物理参数让工件运动略有差异，也不会“绕过”互锁去改变机构节拍；反之，机构时序仍是工件被推动的输入源。

## 5. 工件响应（D1 摘要）

- 工件初始 `x=0.26127`，推头在几何接触窗约 f34–46 与其作用；
- 工件获得真实速度（峰值 0.1372 m/s，朝 −X），最终停在 `x=0.22260`，位移 −38.67 mm；
- 脱离后推头继续退回，工件静止（摩擦耗散），没有复制推头回程。
- 接触判定以几何 signed-gap + 速度为主，原始引擎配对事件与力事件的限制见 `CONTACT_AND_COLLISION.md`。

## 6. 适用范围与不要外推

- 适合：定轨迹机构推动/碰撞/拨弄动态小件、落料、简单抓取与导向。
- 不适合直接宣称：精密装配、卡料/堵转下的电机扭矩反馈、工件入槽与转盘携带交接、柔性料带、真实摩擦/磨损/强度。这些需要额外传感器、力控、柔性体或工程标定（见根 GAPS 与 Stage13 GAP-068/071）。
- 若未来要让“工件随分度盘携带”，需要转盘对工件的摩擦/约束或槽壁接触，并处理入槽/出槽交接；本阶段未实现，E 场景工件在首次推送后停于台面，不假装完成转盘交接。
