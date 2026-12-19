# V12-CISM 独立参考模型可行性调研

> 阶段：Stage 33 · ERO-05｜状态：**V12-CISM = NOT_RUN**（调研完成，未安装、未运行、未对照）
> 分支：`learning/terrain-foundation-08-v12-m6-01`｜调研日期：2026-12-19
> 数据来源：CISM 官方站、官方 GitHub 仓库、GMD 论文、已有 `STAGE33_TOOLS.md`/`STAGE33_REFERENCES.md`。
> 声明：Bueler 解析验证 PASS **不代表** CISM 对照通过；原始 V12 整体不冒充完整 PASS。

## 1. 官方版本与仓库

| 项 | 结果 | 来源 |
|---|---|---|
| 官方站 | `https://cism.github.io/`、`https://cism.github.io/download.html` | 官网 |
| 当前发布 | **2.0.x**（download 页原文 "The current release is **2.0.x**"） | 官网 download |
| 官方仓库 | `https://github.com/CISM/cism`（注意：不是 `cism-group/cism`，该路径 404） | 官网 download 链接 |
| 旧 Glimmer | `https://github.com/glimmer-cism` 组织（Glimmer1.x / Glimmer-CISM） | 官网 |
| 论文版本 | CISM **v2.1**（Lipscomb et al. 2019, GMD 12, 387–424, DOI 10.5194/gmd-12-387-2019）；v2.0 为 2014 前代 | GMD 论文 |
| 谱系 | 始于 Glimmer（Bristol）；CISM 为其后继，作为 CESM 冰盖分量 | 官网/GMD |

**版本差异结论**：官网发布页标 2.0.x，GMD 论文描述 2.1（开发版/后续版本）。若安装须锁定具体 release 并回填 SHA；本轮未安装。

## 2. 许可证

- 官网首页原文：CISM "is open-source software licensed under the **GNU Lesser General Public License (LGPL)**"（链接至 gnu.org lgpl）。
- 既有 `STAGE33_TOOLS.md` 记为 **GPL-2.0**（来自旧 Glimmer/Glimmer-CISM 仓库 LICENSE 徽标）。
- **口径差异需保留**：官网 CISM 标 LGPL，旧 Glimmer 仓库标 GPL-2.0；两者不同，不可混写。本轮以官网为准记 CISM=LGPL，并注明旧 Glimmer=GPL-2.0 的历史记录。GMD 论文仅标 "open-source"，未给代码许可全文。
- 若后续集成，须读实际仓库 `LICENSE` 文件做最终合规判定（GAP-199/211 仍 OPEN）。

## 3. 运行环境要求

| 项 | 要求 | 来源 |
|---|---|---|
| 语言 | Fortran 90/95 + 扩展 | 官网/GMD |
| 构建 | CMake（2.0 起替代 Autotools）；GNU Make；Fortran 编译器 | 官网/GMD §4.6 |
| 依赖 | NetCDF（I/O）；Python + 若干模块；并行需 MPI；可选 Trilinos（需自行编译链接） | GMD §4 |
| 平台 | Mac/Linux 笔记本→集群；大尺度 HPC（数百~数千核） | 官网/GMD |
| 网格 | 结构化矩形网格，无自适应变分辨率 | GMD §4 |
| 可重复性 | 同平台同核数逐位一致，支持 restart | GMD §4 |

**当前 WorkBuddy 环境评估**：Windows（win32）+ Node 22；无 Fortran 编译器/CMake/NetCDF/MPI 的本项目锁定环境。安装 CISM 需引入 Linux 迁移或 MSYS2/Cygwin 工具链 + netCDF/Fortran 编译依赖，属于"大量编译依赖 + 环境迁移"，按任务约束**不得强行安装**。

## 4. 一维 SIA / Bueler 类测试可用性

- CISM 有 **Glide**（串行浅冰 SIA dycore，源自 Glimmer）与 **Glissade**（高阶并行 dycore）。
- GMD 论文 §5 明确列有解析解测试：**Halfar (1983)/Bueler et al. (2005)** 平坦底床、零积累 SIA 解析解。
  - 论文公式：`H(t,r)=H0(t0/t)^(1/9)[1−((t0/t)^(1/18) r/R0)^(4/3)]^(3/7)`（n=3，**径向 2D**，`t0=(1/(18Γ))(7/4)^3 R0^4/H0^7`）。
  - 算例：H0=500√2≈700 m，R0=15√2≈21 km，2 km 网格，积分到 200 年。
  - 结果：Glide（SIA，5 年步）rms 6.43 m、max 32.8 m；Glissade（SIA，1 年步）rms 9.06 m、max 34.2 m；误差主要在冰缘附近。
  - 测试目录含 README 与 Python 脚本（设置初值/运行/分析）。
- **关键差异**：论文测试为 **2D 径向**（γ=1/9），当前求解器为 **1D 条带**（γ=1/11）。两者不是同一解析解，不能把 CISM 的 2D 结果直接当本 1D 对照；若要对照需构造 1D 等价配置或在 CISM 中跑条带初值，需另行设计。
- 是否存在"可直接复用的 Bueler 1D 测试"：本轮未拿到 CISM 源码（未安装），无法逐文件确认；GMD 论文只证明存在 Halfar/Bueler 类解析测试（2D 径向）。状态：**待确认**。

## 5. 方程/参数/边界/数值方法比较

| 维度 | Stage33 当前模型 | CISM（Glide/Glissade） |
|---|---|---|
| 冰流方程 | 1D SIA，深度积分 q_def=−[2A/(n+2)](ρg)^n H^(n+2)\|∇s\|^(n−1)∇s | SIA（Glide）；高阶 BP/L1L2/SSA/DIVA（Glissade） |
| 厚度演化 | 显式守恒面通量差 + 自适应子步 | Glide 隐式扩散；Glissade 一阶上风/增量重映（IR），守恒保单调 |
| 温度 | 恒温、A 常数 | 热力学耦合，A(T)=a·exp(−Q/RT*)，垂向扩散+内耗散 |
| 滑动 | Weertman 型经验（M3） | βu_b 线性底摩擦 + 高压/海洋边界 |
|  SMB | β(bed+H−ELA)（M2） | 外部气候/GLINT 耦合 |
| 侵蚀/沉积 | 经验功率律 + 概念账（M4/M5） | 不在 CISM 核心 |
| 边界 | closed/flux/open（1D 面） | 结构化网格边界 + coupling |
| 时间步 | dt≤min(safety·2/Rmax, source_dt_cap)，经验性 | IR 受 CFL 限制；Glide 隐式可长时步 |
| 单位 | SI（s, m, Pa） | 模型年/配置单位（需核对转换） |
| 真实性 | P2 教学近似 | 成熟科研模型（用于格陵兰/南极） |

**结论**：方程族相同（SIA），但维度、时间离散、温度处理、边界与耦合均不同；直接对照需严格对齐单位、初边值与 dycore，工作量远超本任务范围。

## 6. 安装成本与决策

- 需要：Fortran 编译器 + CMake + NetCDF + Python + (可选 MPI/Trilinos)，Windows 下还需 Linux 兼容层或原生构建验证；大型下载与编译链。
- 按任务约束（"如需大量编译依赖、Linux 环境迁移或大型数据下载，不得强行安装"）→ **决定不安装**。
- 轻量替代：Bueler 解析解已在 `V12-BUELER-1D` 独立实现并通过（见 `STAGE33_V12_BUELER_VALIDATION.md`），为当前 1D 求解器提供解析基准。CISM 对照作为独立子项保持 NOT_RUN。

## 7. 状态与剩余限制

| 子项 | 状态 | 说明 |
|---|---|---|
| V12-BUELER-1D | **PASS** | 32 项检查，1D 条带解析解 |
| V12-CISM | **NOT_RUN** | 调研完成，未安装/未运行/未对照 |
| 原始 V12 整体 | **未完整关闭** | 不冒充完整 PASS；GAP-196/211 保持 OPEN |
| 真实冰川数据验证 | 未做 | 不宣称 |

后续若要做 CISM 对照：锁定 release → 读 LICENSE 合规 → 在 Linux 环境构建 Glide → 构造 1D 条带初值（或接受 2D 径向仅作定性）→ 单位/网格对齐 → 逐位对照 → 回填本报告并单独审批。在此之前 `V12-CISM` 保持 NOT_RUN。
