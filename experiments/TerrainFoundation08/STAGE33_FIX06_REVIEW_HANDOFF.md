# STAGE33 FIX-06 独立审核交接

> 任务：`TASK-STAGE33-02-FIX-06`：SMB 梯度符号契约、显式源项步长数学口径与最终回归
> 分支：`learning/terrain-foundation-08-fix06`
> 基线 SHA：`ad88979a8826b9605504a74df11fa63af85d6f2e`
> 最终 Git SHA：见交付报告 / 本文件所在 HEAD（`git rev-parse HEAD`；哈希自引用不在文件内预填）
> 真实性：**P2_TEACHING_APPROXIMATION**；V12 **NOT_RUN**；稳定性仍为经验性保守策略。

## 1. 修正内容

### A. SMB 梯度符号契约
- 契约：`β = beta_s_inv` 必须有限且 `β ≥ 0`；`β = 0` 合法（无高程反馈），β<0、NaN、Inf 拒绝。
- 校验不依赖 `modules.smb`：即使 SMB 模块关闭，配置中的负 β 也拒绝。
- `constant` SMB 与模块关闭时源项导数均为 0。
- 已同步：`src/config.mjs`、`src/physics/smb.mjs`、`STAGE33_DATA_CONTRACT.md`、`STAGE33_IMPLEMENTATION.md`、`STAGE33_GAP.md`、`STAGE33_TEST_REPORT.md`、测试。

### B. 显式源项数学口径更正
- 实际更新：`H_new = H_old + dt*(F_flux + β*(bed + H_old - ELA) - basal_melt)`。
- 局部导数：`∂SMB/∂H = β`。
- 源项扰动放大因子：`g = 1 + β*dt`。
- β>0 时 `g>1`：这是**正反馈增长**，不是衰减，也不是反号振荡。
- 因此 `1/β` 不再描述为"防反号/防振荡保证"，改称 `source_dt_cap`（保守时间分辨率上限，保证源项单独作用时 `g≤2`）。
- 统一公式：
  - `R_max = max_i(Σ_j |J_flux[i,j]| + |β|)`
  - `dt_sub = min(remaining, safety*2/R_max, source_dt_cap)`，`β=0` 时 `source_dt_cap=Infinity`。
- 该限制不证明耦合系统稳定，不替代通量 Jacobian 经验步长策略。

### C. source_dt_cap 冗余性结论
保留该上限，理由：默认 safety 下冗余，但高 safety 下确实生效。

| 配置 | 行和上限 | source_dt_cap | 实际 dtLimit | 实测最大子步长 | 子步数 |
|---|---:|---:|---:|---:|---:|
| safety=0.2，β=1e-3 | 400 s | 1000 s | 400 s | 400 s | 10 |
| safety=0.9，β=1e-3 | 1800 s | 1000 s | 1000 s | 1000 s | 4 |

## 2. 测试结果（来自本轮 `outputs/test_log.json`）

- 全量回归：**42 项 = 41 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 保持 NOT_RUN）。
- 新增 FIX-06 三组：
  - `FIX06-SMB-CONTRACT`：16/16 PASS（β 契约、数值导数、constant/关闭模块、|β| 行和、字段兼容）。
  - `FIX06-SMB-CAP-REDUNDANCY`：9/9 PASS（默认/高 safety 对照）。
  - `FIX06-SMB-GRADIENT`：18/18 PASS（β=1e-6/1e-4/1e-2；首步放大比 1.00002/1.002/1.2 = `1+βdt`；单调增长、有限非负、账本闭合、细步长误差更小）。
- 示例确定性双跑哈希一致：
  - M1：`8b4a22acfe307c126bccd80c18fa930ace49cbe0f04d85012e98fa9411cf846f`
  - full：`60d0b00f86a6c619f7dc032abc4f29ff455cd9fe5d8476066ae31df62304fb55`
- full 账本残差：冰 `-1.7462298274040222e-10 m³`、侵蚀 `4.44e-15 m³`、碎屑/沉积 `0 m³`。
- 测试中曾出现 3 项失败：读取 `dtActualMax` 漏写 `_s`；改为 `dtActualMax_s` 后通过，判据与阈值未放宽，失败记录保留在测试报告 §5。

## 3. 尚未解决的局限

- V12（Bueler 2005 相似解 / Glimmer-CISM 独立对照）仍 NOT_RUN，不计入 PASS。
- 稳定性仍是经验性保守策略；非严格全局谱分析、非无条件稳定证明。`R_max` 行和与 `source_dt_cap` 都不证明耦合系统稳定。
- 完整 2D SIA 求解器、非等距 dx≠dy 守恒、真实冰川数据同化、参数标定、真实沉积动力学/粒径分选、高阶冰流均未实现/未验证。
- β 契约限定非负高程反馈；负反馈气候/水文耦合不在本模型范围内。
- 所有历史 GAP 保持 OPEN；未标记 `PHYSICS_VALIDATED`；未启动 Stage34；未归档 Stage33。

## 4. 停止条件

- 推送 `learning/terrain-foundation-08-fix06` 后核验远程 HEAD 与本地一致。
- 立即停止，等待独立审核；不自动合并、不归档、不启动 Stage34。
