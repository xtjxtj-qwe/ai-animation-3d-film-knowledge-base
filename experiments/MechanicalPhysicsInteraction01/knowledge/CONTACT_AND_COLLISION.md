# 接触与碰撞事件（Contact & Collision）

状态：

- 几何接触判定与碰撞开始/结束事件收集：**IMPLEMENTED + TESTED**（F2、浏览器事件用例）。
- Rapier 0.21 原始碰撞事件作为“精确接触帧/接触力”：**NOT VERIFIED（本机构建受限，见下与 GAP-077）**。
- 接触力事件：**NOT VERIFIED**（`drainContactForceEvents` 在阈值 0 下仍为 0 条）。

代码：`physics_event_collector.js`、`contact_geometry.js`；D1 实验 `exp_d1_feeder_push.js`。

## 1. 三类“接触信息”不要混为一谈

1. **碰撞生命周期事件**：broadphase/narrowphase 对“一对碰撞体”开始/结束生成的 START/STOP。它描述配对关系，不等价于“此刻刚好接触”，可能因预测流形（contact skin / predicted contact）提前开始、延迟结束。
2. **接触流形/接触点**：求解器维护的接触点、距离/穿透、法向与冲量；最接近“真实接触状态”，但本构建按句柄回查流形不稳定（见第 4 节）。
3. **接触力事件**：当接触力超过阈值时引擎额外抛出的事件；需要显式开启 `CONTACT_FORCE_EVENTS` 并设置阈值。本阶段未取到，不能宣称测到接触力。

> 因此“收到 START”“物体在视觉上贴合”“存在法向接触力”是三件不同的事；报告与测试必须说明用的是哪一类证据。

## 2. 事件收集器

`PhysicsEventCollector` 订阅 Rapier `EventQueue`：

- `drainCollisionEvents((h1,h2,started)=>...)`，用注册表把 collider handle 映射回**稳定业务 ID**（如 `pusher|workpiece`）。
- 生成 `{step, frame, bodyA, bodyB, type:'START'|'STOP'}`，按 step 与 ID 稳定排序，可 JSON 序列化。
- pair key 与顺序无关（`a|b` 与 `b|a` 归一化）；提供 `counts()`、`between(a,b)`、`reset()`。
- 测试 F2 验证：落球 START、分离后 END、对象 ID 正确、非接触不产生错误业务配对。

## 3. 几何接触主证据（D1 采用）

由于原始事件在 D1 尺寸下提前/延迟，新增**纯函数** `contact_geometry.js`，在每个物理子步后用 body 变换计算：

- `projectedHalfX([hx,hy], yaw)`：考虑工件绕 Z 偏转后，X 方向投影半宽 `hx|cosθ| + hy|sinθ|`。
- `signedXGap(pusherX, pusherHalfX, wpX, wpHalfX)`：沿推送轴的有符号间隙，`>0` 分离、`≈0` 接触、`<0` 几何重叠。
- `isNearContact(gap, skin)`：阈值（D1 `skin=1 mm`）内判为近接触。
- `contactIntervals(samples)`：从逐子步 `{step,gap}` 提取连续接触区间（起止 step/帧）。
- `maxPenetrationMm(samples)`：最大负间隙绝对值。

D1 结果（`validation/d1_feeder_push.json`）：

- 几何接触区间 step 167–231（约 frame 33.4–46.2）；逐帧 f34 首次接触、f47 间隙回到 2.1 mm 判脱离。
- 最大几何重叠 **0.073 mm**（亚毫米，未见明显穿透）。
- 同期工件速度从 0 升到峰值 **0.1372 m/s** 再降到 ~0，证明是接触冲量/摩擦驱动的真实响应，而非复制推头位移。

几何法的局限：它是**单轴投影近似**，适合本场景“沿 X 对推的盒体”，不是通用 SAT/GJK 接触求解；倾斜、异形、多接触方向需用引擎流形或专门碰撞库。

## 4. 本构建 Rapier 句柄/流形限制（必须如实记录）

在 `@dimforge/rapier3d-compat@0.21.0` + Node 22 / HeadlessChrome 158 实测：

1. 当 collider/body 索引 `index≥1` 时，暴露的 handle 数值表现为非规格化浮点（疑似内部 `u32` 位模式被按 `f64` 解释，如 `5e-324`、`1e-323`）。同一 token 在事件回调、`Map` 键与对象方法之间**自洽**，物理步进/位移/关节正常。
2. 但用该值调用 `world.getRigidBody(h)` / `getCollider(h)` / `world.contactPair(c1,c2,...)` 回查不可靠：可能塌缩到错误对象或读到错的/预测流形。
3. D1 中两盒尚有最大约 20 mm 预测距离、`contactDist=+gap` 且带 4 个接触点时，step 0 即出现 pusher-workpiece START；STOP 延迟到远离后。`drainContactForceEvents` 即使 `setContactForceEventThreshold(0)` 也为 0 条。

应对：

- 业务 ID 映射以“创建顺序 + 事件回调 token + 枚举重绑”为主，不依赖把 handle 当数组下标。
- 精确接触时段用第 3 节几何采样 + 速度响应；原始事件在报告中单列并带 caveat。
- 不把 0 条接触力事件解释为“没有接触力”，只标记该 API/版本未取到力（GAP-077）。

## 5. 恢复系数不是“写多少就弹多少”

D2b 实测（`validation/d2b_obstacle_collision.json`）：方块 e=0.6 撞静止墙，若墙保持默认 e=0，实测有效恢复系数只有 **0.296**——因为 Rapier 默认按两侧碰撞体的**平均值**合成恢复系数：`(0.6+0)/2 = 0.3`。把墙也设为 0.6 后，实测 0.5892 ≈ 0.6。

```js
// 想要“撞墙后按 0.6 反弹”，两侧都要给：否则只得到一半
projectile: { restitution: 0.6 }
obstacle:   { restitution: 0.6 }   // 或显式设置 combine rule
```

不同引擎/材质默认的合成规则（平均/最大/相乘）不同，做对比实验时必须同时记录两侧参数与合成规则，否则会把“合成规则”误判成“引擎算错”。

## 6. 常见错误

- 只看视频是否穿插就判定接触正确：视觉帧率（24fps）低于物理频率（120Hz），且截图可能错过最深穿透。
- 把“收到一次 START”当成整个接触过程；持续贴合可能没有重复 START。
- 用每帧（而非每物理子步）采样间隙，可能漏掉 5 个子步内的接触/穿透峰值；`PhysicsFrameDriver` 提供 `onStep(step, state)` 钩子用于子步采样。
- 把教学参数（μ、e、density、CCD）当成材料标定值；它们只用于产生可区分、可复现的演示响应。
