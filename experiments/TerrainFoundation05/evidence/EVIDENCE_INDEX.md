# STAGE 30 证据索引（ERO-02 水力侵蚀与河流地貌基础研究）

> 阶段：Stage 30 · ERO-02
> 分支：`learning/terrain-foundation-05`；真实性等级：**R0_RESEARCH**
> 日期：2026-12-17（Asia/Shanghai）
> 性质：本阶段为研究/知识整理阶段，**无算法代码、无侵蚀求解器、无三维资产**；证据为**官方资料核对 + 文档一致性检查**，不代表物理验证。

## 1. 证据类型说明

| 类型 | 含义 | 是否物理验证 |
|---|---|---|
| 官方仓库/文档核对 | 访问官方 GitHub README、官方手册、CSDMS 条目 | 否 |
| 源码 docstring 核对 | 阅读 Landlab `StreamPowerEroder` 源码 docstring | 否（仅公式/参数口径） |
| 学术文献题录/DOI 核对 | 沿用 Stage 28 Crossref 核验或题录级核对 | 否 |
| 文档一致性检查 | 文件存在、引用/GAP/保护结构 | 否（仅结构） |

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
| O-30-06 | FastScape 官方仓库 | 2026-12-17 | xarray-simlab 组件化 LEM、fastscapelib、Python、BSD-3-Clause（顶层）、v0.1.0 | https://github.com/fastscape-lem/fastscape |
| O-30-07 | WhiteboxTools 官方仓库 | 2026-12-17 | GIS 水文/地形分析后端、Rust、MIT（旧仓库）、**已标记 legacy 迁移 Next Gen** | https://github.com/jblindsay/whitebox-tools |
| O-30-08 | Whitebox Next Gen 官方仓库 | 2026-12-17 | 下一代 Rust GIS、open-core（MIT/Apache + 商业扩展）、700+ 工具、D8/D∞/FD8/Rho8/MD∞、Python/R/QGIS 前端 | https://github.com/jblindsay/whitebox_next_gen |
| O-30-09 | ScienceDirect Topics: RUSLE overview | 2026-12-17 | RUSLE 预测年均坡面面蚀、因子乘积形式 | https://www.sciencedirect.com/topics/earth-and-planetary-sciences/revised-universal-soil-loss-equation |

## 4. 学术参考证据（R-30-xx）

详见 `STAGE30_REFERENCES.md`。核验分级：

- **沿用 Stage 28 Crossref 已核验**：R-30-04、R-30-05、R-30-07、R-30-09、R-30-15。
- **无 DOI、题录交叉核对**：R-30-08、R-30-14。
- **题录级核对（未逐页核对原文）**：R-30-01、R-30-02、R-30-03、R-30-06、R-30-10、R-30-11、R-30-12、R-30-13、R-30-17。
- **检索线索级/待核验**：R-30-16（CAESAR-Lisflood 论文 DOI/卷期待核）。

## 5. 文档一致性检查证据

| 文件 | 说明 |
|---|---|
| `tests/check_stage30_docs.mjs` | 文档一致性检查脚本 |
| `validation/stage30_docs_check.json` | 检查结果（结构检查，非物理验证） |

检查范围：文件存在、关键章节/引用/GAP 编号/保护声明/真实性声明完整性。

## 6. 保护证据

- 分支：`learning/terrain-foundation-05`（从 `d93430a4e1ce7442d3448a551a1121145c8e88aa` 创建）。
- `main` 未修改：`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`。
- Stage 26/27/28/29 未修改；Stage 29 归档提交 `ac61dabbaf710233470267dbb91a32dc57e4b43f` 未改。
- GAP-182～207 及历史 GAP 全部保持 OPEN；新增 GAP-208～214 全部 OPEN。
- 未启动 Stage 31；未归档 Stage 30；未创建新仓库。

## 7. 未做/不能证明

1. 未实现任何侵蚀/输沙/床面演化求解器，未做参数标定与物理验证。
2. 未安装/运行任何工具（除阅读 Landlab 源码 docstring）；工具资料为官方资料核对。
3. 未产出任何三维资产或样片；未运行 Blender/Three.js/Remotion 的 Stage 30 版本。
4. 未做许可证法务合规审查。
5. 文档一致性检查不代表科学正确性。
