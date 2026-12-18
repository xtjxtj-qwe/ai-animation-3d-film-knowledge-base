# STAGE_B_REPORT — TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01

轴承座（Bearing Housing）Stage B：Sculta 0.4.7 真实建模 + 独立几何验证 + 下游兼容性验证。

## 最终结论

**`PARTIAL`**

- 模型由 Sculta 0.4.7 真实生成，单一连续实体 `housing` GLB 已导出，所有冻结规格的实测值均在容差内。
- Blender 4.5.10 LTS 实际导入 PASS；Three.js 0.160.0 GLTFLoader 实际解析 PASS；FIX-06 真实 WebGL 渲染 PASS（Chrome + SwiftShader 软件后端，三视角 Canvas 截图）。
- 冻结证据校验器 `validate_evidence.mjs` 返回 **FAIL**，唯一原因：`geometry_check.overall = NOT_TESTED`（G5/G6/G8 三项被冻结检查器标 NOT_TESTED），未达其 `geometry=PASS` 门槛。
- 本任务**未修改任何冻结脚本、阈值或模型规格**，未把 NOT_TESTED 改写为 PASS，未用辅助测量或 WebGL 证据覆盖冻结结果。G5/G6/G8 由 FIX-05 辅助路径与 FIX-06 独立截面路径分别实测；是否接受这些新证据由独立审核决定。
- 不把 PARTIAL 改成 PASS；不进入 Stage C；不归档。

## 1. 任务基本信息

| 项 | 值 |
|---|---|
| 任务编号 | TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01 |
| 项目 / 模型 | Sculta Foundation03 / GEOMETRY-02 Bearing Housing |
| 阶段 | Stage B（Stage A 归档后首次实际建模验证）|
| 执行者 | WorkBuddy agent（本机 shell，真实命令、真实产物）|
| 工作目录 | `tools/ScultaFoundation03/geometry/bearing-housing-01/` |
| 任务分支 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01` |
| Stage A 归档分支 / 提交 | `tools/sculta-foundation-03-bearing-housing-01-archive-01` / `cc24cde91af66bec45ea1731482c5f3f2bcaa670` |
| 直接基线 | `cc24cde91af66bec45ea1731482c5f3f2bcaa670`（分支创建点，merge-base 一致）|
| 最终提交 SHA | 见交付报告 / Git HEAD（本文件不写自指哈希）|

## 2. 环境与建模命令

| 项 | 值 |
|---|---|
| Sculta | 0.4.7（`tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs`）|
| Node | v22.23.4 |
| Blender | 4.5.10 LTS（`C:/Program Files/Blender Foundation/Blender 4.5/blender.exe`）|
| Three.js | 0.160.0（隔离环境 `tools/ScultaFoundation01/.sculta-env`）|
| 输入 SHA256 | `287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8`（与 Stage A 冻结 authored SHA 一致）|
| 正式建模命令 | `node <sculta.mjs> eval --strict --json --critique --out evidence/raw/sculta/bearing_housing.glb bearing_housing.sculta` |
| stdout / stderr / exit | 4741 B / 151 B / `0` |
| observation | `ok=true`、`boolean_approximate=false`、`elapsed_ms=209.47`、lint 0 findings |

**导出方式决策（如实记录）**：Stage A 的 `run_local.ps1` 模板含 `--scene`。本次先按该命令真实执行一次，Sculta stderr 明确提示 `--scene` 会导出 5 个已消耗 helper 部件（base/body/rib_l/rib_r/support），GLB 变为 6 个 mesh；冻结 `check_geometry.mjs` 读取 `meshes[0]`=base，无法观测装配后的主体/轴承孔/加强筋。该次原始输出**完整保留**于 `evidence/scene_export_variant/`，未删改。正式导出去掉 `--scene`，使最终 `housing` 单一实体成为唯一 mesh（符合"最终模型为一个连续实体"的冻结设计意图）；`run_meta.json` 记录 `scene_flag=false` 及原因。两种导出均由同一 `.sculta`、同一 Sculta 0.4.7 生成，未改模型参数。

## 3. 建模结构与策略

- 底座 `box(120,50,12,z0=0)` + 四竖边原生 `bevel(vertical,2,segs=1)`（**chamfer 近似，非 fillet**）。
- 4×Ø10 安装孔 `(±45,±15)` Z 向 `cut` 真实贯穿。
- 支撑台 `box(50,50,22,z0=10)` 与底座体积重叠 2 mm。
- 主体 `cyl(35,50,axis=y,at=(0,0,48))`；轴承孔 `cyl(15,60,axis=y,at=(0,0,48))` 真实贯穿。
- 两条 `extrude2d`+`rot(90,0,0)` 三角加强筋，左右点集显式镜像，X=0 平面对称。
- 布尔并集后 cut 轴承孔，`mat("steel",...)`。理论 genus=5 为设计预期；实测 topology 见 §4。

## 4. 冻结规格实测结果

来源：`evidence/geometry_check.json`（冻结 `check_geometry.mjs`，读取 Sculta stdout observation + 正式 GLB 顶点/法线）。口径：OBSERVED=实测在容差内；NOT_TESTED=缺必要测量；FAIL=超差。

| 项 | 指标 | 实测 | 预期 | 容差 | 状态 | 原始证据 |
|---|---|---:|---:|---:|---|---|
| G0 | GLB 可读 / 头 | 51396 B, magic=glTF v2, 1667 verts | glTF v2 POSITION+NORMAL | — | OBSERVED | geometry_check.json |
| G1 | 底座长度 X | 120 | 120 | ±0.5 | OBSERVED | 同上 |
| G2 | 底座宽度 Y | 50 | 50 | ±0.5 | OBSERVED | 同上 |
| G3 | 整体高度（信息项）| 83 | — | — | OBSERVED | 同上 |
| G4 | 底座厚度 | 12 | 12 | ±0.5 | OBSERVED | 同上 |
| G5 | 主体外径 | — | 70 | ±0.5 | **NOT_TESTED** | 见 §5 G5a/G5b |
| G6 | 主体中心高 | — | 48 | ±0.5 | **NOT_TESTED** | 见 §5 G6b |
| G7 | 轴承孔直径 | 30 | 30 | ±0.5 | OBSERVED | geometry_check.json |
| G8 | 主体宽度 | — | 50 | ±0.5 | **NOT_TESTED** | 见 §5 G8a/G8b |
| G9 | 安装孔数量 | 4 | 4 | 精确 | OBSERVED | 同上 |
| G10 | 安装孔直径 | 10 | 10 | ±0.5 | OBSERVED | 同上 |
| G11 | 安装孔 \|X\| | 45 | 45 | ±0.5 | OBSERVED | 同上 |
| G12 | 安装孔 \|Y\| | 15 | 15 | ±0.5 | OBSERVED | 同上 |
| G13 | 角部倒角切距 | 2 | 2 | ±0.5 | OBSERVED | 同上（原生 bevel，非 fillet）|
| G14 | 加强筋 2 条对称 | 2 | 2 | 精确 | OBSERVED | 同上 |
| G15 | 加强筋 X 对称误差 | 0 | 0 | ±0.5 | OBSERVED | 同上 |

冻结 `check_geometry.json` 汇总：**24 OBSERVED / 0 FAIL / 3 NOT_TESTED**；`overall=NOT_TESTED`（脚本规则：有未测项则不升级为 PASS）。`check_geometry.mjs` 只做观测，不读 `.sculta` 参数作为测量。

## 5. 几何质量验证（拓扑 + 三项缺口辅助测量）

### 5.1 拓扑（来自 Sculta stdout observation，实测值）

| 检查项 | 实测 | 预期 | 状态 | 证据 |
|---|---:|---:|---|---|
| watertight | true | true | OBSERVED | stdout parts.housing |
| non_manifold_edges | 0 | 0 | OBSERVED | 同上 |
| boundary_edges | 0 | 0 | OBSERVED | 同上 |
| degenerate_faces | 0 | 0 | OBSERVED | 同上 |
| components | 1 | 1 | OBSERVED | 同上（单一连续实体）|
| consistent_winding | true | true | OBSERVED | 同上 |
| genus | 5 | 理论 5 | OBSERVED（引擎实测值，恰等于理论预期）| 同上；理论预期已由实测印证，非以参数冒充 |
| signed_volume | 239820.112 mm³ | 信息项 | OBSERVED | 同上 |
| section z=6 loops | 5 | 理论 5 | OBSERVED | stdout text：loops=5 area=5678.7371 |
| section z=48 loops | 2 | 理论 2 | OBSERVED | stdout text：loops=2 area=2000.0000 |
| SELF_INTERSECTION findings | 0 | 0 | OBSERVED（仅 Sculta 原生 lint，非独立面级检测）| stdout lint.findings=[] / clean=true |

### 5.2 G5/G6/G8 辅助测量（FIX-03 协方差与精度语义修正后；`scripts/aux_body_measure.mjs`，不改冻结工具）

> **演进**：FIX-01 消除循环论证与中间部件冒充；FIX-02 用径向法线 LS 求连续中心（投票仅定位）；FIX-03 修正两点语义——(1) 中心协方差改由 `AᵀA` 设计矩阵推导，不再把 `RMS/√n` 当作二维中心标准误；(2) 拆分「测量算法精度」（已知真实中心的合成基准，≤0.10 mm）与「模型几何偏差」（GLB 实测 vs 设计目标 48 mm，按 Stage A ±0.5 mm）。三代历史结果分别保留在 `legacy_pre_fix01` / `legacy_fix01` / `legacy_fix02` 段与 §5.3，未静默删除。

冻结检查器要求 `|X|<8` 且法线朝下的主体外壁底部点；本模型主体下半部与支撑台融合，无裸露向下外壁法线，故 G5/G6/G8 被标 NOT_TESTED。三项**只从最终 GLB**（`evidence/raw/sculta/bearing_housing.glb`）经目标无关圆柱拟合测得，写入 `evidence/aux_body_measure.json`（3/3 OBSERVED）：

| ID | 指标 | FIX-03 实测 | 设计目标 | 偏差 | 容差 | 状态 | 方法 |
|---|---|---:|---:|---:|---:|---|---|
| G5 | 主体外径（最终 GLB 拟合）| 70.017 | 70 | +0.017 | ±0.5 | OBSERVED | 2 × 外壁点平均半径（拟合半径 35.0084 mm）|
| G6 | 主体中心高 Y（连续 LS）| 47.962 | 48 | −0.038 | ±0.5 | OBSERVED | 径向法线 LS 交点（非整数投票格）；偏差按 Stage A 容差判定 |
| G8 | 主体轴向宽度（最终 GLB 拟合）| 50.000 | 50 | 0 | ±0.5 | OBSERVED | 同一批外壁点的 glTF Z 跨度 [-25, 25] |

**拟合算法（`scripts/aux_cylinder_fit.mjs`，纯函数，不含任何目标尺寸）**：
1. 取 |N.z|<0.10 的径向法线点（圆柱轴 = glTF Z）。
2. 两两求径向法线交点并按 1 mm 网格投票，仅用于**定位主峰区域**：主票 (0,48) 58048 票、次票 1152（主导性 50×）。
3. 连续中心精化：对每条径向法线建立残差 `r=cx·ny−cy·nx+(py·nx−px·ny)`，最小二乘求解连续 (cx,cy)；按残差中位数尺度剔离群后重解一次。真实 GLB：158 条支持法线、0 离群、LS RMS=0.0873 mm。
4. **FIX-03 协方差**：设计行 `aᵢ=[nyᵢ,−nxᵢ]`，`(AᵀA)=[[Σny²,−Σnynx],[−Σnynx,Σnx²]]`；`σ²=RSS/(n−p)`，`p=2`，`cov(β)=σ²(AᵀA)⁻¹`。真实 GLB：`AᵀA=[[61.091,0],[0,96.909]]`、`det=5920.27`、`σ=0.08785`、`SE_x=0.01124`、`SE_y=0.00892`、二维协方差 `{xx:1.2634e−4, xy:0, yy:7.964e−5}`（mm²）、条件数 1.5863、有效自由度 156、法线方向覆盖 10/12 个 30° bin。
5. **FIX-03 可靠性门禁**：`cond(AᵀA)>100`、`有效自由度<10`、法线方向覆盖<3 bin、`RMS>0.20 mm`、`max(SE_x,SE_y)>0.10 mm` 任一成立 → 返回 null → `NOT_TESTED`。不再用 `RMS/√n` 充当二维中心标准误。
6. 统计限制披露：GLB 三角网格顶点法线存在几何相关性，`σ²(AᵀA)⁻¹` 假设观测独立，故 SE 是**稳定性指标**，不是认证公差；方法间相互印证见下文交叉验证。

**算法测试（`scripts/test_aux_cylinder_fit.mjs`，47/47 PASS；原始日志 `evidence/aux_fit_tests_run.txt`，结构化证据 `evidence/aux_fit_tests.json`）**：
- FIX-02 原 28 项全部保留并通过。
- FIX-03 新增 19 项**真实三角网格**测试（`scripts/mesh_cylinder_bench.mjs`）：构造多边形圆柱的三角面，法线由面叉积（flat）或相邻面法线平均（smooth）生成，**不是解析径向法线**。几何来源可证：flat 质心半径 = `R·cos(π/segs)` < R；smooth 面法线位于半分段角 `π/segs`，与顶点径向角不同。
- 覆盖：flat/smooth、分段 24/36/48/56/64/96、旋转相位、非均匀角/轴采样、法线噪声+位置扰动、错误法线+台座/加强筋干扰、X/Y 亚毫米偏移，六个真实中心 **48.00/48.10/48.20/48.35/48.60/47.80** 全部可区分。
- 已知真实中心的最大测量误差 **0.0323 mm ≤ 0.10 mm**（18 个网格用例）；稀疏网格（segs=5）返回 null。合成几何，未改动正式 GLB。

**FIX-03 精度语义分离**：
- **A 测量算法精度**（`algorithm_precision`）：来自已知真实中心的合成基准 `max_error=0.0323 mm ≤ 0.10`，配合拟合稳定性（cond 1.5863、RMS 0.0873、SE_max 0.01124、dof 156）。正式 GLB 的 SE 只作稳定性指标，不充当精度证明。
- **B 模型几何偏差**（`model_geometric_deviation`）：G6 实测 47.962 mm vs 设计 48 mm，偏差 −0.038 mm，按 Stage A ±0.5 mm 判 OBSERVED。**该偏差是模型几何，不是算法误差**；不再因 0.038 mm 把算法精度误判失败。

**正式 GLB 独立交叉验证（`independent_cross_validation`）**：在径向法线 LS 之外，新增第二种估计器——对同一批外壁顶点坐标做 Kàsa 代数圆拟合（纯坐标，不复用 LS 结果）。区域定位用数据驱动的法线交点质心 `(0, 47.98896)`，不使用设计中心/半径筛选。结果：LS 中心 `(0, 47.9623)`（158 支持法线，RMS 0.0873），Kàsa 中心 `(0, 48.0000)`（158 样本，RMS 0），两者 `Δ=0.0377 mm ≤ 0.10 mm`，**agreement_pass=true**。这是方法互证，不代表已获得制造尺寸。

**FIX-02 → FIX-03 差异**：G5 70.017→70.017、G6 47.962→47.962（数值不变）、G8 50.000→50.000；变化的是语义与证据——`0.00694 mm` 旧不确定性被明确弃用（见 `legacy_fix02.deprecated_stats`），改为 AᵀA 协方差；精度门改由基准测试驱动。FIX-02 结果见 `legacy_fix02` 段。

辅助结果不作为冻结 `geometry_check.json` 的替代；两者并列提交，供独立审核裁定。

### 5.2.1 FIX-04 门禁完整性修复（窄范围）

FIX-04 **只修正自动门禁的 PASS 判定**，不重新建模、不重新导出 GLB、不重新运行 Sculta/Blender/Three.js/WebGL，也不改测量算法。FIX-03 的 47 项测试与 G5/G6/G8 数值保持不变；修复的是“测试 FAIL 却写 JSON PASS”和“生产脚本只信 `pass=true`”的门禁漏洞。

| 项 | FIX-04 结果 |
|---|---|
| 分支 / 基线 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-04` / `bb28dfadffe0996a80053e089e7b196aaad70537` |
| 新增门禁模块 | `scripts/aux_fit_gate.mjs`：`evaluateMeshRow()` + `evaluateFitBenchmark()`，从每一行重算 PASS |
| 测试脚本修复 | `scripts/test_aux_cylinder_fit.mjs`：JSON 单项 status 与控制台断言共用同一判定；新增 `geometry_source_pass`；精度汇总不再 `.filter(error != null)` |
| 生产脚本修复 | `scripts/aux_body_measure.mjs`：读取 `aux_fit_tests.json` 后独立重算 18 行完整性、六中心覆盖/可区分/未量化、逐项与整体一致性；`b.pass=true` 不再单独解锁 G6 |
| 正向测试 | 47/47 原算法测试 PASS；18/18 网格用例 PASS；`max_center_error_mm=0.0323 ≤0.10`；gate reasons=none |
| 负向测试 | `scripts/test_aux_fit_gate.mjs`：15/15 PASS（null / NaN / Infinity 误差、单项 FAIL、`fail_count=1`、用例缺失、中心缺失、`pass=true` 与逐项矛盾、`pass=false` 数据全过、超差、几何来源断言失败、中心量化重复、最大值不一致、limit 不一致）|
| 生产二次门禁 | `benchmark_gate_pass=true`、`gate_reasons=[]`；G6 保持 OBSERVED；若任一门禁失败，G6 写 NOT_TESTED，G5/G8 各自状态保留 |
| 历史保留 | `evidence/aux_fit_tests.json:legacy_fix03` 与 `evidence/aux_body_measure.json:legacy_fix03` 固化 FIX-03 结果及原始 SHA256 |

**门禁判定口径**：`fail_count===0`、18 个预期网格 ID 齐全且唯一、18/18 逐项 PASS、所有 `true/measured/error` 有限、误差均 `≤0.10 mm`、六个要求中心 48.00/48.10/48.20/48.35/48.60/47.80 均有有效记录且测量中心两两可区分、非整数中心未被量化为整数、声明的最大误差与逐行重算一致、`pass` 字段与逐项状态一致。任一条件不满足 → `algorithmPrecision.overall_pass=false` → G6 `NOT_TESTED`。

交叉验证差值 `0.0377 mm` 仍独立报告，未混入合成基准最大误差。`geometry_check.json` 仍 `NOT_TESTED`、`validate_evidence` 仍 `FAIL`，FIX-04 未注入冻结 manifest，未修改 Stage A ±0.5 mm 验收容差。

### 5.2.2 FIX-05 生产失败路径修复（窄范围）

FIX-05 只修复失败关闭与状态一致性，不改测量算法、基准数据或模型。新增纯函数模块 `scripts/aux_production_gate.mjs`；正常数据的 G5/G6/G8、0.0323 mm 精度、0.0377 mm 交叉验证差值均不变。

| 项 | FIX-05 结果 |
|---|---|
| 分支 / 基线 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-05` / `e6cfb684233396b9eae0a95da1f14dc4e56dce08` |
| 退出码 | 仅 `overall=OBSERVED` 且 benchmark gate、algorithm precision、fit stability 全部通过才 exit 0；FAIL / NOT_TESTED / 基准缺失 / 无法解析 / 门禁失败 / 拟合不可靠均非零 |
| JSON / 控制台 | 新增 `production_gate_pass`、`production_gate_reasons`、`exit_status`、`exit_code` |
| G6 状态同步 | `finalizeProductionResult()` 先定 G6 最终状态，再同步 `modelGeometricDeviation.primary.status`；门禁失败统一 `NOT_TESTED` + `measurement_role=diagnostic_only` |
| 正常生产 | exit 0；overall=OBSERVED；gate reasons=[]；G5=70.017 / G6=47.962 / G8=50.000；max error=0.0323；cross Δ=0.0377 |
| 失败路径测试 | `scripts/test_aux_production_gate.mjs` 13/13 PASS（内存模拟，不读/不改正式证据）；覆盖基准缺失/不可解析、三类门禁失败、overall FAIL/NOT_TESTED、G6 降级/观察同步、G5/G8 保持、G8 缺失 |
| 冻结边界 | GLB、`.sculta`、基准 JSON、冻结检查器、算法模块、算法测试逻辑、Stage A 文档均未改；WebGL 仍 NOT_TESTED |

### 5.3 旧辅助测量结果（FIX-01 前，仅历史留档，不作为指标结论）

| ID | 指标 | 实测 | 方法 | 弃用原因 |
|---|---|---:|---|---|
| G5a | 主体外径（旧 GLB）| 70 | 半径 (34.7,35.3) 环带顶点 X 跨度，n=182 | **筛选用了预期中心 (0,48) 与预期半径 35**，循环论证 |
| G8a | 主体轴向宽度（旧 GLB）| 50 | 同环带顶点 Z 跨度 | 同上，依赖目标筛选 |
| G5b | 主体外径（observation）| 70 | parts.body bbox X 跨度 | 中间部件，非最终 GLB |
| G8b | 主体宽度（observation）| 50 | parts.body bbox Y 跨度 | 中间部件，非最终 GLB |
| G6b | 主体中心高（observation）| 48 | parts.body bbox Z 中点 | **中间部件 bbox**，非最终 GLB 融合实体 |

旧值在数值上恰与冻结目标一致，但来源不独立，已由 §5.2 的最终 GLB 实测取代。

### 5.4 FIX-06 独立截面几何验证（不同算法交叉验证）

FIX-06 新增 `scripts/independent_section_measure.mjs`，建立与 FIX-05 径向法线 LS 具有实质差异的第三条路径。共同输入仍只是正式 GLB（`POSITION` + 三角面索引），因此这是**同一模型上的算法间交叉验证**，不是独立仪器或独立模型验证。

**方法差异**：FIX-05 读取顶点 `NORMAL`，用径向法线交点投票定位、法线残差 LS 求中心、外壁点半径均值求 G5/G8；FIX-06 完全不读 `NORMAL`、不导入 `aux_cylinder_fit.mjs`、不使用 Kàsa 结果或设计尺寸作为初值。它先在固定截平面上求三角面交线段端点，再用确定性 RANSAC + 几何圆精化拟合截面圆；在强支持候选中取较大半径以区分外壁与轴承孔；G5/G6 用各截面接受圆的 median，G8 用落在聚合圆上且跨越非零 Z 区间的三角面 Z 跨度。

**测量前固定的规则**：49 个内部截面，位置为 `z_min + (z_max-z_min)*i/50`（i=1..49）；RANSAC 4000 次、种子 20261218；inlier 容差 0.25 mm；最少 14 个 inlier；角覆盖 ≥150°；强候选 dominance=0.25；最少接受 5 个截面。没有按结果挑选截面，也没有用 70/48/50 作为筛选条件。

| 指标 | FIX-06 独立实测 | 设计目标 | 偏差 | Stage A 容差 | 状态 | FIX-05 值 | 与 FIX-05 差值 |
|---|---:|---:|---:|---:|---|---:|---:|
| G5 主体外径 | 69.98518 mm | 70 | −0.01482 | ±0.5 | OBSERVED | 70.017 | −0.0318 |
| G6 主体中心高度 | 48.00083 mm | 48 | +0.00083 | ±0.5 | OBSERVED | 47.962 | +0.0388 |
| G8 主体轴向宽度 | 50.00000 mm | 50 | 0 | ±0.5 | OBSERVED | 50.000 | 0 |

逐截面：49/49 接受，0 拒绝；半径 median=34.99259 mm、范围 34.99102–34.99872 mm、std=0.00213 mm；中心 Y 范围 47.99677–48.00169 mm、std=0.00133 mm；拟合 RMS median=0.00736 mm、max=0.00923 mm；G8 支持三角面 168 个，Z 跨度 −25 至 +25 mm。完整逐截面与候选圆记录见 `evidence/independent_geometry_measure.json`。

**合成测试**：`scripts/test_independent_section_measure.mjs` 10/10 PASS，真值刻意避开 70/48/50。覆盖标准圆柱、非整数中心、稀疏轴向细分、旋转相位、非均匀角/轴采样、位置扰动、短弧不完整截面（正确 NOT_TESTED）、额外连接几何、非圆形/小圆干扰、无效与退化三角面（正确 NOT_TESTED）。结构化结果 `evidence/independent_geometry_tests.json`，原始日志 `evidence/independent_geometry_tests_run.txt`。

冻结 `geometry_check.json` 仍 NOT_TESTED，`validate_evidence` 仍 FAIL；FIX-06 未注入冻结 manifest，未改 Stage A ±0.5 mm 容差。

### 5.4.1 FIX-07 独立测量失败关闭与退出码（窄范围）

FIX-07 **只修复验证工具的失败路径**，不改截面拟合算法、RANSAC 参数、截面选择规则、统计方法，也不改任何测量数值。

- 原 `independent_section_measure.mjs` 仅在 `status==='FAIL'` 时 exit 1，`NOT_TESTED` 会错误返回 exit 0。
- 新增纯函数 `scripts/independent_measure_gate.mjs`（`evaluateIndependentMeasureGate`），作为唯一的生产退出判定。仅当 `status==='PASS'` 且 G5/G6/G8 三项均 `OBSERVED`、观测值与误差有限且在容差内、`counts` 一致、三项测量值有限且无累积失败原因时，`production_gate_pass=true`、`exit_code=0`。
- `NOT_TESTED` **保留原状态**，不被改写为 FAIL 或 PASS，但一律非零退出。输入文件缺失、GLB magic/version 异常、JSON 无法解析、非三角形 primitive、无有效截面、有效截面不足、结果不完整均通过 `failureResult()` 落入 `NOT_TESTED` 并 exit 1。
- 结果 JSON 与控制台新增 `production_gate_pass`、`production_gate_reasons`、`exit_status`、`exit_code` 字段。

**正常正式 GLB 运行**：`node scripts/independent_section_measure.mjs` → `exit_code=0`，`status=PASS`，G5/G6/G8=69.98518/48.00083/50.00000 mm，与 FIX-06 **逐字节一致**（对比 `status/measurements/checks/slices/accepted_slices/rejected_slices/candidate_summary_by_slice/axial_bbox_mm/counts` 全部相同；仅新增门禁元数据字段与 `task/revision` 标注）。

**失败路径测试**：新增 `scripts/test_independent_measure_gate.mjs`，11/11 PASS。每层用例同时跑两套判定：(A) 纯函数门禁断言；(B) **真实进程退出码**——脚本以 `--emit-exit=<case>` 重新执行自身，用同一门禁函数 `process.exit(gate.exit_code)`，父进程 `spawnSync` 断言实际 OS 退出码。11 项覆盖：完整 PASS(exit 0)、超差(exit 1)、有效截面不足(NOT_TESTED, exit 1)、无有效三角面(NOT_TESTED, exit 1)、测量对象缺失、NaN/Infinity 非有限值、缺失 G8、状态与 counts 冲突、null 结果、NOT_TESTED 状态保留。所有 NOT_TESTED/FAIL 模拟实测 `PROCESS_EXIT=1`。测试仅用内存对象，未读/改正式 GLB，也未改 FIX-06 的 `independent_geometry_tests.json`（SHA 仍 `dcd9c54b…`，原 10 项合成测试 10/10 PASS 回归通过）。

## 6. 下游兼容性验证

### 6.1 Blender（真实导入）

| 项 | 值 |
|---|---|
| 版本 | 4.5.10 LTS（`version_policy.py:blender_version_matches` 校验 ok）|
| 方式 | `blender --background --python scripts/import_blender.py -- evidence/blender_import.json` |
| 状态 | PASS，exit 0；`bpy.ops.import_scene.gltf` 真实导入 |
| 对象 / 网格 | 1 mesh `housing`：1667 verts / 3375 edges / 1720 polys |
| 尺寸（真实换算）| size_m=[0.1200,0.0500,0.0830]；size_mm=[119.999997,50.000001,82.999997] |
| 日志 | `evidence/blender/run.log`（256 B）；`evidence/blender_import.json` |

### 6.2 Three.js（真实解析）

| 项 | 值 |
|---|---|
| 版本 | 0.160.0（GLTFLoader 对应发行版，策略校验 ok）|
| 方式 | `GLTFLoader.parse`（隔离环境 three 0.160.0），非 JSON 结构检查 |
| 状态 | PASS，exit 0；`parse_success=true` |
| 网格 | 1 mesh `housing`，1667 vertices / 1720 triangles，warnings=[] |
| scene bbox | min=[-0.06,0,-0.025] max=[0.06,0.083,0.025] |
| 日志 | `evidence/threejs/run.log`；`evidence/threejs_parse.json` |

### 6.3 WebGL 实际渲染（FIX-06）

**PASS（软件渲染）**。真实 Chrome 159.0.8154.107 + Three.js 0.160.0 + WebGL 2.0，GLB 由正式 `GLTFLoader.loadAsync` 加载并加入实际 `THREE.Scene`；`WebGLRenderer.render()` 对 front / side / three_quarter 三个视角各执行 1 次，每次 `render.calls=1`、`rendered_triangles=1720`、`gl.getError()=0`。Canvas 非背景像素分别 94046 / 68051 / 59482，截图直接来自 `canvas.toDataURL('image/png')`。

| 项 | 值 |
|---|---|
| 浏览器 | Google Chrome 159.0.8154.107（headless=new）|
| WebGL | WebGL 2.0 (OpenGL ES 3.0 Chromium)，GLSL ES 3.00 |
| 渲染器 | ANGLE / Vulkan 1.3.0 / SwiftShader Device（Subzero）|
| 软件渲染 | `software_rendering=true`；**不是 GPU 硬件加速 PASS** |
| 加载 | 1 mesh `housing`，1667 vertices / 1720 triangles |
| 视角 | front、side、three_quarter；均实际绘制并检查像素 |
| 截图 | `evidence/webgl/screenshots/{front,side,three_quarter}.png` |
| 人工目视 | 三张 WebGL Canvas 截图均可打开并能辨认轴承座主体、轴承孔、支撑筋与底座孔 |
| 环境/结果 | `evidence/webgl/environment.json`、`evidence/webgl/render_result.json`、`evidence/webgl/run.log` |

WebGL PASS 只说明真实 WebGL 上下文完成了绘制与有效截图，不代表模型几何全部合格，也不改变冻结 `geometry_check.json` 的 NOT_TESTED 状态。

### 6.3.1 FIX-07 控制台错误溯源与分类（窄范围）

FIX-06 的 `run.log` 记录了一条无 URL 的 `Failed to load resource: ... 404 (Not Found)`。FIX-07 **只增强错误采集与资源路由**，渲染流程、GLB、场景、相机、WebGL 绘制均未改。

**404 溯源**：新增 `--diagnose-404` 模式——不应用 favicon 修复、用显式 `<link rel="icon" href="/favicon.ico">` 强制浏览器发起与隐式行为等价的请求。捕获结果：

| 字段 | 值 |
|---|---|
| 失败 URL | `http://127.0.0.1:<port>/favicon.ico` |
| console 文本 | `Failed to load resource: the server responded with a status of 404 (Not Found)` |
| console source_url | `http://127.0.0.1:<port>/favicon.ico` |
| 类型 | 浏览器自动 favicon 请求，**非必要资源**；非 Three.js/GLB/WebGL |

证据：`evidence/webgl/404_diagnosis.json`、`evidence/webgl/diagnose_404_run.log`。

**处理方式**：正常模式页面加 `<link rel="icon" href="data:,">` 阻止隐式请求，服务器对 `/favicon.ico` 返回 204。复跑后 `console_error_count=0`、`http_failures=[]`、`necessary_http_failure_count=0`。

**四类错误分别记录**（`render_result.json.error_classification`）：WebGL API 错误（`gl.getError()` 逐视角）、页面 JavaScript 异常（`pageerror`）、浏览器 console 错误（含 type/text/source_url/line/column）、HTTP 资源失败（4xx/5xx 与 requestfailed，含 url/status/resource_type，区分必要/非必要）。仅必要资源失败、页面异常或 WebGL 绘制/API 失败阻塞整体 PASS；普通浏览器资源错误不再被误称为 WebGL 错误。

**复跑结果**：`node scripts/render_webgl_validation.mjs` → exit 0，`status=PASS`，八阶段全 PASS；三视角 `render.calls=1`、`triangles=1720`、`gl_error=0`、非背景像素 94046/68051/59482；`software_rendering=true`（SwiftShader，非 GPU 硬件加速）。4 条 console `warn` 为 `ReadPixels` GPU stall 性能提示，非错误。`render_result.json` 含完整 `error_classification`。三张截图 SHA256 与 FIX-06 **逐字节相同**（`9a5acba9…`/`c98a9cc0…`/`86aeb003…`），证明渲染输出未变。

## 7. 证据校验器结果（如实披露）

`scripts/validate_evidence.mjs`：`overall=FAIL`，exit 1。

- 11/11 必需文件存在且非空（stderr.txt 为唯一允许空文件，本次 151 B 非空）；GLB 头 ok；exit_code=0；输入 SHA 三方一致；stdout ok:true。
- 版本门禁：Blender 4.5.10 LTS ✓、Three.js 0.160.0 ✓。
- 下游：geometry=`NOT_TESTED`、blender=`PASS`、threejs=`PASS`、webgl=`NOT_TESTED`。
- **唯一问题**：`geometry_check overall != PASS (got NOT_TESTED)`。
- 未降低阈值、未修改校验器、未把 §5.2 辅助结果或 FIX-06 新证据注入冻结 manifest。
- FIX-06 按任务要求复跑一次：`evidence/frozen_validator_fix06_run.txt`，`overall=FAIL`、`exit 1`、problems=1（`geometry_check overall != PASS (got NOT_TESTED)`）；`evidence_manifest.json` SHA256 复跑前后均为 `72661e39fdbff599fb4b8c7603857e39d57f265e7bfaeb224f7156a8b78c5c83`，未被改写。

## 8. 失败项 / 未测试项 / 已知限制

- 失败项：冻结证据校验器 1 项（见 §7），源于冻结几何检查器启发式与融合实体的不匹配，不是几何超差。
- WebGL 渲染已由 FIX-06 实测 PASS（SwiftShader 软件后端）；未测试：GPU 硬件加速路径与生产环境不同浏览器/驱动组合。
- 限制：genus/loops/watertight 等拓扑来自 Sculta 引擎 observation；0.4.7 无独立面级自交数值 API，SELF_INTERSECTION 仅原生 lint。
- 限制：`--scene` 变体的 6-mesh GLB 与正式单一 housing GLB 并列保留，审核时可对照；均来自同一冻结 `.sculta`。
- 未做：载荷/应力/疲劳/配合/工业完整设计；未改模型规格；未启动管道弯头/机械壳体；未进入 Stage C；未归档。

## 9. 原始证据索引

见 Stage B 证据索引 [`STAGE_B_EVIDENCE_INDEX.md`](./STAGE_B_EVIDENCE_INDEX.md)。Stage A 的 `../EVIDENCE_INDEX.md` 为冻结归档文档，本任务未修改。所有 SHA256 在 Stage B 索引中逐文件登记。

## 10. 原始证据 SHA256 速查

| 文件 | bytes | SHA256 |
|---|---:|---|
| bearing_housing.sculta | 2539 | `287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8` |
| evidence/raw/sculta/stdout.txt | 4741 | `7ba5bbb0264c43c2d865a761fc2797e75a3181f1933f56a257ce813f1be4fa03` |
| evidence/raw/sculta/stderr.txt | 151 | `50b33890c637ebabefa27d5d47e5f3b816287d02771614787577d1466adcf0dc` |
| evidence/raw/sculta/exit_code.txt | 1 | `5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9` |
| evidence/raw/sculta/run_meta.json | 690 | `fd2b5a26a0375b003168d19c4070058f25c8fa3ffbc99ca3cecb42d5fd02d6b7` |
| evidence/raw/sculta/bearing_housing.glb | 51396 | `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89` |
| evidence/geometry_check.json | 7191 | `8549188fcbea508dfd44e484ed4c11d88917542324eb830fcd1141acdfe38c11`（冻结，FIX-04 未改）|
| evidence/aux_body_measure.json | 12121 | `a22e8c6e6d493afee37cd863d21d03bc5de69bec8c2f148b8d301ad804b6eca4`（FIX-05 fail-closed + G6/偏差状态同步）|
| evidence/aux_fit_tests.json | 10850 | `e6c953edbbcc8dd9e3c9a45253ca53b61571564747539040b96ffe2c37c261c3`（FIX-04 门禁字段 + `legacy_fix03`）|
| evidence/aux_fit_gate_tests.json | 5072 | `3713803a1205514da72ae71f54d28af8127780dc881794438aa9501a1b635602`（FIX-04 门禁正负向测试结果）|
| evidence/aux_fit_gate_tests_run.txt | 2893 | `9fca8083715da5b3a5b7941f2521344a144aa861966f6bb7052455ba762c2b54`（FIX-04 门禁测试原始日志）|
| evidence/aux_production_gate_tests.json | 3911 | `f5949c80a8125f06bf303daae9b2db81e7ce602c3398565fc709d548adefe466`（FIX-05 失败路径测试结果）|
| evidence/aux_production_gate_tests_run.txt | 2019 | `e94be557fe1ff4a3817e93142a0e32a5aad7a652f79c4fe045b6976397dbcda0`（FIX-05 失败路径测试原始日志）|
| evidence/independent_geometry_measure.json | 256116 | `55f715085bf7f9a58e73de01073dc71ee3f102d14c8a2b9a29b29b987489ce15`（FIX-07 门禁字段；测量内容与 FIX-06 逐字节一致）|
| evidence/independent_geometry_measure_run.txt | 1438 | `920be70a8b33f35e9c6ac00439eff782e6d5b1f8445462ce6ca92fae7060e090`（FIX-07 独立截面测量运行输出，exit 0）|
| evidence/independent_geometry_tests.json | 120061 | `dcd9c54b27601cb72084b0bae94b57c894f2d54c52901ec3c4e8613f178f750a`（FIX-06 合成测试结果；FIX-07 未改）|
| evidence/independent_geometry_tests_run.txt | 2005 | `3bcc7077ad2f6ef2945348b75319bb259d7de26d04bf27e556371e6c2c703ad8`（FIX-06 合成测试日志；FIX-07 回归 10/10）|
| evidence/independent_measure_gate_tests.json | 16339 | `9156c6fa126498b44686416965d62f0d58c8cbca86f5e532c87c276ddd3da2a2`（FIX-07 11 项失败路径门禁测试：函数 + 真实进程退出码）|
| evidence/independent_measure_gate_tests_run.txt | 1600 | `73d2360a8fe216adf57b3c8a267dcbf7a37a0aaf5ec242da1604748313a5699a`（FIX-07 门禁测试日志，11/11 PASS）|
| evidence/webgl/environment.json | 1094 | `31539a0788be78fa874b5fdfec826be990836febf999496fe05976e5f715cb8c`（FIX-06 WebGL 环境；FIX-07 复跑未变）|
| evidence/webgl/render_result.json | 11679 | `41f93df63290a11585acb7be7bee922f6534f5983a3e09013bf049fbb99df8aa`（FIX-07 完整错误分类 + 404 修复）|
| evidence/webgl/run.log | 3166 | `035840933e59d3cc9a9f61c81f137428577607ee2668167f0c6233c45d607e8d`（FIX-07 WebGL 运行日志，exit 0，console_error=0）|
| evidence/webgl/404_diagnosis.json | 1214 | `1457749fd497b13f512d0f8f2315842376d95854f8ad06d84f4b84df554b32d1`（FIX-07 404 溯源：/favicon.ico）|
| evidence/webgl/diagnose_404_run.log | 4351 | `c7b92e502ca39561083dc4f89c64c6d8a953034abc32ba4107d2f5f6da3ce34d`（FIX-07 诊断模式运行日志）|
| evidence/webgl/screenshots/front.png | 40342 | `9a5acba9f25c7c4eab95d61e69f594dff6dc246b731d7abb54e1aa6503724c35` |
| evidence/webgl/screenshots/side.png | 46904 | `c98a9cc0e54cbdf3eddf2340da23e86940fa87d1373128c9936c34d1806131d8` |
| evidence/webgl/screenshots/three_quarter.png | 53406 | `86aeb0031606074731b34e48317f817c87097a07fe675e1173aed524dec36f05` |
| evidence/frozen_validator_fix06_run.txt | 795 | `1cc1fc8ca49a31a1dfa9fd5a01c925c0be70cbf81bf6e69230c092683fa78a85`（FIX-06 冻结校验器复跑，仍 FAIL）|
| scripts/aux_cylinder_fit.mjs | 16463 | `98dcf6f5148cf309385e379ac9cb5607f2e045222b4c684a8688e2e5434e296e`（FIX-03 AᵀA 协方差 + 独立 Kàsa 拟合；FIX-04 未改）|
| scripts/test_aux_cylinder_fit.mjs | 13752 | `6c0860f87f4dd6049360bf088a1a64eb84cbfd1440f3f0d575c27578942f0da8`（FIX-04 47 项测试 + 统一逐项/整体门禁）|
| scripts/mesh_cylinder_bench.mjs | 7577 | `a621c12fb381e5f60a2ee4f150c7074e047de596c50dcbdc0c8a607fb2402d62`（FIX-03 真实三角网格生成器；FIX-04 未改）|
| scripts/aux_fit_gate.mjs | 8402 | `bc57a1264e554ce517bc144b1fcd3ae8a3e82ff99c13536257983a756fda7f88`（FIX-04 纯函数门禁；FIX-05 未改）|
| scripts/test_aux_fit_gate.mjs | 4474 | `b27f32d90cc02613d80c4a0b71a17df81d73510f56ac8d5330cc900f52f6f55b`（FIX-04 15 项门禁正负向测试；FIX-05 未改）|
| scripts/aux_body_measure.mjs | 17717 | `1596c4c6dd6f03c4d59f3bbfed2406e00034f4b0b90154849a2d5194548c6bdd`（FIX-05 fail-closed 退出码 + G6/偏差状态同步）|
| scripts/aux_production_gate.mjs | 4287 | `cae918916d9f2c2061d178227c765d4da248409a917c26c78e2920b668774cc5`（FIX-05 生产判定纯函数）|
| scripts/test_aux_production_gate.mjs | 8841 | `6c777d931ec7d68ae3f05ad2cac6dde4b2850e3e6ab0a5f626e8ce4a19bae8fb`（FIX-05 13 项失败路径测试）|
| scripts/independent_section_measure.mjs | 23448 | `896fb82939004c77c62c267cfe1e136676ffe32e511d42e7be6b546a592839b8`（FIX-07 失败关闭 + 门禁；拟合算法同 FIX-06）|
| scripts/independent_measure_gate.mjs | 4798 | `193c2f3179906890dc2c6733812e464660756aa2a00e63c84e355fb44f10684c`（FIX-07 新增独立测量纯函数生产门禁）|
| scripts/test_independent_measure_gate.mjs | 7512 | `1cd28b2f6353f17273ab19f40359422de4838fa27bede4b35b31e0182f0e8fbb`（FIX-07 11 项失败路径测试，含真实进程退出码）|
| scripts/test_independent_section_measure.mjs | 8983 | `22e0cfe1b73f0a6d20509cdf2b966d8fa5fc71207d8f01fa514b0f0498fbc55c`（FIX-06 10 项合成测试；FIX-07 未改）|
| scripts/render_webgl_validation.mjs | 21419 | `84c65902d4f0212b73ea0c41b81b4a367138dbd72e0f688c6eecb0ac8e22b07c`（FIX-07 错误分类 + 404 修复/溯源；渲染流程同 FIX-06）|
| evidence/aux_body_measure_run.txt | 496 | `44f7b8f9d04733945d8678626bb8de6e47cd443ca39a6469ac0cd1bc51d0404b`（FIX-05 测量运行输出，exit 0）|
| evidence/aux_fit_tests_run.txt | 3989 | `dc87dd8262181d261e2cef4d16eab4b8f553a1ef3867e56189074839d1088f85`（FIX-04 47 项测试原始日志，含逐行真值/实测/误差/几何来源/状态）|
| evidence/blender/run.log | 256 | `fdc956549c5aaf44cf37b20591b82db0c721507faa1bd1f01042f302b6438027` |
| evidence/blender_import.json | 915 | `c852ee4d5c631d6956d2532acf3ed1778af43419df34b9b06a95bf5172d64ddd` |
| evidence/threejs/run.log | 68 | `ccbe87f1bbc8fe93b1af039e44fd5969ffcd621cd2c6bcff79218898432725d1` |
| evidence/threejs_parse.json | 736 | `84fb21f451b69930cb4b86ffd2e230f87b09f8fcf890acf806182abbbfc547b4` |
| evidence/evidence_manifest.json | 4298 | `72661e39fdbff599fb4b8c7603857e39d57f265e7bfaeb224f7156a8b78c5c83` |

完整逐文件哈希以 [`STAGE_B_EVIDENCE_INDEX.md`](./STAGE_B_EVIDENCE_INDEX.md) 为准；表内 "见 EVIDENCE_INDEX.md" 项已在 Stage B 索引给出完整值。
