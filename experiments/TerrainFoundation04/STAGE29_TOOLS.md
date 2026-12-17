# STAGE 29 成熟工具调研与实际对照

> 阶段：Stage 29 / ERO-01；分支：`learning/terrain-foundation-04`
> 调研/核验日期：2026-12-17（Asia/Shanghai）；工具运行发生在临时环境 `E:\Temp\tf04-tools-venv`（不写入仓库）
> 真实性等级：**P1_KINEMATIC_MASS_TRANSFER**；工具对照只验证小算例的填洼/D8 汇流/O&O 边界差异，不证明真实流域水文精度
> 官方链接与许可索引见 `STAGE29_REFERENCES.md` O-01～O-07。

## 1. 结论先行（实际运行范围）

| 工具 | 官方/GitHub | 许可（核验） | 本阶段实际状态 | 适合用途 |
|---|---|---|---|---|
| **Landlab** | https://landlab.readthedocs.io/ ；https://github.com/landlab/landlab | **MIT** | **已安装 2.12.0 并实际运行** `PriorityFloodFlowRouter(fill)` + `FlowAccumulator(D8)`；LL-01～03 三项数值对照 + LL-04 语义核对，综合 4/4 通过 | **实际对照/学习基准**；离线 Python + JSON 交换 |
| **WhiteboxTools** | https://www.whiteboxgeo.com/ ；https://github.com/jblindsay/whitebox-tools | open-core 发行版/旧仓库 **MIT**；Python frontend `whitebox` 2.3.6 MIT（PyPI） | **已安装 `whitebox 2.3.6` + 二进制 `WhiteboxTools v2.4.0` 并实际运行 CLI**；`FillDepressions` 1 项一致；D8 因边界策略不同不做相等断言；`BreachDepressions` 异常输出检测并拒绝 | **外部对照/预处理参考**；需清洗 ASCII 头并核验输出量级 |
| **Whitebox Next Gen** | https://github.com/jblindsay/whitebox_next_gen | 仓库含 `LICENSE-MIT` 与 `LICENSE-APACHE`（GitHub API 显示 NOASSERTION，需逐文件法务核对） | 仅调研，未安装/未运行 | 后续候选；需版本/许可/稳定性评估 |
| **RichDEM** | https://github.com/r-barnes/richdem ；https://richdem.readthedocs.io/ | **GPL-3.0**（官方仓库核验；不得当 MIT/BSD） | `richdem-rs 0.2.1`、`py-richdem 2.2.0rc3` 装在 venv；**未实际数值对照** | 学习参考；许可证需单独评估，不作直接嵌入式依赖 |
| **TauDEM** | https://hydrology.usu.edu/taudem/taudem5/ ；https://github.com/dtarb/TauDEM | **GPL v3**（`license.txt` 核验） | 仅调研，本地无 CLI，未安装/未运行 | 学习参考（MPI 流域工具链）；GPL 限制 |
| **GRASS GIS** | https://grass.osgeo.org/ ；https://grass.osgeo.org/license ；https://github.com/OSGeo/grass | **GPL** | 仅调研，本地无 CLI，未安装/未运行 | 学习参考（完整 GIS/水文模块）；GPL 限制 |
| **GDAL** | https://gdal.org/ ；https://github.com/OSGeo/gdal | **MIT** | `pip install --only-binary=:all: gdal` 在 Python 3.13 Windows 无匹配 wheel，本地无 `gdalinfo`；**未实际运行**，只参考官方文档与许可证 | 未来 DEM 读取/坐标/NoData/格式适配优先候选 |

**环境核验**：Node `v22.23.2`、Python `3.13.16`、Blender `4.5.10 LTS`、Chrome 可用；临时 venv：`E:\Temp\tf04-tools-venv\Scripts\python.exe`；实际安装包 `landlab==2.12.0`、`numpy==2.5.5`、`scipy==1.18.1`、`whitebox==2.3.6`、`richdem-rs==0.2.1`、`py-richdem==2.2.0rc3`。实际运行证据：`validation/landlab_comparison.json`（4/4 PASS：LL-01～03 数值对照 + LL-04 语义核对）、`validation/whitebox_comparison.json`（3/3 PASS，含 1 项异常检测）。

## 2. 逐工具调研

### 2.1 Landlab 2.12.0

- **官网/GitHub**：https://landlab.readthedocs.io/ ；https://github.com/landlab/landlab
- **许可证**：MIT（仓库核验）；依赖 `numpy`/`scipy` 等为 BSD 类许可（未做法务审核）。
- **维护状态/版本**：已安装实际运行 `landlab 2.12.0`；Python 3.13.16；PyPI 元数据要求 Python >=3.12（本阶段 venv 满足）。
- **DEM 数据格式支持**：本阶段实际用 `RasterModelGrid` + NumPy 数组传入 5×5/4×4 夹具；Landlab 有 ESRI ASCII 等示例加载能力，但本阶段未测试复杂 GIS 栅格格式。
- **填洼/破洼/流向/汇流**：实际运行 `PriorityFloodFlowRouter(depression_handler='fill', epsilon=False)` 与 `FlowAccumulator(flow_director='D8')`；Landlab 文档/组件提供多种 flow director（包括 D∞/MFD 接口），但本阶段**只实际运行 D8**，不把 D∞/MFD 写成已验证。
- **非等距网格/NoData**：**实际测试 `RasterModelGrid(xy_spacing=(100, 200))`**（LL-03），内部 2×2 汇流面积与我们的 `dx=100/dy=200` 结果一致；NoData/mask 数值对照未做。
- **输入输出/批处理**：Python 脚本/venv 运行，输入 NumPy/JSON、输出 JSON；Node 可通过子进程或离线文件交换，不需要嵌入浏览器。
- **Node/Blender/Three.js 集成**：作为 Python 离线参考最现实；导出 JSON/ASC 给 Node 管线；Blender/Three.js 不直接调用。
- **定位**：**实际对照/学习基准**（本次首选）。
- **实际结果（`scripts/compare_landlab.py`）**：
  - LL-01：5×5 pit 填洼逐格一致，仅中心 1 格变化，填高体积 400 m³；
  - LL-02：5×5 方网格内部 3×3 D8 汇流累积与贡献面积逐格一致；
  - LL-03：4×4、`dx=100/dy=200` 非等距内部 2×2 汇流累积与面积逐格一致（使 `cellArea=20000 m²` 正确进入结果）；
  - LL-04：3×3 节点控制面积手工解析（角 50/边 100/内 200 m²，总和 800=4A）与 `cell_area_at_node` 语义核对；Landlab core-node area 总和 200=(3−2)²A，边界 0，**不是与本阶段完整节点控制面积总和一致的数值对照**。
  - 限制：LL-01～03 只对照 3 个数值小算例，LL-04 为语义核对；Landlab 边界/平坦区默认处理与我们的 `open_edge` 不同，不能外推真实流域水文精度。

### 2.2 WhiteboxTools（open core）v2.4.0 / Python frontend 2.3.6

- **官网/GitHub**：https://www.whiteboxgeo.com/ ；https://github.com/jblindsay/whitebox-tools
- **许可证**：旧仓库/发行版 MIT；`whitebox` Python frontend 2.3.6 为 MIT（PyPI 元数据）；open-core 版本功能/许可需以发行版说明为准。
- **维护状态/版本**：实际安装 `whitebox 2.3.6`（pip），其内置二进制 `WhiteboxTools v2.4.0`；通过 `whitebox_tools.exe --version` 核验。
- **DEM 数据格式支持**：ESRI ASCII Grid 实测可用；官方支持 GeoTIFF 等栅格格式（本次未测）。**ASCII 头部尾随空格问题**：`FillDepressions` 输出 ASC 头部含尾随空格导致后续工具解析 panic；对照脚本做头部清洗后读取，不把工具原始输出直接当无异常结果。
- **填洼/破洼/流向/汇流算法**：实际运行 CLI `FillDepressions`、`D8Pointer`、`D8FlowAccumulation`、`BreachDepressions`；D8 实测；D∞ 工具在官方工具体系中有对应接口但本次未运行核验；MFD 未核验。
- **非等距网格/NoData**：**只接受单一 `cellsize` 方网格**（5×5 ASC），不支持把 `dx≠dy` 塞入同一 raster 做非等距对照；NoData 数值对照未做。
- **输入输出/批处理**：原生 CLI，适合 Node `child_process` 调用/批处理；但本次发现 wrapper 2.3.6 调用 `FillDepressions` 输出 `4.5e12` 量级异常大数，改用二进制 CLI 直接运行；`BreachDepressions` 输出 `-4.499e15` 级非物理异常值。因此任何结果必须做量级/范围/守恒检查，不能盲信。
- **Node/Blender/Three.js 集成**：CLI 子进程可接入 Node；输出 ASC/GeoTIFF 可再给 GDAL/Node，但不直接嵌入 Blender/Three.js。
- **定位**：**外部对照/预处理参考**，需严格 I/O 校验与许可证核对；不用于非等距网格对照。
- **实际结果（`scripts/compare_whitebox.py`）**：
  - WB-01：`FillDepressions` 与我们的 5×5 pit 填洼高程逐格一致，体积 400 m³；
  - WB-02：`D8Pointer`/`D8FlowAccumulation` 成功运行，但 WBT 不把全部边界单元强制为 outlet（如西南角累积 25），与我们的 `open_edge` 边界策略不同，**明确记录为策略差异，不伪造相等**；
  - WB-03：`BreachDepressions` 输出非物理异常，脚本检测 `plausible=false` 并拒绝采纳。

### 2.3 WhiteboxTools Next Gen（Rust）

- **官网/GitHub**：https://github.com/jblindsay/whitebox_next_gen （旧产品页链接 `https://www.whiteboxgeo.com/whitebox-tools-nextgen/` 2026-12-17 访问 404）。
- **许可证**：仓库含 `LICENSE-MIT` 与 `LICENSE-APACHE`；GitHub API 语言/许可字段标 `NOASSERTION`，说明多许可模式需要逐文件核对，不能简单写“MIT”。
- **维护状态/版本**：仅核验仓库/许可文件；未安装/未运行，不报告版本运行结果。
- **DEM 格式/算法/非等距/NoData/D8-D∞-MFD**：未实测；仅作为后续候选。定位：**学习/后续评估参考**。

### 2.4 RichDEM（v2.3.1 release；venv 安装 `richdem-rs 0.2.1` / `py-richdem 2.2.0rc3`）

- **官网/GitHub**：https://github.com/r-barnes/richdem ；https://richdem.readthedocs.io/（`https://www.richdem.org/` 2026-12-17 SSL 握手失败，未采用其页面作唯一依据）。
- **许可证**：**GPL-3.0**（官方仓库核验）；不得当作 MIT/BSD，也不应直接链接进需宽松许可的分发物。
- **维护状态/版本**：GitHub 最新 release v2.3.1；venv 记录安装 `richdem-rs==0.2.1`、`py-richdem==2.2.0rc3`，但**本阶段没有实际运行 RichDEM 数值对照**。
- **算法/格式/非等距/NoData/D8-D∞-MFD**：官方项目/文档定位为高程栅格处理（Priority-Flood、breach、流向/汇流等）；具体 D8/D∞/MFD 接口和 NoData/非等距支持未在本阶段实测，不作“已验证”声明。一般 DEM 栅格假设单一网格间距，非等距仍需适配器另算。
- **集成**：GPL-3.0 + Python/CLI；仅作学习参考，后续若采用需单独许可与验证评估。定位：**学习参考，未运行**。

### 2.5 TauDEM v5.5.0

- **官网/GitHub**：https://hydrology.usu.edu/taudem/taudem5/ ；https://github.com/dtarb/TauDEM
- **许可证**：**GPL v3**（仓库 `license.txt` 核验）。
- **维护状态/版本**：GitHub 最新 release v5.5.0（含 Win64 资产）；本地无 TauDEM CLI，未安装/未运行。
- **算法/格式**：面向流域的 MPI 工具链（PitRemove、D8/D∞ 流向与面积等，具体工具/参数以官方手册为准）；可处理 GeoTIFF/ASCII 等；D8 与 D∞ 为主，MFD 未核验。
- **非等距/NoData/批处理**：规则栅格工具链，单一 cellsize；NoData 支持随格式，但未实测；CLI/MPI 批处理适合大流域（未来）。本阶段未运行。
- **集成**：GPL v3，CLI 离线参考，不直接嵌入 Node/Blender/Three.js。定位：**学习参考**。

### 2.6 GRASS GIS 8.6.0

- **官网/GitHub**：https://grass.osgeo.org/ ；https://grass.osgeo.org/license ；https://grass.osgeo.org/grass-devel/manuals/r.watershed.html ；https://github.com/OSGeo/grass
- **许可证**：**GPL**。
- **维护状态/版本**：GitHub 最新 8.6.0 核验；本地无 GRASS 安装/CLI，未运行。
- **算法**：`r.watershed`（流向/汇流/流域，官方手册说明含单流向与多流向选项，本阶段未运行核验具体参数/版本行为）、`r.fill.dir`（洼地填充/排水方向）；D∞ 是否由其他模块提供未核验，不宣称已支持清单。
- **DEM 格式/非等距/NoData/批处理**：完整 GIS 栅格生态（GeoTIFF/ASCII 等，以官方手册为准）；规则栅格原生模型，非等距网格需专门处理；NoData 是 GIS raster 基本特性但本阶段未实测；可用 `grass --exec` 批处理（未运行）。
- **集成**：GPL + 重型 GIS 环境；只读参考/离线预处理候选，需许可审查，不嵌入 Node/Blender/Three.js。定位：**学习参考，未运行**。

### 2.7 GDAL（官方 latest v3.13.4 核验）

- **官网/GitHub**：https://gdal.org/ ；https://github.com/OSGeo/gdal
- **许可证**：**MIT**（仓库核验）。
- **维护状态/版本**：官方 latest v3.13.4 核验；本地无 `gdalinfo`/CLI，`pip install --only-binary=:all: gdal` 在 Python 3.13 Windows 无匹配 distribution 失败，**未实际运行**。
- **功能范围**：栅格/DEM 数据格式读取、栅格信息、坐标参考/重投影、NoData 处理；不是水文流向/填洼求解器（GDAL 的 `fillnodata` 是栅格插值填补，不是 Priority-Flood 水文填洼，不能混用）。
- **非等距网格**：GDAL raster GeoTransform 面向规则栅格/仿射变换；Stage 27 这种独立 `dx/dy` 教学网格仍需我们自己的契约适配层与坐标说明，不能把局部米制近似冒充完整 GIS 投影转换。
- **D8/D∞/MFD**：不提供地形流向求解；只作为数据 I/O/坐标层。
- **集成**：Node 可通过 CLI 子进程或社区绑定（如未来评估）接入；Blender/Three.js 通过导出中间格式；MIT 许可友好。定位：**未来 DEM I/O/CRS 首要候选；本阶段未运行**。

## 3. 对照夹具与验证结果（与验证文件一致）

| 夹具/文件 | 内容 | 对照结果 |
|---|---|---|
| `data/compare_square_5x5.json/.asc` | 5×5、dx=dy=10 m，中心 z=0，周边溢出 4/9 等；内部洼地 | Landlab LL-01 一致（400 m³）；WBT WB-01 一致（400 m³）；WBT `BreachDepressions` 异常拒绝（WB-03） |
| `data/compare_slope_5x5.json/.asc` | 5×5 方网格坡面 | Landlab LL-02 内部 D8 累积一致；WBT WB-02 成功运行但边界策略不同（不做相等断言） |
| `data/compare_nonuniform_4x4.json` | 4×4、`dx=100 m, dy=200 m` | Landlab LL-03 内部 2×2 D8 累积与面积一致；WBT 不支持非等距，未对照 |
| Stage 27 真实 DEM（只读） | 17×17、`dx=190.332348, dy=276.35` | 本阶段 Node 全链路验证（非外部工具）；真实窗口 open_edge 填洼 0 体积；哈希/源文件不变 |

## 4. 未能运行/异常与后续

- **GDAL/GRASS/TauDEM**：本地缺少 CLI/安装环境；`gdal` pip 在 Python 3.13 Windows 无 wheel。已通过官方文档核验许可证与能力边界；替代验证：Landlab + WhiteboxTools 实际运行 + Node 非等距实现。**不得写成这些工具已运行。**
- **WhiteboxTools 异常**：Python wrapper 2.3.6 `FillDepressions` 异常大数（`4.5e12` 量级）；直接 CLI `BreachDepressions` 输出 `-4.5e15` 量级异常；ASCII 头尾随空格导致解析问题。这些是在本环境/本次输入上观察到的实际异常，`validation/whitebox_comparison.json` 记录原始命令/输出摘要；不据此断言工具在所有平台/版本必然失效，但要求后续使用前做量级 sanity check 与版本核验。
- **D∞/MFD 对照缺口**：Landlab 等提供接口不等于本阶段实现或验证；本阶段仅 D8 数值实现，所有多流向方法留作 GAP-201。
- **许可证边界**：GPL-3.0（RichDEM）/GPL v3（TauDEM）/GPL（GRASS）仅适合学习/独立进程参考；若未来集成/分发，需要单独法务审查；Whitebox Next Gen 双许可需逐文件确认。详见 `STAGE29_GAP.md` GAP-204。