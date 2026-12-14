# 装配约束与运动副指南

> 第八阶段 · `MECH-ASP-K3`
> 标记：VERIFIED=本阶段独立测试；DERIVED=运动副标准理论；APPROXIMATION=简化表达；UNVERIFIED=未做工程验证。

## 0. 结论

本阶段实现 **Fixed / Revolute / Prismatic** 三类基本约束（VERIFIED）；Cylindrical / Slider / Rigid Connection 只给数学定义与应用边界（DERIVED/UNVERIFIED），不声称已实现。所有约束独立于 Blender 表达。

## 1. 自由度 DOF 速查与数学含义（DERIVED）

刚体在 3D 中有 6 自由度：3 平移 + 3 旋转。运动副移除其中若干。

| 副类型 | DOF | 保留自由度 | 移除自由度 | 典型应用 | 本阶段 |
|--------|-----|-----------|-----------|---------|--------|
| Fixed 固定 | 0 | — | 全部 6 | 机架、电机壳、工件夹持 | 已实现 VERIFIED |
| Revolute 转动 | 1 | 绕轴 θ | 3 平移 + 绕另 2 轴旋转 | 齿轮、曲柄、铰链、夹臂 | 已实现 VERIFIED |
| Prismatic 移动 | 1 | 沿轴 s | 2 横向平移 + 全部旋转 | 滑块、导轨、压脚、夹紧行程 | 已实现 VERIFIED |
| Cylindrical 圆柱 | 2 | 沿轴 s + 绕轴 θ | 2 横向平移 + 另 2 轴旋转 | 花键、伸缩缸 | 未实现 DERIVED |
| Slider 平面移动副 | 1 | 平面内方向 s | 平面外平移 + 全部旋转 | 平面推料 | 用 Prismatic 表达 APPROXIMATION |
| Rigid Connection 刚性连接 | 0 | — | 全部 6 | 焊接框架 | 等同 Fixed DERIVED |

## 2. 三类已实现约束的数据表达（VERIFIED）

```json
// Fixed
{"id":"J01","type":"fixed","parent":"Frame","child":"Motor",
 "datum":{"type":"plane","point":[0,0,0],"normal":[0,1,0]}}

// Revolute：绕 +Y 轴，父子轴线必须重合
{"id":"J02","type":"revolute","parent":"Frame","child":"Crank",
 "datum":{"type":"axis","point":[0.2,0,0],"direction":[0,1,0]},
 "limits":null}

// Prismatic：沿 +X 方向
{"id":"J03","type":"prismatic","parent":"Frame","child":"Slider",
 "datum":{"type":"axis","point":[0.3,0,0],"direction":[1,0,0]},
 "limits":{"min_m":0.0,"max_m":0.12}}
```

- `point/direction/normal`：米/单位向量；旋转/平移值由运行时机构模块给出。
- `limits`：可选行程限位；超出时校验器报冲突（VERIFIED）。
- 约束的 `parent/child` 必须存在于装配树，否则报缺失引用（VERIFIED）。

## 3. 约束检查规则（VERIFIED 为模块行为）

| 检查 | 规则 | 结果}
|------|------|------|
| 缺失引用 | Joint 的 parent/child ID 不在树中 | 冲突/错误 |
| 轴线一致 | 同轴约束的两个 Axis 方向平行（点积≈±1）且点距在容差内 | 一致/冲突 |
| 滑动方向 | Prismatic direction 与期望方向平行 | 一致/冲突 |
| 自由度 | 类型决定 DOF（fixed=0, revolute/prismatic=1） | 满足/异常 |
| 过约束 | 同一 Part 被两个互斥 Fixed 固定在不同变换 | 冲突（需检查） |
| 欠约束 | 运动 Part 无驱动 Joint（仅声明，不做动态自由度计数） | 提示（APPROXIMATION） |

过约束/欠约束仅为**明显冲突检测**，不是完整自由度求解器（APPROXIMATION）。复杂闭环（如曲柄滑块）的自由度由机构模块的闭环解保证，不由本检查器宣称。

## 4. 与机构运动驱动的绑定（VERIFIED · 任务4 实现）

- 约束声明"允许怎么动"；机构模块给出"动到哪"（角度 θ / 位移 s）。
- 运行时把机构采样值写入对应 Part 的局部变换（绕轴旋转 / 沿轴平移），再由装配树重算世界变换。
- 禁止把 Blender 关键帧当作约束源：关键帧是**结果**，不是输入。
- 禁止把手工世界坐标当作装配结果：世界坐标由层级+局部变换计算。

## 5. 限制与未覆盖（必须随知识使用）

- 无接触力、摩擦、间隙配合、公差、弹性、重力或动力学（UNVERIFIED 工程层）。
- Cylindrical / Slider / Rigid 只有数学定义，未实现求解（DERIVED）。
- 平面机构在 X-Z 平面、Y 层深；跨层连接需显式 Axis（APPROXIMATION）。
- 闭合运动链（曲柄滑块）的自由度与相位由既有机构模块负责，装配层不重复求解（APPROXIMATION）。

## 6. 检索词

固定副 / fixed joint · 转动副 / revolute joint · 移动副 / prismatic joint · 圆柱副 / cylindrical joint · 平面副 / slider joint · 刚性连接 / rigid connection · 自由度 / degrees of freedom · 轴线基准 / axis datum · 安装面 / mounting plane · 行程限位 / limits · 过约束 / over-constraint · 欠约束 / under-constraint · 运动副 / kinematic pair。
