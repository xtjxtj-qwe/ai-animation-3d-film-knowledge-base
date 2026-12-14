# 帧状态接入契约（Stage 11 模板）

 motion 模块只要满足下面契约，`frame_driver.js` 无需修改即可驱动其三维场景。

## 必需字段

```json
{
  "frame_index": 48,
  "time_s": 2.0,
  "mechanism": {
    "mechanism_id": "geneva_external_4slot",
    "input_state": { "input_angle_rad": 0.1, "input_omega_rad_s": 1.0 },
    "parts": {
      "<part_id>": {
        "role": "moving | static",
        "position_m": [0.0, 0.0, 0.0],
        "rotation_rad": [0.0, 0.0, 1.2]
      }
    },
    "motion_parameters": { "...": "..." },
    "phase": "index | dwell",
    "state_hash": "hex"
  },
  "camera": {
    "enabled": false,
    "position_m": [0.5, -0.6, 0.4],
    "look_at_m": [0.11, 0, 0],
    "fov_deg": 42
  }
}
```

## 约束

1. `position_m` 单位米；`rotation_rad` 单位弧度；机构平面 XY，旋转轴 +Z。
2. `parts` 必须包含所有被驱动件与静止件；每帧都给全量，不允许"本帧未列出即不变"。
3. 所有数值必须是绝对帧状态，禁止累计量或 delta。
4. `role=static` 的件在全部帧中 `position_m`/`rotation_rad` 必须恒定（QA 检查）。
5. 摄像机字段与机械字段同级；`applyFrameState()` 不读 camera，`applyCameraState()` 不读 parts。
6. `part_id` 必须在 `object_registry.json` 中有对应 `Object3D`，否则驱动抛错（不静默跳过）。

## 不属于本契约

- 材质、灯光、模型外观。
- 接触力、动力学、公差。
- HyperFrames composition 或 GSAP 时间线（见官方运行时验证文档）。
