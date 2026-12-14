# 机械装配层级与空间结构知识

> 第八阶段 · 实验知识资产 `MECH-ASP-K1`
> 本文件陈述机械装配的**数据结构与空间组织原理**，不涉及 Blender 实现细节。
> 证据标记：`VERIFIED`（本阶段有独立测试/回读证据）、`DERIVED`（由已验证数学推导）、`APPROXIMATION`（简化模型，边界需声明）、`UNVERIFIED`（理论陈述，本阶段未做工程验证）。

## 0. 一句话结论

装配 = **层级树**（谁属于谁）+ **基准**（在哪里/朝哪）+ **约束**（允许怎么动）+ **变换**（局部到世界）。
Blender 的父子关系只表达显示层级，**不等于机械约束**；机械约束必须有独立数据表达（本阶段 `joint.py`）。

## 1. 六个核心概念

| 概念 | 定义 | 本阶段表示 | 标记 |
|------|------|-----------|------|
| Part 零件 | 不可再分的装配单元，具有几何与局部坐标系 | `Part(id, mesh, local_transform)` | VERIFIED（模块实现+测试） |
| SubAssembly 子组件 | 由 Part/SubAssembly 组成的可复用功能组 | `SubAssembly(id, children, local_transform)` | VERIFIED |
| Assembly 总装 | 树根，定义装配坐标系 | `Assembly(id, children, datum_world)` | VERIFIED |
| Joint 连接 | 两零件间的运动副，声明自由度与轴线/方向 | `Joint(id, parent, child, type, datum, limits)` | VERIFIED |
| Datum 基准 | 轴线/安装面/原点，约束与定位的参考 | `Axis(point, direction)` / `Plane(point, normal)` | VERIFIED |
| Constraint 约束 | 对自由度的限制（固定、同轴、贴合、行程限） | 作为 Joint 的 `type` + `limits` + datum 对齐 | VERIFIED |

## 2. 装配层级树（DERIVED · 标准机械装配结构）

```text
Machine (Assembly)
├── Frame 机架 (SubAssembly, fixed datum root)
├── PowerUnit 动力单元 (SubAssembly)
│   ├── Motor 电机 (Part, fixed)
│   └── Gearbox 齿轮箱 (SubAssembly)
│       ├── GearA 主动齿轮 (Part, revolute about +Y)
│       └── GearB 从动齿轮 (Part, revolute about +Y)
├── Transmission 传动 (SubAssembly)
│   ├── Shaft 旋转轴 (Part, revolute, coaxial with GearB)
│   └── Crank 曲柄 (Part, revolute)
├── ReciprocatingUnit 往复单元 (SubAssembly)
│   ├── ConnectingRod 连杆 (Part, revolute at both ends)
│   └── Slider 滑块 (Part, prismatic along +X)
└── WorkUnit 工作单元 (SubAssembly)
    ├── Table 工作台 (Part, fixed)
    ├── Workpiece 工件 (Part, fixed to fixture)
    └── Clamp 夹紧组件 (SubAssembly)
        ├── ClampArm 夹臂 (Part, revolute)
        └── Pad 压脚 (Part, prismatic)
```

**要点（DERIVED）**
- 层级是**结构**关系：删除一个 SubAssembly 应连带其全部子节点。
- 运动是**约束**关系：Joint 可以连接树中任意两个节点，不必是父子；父子只决定变换继承。
- 一个 Part 只能有一个父节点（树，不是图）；跨层级连接用 Joint 表达。

## 3. 为什么必须区分"显示父子"与"装配约束"（本阶段 core finding）

| 维度 | Blender parent | 机械 Joint |
|------|---------------|-----------|
| 含义 | 变换继承（显示/组织） | 自由度与相对运动规律 |
| 能否表达"绕某轴旋转 1 自由度" | 否（只是挂接） | 是 |
| 能否表达行程限位 | 否 | 是（`limits`） |
| 能否做约束求解/干涉分析 | 否 | 是 |
| 数据来源 | `.blend` 文件 | 独立 JSON（`assembly.json`） |

结论（VERIFIED：任务2 模块 + 任务4 场景回读）：Blender 对象树按装配树生成，但**驱动来自约束数据 + 机构运动模块**，不是来自手工 `location/rotation` 赋值。回读仅验证结果，不作为输入。

## 4. 装配定位流程（DERIVED）

1. 定义 Assembly 世界基准（原点 + 坐标轴）。
2. 逐层声明 Datum：安装面 `Plane`、轴线 `Axis`、安装点。
3. 为每个 Part 写入相对父节点的 `local_transform`（位置 + 旋转，米/弧度）。
4. 逐级相乘得到 `world_transform = parent.world @ local`。
5. Joint 用 Datum 对齐确定从属件的初始位姿；运行时用机构模块给出的角度/位移更新从属件局部变换。
6. 空间检查读取世界变换 + 几何，做干涉/间隙判断。

公式（VERIFIED，齐次变换，列向量约定）：

```
T_WP = T_WA0 · T_A0A1 · … · T_(n-1)P
p_world = T_WP · p_local
T = [R  t; 0 0 0 1],  R ∈ SO(3), t ∈ R^3
```

## 5. 约束自由度速查（DERIVED，数学定义）

| 约束 | 自由度 DOF | 数学含义 | 适用场景 |
|------|-----------|---------|---------|
| Fixed | 0 | 6 个分量全部锁定，相对变换恒定 | 机架、螺栓连接、固定工件 |
| Revolute | 1 | 绕指定轴相对转动 θ，其余 5 自由度锁定 | 齿轮、曲柄、铰链、夹臂 |
| Prismatic | 1 | 沿指定轴相对平移 s，其余 5 自由度锁定 | 滑块、导轨、压脚 |
| Cylindrical | 2 | 沿轴平移 s + 绕轴转动 θ | 花键轴、伸缩缸（本阶段不实现） |
| Slider（平面副） | 1 | 在平面内沿方向移动且姿态不变 | 平面推料（本阶段用 Prismatic 表达） |
| Rigid Connection | 0 | 同 Fixed，强调结构件刚性连接 | 焊接框架 |

限制（UNVERIFIED 工程层）：自由度数学正确不等于动力学正确；真实接触、间隙、摩擦、载荷、公差不在本阶段范围。

## 6. 装配验证维度（本阶段检查口径）

- 结构：零件数、子组件数、父子关系、重复 ID、缺失引用。
- 变换：局部变换存在性、世界变换可由层级重算且一致。
- 约束：轴向一致、滑动方向一致、DOF 符合类型、无过约束/欠约束（简单检测）。
- 空间：静态干涉、运动逐帧干涉、最小间隙、粗筛与精确差异。
- 回读：重开 `.blend` 读 `matrix_world`，与装配计算位姿对比。

## 7. 本阶段边界（必须随知识使用）

- 只做刚体装配与理想运动副；无重力/接触力/摩擦/弹性/公差。
- 包围盒相交只是粗筛候选，不等于真实几何碰撞（见 `SPATIAL_VALIDATION_GUIDE.md`）。
- 平面机构沿用知识库 X-Z 平面 / Y 层深约定（见 `COORDINATE_SYSTEM_GUIDE.md`）。
- 程序化几何是验证模型，不用于制造。

## 8. 检索词

装配树 / assembly tree · 父子层级 / hierarchy · 基准 / datum · 安装面 / mounting plane · 轴线 / axis · 自由度 / DOF · 固定副 / fixed joint · 转动副 / revolute · 移动副 / prismatic · 齐次变换 / homogeneous transform · 世界坐标 / world transform · 局部坐标 / local transform · 过约束 / over-constraint · 欠约束 / under-constraint。
