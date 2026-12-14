# 多边形相位细化验证报告

## 范围

本报告只覆盖 `learning/mechanical-chain-polygon-refine-01` 新增的相位一致多边形位移。旧平均速度 `ChainDrive` 仍保留，用于对照；旧 A/B 组 CSV、Blend、MP4 未修改。

## 参数

| 组 | p (m) | z1 | z2 | 标称 C (m) | N | L=Np (m) | 拟合 C (m) | C 误差 (mm) | A/B 啮合齿数 |
|---|---|---|---|---|---|---|---|---|---|
| A | 0.0127 | 15 | 30 | 0.300 | 70 | 0.889000 | 0.300092 | +0.092 | 7 / 16 |
| B | 0.015875 | 18 | 36 | 0.400 | 78 | 1.238250 | 0.402230 | +2.230 | 8 / 19 |

## 自动测试

命令：

```powershell
python validation/run_polygon_tests.py
```

结果：**62 PASS, 0 FAIL**。

覆盖：

- 路径长度 `Np`、闭合误差、偶数链节、啮合齿数。
- 一齿位移 `p`、一圈 `zp`、反求往返、负位移奇函数。
- 4096 点梯形积分与一圈位移一致。
- 有限差分与 `v=ωRcosφ` 一致。
- 瞬时速度位于多边形速度带内。
- 两链轮共享链速；从动轮相位由反求位移得到。
- 齿距边界位移/速度连续。
- 正转、反转、负位移、非法链节数、零角速度拒绝。
- A/B 两组独立参数。

## 关键数据

- A 组一齿位移：`0.0127 m`。
- A 组一圈位移：`0.1905 m`。
- 数值积分：`0.19049999983397578 m`，目标 `0.1905 m`，误差 `1.66e-7 m`。
- 有限差分误差：`1.1768e-8 m/s`。
- 从动轮速度残差：`2.78e-17 m/s`。
- 多边形相对平均速度最大位置修正：约 `±1.79e-5 m`。
- 平均传动比：`0.5`（A），`0.5`（B）。

## 文件

- `reusable/chain_geometry.py`：`polygon_phase`、`polygon_displacement`、`inverse_polygon_displacement`、`PolygonChainPath`、`make_polygon_chain_path`。
- `reusable/chain_motion.py`：`PolygonChainDrive`、`PolygonChainState`；旧 `ChainDrive` 保留。
- `reusable/chain_motion_average.py`：`AverageSpeedChainDrive` 旧模型对照入口。
- `reusable/chain_validation.py`：`validate_polygon_chain`。
- `validation/run_polygon_tests.py`、`validation/polygon_test_results.txt`、`validation/polygon_refine_results.json`。
- `validation/plot_polygon_phase.py`、`validation/polygon_phase_curves.png`。

## 分级

- 理论：位移、速度、积分、一齿和一圈关系成立。
- 代码：62 项测试通过。
- Blender：本轮未重新渲染；没有新的精细相位样片。
- 工程：没有接触、载荷、磨损、寿命或效率验证。

## 限制

- 中心线刚体多边形模型，不是滚子接触。
- 链节数取整导致中心距误差，B 组约 `2.23 mm`。
- 链节姿态与顶点处切线跳变未做刚体动力学。
- 从动轮无独立负载和打滑。
- 不能宣称真实滚子链动力学或承载能力。
