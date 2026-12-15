# 物理状态到 Three.js 的适配（Physics ↔ Three Adapter）

状态：**IMPLEMENTED + TESTED**（F7 12 项、浏览器 adapter 用例、E 场景截图）。
代码：`../src/adapters/physics_three_adapter.js`。

## 1. 单向同步原则

适配器只做 **物理 → Object3D** 的变换写入，不反向把 Mesh 位姿写进物理世界：

```
Rapier body  →  adapter.sync(states)  →  bound THREE.Object3D
机构数据      →  机构 Mesh（场景自己的 updateMechanismVisuals）
```

- 动态工件：每帧（或每子步后）由 `sync` 写位置与四元数。
- kinematic 推头：其 Mesh 由桥的 `poseAt(f)` 直接驱动；为避免物理回写与数据驱动打架，E 场景调用 `sync(res.bodies, { onlyRoles: ['DYNAMIC'] })`，显式跳过 KINEMATIC。
- 静态桌面：创建后不变，无需每帧同步。

这避免了“物理覆盖运动学结果”和“渲染对象反向污染物理”的双向耦合。

## 2. API

```js
const adapter = new PhysicsThreeAdapter({ registry: manager.registry, THREE });
adapter.bind('workpiece', workpieceMesh);          // 必须是 THREE.Object3D

const frame = driver.gotoFrame(42, { replay: true });
adapter.sync(frame.bodies, { onlyRoles: ['DYNAMIC'] });
// 内部：obj.position.set(t[0],t[1],t[2]); obj.quaternion.set(q.x,q.y,q.z,q.w)
```

- `bind(id, object3D)`：未知物理 ID 或非 Object3D 抛错（F7）。
- `sync(states, {onlyRoles})`：只更新已绑定且角色匹配的对象；返回更新计数。
- 四元数使用 `{x,y,z,w}`；若物理层返回数组，由统一转换处理，禁止把数组下标当 `x/y/z/w`（早期 NaN bug 即源于此）。

## 3. 坐标约定

- 物理与场景统一 **z-up、米**；Three 默认相机 `up` 需显式 `camera.up.set(0,0,1)`。
- 特例：**正俯视**时视线与 z-up 平行，不能再用 `(0,0,1)` 作屏幕 up（lookAt 退化导致相机翻滚/倾斜）；E 场景在 `view==='top'` 时改用 `(0,1,0)`。
- 圆柱类几何体（Three `CylinderGeometry` 默认轴 Y）在 z-up 场景要 `rotation.x = ±π/2` 使轴沿 Z。

## 4. 层级与旋转：倾斜与自旋要分组（真实踩坑）

E 场景日内瓦轮最初把“圆柱 X 转 90°（把轴掰到 Z）”和逐帧“绕 Z 自旋”写在同一个 Mesh 的 Euler 上：

```js
wheel.rotation.x = Math.PI/2;
wheel.rotation.z = genevaAngle;   // XYZ Euler 组合后自转轴随角度倾斜
```

结果俯视时轮子呈倾斜椭圆/侧视带状，槽也没有跟随转动。正确做法是用父组分离两种旋转：

```js
const wheelSpin = new THREE.Group();          // 位置 + 绕世界 Z 自旋
genevaGroup.add(wheelSpin);
const wheel = new THREE.Mesh(geom, mat);
wheel.rotation.x = Math.PI/2;                 // 仅几何轴向修正
wheelSpin.add(wheel);
slots.forEach(s => wheelSpin.add(s));         // 槽作为子节点随轮转
// 每帧：wheelSpin.rotation.z = geneva_wheel.angle_rad
```

经验：**固定的几何朝向修正与随时间变化的关节自旋不要堆在同一 Euler 上**；用 Group 表达“安装位姿 / 自旋 / 几何建模朝向”三层。

## 5. 与摄像机、HUD 的关系

- 摄像机是独立时间轴/视角预设（overview/contact/workpiece/top），切换相机不修改物理状态，F5/架构上保证“运镜不产生推力”。
- HUD 读数（帧、数据索引、工件 x/速度、signed gap、INDEXING/DWELL）来自物理帧结果与桥，不用来驱动物体。
- 调试线框/碰撞形状默认不作为最终视觉；E 场景只保留简洁工位标记与 HUD。

## 6. 浏览器加载方式

E 场景为经典脚本 + 一个 ESM 入口：

- Stage13/11 与适配层以 UMD/全局形式通过 `<script>` 加载（`window.PHYS_*`、`FEEDER_DATA`、`GENEVA_DATA`、`MULTI_SCENE_CONFIG`、`THREE`）。
- Rapier 仅 ESM 提供，故入口 `geneva_feeder_workpiece.js` 用 `import * as R from '.../rapier.mjs'`，`await R.init()` 后创建世界。
- 页面提供 `window.__ready`、`window.seekFrame(f)`、`window.setView(v)`、`document.title='READY ...'`，供 CDP/自动化轮询与逐帧截图。
