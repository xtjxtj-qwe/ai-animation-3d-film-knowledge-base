# Stage 32 工具与开源项目核查

> 核查日期：2026-12-17。本阶段**未安装任何第三方包、未复制任何第三方代码或资产**；以下区分“官方资料核对”与“实际运行”。

## 1. 本地环境实况

| 项目 | 实际状态 | 说明 |
|---|---|---|
| Node.js | **v22.23.4 可用** | 算法/测试/导出/投影脚本实际运行 |
| Python | **3.13.14 可用** | 环境探测；`scripts/verify_blender.py` 仅以普通 Python 做过只读载荷检查（7/7 PASS），**未在 Blender 中运行** |
| Blender | **未安装**（`blender` 不在 PATH） | Blender 三维资产/渲染未完成，如实记录 |
| WebGL/浏览器 CLI | 未使用/未验证 | 三维页为 Canvas 2D 矢量绘制，不是 WebGL 光栅 |
| Three.js | **仓库内 `artifacts/TC-001/node_modules/three` v0.160.1（MIT）可用** | 仅用于 Node 侧真实几何投影；未新增安装 |
| AeoLiS | 未安装/未运行 | 仅官方文档与 GitHub 资料核查；GPL-3.0 |
| Landlab | 未安装/未运行 | 仅官方 README 与 CSDMS 清单核查；MIT |
| Gaea / World Machine / Houdini | 未安装/未验证 | 商业/EULA 程序化工具；本阶段未使用 |

## 2. AeoLiS（重点参考）

### 2.1 官方来源与版本

- 官方文档：https://aeolis.readthedocs.io/en/latest/ （页面标题显示 “AeoLiS 2.0.0 documentation”，What’s New 列到 v2.1.2 July 2023）
- 官方仓库：https://github.com/openearth/aeolis-python
- README 引用条目：de Vries et al. (2023), AeoLiS (Version 3.0.1) [Computer software]；README 要求 Python 3.9+、pip 22+、netCDF4。
- **许可证**：GitHub License API 返回 `GNU General Public License v3.0`（GPL-3.0）。
- 版本口径说明：在线文档标题与 README 引用版本号不一致（2.0.0 vs 3.0.1），本阶段只做资料核查，未安装锁定版本；任何集成前必须锁定具体 release 并做法务审查。**GPL-3.0 代码不得未经审查直接复制进本项目。**

### 2.2 官方模型要点（来自官方 Model description / Numerical implementation 页面）

1. **定位**：过程模型，用于供给受限（supply-limiting）显著的沿海风沙输运；支持的供给限制包括土壤含水率、沉积物分选与护甲、床面坡度效应、空气湿度、粗糙元。
2. **平流—松弛方程**：
   - 1D：`∂c/∂t + u_z ∂c/∂x = E - D`，`c` 为空气中单位面积泥沙质量 kg/m²。
   - `E - D = min(∂m_a/∂t, (c_sat - c)/T)`，`T` 为适应时间尺度（原文称常用约 1 s）。
   - 饱和质量 `c_sat = max(0, q_sat/u_z)`；`q_sat` 采用 Bagnold 型经验式并含粒径/风速阈值与经验系数。
3. **起动阈值**：`u*th = f_moisture · f_roughness · f_salt · u*th,0`，基础 `u*th,0 = A sqrt((rho_p-rho_a)/rho_a · g d_n)`（Bagnold 1937）；本阶段仅实现基础式，未实现湿度/粗糙元/盐分修正因子。
4. **二维与风向**：2D 平流—松弛方程 `∂c/∂t + u_z,x ∂c/∂x + u_z,y ∂c/∂y = (c_sat-c)/T`。由于切应力扰动理论只能沿风向平行方向估计，AeoLiS 每个时间步将计算网格旋转到当前风向（`set_computational_grid` → 填充/插值 → 扰动 → 转回），以支持任意风向。
5. **数值方案**：默认是守恒型 Euler 后向隐式（稀疏线性系统，按粒级升序分块求解）；旧版非守恒显式迎风尚式受 CFL 限制；隐式版本称为无条件稳定；多组分供给约束通过权重回代迭代。原文还注明 TVD 尚未实现、部分项被忽略等限制。
6. **输入/输出**：文档列出输入文件 `aeolis.txt`、`x.grd`、`y.grd`、`z.grd`、`veg.grd`、`mass.txt`、`wind.txt`、`tide.txt`、`wave.txt`、`meteo.txt` 等；输出与模型状态见官方 Model state/output 页面。
7. **对本阶段的意义**：验证了我们“饱和松弛 + 供给上限 + 分步风向”的建模路线与 AeoLiS 思路同源；但本阶段实现是自写的独立教学降阶模型（无多组分、无湿度、无地貌反馈求解、显式准稳态），**不能声称与 AeoLiS 做了数值对照或代码兼容**。

### 2.3 是否值得集成

- 建议作为**方法参考与后续外部对照候选**；若要实际对照，需在独立环境安装锁定版本、按 GPL-3.0 评估分发边界，并为本项目的 `terrain-erosion-grid-v1` 写适配层，不在 Stage32 本轮执行（GAP-199 仍 OPEN）。

## 3. Landlab

- 官方仓库：https://github.com/landlab/landlab ，README 明确 MIT License，定位为地球表面动力学数值建模组件库。
- CSDMS Wiki 组件页（搜索结果，版本显示 2.12.0）列出 53 个组件（如 ChannelProfiler、ChiFinder、DepthDependentDiffuser、FlowAccumulator、GrainHill、GroundwaterDupuitPercolator、HyLands 等）。
- **核查结论**：在已核对的 Landlab 官方 README 与 CSDMS 组件清单页面中**未发现风成/沙丘/风蚀专用组件**；不能因为 Landlab 支持地貌演化就推断它有完整风沙模型。未安装源码逐一核对，此结论限定于已查页面。若后续需要，可借鉴其“统一网格 + 可插拔组件”的工程结构，但不能直接当作风沙求解器。

## 4. 其他工具

| 工具 | 性质 | 对本阶段的作用 | 结论 |
|---|---|---|---|
| Blender 程序化沙丘/粒子 | 三维几何/动画软件；几何节点与粒子可做视觉表达，但不自动满足质量守恒物理 | 若能运行可离线渲染高度场/剖面/风向；本环境未安装 | 未执行；不伪造截图；后续环境具备时可用 `scripts/verify_blender.py` 在 Blender 内做只读数据校验（本阶段仅普通 Python 运行过该脚本） |
| Three.js | 浏览器三维库（本地 r160 MIT） | 本阶段以 Node 侧几何投影 + Canvas 2D 完成同源时间序列/剖面/通量显示；非 WebGL 光栅 | 实际使用（投影）；不宣称 WebGL 渲染 |
| Gaea Dunes 节点 | 商业程序化地形工具 | 可生成视觉沙丘形态，不提供可验证风沙质量守恒 | 未安装/未验证；仅作外观参考 |
| World Machine Dunes | 商业程序化地形工具 | 同上，偏地形生成与侵蚀外观 | 未安装/未验证；仅作外观参考 |

## 5. 成熟工具比较与建议

| 维度 | AeoLiS | Landlab | Blender/Three.js | 本阶段自写教学模型（含 1D 沙板 CA 对照） |
|---|---|---|---|---|
| 物理完整度 | 高（多组分、供给限制、隐式守恒、旋转网格） | 地貌组件框架；未见风沙专用组件 | 几何/渲染强，物理需自建 | 低—中（单一组分、经验闭合、显式） |
| 质量守恒 | 守恒离散（默认） | 取决于组件 | 不保证 | 连续模型账本闭合；1D 沙板 CA 整数账本精确闭合（测试 62/62） |
| 可审计/可复现 | 需安装与版本锁定 | 需安装 | 投影可复现；WebGL/Blender 未运行 | 零新增依赖，Node 直接运行 |
| 许可证风险 | GPL-3.0（复制需审查） | MIT | Three.js MIT；Blender GPL（软件使用） | 仓库内自写 |
| 本阶段建议 | 参考/后续独立对照 | 暂不集成 | Three.js 投影已用；Blender 待环境具备再补 | 作为教学基准保留 |

> 工具核查未改变 GAP-199 的 OPEN 状态；未做安装、版本锁定、数据往返与法务审查。
