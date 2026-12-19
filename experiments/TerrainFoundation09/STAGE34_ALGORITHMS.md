# Stage34 算法：CERC 输沙 + 一线岸线 + 简化剖面 + 账本

> 任务：`TASK-STAGE34-01`｜Gate 1｜日期：2026-12-19
> 本文件给出 Gate 3 实现的精确算法口径（符号、单位、离散、边界、非法输入拒绝）。理论背景见 `STAGE34_THEORY.md`，文献见 `STAGE34_REFERENCES.md`。
> 核心原则：确定性、SI 单位、质量守恒、模块可独立测试、可视化代码不混入物理核心。

## M1 波浪边界条件

输入（至少）：`Hs`[m]、`T`[s]、`theta_wave`[deg，波来向]、`theta_shore`[deg]、`wave_series`（`[{t,Hs,T,theta_wave}]`）、`source`、`authenticity`（`SYNTHETIC_TEACHING` / `REAL_UNCALIBRATED`）。

支持：恒定波浪、方向变化、波高变化、多时段。FIX-C 后 `wave_series.t` / `source_series.t` 必须**严格递增**，重复、倒序、非有限时间一律 `REJECTED`；区间外保持 clamp 到端点。`Hs/T/theta` 线性插值，`theta_wave_deg` 使用最短角路径：`a + wrapTo180(b−a)·w` 后折叠到 `[0,360)`，因此 `350°→10°` 与 `10°→350°` 均经过 `0°`，不经过 `180°`。

计算量（教学级一阶近似，全部标来源与约定）：
- `L0 = g·T²/(2π)`（深水波长）
- `sin(2αb)`：`alpha_b = shortestAngleDiff(theta_wave_normal, theta_shore_normal)`，用 `sin(2·alpha_b)`；角度按 ±180° 折叠到 `[−90°,90°]`，再取法线夹角。约定见 `STAGE34_DATA_CONTRACT.md` §方向。
- `Hb = gamma_b · Hs`（破碎指标 `gamma_b≈0.78`，教学值）；`cgb = sqrt(g·Hb/gamma_b)`（浅水群速近似）。**这些近似不是真实波浪传播求解。**

## M2 CERC 沿岸输沙

```
I     = K · (rho_w · g / 16) · Hb^2 · cgb · sin(2*alpha_b)     [N/s]
Qbulk = I / ((rho_s - rho_w) · g · (1 - lambda))               [m^3/s]  含孔隙
Qsolid= (1 - lambda) · Qbulk                                    [m^3/s]  固体
mdot  = rho_s · Qsolid                                          [kg/s]
```
- 默认 `K=0.39` 配 `Hs`；`wave_height_convention='Hs'`。若 `='Hrms'` 须 `K≈0.78` 并显式记录；否则拒绝。
- 输出：`Qbulk`、`Qsolid`、`mdot`、`sign(Q)`（方向）、`cumulative_volume_m3`、`cumulative_mass_kg`、`parameters`、`applicability`、`provenance`。
- 单位检查与参数检查独立函数：有限、非负（`Hs,T,rho,gamma_b`）、`0<lambda<1`、`rho_s>rho_w`、`K>0`、`|alpha_b|≤90°`、`T>0`。非法→抛错并在日志记 `REJECTED`。

## M3 一线岸线演化

1D 单元 `i=0..N-1`，沿岸坐标 `yi = y0 + i·dy`（`dy>0`），岸线 `xs_i`[m]，`Dc`[m]>0。

面通量：由 M2 在每单元面计算 `Q_{i+1/2}`（用该面相邻岸线方向更新 `theta_shore_local`）；单元体通量差驱动：
```
dV_i = (Q_{i-1/2} - Q_{i+1/2} + q_source_i · dy) · dt      [m^3]
dxs_i = dV_i / (Dc · dy)                                   [m]
xs_i^{new} = xs_i + dxs_i
```
边界（FIX-D 明确区分，禁止静默回退）：
- `closed`：端面 `Q=0`，记 `closed_zero_flux`。
- `flux`：端面使用用户显式 `q_left/q_right`（必须有限），记 `flux_explicit`；缺失即拒绝。
- `open`：采用相邻内部面通量的一侧零梯度外推——左端取面 `1`，右端取面 `N−1`；记 `open_one_sided_extrapolation_from_face_*`。若无法取得有限相邻通量则拒绝该配置，**不回退为零通量**。端面正负号仍按 `Q>0` 沿 `+y` 解释，账本据此区分流入/流出。
- 沙源 `q_source_i` 需 ≤ `q_source_max`（供给受限），`q_source_max≥0`；沙源序列同样严格递增。

稳定性：显式方案 `dt ≤ CFL·dy²/(2·ε_eff)`，`ε_eff` 由 `∂Q/∂alpha` 与 `Dc` 估计（教学级保守界限，非理论证明）；配置可禁用自适应并显式给定 `dt`，超限时拒绝并记录。

确定性：同输入同输出（`dt` 序列固定、无随机源），输出可复现哈希。

## M4 简化海滩剖面（几何表达层）

剖面沿横岸坐标轴 `xc`（`xc=0` 为水线，向海为负、向陆为正）。FIX-H 后的分区首尾连续：
- 水下剖面：`xc=−Wc → 0`，`z = SL − hc·(1−s)^1.5`，由 `SL−hc` 升至 `SL`；
- 前滨/滩面：`xc=0 → +Wf`，`z = SL + B·s`，线性升到滩肩 `SL+B`，坡度 `B/Wf`（**不再是水平平台**）；
- 后滨：`xc=+Wf → +Wf+Bw`，`z = SL+B` 滩肩平台。

其中 `Wf=max(1,3hc)`、`Wc=max(Wf+1,20hc)`、`Bw=max(1,10B)`。`SL`[m] 只作为高程基准，所有点整体平移 `SL`，不产生水平位移，也不冒充 Bruun Rule 预测。

`xs`（向海为正）变化映射为剖面坐标的负向位移：`shoreline_shift_m = −mean(xs − xs_initial)`（剖面向陆为正），并同时导出 `xs_shift_seaward_m` 与 `shoreline_shift_by_cell_m`。活动剖面高度 `Dc = hc + B` 与体积关系 `dV = Dc·dy·dxs` 保持一致。剖面层 `is_hydrodynamic=false`，明确为受一线模型驱动的几何表达层。

## M5 沉积物收支账本

每步账本字段（均 SI，`m³` 或 `kg`，角标区分体积/质量）：
```
V_initial, V_in_boundary, V_out_boundary, V_source_in, V_sink_out,
V_erosion, V_deposition, V_profile_change, V_error, V_final
```
守恒恒等式（封闭边界、无源汇）：`V_final − V_initial = 0`（容差 `1e-9` 相对）。
开放边界：`V_final = V_initial + V_in − V_out + V_source_in − V_sink_out`。
`V_erosion = Σ max(−dV_i, 0)`、`V_deposition = Σ max(dV_i, 0)`；`V_profile_change = V_final − V_initial`（按当帧 `xs` 实算，不再用 `V_deposition − V_erosion` 的局部量代替）。

FIX-A：每个输出帧生成时调用 `ledgerSnapshot(ledger, xs)` 固化独立快照，`Object.freeze()` 后不再被后续步修改；`V_final`、`V_profile_change`、`V_error`、`solids.final`、`mass.final` 全部按**当帧** `xs` 重算。三口径明确区分：
- bulk：`V_*`，含孔隙，单位 `m³`；
- solid：`(1−lambda)·V_*`，不含孔隙，单位 `m³`；
- mass：`rho_s·(1−lambda)·V_*`，单位 `kg`。
`lambda` 来自配置，`ledgerView()` 不再硬编码 `1−0.4`。累计误差 `V_error = V_final − (V_initial + 各项净输入)`，逐帧独立计算；**不允许修改结果数据掩盖误差**，误差超限测试 FAIL。

## 统一数据导出器

输出 JSON：`{schema, units, time, grid, shoreline, wave_conditions, transport, beach_profile, sediment_ledger, sources, provenance, authenticity, limitations}`。每个时间步一条快照，含逐帧账本（非复制最终账本）。SHA256 由 `canonicalStringify`（键排序、无额外格式假设）计算，并由独立验证器 `src/validation/contract.js` 逐帧复核，用于确定性 V13 与契约 DC1。

## 解析解对照（V4）

无限岸线高斯扩散：`xs(y,t) = A/sqrt(4π·ε·t)·exp(−y²/(4ε·t))`（`A` 为初始扰动"面积" `∫xs dy`）。用相同 `ε` 驱动数值模型从高斯初值演化，比较 `xs(y,T)` 的 L1/L2/L∞ 误差、网格细化、时间步趋势。**假设**：小角度线性化、`Dc`/`ε` 常数、无限域、单一波向。

## 禁止事项

- 不把波浪视觉动画当输沙计算证据；输沙箭头必须来自 M2 输出。
- 不实现/宣称完整波浪传播、折射、绕射、近岸水动力或工程岸线预测。
- 不把 `H_s` 与 `H_rms` 系数混用；不把 bulk volume 与固体体积混用。
- 不凭空生成/消失泥沙；不允许负 `Dc`；不改结果掩盖误差。
- 不把经验趋势写成理论证明；收敛阶只能写"经验自收敛指标"，不得虚构理论阶。
