# 验证机构选择说明

## 选择结果

**外日内瓦槽轮（4 槽）**，模块：`experiments/MechanicalGenevaDrive01/reusable/geneva_motion.py`。

## 选择理由

| 判据 | 证据 |
|---|---|
| 已有验证证据 | `experiments/MechanicalGenevaDrive01/validation/VALIDATION_REPORT.md`：100 PASS / 0 FAIL；理论、代码、Blender 三层采样；数值积分误差 5.1e-8 rad |
| 纯函数接口 | `GenevaDrive.sample(theta)` 只依赖输入角，不保存内部状态；无需积分上一帧 |
| 直接角度求值 | 支持 `sample(theta)`、`wheel_at(theta)`、`output_omega(theta, omega_in)`，可直接映射帧号 |
| 阶段特征清晰 | `phase` 明确区分 `index` / `dwell`，可检验"输出件应静止时确实静止" |
| 输入/输出分离 | 曲柄为输入件、槽轮为输出件，销位置由 theta 派生，能证明机械运动非摄像机运动 |
| 静态件明确 | 机架、输入轴、输出轴本来就不运动，便于反例检测 |

## 未选机构

- 曲柄滑块：第九阶段已大量使用；输出只有往复位移，缺少"应静止却可能误动"的强检验。
- 棘轮棘爪：本知识库有模块，但本阶段优先选择已有 100 PASS 报告的外日内瓦机构。

## 复用边界

- 本阶段**不重写**任何运动学公式；`frame_interface.py` 只是把 `frame_index → theta → sample(theta)` 的适配层。
- 保留原模块限制：理想外啮合运动学，无接触求解、无锁止共轭面接触、无冲击/间隙/摩擦/惯性/寿命验证；证据等级仅覆盖运动学，不覆盖动力学或工程可行性。
- 呈现层（坐标、尺寸、可视化）标记 `APPROXIMATION`，不得升级为 `VERIFIED`。
