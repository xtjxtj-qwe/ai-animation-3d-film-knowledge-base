# STAGE 30 研究报告：成熟工具与开源项目调研（ERO-02 / TASK-04）

> 阶段：Stage 30 · ERO-02 水力侵蚀与河流地貌
> 分支：`learning/terrain-foundation-05`；实验目录：`experiments/TerrainFoundation05/`
> 真实性等级：**R0_RESEARCH**（官方资料与仓库核对；本阶段未安装/运行任何工具，除静态阅读 Landlab 源码 docstring）
> 核验日期：2026-12-17（Asia/Shanghai）
> 来源记录见 `STAGE30_REFERENCES.md`（`O-30-xx`、`R-30-xx`）
> 独立审核修正（2026-12-17）：补充 Landlab `OverlandFlow` / `OverlandFlowBates` / `KinwaveImplicitOverlandFlow` 研究（TASK-03）、FastScape 依赖许可分析（TASK-04）、CAESAR-Lisflood 论文 DOI 与来源（TASK-05）、Manning 单位说明（TASK-02）。

## 0. 调研方法与边界

1. 来源优先级：官方 GitHub 仓库 README、官方文档、官方模型条目（CSDMS）、原始论文/Crossref 元数据。
2. 本阶段**仅做资料核对**，未安装、未运行任何工具（除静态阅读 Landlab 源码 docstring）；不得写成"已实测"。
3. 明确区分 **GIS 水文分析工具**（WhiteboxTools/GRASS 水文模块）、**地表动力学组件框架**（Landlab）、**长期地貌演化模型 LEM**（CHILD/Badlands/FastScape/CAESAR-Lisflood），二者不是一类。
4. 许可证与维护状态按官方仓库当前页面记录；**法律合规性未做审查**，需法务确认处明确标注"待确认"。
5. 证据等级标注：**官方文档核实 / 学术论文支持 / 静态源码检查 / 实际安装运行 / 本地数值验证 / 尚未验证**——不得把一种证据等级写成另一种。

---

## 1. 工具总览对照表

| 工具 | 类型 | 核心模型 | 语言 | 许可 | 时间演化 | 导出高度场 | 维护状态 | 本阶段核验 |
|---|---|---|---|---|---|---|---|---|
| Landlab | 地表动力学建模框架 | 过程组件库（流路由、OverlandFlow 浅水/运动波、SPL、扩散等） | Python | MIT | 是（组件驱动） | 是（网格字段） | 活跃（v2.12.0，2026-12 有提交） | GitHub README + SPL/OverlandFlow 源码静态核对 |
| CAESAR-Lisflood | 地貌演化模型 LEM | LISFLOOD-FP 2D 水动力 + CAESAR 侵蚀/沉积 | C++（原 CAESAR） | 待核对（官方仓库 404） | 是（小时—千年） | 是 | 待核对 | CSDMS 条目 + 论文（DOI 10.1002/esp.3478） |
| CHILD | 地貌演化模型 LEM | 河流侵蚀 + 坡面 + 泥沙输运 | C++ | 待核对 | 是 | 是（可转 VTK） | 历史模型（2010 版） | CSDMS 官方条目 |
| Badlands | 地貌演化模型 LEM | 坡面扩散、SPL/输运容量、泥沙输运沉积、构造、海平面 | Python | LGPL-3.0+ | 是（长期） | 是 | 活跃（v2.3.1，2026-04/05 有提交） | GitHub README |
| FastScape | 地貌演化模型 LEM 框架 | xarray-simlab 组件 + **fastscapelib-fortran（GPLv3）** | Python | **顶层 BSD-3-Clause；核心依赖 fastscapelib-fortran 为 GPLv3** | 是 | 是 | 较新（v0.1.0，2023-09） | GitHub README + LICENSE/pyproject/源码 import 核对 |
| GRASS GIS（r.sim.water 等） | GIS/水文分析 | 2D Saint Venant 坡面流（SIMWE） | C/Python | GPL | 是（事件尺度） | 是（栅格） | 活跃 | 官方模块手册 |
| WhiteboxTools | GIS 分析工具集 | 流向/汇流/流域/洼地等（非 LEM） | Rust | MIT（旧仓库） | 否（静态水文地形分析） | 是（栅格） | 已标记 legacy，迁移 Next Gen | GitHub README |
| Whitebox Next Gen | 新一代 GIS 平台 | 700+ 工具（含 D8/D∞/FD8/Rho8/MD∞ 等） | Rust | open-core（MIT/Apache + 商业扩展） | 否 | 是 | 活跃 | GitHub README |

> 注：FastScape 的许可不是"整个依赖栈 BSD"；顶层 BSD-3-Clause 与其核心依赖 fastscapelib-fortran 的 GPLv3 必须分开看（详见 §6 与 `STAGE30_REFERENCES.md` O-30-11～O-30-15）。

---

## 2. Landlab

- **官方仓库**：https://github.com/landlab/landlab（O-30-02）
- **定位**：开源 Python 地表动力学数值建模包。README 原文："Landlab is an open-source Python-language package for numerical modeling of Earth surface dynamics." "A library of process components, each of which represents a physical process (e.g., generation of rain, erosion by flowing water)."
- **网格**：支持规则与不规则网格（"Regular and irregular grids are supported."）。
- **许可**：MIT License。
- **维护状态**：活跃（2026-12 仍有提交，v2.12.0）。
- **核心组件（官方源码核对）**：
  - `StreamPowerEroder`：实现 \(E = K A^m S^n - sp_{crit}\)，\(E<0\) 取 0；可选单位河宽形式 \(E=KA^mS^n/W\)；参数 `K_sp`、`m_sp`、`n_sp`、`threshold_sp`、`sp_type`（`set_mn`/`Total`/`Unit`/`Shear_stress`，按 Whipple & Tucker 推导 m,n）。**docstring 未提 detachment-limited，也未提 sediment flux/transport limit**——纯下切关系（O-30-02 源码核对 2026-12-17）。
  - `OverlandFlow`、`OverlandFlowBates`、`KinwaveImplicitOverlandFlow`：坡面流（水流过程）组件，详见 §2A。
  - 另有 `FlowAccumulator`、`PriorityFloodFlowRouter`、`FastscapeEroder`、扩散组件等（Stage 28 已列，本阶段未逐一核对源码）。
- **输入/输出**：网格字段（高度、水深、流量、面积等），可导出为栅格/numpy 数组。
- **是否支持真实 DEM**：支持（规则/不规则网格可载入 DEM）；但**对 Stage 29 非等距 `dx≠dy` 网格的直接适配未验证**（见 §2A.6）。
- **时间演化**：支持（组件 + 时间步循环）。
- **Blender/Three.js 集成**：Python 离线计算 → 导出高度场/标量场 JSON → Blender/Three.js 读取（不进入 JS 运行时）。
- **适配性**：最适合后续 ERO-02 最小实验的基准工具（MIT 许可、活跃、与 Stage 29 已有 Landlab 2.12.0 对照环境）。

### 2A. Landlab 坡面流组件（TASK-03 补充）

> 证据等级：**静态源码/docstring 核对**（master 分支源码，访问 2026-12-17；O-30-10）＋官方引用文献（R-30-18/R-30-19/R-30-20）。**未安装、未运行**。版本差异须以对应版本官方文档/源码为准。
>
> **Manning 用法说明（TASK-09）**：以下三个组件都把 Manning 关系作为**非恒定浅水/运动波模型中的阻力闭合**使用，而不是把经典恒定均匀流代数式单独当求解器；三个组件的物理近似、阻力参数名与作用各不相同，不能视为同一物理模型（详见 `STAGE30_RUNOFF_RESEARCH.md` §3.2 与 §5.1–5.3）。

#### 2A.1 `OverlandFlow`（de Almeida et al. 2012 浅水近似）

- **主要用途**：在栅格网格上模拟降雨事件后的坡面流，计算水深、流量与剪切应力；属于**浅水方程（SWE）**的简化数值方案，用于二维洪水/坡面流淹没建模。源码 docstring："simulates overland flow using the de Almeida et al., 2012 approximations of the 1D shallow water equations to be used for 2D flood inundation modeling."（O-30-10）
- **控制方程与数值思路**：基于 de Almeida et al. (2012) 对浅水方程的稳定化近似（存储单元淹没模型 storage-cell inundation）；显式通量更新 + 稳定性修正（`alpha` 时间步系数、`theta` 权重、`steep_slopes` 陡坡修正）；自适应稳定时间步由 `calc_time_step()` 给出。阻力参数 `mannings_n`（默认 0.03）在 link 流量更新 `calc_discharge_at_links(..., mannings_at_link, g, dt, ...)` 中作为**阻力闭合**使用（非经典均匀流代数式直接求流速）。参考 Adams et al. (2017) GMD 10(4):1645（R-30-18）、de Almeida et al. (2012) WRR 48(5)（R-30-19）。
- **输入字段**（`_info` 源码核对）：`topographic__elevation`（m，node，in，必需）、`surface_water__depth`（m，node，inout，必需）。
- **输出字段**：`surface_water__discharge`（m³/s，link，out）、`water_surface__gradient`（-，link，out）；`surface_water__depth` 为 inout 更新。
- **水深/流量/流速相关变量**：水深 `surface_water__depth`（m，node）；流量 `surface_water__discharge`（m³/s，link）；源码未直接给出独立的 node 流速字段，需自行由单宽流量/水深推导（注意 link 与 node 的位置差异）。
- **时间步与稳定性**：`alpha`（默认 0.7）、`theta`（默认 0.8）、`steep_slopes`（默认 False，可改善陡坡稳定性但牺牲速度）；docstring 明确 "If model runs become unstable, consider setting to steep_slopes=True"。**未运行验证**，稳定性行为需按具体版本与算例测试。
- **边界条件**：由 Landlab 网格边界状态（open/closed/fixed 等）控制；具体默认与配置需按版本/官方文档与网格配置核对（本阶段未运行验证）。
- **网格要求**：`RasterModelGrid`（规则栅格）；字段映射 node/link。
- **适用范围与局限**：适用于降雨—坡面流/洪水淹没的水深与流量计算；**不含**入渗/土壤水动态（`rainfall_intensity` 为降雨强度参数，需自行给定有效降雨）、不含泥沙输运与侵蚀；参数（Manning n、alpha、theta）需标定；物理真实性受简化浅水近似与边界/初始条件限制，不能当作工程级水动力求解器。

#### 2A.2 `OverlandFlowBates`（Bates et al. 2010 惯性近似）

- **主要用途**：基于 Bates et al. (2010) 的浅水方程惯性近似（inertial formulation），用于二维洪水/坡面流淹没模拟；源码 docstring："simulates overland flow using the Bates et al., (2010) approximations of the 1D shallow water equations to be used for 2D flood inundation modeling."（O-30-10）
- **输入/输出**：与 `OverlandFlow` 同类的字段体系（`topographic__elevation`、`surface_water__depth`、`surface_water__discharge`、`water_surface__gradient`）；参数含 `h_init`、`alpha`、`mannings_n`、`g`、`rainfall_intensity`，并支持 `input_file` 读取输入（Manning n 必需）。`mannings_n` 在 Bates et al. (2010) 惯性近似中作为**阻力闭合**进入流量更新（源码 Eq. 11：分母含 \(g h \Delta t\,n^2|q|/h^{10/3}\) 摩阻项）。
- **与 `OverlandFlow` 的关系与版本差异**：
  - 两者是**两个独立组件**，分别实现 Bates et al. (2010) 与 de Almeida et al. (2012) 的不同浅水近似；de Almeida et al. (2012) 标题即 "Improving the stability of a simple formulation of the shallow water equations for 2-D flood modeling"，是对同类简单 SWE 公式的稳定性改进（R-30-19）。
  - master 源码中 `OverlandFlow` 与 `OverlandFlowBates` 共享部分 `_calc` 辅助函数（如 `calc_bates_flow_height` 等），但**不得仅凭类名/共享函数推断二者完全等价或谁替代谁**；版本差异（默认参数、边界处理、稳定性修正、是否保留旧组件）必须以对应版本的官方文档与源码为准（O-30-10）。
  - 本阶段**未运行任一组件**，因此不宣称二者数值结果一致或存在性能优劣的具体数值。

#### 2A.3 `KinwaveImplicitOverlandFlow`（隐式运动波）

- **主要用途**：二维**运动波**（kinematic wave）坡面流，能量坡降假设等于床面坡降，局部隐式求解，按上游→下游顺序迭代；源码 docstring："implements a two-dimensional kinematic wave model. This is a form of the 2D shallow-water equations in which energy slope is assumed to equal bed slope. The solution method is locally implicit..."（O-30-10）
- **控制方程**：单元质量守恒
  \[
  \frac{H^{t+1}-H^t}{\Delta t} = \frac{Q_{in}}{A} - \frac{Q_{out}}{A} + R
  \]
  单面出流 \(q=(1/C_r)H^\alpha S^{1/2}\)，\(Q_{out}=(1/C_r)H'^\alpha \sum_i S_i^{1/2}W_i\)；\(H\) 水深（m）、\(t\) 时间（s）、\(\Delta t\) 时间步（s）、\(Q_{in}/Q_{out}\) 流量（m³/s）、\(A\) 单元面积（m²）、\(R\) 局地产流率（m/s）、\(C_r\) 糙率系数（如 Manning n，SI 单位 s·m⁻¹ᐟ³）、\(\alpha=5/3\)（Manning）或 \(3/2\)（Chezy）、\(S\) 沿 link 的下坡正梯度（无量纲）、\(W_i\) 面宽（m）。
- **输入/输出**：输出 `surface_water__depth`（m，node）、`surface_water_inflow__discharge`（m³/s，node）、`topographic__gradient`（m/m，link）；参数含 `runoff_rate`（docstring 标 mm/hr，源码以 `/3.6e6` 换算为 m/s，O-30-10）、`roughness`（默认 0.01，糙率系数，单位随 `depth_exp`：Manning 时 \(C_r=n\)，SI 量纲 s·m⁻¹ᐟ³）、`depth_exp`（默认 1.5 = Chezy/Darcy；Manning 需设 5/3）、`weight`（隐式权重，1=全隐式）、`changing_topo`；内部用 `FlowAccumulator`（`partition_method="square_root_of_slope"`）确定上下游顺序。阻力以 \(q=(1/C_r)H^\alpha S^{1/2}\) 的**阻力闭合**形式进入运动波方程。
- **与浅水方案比较**：
  - 运动波忽略惯性项与扩散/回水效应，假设能量坡降≈床面坡降，物理假设更强，但**计算成本更低、可采用更大时间步、局部隐式较稳定**，适合长期/准稳态坡面汇流与作为侵蚀模型的流量输入；
  - 浅水方案（`OverlandFlow`/`OverlandFlowBates`）保留惯性/压力项，能表达回水、急变流等，但时间步受稳定性限制、成本更高；
  - 选择取决于问题：洪水波/回水/急变流需浅水类；长期坡面产汇流与计算效率优先可用运动波；二者都需参数标定与边界验证。
- **适用场景与局限**：运动波近似不适用于回水/急变流/强惯性主导的洪水波；`runoff_rate` 是源项，不含入渗动态；不含泥沙/侵蚀。

#### 2A.4 与 `StreamPowerEroder` 的职责区分（审核要求）

| 组件 | 物理过程 | 方程/职责 | 输入/输出要点 |
|---|---|---|---|
| `OverlandFlow` / `OverlandFlowBates` / `KinwaveImplicitOverlandFlow` | **水流过程** | 浅水近似或运动波求解水深/流量 | 地形、水深、降雨参数 → 水深、流量、水面梯度 |
| `StreamPowerEroder` | **地貌侵蚀过程** | \(E=K A^m S^n - sp_{crit}\)（\(E<0\) 取 0），纯下切关系 | 需要 drainage area/坡度等；输出侵蚀/高度变化；**不含**水流路由，**不含**泥沙输运/沉积 |

结论：**OverlandFlow 负责水流过程计算；StreamPowerEroder 属于地貌侵蚀过程组件；两者不是同一个物理模型，也不能互相替代**（O-30-02、O-30-10）。

#### 2A.5 组合为可解释的地貌演化工作流（仅设计，未实现）

```
FlowAccumulator（流路由/汇水面积）
   → OverlandFlow 或 KinwaveImplicitOverlandFlow（水深/流量场）
   → StreamPowerEroder（基于汇水面积与坡度的下切）
   → 高度场更新（下一时间步）
```

组合时需额外声明的假设与限制：(1) 水流事件尺度（秒—小时）与 SPL 地貌尺度（10⁴–10⁶ 年）不同，需明确时间步与尺度映射；(2) SPL 是经验下切关系，不含泥沙输运/供给限制，且 OverlandFlow 输出的是水深/流量，不直接提供 SPL 所需 drainage area（通常由 FlowAccumulator 提供）；(3) 水流守恒与泥沙/高度守恒是两个账本，高度变化≠泥沙输运量（需 Stage 29 `massLedger` 的 \((1-\lambda)\) 换算与边界通量入账）；(4) 边界/初始条件一致；(5) 耦合后时间步受水流稳定性与侵蚀更新共同约束。**本阶段只做研究与设计，不实现组合求解器。**

#### 2A.6 网格要求与 Stage 29 非等距 DEM 适配（审核要求）

Stage 29 真实 DEM 为 17×17 节点（`grid_nodes`，16×16 单元），`dx=190.332348 m`、`dy=276.35 m`（X/Y 非等距，各方向内均匀），节点控制面积口径与 Landlab 的单元/节点面积语义不同（Stage 29 TASK-06/LL-04 已记录 Landlab `cell_area_at_node` 语义差异）。

**不得未经验证就声称 Landlab 组件可直接使用 Stage 29 非等距网格。** 需核对：网格间距语义（`RasterModelGrid` 的 `xy_spacing` 是否支持 X/Y 不同间距及参数顺序）；节点/单元/面积语义（Landlab `area_of_cell`、`cell_area_at_node`、边界节点 vs Stage 29 节点控制面积 角 A/4、边 A/2、内 A）；采样布局（17×17 节点/16×16 单元 vs core/boundary nodes）；边界条件（Stage 29 `open_edge` vs Landlab 网格边界状态）；NoData 掩膜。

#### 2A.7 后续适配实验设计（仅设计，未执行）

| 步骤 | 内容 | 输出指标 |
|---|---|---|
| A1 网格重采样 | 将 Stage 29 17×17 非等距网格重采样为 Landlab `RasterModelGrid`（同间距/等距/保持 dx≠dy 三方案） | 节点数、单元数、面积总量对比 |
| A2 坐标与面积 | 核对 X/Y 范围、单元面积、节点控制面积与 Stage 29 差异 | 面积相对误差、边界范围误差 |
| A3 高程误差 | 对比重采样前后高程场 | 最大/平均绝对高程误差、体积差 |
| A4 水量误差 | 给定均匀降雨盈余，运行坡面流，核对入流总量 vs 储量+出流总量 | 水量守恒残差（相对误差） |
| A5 边界条件 | 对比 `open_edge` 与 Landlab 边界设置的出流差异 | 出口流量差异、边界敏感度 |
| A6 与原始 DEM 对照 | 原始 17×17 网格与重采样网格分别计算，比较水深/流量/汇水面积 | 空间分布差异、总量差异 |
| A7 解析/基准对照 | 与解析解或 GRASS `r.sim.water` 等独立实现对照（记录版本） | 偏差、适用范围 |

**本阶段不修改 Stage 29 数据契约，不开发实际水动力求解器，不执行上述实验。**

#### 2A.8 结论：Landlab OverlandFlow 是否比单独使用 D8 汇流更适合成为后续真实径流研究的基础？

**有条件结论**（不得只写"更先进"）：

- **对于"真实径流研究"（需要水深、流量、流速、时间演化）**：Landlab `OverlandFlow`/`OverlandFlowBates`（浅水近似）与 `KinwaveImplicitOverlandFlow`（运动波）在**物理机制上比单独 D8 汇流更接近真实水流过程**——D8 只给出几何流路与汇水面积（Stage 29 `contributingArea_m2`），没有水深、流速、流量与时间演化；需要物理量（m、m/s、m³/s）与时间演化时，OverlandFlow 类组件是比 D8 更合适的基础。
- **严格条件**：(1) 需完成网格/面积/边界适配验证（§2A.6–2A.7），未验证前不得声称可直接用于 Stage 29 非等距 DEM；(2) 需给定并标定降雨盈余、Manning n、初始/边界条件；(3) 需与解析解/独立工具对照验证，物理真实性受浅水/运动波近似与参数不确定性限制；(4) 不含入渗/土壤水/泥沙过程，不能单独构成完整侵蚀模型。
- **D8 仍有价值**：计算便宜、确定性强，适合地形分析/流路拓扑/汇水面积与预处理，也可作 OverlandFlow 结果的合理性对照。
- **适用性排序（条件性）**：真实水量/流量/时间演化研究 → 浅水类或运动波（视是否需要惯性/回水）；仅几何流路/汇水面积 → D8。**不声称"OverlandFlow 一定优于 D8"或"可直接替换"**。

---

## 3. CAESAR-Lisflood

- **来源类型区分**：
  - **官方模型条目**：CSDMS Model download portal（O-30-03）："Caesar Lisflood is a morphodynamic / Landscape evolution model that simulates erosion and deposition in river catchments and reaches over time scales from hours to 1000's of years." 作者 T. Coulthard。
  - **学术论文（已核对）**：Coulthard, T. J., Neal, J. C., Bates, P. D., Ramirez, J., de Almeida, G. A. M., & Hancock, G. R. (2013). *Integrating the LISFLOOD-FP 2D hydrodynamic model with the CAESAR model: implications for modelling landscape evolution*. **Earth Surface Processes and Landforms, 38(15), 1897–1906.** DOI：**10.1002/esp.3478**（R-30-16；2026-12-17 通过 Crossref API 核对标题、作者、期刊、卷期页码、年份与 DOI）。
  - **代码仓库**：原 GitHub URL（`github.com/coulthard/CAESAR-Lisflood` 及其变体）于 2026-12-17 访问返回 **404**，官方仓库地址待核实；CSDMS 条目与论文为当前可核验来源。
  - **第三方教程/二手资料**：本阶段未采用为关键结论来源。
- **论文描述的能力 vs 当前项目实际功能**：
  - 论文（R-30-16）描述的是把 LISFLOOD-FP 2D 水动力模型与 CAESAR 模型结合，用于模拟景观演化（landscape evolution）；模型时间尺度在 CSDMS 条目中记为小时—数千年（O-30-03）。
  - **不得把论文中的能力自动视为当前任意版本软件都完整支持的功能**；论文发表后软件可能更新/重构，具体版本的功能、输入输出格式、参数与许可需按官方发布与文档核对（本阶段未核实当前版本细节）。
- **核心模型**：将 LISFLOOD-FP 2D 浅水/水动力模型与 CAESAR 流域侵蚀—沉积模型结合；模拟流域与河段尺度侵蚀沉积（O-30-03、R-30-16）。
- **状态与未验证项**：
  - 访问时间 2026-12-17；GitHub 仓库访问结果 404；替代官方来源：CSDMS 条目（O-30-03）与论文（R-30-16）；
  - **未安装、未运行**；许可证、当前语言版本、精确输入输出格式、数值行为未验证 → 记录为 GAP-211；
  - 不得仅凭论文摘要就声称已实际安装和运行 CAESAR-Lisflood。
- **适配性**：适合研究"长期流域演化 + 洪水事件耦合"的参考；运行复杂、依赖多，暂不建议作为最小实验首选。

---

## 4. CHILD（Channel-Hillslope Integrated Landscape Development）

- **来源**：CSDMS Model:CHILD（O-30-04）。原文："CHILD computes the time evolution of a topographic surface z(x,y,t) by fluvial and hillslope erosion and sediment transport."
- **定位**：地貌演化模型（LEM），1997 年由 Nicole Gasparini、Stephen Lancaster、Greg Tucker 在 MIT（Rafael Bras 组）开发，后续多人贡献。
- **核心**：河流侵蚀 + 坡面过程 + 泥沙输运；使用 TIN（三角不规则网）离散（Tucker et al. 2001，R-30-17）。
- **许可/版本**：CSDMS 提供 v2010.07.06 源码包（DOI 10.1594/IEDA/100102）；许可未在页面明确列出，需核对（记 GAP-211）。
- **输入/输出**：DEM/TIN 初始地形、抬升/气候边界；可导出高度场，社区提供 `child2vtk` 转 VTK 供 Paraview 可视化（O-30-04）。
- **时间演化**：是（长期地貌演化）。
- **适配性**：经典 LEM，适合学习河流—坡面耦合与 TIN 方法；但模型较老、编译维护需注意（页面有 2009 年编译问题记录），非首选。

---

## 5. Badlands

- **官方仓库**：https://github.com/badlands-model/badlands（O-30-05）
- **定位**：长期地表演化模型（Basin and Landscape Dynamics），"built to simulate landscape development, sediment transport and sedimentary basins formation from upstream regions down to marine environments."
- **核心过程**（README 原文列举）：hillslope processes（线性与非线性扩散）；fluvial incision（Stream Power Law、Transport Capacity Law）；sediment transport and deposition；wave-induced longshore drift transport；reef growth / carbonate platform；submarine gravity currents；时空变化构造（水平+垂直位移）；气候（降雨）与海平面变化效应。
- **语言/许可**：Python；LGPL-3.0 或更高（README 明确）。
- **维护状态**：活跃（v2.3.1，2026-04/05 有提交）。
- **文档**：https://badlands.readthedocs.io/
- **适配性**：适合研究长期流域—沉积盆地演化与海平面/构造耦合；对 ERO-02 的河流侵蚀/泥沙输运是重要参考，但功能远超本阶段，依赖较多（meshplex 等），非最小实验首选。

---

## 6. FastScape（含依赖许可分析，TASK-04 补充）

- **官方仓库**：https://github.com/fastscape-lem/fastscape（O-30-06、O-30-11）
- **定位**：快速、通用、易用的地貌演化模型（LEM）。"Fastscape is a Python package that provides a lot a small model components (i.e., processes) to use with the xarray-simlab modeling framework." 组件可组合成自定义 LEM；底层用 fastscapelib 库加速。
- **维护状态**：v0.1.0（2023-09），相对较新、提交较少；GFZ Potsdam 地表过程建模组开发。

### 6.1 许可分层核对（审核要求：不得由顶层 BSD 推断整个依赖栈均为 BSD）

| 层级 | 组件 | 许可 | 官方文件/依据 | 访问日期 |
|---|---|---|---|---|
| 顶层项目 | FastScape（`fastscape-lem/fastscape`） | **BSD-3-Clause** | 仓库 `LICENSE`（BSD 3-Clause License, Copyright (c) 2018, fastscape-lem）；`pyproject.toml` `license = {text = "BSD-3-Clause"}`（O-30-11） | 2026-12-17 |
| 核心依赖（被直接 import） | `fastscapelib_fortran`（`fastscape/processes/flow.py`、`hillslope.py` 中 `import fastscapelib_fortran as fs`） | **GPLv3** | `fastscape-lem/fastscapelib-fortran` 的 `LICENSE` 为 GNU GENERAL PUBLIC LICENSE Version 3；README 明确 "License GPLv3"（O-30-12） | 2026-12-17 |
| 新一代核心库 | `fastscapelib`（`fastscape-lem/fastscapelib`，新仓库；fastscapelib-fortran 已 maintenance-only） | **GPLv3** | 仓库 `LICENSE` 为 GNU GENERAL PUBLIC LICENSE Version 3（O-30-13） | 2026-12-17 |
| 运行时依赖 | `xarray-simlab` | BSD-3-Clause | 仓库 `LICENSE`（BSD 3-Clause）；PyPI license 字段 "BSD-Clause3"（O-30-14） | 2026-12-17 |
| 运行时依赖 | `numba` | BSD-2-Clause（源码头部 "Redistribution and use... permitted provided..." 二条款 BSD） | 仓库 `LICENSE`（O-30-15） | 2026-12-17 |
| 运行时依赖 | `numpy` | BSD-3-Clause（NumPy Developers） | 仓库 `LICENSE.txt`（O-30-15） | 2026-12-17 |

**关键事实**：

1. FastScape 顶层是 **BSD-3-Clause**，但 `fastscape/processes/flow.py`、`hillslope.py` 直接 `import fastscapelib_fortran`，而 `fastscapelib-fortran` 的 `LICENSE` 为 **GPLv3**；其 `environment.yml` 也列出 `fastscapelib-f2py`。**因此不能因为顶层仓库 BSD-3-Clause 就推断整个依赖栈均为 BSD 许可。**
2. `fastscapelib-fortran` 已进入 maintenance-only 模式，后续开发迁至 `fastscape-lem/fastscapelib`（README 明确），而新仓库 `LICENSE` 同样为 **GPLv3**（O-30-13）。
3. `pyproject.toml` 的 `dependencies` 仅列 `xarray-simlab` 与 `numba`，**未显式列出** `fastscapelib-fortran`；但源码直接 import 且 `environment.yml` 列出 `fastscapelib-f2py`——这是**打包声明与代码依赖不一致**的注意点，使用/分发时需按实际环境核对（记录为风险点，非法律结论）。

### 6.2 使用建议（知识库与动画制作项目）

| 场景 | 建议 | 说明 |
|---|---|---|
| 仅研究/阅读 | 可 | 不涉及分发；阅读文档/论文/源码即可 |
| 本地实验（不分发） | 可（需注意） | 本地安装 GPL 依赖通常可行；需记录版本与许可，供后续合规审查 |
| 修改源代码 | 谨慎 | 修改 GPL 组件（fastscapelib-fortran/fastscapelib）后再分发可能触发 GPL 义务；修改 FastScape 自身（BSD）再分发需保留 BSD 声明；具体需法务确认 |
| 集成依赖（作为依赖被项目调用） | **待法务确认** | 若整体被认定为衍生作品/组合作品，可能涉及 GPL 传染性；不得仅凭 BSD 顶层就认定可自由闭源分发 |
| 二次分发（二进制/源码） | **待法务确认** | 需同时满足 BSD 声明与 GPLv3 义务（源码提供、许可声明等）；**不作出法律保证** |

**结论**：FastScape 可用于研究/本地实验；但**许可证兼容性（尤其 GPLv3 依赖在分发/集成场景下的义务）仍需法务判断**，本报告明确标为**待确认**，不作出法律保证。

- **输入/输出**：xarray 数据集（高度场、时间序列），可导出栅格。
- **时间演化**：是。
- **适配性**：与 Landlab 并列为 ERO-02 主要学习/基准工具；组件化设计适合做最小 SPL/扩散基准；但若后续要集成到知识库工具链或动画制作管线，须先解决 GPLv3 依赖许可问题（GAP-211）。

---

## 7. GRASS GIS（r.sim.water 等水文模块）

- **官方手册**：https://grass.osgeo.org/grass-stable/manuals/r.sim.water.html（O-30-01）
- **定位**：开源 GIS，含水文/地形分析模块；许可 GPL（Stage 29 已核验）。
- **`r.sim.water`**（官方文档核对）：
  - 功能："Overland flow hydrologic simulation using path sampling method (SIMWE)."
  - 物理模型：二元 Saint Venant 方程（连续 + 动量），Manning 关系闭合；运动波近似 + 扩散项处理小洼地/坡度突变。
  - 求解：Green's function Monte Carlo 路径采样（随机方法）。
  - 输入：`elevation`（必需）、`dx`/`dy`（可选坡度导数）、`rain`/`rain_value`（**rainfall excess = rainfall intensity − infiltration rate，mm/hr，默认 50；是源项，不是已路由出流**）、`infil`/`infil_value`（入渗 mm/hr，默认 0）、`man`/`man_value`（Manning n，默认 0.1，SI 单位 s·m⁻¹ᐟ³）等。
  - 输出：`depth`（水深 m）、`discharge`（流量 m³/s）、`error`（RMSE）。
  - **结论**：这是带物理过程的分布式坡面流模型，**不是简单 flow accumulation**；可作为 ERO-02 水流计算的可核验范例。
- **其他模块**：`r.watershed`、`r.fill.dir` 等（Stage 29 已调研，未运行）。
- **适配性**：适合"水流（深度/流量）"的独立参照；GIS 栅格工作流，与 Blender/Three.js 需导出栅格/JSON。

---

## 8. WhiteboxTools / Whitebox Next Gen

### 8.1 WhiteboxTools（旧版）

- **官方仓库**：https://github.com/jblindsay/whitebox-tools（O-30-07）
- **定位**：Prof. John Lindsay（University of Guelph）开发的高级地理空间数据分析平台；"meant to serve as an analytical backend for other data visualization software, mainly GIS."
- **核心能力**：空间水文分析（flow-accumulation、watershed delineation、stream network analysis、sink removal）、地形分析（坡度/曲率/湿度指数/山体阴影）、LiDAR 处理等。
- **语言/许可**：Rust（纯 Rust）；旧仓库 MIT（Stage 29 已核验）。
- **重要维护状态**：旧仓库已 **标记为 legacy**，Whitebox 开发迁移到 **Whitebox Workflows Next Gen**（README 明确："Please note this repo is marked as legacy. Whitebox development has moved on to Whitebox Workflows Next Gen"）。
- **类型判定**：**GIS 水文/地形分析工具，不是地貌演化模型**（无时间演化侵蚀过程）。

### 8.2 Whitebox Next Gen

- **官方仓库**：https://github.com/jblindsay/whitebox_next_gen（O-30-08）
- **定位**：从零重构的下一代地理空间分析平台（纯 Rust、全栈自研 I/O/投影/拓扑）；含 Python/R/QGIS 前端（`whitebox_workflows` / `whiteboxworkflows` / QGIS 插件）。
- **工具**：700+ 工具，含流向与汇流：D8 Pointer、D-Infinity Pointer、FD8 Pointer、Rho8 Pointer、MD-Infinity Flow Accumulation。
- **许可**：open-core——后端与多数工具开源（仓库含 LICENSE-MIT 与 LICENSE-APACHE），另有付费扩展 `wbtools_pro`（位于 OSS workspace 之外）。
- **专长**：明确包含 "spatial hydrology"、"geomorphometry"。
- **类型判定**：仍是 GIS 分析工具，不是 LEM。
- **适配性**：适合 ERO-02 的地形预处理/流向/汇流对照（如 D∞/MFD 等 Stage 29 未实现的流向算法可在后续用其做参照）。

---

## 9. 工具类型区分（关键，审核要求覆盖）

| 类别 | 工具/组件 | 能否回答"侵蚀如何随时间演化" |
|---|---|---|
| GIS 地形分析 | WhiteboxTools、Whitebox Next Gen（流向/汇流/流域等） | 否（静态地形分析；不是 LEM，也不是完整水流求解器） |
| 水文汇流分析 | Whitebox D8/D∞/FD8/Rho8/MD∞、GRASS `r.watershed`、Stage 29 D8 汇流 | 否（几何流路/汇水面积；不是水深/流量水动力） |
| 二维地表水流计算 | Landlab `OverlandFlow`/`OverlandFlowBates`（浅水近似）、`KinwaveImplicitOverlandFlow`（运动波）、GRASS `r.sim.water`（Saint Venant+SIMWE） | 是（事件尺度水深/流量/时间演化，但非长期地貌演化） |
| 河流侵蚀计算 | Landlab `StreamPowerEroder`（SPL 下切）、CHILD/Badlands/FastScape/CAESAR 的河流侵蚀模块 | 是（长期下切/剖面演化；SPL 为经验关系） |
| 泥沙输运 | MPM/Exner 等（Stage 28 公式）；Badlands/CAESAR 含泥沙输运沉积；Landlab StreamPowerEroder **不含** | 视实现（需泥沙守恒账本） |
| 长期地貌演化 | CHILD、Badlands、FastScape、CAESAR-Lisflood | 是（长期地形演化） |

**结论**：不能把有汇流分析能力的 GIS 软件直接归类为完整地貌演化模拟器；也不能把水流组件（OverlandFlow）与侵蚀组件（StreamPowerEroder）混为一类。

---

## 10. 输入/输出格式与真实 DEM 支持

| 工具 | 输入格式 | 输出格式 | 真实 DEM | 时间序列导出 |
|---|---|---|---|---|
| Landlab（含 OverlandFlow/Kinwave） | 网格字段/numpy/栅格 | 字段/数组/栅格（水深、流量、水面梯度等） | 支持（非等距适配未验证） | 支持（记录时间步） |
| CAESAR-Lisflood | DEM 栅格 + 降雨/参数 | 高度场/沉积栅格 | 支持（版本待核） | 支持（版本待核） |
| CHILD | TIN/DEM + 边界 | 高度场（可转 VTK） | 支持 | 支持 |
| Badlands | 网格/DEM + 构造/气候 | 高度场/沉积/层序 | 支持 | 支持 |
| FastScape | xarray 数据集 | xarray/栅格 | 支持 | 支持 |
| GRASS r.sim.water | 栅格（高程/降雨盈余/糙率） | 栅格（水深/流量） | 支持 | 支持（多时间步输出） |
| Whitebox | 栅格 DEM | 栅格 | 支持 | 否（静态） |

---

## 11. 安装与运行难度（基于官方资料的定性判断，未实测）

- **Landlab**：pip/conda 易装；有 Stage 29 已用环境，**最容易**。
- **FastScape**：pip 可装，依赖 xarray-simlab + fastscapelib（GPLv3），**较易**（许可需注意）。
- **Badlands**：Python + 较多依赖（meshplex 等），**中等偏难**。
- **GRASS GIS**：需装 GIS 软件或 Docker，**中等**。
- **WhiteboxTools**：单可执行文件 + Python wrapper，**易**。
- **CHILD**：C++ 源码编译，**较难**（有历史编译问题）。
- **CAESAR-Lisflood**：需核实官方仓库/编译，**较难**（官方仓库 404）。

---

## 12. 与 Blender / Three.js / Remotion 的集成潜力

| 工具 | 集成路径 | 潜力 |
|---|---|---|
| Landlab / FastScape | Python 离线算 → 导出高度场/流量场 JSON → Blender/Three.js 读取 | 高（FastScape 需注意 GPLv3 依赖） |
| Badlands / CHILD / CAESAR-Lisflood | 离线算 → 导出栅格/序列 → 转 JSON | 中（数据量大、依赖多） |
| GRASS r.sim.water | 栅格输出 → 导出 | 中高 |
| Whitebox / Whitebox Next Gen | 栅格预处理/对照 | 中（非演化，仅辅助） |

所有工具均**不进入 JS 运行时**；Three.js 只做预计算数据的受控展示（Stage 28 课程边界）。

---

## 13. 本阶段不能证明的内容

1. 未安装、未运行任何工具；仅官方仓库 README、官方文档、CSDMS 条目、Landlab 源码 docstring（含 OverlandFlow/KinwaveImplicitOverlandFlow）静态核对，以及 Crossref 论文元数据核对。
2. CAESAR-Lisflood 官方仓库 2026-12-17 访问返回 404，许可/当前版本细节待后续核实；未安装运行。
3. FastScape 依赖许可（GPLv3）的法务合规性未审查；本报告只做事实记录与使用建议，不作法律保证。
4. 所有"安装难度"为定性判断，未经实测。
5. 未做任何工具输出与本项目数据的数值对照；Landlab OverlandFlow 对 Stage 29 非等距网格的适配未验证。
6. 未运行解析解/基准对照或水量守恒测试。

真实性等级保持 **R0_RESEARCH**。
