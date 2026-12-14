# 坐标系统与单位约定指南

> 第八阶段 · `MECH-ASP-K2`
> 标记：VERIFIED=本阶段有独立数值测试；DERIVED=标准刚体变换推导；APPROXIMATION=工程简化。

## 0. 结论先行

- **长度统一用米（m），角度统一用弧度（rad）**；仅在字段名带 `_deg` / `_mm` 时例外，模块边界必须显式转换。
- 采用知识库既有平面约定：**X-Z 为机构运动平面，Y 为层深（厚度堆叠）**；旋转轴为 Y。
- 四元数顺序统一 `(x, y, z, w)`（与 Blender `rotation_quaternion` 及既有 runtime JSON 一致）。
- 平面角 θ：从 +X 转向 +Z；Blender 绕 +Y 旋转 `rotation_euler.y = -θ`（既有 `coordinate_system.py` 约定，VERIFIED）。

## 1. 四类坐标系（DERIVED）

| 坐标系 | 记号 | 定义 | 用途 |
|--------|------|------|------|
| 世界坐标系 | W | `Assembly` 根，固定不动 | 整机定位、干涉检查、相机 |
| 装配坐标系 | A | 子组件的参考系，随父节点 | 组件级复用/迁移 |
| 零件局部系 | L | 每个 Part 自身的原点+朝向 | 几何顶点定义、变换起点 |
| 基准系 | D | 由 Axis/Plane 定义的参考 | 安装定位与约束对齐 |

## 2. 齐次变换（VERIFIED · 4×4 列向量约定）

```
T = [ R(3×3)  t(3×1) ]
    [ 0  0  0    1   ]

组合（先 A 后 B 作用在点上）：T_total = T_A @ T_B
点变换： p_w = R·p_l + t  ⇔  [p_w;1] = T @ [p_l;1]
逆变换： T^-1 = [Rᵀ  -Rᵀt; 0 1]
旋转-平移分解：给定期望 R、t，直接构造 T，不需要欧拉角插值。
```

本阶段 `transform.py` 提供：`Transform(position, quaternion)`、`compose/inverse/apply`、`from_axis_angle`、`to_matrix4`、`matrix4_to_transform`。所有函数有单元测试覆盖组合、逆、点变换往返（VERIFIED）。

## 3. 父子变换链（DERIVED）

```
T_W(child) = T_W(parent) @ T_parent(child)
T_W(grandchild) = T_W(root) @ T_root(parent) @ T_parent(child) @ ...
```

- 局部变换写入零件，世界变换由树遍历计算，**不存世界坐标常量**。
- 修改父节点变换，所有后代世界位姿自动更新——这是"自动装配"的数学基础。
- 装配约束驱动的旋转/平移作为**局部变换的增量**注入，再重算世界链。

## 4. 旋转约定（兼容既有知识库，VERIFIED）

| 量 | 约定 |
|----|------|
| 平面角 θ | 从 +X → +Z 为正（从 +Y 看向原点为逆时针） |
| 绕 Y 轴旋转 | 平面角 θ 对应 `quat_axis_angle((0,1,0), -θ)` |
| 四元数顺序 | `(x, y, z, w)` |
| Blender 导入 | `Quaternion((w, x, y, z))`（Blender mathutils 构造顺序） |

## 5. 基准（Datum）定义（VERIFIED）

- **Axis 轴线**：`point + direction`（direction 单位化，符号有意义）。用于 revolute 转轴、cylindrical 轴。
- **Plane 安装面**：`point + normal`（normal 单位化）。用于固定安装、贴合定位。
- **Point 原点**：安装点，配合面法线定义完整位姿。

约定：Direction/Normal 必须是有限数值且非零，否则构造失败（单元测试覆盖）。

## 6. 单位陷阱与防错（DERIVED + APPROXIMATION）

- 既有部分机械实验使用 mm 或示意长度（如 `slider_kinematics.py` 默认 `r=1.0`）；本阶段装配层内部**一律米**，适配外部模块时必须显式 `mm2m`。
- 角度 `deg` 只在 UI/文档/外部接口出现；进入装配计算前 `deg2rad`。
- 阈值（安全间隙）以米定义，如 `clearance_threshold_m = 0.005`。
- 单位不匹配是装配错误的高发原因，验证器检查数值有限性但不检查量纲来源（APPROXIMATION：靠人工约定保证）。

## 7. 迁移说明

本阶段模块不依赖 Blender，可在纯 Python 下运行；与第六阶段 `coordinate_system.py` 约定一致，可直接读取其 `quat_about_y/planar_quat`。Blender 回读时使用 `matrix_world`（世界变换）而不是输入的关键帧值。

## 8. 检索词

世界坐标 / world coordinates · 局部坐标 / local frame · 齐次变换 / homogeneous matrix · 父子变换 / parent-child transform · 轴线基准 / axis datum · 安装面 / mounting plane · 四元数 / quaternion · 单位约定 / unit convention · 米制 / SI metres · 正方向 / sign convention。
