# STAGE33 工具与项目核查表

> 阶段：Stage 33 · ERO-05｜真实性：**R0_RESEARCH**（文档级核查，未安装、未运行、未集成）
> 核查日期：2026-12-18（Asia/Shanghai）｜分支：`learning/terrain-foundation-08`
> 规则：优先官方仓库/论文原文/官方文档；记录地址/版本/许可证/维护/依赖/运行条件；**未核实许可证的代码不得复制或直接集成**；**工具存在 ≠ 模型已验证**。
> 重要更正：Stage28 GAP 中"iSOSIA 许可未核实"已由本轮官方来源核实为 GPL-3.0（见下），但按任务约束 GAP-199 仍保持 OPEN（本阶段不做安装/版本锁定/数据往返/合规审查）。

## 1. 核查总表

| 工具/项目 | 官方地址 | 版本 | 许可证（核实状态） | 语言/依赖 | 维护情况 | 冰川/地貌能力 | 本阶段动作 |
|---|---|---|---|---|---|---|---|
| iSOSIA（Egholm / Scherler / GFZ） | 代码发布 `https://github.com/davidlundbek/iSOSIA`（Scherler & Egholm 2020 发布页）；研究版本 `https://github.com/annvrowan/isosia`；存档 DOI `10.5880/fidgeo.2020.032` | v3.4.3（GFZ 存档）；社区版本 3.4.7.c / spm-3.3.3r / spm-3.4.8 等 | **GPL-3.0**（已核实：GFZ Data Services 许可栏 + Zenodo 3.4.7.c 均标 GPL-3.0；© 2020 David L. Egholm） | 研究代码（C++ 类实现，具体语言/依赖以各 release README 为准，本轮未逐文件核对） | GFZ 2020 存档；研究版本 2024–2025 有 Zenodo 发布，活跃于科研项目 | 二阶浅冰近似（2nd-order SIA）冰流、碎屑产生/搬运、冰蚀地貌演化；用底部剪应力限制滑动速度 | **只读文献/发布页**；未下载源码、未复制、未安装。GPL-3.0 若未来集成须遵守 copyleft，另行合规审核 |
| goSPL / GOSPL（Salles et al., Sydney） | `https://github.com/Geodels/gospl`；文档 `https://gospl.readthedocs.io`；Zenodo `10.5281/zenodo.4319332` 等 | 仓库活跃提交至 2024–2026（master/dev）；Zenodo 多版本 | **GPL-3.0-or-later**（已核实：仓库 README "GPL v3 or later"、GitHub License 徽标） | Python + Fortran（meson 构建，conda 环境）；并行（HPC） | 活跃（截至 2026 有提交） | 全球/区域长期地貌演化、侵蚀—搬运—沉积、沉积盆地；含冰川相关过程需看具体模块/版本 | **只读**；未安装、未运行。GPL 组件集成须法务确认 |
| Glimmer / CISM | 旧版 `https://github.com/glimmer-cism/glimmer-cism-glimmer`；后继 `https://github.com/glimmer-cism/glimmer-cism2`；CISM `https://cism.github.io` | Glimmer 旧版 2009 前后；CISM 2.0.x | **GPL-2.0**（已核实：仓库 LICENSE/COPYING 徽标） | Fortran + netCDF + BLAS | 旧版停更多年；CISM 为活跃后继 | SIA 热机冰盖模型、EISMINT 基准验证（R-15） | 作为 **SIA 与基准的文献参考**；不下载、不集成 |
| derekpickell/ShallowIceApproximation | `https://github.com/derekpickell/ShallowIceApproximation` | 未标 release（10 commits） | **未在页面标明许可证 → 未核实** | Python | 低活跃（0 star） | 教学型 SIA（bed 高程、净降水、初始冰厚 → 冰演化） | **仅记录存在**；许可证未核实，不复制、不集成 |
| Blender | `https://www.blender.org/about/license/` | 本知识库基线 Blender 4.x（未安装，见下） | **GPL-2.0-or-later（源码）／GPL-3.0-or-later（二进制分发）**；Cycles 为 Apache-2.0（已核实官方许可页） | C/C++/Python（bpy） | 活跃 | 冰体/冰面/U 形谷/冰碛离线网格、材质、剖面、相机、渲染 | 本阶段仅规划表达方案；**本轮未安装、未运行**（沿用 Stage32 环境结论） |
| Three.js | `https://github.com/mrdoob/three.js`；LICENSE 原文核对于 `dev` 分支 | 知识库基线 `r160+`；仓内锚点 `REVISION=160`（Stage32） | **MIT**（已核实 LICENSE 原文：Copyright © 2010-2026 three.js authors） | JavaScript/WebGL | 活跃 | 冰厚场/冰面序列/剖面/通量/侵蚀色带/时间轴展示 | 本阶段仅规划；后续技术阶段消费同源数据，不宣称实时冰流求解 |
| Landlab / Fastscape / Badlands / AeoLiS | 见 `STAGE28_TOOLS.md`、`STAGE30_TOOLS_RESEARCH.md` | 见各阶段文档 | 见各阶段文档（Fastscape 顶层 BSD-3、组件 GPL-3；Badlands LGPL/GPL；AeoLiS GPL-3 等） | Python 为主 | 见各阶段文档 | ERO-01～04/06 参考；非本阶段核心 | 本阶段不复核（保护已归档成果）；引用不修改 |

## 2. 逐项说明

### 2.1 iSOSIA（重点核查）

- **定位**：基于二阶浅冰近似（2nd-order SIA）深度积分的冰川/冰盖演化模型；相对经典 SIA 考虑纵向与横向应力，用于陡峭山地冰川；用**底部剪应力限制滑动速度**，避免 SIA 中速度无限指数增长（来源：Egholm et al. 2011；GFZ 存档页；Rowan 版本 README）。
- **版本与发布**：GFZ Data Services 存档 v3.4.3（DOI `10.5880/fidgeo.2020.032`，2020）；Zenodo 研究版本含 3.4.7.c（DOI `10.5281/zenodo.15087313`，GPL-3.0）、spm-3.3.3r（`10.5281/zenodo.12666864`）、spm-3.4.8（`10.5281/zenodo.10959201`）。
- **许可证**：GFZ 存档页 "License & Rights" 明确 GNU GPL v3（29 June 2007），© 2020 David L. Egholm；Zenodo 3.4.7.c 标 GPL-3.0 only。**已核实**（文档级；未做代码级合规审查）。
- **能力**：冰流演化、冰蚀地貌、冰碛/表碛与宇宙成因核素 ¹⁰Be 拉格朗日粒子追踪（v3.4.3 说明）。
- **复用边界**：GPL-3.0 为强 copyleft；若未来复制/派生/链接进仓库，须做许可证合规审核（GAP-199 关闭条件之一）。**本轮不下载、不复制、不集成**，其存在不等于本项目模型已验证。
- **与本项目关系**：仅作"存在可用的二阶 SIA 研究模型"的文献事实；本阶段推荐路线 C 用的是经典 SIA（P2 教学），**不声称** iSOSIA 级别能力。

### 2.2 goSPL / GOSPL（重点核查）

- **定位**：Global Scalable Paleo Landscape Evolution，开源、GPL、并行 Python 数值模型，模拟全球/区域长期地貌与盆地演化（侵蚀—搬运—沉积）。
- **许可证**：GitHub 仓库 README 明确 "GPL-licensed"，License 文件为 GPL-3.0-or-later；Zenodo 记录另见 LGPL 标记（早期版本），以仓库当前 LICENSE 为准。
- **依赖/运行**：Python、Fortran、meson、conda 环境（environment.yml）；有 HPC/Docker/Singularity 配置；文档 readthedocs。
- **维护**：截至 2026 年仍有提交（master/dev）。
- **复用边界**：属于长期地貌模型，非冰川专门高阶模型；冰川相关能力须按具体模块/版本核对，本轮未逐模块验证；GPL 依赖合规待审（GAP-199/211 关联）。
- **本轮动作**：只读仓库页与 Zenodo 元数据；未安装、未运行。

### 2.3 Glimmer / CISM

- Glimmer（Rutt et al. 2009，R-15）是使用 SIA 的热机冰盖模型，通过 EISMINT 基准与解析解验证；旧仓库 `glimmer-cism-glimmer` GPL-2.0，约 2009 停更。
- CISM 2.0.x 为其后继，保留多数 Glimmer 能力；官网说明 Glimmer1.x 配置文件通常可用于 CISM2.x 但结果略有变化（操作重排）。
- **本轮动作**：作为"SIA 有成熟实现与基准"的文献证据；用于验证方案 V12 的对照设计参考；不下载、不集成。

### 2.4 Blender / Three.js

- Blender：官方许可页确认源码 GPL-2.0-or-later、二进制分发 GPL-3.0-or-later、Cycles Apache-2.0；**用 Blender 创作的图像/影片/`.blend` 归创作者所有**（与软件许可分离）。渲染表达不得提升过程物理等级。
- Three.js：LICENSE 原文为 MIT（Copyright © 2010-2026 three.js authors）；知识库基线 r160+，仓内已有 r160 投影实践（Stage32）。
- 本阶段均仅规划；未安装 Blender、未运行 Three.js 场景（沿用基线事实）。

## 3. 未核实/禁止事项

- `derekpickell/ShallowIceApproximation` 等未标许可证的仓库：**不复制、不集成**。
- 早期猜测的错误仓库路径（`arbitraryRandomNumber/iSOSIA`、`GrandModelling/GOSPL`、`glimmer-cism/glimmer-ng`）均返回 404；以本节官方地址为准，旧路径不再引用。
- GAP-199 关闭条件（本地安装、版本锁定、数据往返、许可合规审查）**本轮不满足**，保持 OPEN；Stage28 "iSOSIA 许可未核实"表述在本文件更新为"已文档级核实 GPL-3.0"，但不修改 Stage28 原文件。
- 不把任何工具的存在当作模型验证；不安装大型求解器、不运行高阶冰川模拟。

## 4. 关联

- 文献：`STAGE33_REFERENCES.md`（工具对应论文/DOI）
- 模型设计：`STAGE33_MODEL_DESIGN.md`｜GAP：`STAGE33_GAP.md`（GAP-196/199/211 关联）
