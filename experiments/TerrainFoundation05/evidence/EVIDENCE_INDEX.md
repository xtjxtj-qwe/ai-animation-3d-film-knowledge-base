# STAGE 30 证据索引（ERO-02 水力侵蚀与河流地貌基础研究）

> 阶段：Stage 30 · ERO-02
> 分支：`learning/terrain-foundation-05`；真实性等级：**R0_RESEARCH**
> 日期：2026-12-17（Asia/Shanghai）
> 性质：本阶段为研究/知识整理阶段，**无算法代码、无侵蚀求解器、无三维资产**；证据为**官方资料核对 + 文档一致性检查**，不代表物理验证。
> 修正记录：第一轮独立审核定点修正 TASK-01～06（内容提交 `27017a7…`）；第二轮独立审核定点修正 TASK-07～09（控制体边界、Stream Power 三定义、Manning 经典关系与阻力闭合区分）。两轮修正均为**文档/公式口径修正与自洽推导**，未新增安装运行或数值验证。
> 正式归档状态：Stage 30 已通过审核并正式归档（审核通过/归档日期 2026-12-17）；审核依据：TASK-11 内容提交 `5807ba899c084c6d168b63b5a3b842c94134cef2`、最新验证证据提交 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`；文档一致性检查 20/20 PASS 仅为结构/表述检查，**不代表物理验证**。

## 1. 证据类型说明

| 类型 | 含义 | 是否物理验证 |
|---|---|---|
| 官方仓库/文档核对 | 访问官方 GitHub README、官方手册、CSDMS 条目、LICENSE 文件 | 否 |
| 静态源码检查 | 静态阅读 Landlab `StreamPowerEroder`、`overland_flow` 组件源码（字段/参数/方程/时间步/网格要求）；**未安装、未运行** | 否（仅代码口径） |
| 学术论文支持（题录/DOI 核对） | 沿用 Stage 28 Crossref 核验、Crossref API 核对或题录级核对；未逐页精读全文 | 否 |
| 实际安装运行 | 安装并运行工具得到输出 | 本阶段**无** |
| 本地数值验证 | 本地求解器/数值实验/守恒测试 | 本阶段**无** |
| 尚未验证 | 仅有设计或推测、未做实验核对（如 Stage 29 非等距网格适配、CAESAR 当前版本能力、CHILD/CAESAR 许可） | 否 |
| 文档一致性检查 | 文件存在、引用/GAP/保护结构、关键单位与公式表述 | 否（仅结构/表述） |

## 2. 文档交付证据

| 文件 | 说明 | 状态 |
|---|---|---|
| `STAGE30_RUNOFF_RESEARCH.md` | TASK-01 径流形成机制 | 完成 |
| `STAGE30_RIVER_GEOMORPHOLOGY.md` | TASK-02 河流侵蚀与河道演化 | 完成 |
| `STAGE30_EROSION_MODELS.md` | TASK-03 侵蚀模型与公式体系 | 完成 |
| `STAGE30_TOOLS_RESEARCH.md` | TASK-04 工具与开源项目调研 | 完成 |
| `STAGE30_3D_VISUALIZATION_DESIGN.md` | TASK-05 三维动画技术路线 | 完成 |
| `STAGE30_TECHNICAL_ASSESSMENT.md` | 模型比较与技术选型 | 完成 |
| `STAGE30_REFERENCES.md` | 学术参考与官方资料 | 完成 |
| `STAGE30_REPORT.md` | 阶段总报告 | 完成 |
| `README.md` | 目录入口 | 完成 |
| `STAGE30_GAP.md` | GAP 记录（GAP-208～214） | 完成 |

## 3. 官方资料核对证据（O-30-xx）

| 编号 | 来源 | 访问日期 | 核验内容 | 链接 |
|---|---|---|---|---|
| O-30-01 | GRASS GIS `r.sim.water` 官方手册 | 2026-12-17 | SIMWE 坡面流、Saint Venant 方程、Manning 闭合、输入/输出（depth m、discharge m³/s）、降雨盈余定义 | https://grass.osgeo.org/grass-stable/manuals/r.sim.water.html |
| O-30-02 | Landlab 仓库 + `StreamPowerEroder` 源码 | 2026-12-17 | MIT、规则/不规则网格、过程组件；SPL \(E=KA^mS^n-sp_{crit}\)、参数、sp_type 推导、无 sediment flux 表述 | https://github.com/landlab/landlab ；https://raw.githubusercontent.com/landlab/landlab/master/src/landlab/components/stream_power/stream_power.py |
| O-30-03 | CSDMS Model download portal（CAESAR-Lisflood） | 2026-12-17 | morphodynamic / LEM，流域与河段侵蚀沉积，小时—数千年，作者 T. Coulthard | https://csdms.colorado.edu/wiki/Model_download_portal |
| O-30-04 | CSDMS Model:CHILD | 2026-12-17 | LEM、TIN、1997 MIT 开发、v2010.07.06 源码、child2vtk | https://csdms.colorado.edu/wiki/Model:CHILD |
| O-30-05 | Badlands 官方仓库 | 2026-12-17 | 长期演化、坡面扩散、SPL/输运容量、泥沙输运沉积、构造、海平面；Python；LGPL-3.0+；v2.3.1 | https://github.com/badlands-model/badlands |
| O-30-06 | FastScape 官方仓库（顶层） | 2026-12-17 | xarray-simlab 组件化 LEM、Python、**顶层 BSD-3-Clause**、v0.1.0；核心依赖 fastscapelib-fortran 为 GPLv3（见 O-30-12） | https://github.com/fastscape-lem/fastscape |
| O-30-07 | WhiteboxTools 官方仓库 | 2026-12-17 | GIS 水文/地形分析后端、Rust、MIT（旧仓库）、**已标记 legacy 迁移 Next Gen** | https://github.com/jblindsay/whitebox-tools |
| O-30-08 | Whitebox Next Gen 官方仓库 | 2026-12-17 | 下一代 Rust GIS、open-core（MIT/Apache + 商业扩展）、700+ 工具、D8/D∞/FD8/Rho8/MD∞、Python/R/QGIS 前端 | https://github.com/jblindsay/whitebox_next_gen |
| O-30-09 | ScienceDirect Topics: RUSLE overview | 2026-12-17 | RUSLE 预测年均坡面面蚀、因子乘积形式 | https://www.sciencedirect.com/topics/earth-and-planetary-sciences/revised-universal-soil-loss-equation |
| O-30-10 | Landlab `overland_flow` 组件源码（静态阅读，master） | 2026-12-17 | `OverlandFlow`（de Almeida 2012 浅水近似：输入 `topographic__elevation`、`surface_water__depth`；输出 `surface_water__discharge`、`water_surface__gradient`；参数 `h_init/alpha/mannings_n/g/theta/rainfall_intensity/steep_slopes`；`mannings_n` 在 `calc_discharge_at_links(..., mannings_at_link, g, dt, ...)` 中作阻力闭合；自适应时间步 `calc_time_step()`）；`OverlandFlowBates`（Bates 2010 惯性近似：参数 `h_init/alpha/mannings_n/g/rainfall_intensity/input_file`；Eq. 11 流量更新分母含 \(g h \Delta t\,n^2|q|/h^{10/3}\) 摩阻项）；`KinwaveImplicitOverlandFlow`（隐式运动波：`(H^{t+1}-H^t)/Δt = Q_in/A - Q_out/A + R`，`q=(1/C_r)H^α S^{1/2}`，`roughness` 默认 0.01、`depth_exp` 默认 1.5（Chezy/Darcy），Manning 需 `depth_exp=5/3`，`α=5/3` Manning 或 `3/2` Chezy，`runoff_rate` mm/hr 源项，内部 `FlowAccumulator`）——用于 TASK-09 三组件阻力参数区分 | https://github.com/landlab/landlab/tree/master/src/landlab/components/overland_flow |
| O-30-11 | FastScape 顶层 `LICENSE` / `pyproject.toml` | 2026-12-17 | 顶层许可 **BSD-3-Clause**（LICENSE Copyright 2018 fastscape-lem；pyproject `license = {text = "BSD-3-Clause"}`）；依赖声明仅列 `xarray-simlab>=0.5.0` 与 `numba`，未显式列 `fastscapelib-fortran`，但源码直接 `import fastscapelib_fortran`（依赖声明与代码依赖不一致的注意点） | https://github.com/fastscape-lem/fastscape/blob/master/LICENSE |
| O-30-12 | `fastscapelib-fortran` `LICENSE` | 2026-12-17 | FastScape 核心依赖（`fastscape/processes/flow.py`、`hillslope.py` 中 `import fastscapelib_fortran`）；**GNU GPL v3**；README 标 maintenance-only（迁移至新仓库） | https://github.com/fastscape-lem/fastscapelib-fortran |
| O-30-13 | `fastscapelib` `LICENSE` | 2026-12-17 | 新一代 fastscapelib（C++/Python）核心库；**GNU GPL v3** | https://github.com/fastscape-lem/fastscapelib |
| O-30-14 | `xarray-simlab` `LICENSE` | 2026-12-17 | FastScape 运行时依赖（`xarray-simlab>=0.5.0`）；**BSD-3-Clause** | https://github.com/xarray-contrib/xarray-simlab |
| O-30-15 | `numba` / `numpy` `LICENSE` | 2026-12-17 | FastScape 运行时依赖（`numba` 列于 pyproject；`numpy` 传递依赖）；`numba` BSD（Anaconda 二条款）、`numpy` BSD-3-Clause | https://github.com/numba/numba ；https://github.com/numpy/numpy |

## 4. 学术参考证据（R-30-xx）

详见 `STAGE30_REFERENCES.md`。核验分级：

- **沿用 Stage 28 Crossref 已核验**：R-30-04、R-30-05、R-30-07、R-30-09、R-30-15。
- **Crossref 题录已核对（2026-12-17）**：R-30-16（CAESAR-Lisflood 论文：Earth Surface Processes and Landforms, 38(15), 1897–1906, 2013，DOI `10.1002/esp.3478`，六位作者全名）。
- **无 DOI、题录交叉核对**：R-30-08、R-30-14。
- **题录级核对（未逐页核对原文）**：R-30-01、R-30-02、R-30-03、R-30-06、R-30-10、R-30-11、R-30-12、R-30-13、R-30-17、R-30-18、R-30-19、R-30-20。
- **许可事实已核对（2026-12-17）**：FastScape 顶层 BSD-3-Clause（O-30-11）；核心依赖 `fastscapelib-fortran` GPL-3.0（O-30-12）；`fastscapelib` GPL-3.0（O-30-13）；运行时依赖 `xarray-simlab` BSD-3-Clause（O-30-14）、`numba`/`numpy` BSD（O-30-15）。**许可兼容性法律判断待确认**。
- **尚未验证**：CAESAR-Lisflood 官方仓库（2026-12-17 访问 404）与当前版本实际功能；CHILD/CAESAR 许可；Landlab 对 Stage 29 非等距网格的适配性；所有工具的安装运行与数值结果。

## 5. 文档一致性检查证据

| 文件 | 说明 |
|---|---|
| `tests/check_stage30_docs.mjs` | 文档一致性检查脚本 |
| `validation/stage30_docs_check.json` | 检查结果（结构/表述检查，非物理验证）；字段语义（TASK-11 校准）：`checked_content_head` = 被实际检查的内容提交（运行脚本时的 HEAD），`checked_content_head_is_verified` = 运行时被检查文件相对该提交无未提交修改，`validation_record_note` 说明本 JSON 随后作为证据单独提交（只更新本文件，不改变被检查的源文档与脚本），故分支最新 HEAD 与 `checked_content_head` 不同属正常，不自引用、不制造循环提交；不再使用 `checked_head_is_actual_head` 标记 |

检查范围（20 项 D-01～D-20）：文件存在、关键章节/引用/GAP 编号/保护声明/真实性声明完整性；**Manning n 单位（s·m⁻¹ᐟ³，不得标无量纲）、水量平衡控制体拆分（地表/土壤/合并）与入渗通量抵消及数值例子、速率/累计形式一致、Stream Power 三种功率定义及单位（W / W/m / W/m²，含整段总功率须乘河段长度 \(L\) 的量纲核对）、Manning 经典关系与阻力闭合区分（含三个 Landlab 组件阻力参数）、OverlandFlow 相关研究章节、FastScape 许可分层、CAESAR-Lisflood DOI `10.1002/esp.3478`、公式与变量单位表、**\(G_{\mathrm{in}}\)（外部地下水输入）/\(D\)（输出）方向术语与"土壤水向地下水补给计入 \(D\)、毛管上升计入 \(G_{\mathrm{in}}\)"（TASK-10）**、阶段状态与 GAP**。**自动检查不能替代人工公式审核/科学审核；字符串通过不等于科学正确。**

## 5A. 公式自洽推导证据（非数值验证）

- **TASK-07 数值例子**（`STAGE30_RUNOFF_RESEARCH.md` §1.1.6）：单位面积 1 m²、时段 1 h，A 地表控制体 8+2+5+5=20 mm/h ✓；B 土壤控制体 3+2+3=8 mm/h=I ✓；C 合并控制体 5+5+2+8=20 mm/h ✓（\(I\) 抵消）；误计 \(I\) 得 28≠20 mm/h，多算 8 mm/h=I。属**手算自洽检验**，不是数值求解验证。
- **TASK-08 量纲核算**：\(\rho_w gQS\) → kg/m³·m/s²·m³/s = kg·m/s³ = **W/m**（单位河长功率，不是 W）；\(\rho_w gQS L\)（乘河段长度 \(L\)）→ kg·m²/s³ = **W**（整段总河流功率）；\(\rho_w gqS\) → kg/m³·m/s²·m²/s = kg/s³ = **W/m²**（单位河宽功率，不是 W/m）；\(\tau_b V\) → kg/(m·s²)·m/s = kg/s³ = **W/m²**（单位床面面积功率）。**据此更正了任务书把 \(\rho_w gQS\) 标为 W、\(\Omega/B\) 标为 W/m 的量纲标注**。属**量纲一致性推导**，不是物理验证。
- **TASK-09 用法区分**：Manning 经典代数式与阻力闭合的区分依据 R-30-03、S-30-02、O-30-01 及 Landlab 源码 O-30-10（静态阅读）；未运行任何组件。
- **TASK-10 方向术语校准**：\(G_{\mathrm{in}}\)（外部地下水进入土壤控制体的输入：侧向地下水流入、毛管上升等）与 \(D\)（离开土壤控制体的输出：深层渗漏、土壤水向地下水补给、侧向地下水排出）按控制体质量守恒的方向约定统一；属**术语一致性修正**，不改变三套控制体公式与数值例子（20=5+5+2+8 mm/h 等），不新增验证。

## 6. 保护证据

- 分支：`learning/terrain-foundation-05`（从 `d93430a4e1ce7442d3448a551a1121145c8e88aa` 创建）。
- `main` 未修改：`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
- Stage 26/27/28/29 未修改；Stage 29 归档提交 `ac61dabbaf710233470267dbb91a32dc57e4b43f` 未改。
- GAP-182～207 及历史 GAP 全部保持 OPEN；新增 GAP-208～214 全部 OPEN。
- 未启动 Stage 31；Stage 30 已通过审核并正式归档（2026-12-17，见文件头与 §8）；未创建新仓库。

## 7. 未做/不能证明

1. 未实现任何侵蚀/输沙/床面演化求解器，未做参数标定与物理验证。
2. 未安装/运行任何工具（仅静态阅读 Landlab `StreamPowerEroder` 与 `overland_flow` 源码）；工具资料为官方资料核对。
3. 未产出任何三维资产或样片；未运行 Blender/Three.js/Remotion 的 Stage 30 版本。
4. 未做许可证法务合规审查（FastScape 依赖 GPLv3 等兼容性判断标"待确认"）。
5. 未验证 Landlab 组件对 Stage 29 非等距网格（dx=190.332348 m，dy=276.35 m）的适配；仅提出 A1～A7 适配实验设计，未执行。
6. 未验证 CAESAR-Lisflood 当前版本功能与论文描述的差异。
7. 文档一致性检查不代表科学正确性，不能替代人工科学审核/公式审核；控制体数值例子与 Stream Power 量纲核算属手算自洽推导，不是数值求解或物理验证。

## 8. 正式审核通过与归档记录（2026-12-17）

| 项 | 内容 |
|---|---|
| 审核通过日期 | 2026-12-17 |
| 正式归档日期 | 2026-12-17（实际执行日） |
| 审核依据提交 | TASK-11 内容提交 `5807ba899c084c6d168b63b5a3b842c94134cef2`；最新验证证据提交 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`（归档前复核远程 HEAD） |
| 验证记录保留 | `validation/stage30_docs_check.json` 原记录不改动：`checked_content_head=5807ba899c084c6d168b63b5a3b842c94134cef2`、`checked_content_head_is_verified=true`、20/20 PASS、R0_RESEARCH；归档只改状态/索引，不重写验证 JSON |
| 真实性边界 | R0_RESEARCH 不升级；20/20 PASS 为文档/结构/关键表述自动检查，**不代表物理验证**，不能替代人工科学审核 |
| 归档范围 | 仅状态与索引同步；不修改科学研究正文、来源核验记录、水量平衡公式与数值例子、Stream Power 量纲、Manning 结论与 TASK-10 通量方向；不关闭 GAP-208～214；不修改 main 与 Stage 26/27/28/29；不创建 Stage 31 |
