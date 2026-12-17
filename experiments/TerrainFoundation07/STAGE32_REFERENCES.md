# Stage 32 参考文献

> 引用优先沿用 Stage28 的 R-12、R-13；工具与官方资料为 2026-12-17 实际访问核对。未引用博客作为结论依据。

| 编号 | 作者/机构 | 年份 | 标题 | DOI / 官方链接 | 支持的结论/用途 |
|---|---|---|---|---|---|
| R-12 | R. A. Bagnold | 1941（1971 重印） | The Physics of Blown Sand and Desert Dunes | https://doi.org/10.1007/978-94-009-5682-7 | 起动摩阻速度阈值形式、Bagnold 型质量通量 `q=C_B (rho_a/g) u^3`；经验系数非普适 |
| R-13 | J. F. Kok, E. J. R. Parteli, T. I. Michaels, D. Bou Karam | 2012 | The physics of wind-blown sand and dust | https://doi.org/10.1088/0034-4885/75/10/106901 | 风沙起动/跃移/悬移、饱和长度、粉尘限制的现代综述；限定经验公式适用边界 |
| R-14 | AeoLiS Development Team（de Vries, Hallin, van IJzendoorn, van Westen, Cohn, Strypsteen, Skaden, Agrawal, Garcia Alvarez） | 2023（README 引用 v3.0.1） | AeoLiS — process-based model for supply-limited aeolian sediment transport | 文档 https://aeolis.readthedocs.io/en/latest/ ；仓库 https://github.com/openearth/aeolis-python | 平流—松弛方程、`c_sat`、供给限制、阈值修正因子、旋转计算网格处理风向、守恒隐式数值方案；GPL-3.0 |
| R-15 | Landlab Development Team | 版本见仓库/文档 | Landlab — open-source Earth surface dynamics | https://github.com/landlab/landlab ；组件清单 https://csdms.colorado.edu/wiki/Landlab | MIT 许可；地球表面过程组件库；已查页面未发现风成/沙丘专用组件 |
| R-16 | Three.js | 本地 0.160.1 / r160 | Three.js JavaScript 3D library | https://threejs.org/ ；仓库内 `artifacts/TC-001/node_modules/three` | 本地 MIT 包；用于 Node 侧几何投影（`Vector3.project` / `PerspectiveCamera`），非 WebGL 光栅渲染 |
| R-17 | Stage 28（本知识库） | 2026-12-17 | STAGE28_ALGORITHMS.md §5 / STAGE28_REFERENCES.md §3.7 | 仓库 `experiments/TerrainFoundation03/` | ERO-04 公式基线、术语与限制；本阶段未修改 Stage28 |
| R-18 | Stage 29（本知识库） | 2026-12-17 | STAGE29_DATA_CONTRACT.md / `src/grid_contract.js` | 仓库 `experiments/TerrainFoundation04/` | `terrain-erosion-grid-v1` 网格契约、非等距 dx/dy、采样布局、控制面积权重、NoData；只读复用 |
| R-19 | B. T. Werner | 1995 | Eolian dunes: computer simulations and attractor interpretation | Geology 23(12), 1107–1110；https://doi.org/10.1130/0091-7613(1995)023%3C1107:EDCSAA%3E2.3.CO;2 | 沙板式元胞自动机：随机取板、定向搬运、按落点有无沙的沉积概率与背风阴影区沉积；本阶段仅实现 1D 简化子集，未复制原文完整规则 |
| R-20 | H. Nishimori, N. Ouchi | 1993 | Formation of ripple patterns and dunes by wind-blown sand | Phys. Rev. Lett. 71, 197；https://doi.org/10.1103/PhysRevLett.71.197 | 风成沙纹/沙丘的简化离散格子模型族；仅用于模型族定位，未实现其具体规则与参数 |
| R-21 | T. Barchyn 等（WDUNE / OpenGMS 模型条目） | 2011/2021 | A new tool for modeling dune field evolution based on an accessible, GUI version of the Werner dune model（摘要与规则说明） | https://www.sciencedirect.com/science/article/abs/pii/S0169555X11005034 ；https://geomodeling.njnu.edu.cn/modelItem/6ef5cffc-24ba-44d6-9af9-3ec3bf70cf80 | 二级资料，用于核对 Werner 模型规则概述（沙板、阴影角 15°、`p_sand`/`p_bare`、休止角 30°）；本阶段未下载/运行 WDUNE，也未实现休止角 |

## 引用边界说明

- Bagnold 与 Kok 等用于公式形式、物理机制与限制说明，不表示本阶段参数已按这些文献完成标定；教学默认 `A=0.1`、`C_B=1.5` 等是合成值。
- AeoLiS 官方文档用于工具能力与模型结构核对；本阶段未安装/未运行 AeoLiS，未复制其代码，也未做数值输出对照。
- 未直接引用 Gaea/World Machine 官方文档作为物理依据；仅将它们列为程序化外观工具，未验证运行。
- R-19/R-20/R-21 用于元胞自动机对照模型的模型族与规则来源说明；本仓库 `src/ca_compare.js` 是自写的 1D 简化子集（无休止角、无横向耦合、无植被），不是对 Werner (1995) 或 Nishimori & Ouchi (1993) 完整算法的复现，也未使用其原始代码或参数标定。
