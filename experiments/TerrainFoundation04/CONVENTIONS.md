# STAGE 29 约定（TerrainFoundation04）

> 分支：`learning/terrain-foundation-04`；基线：`2339c06f8b8953967c77b45e996d132cfea07b8c`（Stage 28 最终 HEAD）
> 这些约定对本目录新增资产生效；不修改 Stage 26/27/28 既有约定和成果。

## 1. 分支与保护约定

- 仅在 `learning/terrain-foundation-03` 的最新 HEAD 基础上新建/使用 `learning/terrain-foundation-04`；**禁止直接在 `main` 上工作**，不覆盖历史提交/分支，不新建仓库。
- **禁止修改**：`main`（保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）；`experiments/TerrainFoundation01/`、`TerrainFoundation02/`、`TerrainFoundation03/` 已归档/已审核目录及其中原数据/模型/算法/报告/验证资产。
- Stage 27 真实 DEM 只读源：`experiments/TerrainFoundation02/data/real_dem_mount_rainier.json`；本阶段不得写回或复制覆盖它；只允许读取并在本目录生成派生分析/可视化数据。
- 用户原有未跟踪 `.miora` 文件不得提交、不得删除；浏览器临时 profile、临时 venv 与 `.blend1` 不在版本交付范围内。
- 不启动 Stage 30，不编写侵蚀引擎，不制作展示性长样片，不关闭任何历史 GAP，不正式归档 Stage 29（当前为**开发完成，等待独立审核**，**未正式归档**）。

## 2. 坐标、单位与网格约定

- 局部右手笛卡尔米制：X 向东、Y 向北、Z=高程；水平与高程单位均为 `m`。
- **行序 `south_to_north`**：`j=0` 最南行，`j` 增大向北；`k=j*width+i`；ESRI ASCII 原始 north-to-south 必须在适配层翻转（否则会南北镜像）。
- `dx_m` 与 `dy_m` 为独立正值；**单元面积恒为 `dx_m*dy_m`**；禁止用平均 `cellSize` 或把 `dx/dy` 混同。
- `samplingLayout`：
  - `cell_centered`：`width×height` 个样本对应 `width×height` 个栅格单元；范围从中心外扩半格。
  - `grid_nodes`：`width×height` 个节点对应 `(width-1)×(height-1)` 个物理网格单元；范围从节点 0 到 `(W-1)dx` / `(H-1)dy`。
- `grid_nodes` 需要同时区分 `planarArea_m2`（物理网格足迹）与 `cellAccountingEnvelopeArea_m2`（逐样本 D8/填洼计费包络）；两者不得混加/混报。
- Stage 27 真实 DEM 固定数值（回归基线）：`width=height=17`、`dx=190.332348 m`、`dy=276.35 m`、`cellArea=52,598.3443698 m²`、物理网格面积 13,465,176.1586688 m²、X 范围 3045.317568 m、Y 范围 4421.6 m、采样计费包络 15,200,921.5228722 m²。
- 局部等距圆柱近似只适用于 Stage 27 小窗口教学分析，不是标准 GIS 投影/测绘结果。

## 3. NoData、边界与计算真实性

- 契约层 `nodata` 必须为 `null`；NoData 不参与坡度差分、流向目标、体积/质量求和或填洼修改；`analyzeFlowGraph` 禁止有效单元指向 NoData。
- `boundaryPolicy` 当前仅允许 `open_edge`：所有有效边界单元是开放出口/填洼种子与边界保持不变；边界不是 NoData。与其他工具（如 WhiteboxTools 不强制全部边界 outlet）比较时必须显式记录边界策略差异，不得伪造相等。
- 平坦区（无更低有效邻居且无已解析出口路径）默认 `bfs_to_outlet`：按 `D8_DIRS` 顺序扫描种子并进行等高 BFS 定向；这是**确定性拓扑启发式**，不是真实微坡或唯一物理流路；`sink_marker` 可用于显式标记未解析 sink（-2）。
- 方向码：`0=outlet`、`-1=NoData`、`-2=unresolved_sink`、`1=E,2=NE,3=N,4=NW,5=W,6=SW,7=S,8=SE`；对角距离为 `hypot(dx,dy)`，坡降为 `(z-z_neighbor)/实际距离`，不允许只比较高程差。
- 坡度/坡向：内部中心差分，边界/NoData 邻域用可用单侧差分；两轴均无有效邻居返回 `null`；坡向为下坡方位角，北=0° 顺时针，平地 `aspect=null`。
- 填洼为 **Priority-Flood（8 邻域、最小堆、无 epsilon）**，输出新 grid 并保留 `parentDataHash`；永不原地修改输入。无 epsilon 可能产生等高平坦面，依赖 D8 BFS 处理，不冒充真实水面。
- 体积账本必须同时注明高程基准、网格几何、NoData 排除与容差；绝对体积不是大地测量土方量；掩膜不一致必须判 `ledgerConsistent=false`。
- 质量账本是代数接口：\(\rho_b=\rho_s(1-\lambda)\)、\(V_s=(1-\lambda)\Delta V\)、\(m_b=\rho_b\Delta V\)；输入参数是明确教学值而非现场标定。Stage 30 使用 Exner/MPM 时，固体体积通量口径必须与 Stage 28 §1.2 一致，不得把含孔隙总体积直接加到固体通量。

## 4. 真实性等级与禁止声明

本阶段新增代码/数据/报告统一标记：

```text
truthfulness_level = P1_KINEMATIC_MASS_TRANSFER
```

仅指规则明确、可核算的 DEM 几何、流向拓扑与几何/代数体积账本。**禁止**：

- 声称已实现真实水文模拟、真实河流侵蚀、真实泥沙输运；
- 声称达到 `PHYSICS_VALIDATED` 或 `ENGINEERING_VALIDATED`；
- 把 D8/Priority-Flood/汇流截图说成真实水文/侵蚀物理证据；
- 把 17×17 真实窗口的 `fillVolume=0` 推广为整个 Mount Rainier 或真实流域无洼地；
- 把 Stage 27 原始数据/Stage 28 研究/工具文档写成已被本阶段修改或物理验证；
- 把未实际安装/运行的工具（GDAL/GRASS/TauDEM/RichDEM 等）写成已运行结果；
- 把教学密度/孔隙率算例（636,000 kg）写成现场或工程结论。

真实性分级允许值：`R0_RESEARCH`、`P1_KINEMATIC_MASS_TRANSFER`、`P2_EMPIRICAL_PROCESS`、`P3_PROCESS_BASED_RESEARCH`；本阶段不升级到 P2/P3。

## 5. 数据来源、哈希与证据约定

- 网格契约必须含 `source`（至少 `kind/name/license`）、`accuracyScope`、`processScope`、`truthfulness_level`、`verticalDatum`、`horizontalCrs`。
- 数据哈希：`dataHash = {algorithm:'sha256', scope:'JSON.stringify(elevation)', value}`；用于输入不变检查，不证明科学正确。
- Stage 27 源文件 SHA-256：`3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194`；elevations 内容哈希：`75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3`；测试运行前后必须一致。
- 自动化检查结果写入 `validation/*.json`，记录命令/实际运行环境/输入文件/检查项/`cannot_prove`；不得只写“通过”而无实际数据。
- 失败记录：算法/工具/浏览器真实失败与修正保留在报告/验证 JSON 中（如 Whitebox wrapper 异常、BreachDepressions 非物理值、Blender float32 属性容差、`gridBounds` 节点网格修正）；不得通过降低预期/跳过失败用例制造 PASS。

## 6. SHA 语义与检查绑定

- **基线 SHA**：`2339c06f8b8953967c77b45e996d132cfea07b8c`（Stage 28 最终 HEAD，作为当前分支创建来源）。
- **内容冻结提交 SHA**：包含本阶段全部代码、文档、数据、测试与工具/浏览器技术证据的提交；独立审核/检查必须绑定该提交，而不是包含检查 JSON 的后续提交。
- **最终分支 HEAD SHA**：通常为内容冻结后的证据提交（如 `validation/stage29_docs_check.json` 单独提交）；若报告/索引需要回填，不以自身文件自引用。
- `validation/stage29_docs_check.json` 的 `checked_head` 必须等于运行检查时实际的 `git rev-parse HEAD`（即内容冻结提交）；其自身提交后最终分支 HEAD 可变，报告中明确二者关系，不把 `checked_head` 写成最终 HEAD 的固定常量。
- 文档/引用检查的声明范围：只检查文档结构、必备引用条目、章节引用、数值/保护一致性，**不代表物理验证**、不是水文/侵蚀基准测试。

## 7. 三维表达与证据

- Blender 与 Three.js 必须读取同一份 `data/stage29_visualization_payload.json`；填洼差异使用同一份 `data/compare_square_5x5.json`；不得为视觉单独改写科学数据。
- 显示层（颜色映射、相机、wireframe、光照）不得修改科学高程/坐标；显示缩放保持 1:1，若未来需要垂直夸张，必须独立参数并在报告中标注，不改变冻结数据。
- Blender 顶点高程为 double；FLOAT 顶点标量属性为 float32，报告容差；Three.js 截图/探针验证像素覆盖与 GL 错误，仅证明读取/显示，不证明物理真实性。
- 本阶段不开发 Remotion/HyperFrames 工程；未来接口仅记录：冻结 payload + `source.data_hash_sha256` + 独立时间轴/相机状态。

## 8. 命名与证据索引

- 文件名使用 `STAGE29_*.md`、`stage29_*.json`、`test_*.mjs`、`compare_*.py` 等自解释命名，不使用 agent/session/task id。
- 重要输入/输出在 `evidence/EVIDENCE_INDEX.md` 列出路径、哈希/数值摘要、生成命令与结果；机器可读验证文件全部位于 `validation/`。
- GAP 编号从实际最新连续编号（本阶段写入前为 GAP-200）继续为 **GAP-201～207**，全部 OPEN；不得关闭/合并/重编号历史 GAP（GAP-182～190、191～200 保持 OPEN）。
- 保护与 GAP 更新只写进展说明；Stage 29 完成状态为“开发完成，等待独立审核”，不写成正式归档完成。