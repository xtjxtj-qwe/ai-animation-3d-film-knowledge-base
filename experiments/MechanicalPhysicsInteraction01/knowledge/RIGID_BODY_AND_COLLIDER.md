# 刚体与碰撞体（Rigid Body & Collider）

状态：**IMPLEMENTED + TESTED**（F1 18 项、F2 部分；Rapier 0.21）。
代码：`../src/physics/physics_world_manager.js`、`physics_body_registry.js`、`constants.js`。

## 1. 刚体 ≠ 碰撞体

- **RigidBody（刚体）** 决定“谁参与动力学、质量/速度/位姿、是否受力、是静态/动态/运动学”。
- **Collider（碰撞体）** 决定“形状、尺寸、密度/质量分布、摩擦、恢复系数、是否 sensor、是否产生事件”。
- 一个刚体可挂多个碰撞体（复合形状）。只建刚体不建碰撞体 → 会运动但不碰撞；只建碰撞体而无正确刚体类型 → 行为不符合预期。
- 视觉 Mesh 是第三样东西：它只负责显示，通过适配器与刚体位姿同步，本身不参与物理。

```js
// 一个动态工件：刚体角色 + 盒碰撞体（密度决定质量）
manager.createBody({
  id: 'workpiece',
  role: 'DYNAMIC',
  translation: [0.26127, 0, 0.007],
  ccd: true,
  linearDamping: 0.05,
  shapes: [{ type: 'box', halfExtents: [0.045, 0.012, 0.007],
             density: 1000, friction: 0.45, restitution: 0.05 }]
});
```

`halfExtents` 是**半尺寸**（米），不是全尺寸；90×24×14 mm 对应 `[0.045,0.012,0.007]`。

## 2. 四种角色（`constants.BODY_ROLE`）

| 角色 | Rapier 构造 | 谁写它的位姿 | 受力/碰撞响应 |
|---|---|---|---|
| `STATIC` | `RigidBodyDesc.fixed()` | 不移动（桌面、固定支座） | 不受力、不动 |
| `DYNAMIC` | `RigidBodyDesc.dynamic()` | **物理积分**；适配器只读同步到 Mesh | 重力、接触、摩擦、关节、外力 |
| `KINEMATIC_POSITION` | `kinematicPositionBased()` | 外部轨迹 `setNextKinematicTranslation/Rotation` | 不被力推动，但会推动动态体 |
| `KINEMATIC_VELOCITY` | `kinematicVelocityBased()` | 外部速度 | 同上，适合持续匀速驱动 |

铁律：

- **不要每帧直接设置 DYNAMIC 体的位置然后声称它做了真实动力学**。直接写位置会绕过冲量/摩擦/碰撞响应，速度也不会自洽（本阶段评审把这类做法视为“预制轨迹冒充物理”）。
- 运动学机构（曲柄滑块、槽轮）天然是“轨迹已知的 KINEMATIC 体”，不需要也不应该变成 DYNAMIC——否则要额外建模电机、扭矩、传动间隙，且结果不再与既有运动学一致。

## 3. 坐标、单位与旋转契约

- 统一 **z-up、SI（m、kg、s、rad）**，重力 `[0,0,-9.81]`。
- Stage13 送料机构局部坐标 + `mount.position=[0.495,0,0.022]`、`rotation_z_deg=180`；桥 `FeederKinematicBridge` 负责局部→世界，不在各实验里重复换算。
- 四元数统一为对象 `{x,y,z,w}`（不是数组下标）。`constants.quat()` 归一化；`createBody`、`setKinematicTarget`、`JointData.fixed` 入口都会归一化，避免 `undefined`/NaN。
- 角度用 `degToRad/radToDeg`；毫米仅用于 HUD/报告展示，物理内部全部米。

## 4. 注册表与 ID 规则

`PhysicsBodyRegistry`：

- `register(id, {role, body, spec})`：重复 ID、保留前缀（如 `__`/机构命名空间冲突）直接抛错。
- `get(id)` / `body(id)`：未知 ID 抛带 code 的错误，不返回 `undefined` 静默继续。
- `bindThree(id, object3D)` / `threeObject(id)`：建立物理 ID → 渲染对象映射。
- `ids()` / `idsByRole(role)` / `toJSON()`：保持创建顺序，便于稳定哈希与序列化。
- `reindexHandles(handleMap)`：快照恢复后，Rapier 返回的是**新 WASM 世界与新包装对象**，按枚举顺序=创建顺序重绑 body/collider（见 `DETERMINISTIC_PHYSICS.md` 的快照坑）。

## 5. 形状选择与常见错误

- 桌面用大薄盒（顶面 z=0，板中心 z=−0.02、半高 0.02）。
- 圆柱/球用 `cylinder(halfHeight,radius)` / `ball(radius)`；注意圆柱默认轴是 **Y**，z-up 场景显示时 Three 侧要把网格 `rotation.x=π/2`（物理碰撞体轴同样按 Rapier 约定，必要时用旋转四元数对齐）。
- 相连且不应互相碰撞的支座/导轨，设 `sensor:true` 或用碰撞组过滤；D3 若不把固定导轨设为 sensor，相连碰撞体会互相穿插、与关节求解打架，产生厘米级漂移。
- 高速小物体开 `ccd:true`，降低穿透/隧穿概率；但 CCD 不保证任意薄物体都不穿透，仍需合理步长与碰撞裕量。
- 质量由 `density × 体积` 或显式质量给定；负质量、零尺寸、非有限位姿在管理层直接拒绝（F1）。

## 6. 销毁与重建

- `manager.destroy()` 释放世界并清空注册表/事件。
- `manager.rebuild(specs)` 用保存的刚体/关节规格重建世界（随机访问与关节场景的可靠路径）。
- 仅 `world.restoreSnapshot()` 而不重绑注册表，会出现“注册表仍持有旧 body 包装、读到冻结变换、kinematic 目标写进死世界”的问题；适配层已在恢复后重绑，**关节包装暂不重绑**，有关节的世界走 rebuild 重放（GAP）。
