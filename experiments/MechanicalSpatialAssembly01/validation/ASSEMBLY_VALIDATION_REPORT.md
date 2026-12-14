# 装配树与约束验证报告

> 第八阶段 · `gear_driven_slider_crank_clamp_cell`  
> 数据提交 SHA：`1991b4edb0c3a535f0b59db1c1de1fd379e11593`（分支 `learning/mechanical-spatial-assembly-01`）  
> 数据来源：`assembly.json`、`assembly_validation.json`、`blender_readback.json`、`stage07_assembly_import.json`

---

## 1. 结论

装配树、坐标变换、三类基本约束、JSON 导出/重建、闭环件反解均通过验证。

- **16 Part / 6 SubAssembly / 1 Assembly**，共 23 个节点世界变换。
- **14 Joint**：fixed 7、revolute 5、prismatic 2。
- 结构问题 0；约束问题 0；192 帧求解违规 0。
- 世界变换来自 `局部安装变换 + 父子层级 + Joint 状态 + 复用机构解算`，不是手工世界坐标。

---

## 2. 装配结构验证

| 检查项 | 结果 | 证据 |
|---|---:|---|
| Part 数量 | 16 | `assembly_validation.json.structure.part_count` |
| SubAssembly 数量 | 6 | `structure.subassembly_count` |
| Assembly 根节点 | Machine | `assembly.json.assembly.id` |
| 父子层级 | Frame / PowerUnit / Transmission / ReciprocatingUnit / WorkUnit / ClampUnit | `assembly.json` |
| 缺失引用 | 0 | `structure.issues=[]` |
| 重复 ID | 0 | `AssemblyTree.add()` 唯一性检查 |
| 局部变换 | 16 个 Part 均有 local_transform | `assembly.json` |
| 世界变换 | 23 个节点 | `structure.world_transform_count` |
| JSON 导出/重建 | PASS | `AssemblyTree.from_dict()` 单测 T14 |

层级树：

```text
Machine
├── Frame: BasePlate, Table, BearingBlockDriver, BearingBlockDriven, GuideRail
├── PowerUnit: Motor, GearDriver, GearDriven
├── Transmission: Shaft
├── ReciprocatingUnit: Crank, ConnectingRod, Slider
├── WorkUnit: Workpiece
└── ClampUnit: ClampArm, ClampPad, CamDisc
```

---

## 3. 约束验证

| 类型 | 数量 | 代表 Joint | 数学含义 | 检查 |
|---|---:|---|---|---|
| fixed | 7 | `J_FRAME_FIX`, `J_TABLE_FIX` | 6 DOF 全约束 | PASS |
| revolute | 5 | `J_GEARDRIVER_REV`, `J_CRANK_REV` | 绕 Axis 1 DOF | PASS |
| prismatic | 2 | `J_SLIDER_PRI`, `J_CLAMPPAD_PRI` | 沿 Axis 1 DOF | PASS |

补充检查：

- 齿轮轴线：`J_GEARDRIVER_REV` 与 `J_GEARDRIVEN_REV` 均为 Y 轴，中心距 `0.144 m`，与 `module × (12+24)/2` 一致。
- 滑块导轨：`J_SLIDER_PRI` 方向 +X；行程区间 `[-0.09, 0.09] m`。
- 夹紧：`J_CLAMPPAD_PRI` 方向 +Z；升程上限 `0.018 m`。
- 过约束/欠约束：14 个 Joint 无结构冲突；闭环连杆、夹紧臂由机构求解的世界目标驱动，已通过 `mark_world_driven()` 显式登记，避免误判为欠约束。

---

## 4. 复用机构验证

| 复用模块 | 来源 | 验证量 | 结果 |
|---|---|---:|---:|
| `ExternalGearPair` | `MechanicalGearPair01` | 中心距 | 0.144 m |
| `slider_kinematics.solve` | `MechanicalSliderCrank01` | 最大闭合误差 | 2.78e-17 m |
| `CamMotion` / `PhaseConfig` | `MechanicalCamFollower01` | 最大升程 | 0.018 m |

未重新实现上述运动公式。场景仅提供项目参数和约束连接。

---

## 5. Blender 回读验证

重开 `.blend` 后从 `matrix_world` 读取 192 帧：

| 检查 | 结果 |
|---|---:|
| 读取帧数 | 192（要求 ≥96） |
| Part 对象 | 16 |
| 无 Blender parent | true |
| 最大位置误差 | 8.26e-09 m |
| 最大相对四元数角误差 | 9.66e-06° |
| 机架位移 | 0.0 m |
| 主动齿轮累计转角 | 50.004 rad |
| 从动齿轮累计转角 | 25.002 rad |
| 曲柄累计转角 | 25.002 rad |
| 连杆摆角范围 | 0.680 rad |
| 滑块 X 行程 | 0.110 m |
| 夹紧垫 Z 位移 | 0.018 m |

误差说明：Blender 关键帧按 float32 存储四元数，因此使用稳定相对旋转角而非 `acos(dot)` 判定；阈值 0.1°。

---

## 6. 第七阶段迁移验证

`scripts/import_stage07_assembly.py` 用本阶段模块读取第七阶段 `scene_plan.json` + 首帧回读：

| 项目 | 结果 |
|---|---:|
| 导入 Part | 41 |
| 导入 SubAssembly | 8 |
| 映射 Joint | 29（fixed 20 / revolute 7 / prismatic 2） |
| 世界位置重建误差 | 0.0 m |
| 未映射绑定 | 12 |
| Solver 提示 | 12（均为未映射绑定对应的欠约束提示） |

未映射类型：`point2d`、`orbit`、`point_link`、`workpiece`。这些不是被包装成约束，而是明确记为 GAP。

---

## 7. 单元测试

```text
assembly_structure: TOTAL 51: PASS 51 / FAIL 0
collision tests:    TOTAL 6:  PASS 6  / FAIL 0
```

覆盖：四元数组合/逆、局部→世界、Axis 共线、Plane、三类 Joint 自由度、JSON 往返、缺失引用、约束冲突、世界目标反解。

---

## 8. 未覆盖 / 限制

- 未做动力学：不含力、摩擦、接触刚度、重力。
- 未做柔性件、齿轮修形、齿隙优化。
- 第七阶段 4 类绑定尚无专用 Joint 适配器。
- 装配求解是运动学闭环，不证明工业级装配公差。
