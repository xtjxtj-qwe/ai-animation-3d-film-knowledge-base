# Three.js 真实三维机械场景适配器（Stage 11）

> 证据等级：场景构建与几何 **DERIVED**（程序化几何对照第六阶段已验证 GenevaSpec）；
> 确定性帧驱动 **VERIFIED**（浏览器 11/11 + 独立进程 10/10）；
> 几何精度 **APPROXIMATION**（教学级程序化模型，无 CAD 公差）。

## 1. 适用范围

把满足 stage-10 `evaluate_frame()` 输出的机械状态，渲染为真实 Three.js 三维机械场景。解决四件事：

1. 真实三维几何（非 CSS 2D 旋转 / DOM 位移）。
2. 正确的局部/世界坐标、旋转中心、轴线。
3. 绝对帧状态驱动（无累计 delta），支持随机访问。
4. 摄像机与机械运动隔离。

不适用于：动力学、接触力、装配公差、连续碰撞检测。

## 2. 场景结构（`src/scene_builder.js`）

```
scene
└── mechanismRoot (Group, 无旋转)         ← 所有被驱动件的动画父级
    ├── base_frame (Group)                ← 底板 + 两个轴承座
    ├── drive_axis (Mesh, 固定)           ← 输入轴，原点，+Z
    ├── outputShaft / wheel_axis (Mesh)   ← 输出轴，中心距 0.22 m，+Z
    ├── drive_crank (Mesh)                ← 曲柄臂，绕输入轴 +Z 旋转
    ├── drive_pin (Mesh)                  ← 销，绝对笛卡尔位置，非曲柄子对象
    ├── geneva_wheel (Mesh)               ← 4 槽轮，绕输出轴 +Z 旋转
    └── axis_reference (LineSegments)     ← 轴线/中心距虚线参考
```

**关键设计**：装配关系（`assembly_parent`）记录在 `scene/object_registry.json`，动画层级统一为 `mechanismRoot`。这样"销装在曲柄上"的机械事实被记录，但销不继承曲柄旋转，避免重复施加角度。

## 3. 真实槽口几何（`src/geneva_geometry.js`）

槽轮轮廓来自第六阶段已验证 `GenevaSpec.slot_angles_rad()` / `slot_inner_radius_m` / `wheel_radius_m`：

- 对每个槽：外缘点 → 径向内壁点 → 槽底点 → 外缘点，再沿外圆弧采样到下个槽。
- `THREE.Shape` → `ExtrudeGeometry(depth = thickness_m)`，局部原点在轮心，厚度居中于 z=0。
- 4 槽 → 28 轮廓点、8 个槽底点、槽底半径 0.0253 m < 外半径 0.1688 m。
- 几何报告 `geometryReport()` 暴露上述数字，QA 自动核对，不靠"看起来有槽"。

销：`CylinderGeometry(pin_radius)` 沿局部 Z；曲柄：`Shape` 从 (0,0) 到 (r,0) 挤出；轴：圆柱沿 +Z。全部为真实 BufferGeometry。

## 4. 帧驱动（`src/frame_driver.js`）

```
applyFrameState(frameState, ctx)   // 只写 mechanism.parts，绝不读上一帧 Object3D
applyCameraState(frameState, ctx)  // 只写 camera，绝不读 mechanism
snapshot(ctx, ids)                 // position / quaternion / matrixWorld 全量回读（12 位小数）
hash(obj)                          // FNV-1a，用于跨帧/跨进程一致性比较
```

- 每次 `applyFrameState` 覆盖所有登记对象，调用 `updateMatrixWorld(true)`。
- 静止件每帧写入其固定绝对 TRS，不依赖"没人动过它"。
- 渲染循环不存在；画面由 `?frame=N` 直接求值得到，截图即该帧绝对状态。

## 5. 坐标系

见 `COORDINATE_AND_TRANSFORM_ADAPTER.md`：机构平面 XY、旋转轴 +Z、单位米（1 场景单位 = 1 m）、`camera.up=(0,0,1)`。正视检查用 `up=(0,1,0)` 仅因沿轴观察时勿设平行 up。

## 6. 验证证据

| 项目 | 结果 |
|---|---|
| 坐标适配器单测 | 10/10 PASS（单轴/任意轴/局部世界/父子/单位/矩阵/隔离/历史无关） |
| 浏览器内三维确定性 | 11/11 PASS（144 唯一、20 随机、10 重复、dwell 分圈静止、静止件恒定、matrixWorld 有限、相机隔离） |
| 独立 Chrome 进程 | 10 帧 × 2 进程，10/10 `transform_hash` 一致 |
| 渲染 | 144 PNG → 1280×720 / 24fps / 6.0s / 144 帧 MP4 |
| 人工审片 | 见 `qa/MANUAL_VISUAL_REVIEW.md` |

## 7. 复用方式

见 `experiments/Mechanical3DRenderingHyperFrames01/template/`。新增机构只需换运动模块、几何、对象映射、镜头配置；不改适配器、帧驱动、QA 与渲染脚本。

## 8. 边界与 GAP

- 程序化几何非 CAD：无倒角/公差/配合；不能用于干涉结论。
- 槽口是"形状正确 + 厚度正确"，但未做销-槽接触求解；dwell 靠运动学保证，不靠几何碰撞。
- 144 帧由独立进程逐帧截图合成，非实时播放；不适合表现高速连续运动。
