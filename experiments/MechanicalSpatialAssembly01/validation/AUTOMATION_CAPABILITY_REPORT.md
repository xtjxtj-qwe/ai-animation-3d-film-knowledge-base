# 自动装配能力评估报告

> 第八阶段 · 回答任务书 5E 的 7 个必答问题 · 补充修正版  
> 数据提交 SHA：`1991b4edb0c3a535f0b59db1c1de1fd379e11593`；修正 SHA 在本文件末尾记录

---

## 总评

本阶段已实现 **结构自动组装 + 约束驱动 + 几何空间检查**，但尚未实现“从功能需求自动推导尺寸与布局”。

| 能力 | 状态 | 说明 |
|---|---|---|
| 零件几何创建 | 已自动化 | 16 个 Part 由 mesh recipe 生成 |
| 层级组织 | 已自动化 | AssemblyTree 从场景数据建 1+6+16 节点 |
| 局部→世界变换 | 已自动化 | 父子链 + 四元数组合 |
| 固定/转动/移动约束 | 已实现 | fixed 7 / revolute 5 / prismatic 2 |
| 机构运动输入 | 复用 | gear / slider-crank / cam 三个既有模块 |
| 闭环件反解 | 已实现 | ConnectingRod、ClampArm 由机构世界目标反解局部 |
| 人工世界坐标摆放 | 未使用 | 无逐件手填世界位姿 |
| 需求→尺寸自动设计 | 未实现 | 尺寸仍是项目参数 |

---

## Q1：哪些零件是自动生成的？

全部 16 个 Part 的几何由程序化 recipe 生成并经装配树导出：

| 类型 | 零件 |
|---|---|
| 结构件 | BasePlate, Table, BearingBlockDriver, BearingBlockDriven, GuideRail |
| 动力/传动 | Motor, GearDriver, GearDriven, Shaft |
| 往复机构 | Crank, ConnectingRod, Slider |
| 工作/夹紧 | Workpiece, ClampArm, ClampPad, CamDisc |

几何来源分两类：

- 直接复用既有 recipe：`spur_gear`（`MechanicalGearPair01`）、`cam_disc`（`MechanicalCamFollower01`）、box/cylinder/bar。
- 本阶段未提供新的工业外观模型；验证模型为程序化几何。

---

## Q2：哪些位置来自基准和约束计算？

| 零件 | 位置来源 | 依据 |
|---|---|---|
| GearDriver | revolute Joint + 齿轮模块角度 | `J_GEARDRIVER_REV` / Axis Y |
| GearDriven | revolute Joint + 齿轮传动比 | `J_GEARDRIVEN_REV` / Axis Y |
| Shaft | revolute Joint，与从动轴同轴 | `J_SHAFT_REV` |
| Crank | revolute Joint + 曲柄角 | `J_CRANK_REV` |
| Slider | prismatic Joint + 曲柄滑块解算 | `J_SLIDER_PRI` / Axis +X |
| ConnectingRod | 机构世界目标反解局部 | 曲柄销—滑块两端闭环 |
| ClampPad | prismatic Joint + 凸轮升程 | `J_CLAMPPAD_PRI` / Axis +Z |
| ClampArm | 机构世界目标反解局部 | 凸轮升程驱动 |

验证证据：192 帧 `violations=0`；回读齿轮转角 50.004/25.002 rad，滑块行程 0.110 m，夹紧位移 0.018 m。

---

## Q3：哪些位置仍然是人工配置？

仅项目参数层，不是逐件世界坐标：

| 参数类别 | 示例 | 性质 |
|---|---|---|
| 机构尺寸 | module 0.008 m、齿数 12/24、r=0.055 m、rod=0.165 m | PROJECT_PARAMETER |
| 安装布局 | 齿轮中心、机架尺寸、Y 层偏移 | PROJECT_PARAMETER |
| 相位 | clamp phase offset 180°、345 凸轮规律 | PROJECT_PARAMETER |
| 渲染 | 相机、分辨率、帧率 | PROJECT_PARAMETER |

这些值写在 `scenes/assembly_scene.json`，由模块读取；不能当作行业定律。不存在“手工摆放每个零件世界坐标”。

---

## Q4：装配树能否独立导出和重建？

能。

- 导出：`assembly.json` 含完整树、局部变换、基准、Joint、mesh recipe。
- 重建：`AssemblyTree.from_dict()` 单测通过（T14）。
- 跨场景验证：`import_stage07_assembly.py` 读取第七阶段场景，导入 41 Part / 8 SubAssembly，世界位置重建误差 0.0 m。

---

## Q5：碰撞检测是否真正基于几何？

是，但分级明确：

1. AABB：粗筛，不是碰撞结论。
2. 真实 OBB/SAT：局部包围盒 + 真实 `matrix_world` 旋转构造，15 轴使用真实旋转轴；只能排除候选，不能升级为碰撞。
3. 三角面相交：精确表面级判定，记为 `collision` / `surface_intersection`。
4. 封闭流形点在体：完全包含或部分体积重叠也判为实体干涉，并单独记录 `collision_type`；开放/非流形网格返回 `unknown`。
5. 间隙：顶点到三角面采样，标记 `APPROXIMATION`。

数据来自重开 `.blend` 的真实对象网格和 `matrix_world`，不是输入位姿的直接复制。

场景结果：192 帧、11 对、2112 次检查；非预期精确碰撞 0，齿轮副精确碰撞 0，实体包含 0，`unknown` 0。补充单测 T7–T15 覆盖包含、开放网格与真实 OBB（9/9 PASS）。

---

## Q6：哪些检查只是近似？

| 检查 | 级别 | 原因 |
|---|---|---|
| AABB 相交 | 粗筛 | 可假阳性 |
| OBB/SAT | 窄筛 | 使用真实旋转轴，但仍是局部包围盒的盒体，不是真实外形 |
| 实体包含 | 近似精确 | 依赖闭合流形 + 顶点采样；非凸体不保证完全覆盖 |
| 运动碰撞 | 离散采样 | 非连续扫掠体，可能漏检帧间穿越 |
| 最小间隙 | 采样 | 顶点密度有限，非连续精确距离 |
| 齿轮啮合 | 理想几何 | 无齿隙、修形、制造公差 |
| 运动学闭环 | 数学精确 | 不等于动力学正确 |
| 接触力/摩擦 | 未实现 | 无物理求解 |

---

## Q7：能否复用到第七阶段往复搬运场景？

部分可以，已做实证。

`scripts/import_stage07_assembly.py` 结果：

| 项目 | 数值 |
|---|---:|
| 导入 Part | 41 |
| 导入 SubAssembly | 8 |
| 映射 Joint | 29 |
| fixed | 20 |
| revolute | 7 |
| prismatic | 2 |
| 世界位置重建误差 | 0.0 m |
| 未映射绑定 | 12 |

未映射类型：`point2d`、`orbit`、`point_link`、`workpiece`。它们没有被伪装成机械 Joint，记为 GAP-08-01。

结论：装配结构层不是“只能服务新案例”；但第七阶段完整迁移还需补充 4 类绑定适配器。

---

## 下一步建议

1. 为 `point2d / orbit / point_link / workpiece` 设计专用 Constraint 类型，再跑第七阶段全量回读。
2. 在齿轮副加入齿隙与公差参数，区分理论啮合与制造装配。
3. 引入 BVH 加速精确相交，提升逐帧全量检查速度。
4. LEVEL 3/4 评估仍需独立项目验证，本阶段只到结构与几何层。

---

补充修正提交 SHA：`bbdba1deea7fa982fe9a26f677d9edffd0a11cdd`
