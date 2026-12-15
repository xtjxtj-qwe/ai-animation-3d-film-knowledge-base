# 关节约束（Joint Constraints）

状态：**IMPLEMENTED + TESTED（本机 Rapier impulse joints，教学级）**。
代码：`PhysicsWorldManager.createJoint`；实验 `../src/experiments/exp_d3_joints.js`；数据 `../validation/d3_joints.json`。

> 边界：这里验证的是物理引擎的**约束求解能力**，不是经过标定的真实轴承/导轨/机构动力学。简单刚体关节 ≠ 完整机械机构模型。

## 1. 支持的关节类型

`constants.JOINT_TYPE` 统一为大写，并接受常见别名：

| 规范值 | 别名 | Rapier | 自由度 |
|---|---|---|---|
| `REVOLUTE` | `HINGE` | `JointData.revolute(anchorA, anchorB, axis)` | 绕单轴转动（摆杆、铰链） |
| `PRISMATIC` | `SLIDER` | `JointData.prismatic(anchorA, anchorB, axis)` | 沿单轴滑动，可设限位 |
| `FIXED` | `LOCK` | `JointData.fixed(posA,quatA,posB,quatB)` | 刚接为一体 |
| `SPHERICAL` | `BALL` | `JointData.spherical(anchorA, anchorB)` | 球铰三向转动 |

`createJoint(spec)` 会 `toUpperCase()`、校验两个 body 存在、归一化锚点/四元数；非法类型或未知 body 抛错（F3）。

```js
// 摆杆：固定支座 A 与动态杆 B，绕世界 Y 轴
const j = manager.createJoint({
  type: 'revolute',
  bodyA: 'anchor', bodyB: 'bar',
  anchorA: [0, 0, 0], anchorB: [0.30, 0, 0],
  axis: [0, 1, 0]
});

// 竖直滑块：Z 轴移动 + 上下限位
manager.createJoint({
  type: 'prismatic',
  bodyA: 'rail', bodyB: 'slider',
  anchorA: [0,0,0], anchorB: [0,0,0],
  axis: [0,0,1], limits: [-0.25, 0.25]
});
```

## 2. D3 实测结果（120Hz，约 2 s）

- **Revolute**：杆从水平释放后绕轴摆动；最大锚点误差 **0.032 mm**，最大离轴角速度 `0 rad/s`；轨迹采样见 JSON（如 step48 摆到 `x=-0.053,z=-0.295`，角速度 6.897 rad/s）。
- **Prismatic**：滑块从 z=0.20 下落，约 step48 到达下限位 **z=−0.25 m** 并停住；全程横向漂移 **0 mm**。
- **可重复性**：两次独立复跑指纹完全相同（revolute `bdff6f46`、prismatic `79ac3e38`）。
- 验收布尔：摆动、锚点漂移 <5mm、横向漂移 <5mm、下落到位、可重复，全部 true。

## 3. 关键经验：相连碰撞体要避免“互撞 + 约束”打架

初版关节实验漂移很大（revolute 锚点漂移约 **50.9 mm**，prismatic 横向约 **23 mm**）。根因不是关节参数，而是：

- 固定支座/导轨与运动件的碰撞体在关节锚点附近**互相重叠/接触**；
- 碰撞求解器把两者往外推，关节求解器又把它们拉回锚点，两个约束系统对抗，产生抖动与漂移。

修复：把不承担真实接触的支座/导轨碰撞体设为 `sensor: true`（只用于形状/定位，不产生物理碰撞响应），或用碰撞分组过滤“本就铰接在一起”的零件。修复后漂移降到 0.03 mm / 0 mm。

> 真实机械中铰接件之间确实有轴承接触，但那需要配合间隙、轴瓦/限位与更精细几何；教学场景用 sensor + impulse joint 是合理简化，必须在文档与 HUD 标注“非工程标定”。

## 4. 限位、漂移与重置

- Prismatic 限位通过关节的 limits 设置；到达限位后由求解器保持，可能有微小残余速度/弹性，属正常数值现象。
- 关节是冲量/迭代求解，存在求解器迭代次数、时间步长相关的残余误差；本阶段只在 120Hz、简单载荷下测到亚毫米/零横向漂移，**不保证重载、高速、长时无漂移**。
- 重置：`rebuild()` 会按规格重建并重新 `createJoint`；测试 F3 验证“重建后关节规格与行为可重放”。
- **快照限制**：`World.restoreSnapshot` 恢复的新世界里，关节包装对象未在适配层重新绑定；因此“有关节的世界”随机访问/重置走 **rebuild + 重放**，不依赖关节快照句柄（GAP）。

## 5. 不要把关节等同于机构运动学

- Geneva 的槽-销配合、曲柄滑块的连杆运动是**确定的几何约束/运动学**，本项目继续由 Stage11/13 数据与公式驱动，不替换成一堆 impulse joint。
- 关节实验只用于学习“引擎如何处理铰链/导轨/限位”，以及未来简单抓取、门、滑块等场景；不能据此宣称完成了真实机构动力学、间隙、磨损或强度分析。
