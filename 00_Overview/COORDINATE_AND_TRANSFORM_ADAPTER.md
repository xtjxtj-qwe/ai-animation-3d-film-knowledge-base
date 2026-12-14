# 机械运动学 → Three.js 坐标与变换适配器（第十一阶段）

> 证据等级：坐标约定为 **VERIFIED**（由 `validation/test_coordinate_adapter.js` 10/10 测试支撑）；
> Blender 差异对照为 **DERIVED**（来自第八阶段 assembly 模块与 Three.js 0.160.1 API）；
> 视觉呈现判断为 **APPROXIMATION**。本文不把视觉正确等同于工程几何正确。

## 1. 为什么需要显式适配器

第十阶段 `evaluate_frame(frame_index, fps, config)` 返回的是**机械状态**，不是渲染状态：

```
mechanism.parts.<id> = { role, position_m:[x,y,z], rotation_rad:[rx,ry,rz] }
camera = { enabled, position_m, look_at_m, fov_deg }
```

Three.js 需要的是 `Object3D.position / quaternion / scale / matrixWorld`。直接把数组塞进去能“看起来动”，但会产生四类错误：

1. 旋转轴错（Three.js 默认 Y-up，机械机构通常绕 Z）。
2. 单位错（Python 用米，Three.js 场景单位无语义）。
3. 父子重复旋转（销作为曲柄子对象又吃一次曲柄角）。
4. 旋转中心错（网格几何原点不在机械轴线上）。

适配器把这些决策变成**可测试的显式代码**，而不是隐含约定。

## 2. 坐标系与单位对照

| 系统 | 手性 | 机构平面 | 旋转轴 | 厚度方向 | 单位 |
|---|---|---|---|---|---|
| Python 机械状态（第六/十阶段） | 右手 | XY | +Z | Z | 米（m） |
| Three.js 场景（本阶段） | 右手 | XY | +Z | Z | 场景单位 = 米（scale=1） |
| Blender（第八阶段装配） | 右手 | XY | +Z | Z | 米（m） |

关键：**Three.js 默认 Y-up，但本阶段不用默认**。设 `camera.up.set(0,0,1)`，机构平面保持 XY、旋转轴保持 Z。轴映射因此是恒等映射，只做单位换算。这是有意选择，原因是：

- 运动学公式 `pin = (r·cosθ, r·sinθ)` 与 `rotation_rad = [0,0,θ]` 在 XY/Z 约定下是恒等的；
- 若改成 Y-up（机构平面 XZ），每个部件都要额外做一次轴置换，且极易把槽口方向转错 90°。

`unitScale(from,to)` 支持 `m / mm / cm / um`。默认 `m → m`（scale=1）。毫米输出仅用于标注显示，不参与物理计算。

## 3. Euler 与 Quaternion 的边界

- **输入侧**：帧状态给的是 Euler `[rx,ry,rz]`，来自已验证模块，保留原样。
- **存储/插值侧**：统一转 quaternion `[x,y,z,w]`。Euler 有万向节锁与多解问题；quaternion 无此问题，且 `slerp` 稳定。
- **本阶段不做任何机械插值**。机械角度只由绝对帧号计算；任何 `slerp` 只能用于非机械视觉元素（如 HUD 淡入）。
- `eulerToQuaternion` 支持 `XYZ`（默认，与 Three.js `Euler('XYZ')` 一致）与 `ZYX`；其余顺序明确抛错，避免“默默用错顺序”。
- 任意轴旋转用 `axisAngleToQuaternion(axis, angle)`，不作归一化假设（内部归一化），测试覆盖 `(1,1,0)` 轴 180°。

## 4. 五个核心问题的答案

### 4.1 Python 机械状态 → Object3D 变换

`partToTRS(part)` 做三件事：

1. `mechToThree(position_m)` → `position`（只做单位换算，不换轴）。
2. `eulerToQuaternion(rotation_rad)` → `quaternion`。
3. `scale = [1,1,1]`（机械件不做缩放动画）。

调用方 `applyFrameState()` 再把 TRS 写到 Object3D 并 `updateMatrixWorld(true)`。

### 4.2 避免父对象与子对象重复施加旋转

**规则：所有被帧状态驱动的部件都直接挂在未旋转的 `mechanismRoot` 下，世界变换一次到位。**

- `drive_crank`：`rotation.z = theta`。
- `drive_pin`：`position = (pin_x, pin_y, z)`，**直接使用帧状态里的笛卡尔坐标**，不作为 crank 的子对象。若把 pin 挂到 crank 下再给绝对坐标，就会叠加一次曲柄旋转，出现“销绕销转”。
- `geneva_wheel`：`position = wheel_center`，`rotation.z = wheel_angle`，同样直接挂在 root。

机械**装配层级**（谁装在谁上）与**动画对象层级**（谁变换继承谁）刻意分离：装配关系记在 `scene/object_registry.json` 的 `assembly_parent` 字段，动画层级统一为 root。这是本阶段的关键设计决策。

### 4.3 旋转中心与机械轴线一致

几何建模时把**对象局部原点放在机械旋转中心**：

- 曲柄臂网格从局部 `(0,0,0)` 延伸到 `(r,0,0)`，旋转中心在原点 = 输入轴。
- 槽轮网格以轮心为局部原点，4 个径向槽按 `slot_angles_rad()` 分布，旋转中心在轮心 = 输出轴。
- 轴、销用 `CylinderGeometry`，默认沿局部 Y，构建时 `rotateX(π/2)` 使其沿局部 Z，中心在几何中点。

适配器不做“把旋转中心挪到包围盒中心”这类猜测——几何原点必须由建模保证。

### 4.4 不同机构复用统一适配器

适配器只依赖帧状态的通用字段 `role / position_m / rotation_rad`，不依赖任何机构名或槽数。新增机构时：

1. 提供同样 schema 的 `frame_state`；
2. 在对象注册表里给出 `id → Object3D` 映射；
3. 调用同一个 `partToTRS()` 与 `applyFrameState()`。

日内瓦槽轮只是第一个使用者。曲柄滑块、棘轮等只要帧状态符合 stage-10 schema，无需改适配器。

### 4.5 Blender 与 Three.js 坐标约定差异

| 项目 | Blender（第八阶段） | Three.js（本阶段） | 处理 |
|---|---|---|---|
| 手性 | 右手 | 右手 | 一致 |
| 默认“上”轴 | Z-up | Y-up | 本阶段设 `camera.up = +Z`，与 Blender 一致 |
| 单位 | 米 | 场景单位（无语义） | 显式 `scale=1`，注释声明 1 场景单位 = 1 m |
| 矩阵存储 | 行/列主序 API 抽象 | `Matrix4.elements` 列主序 | `composeMatrix4()` 按列主序输出，测试用 `matrixDelta` 回读 |
| Euler 顺序 | 多为 XYZ | 默认 XYZ | 显式传 `'XYZ'`，不依赖默认值 |
| 世界矩阵回读 | `matrix_world` | `matrixWorld` | 两者都要求 `updateMatrixWorld(true)` 后再读 |

**结论**：本阶段不写 Blender↔Three.js 的轴置换代码，而是让两边采用同一套 XY/Z 约定。若未来必须对接默认 Y-up 的 Three.js 工程，需要新增 `axisMap` 参数并单独测试，不能在本适配器里“顺手改一下”。

## 5. 摄像机与机械变换隔离

`frame_state.camera` 与 `mechanism.parts` 是同级字段。`applyCameraState()` 只读写 `camera.position / lookAt / fov`，从不触碰任何 part 的 TRS；`applyFrameState()` 只读写 part 的 TRS，从不触碰 camera。测试项 `camera_mechanism_isolation` 与三维回读测试（开关摄像机 5 帧、机械状态哈希不变）共同保证这一点。

## 6. 已执行的测试

`validation/test_coordinate_adapter.js`：10 项，10 PASS。

- 单轴 Z 旋转、任意轴旋转
- 局部→世界、父子变换（验证只施加一次父旋转）
- 单位换算、矩阵回读、非均匀缩放列
- part TRS 摄像机隔离、绝对 TRS 历史无关性、单位矩阵差

## 7. 明确边界

- 适配器只做**坐标/变换转换**，不验证几何是否真的不发生干涉。槽口与销的接触关系仍需几何检查与人工审片。
- 单位换算只改数字，不改物理含义；毫米模式下若忘记同步灯光/摄像机距离，会得到错误画面，这是使用方责任。
- APPROXIMATION：把机械状态当作刚体变换处理，未建模弹性变形与装配间隙。
