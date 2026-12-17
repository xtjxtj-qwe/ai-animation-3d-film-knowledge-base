# STAGE 28 成熟工具及 GitHub 项目对比（地貌侵蚀与沉积）

> 状态：**研究/课程设计完成（第一阶段），未写核心代码，未正式归档，等待独立审核**  
> 真实性：**R0_RESEARCH**（本文件为工具调研，不代表已集成/已用其生成验证资产）  
> 核验日期：**2026-12-17**（Asia/Shanghai）。许可证与维护状态以后续再次访问官方页面/GitHub 为准；未核实许可证的项目明确标注，不纳入代码集成候选。

## 0. 结论速览

- **适合直接学习/原型验证（离线）**：Landlab、Fastscape（注意顶层 BSD-3-Clause 与 Fastscapelib GPL-3.0 的许可差异）、Badlands（LGPL/GPL 混合，依赖重，先做只读研究）。
- **适合当前 Blender/Three.js 表达链**：Blender（离线网格/材质/动画验证）、Three.js（实时/浏览器 QA、交互展示）；两者本身都不是地貌侵蚀求解器，需外部数据或自研/移植受控算法。
- **只作为视觉/工作流参考，不引入自动化依赖**：Houdini HeightField、Gaea、World Machine（商业/闭源；Gaea EULA 尤其限制无头/服务化自动化，World Machine 有免费非全功能档）。
- **辅助预处理/观测工具**：BlenderGIS（DEM 导入与地理配准）、WhiteboxTools/Next Gen 与 RichDEM（填洼/流向/水文与地形分析，用于 DEM conditioning，不是时间演化侵蚀）。
- **专用过程参考**：AeoLiS（风沙输运，GPL-3.0）、iSOSIA（冰川地貌研究代码，许可未在本次页面核实，仅参考）、GOSPL（大尺度景观演化框架，需单独核验许可/依赖）。
- **核心判断**：没有单一成熟工具能同时满足“真实地形数据 + 可解释过程模型 + Blender/Three.js/Remotion 自动化 + 许可可控”。推荐路线是 **离线科学库做算法与基准 → 导出高度场/标量场序列 → Blender 做高质量离线资产/动画 → Three.js 做实时展示与 QA → Remotion 编排**；任何阶段都保留数据来源、许可、质量账本与真实性标签。

## 1. 对比总表

| 工具/项目 | 类型/许可（核验） | 维护/版本迹象（2026-12-17） | 核心路线 | 真实 DEM | 动态模拟 | 导出/集成 | 建议 |
|---|---|---|---|---|---|---|---|
| Blender | 开源 GPL v2+ / 当前版本兼容 GPLv3+ | 官方持续发布；GitHub 镜像 2026-12 活跃 | 建模/Geometry Nodes/Python/材质，无内置科学侵蚀求解器 | 经 Python/BlenderGIS/网格导入 | 关键帧/几何节点/外部序列（非科学求解） | `.blend`、网格、FBX/glTF/Alembic、渲染视频 | **直接使用**：离线资产/动画/验证 |
| Houdini HeightField | 商业闭源 SideFX；Apprentice/Indie 等限制档 | 持续商业发布 | HeightField Erode/Hydro/Thermal/Flow 等节点 | HeightField 文件/图像导入 | 节点随时间/帧演化 | HeightField、几何、USD/FBX/Alembic 等 | **工作流参考**：不引入自动化依赖 |
| Gaea | 商业闭源 QuadSpinner；有 Community 免费档 | 持续商业发布（Gaea 2/3 系列） | 节点式地形/Erosion/Thermal/Sediment 等 | 高度图/DEM 导入支持（按版本/文档核对） | 参数化/节点式侵蚀，非物理求解 | 高度图、遮罩、贴图、网格/引擎桥接 | **仅参考**：EULA 限制无头服务化 |
| World Machine | 商业闭源；Basic 免费非商业 | 持续发布（Dragontail Peak 等） | 节点式地形 + 侵蚀/热力/河道/3D VDM | 高度图导入 | 节点式演化（界面/批处理） | 高度图/遮罩/PBR 贴图/网格 | **仅参考**：视觉工作流对标 |
| Landlab | 开源 MIT（GitHub） | 2026-12 仍有推送；社区活跃 | Python 网格组件：flow routing、SPL、扩散、滑坡/侵蚀沉积等 | 支持 raster 网格与 DEM 读取 | 是（数组/时间步） | Python/NumPy 数组、NetCDF 等，需桥接 | **优先学习**：算法原型/基准 |
| Fastscape | 顶层 BSD-3-Clause（Fastscapelib 组件 GPL-3.0） | 顶层仅 52 commits；组件另有维护，依赖需复核 | xarray-simlab 组件化 LEM；隐式 SPL、扩散、沉积/海平面 | 支持网格/DEM 数组 | 是（高效时间步） | xarray 数据集；无 Blender/Three 原生 | **优先学习**：高效长期演化 |
| Badlands | 开源 LGPL-3.0/GPL-3.0 混合（按文件） | GitHub 206 stars；长期研究项目 | TIN 网格；坡度扩散、SPL/输沙容量、沉积、海岸/海洋、构造/海平面 | 支持真实初始地形/网格 | 是（长时间尺度） | HDF5/XDMF/VTK 类科学输出（按版本核对） | **参考/研究**：依赖重，不先集成 |
| Three.js | 开源 MIT | 2026-12-17 仍有推送；r187 发布（官方搜索） | WebGL/WebGPU 实时渲染；无侵蚀求解器 | 高度图/glTF/纹理可加载 | 着色器/顶点位移/计算管线，需自研 | Web 页面、glTF、Canvas/截图/帧 | **直接使用**：实时展示/QA |
| BlenderGIS | 开源 GPL-3.0 | 社区插件，持续维护 | DEM/GeoTIFF 导入、地理配准、底图 | 是（DEM/GIS 数据） | 否（数据导入/场景搭建） | Blender 场景/网格 | **按需使用**：真实 DEM 导入 |
| WhiteboxTools | 开源 MIT（旧仓库已标 legacy；Next Gen 另有仓库） | 原仓库 legacy；Next Gen 继续开发 | Rust 水文/地形分析：填洼、流向、汇流、流域 | 是（栅格 DEM） | 否（静态水文分析） | 栅格/命令行/Python runner | **预处理参考**：DEM conditioning |
| RichDEM | 开源 GPL-3.0 | 原仓库 2026-12 仍有提交记录；社区有维护 fork（richdem2） | C++/Python 高性能 priority-flood、流向/地形指标 | 是 | 否（分析/预处理） | 栅格/数组 | **预处理参考**：许可与 fork 需核对 |
| AeoLiS | 开源 GPL-3.0 | 活跃研究项目（GitHub 882 commits，v3.1.0rc1） | 过程型供给受限风沙输运（湿度、粒径、粗糙元等） | 网格/风场/地形输入 | 是（时间演化） | NetCDF/命令行/结果数组 | **风成参考**：只读研究，不直接内嵌 |
| iSOSIA（研究代码） | 论文公开代码；**许可证未在本次页面核实** | 研究代码归档，更新少 | 冰川地貌演化（SIA/二阶冰流、侵蚀） | 地形/气候输入 | 是（长时间尺度） | 研究数据/网格（需自行转换） | **仅文献参考**：不得直接集成 |
| GOSPL | 开源（GitHub 标注 GPL-3.0-or-later，需复核依赖） | 研究框架维护 | 大尺度源—汇景观演化、沉积/冰川模块 | 是 | 是（长时间尺度） | Python/HDF5 等 | **观察**：依赖与环境成本高 |

> 说明：表中“动态模拟”仅表示工具具备时间演化能力，不代表其物理保真度满足我们的教学标准；每个项目逐项调查见下文。

## 2. 生产型地形/影视工具

### 2.1 Blender

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://www.blender.org/ ；源码镜像 https://github.com/blender/blender |
| 开源与许可证 | 开源；Blender 为 GNU GPL 许可（官方 license 页面说明 GPL v2+ / GPLv3 兼容；商用输出与插件分发需遵守 GPL）。 |
| 最近维护 | 官方持续发布（4.x/5.x 周期）；GitHub 镜像近期仍有推送（API 核验 2026-12-10）。 |
| 核心算法/技术路线 | 网格建模、Sculpt、修改器、Geometry Nodes、Python API、着色器/材质；**没有内置地貌侵蚀科学求解器**（自带/第三方 add-on 的“Erosion”多为程序化/艺术化工具，需逐个核对）。 |
| 真实地形数据 | 可通过 Python 脚本导入高度场/CSV/DEM，或 BlenderGIS 读取 GeoTIFF/栅格；本身不管理 CRS/垂直基准。 |
| 动态模拟 | 可做关键帧、Geometry Nodes 参数动画、形态键、用 Python 逐帧写入高度场；没有原生物理侵蚀/泥沙求解。 |
| 导出 | `.blend`、网格、FBX/glTF/OBJ/Alembic、渲染帧/视频；可服务 Three.js（glTF）与 Remotion（渲染帧）。 |
| 集成 | 与 Three.js：glTF/烘焙/多分辨率网格；与 Remotion：离线渲染序列/分层素材；与 Python 科学栈：脚本导入高度场序列。 |
| 学习库价值 | **高**：Stage 26/27 已验证 Blender 资产检查/重开流程；未来用于离线高质量网格变形、材质分层、剖面/相机与成片验证；适合作为“最终表达层”和独立复算环境。 |
| 建议 | **直接使用**；不把它当作侵蚀算法来源；涉及 add-on 的算法必须单独标许可证与真实性。 |

### 2.2 Houdini HeightField

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | SideFX：https://www.sidefx.com/ ；HeightFields 文档：https://www.sidefx.com/docs/houdini/heightfields/index.html （商业闭源，无公开 GitHub 源码仓库） |
| 开源与许可证 | 闭源商业软件；SideFX 提供 Apprentice/Indie/Education/Commercial 等许可档，具体使用和渲染限制以 EULA 为准。 |
| 最近维护 | 持续商业版本迭代，HeightField 工具链为 Houdini 地形核心功能之一。 |
| 核心算法/技术路线 | HeightField 节点网络：Erode（流体/热力侵蚀）、Erode Hydro/Precipitation/Thermal、Slump、Flow/Flow Direction、Mask/Noise、地形层与遮罩；节点可逐帧演化，适合影视生产工作流。 |
| 真实地形数据 | HeightField 支持图像/高度场文件导入与纹理遮罩；真实 DEM 需先做地理配准、单位/范围转换（Houdini 不自动管理 GIS CRS）。 |
| 动态模拟 | 支持随帧/时间步求值，适合制作侵蚀演化过程动画；但参数是艺术可控节点，不应直接称为科学验证模型。 |
| 导出 | HeightField 图像/几何、点缓存、USD/FBX/Alembic 等（按模块/版本配置），可送往 Blender/其他 DCC。 |
| 集成 | 与 Blender：通过 USD/FBX/Alembic/高度图交换；与 Three.js：导出网格/贴图；与 Remotion：离线渲染素材。无免费可自动化的无头服务授权，不适合作为仓库自动测试依赖。 |
| 学习库价值 | **高（参考）**：研究其 HeightField Erode/Hydro/Thermal/Flow 的参数组织、分层遮罩与影视级工作流，用于设计我们的算法参数面板与镜头。 |
| 建议 | **工作流参考，不集成到自动化**；商业许可/成本/可复现性不适合当前开源知识库主链路。 |

### 2.3 Gaea

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://quadspinner.com/gaea / https://docs.quadspinner.com/ （闭源，无公开完整源码 GitHub） |
| 开源与许可证 | 闭源商业；Community 免费档有限制（如最高输出分辨率/版本能力），Pro/Indie 等为付费许可；EULA 限制将软件作为服务/无头自动化提供给第三方（具体条款以官方 EULA 为准）。 |
| 最近维护 | 持续商业发布（Gaea 2/3 系列迭代，界面/节点/GPU 计算不断更新）。 |
| 核心算法/技术路线 | 节点式地形设计：Erosion/Erosion2、Thermal、Sediment/Deposition、Dunes、Glaciation、Rock/Soil 分层、Warp/Noise、颜色/贴图输出；面向影视/游戏美术，过程真实度随节点与参数变化，非通用科学求解框架。 |
| 真实地形数据 | 支持高度图/DEM 导入作为地形底层（需按官方文档确认格式/尺度），可叠加程序化侵蚀；不承担测绘级 CRS/基准。 |
| 动态模拟 | 以参数化/节点式结果为主，可通过版本/参数变化导出序列；不是时间积分物理模拟引擎，不能直接当作演化动力学验证。 |
| 导出 | 高度图、遮罩、法线/颜色/PBR 贴图、网格与引擎 bridge；适合作为视觉参考/贴图资产来源（需遵守许可）。 |
| 集成 | 与 Blender/Three.js 通过高度图/网格/贴图交换；**因 EULA 与闭源，不设计为仓库自动生成/CI 依赖**；不能把节点结果当作物理真值。 |
| 学习库价值 | **中—高（视觉参考）**：学习专业地形美术的 erosion/sediment/dune 分层与材质输出规格，用于对照我们的可视化目标、防止把“节点效果”误称为物理模拟。 |
| 建议 | **仅参考，不集成**；如未来需要视觉对标，人工导出素材并记录版本/许可见 `STAGE28_GAP.md`。 |

### 2.4 World Machine

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://www.world-machine.com/ （闭源；官方文档/论坛，无公开核心源码仓库） |
| 开源与许可证 | 闭源商业；Basic 免费版非商业且高度图上限较低（官方页面：约 1025×1025），Professional/Standard 等付费档解锁更高分辨率与导出；具体以官方购买页/EULA 为准。 |
| 最近维护 | 持续发布（Ridge/Dragontail Peak 等版本迭代），地形/侵蚀工具仍是其核心卖点。 |
| 核心算法/技术路线 | 节点图：Erosion（标准/河道等）、Thermal Weathering、River/Lake、Coast、3D VDM（体素位移）等；面向高度图/贴图/网格生产，强调美术可控与导出。 |
| 真实地形数据 | 支持导入高度图/DEM；需手动处理坐标与比例，非 GIS 管理系统。 |
| 动态模拟 | 主要为静态地形生成与参数变化，不提供科学时间积分/质量守恒求解；可通过参数/版本批量导出近似序列。 |
| 导出 | 高度图/遮罩/PBR 贴图/网格；可导入 Blender/Unreal/Unity 等（具体格式按版本）。 |
| 集成 | 与 Blender/Three.js 通过高度图/网格/贴图交换；闭源/许可限制使其不适合作为仓库自动化依赖。 |
| 学习库价值 | **中（视觉参考）**：适合研究高度图工作流、地形分层与侵蚀外观、导出规范；不能作为物理算法基准。 |
| 建议 | **仅参考**；不以它生成实验真值。 |

## 3. 科学地貌演化与过程模型

### 3.1 Landlab

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://landlab.readthedocs.io/ ；https://github.com/landlab/landlab |
| 开源与许可证 | 开源；GitHub 标注 **MIT**。 |
| 最近维护 | 活跃社区；GitHub API 核验 `pushed_at` 为 2026-12-09，近期 issue/PR 活动持续。 |
| 核心算法/技术路线 | Python 网格建模框架 + 可组合组件（components）：网格/栅格、FlowAccumulator/D8/D-inf、DepressionFinderAndRouter（填洼）、StreamPowerEroder/FastscapeEroder、ErosionDeposition/SPACE、LinearDiffuser/非线性扩散、坡面/滑坡概率与侵蚀相关组件（具体组件名按版本核对）；适合做“单过程—多过程组合”的教学原型。 |
| 真实地形数据 | 支持 RasterModelGrid 读写栅格/DEM（如 ESRI ASCII 等，按版本），可把 Stage 27 的非等距/局部网格转换为规则网格进行教学；需显式处理 dx≠dy 与投影边界。 |
| 动态模拟 | 是；通过显式时间循环驱动组件与场更新，适合脚本化实验、敏感性分析和质量守恒检查。 |
| 导出 | NumPy 数组、NetCDF 等（由组件/自行保存）；不原生输出 Blender/Three.js 资产，需要 Python 胶水导出高度场/网格/标量场。 |
| 集成 | 与 Blender：Python 生成网格/序列后导入；与 Three.js：导出 JSON/二进制高度场或纹理；与 Remotion：间接通过 Blender/Three.js 帧序列。 |
| 学习库价值 | **最高之一**：模块边界清晰，适合学习 flow routing、SPL、扩散、沉积耦合与质量守恒；可用于给自研/移植算法建立基准。 |
| 建议 | **优先学习/离线原型**；不在当前 JS 运行时内嵌 Python；任何参数/边界需记录版本与来源。 |

### 3.2 Fastscape

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://fastscape.readthedocs.io/ ；https://github.com/fastscape-lem/fastscape |
| 开源与许可证 | 顶层 `fastscape` 仓库 **BSD-3-Clause**（README/LICENSE 核验）；其执行库 `fastscapelib` / Fortran 组件为 **GPL-3.0**（GitHub API 核验），组合分发/商用集成必须注意许可差异。 |
| 最近维护 | 顶层仓库规模较小（GitHub 约 80 stars、52 commits），组件库/依赖另有版本节奏；本次核验到文档仍可用，但近期提交活跃度不如 Landlab，使用前需锁定版本与环境。 |
| 核心算法/技术路线 | 基于 xarray-simlab 的组件化 Landscape Evolution Model（LEM）：流路由/隐式 stream power、hillslope diffusion、沉积/搬运、海平面/边界等；强调高效长期演化与可组合模型组件。 |
| 真实地形数据 | 以网格/数组/DEM 栅格为输入；需预处理投影/分辨率与边界，海平面等参数需自行设定。 |
| 动态模拟 | 是；以时间步/模型组件驱动高度场与沉积层演化，适合长时间地貌演化（非单次降雨流体动画）。 |
| 导出 | xarray Dataset/NetCDF（科学数据）；导出高度场/场序列后可由 Blender/Three.js 消费。无 Blender/Three.js 原生导出。 |
| 集成 | 与 Landlab 类似，离线 Python + 导出桥接；GPL 组件需在引入前单独做许可评估（若未来产品化不能直接复制）。 |
| 学习库价值 | **高**：适合学习高效隐式 stream power、组件组合、长期演化边界与沉积耦合；代码量相对小，便于理解。 |
| 建议 | **优先学习/离线原型**；先作为算法参考，不把其代码直接复制进仓库运行时代码。 |

### 3.3 Badlands

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://badlands.readthedocs.io/ ；https://github.com/badlands-model/badlands |
| 开源与许可证 | 开源；GitHub 页面显示 **LGPL-3.0 及 GPL-3.0（多许可文件，README 声明 LGPL-3.0-or-later）**；各文件/依赖需单独核对，不能用“单一 MIT”假设。 |
| 最近维护 | 长期研究项目（GitHub 约 206 stars、531 commits）；有版本发布与文档，但安装依赖较多，需按手册配环境。 |
| 核心算法/技术路线 | Basin and Landscape Dynamics：TIN 网格 + 长时间地表演化；hillslope 线性/非线性扩散、河流下切（Stream Power Law / Transport Capacity Law）、泥沙输运与沉积、波浪沿岸输沙、珊瑚礁/碳酸盐、浊流、构造水平/垂直位移、气候/海平面变化。 |
| 真实地形数据 | 支持真实初始地形/网格与构造/海平面情景；面向流域—海洋大尺度，不是小场景实时。 |
| 动态模拟 | 是；长时间尺度演化，输出沉积层序/地貌形态/沉积通量；适合研究“百万年尺度”而非单次滑坡动画。 |
| 导出 | 科学数据（HDF5/XDMF/VTK 类格式，按版本核对）供 ParaView 等后处理；导出高度场序列后可转 Blender/Three.js。 |
| 集成 | 与 Blender/Three.js 需要格式转换与简化；依赖重、安装复杂，不建议在 Stage 28 直接引入自动测试。 |
| 学习库价值 | **高（长期演化参考）**：可学习沉积汇、构造/海平面耦合、TIN 上的侵蚀—沉积系统；对照我们未来流域/海岸场景。 |
| 建议 | **参考/只读研究**；先读文档与案例，未来需要时在独立环境验证，不嵌入主流程。 |

### 3.4 AeoLiS（补充：风沙过程模型）

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://aeolis.readthedocs.io/ ；https://github.com/openearth/aeolis-python |
| 开源与许可证 | 开源 **GPL-3.0**（README 徽章与 pyproject 分类器核验）。 |
| 最近维护 | 活跃研究项目：GitHub 约 44 stars、882 commits，README 当前版对应 v3.1.0rc1（pyproject）。 |
| 核心算法/技术路线 | 过程型风沙输运：跃移/悬移、供给受限、土壤湿度、粒径分选/粗化、床面坡度、空气湿度、粗糙元等；适合海岸沙丘/风沙输运教学研究。 |
| 真实地形数据 | 网格化地形/风场/粒径/水位等输入（按配置），不是 GIS 数据管理工具。 |
| 动态模拟 | 是；时间演化，输出床面高度/输沙/粒径等。 |
| 导出 | NetCDF/数组结果、命令行输出；需自行导出高度场序列给 Blender/Three.js。 |
| 集成 | 离线 Python 研究；GPL-3.0 许可限制需评估；不能直接在浏览器运行。 |
| 学习库价值 | **高（风成算法参考）**：用于理解 saltation、供给限制、湿度/粒径参数如何影响沙丘/海滩演化；避免把“沙丘噪声”当风沙模拟。 |
| 建议 | **只读研究/离线实验备选**；先学习其模型边界与参数，不纳入自动测试依赖。 |

### 3.5 iSOSIA（补充：冰川地貌研究代码）

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | 研究代码仓库：https://github.com/mBernAca/iSOSIA-3.4.7.c （关联论文代码，非商业支持产品） |
| 开源与许可证 | 公开 GitHub 研究代码；**本次未在仓库页面确认统一许可证**，按“许可未核实”管理，**不得直接复制/集成**。 |
| 最近维护 | 研究代码归档型，更新频率低；需要论文方法与环境复现。 |
| 核心算法/技术路线 | 冰川地貌演化：二阶浅冰近似/冰流、冰川侵蚀与沉积（磨蚀/拔蚀、冰碛相关），长期地形演化；非实时、非短期冰川崩解。 |
| 真实地形数据 | 研究场景的地形/气候输入可配置；不面向 GIS 桌面流程。 |
| 动态模拟 | 是（长时间步/数值模型）；成本高，需要科学计算环境。 |
| 导出 | 研究网格/场数据，需自行转换。 |
| 集成 | 与 Blender/Three.js 无原生接口；只能离线导出高度场作参考。 |
| 学习库价值 | **中（文献/公式参考）**：了解冰川侵蚀参数化与冰流—地形耦合，作为 ERO-05 课程理论阅读，不直接用于代码。 |
| 建议 | **仅文献参考**；集成前先解决许可、可复现环境与数值验证。 |

### 3.6 GOSPL（补充：大尺度源—汇框架）

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://github.com/Geodels/gospl （Geodels 组织项目；文档见仓库） |
| 开源与许可证 | 开源 GPL-3.0-or-later（GitHub 标注，需复核依赖许可）。 |
| 最近维护 | 研究框架型维护，更新频率中等；科学依赖较多。 |
| 核心算法/技术路线 | 大尺度景观演化/源—汇系统，包含侵蚀、沉积、海平面与冰川/植物等模块（具体模块按版本）。 |
| 真实地形数据 | 可读入网格/地形数据，面向区域/大陆尺度。 |
| 动态模拟 | 是，长时间尺度。 |
| 导出 | HDF5/科学数据等。 |
| 集成 | 重依赖，不直接集成；可参考其源—汇质量守恒与沉积记录设计。 |
| 学习库价值 | **中（长期框架参考）**：用于理解流域—海洋沉积通量与层序，不是短期影视模拟方案。 |
| 建议 | **观察/参考**；Stage 28 不引入。 |

## 4. 实时渲染与辅助预处理

### 4.1 Three.js

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://threejs.org/ ；https://github.com/mrdoob/three.js |
| 开源与许可证 | 开源 **MIT**（GitHub API 核验）。 |
| 最近维护 | 非常活跃：GitHub API 核验 2026-12-17 仍有推送、约 12.1 万 stars；r187 已发布（搜索快照）。 |
| 核心算法/技术路线 | WebGL2/WebGPU 渲染引擎：BufferGeometry、ShaderMaterial、节点材质、纹理/数据纹理、GPU 计算（WebGPU 或 WebGL GPGPU 能力视版本/设备）、glTF 加载、粒子系统；**无内置侵蚀求解器**。 |
| 真实地形数据 | 可加载高度图纹理、JSON/二进制网格、glTF；地理坐标/非等距网格需自行保留 dx/dy 与元数据。 |
| 动态模拟 | 可用顶点着色器/计算着色器/CPU 更新网格；需要自研或移植算法，不能仅靠材质表现。 |
| 导出 | 浏览器页面、Canvas 截图/帧捕获、glTF 导出/内嵌数据；可通过 headless Chrome 做 QA 和截图。 |
| 集成 | Blender：glTF/烘焙贴图/网格交换；Remotion：浏览器场景帧序列/嵌入页面；Landlab/Fastscape：导出高度场 JSON/二进制/纹理后消费。 |
| 学习库价值 | **最高（表达层）**：Stage 27 已建立 Three.js QA 11/11 流程；未来负责实时/交互侵蚀展示、浏览器验证与视频帧源。 |
| 建议 | **直接使用**；在渲染层显式区分真实几何与显示缩放；禁止把 Shader 视差/贴图动画当作模拟。 |

### 4.2 BlenderGIS

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://github.com/domlysz/BlenderGIS |
| 开源与许可证 | 开源 **GPL-3.0**。 |
| 最近维护 | 社区插件持续维护（按分支/Blender 版本兼容需确认）。 |
| 核心算法/技术路线 | 将 GeoTIFF/DEM/底图导入 Blender，建立网格/纹理/地理配准与简单地形分析；本身不做侵蚀模拟。 |
| 真实地形数据 | 是，面向 GIS/GeoTIFF/DEM 导入；与 Stage 27 的真实 DEM 资产管线互补。 |
| 动态模拟 | 否。 |
| 导出 | Blender 网格/对象/UV/纹理。 |
| 集成 | Blender 内使用；可用于后续把真实 DEM 转为可验证地形网格；不进入运行时。 |
| 学习库价值 | **中**：方便未来真实 DEM/地理配准/底图导入，减少自写导入器；需记录 CRS/垂直基准与缩放。 |
| 建议 | **按需使用（离线工具）**；不得用它替代 DEM 坐标/单位验证。 |

### 4.3 WhiteboxTools / Whitebox Next Gen

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://www.whiteboxgeo.com/ ；https://github.com/jblindsay/whitebox-tools （README 注记旧仓库 legacy，开发转至 https://github.com/jblindsay/whitebox_next_gen） |
| 开源与许可证 | 旧仓库 **MIT**；Next Gen 的开源核心/商业功能边界需按仓库与官网核对。 |
| 最近维护 | 旧仓库标记 legacy；Next Gen 继续开发；使用前应以 Next Gen 为入口。 |
| 核心算法/技术路线 | Rust 地理空间工具：填洼/破洼、流向/汇流、流域、地形指标（坡度/曲率/湿度指数等）、LiDAR/栅格预处理；不是地貌时间演化模型。 |
| 真实地形数据 | 是；栅格 DEM 输入/输出，适合做 Stage 28 水文预处理与基准。 |
| 动态模拟 | 否（静态地形/水文分析）。 |
| 导出 | 栅格（GeoTIFF 等）、表格/矢量；需转换给 Blender/Three.js。 |
| 集成 | 命令行/Python runner；适合离线 preconditioning；许可与控制流简单。 |
| 学习库价值 | **中—高**：用于 DEM conditioning（填洼/流向）和与自研 flow routing 交叉验证，降低“自己写错流向”的风险。 |
| 建议 | **离线预处理参考**；真实使用前明确旧/Next Gen 版本与许可。 |

### 4.4 RichDEM

| 调查项 | 结论（核验日期 2026-12-17） |
|---|---|
| 官方网站 / GitHub | https://github.com/r-barnes/richdem |
| 开源与许可证 | 开源 **GPL-3.0**。 |
| 最近维护 | GitHub API 显示 2026-12 仍有推送（约 329 stars）；PyPI/venv 生态另有维护 fork（如 `richdem2`），原仓库与 fork 需区分。 |
| 核心算法/技术路线 | C++/Python 高性能地形/水文分析：Priority-Flood 填洼、流向/汇流、坡度/曲率等；常作为预处理/对比工具。 |
| 真实地形数据 | 是（栅格 DEM）。 |
| 动态模拟 | 否。 |
| 导出 | 栅格/数组/命令行与 Python API。 |
| 集成 | 离线 Python/C++；GPL 许可需评估，不直接嵌入 JS。 |
| 学习库价值 | **中**：可作为 flow routing/填洼交叉验证；不作为侵蚀引擎。 |
| 建议 | **预处理参考**；若使用，确认 fork/版本与 GPL 义务。 |

## 5. 与当前技术栈的集成判断

### 5.1 推荐组合

```text
真实 DEM/Stage27 非等距网格
        │
        ├─ 预处理：WhiteboxTools/RichDEM（可选，填洼/流向对比）
        ├─ 离线算法学习：Landlab / Fastscape（Python，只读研究/基准）
        ├─ 高度场/标量场序列（JSON/二进制/图片/NetCDF 导出）
        ├─ Blender：离线网格变形/材质/剖面/相机/渲染帧
        ├─ Three.js：实时网格/粒子/流场/浏览器 QA
        └─ Remotion/HyperFrames：帧序列、字幕、镜头与时间轴编排
```

### 5.2 不推荐的做法

- 不把 Houdini/Gaea/World Machine 作为仓库自动化/CI 的核心依赖（授权、闭源、可复现性问题）；
- 不把 Badlands/GOSPL/iSOSIA 直接塞进 Stage 28 交付（环境与依赖重、许可证/验证成本高）；
- 不在浏览器内嵌 Python；离线科学库结果以标准化数据契约导出，Three.js 只消费结果；
- 不把任何工具节点/Shader 输出直接宣称为“物理真实”；每个输出必须带过程标签和 GAP。

### 5.3 工具选型验收门槛（后续阶段）

1. **许可证清晰**：仓库内记录 SPDX、版本/提交/日期与使用边界；
2. **可复现**：固定版本与环境，生成输入 SHA256/输出哈希/命令日志；
3. **可验证**：至少提供 1 个解析解/质量守恒/与独立工具对比的基准；
4. **数据契约明确**：高度场/非等距 dx/dy/单位/时间步/边界/质量账本；
5. **表达分离**：离线模拟与 Blender/Three.js 显示层解耦，视觉参数不覆盖真实几何尺寸；
6. **未通过则只列为参考**，不进入自动测试/生产链路。

## 6. 参考链接核验记录

以下链接均在 2026-12-17 通过搜索/页面访问核验（官方/仓库页面）；许可证与维护状态以页面当时内容为准：

- Blender：https://www.blender.org/about/license/ ，https://github.com/blender/blender
- Houdini HeightFields：https://www.sidefx.com/docs/houdini/heightfields/index.html
- Gaea：https://quadspinner.com/gaea ，https://docs.quadspinner.com/
- World Machine：https://www.world-machine.com/
- Landlab：https://github.com/landlab/landlab ，https://landlab.readthedocs.io/
- Fastscape：https://github.com/fastscape-lem/fastscape ，https://fastscape.readthedocs.io/
- Badlands：https://github.com/badlands-model/badlands ，https://badlands.readthedocs.io/
- Three.js：https://github.com/mrdoob/three.js ，https://threejs.org/
- BlenderGIS：https://github.com/domlysz/BlenderGIS
- WhiteboxTools：https://github.com/jblindsay/whitebox-tools ，https://www.whiteboxgeo.com/
- RichDEM：https://github.com/r-barnes/richdem
- AeoLiS：https://github.com/openearth/aeolis-python ，https://aeolis.readthedocs.io/
- iSOSIA：https://github.com/mBernAca/iSOSIA-3.4.7.c
- GOSPL：https://github.com/Geodels/gospl

> 维护/许可证为动态信息；任何后续集成前需在 `STAGE28_GAP.md` 对应条目下更新核验记录，不得仅凭本表直接复制代码或生成商业资产。