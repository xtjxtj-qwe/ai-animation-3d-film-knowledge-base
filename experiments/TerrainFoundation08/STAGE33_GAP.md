# STAGE33 缺口登记与进展（冰川运动与冰川侵蚀）

> 阶段：Stage 33 · ERO-05｜真实性：**P2_TEACHING_APPROXIMATION**（§1–§3 为研究/设计阶段 R0_RESEARCH 记录；§4 为实现阶段进展）
> 分支：`learning/terrain-foundation-08-fix05`（基线 `7fd2609270b4f1b3a0f31b409ea2f15c407f51a3`；主研究分支 `learning/terrain-foundation-08`）｜日期：2026-12-18（§4 追加：2026-12-19；§5 FIX-02；§6 FIX-03；§7 FIX-04；§8 FIX-05）
> 状态规则：**不关闭、不合并、不重编号任何历史 GAP**；本阶段只记录进展与关联。
> 红线：GAP-196/197/198/199 等相关缺口继续保持 OPEN；本轮不新增已编号的 GAP（如需新增，须独立审核后由统一编号流程处理，本文件仅列出"待登记候选"）。

## 1. 相关 GAP 进展表（全部 OPEN）

| GAP | 主题 | 本轮进展（Stage33 设计） | 未满足的关闭条件 | 状态 |
|---|---|---|---|---|
| GAP-196 | 冰川/海岸缺模型与真实数据对照 | 完成 ERO-05 的科学基线、A/B/C 路线、推荐最小基准与解析对照设计（Bueler S-02、Glimmer/独立模型协议）；未实现求解器、未做账本实测、未做真实数据对照 | ERO-05 完成简化教学基准（冰体积/侵蚀/沉积账本、解析或文献对比、边界/参数敏感性）+ 独立审核；海岸 ERO-06 亦未完成 | **OPEN** |
| GAP-197 | 三维表现缺统一数据契约/剖面/跨引擎对照 | 定义独立数据契约（场/序列/账本/元数据/显示缩放分离）、视觉方案与"真实输出 vs 纯视觉表达"标注规则 | ERO-07 实现 schema + Blender/Three.js 同源对照 + 剖面/账本/截图 + Remotion 时间轴，独立审核 | **OPEN** |
| GAP-198 | 参数缺标定区间/台账/敏感性 | 建立 Stage33 参数台账字段口径（数值/单位/来源/适用/标定/不确定性/真实性），默认教学值均已标"未标定" | 可追溯标定区间、系统敏感性数据库、参数来源逐项核实；独立审核 | **OPEN** |
| GAP-199 | 工具许可证/版本/环境集成未验证 | 文档级核实 iSOSIA=GPL-3.0、goSPL=GPL-3.0-or-later、Glimmer/CISM=GPL-2.0、Blender=GPL、Three.js=MIT；更正 Stage28"iSOSIA 许可未核实"表述（不改原文件） | 本地安装、版本锁定、数据往返、许可合规审查；未通过者仅参考 | **OPEN** |
| GAP-200 | 真实性分级未嵌入自动验收/无外部科学审阅 | 本轮把 P0/P1/P2 与 PLANNED 状态嵌入契约/验证方案字段 | 后续实验 schema 自动化 + 至少 1 个技术实验独立审核 + 专家审阅 | **OPEN** |
| GAP-214 | 非等距网格 + 多过程耦合守恒/稳定性未验证 | Stage33 契约明确 `dx≠dy`、面积加权、`∮q_i·n dl` 逐边入账；验证 V4/V6/V8 为设计 | 多过程实际耦合、逐单元局部稳定、A1～A7 网格适配对照实测 | **OPEN** |
| GAP-211 | 成熟工具未安装/运行；部分许可待核 | goSPL/Glimmer/iSOSIA 本轮仅文档级核查，未安装/运行 | 可复现环境运行最小算例、核实许可与版本差异 | **OPEN** |
| GAP-192 | 非等距 dx≠dy 算法未验证 | Stage33 复用显式 dx/dy 口径，不回退 `cell_size` | 非等距通量/账本实测对照 | **OPEN** |

## 2. Stage33 新发现的能力缺口（候选，未编号，保持 OPEN 语义）

| 候选描述 | 类别 | 关联 | 说明 |
|---|---|---|---|
| 冰川侵蚀经验参数化无普适公式，`K_g,p_e` 跨 3–4 数量级且未标定 | 参数/物理 | GAP-198、GAP-196 | 只做量级/符号/非负验证，不宣称预测 |
| SIA 不适用快速流/陡坡/冰缘奇异；本阶段只有降阶教学模型 | 物理边界 | GAP-196 | 不宣称高阶冰流；高阶模型（iSOSIA 等）未在本项目验证 |
| 高度场单值面无法表达冰斗倒悬后壁/洞穴/冰崖崩解 | 表达/几何 | GAP-197 | 需额外网格层或明确限制 |
| 冰流（年）与侵蚀/谷地成形（10³–10⁶ 年）多尺度耦合误差未定 | 数值/尺度 | GAP-214、GAP-196 | 时间加速比/子循环误差需实测 |
| 冰碛沉积只有概念账本，无定量搬运/粒径规则 | 沉积/物理 | GAP-198 | 不给未经验证的定量公式 |
| iSOSIA/GOSPL/Glimmer 未安装，2nd-order SIA 与 EISMINT 对照仅设计 | 工具/环境 | GAP-199/211 | 工具存在 ≠ 已验证 |

> 上述候选**不在本轮分配 GAP 编号**；如需正式登记，由独立审核后统一编号流程处理。

## 3. 保护核对

- 未关闭、合并、重编号 GAP-196/197/198/199/200/211/214/192 或任何历史 GAP。
- 未修改 `experiments/TerrainFoundation03/STAGE28_GAP.md`、`00_Overview/GAPS.md`。
- 未修改 Stage26～32 归档文件与 `main`。
- 本轮新增 GAP 进展仅在本文件（`STAGE33_GAP.md`）记录。

## 4. 实现阶段进展追加（TASK-STAGE33-02）

本轮完成核心求解器与 M1–M5 教学模块（`STAGE33_IMPLEMENTATION.md`、`STAGE33_TEST_REPORT.md`），当时的 16/16 验证 PASS（**FIX-02 前状态**；FIX-02 后为 20 PASS / 1 NOT_RUN，见 §5；FIX-03 后为 26 PASS / 1 NOT_RUN，见 §6），但仍为 **P2 教学近似、未标定、未做物理验证**。以下为相关 GAP 的实现阶段进展（均保持 OPEN，不关闭/合并/重编号）：

| GAP | 实现阶段进展 | 仍未满足（保持 OPEN） |
|---|---|---|
| GAP-196 | 实现 1D SIA/Glen + SMB + 滑动 + 侵蚀 + 概念沉积账，四账本闭合实测；V1–V12 通过 | 未做真实冰川数据对照；Bueler/EISMINT 完整相似解未运行；独立科学审核未过 |
| GAP-197 | 数据契约字段在导出中实现（场/速度/通量/账本/元数据）；显示缩放与真实米制分离字段保留 | 未实现 Blender/Three.js 同源对照、剖面/账本/截图、Remotion 时间轴 |
| GAP-198 | 参数台账元数据（数值/单位/来源/标定=false/范围/不确定性/P2）写入导出 `param_metadata` | 未标定区间、无系统敏感性数据库；全部教学值未标定 |
| GAP-199/211 | 本轮零外部依赖（仅 Node 内置），未安装 iSOSIA/GOSPL/Glimmer，未复制其代码 | 工具未安装/运行/版本锁定；许可合规审查未做 |
| GAP-200 | 测试状态 REAL 执行记录（PASS/FAIL 真实值）；truth_label=P2 贯穿代码/导出/报告 | 无自动 schema 嵌入验收、无外部专家审阅 |
| GAP-214 | 1D 等距守恒验证 V4/V6/V8 实测通过；2D 仅方向函数 | 非等距 dx≠dy、多过程实际耦合守恒/稳定性未实测 |
| GAP-192 | 1D 求解器显式 dx（不回退 cell_size） | 非等距 dx≠dy 通量/账本实测对照未做 |

实现阶段新观察（候选，不分配编号）：
- 完整 2D SIA 求解器未实现（本轮仅 1D + 独立 2D 方向函数）——属任务范围界定，非缺陷。
- `V12` 在 FIX-01 阶段曾用平坦冰面静止解析解；FIX-02 已恢复原始定义并标记 NOT_RUN，静止解独立为 ANALYTIC-STEADY（见 §5；FIX-03 维持该状态）。
- 概念沉积账无定量搬运/粒径规则（沿用 §2 候选）。

## 5. FIX-02 修正进展追加（TASK-STAGE33-02-FIX-02）

完成修正 A–E：A1 非整除终止时间精确；A2 动态稳定性（Glen+滑动有效扩散上限、逐子步重算、自适应子步、不可行组合明确拒绝）；B 侵蚀 stride 四账本互核（stride=1/2/4 相对差 1.39e-7）；C V8 动态收敛（统一初值三组细化，L2 误差单调下降、经验自收敛指标 4.22，非理论阶）；D V12 恢复原始定义（Bueler 2005/Glimmer-CISM）并标 **NOT_RUN**，静止解析解独立为 ANALYTIC-STEADY；E 时间序列逐帧账本一致、末帧=总账、禁止复制最终账本。全量 21 项：**20 PASS / 0 FAIL / 1 NOT_RUN**。仍为 **P2 教学近似、未标定、未做物理验证**。

| GAP | FIX-02 进展 | 仍未满足（保持 OPEN） |
|---|---|---|
| GAP-196 | 动态收敛实测（V8 经验自收敛指标 4.22，非理论阶）、Bueler/Glimmer 对照协议已写入测试报告 §6；V12 明确 NOT_RUN，不再以静止解冒充 | Bueler 相似解/独立模型未运行；真实冰川数据对照与独立科学审核未完成 |
| GAP-197 | 时间序列快照新增逐帧账本/诊断字段（`ledgers.*`/`diagnostics.*`），便于 Blender/Three.js 按时间读取；显示缩放仍与真实米制分离 | Blender/Three.js 同源对照、剖面/账本/截图、Remotion 时间轴未做 |
| GAP-198 | 全部教学参数仍标 `calibrated=false`；新增 `max_substeps_per_step`/`ero_stride` 数值策略字段（非物理标定） | 无标定区间、无敏感性数据库；物理参数全部未标定 |
| GAP-199/211 | 仍零外部依赖，未安装 iSOSIA/GOSPL/Glimmer；V12 独立模型路线明确 NOT_RUN | 工具未安装/运行/版本锁定；许可合规审查未做 |
| GAP-200 | 测试状态引入 `NOT_RUN` 且不计入 PASS，真实性声明贯穿代码/导出/报告 | 无自动 schema 验收、无外部专家审阅 |
| GAP-214 | 稳定性上限纳入滑动通量并逐子步重算；B-STRIDE/E-SNAPSHOT 验证耦合账本一致 | 非等距 dx≠dy、多过程逐单元局部稳定性实测未做 |
| GAP-192 | 1D 显式 dx 口径保持 | 非等距 dx≠dy 通量/账本实测对照未做 |

FIX-02 新观察（候选，不分配编号）：
- 逐子步稳定性上限对滑动系数敏感：高 `sliding_C` 可致子步数上千，已设 `max_substeps_per_step` 上限并明确拒绝；教学使用时需记录该策略。
- `A=0`（关闭变形）+ 滑动开启时稳定性上限由滑动贡献；此前仅算 Glen 会误判为无限稳定。
- 静止解析解（ANALYTIC-STEADY）与 V12 原始定义已分离，避免"以简单基准冒充文献对照"。

## 6. FIX-03 修正进展追加（TASK-STAGE33-02-FIX-03）

完成 A–E：A 重新推导非线性通量稳定性——Glen 切线 `n·D_sec`、滑动切线 `p_s·D_sec`，弃用割线口径，改为**离散通量 Jacobian 行和** `dt ≤ safety·2/R_max`（经验性保守界限，**非无条件稳定证明**）；B 收紧指数范围 `glen_n∈[1,4]`、`sliding_p_s∈[1,4]`、`sliding_q_s∈[0,2]`（`p_s<1` 坡度趋零导数奇异，配置拒绝）；C 新增 6 组独立稳定性验证（仅 Glen/仅滑动/耦合/高坡高厚不同 dx/近零坡度/拒绝路径），自行前向差分 Jacobian 估计界限，不复用求解器返回值；D V8 的 4.22 改标为**三组网格经验自收敛指标**，说明最细网格自身有误差、仅作参考，不宣称理论收敛阶；E 全量回归 27 项：**26 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 保持 NOT_RUN）。仍为 **P2 教学近似、未标定、未做物理验证**。

| GAP | FIX-03 进展 | 仍未满足（保持 OPEN） |
|---|---|---|
| GAP-196 | V8 经验自收敛指标 4.22 与参考局限已明确；Bueler/Glimmer 协议仍写入测试报告 §6 | Bueler 相似解/独立模型未运行；真实冰川数据对照与独立科学审核未完成 |
| GAP-198 | 指数支持范围写入参数元数据与数据契约；仍全部 `calibrated=false` | 无标定区间、无敏感性数据库 |
| GAP-200 | 新增 6 组真实独立稳定性测试；27 项真实日志、NOT_RUN 不计 PASS | 无自动 schema 验收、无外部专家审阅 |
| GAP-214 | 稳定性口径改为切线/Jacobian 行和；叠加通量行和保守性经 FIX03-COUPLED 实测 | 非等距 dx≠dy、多过程逐单元局部稳定性与严格全局谱分析未做 |
| GAP-192 | 1D 显式 dx、三组 dx 敏感性实测（上限随 dx 扩散型增长） | 非等距 dx≠dy 通量/账本实测对照未做 |

FIX-03 新观察（候选，不分配编号）：
- 割线口径在 n=3/p_s=3 时低估稳定性约束 3 倍（实测切线/割线比精确为 3.00）；所有基于割线的旧上限仅留诊断，不得作为步长依据。
- `p_s<1` 在近零坡度时切线发散，配置层拒绝优于运行时 NaN/Inf。
- 倾斜基底上峰值冰厚上升是真实堆积，不是数值振荡；稳定性测试改用"单步跳变 > 50% 初始峰值"作为爆炸诊断。

## 7. FIX-04 修正进展追加（TASK-STAGE33-02-FIX-04）

完成 A–F，在 FIX-03 基础上修正数值稳定性最终缺口，**不推倒 M1–M5**、专用分支 `learning/terrain-foundation-08-fix04`（基线 `65acd955`）：
- **A 完整依赖范围**：重新推导离散通量链——Glen 面通量依赖 `H[j-1],H[j]` ⇒ `F_i` 三对角（半径 1）；**滑动链** `slopeCenter1D→slidingAtCenter→qSlideFaceFromCenters→F_i` ⇒ `F_i` 依赖 `H[i-2..i+2]`（**五点，半径 2**）。FIX-03 只扰动 `i±1` 漏掉 `i±2`，系统性低估行和、高估上限。改为 `fullJacobian` 扰动所有状态变量；`grid.applyBoundaryFlux` 统一 closed/flux/open 边界，求解器推进与稳定性估计共用，修复 FIX-03 估计端固定置零边界面与 open/flux 实际推进不一致。
- **B 判据审查**：`J=∂F/∂H` 非对称、不能保证实谱；Gershgorin 仅给模上界，`dt≤2/R` 因复特征值可能/min 分支/有效压力截断**非严格充分条件**。明确定位为**经验性保守步长控制策略**（非"已证明稳定"、非"无条件稳定"），由独立完整 Jacobian 与时间步扫描界定适用范围。
- **C 独立完整测试**：`tests/fix04_jacobian.mjs`（6 组）自行组装通量散度、自行扰动全部状态，核对 i±2 非零（贡献占该行约 43.6%）/i±3 零、与生产行和一致(<1%)、开边界边界行全零、不同 dx 结构不变、冰缘/近零坡/有效压力近下限有限性、非法参数与子步拒绝。
- **D 时间步扫描**：`tests/fix04_timestep_scan.mjs` 固定步长绕过自适应，三场景×5 比例 (0.25~2.0×上限) 对比 0.05×上限参考解；**步长减小时 L2 下降、步长增大时 L2 增大**（日志数字见实现说明 §3.8.3），2×上限仍稳（峰值误差 <1.6e-4）、无 NaN/负厚；负向对照证明远超上限固定步长失稳、生产自适应子步避免之。
| GAP | FIX-04 进展 | 仍未满足（保持 OPEN） |
|---|---|---|
| GAP-196 | 稳定性界限基于完整 Jacobian（含滑动 i±2）并经时间步扫描实证；仍为经验性保守策略 | Bueler/Glimmer 独立对照（V12）仍 NOT_RUN；未做真实冰川数据对照；判定 ERO-05 达标需审核 |
| GAP-199 | 判据数学边界明确写入实现说明 §3.8：非严格充分、非无条件稳定 | 严格全局谱分析/形式化稳定证明仍未完成 |
FIX-04 当时的全量回归为 35 项：**34 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 保持 NOT_RUN，V8 仍为经验自收敛指标 4.22）；FIX-05 最终状态见 §8。仍为 **P2 教学近似、未标定、未做物理验证**。所有历史 GAP 保持 OPEN，无新增编号。

## 8. FIX-05 修正进展追加（TASK-STAGE33-02-FIX-05）

完成 A–E 最终核验，在 FIX-04 基线上收尾，**不推倒 M1–M5**、专用分支 `learning/terrain-foundation-08-fix05`（基线 `7fd2609`）：
- **A/B 文档与契约一致性**：统一滑动 i±2 贡献为 **约 43.6%**（日志 `0.43556058535458014`）、三场景扫描上限与 L2 数字直取 `outputs/test_log.json`、明确"步长增大 L2 增大/步长减小 L2 下降"、统一 FIX-04 完整 Jacobian/支撑半径/经验性步长策略命名；经验性策略不写成严格稳定性证明。数据契约区分设计/已实现/未验证字段，V8 仍为经验自收敛指标 4.22、V12 保持 NOT_RUN、P2 不变。
- **C 边界行为直接测试**：新增 `tests/fix05_boundary.mjs`，直接断言 closed/flux/open 面通量、左右边界分别测试、非法/缺失配置拒绝、内部面不变；现有 `applyBoundaryFlux` 已满足，未做无意义生产改动。
- **D SMB 显式源项（FIX-06 已更正数学解释）**：`SMB=β(bed+H−ELA)` 以旧 H 计算 ⇒ 对角导数 β；稳定性行和改为 `R_max=max(Σ|J_flux|+|β|)`，新增 `1/β` 上限（FIX-06 更正为保守时间分辨率上限 `source_dt_cap`，非防反号/防振荡）；配置校验 β/ELA/类型有限合法；三档 beta（1e-6/1e-4/1e-2）实测非负有限、账本闭合、细步长误差更小。无需把 SMB 当"普通源项"排除，适用条件限定为 β 有限非负、子步内 bed 固定、basal_melt 与 H 无关、夹零仅诊断。
- **E 当时最终回归**：39 项 = **38 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 保持 NOT_RUN）；两个示例确定性双跑一致（m1 SHA 不变，full SHA 因 β 源项进入稳定性变化）；真实日志已写入 `outputs/test_log.json` / `outputs/test_summary.md`。FIX-06 最终状态见 §9。

| GAP | FIX-05 进展 | 仍未满足（保持 OPEN） |
|---|---|---|
| GAP-196 | 稳定性文档与日志一致；SMB 显式源项范围已核验；仍为经验性保守策略 | Bueler/Glimmer 独立对照（V12）NOT_RUN；真实冰川数据对照与独立科学审核未完成 |
| GAP-198 | SMB β 配置校验与源项粒度说明写入配置/契约；全部教学参数仍 `calibrated=false` | 无标定区间、无敏感性数据库 |
| GAP-200 | 新增 4 组 FIX-05 真实断言，NOT_RUN 不计 PASS；边界直接测试不再仅靠同口径对照 | 无自动 schema 验收、无外部专家审阅 |
| GAP-214 | 边界闭/固定/开放行为直接验证；SMB 源项步长依赖三档实测 | 非等距 dx≠dy、严格全局谱分析未完成 |
| GAP-192 | 1D 显式 dx 口径保持 | 非等距 dx≠dy 通量/账本实测对照未做 |

FIX-05 新观察（候选，不分配编号）：
- SMB 是显式对角反馈源；仅用通量 Jacobian 会在 A=0 且滑动关闭时给出 `Infinity` 上限，必须把 β 纳入 `R_max` 并叠加 `source_dt_cap=1/β`。
- `stability_safety=0.2` 下源项单独作用实际步长 `≤0.4/β`，但这是经验保守策略，不是无条件稳定保证；β>0 时放大因子 `1+βdt>1` 是正反馈增长，FIX-06 已删除"防反号/防振荡"表述。
- full 示例 SHA 改变源于稳定性字段/浮点累计路径变化，不代表物理公式或账本新增误差。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 9. FIX-06 修正进展追加（TASK-STAGE33-02-FIX-06）

专用分支 `learning/terrain-foundation-08-fix06`，基线 `ad88979`；不重做 M1–M5，仅收尾 SMB 契约与数学口径：

- **A 符号契约**：β 有限非负（0 合法、负数/NaN/Inf 拒绝），constant SMB 与模块关闭时导数为 0；配置校验不再因模块关闭跳过负 β 检查。代码/契约/实现说明/GAP/测试报告同步。
- **B 数学口径更正**：显式更新扰动放大因子 `g=1+β·dt`；β>0 时为正反馈增长，删除"防反号/防振荡"错误解释。`R_max=max_i(Σ_j|J_flux,ij|+|β|)`，`dt_sub=min(remaining, safety·2/R_max, source_dt_cap)`，`source_dt_cap=1/β`（β=0 为 Infinity）。
- **C 冗余性对照**：默认 `safety=0.2` 时行和上限 `0.4/β=400s` < 源项上限 `1/β=1000s`，实测最大子步 400s / 10 子步；`safety=0.9` 时行和上限 1800s > 源项上限 1000s，实测最大子步 1000s / 4 子步。保留源项上限，理由是高 safety 配置下确实生效。
- **D 独立测试**：新增 `tests/fix06_smb_contract.mjs`（3 组：契约 16 项、冗余性 9 项、梯度 18 项），β=0/负/非有限、数值导数、constant/关闭模块、|β| 行和、safety 对照、三档梯度有限非负/账本闭合/细步误差更小/首步放大因子 `1+βdt` 全 PASS。
- **E/F 最终回归**：42 项 = **41 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 保持 NOT_RUN）；示例双跑 SHA 一致（M1 `8b4a22ac…`、full `60d0b00f…`）；冰/侵蚀/碎屑账本残差分别 `-1.75e-10` / `4.44e-15` / `0` m³。

| GAP | FIX-06 进展 | 仍未满足（保持 OPEN） |
|---|---|---|
| GAP-196 | 经验性步长策略数字与文档再次统一；数学解释更正为正反馈口径 | 严格全局谱分析、V12 Bueler/Glimmer 对照 NOT_RUN |
| GAP-198 | β 有限非负契约与 constant/关闭模块导数写入配置/契约/测试 | 参数标定、真实冰川数据同化仍缺失 |
| GAP-200 | 新增 3 组 FIX-06 真实断言，NOT_RUN 不计 PASS | 自动 schema 验收、外部专家审阅仍缺失 |
| GAP-214 | 边界/源项 stepsize 依赖均已实测；源项上限冗余性高 safety 对照完成 | 非等距 dx≠dy、严格全局稳定证明未完成 |

FIX-06 候选观察（不分配编号）：source_dt_cap 在默认 safety 下冗余但在高 safety 下生效；正反馈增长不能被误报为数值振荡；放大因子 `1+βdt` 的离散解析解可用于时间分辨率核验，但不构成稳定性定理。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 11. TASK-STAGE33-03 进展（V12 拆分 + M6 动态可视化）

分支 `learning/terrain-foundation-08-v12-m6-01`，基线 `477705e`；不重开 M1–M5、不改历史 GAP 编号、不把表现层原型升级为物理验证。

- **V12 拆分执行**：原始 V12 占位保持 NOT_RUN；`V12-BUELER-1D` 32/32 PASS（Bueler 2005 Result 2、SI 单位、三网格误差、冰缘钉扎误差主导、体积闭合）；`V12-CISM` NOT_RUN（官方仓库 CISM/cism，2.0.x/论文 v2.1，Fortran/CMake/netCDF，未安装未运行；2D 径向解析测试非本 1D 直接对照）。报告见 `STAGE33_V12_BUELER_VALIDATION.md`、`STAGE33_V12_CISM_RESEARCH.md`。
- **M6 数据层**：新增 `stage33-visualization-v1` 契约、导出器、60 帧真实演示数据、Blender 导入脚本；5 组数据测试共 29 项 PASS。消融区随冰面演化消失是真实结果，不用末帧 SMB<0 作为伪造判据。
- **M6 场景层**：Three.js r160.1 本地 vendored；真实数据驱动播放/时间轴/倍速/通道/相机；20/20 浏览器烟测 PASS；生成 3 张帧截图、画布非空证据与 30 帧帧步进 MP4。MP4 明确为真实帧合成，非实时录屏、非成片。
- **全量回归（该轮历史值）**：49 项 = 47 PASS / 0 FAIL / 0 PARTIAL / 2 NOT_RUN。两项 NOT_RUN 为原始 V12 占位与 V12-CISM，均不计入 PASS；FIX-01/02 后最新值见 §12/§13。

| GAP | 本轮进展 | 仍未满足（保持 OPEN） |
|---|---|---|
| GAP-196 | Bueler 解析相似解独立实现并 PASS，误差/单位/三网格/冰缘局限全部量化 | CISM 独立模型未运行；真实冰川数据未对照；冰缘钉扎格式限制仍未消除 |
| GAP-198 | M6 保留真实物理单位与 P2 标签；显示夸张/归一化与物理值分离并写入契约 | 参数标定、真实冰川同化仍缺失 |
| GAP-200 | M6 五组 29 项 + 浏览器 20 项断言；NOT_RUN 不计 PASS；FIX-01 补齐本地 Schema 真实验证器与负向测试 | 外部专家审阅、Blender 实渲染仍缺失 |
| GAP-214 | 未改动边界/稳定性口径；Bueler 对照暴露冰缘一阶格式误差 | 非等距 dx≠dy、严格全局稳定证明未完成 |
| GAP-208 | 新增 M6 可视化字段契约与 Blender 数据接口，明确插值帧不得作物理证据 | 影视级镜头/材质/灯光/成片 QC 未做；跨引擎像素对照未做 |

新增候选观察（不分配编号）：

- Bueler 相似解的数值冰缘受 `min(H_left,H_right)` 面通量钉扎，无法越过初始有冰区最外格点；全剖面误差由冰缘主导，内侧误差随 dx 单调下降。不得删除冰缘误差来“美化”结果。
- `h1` 的单位是 `m·s^γ`，年制 h1 必须显式换算 SI；否则相似解量级错误。
- 三维场景的相机取景必须按真实网格跨度自动计算；默认小半径相机会让米制冰体离开画面，属于表现层缺陷，不得通过修改物理场修复。
- 侵蚀柱/沉积柱高度按本帧最大值归一化仅为可见性显示；原始 `delta_z_b`/`V_deposit` 保留在 JSON 与 `userData`，不得据此反推真实深度或厚度。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 12. TASK-STAGE33-03-FIX-01 进展（M6 接口定点修复）

分支 `learning/terrain-foundation-08-v12-m6-fix01`；审核基线 `9591f06`；不改 M1–M5 求解器、V12 数值结果与历史 GAP 编号。

| 审核问题 | 修复结果 | 仍未满足（保持 OPEN） |
|---|---|---|
| Schema `layout` 缺 scalar/categories、truth 不全、只查版本字符串 | `layout` 四值、`truth` 三值；新增 `stage33-jsonschema-lite-v1` 按 schema 解释执行；正负向测试覆盖 | 未接入外部 Ajv 等第三方验证器；本方案为锁定本地子集 |
| 缺失诊断静默补零 | 模块开启时缺字段/错长度/NaN/Inf 全拒绝；模块关闭才允许 `contract-zero:*`，逐帧 `channel_sources` 可查 | 无真实求解器模块关闭样例，测试用合法合成夹具验证契约 |
| M6 覆盖不足 | 新增 Schema/Missing/Time 三组负向测试 + Blender 静态/数据两组；全量 55 项 = 52 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN | 外部独立审核未完成 |
| Blender 只更新基底单排、元数据只留末帧 | 基底两排/冰体四排逐帧更新、拓扑检查、逐帧元数据、显式 FPS 映射 | Blender 本体未安装，实际导入 NOT_RUN；实渲染/跨引擎对照未做 |
| INDEX 状态冲突 | 消除“Stage33 尚未启动”与 §53“开发中”冲突；统一为开发完成等待独立审核 | Stage33 未归档，等待独立审核 |

新增候选观察（不分配编号）：

- `delta_z_b` 定义必须以 `grid.initial_bed_elevation_m` 为基准；旧文档写 `z_b[0]` 易被误读为当前帧首格，FIX-01 已更正。
- Blender 1 BU=1 m 与 `fps_base=30×frame_duration_s` 必须显式写入场景；默认 FPS 会隐式改变展示时间关系。
- 可视化载荷 SHA 变化来自新增来源/初始基底字段，不是物理场变化；不得据此声称模型结果改变。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 13. TASK-STAGE33-03-FIX-02 进展（双端校验闭环）

分支 `learning/terrain-foundation-08-v12-m6-fix02`；审核基线 `c57909f`；不改 M1–M5 求解器、V12 数值结果与历史 GAP 编号。

| 审核问题 | 修复结果 | 仍未满足（保持 OPEN） |
|---|---|---|
| Blender Python 端可能漏过 NaN/Infinity/字符串/布尔值 | 全通道有限数值与类型检查；负冰厚/负账本/布局/几何不变量拒绝；错误结构化且不崩溃 | 外部专家审阅与独立实现交叉验证未完成 |
| Python 端未独立执行时间/来源/插值/零值契约 | 逐帧时间映射、source_step、frame_index、唯一末帧、来源枚举、零值契约、插值显示标记全部独立校验 | Blender 本体未安装，实际导入 NOT_RUN |
| JS 端通道身份两处定义可能漂移 | 新增唯一身份源 `CHANNEL_IDENTITY.json`；Schema 语义关键字真实执行；通道唯一/身份/来源锁定 | 仍为本地锁定验证器，不接入外部第三方 validator |
| 双端无同一组样本交叉验证 | 6 类共享 fixture + 21 类逐项非法 + 3 组正向，两端判断一致、错误类别可对应 | 共享样本不替代真实冰川数据与独立科学审核 |

全量回归：**58 项 = 55 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。三项 NOT_RUN 为原始 V12 占位、V12-CISM、Blender 实际导入，均不计入 PASS。新增候选观察（不分配编号）：

- 任何新增通道必须同步更新 `CHANNEL_IDENTITY.json`、Schema 语义约束与两端校验；不得只在 exporter 内新增。
- 非有限 JSON 样本用哨兵表达，双端必须拒绝；不能用 `JSON.parse` 成功冒充有限数值通过。
- 模块关闭的合法零值必须同时满足来源标签、模块开关与数值全零三项条件。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 14. TASK-STAGE33-03-FIX-03-FINAL 进展（双端验证器最终加固）

分支 `learning/terrain-foundation-08-v12-m6-fix03-final`；基线 `c12f065d`；不改 M1–M5 求解器、V12 数值结果、main 与 Stage26–32 归档成果，不关闭/合并/重编号历史 GAP。

| 审核问题 | 修复结果 | 仍未满足（保持 OPEN） |
|---|---|---|
| Python 畸形结构输入可能抛未处理异常 | 通道名非空字符串/唯一身份防御；帧、channels、channel_sources、grid、modules、time_scale、末帧全路径 guard；输入错误结构化；32 类畸形/类型边界双端拒绝且 Python 无崩溃 | 第三方 JSON Schema validator 与外部专家审阅未完成；Blender 本体未安装 |
| 来源策略未逐通道绑定 | `CHANNEL_IDENTITY.json` 为 13 通道逐一定义 `allowed_source_policies`；JS/Python/Schema 均从唯一身份文件读取；`z_ELA` 等通道冒用他通道契约被双端拒绝 | 新增通道仍需同步更新唯一身份源；不替代真实来源审计 |
| 时间元数据完整性不足 | 六项元数据强制存在/类型/有限；映射关系与逐帧索引/布尔类型统一容差校验；新增缺失 t_start/t_end、非法 duration/acceleration 负向 fixture | 真实物理时间来源仍为求解器快照，不做外部观测对照 |
| 新增边界样本缺少共享证据 | 真实载荷复制生成 13 类新负向 fixture（原 6 类保留）；19 类 fixture + 21 类原负向 + 32 类畸形边界 + 3 组正向双端一致 | 共享样本不替代真实冰川数据与独立科学审核 |

全量回归：**61 项 = 58 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。三项 NOT_RUN 为原始 V12 占位、V12-CISM、Blender 实际导入，均不计入 PASS。V12-BUELER-1D 仍单独 PASS（32 项），不代表原始 V12 整体 PASS。新增候选观察（不分配编号）：

- 逐通道来源策略必须在唯一身份文件维护；Schema `x-semantic` 只接受该文件登记的版本。
- `bool` 在 Python/JS 中均不得充当整数、浮点或物理量；JSON 中 `true/false` 必须显式拒绝。
- 文件读取/JSON 解码错误返回 `INPUT_ERROR`，不能与物理校验 `ok=true` 混淆。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 15. TASK-STAGE33-03-FIX-04-FINAL 进展（Python/Schema 契约一致性与布局唯一源）

分支 `learning/terrain-foundation-08-v12-m6-fix04-final`；基线 `569e25e4`；不改 M1–M5 求解器、V12 数值结果、main 与 Stage26–32 归档成果，不关闭/合并/重编号历史 GAP。

| 审核问题 | 修复结果 | 仍未满足（保持 OPEN） |
|---|---|---|
| Python 与 Schema 必需字段/类型/范围/额外字段不一致 | Python `validate_payload()` 逐项对齐 Schema 全部实际规则；补齐 physical_time（含 dt_ice/dt_ero）、time_scale（interpretation/vertical_exaggeration）与各对象必需字段/额外字段；6 类 metadata 负向 fixture 双端一致 | 不实现通用 JSON Schema 引擎；第三方 validator 与外部审阅未完成 |
| 超大整数致 `math.isfinite()` OverflowError | `_finite()` 排除 bool/NaN/±Infinity/非数字并捕获 OverflowError/TypeError/ValueError；完整载荷（含嵌套数组）超大整数结构化拒绝、Python 无崩溃 | 极端数值仅做契约层拒绝，不做物理可行性判断 |
| 通道布局重复硬编码 | `CHANNEL_IDENTITY.json` 新增 `layout_contract` 与逐通道 layout/minimum；JS/Python 均从身份文件派生 cell/face/scalar/categories；`V_ice` 为 Schema 独立字段；错误布局/长度/V_deposit 类别双端拒绝 | 新增通道仍需同步唯一身份源；不替代真实来源审计 |

全量回归：**63 项 = 60 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。三项 NOT_RUN 为原始 V12 占位、V12-CISM、Blender 实际导入，均不计入 PASS。V12-BUELER-1D 仍单独 PASS（32 项），不代表原始 V12 整体 PASS。共享 fixture 达 31 类，数值边界 9 类 + 布局/来源边界 7 类双端一致。新增候选观察（不分配编号）：

- Python 与 JSON Schema 的必需字段/范围/额外字段规则必须逐项对齐；缺失字段不得因“存在才比较”被 schema 聚合异常掩盖。
- 超大整数在 int→float 转换时抛 OverflowError，必须在数值入口显式收敛，不能依赖 `math.isfinite()`。
- cell/face/scalar/categories 布局只由唯一身份文件派生；`V_ice` 等非 13 通道字段按 Schema 独立定义处理。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 16. TASK-STAGE33-03-FIX-05-FINAL 进展（整数字段 JS/Python 数值边界一致性）

分支 `learning/terrain-foundation-08-v12-m6-fix05-final`；基线 `2317cf3a`；仅修复整数类型边界，不改 M1–M5 核心方程、V12 数值结果、main 与 Stage26–32 归档成果，不关闭/合并/重编号历史 GAP。

| 审核问题 | 修复结果 | 仍未满足（保持 OPEN） |
|---|---|---|
| Python `_check_int()` 缺有限数值范围检查，可能接受 JS 无法有限表示的超大整数，造成双端判断不一致 | `_check_int()` 增加 `_finite(value)` 约束：拒 bool/低于下限/无法表示为有限 JS Number 的整数；覆盖 grid.n、frame_count、frame_index、source_step；不引入 2^53 安全整数限制，`_finite()` 职责不变 | 仅封闭契约层整数字段边界，不宣称物理验证能力升级；独立审核未完成 |

新增 4 类共享负向 fixture：`oversized_source_step`、`oversized_source_step_sequence`、`oversized_frame_index`、`oversized_grid_n`，共 35 组；双端一致拒绝、Python 无 `PYTHON_ENTRY`。新增 `M6-DUAL-FIX05-INTEGER` 套件 15 项 PASS。全量回归：**64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**。三项 NOT_RUN 为原始 V12 占位、V12-CISM、Blender 实际导入，均不计入 PASS。V12-BUELER-1D 仍单独 PASS（32 项），不代表原始 V12 整体 PASS。防回退核验：`CHANNEL_IDENTITY.json` 仍为 13 通道身份/来源/布局唯一源；两端无 CELL/FACE/SCALAR 硬编码；`V_ice` 仍为 Schema 独立字段。新增候选观察（不分配编号）：

- 任意精度 `int` 与 JS 有限 Number 的整数语义必须显式对齐，JSON.parse 超大整数变为 `Infinity`，Python 若不检查会误接受。
- 整数边界修复不得通过放宽 number 字段的 `_finite()` 实现；两类职责须分离。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33。

## 16b. TASK-STAGE33-04 进展（整体最终验收准备与证据审计）

分支 `learning/terrain-foundation-08-final-acceptance-prep`，基线 `905cfc2ca30657ccadf21e08e713b97f02127d93`；本轮为审计/整理轮，不新增物理模块、不扩展 M6 校验器、不关闭/重编号 GAP、不归档。

- 全量盘点：从 `README.md`、`00_Overview/INDEX.md` §53、`00_Overview/AGENT_USAGE.md` §7 进入，核对研究设计、M1–M5 源码入口、V1–V12 验证、M6 数据管线/可视化/Blender 接口的全部实际文件与证据。
- 统一验收矩阵：`STAGE33_FINAL_ACCEPTANCE_MATRIX.md`（12 部分，区分代码存在/静态检查/自动化测试/独立数值验证/实际软件环境验证/真实数据验证六层证据）。
- 开放项分类：`STAGE33_FINAL_OPEN_ITEMS.md`（BLOCKER/NON_BLOCKING/FUTURE_LEARNING）；当前无 BLOCKER。
- 本轮真实复跑：`node tests/run_all.mjs` 等 5 入口，64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN，时间戳 `2026-12-19T08:24:41.015Z`；M6 载荷 SHA `dd1a32a9…` 一致；三项 NOT_RUN 如实保留。
- 文档一致性修订：`STAGE33_M6_VISUALIZATION.md` §5.1/§6 的 FIX-02 旧回归口径（5组29项/58项55PASS）同步为 FIX-05（9组/64项61PASS）；`STAGE33_TEST_REPORT.md` §11 追加本轮执行记录。
- 章节号说明：§9 跳至 §11（缺 §10）为章节编号跳过，非 GAP 编号，按不重编号原则披露不修补。

所有历史 GAP 保持 OPEN，无关闭/合并/重编号；未标记 `PHYSICS_VALIDATED`，未启动 Stage34，未归档 Stage33；最终建议见 `STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`（READY_WITH_DISCLOSED_LIMITATIONS，非归档批准）。

## 17. 关联

- 科学/算法：`STAGE33_THEORY.md`、`STAGE33_ALGORITHMS.md`
- 设计/数据/验证：`STAGE33_MODEL_DESIGN.md`、`STAGE33_DATA_CONTRACT.md`、`STAGE33_VALIDATION_PLAN.md`、`STAGE33_VISUALIZATION_DATA_CONTRACT.md`
- 工具/文献：`STAGE33_TOOLS.md`、`STAGE33_REFERENCES.md`
- V12：`STAGE33_V12_BUELER_VALIDATION.md`、`STAGE33_V12_CISM_RESEARCH.md`
- M6：`STAGE33_M6_VISUALIZATION.md`、`STAGE33_FIX01_REPORT.md`、`STAGE33_FIX02_REPORT.md`、`STAGE33_FIX03_REPORT.md`、`STAGE33_FIX04_REPORT.md`、`STAGE33_FIX05_REPORT.md`
- 实现/测试：`STAGE33_IMPLEMENTATION.md`、`STAGE33_TEST_REPORT.md`、`outputs/m6_test_log.json`、`outputs/blender_static_log.json`、`outputs/m6_dual_validation_log.json`
