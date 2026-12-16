# TASK-B 地形网格进阶实验报告

> 针对 GAP-186 的有限范围研究；真实性等级 GEOMETRY_VALIDATED；GAP-186 保持 OPEN  
> 模块：`src/core/mesh_advanced.js`（`TF27.meshAdvanced`）；测试：`tests/test_mesh_advanced.mjs`（9/9 PASS）

## 1. 陡峰解析法线连续性改善（karst_peak_forest）

- 对象：Stage 26 已归档 `karst_peak_forest` 教学高程（49×49，1089 顶点/2048 三角形）。
- Stage 26 原始记录：3/2048 三角形面法线与顶点解析法线均值点积 ≤0（最小 −0.1078），根因为陡峰中心差分法线彼此反向/与局部面法线不一致；**索引绕序全部正确，不是 winding 错误**，不翻转/未修改拓扑，原始证据保留于 Stage 26 `validation/karst_normal_anomaly_report.json`（本阶段未删除/修改）。
- 本阶段方法：`buildImprovedNormalMesh(grid,{step:1})` 使用**面积加权顶点法线**（累积相邻三角形面积加权面法线并归一化），不改三角拓扑；`normalContinuityReport(mesh)` 统计逐三角形面法线与顶点法线均值点积失配。
- 结果：基线失配 3、min dot −0.1078 → 改进失配 **0**、min dot **0.0798**；`validateGeneralMesh` ok。
- 限制：仅实验网格法线计算；未修改 Stage 26 资产/管线，未统一硬边/平滑管线，未处理法线贴图切线空间；GAP-186 保持 OPEN。

## 2. 断裂线/特征线约束 TIN（box_canyon）

- 方法：`buildBreaklineTIN(grid, breaklines, opts)`：① 在规则采样点上叠加特征线加密采样（`sampleStep=1`）；② 对三角剖分做约束边恢复（边翻转）；`breaklines` 为世界坐标折线数组 `[[[x,y],...]]`。
- 用例：box_canyon 49×49（10 m 格距），一条水平特征线 `[[[0, yLine],[ext, yLine]]]`，`yLine=216 m`，`max_flip_iterations=200`。
- 结果：2466 顶点/4736 三角形；约束边恢复 64/64（`constraint_edges_total=64`、`constraint_edges_recovered=64`、`failed_edges=[]`、`all_constraints_recovered=true`）；`validateGeneralMesh` ok。
- 已知限制（负例）：当特征线端点/折点落在凸包边界且与边界共线时，约束边恢复可能受凸包限制失败（实验测试中边界共线案例 68/70，已在测试与报告中保留）；当前不是完整约束 Delaunay，不提供误差界/简化/流式。

## 3. 陡坡局部网格细分（talus_apron）

- 方法：`subdivideSteepMesh(grid,{max_level:1, steep_threshold_deg:32})`：按坡度标记陡坡三角形边，采用**红绿细分**（共享中点缓存，避免 T-junction）；新顶点法线为面积加权面平均。
- 结果（talus_apron 49×41）：基线 2009v/3840t → 细分 2170v/4160t；陡坡原始三角形 80，`split_3_edge=80`、`split_2_edge=0`、`split_1_edge=80`、`marked_edges=161`、保留 3680；`tjunctionReport`: edges 6329、non_manifold_edges=0、tjunction_risk=false；`validateGeneralMesh` ok。
- 限制：max_level=1；无四叉树/流式加载/GPU 位移，不做误差驱动多级细分。

## 4. 悬崖垂直面与高度场衔接（vertical_cliff）

- 方法：`extractCliffWall(grid)` 从近垂直崖壁带提取独立垂直面网格（40 quads，160 顶点/80 三角形）；`cliffConnectionReport(grid, wall)` 检查崖面顶/脚边与高度场崖顶/崖脚边界衔接。
- 结果：`max_top_seam_error_m=0`、`max_foot_seam_error_m=0`、`max_horizontal_gap_m=0`、`ok=true`；`validateGeneralMesh(wall.mesh)` ok。
- 限制：未统一崖面与高度场法线平滑（硬边）；未实现崖顶圆角/悬挑/凹腔等非高度场特征。

## 5. 测试与结论

- `tests/test_mesh_advanced.mjs` 9/9 PASS（ADV-01～09）：包括上述 4 项正例、法线连续性报告、约束边恢复、T-junction 检查、连接检查及非法参数/空断裂线等负例。
- 结论：该有限研究验证了改善法线/进阶网格的可行性并量化了限制，但**不关闭 GAP-186**（自适应四叉树、流式加载、GPU 地形、完整约束 Delaunay、法线统一管线等未实现）。