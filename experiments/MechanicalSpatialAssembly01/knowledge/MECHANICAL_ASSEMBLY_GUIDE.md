# 机械装配场景自动构建指南

> 第八阶段 · `learning/mechanical-spatial-assembly-01`
> 数据提交 SHA：`1991b4edb0c3a535f0b59db1c1de1fd379e11593`
> 适用：把已有机构运动模块组织成具有层级、基准与约束的 Blender 机械装配场景。

---

## 1. 一句话边界

**装配树 + 基准 + 约束 + 机构解算 = 机械空间结构。**  
Blender 只负责可视化与回读；Blender 父子关系不是机械约束，关键帧不是运动来源。

---

## 2. 目录与职责

| 路径 | 职责 |
|---|---|
| `reusable/assembly_structure/` | Part / SubAssembly / Assembly / Joint；局部→世界变换；JSON 导出/重建 |
| `reusable/spatial_validation/` | AABB 粗筛 → OBB/SAT → 三角面精确相交；间隙采样 |
| `scenes/assembly_scene.json` | 项目参数：机构尺寸、布局、相机、输出；长度单位 m |
| `scripts/build_assembly.py` | 由场景参数建树，复用机构模块逐帧解算，导出位姿 |
| `scripts/build_blender_assembly.py` | 把解算位姿写入 Blender 集合层级与关键帧 |
| `scripts/readback_blender.py` | 重开 `.blend`，从 `matrix_world` 回读真实变换 |
| `scripts/run_scene_spatial_validation.py` | 对重开场景的真实网格做逐帧空间验证 |

---

## 3. 标准执行顺序

```bash
# 0) 前置：Python 3.13 / Blender 4.5 LTS / ffmpeg

# 1) 装配树 + 逐帧求解（纯 Python）
python experiments/MechanicalSpatialAssembly01/scripts/build_assembly.py

# 2) Blender 构建（不渲染）
blender -b --python experiments/MechanicalSpatialAssembly01/scripts/build_blender_assembly.py

# 3) Blender 构建 + 渲染 720p 序列
blender -b --python experiments/MechanicalSpatialAssembly01/scripts/build_blender_assembly.py -- --render

# 4) 编码样片（24 fps）
ffmpeg -y -framerate 24 -i experiments/MechanicalSpatialAssembly01/renders/main_%04d.png \
  -c:v libx264 -pix_fmt yuv420p -crf 18 \
  experiments/MechanicalSpatialAssembly01/renders/MechanicalSpatialAssembly01.mp4

# 5) 重开 .blend 回读
blender -b experiments/MechanicalSpatialAssembly01/blend/MechanicalSpatialAssembly01.blend \
  --python experiments/MechanicalSpatialAssembly01/scripts/readback_blender.py -- --frames 192

# 6) 逐帧几何空间验证
blender -b experiments/MechanicalSpatialAssembly01/blend/MechanicalSpatialAssembly01.blend \
  --python experiments/MechanicalSpatialAssembly01/scripts/run_scene_spatial_validation.py

# 7) 回归与迁移探针
python experiments/MechanicalSpatialAssembly01/reusable/assembly_structure/test_assembly_structure.py
python experiments/MechanicalSpatialAssembly01/validation/run_collision_tests.py
python experiments/MechanicalSpatialAssembly01/scripts/import_stage07_assembly.py
```

---

## 4. 数据流（不可跳步）

```text
assembly_scene.json（项目参数，m）
        ↓
build_assembly.py
  ├─ AssemblyTree：层级 + 局部安装变换
  ├─ Joint：fixed / revolute / prismatic（独立数据表达）
  ├─ 复用 gear_motion / slider_kinematics / cam_motion 求机构状态
  └─ AssemblySolver：世界位姿 + 约束检查
        ↓
validation/assembly.json     ← 装配树、基准、约束、局部变换
validation/poses.json        ← 192 帧世界位姿（求解结果）
        ↓
build_blender_assembly.py
  ├─ 集合层级：Machine / Frame / PowerUnit / ...
  ├─ 对象：16 个 Part，无 Blender parent
  └─ 关键帧：仅缓存求解位姿
        ↓
.blend → readback_blender.py → blender_readback.json
        ↓
run_scene_spatial_validation.py → scene_collision_results.json
```

---

## 5. 新增一台机器的步骤

1. 在 `scenes/` 新建 JSON：单位 m、平面 XZ、深度 Y。
2. 定义 `motion` 参数；优先复用已有机构模块，不重写运动公式。
3. 用 `AssemblyTree.create()` 建根，用 `Node.subassembly()` 分组。
4. 每个零件只写**相对父节点的局部安装变换**，不写世界坐标。
5. 用 `Axis` / `Plane` 定义转轴、导轨方向、安装面。
6. 用 `Joint` 建立约束；闭环件用 `solver.mark_world_driven()` 注册。
7. 逐帧调用 `solver.solve(states, world_targets=...)`，导出 `poses.json`。
8. 检查 `assembly_validation.json`：`issues=[]`、`frames_with_violations=0`。
9. 生成 `.blend`、样片、回读、空间验证。
10. 出报告时写明：哪些是复用、哪些是自动计算、哪些仍是项目参数。

---

## 6. 明确禁止

| 禁止做法 | 原因 |
|---|---|
| 把 Blender parent 当作机械约束 | 父级只是可视层级，没有自由度语义 |
| 把 AABB 相交写成几何碰撞 | AABB 只是粗筛候选 |
| 把静态检查写成运动检查 | 运动检查必须逐帧记录帧号 |
| 手工世界坐标冒充自动装配 | 世界位姿必须由层级+约束+机构解算得到 |
| 关键帧冒充机构驱动 | 关键帧只是求解结果的缓存 |
| 近似间隙冒充精确物理仿真 | 间隙是离散采样，不是连续距离场 |
| 把运动学正确等同于动力学正确 | 未做力、摩擦、接触刚度求解 |

---

## 7. 复用第七阶段场景

`scripts/import_stage07_assembly.py` 已验证：

- 41 个 Part、8 个 SubAssembly 可由阶段 08 数据结构导入。
- 可映射 20 个 fixed、7 个 revolute、2 个 prismatic。
- 12 个 `point2d / orbit / point_link / workpiece` 绑定无对应阶段 08 机械约束，记为 GAP，不伪造为 Joint。
- 世界位置重建误差 0.0 m。

结论：模块不是只对第八阶段新案例可用；但完整迁移需要补充 4 类绑定适配器。

---

## 8. 质量门槛

- 装配结构：Part / SubAssembly / Assembly 齐全；无重复 ID、无缺失引用。
- 约束：fixed / revolute / prismatic 至少各 1；无结构冲突。
- 回读：重开 `.blend`，≥96 帧；位置误差 < 1e-5 m；四元数相对角误差 < 0.1°（float32 存储限制）。
- 空间：AABB/OBB逐帧；精确相交记录帧号；间隙写明级别。
- 回归：装配单测 51 PASS；空间单测 6 PASS；第七阶段不受修改。
