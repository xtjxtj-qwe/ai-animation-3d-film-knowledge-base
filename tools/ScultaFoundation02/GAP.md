# TASK-SCULTA-02 独立 GAP 清单

- 生成日期：2026-12-18
- 编号规则：本阶段新 GAP 从 `SCULTA-GAP-023` 起；第一阶段 `SCULTA-GAP-001`～`SCULTA-GAP-022` 保持原编号与状态，**未关闭、未修改**，详见只读引用 `tools/ScultaFoundation01/GAP.md`。
- 当前所有新 GAP 状态：`OPEN`。

## SCULTA-GAP-023：当前执行环境无法执行 36 次独立 Agent 会话实验
- **问题描述**：当前环境为单一 MainAgent 会话，无法为 2 引擎 × 2 模式 × 3 对象 × 3 重复的 36 次运行创建相互独立的 Agent 会话/工作目录/可追溯运行标识；若复用同一会话或预写脚本会破坏 Cold Start / Skill Prepared 公平性。
- **影响范围**：36 次 Agent 实验全部无法执行；本轮仅完成 18 次引擎级参考运行（不计入 36 次）。
- **当前证据**：`validation/experiment_manifest.json` 36 条 `status=BLOCKED`、`blocker_code=AGENT_SESSION_AND_TOKEN_USAGE_UNAVAILABLE`；`validation/benchmark_results.json` 0 完成 / 0 失败 / 36 阻塞。
- **解决条件**：提供可编排的独立 Agent 会话接口，每次运行独立 session、独立工作区与可追溯运行 ID，且同一固定模型/版本。
- **验证方法**：按 manifest 的 `order` 逐条运行并在 `evidence/agent_runs/<RUN_ID>/` 保存原始输入、脚本、日志、检查、导出、最终报告；每条运行有独立 session ID。
- **当前状态**：OPEN

## SCULTA-GAP-024：无法获取模型提供商/Agent 平台真实 Token usage
- **问题描述**：当前环境不暴露真实输入/输出/缓存/工具调用 Token usage，也没有平台会话级统计 API；按任务要求不能估算或编造。
- **影响范围**：无法计算 Sculta vs Blender 节省率、Cold Start vs Skill Prepared Token 变化、每对象/整体均值/中位数/离散度；`TOKEN_RESULTS.md` 全部 Token 指标为 UNAVAILABLE。
- **当前证据**：`validation/benchmark_results.json` 每条 run 的 `token_usage.* = "UNAVAILABLE"`；`validation/token_analysis_summary.json` 状态 `INSUFFICIENT_DATA_ALL_UNAVAILABLE`，`runs_with_numeric_token_usage=0`。
- **解决条件**：平台提供同一 Agent 模型/版本的每次运行原始 usage 导出（含缓存与工具 Token 口径说明）。
- **验证方法**：将每次真实 usage 写入 `benchmark_results.json` 对应 run，运行 `node scripts/token_analysis/analyze_tokens.mjs`，核对 `runs_with_numeric_token_usage=36` 且统计可重算。
- **当前状态**：OPEN

## SCULTA-GAP-025：Agent 首次建模成功率、修复轮次与失败样本缺失
- **问题描述**：由于 36 次 Agent 实验未执行，无法统计首次建模是否成功、首次几何检查是否通过、修复轮数、失败原因、拓扑/尺寸/下游失败率；也无法对失败样本分类。
- **影响范围**：任务要求的修复统计、Agent 修改轮数、首次生成耗时、失败样本保留等指标本轮为空；不能回答“哪种任务 Agent 最容易返工”。
- **当前证据**：`validation/experiment_manifest.json` 所有 `repair` 字段为 null；`validation/benchmark_results.json` 无 completed 样本。
- **解决条件**：完成 36 次真实 Agent 运行并保留全部失败样本（最多 5 轮修复，超限记失败）。
- **验证方法**：逐运行记录 repair JSON；统计首次检查通过率、平均/中位修复轮次、失败类型分布；`benchmark_results.json` 行数与 manifest 一致。
- **当前状态**：OPEN

## SCULTA-GAP-026：Agent 时间分解（思考/工具/等待）不可得
- **问题描述**：无法区分 Agent 思考时间、工具实际运行时间与等待时间；本轮只记录了参考引擎进程墙钟时间，不能替代 Agent 任务时间统计。
- **影响范围**：首次脚本生成、首次运行、几何检查、修复、导出、Blender 导入、Three.js 解析、完整任务耗时以及思考/工具/等待拆分均无法报告。
- **当前证据**：`validation/benchmark_results.json` 所有 timing 字段 `UNAVAILABLE`；`validation/reference_timing_stats.json` 仅含 18 次参考引擎墙钟时间并明确标注非 Agent 时间。
- **解决条件**：Agent 平台提供分阶段时间戳/事件日志（或可导出运行 trace）。
- **验证方法**：按 `EXPERIMENT_PROTOCOL.md` §6.2 逐项从平台原始事件重算并保存原始 trace。
- **当前状态**：OPEN

## SCULTA-GAP-027：跨引擎齿轮齿廓离散与体积差异尚无统一齿形公差规范
- **问题描述**：Sculta `gear()` 与 Blender 渐开线方程生成齿廓的采样点分布不同；在齿数 30、齿顶 R=32.0001、齿根 R≈27.5、模数反推≈2.00 都合格的情况下，齿轮体积 Sculta 29520.274 mm³ vs Blender 29806.892 mm³，差约 0.97%。
- **影响范围**：齿轮体积不能作为跨引擎严格相等验收项；若后续需要齿轮啮合/接触强度/工程精度，需要定义齿廓精度标准（如齿廓偏差/公法线/跨棒距）。
- **当前证据**：`validation/quality_results.json` 的 `sculta:gearshaft`/`blender:gearshaft` 齿廓探测与对象体积。
- **解决条件**：团队确认可接受的教学级齿形公差与体积/齿厚验收字段（或统一使用同一齿廓生成器/STEP 齿廓基准）。
- **验证方法**：对两引擎齿轮按统一采样密度计算齿廓偏差（分度圆齿厚、齿顶/齿根圆、跨齿数测量）并比较；记录公差与通过判定。
- **当前状态**：OPEN

## SCULTA-GAP-028：Sculta STEP 输出未用独立 CAD 内核回读验证
- **问题描述**：Sculta 为本轮三个对象导出了非空 STEP 文件（flange 1,468,267 B；gearshaft 482,150 B；bearing_housing 39,259 B），但未用 OCCT/FreeCAD 等独立 CAD 内核重新读取并检查实体有效性/面数/体积。
- **影响范围**：不能宣称 STEP 工程级质量或 CAD 软件兼容通过；当前只验证了文件存在与字节大小、参考运行无报错。
- **当前证据**：`evidence/raw/reference_engine_runs/REF-SCULTA-*-01/meta.json` 输出列表；第一阶段仅对 cube/plate 做过 STEP 容器解析（非 CAD 回读）。
- **解决条件**：安装或调用独立 CAD 内核（FreeCAD/OCCT）对三个对象 STEP 回读，检查 solid 数量、有效 BRep、体积/包围盒。
- **验证方法**：编写回读脚本输出 JSON 证据；与 GLB 测量尺寸/体积对比。
- **当前状态**：OPEN

## SCULTA-GAP-029：Three.js 仅完成 GLTFLoader.parse，未做浏览器 WebGL 渲染验证
- **问题描述**：3 个对象 × 2 引擎共 6 个 GLB 在 Node 环境用 three.js r160 GLTFLoader.parse 成功解析并检查了网格/材质/层级/尺寸，但没有浏览器 DOM/WebGL 渲染、光照、材质贴图、相机/动画验证。
- **影响范围**：只能声明“可被 GLTFLoader 解析且场景图/几何/材质数据可读”，不能声明“WebGL 渲染验证通过”或“Three.js 完整兼容”。
- **当前证据**：`evidence/downstream_import/threejs_import.json` 中 `webgl_render_tested: false`；`validation/downstream_summary.json` 同字段。
- **解决条件**：可用浏览器/无头 WebGL 环境加载渲染并截图/像素检查（或明确下一阶段任务范围）。
- **验证方法**：浏览器加载每个 GLB，断言无控制台错误、网格/材质渲染、相机取景与尺寸正确，保存截图与日志。
- **当前状态**：OPEN

## SCULTA-GAP-030：Sculta 与 Blender GLB 材质颜色编码差异
- **问题描述**：两引擎参考脚本使用相同设计 Base Color (0.55,0.68,0.85)，但 three.js 解析 Sculta GLB 得 `#8cadd9`，Blender GLB 得 `#c4d7ed`；metalness=0.9、roughness=0.25 一致。
- **影响范围**：跨引擎材质颜色不能按数值直接等同；下游视觉一致性/材质验收需校准或统一色彩管理口径。
- **当前证据**：`validation/downstream_summary.json` 两个引擎各对象 material color_hex。
- **解决条件**：明确 Sculta `mat()` 颜色空间与 Blender Principled Base Color/glTF 导出器 sRGB/linear 处理规范，确定期望显示色。
- **验证方法**：使用同一目标 sRGB 色卡分别导出并在 three.js/Blender 中读取/渲染对比；记录转换公式与色差容差。
- **当前状态**：OPEN

## SCULTA-GAP-031：多部件 GLB 节点原点/层级语义跨引擎不一致
- **问题描述**：Sculta 多部件 GLB（gearshaft）所有 mesh 的 world_position 均为 (0,0,0)，顶点烘焙在世界坐标；Blender GLB 的 gear/ring 节点 world_position 分别为 (0.012,0,0)/(0.058,0,0)（米）。两者世界包围盒相同但 pivot/节点平移语义不同。
- **影响范围**：多部件进入 Blender/Three.js 后若直接按对象原点旋转或绑定，Sculta 部件会绕世界原点而非自身几何中心；动画/装配层级工作流受影响。
- **当前证据**：`evidence/downstream_import/threejs_import.json` 的 mesh world_position 与 world_size；`evidence/geometry_checks/geometry_results.json` 世界包围盒。
- **解决条件**：制定多部件交接规范（在下游重设 pivot/origin 或要求 Sculta 支持显式对象 origin），并在验证脚本中检查 pivot 位置。
- **验证方法**：对多部件 GLB 在 Blender/three 中按部件 pivot 做旋转测试或读取节点矩阵，验证 pivot 位于几何中心/设计基准。
- **当前状态**：OPEN

## SCULTA-GAP-032：装配体部件间未做独立布尔体积交集/穿插量化
- **问题描述**：齿轮轴装配的齿轮-轴、挡圈-轴为名义同径配合（FlushContact）；本轮通过独立对象、世界包围盒位置/尺寸与设计接触审查确认无不合理穿插，但没有对每对部件做布尔交集体积计算（严格体积穿插量化缺失）。
- **影响范围**：可确认装配位置与设计配合，但无法给出数值化过盈/穿插体积；对复杂 Agent 生成装配的鲁棒性未知。
- **当前证据**：`validation/quality_results.json` gearshaft 对象位置/尺寸与检查项；未包含跨对象 boolean intersection 结果。
- **解决条件**：建立多部件布尔交集体积/最小间隙检查流程并明确配合公差（同径接触与过盈的判定阈值）。
- **验证方法**：Blender 复制对象做布尔 INTERSECT 并计算体积；或 BVH 最近距离/穿透深度统计；保存 JSON 证据。
- **当前状态**：OPEN

## SCULTA-GAP-033：壳体、螺纹、扫掠、复杂曲面未纳入本轮正式对象验证
- **问题描述**：本轮三个测试对象只覆盖法兰、齿轮轴、轴承座；虽然阶段一 36 项能力冒烟包含 shell/thread/sweep 等，但未在本阶段作为完整建模任务做尺寸/拓扑/下游验证。
- **影响范围**：不能把“阶段一冒烟通过”扩大为“复杂壳体/螺纹/扫掠/自由曲面在本阶段已实测可用”；相关任务选择判断只依据阶段一能力矩阵/文档。
- **当前证据**：`validation/quality_results.json` 仅含 3 对象 × 2 引擎；`MODEL_SPECIFICATIONS.md` 未定义壳体/螺纹/扫掠对象。
- **解决条件**：下一阶段定义新对象规格与统一验收，执行双引擎/Agent 实测。
- **验证方法**：新增对象（薄壁壳体、螺纹、扫掠支架、复杂曲面）按相同质量/下游门禁执行并记录证据。
- **当前状态**：OPEN

## SCULTA-GAP-034：Blender flange GLB 三次重复字节哈希不同（几何一致）
- **问题描述**：三次 Blender flange 参考运行输出 GLB 字节大小均 192,552 B、几何/检查一致，但 SHA256 三次不同；其余参考输出重复哈希一致。
- **影响范围**：不影响几何结果，但若后续需要字节级缓存/哈希去重，Blender GLB 导出的确定性未保证。
- **当前证据**：`evidence/raw/reference_engine_runs/reference_summary.json` 输出 SHA256；`REF-BLENDER-FLANGE-01/02/03`。
- **解决条件**：定位差异字段（导出器版本/元数据/排序）并决定是否需要字节确定性（或改用几何哈希）。
- **验证方法**：对比三次 GLB JSON chunk/二进制差异；若只元数据不同，记录可忽略并改用几何/顶点哈希。
- **当前状态**：OPEN

## SCULTA-GAP-035：轴承座体积缺独立解析/CAD 参考，仅两引擎互校
- **问题描述**：轴承座由底座（带倒角）+支撑体+凸台+两加强筋+大孔+4 小孔多布尔并集组成，本轮未推导独立解析体积，仅比较 Sculta 118356.523 mm³ 与 Blender 118356.526 mm³（差 0.003 mm³）及关键尺寸探针。
- **影响范围**：体积正确性证据弱于法兰（法兰有独立解析 79798.548 mm³ 参考与偏差）；若布尔块重叠/内部残留同时数值抵消，体积互校可能漏检。
- **当前证据**：`validation/quality_results.json` housing 体积与探针；`evidence/geometry_checks/geometry_results.json` 拓扑检查（水密、1 连通分量、0 自相交）。
- **解决条件**：用独立 CAD 内核/解析分解或体素积分得到轴承座参考体积，或引入内部空洞检测（射线奇偶/截面切片）作为独立证据。
- **验证方法**：FreeCAD/OCCT 或独立脚本重算体积并比较；增加内部空腔/布尔残留检查。
- **当前状态**：OPEN