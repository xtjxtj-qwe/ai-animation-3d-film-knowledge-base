# STAGE_B_ACCEPTANCE_V2 — 轴承座 Stage B 验收契约 V2（候选稿）

> 状态：`DRAFT`（候选标准）。版本：`V2.0.0-DRAFT-2`（FIX-03 定点修订；未升级为 ACTIVE，未生效）。
> 本文件是**验收标准设计与机器可读契约定义**，不是模型修复，也不是最终验收执行。
> 机器可读权威：`stage_b_acceptance_v2.json`（结构由 `stage_b_acceptance_v2.schema.json` 校验）。
> V1/V2 权威边界与迁移规则见 `V2_MIGRATION_AND_AUTHORITY.md`。

---

## 0. 本轮边界与不可越界声明

- 本轮**只**新增 `acceptance-v2/` 下四份契约文件（本文 + JSON + Schema + 迁移文档）。
- 未修改 `.sculta`、正式 GLB、`geometry_check.json`、`evidence_manifest.json`、任何冻结脚本、FIX-01～07 历史证据、Stage A 归档。
- 未重跑 Sculta / Blender / Three.js / WebGL；未新增几何测量程序或拓扑检查器；未重新建模或导出。
- 未将 V2 标记为正式生效；未宣称 Stage B 通过验收；未启动 Stage C；未归档 Stage B。
- V2 `status=DRAFT` 的语义：契约候选稿已成形，**须用户明确审核批准后方可生效为验收权威**。

---

## 1. V1 与 V2 的权威关系（摘要）

| 项 | V1（历史冻结验收链） | V2（本契约） |
|---|---|---|
| 范围 | Stage A 冻结规格、原始 `.sculta`/GLB、`geometry_check.json`、`evidence_manifest.json`、冻结检查器、FIX-01～07 补充证据 | Stage B 独立验收标准：拓扑、贯通、连接、独立几何、下游、渲染 |
| 结果 | 几何 `NOT_TESTED`；manifest `FAIL`；Stage B `PARTIAL` | 全部强制项 `NOT_TESTED`（契约未执行），总体 `NOT_TESTED` |
| 权威 | 历史结果永久保留，不得修改 | 独立版本号 / 项目 ID / 输入清单 / 证据引用 / 状态 / 总体规则 |
| PASS 语义 | V1 的 `geometry_check=PASS` 只由 V1 冻结链产生 | V2 PASS 仅表示「满足 V2 契约」，不改写任何 V1 结果 |

**硬规则**：不得把 V2 的 PASS 回填为 V1 的 PASS。V2 契约完成后先作 `DRAFT` 提交；未经用户批准不得标为正式生效。

---

## 2. 验收项目总览

共 **41 项**：**强制 37 项** + **诊断 4 项**（`GEO-008`、`TOPO-008`、`TOPO-009`、`TOPO-010`）。

- 状态枚举：`PASS` / `FAIL` / `NOT_TESTED` / `PARTIAL` / `NOT_APPLICABLE`。
- 当前 37 个强制项全部 `NOT_TESTED`；3 个原诊断项（`GEO-008`/`TOPO-008`/`TOPO-009`）`NOT_APPLICABLE`；新增信息项 `TOPO-010` `NOT_TESTED`。状态计数：`NOT_TESTED=38`、`NOT_APPLICABLE=3`，总体 `NOT_TESTED`。
- 每一项的完整字段（target / tolerance / tolerance_source / `required_evidence_levels` / `required_input_artifacts` / `historical_context_refs` / `evidence_refs` / status_rationale）以 `stage_b_acceptance_v2.json` 为准；本文表格为可读镜像，两者 ID 与口径一致。
- `required_evidence_levels` **只允许 E1–E6 证据等级**；`required_input_artifacts` **只引用 `input_artifacts` 中的已锁定工件**（被测对象，非证据等级）。两者严格分离，详见 §3.2/§3.4。
- `historical_context_refs` 只放历史 V1/FIX 证据（本轮 30 项有值，含 `TOPO-010`），`evidence_refs` 只放用于当前 V2 判定的 FRESH 证据（本轮 41 项全部为空）。两者严格分离，详见 §3.3。

### 2.1 A 组 · 外形与关键尺寸（GEO）

| ID | 项目 | 目标 | 容差 | 容差来源 | 强制 |
|---|---|---|---|---|---|
| GEO-001 | 底座长度 X | 120 mm | ±0.5 | VALIDATION_PLAN.md:21 | 是 |
| GEO-002 | 底座宽度 Y | 50 mm | ±0.5 | VALIDATION_PLAN.md:22 | 是 |
| GEO-003 | 底座厚度 | 12 mm | ±0.5 | VALIDATION_PLAN.md:23 | 是 |
| GEO-004 | 主体外径 | 70 mm | ±0.5 | VALIDATION_PLAN.md:24 | 是 |
| GEO-005 | 主体宽度 | 50 mm | ±0.5 | VALIDATION_PLAN.md:27 | 是 |
| GEO-006 | 主体中心高度 | 48 mm | ±0.5 | VALIDATION_PLAN.md:25 | 是 |
| GEO-007 | 主体中心 X 位置 | 0 mm | ±0.5（PROPOSED） | 无 Stage A 独立项，类比 G6/G15 | 是 |
| GEO-008 | 整体高度（信息） | 83 mm | 无 | VALIDATION_PLAN.md:35 G3 信息项 | 否（诊断） |
| GEO-009 | 底座角部倒角切距（**原生 chamfer，非 fillet**） | 2 mm | ±0.5 | VALIDATION_PLAN.md:32 | 是 |

**G5/G6/G8 独立测量要求（GEO-004/005/006）**：必须采用不依赖旧 `wall-extent` 法线极值算法的独立方法——三角面-截平面相交的圆拟合（FIX-06 参考）或目标无关径向法线 LS（FIX-05 参考）。JSON 中这三项设 `must_not_use_v1_wall_extent_method=true`。FIX-05（70.017/47.962/50.000）与 FIX-06（69.98518/48.00083/50.00000）**共用同一 GLB**，属算法交叉验证，非独立模型来源；仅作 `HISTORICAL` 参考，不得标为 V2 `FRESH`。

### 2.2 B 组 · 轴承孔（HOLE）

| ID | 项目 | 目标 | 容差/判据 | 来源 | 强制 |
|---|---|---|---|---|---|
| HOLE-001 | 轴承孔直径 | Ø30 mm | ±0.5 | VALIDATION_PLAN.md:26 | 是 |
| HOLE-002 | 沿主体轴向贯穿连续性 | 全长贯通连续 | 任一截面无封堵（PROPOSED） | V2 新增，补 V1 缺口 | 是 |
| HOLE-003 | 无局部封堵 | 无端盖/部分塞 | 通道内 0 封堵三角面（PROPOSED） | V2 新增 | 是 |
| HOLE-004 | 孔中心位置 (X=0, 高=48) | (0, 48) mm | ±0.5（PROPOSED） | 类比 G6/G11/G12 | 是 |
| HOLE-005 | 孔轴线方向（沿主体轴向/glTF Z） | 平行 glTF Z | ≤1.0°（PROPOSED） | V2 新增 | 是 |

**禁止**：仅凭某一截面测得圆形即宣称贯穿通过。HOLE-002/003 要求独立轴向扫掠/射线检测（E4），覆盖全宽而非单截面。

### 2.3 C 组 · 底座安装孔（MOUNT）

| ID | 项目 | 目标 | 容差/判据 | 来源 | 强制 |
|---|---|---|---|---|---|
| MOUNT-001 | 数量 | 4 | 精确 | VALIDATION_PLAN.md:28 | 是 |
| MOUNT-002 | 直径 | Ø10 mm | ±0.5 | VALIDATION_PLAN.md:29 | 是 |
| MOUNT-003 | X 坐标 | ±45 mm | ±0.5 | VALIDATION_PLAN.md:30 | 是 |
| MOUNT-004 | Y 坐标 | ±15 mm | ±0.5 | VALIDATION_PLAN.md:31 | 是 |
| MOUNT-005 | 沿高度轴贯穿底座 | 4 孔全长贯通 | 12 mm 全程无封堵（PROPOSED） | V2 新增 | 是 |
| MOUNT-006 | 轴线方向（高度轴/glTF Y） | 平行 glTF Y | ≤1.0°（PROPOSED） | V2 新增 | 是 |
| MOUNT-007 | 四孔无局部封堵 | 无端盖/部分塞 | 每通道 0 封堵三角面（PROPOSED） | V2 新增 | 是 |

### 2.4 D 组 · 主体 / 底座 / 加强筋（CONN）

| ID | 项目 | 目标 | 判据 | 来源 | 强制 |
|---|---|---|---|---|---|
| CONN-001 | 主体↔底座连续连接 | 单一连通体 | 共面/共体，无独立壳（PROPOSED） | V2 新增，补 MODEL_SPEC.md:40-49 | 是 |
| CONN-002 | 左右两条加强筋 | 2 | 精确=2 | VALIDATION_PLAN.md:35 / MODEL_SPEC.md:35 | 是 |
| CONN-003 | 关于 X=0 平面对称 | 0 mm | ±0.5 | VALIDATION_PLAN.md:33 | 是 |
| CONN-004 | 加强筋↔主体连接 | 连通 | 无独立壳（PROPOSED） | V2 新增 | 是 |
| CONN-005 | 加强筋↔底座连接 | 连通 | 无独立壳（PROPOSED） | V2 新增 | 是 |
| CONN-006 | 无独立壳体/浮动几何 | 全部三角面同分量 | 单连通分量（PROPOSED） | V2 新增 | 是 |

V1 `components=1` 是 Sculta 引擎观测；CONN-001/004/005/006 要求**独立**连通分量/面邻接复算（E4），不能只是复述引擎 observation。

### 2.5 E 组 · 实体拓扑（TOPO）

| ID | 项目 | 目标 | 来源 | 强制 |
|---|---|---|---|---|
| TOPO-001 | 连通组件数量 | 1 | VALIDATION_PLAN.md:45 | 是 |
| TOPO-002 | watertight | true | VALIDATION_PLAN.md:41 | 是 |
| TOPO-003 | boundary edges | 0 | VALIDATION_PLAN.md:43 | 是 |
| TOPO-004 | non-manifold edges | 0 | VALIDATION_PLAN.md:42 | 是 |
| TOPO-005 | degenerate faces | 0 | VALIDATION_PLAN.md:44 | 是 |
| TOPO-006 | 自交/几何异常 | 0 | VALIDATION_PLAN.md:49 | 是 |
| TOPO-007 | consistent winding | true | VALIDATION_PLAN.md:50 | 是 |
| TOPO-008 | genus（**诊断**） | 理论预期 5 | VALIDATION_PLAN.md:46 | 否 |
| TOPO-009 | 截面 loops（**诊断**） | z=6→5 / z=48→2 | VALIDATION_PLAN.md:47-48 | 否 |
| TOPO-010 | signed_volume（**信息项**） | 仅记录实测值 + 单位 | VALIDATION_PLAN.md:51 T11 | 否 |

**T11 signed_volume（TOPO-010）**：Stage A `VALIDATION_PLAN.md §3 T11` 定义为**信息项**，来源为 Sculta 原始 observation（E2）。**不设目标值、容差或合格阈值**；执行时只从 Sculta stdout 原样提取实际观测值与单位，禁止用设计输入/理论值冒充观测。本轮未运行 Sculta、未生成新结果，故 `NOT_TESTED`。

**约束**：Sculta `watertight` observation 不能替代独立拓扑检查（TOPO-002 要求 E4）。自交 `T9` 在 0.4.7 仅有原生 lint，无独立面级 API；若独立检测不可实现，TOPO-006 必须保持 `NOT_TESTED` 并阻断总体 PASS，**不得写 PASS**。genus=5（`TOPO-008`）为设计预期/辅助诊断，**不得作为独立实测 PASS 依据**。多段 `bevel` 仅可称「原生 chamfer / 几何近似」，**不得称原生 fillet**（GEO-009）。

### 2.6 F 组 · 导出 / 下游 / 渲染

| ID | 项目 | 判据 | 来源 | 强制 |
|---|---|---|---|---|
| EXPORT-001 | GLB 完整性及 SHA256 | glTF v2 头有效 + SHA256=`e5087d3f…` 锁定 | VALIDATION_PLAN.md:68,95 | 是 |
| BLENDER-001 | Blender 导入 | 真实 bpy 导入 PASS，版本 triplet=4.5.10 | VALIDATION_PLAN.md:69,84-91 | 是 |
| GLTF-001 | GLTFLoader 解析 | 真实 parse PASS，版本 triplet=0.160.0，≥1 mesh；parse≠render | VALIDATION_PLAN.md:70,84-91 | 是 |
| WEBGL-001 | WebGL 实际渲染 | 见 §6 | V2 新增 | 是 |

---

## 3. 证据等级（E1–E6）与记录分类

### 3.1 证据等级 E1–E6（可用于 `required_evidence_levels`）

| 等级 | 类型 | 能证明 | 不能证明 |
|---|---|---|---|
| E1 | 原始设计输入 | `.sculta` 模型与设计规格/参数（身份与 SHA256 另在 `input_artifacts` 锁定） | 实测几何；参数禁止冒充测量值 |
| E2 | Sculta **原始引擎输出** | 仅 Sculta stdout 的 bbox / watertight / NM / boundary / degenerate / components / genus / section / lint observation | 独立面级复算；watertight observation 不能替代独立拓扑检查；**生成的检查结果文件不是 E2** |
| E3 | 独立几何测量 | 从最终 GLB 独立提取的尺寸/形状数据 | 独立模型来源（多算法读同一 GLB 仍同源）；制造公差 |
| E4 | 独立拓扑验证 | 独立连通性、贯通、流形、边界、异常检查 | 物理零件或制造公差；仍读同一 GLB |
| E5 | 下游导入验证 | Blender / GLTFLoader 真实解析兼容性 | 实际渲染（parse 成功≠渲染成功）；几何规格合格 |
| E6 | 实际渲染验证 | WebGL 上下文、render() 调用、非空画面、gl 错误状态 | 几何规格 PASS；GPU 硬件路径；截图存在≠渲染过程已验证 |

### 3.2 非证据记录分类（不得用于满足任何 `required_evidence_levels`）

| level | `record_type` | 说明 |
|---|---|---|
| `INPUT_ARTIFACT` | `tested_artifact` | **被测工件**正式 GLB；身份/字节/SHA256 锁定于 `input_artifacts.formal_glb`。GLB 不是原始设计输入（E1），也不是证据等级。`EXPORT-001` 通过 `required_input_artifacts=["formal_glb"]` 引用它，而**不是**把它写进 `required_evidence_levels`。 |
| `DERIVED_RESULT` | `generated_check_result` / `generated_validation_result` | **生成的检查结果**：`geometry_check.json`、`evidence_manifest.json`。它们是后处理产物，**不是 Sculta 原始引擎输出（E2）**，不得标 E2。原始引擎输出仅为 `evidence/raw/sculta/stdout.txt`（E2 / `engine_output`）。 |

`INPUT_ARTIFACT` 与 `DERIVED_RESULT` 仅为 `evidence.records[].level` 的**记录分类值**，**不得**出现在任何验收项的 `required_evidence_levels` 中（Schema 枚举已限定为 E1–E6）。

### 3.3 逐条证据的溯源字段

`evidence.records` 每条均含：`level`、`record_type`、`freshness`、`path`、`source`（来源）、`purpose`（用途）、`proves`（能证明）、`cannot_prove`（不能证明）。完整值以 JSON 为准。

**隔离规则**：历史证据一律标 `HISTORICAL`，且只出现在验收项的 `historical_context_refs`（仅供历史对照/背景/审计），**不得用于满足当前 V2 判定、不得据此把项目标记为 PASS**；只有经授权的 V2 执行、对锁定 GLB 产生的结果才可标 `FRESH` 并写入 `evidence_refs`；同一 GLB 的多个算法结果只能称算法交叉验证。本轮 41 项 `evidence_refs` 全部为空、30 项含 `historical_context_refs`。

### 3.4 输入工件要求（`required_input_artifacts`）与证据等级分离

- `required_evidence_levels`：**只允许 E1–E6 证据等级**，表示判定该项所需的证据类型；本轮全部 `evidence_refs` 为空，故无项被证据满足。
- `required_input_artifacts`：引用 `input_artifacts` 中的**已锁定工件 ID**（本轮仅 `formal_glb` / `sculta_model` / `runtime_baseline` 三类），表示该项判定所依赖的被测/输入工件。输入工件完整性由 SHA256 锁定与比较保证（§7），**工件存在或被列出不等于对应几何/拓扑项 PASS**。
- 输入工件**不能满足任何 E1–E6 证据等级**；`required_evidence_levels` 与 `required_input_artifacts` 是**两个正交字段**，不得互相填充。
- `EXPORT-001`：`required_evidence_levels=[]`、`required_input_artifacts=["formal_glb"]`——导出完整性依赖被测 GLB 工件本身，不是任何 E1–E6 证据；本轮未执行实际 SHA256 校验，故仍 `NOT_TESTED`。
- 其余 40 项：`required_input_artifacts=[]`（无额外工件要求）；每项至少有一个明确的判定依据（证据等级或输入工件），详见 §12 S9。

---

## 4. 容差规则与来源核对

1. **完整读取** Stage A 的 `MODEL_SPEC.md`（参数表 §3）与 `VALIDATION_PLAN.md`（§2 尺寸容差、§3 拓扑目标、§4 判定、§5 下游）。
2. **原有尺寸容差全部原样继承**：G1/G2/G4/G5/G6/G7/G8/G10/G11/G12/G13/G15 均为 ±0.5 mm；G9 数量精确；拓扑 T1–T5/T7/T10 精确目标。逐项来源写入 JSON `tolerances.inherited_stage_a`。
3. **FIX-05/06 测量值只作历史证据**，不反向修改任何容差。G5/G6/G8 因 V1 壁面极值法失败而改用独立方法，但**容差仍为 ±0.5，未放宽**。
4. **新增指标共 13 项**（GEO-007、HOLE-002/003/004/005、MOUNT-005/006/007、CONN-001/004/005/006、WEBGL-001）在 Stage A 无对应独立项，其判据/容差标记 `PROPOSED`。全部 13 项**逐一登记**于 JSON `tolerances.proposed_pending_approval`，每项含 `criterion` 或建议 `value_mm`/`value_deg`、`basis` 与 `status=PROPOSED_NOT_EFFECTIVE`，**须用户批准后方可生效**。
5. **`PROPOSED` 不得直接写成正式生效标准**：本契约 `status=DRAFT`，全部 13 项 `PROPOSED` 未生效；`acceptance_items[].tolerance_source.status=PROPOSED` 的项集与 `proposed_pending_approval` 的项集必须完全一致（13↔13，无漏登、无重复、无额外）。
6. **涉及修改原始设计要求的建议**：本轮**没有任何**修改原始设计要求的建议。若将来提出，须单独标记「需用户批准」。
7. **无法确认容差依据者标 `UNVERIFIED`**：`TOPO-006` 目标=0 继承自 Stage A，但独立面级检测能力在 0.4.7 为 `UNVERIFIED`；未猜测。

---

## 5. 机器可读状态规则

JSON 契约字段：`schema_version` / `acceptance_version` / `status` / `source_contract` / `input_artifacts` / `acceptance_items` / `evidence` / `tolerances` / `summary` / `limitations`（另含 `explicit_non_claims`）。

状态枚举：`PASS` / `FAIL` / `NOT_TESTED` / `PARTIAL` / `NOT_APPLICABLE`。

**总体判定顺序（fail-closed，JSON `summary.overall_logic.order`）**：

1. 任一强制项 `FAIL` → 总体 `FAIL`。
2. 否则，证据引用不完整或任一输入 SHA256 不匹配 → 总体 `FAIL`（证据完整性失败）。
3. 否则，任一强制项处于 `NOT_TESTED` 或 `PARTIAL` → 总体 `NOT_TESTED`（**不得 PASS**）。
4. 否则，所有强制项 `PASS` → 总体 `PASS`。
5. 诊断项（`NOT_APPLICABLE`）不影响总体状态，**也不得掩盖强制项失败**。

**PASS 前提**：所有强制项 PASS + 证据引用完整 + 输入哈希匹配。PASS 仅表示满足 V2 契约，**不改变 V1 的 `geometry_check` / `evidence_manifest` / Stage B 状态**。

当前总体状态：`NOT_TESTED`（37 强制项 + 新信息项 TOPO-010 均未执行；3 原诊断项 `NOT_APPLICABLE`）。无 NOT_TESTED/PARTIAL 通过漏洞。

---

## 6. WebGL 渲染验收要求（WEBGL-001）

WebGL 为**独立验收项**，不是几何尺寸项的替代品。最低要求：

1. GLB 由 GLTFLoader 加载成功。
2. WebGL 上下文建立成功（记录 WebGL 版本、GLSL 版本、vendor/renderer）。
3. 实际调用 `render()` 函数（记录 render calls 与三角面数）。
4. 渲染结果非空（canvas 非背景像素 > 0）。
5. 无 WebGL API 错误（`gl.getError()==0`）。
6. 必要资源加载无失败（HTTP 4xx/5xx 失败数为 0；浏览器自动 favicon 请求须按非必要资源分级处理）。
7. 记录浏览器 / Three.js / WebGL 版本（历史锚点：Chrome 159 / Three 0.160.0 / WebGL 2.0）。
8. 记录软件渲染或硬件渲染类型。

**软件渲染（SwiftShader/ANGLE）可以满足功能性渲染验证**，但必须明确标注 `software_rendering=true`，**不得冒充 GPU 硬件加速**。截图存在不等于渲染过程已验证；WebGL PASS 不等于几何规格 PASS。V1 冻结字段 `threejs_parse.json.webgl_render` 保持 `NOT_TESTED`，FIX-06/07 的 WebGL PASS 位于独立 `evidence/webgl/render_result.json`，两者隔离；不得把独立 PASS 写回冻结字段。

---

## 7. 验收权威与证据隔离规则

1. V1 冻结文件永远不由 V2 修改。
2. V2 有独立的 JSON 结果（`stage_b_acceptance_v2.json`）和证据清单（`evidence.records`）。
3. V2 输入 GLB 通过 SHA256 锁定：`e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89`（51396 B）；`.sculta` 锁定 `287a3794…`。
4. 每项测量结果须关联到具体输入文件与测量方法版本（`method_version`）。
5. 不得把历史补充测量结果伪装成新执行验证（全部 `HISTORICAL`）。
6. 历史证据作参考，标记 `HISTORICAL`。
7. 新执行证据标记 `FRESH`（本轮无）。
8. 任何输入文件变化（哈希不符）→ 对应验证结果失效，必须重新生成；总体判定在证据完整性步骤 FAIL。

**生效条件**：V2 正式生效须用户审核通过后另行确认。本轮 `status=DRAFT`，不生效。

---

## 8. Stage A 原始规格覆盖率

Stage A `VALIDATION_PLAN.md` §2 尺寸项 G1–G15（G3 信息项）与 §3 拓扑项 T1–T11 全部有对应 V2 项目：

- 尺寸：G1→GEO-001、G2→GEO-002、G3→GEO-008、G4→GEO-003、G5→GEO-004、G6→GEO-006、G7→HOLE-001、G8→GEO-005、G9→MOUNT-001、G10→MOUNT-002、G11→MOUNT-003、G12→MOUNT-004、G13→GEO-009、G14→CONN-002、G15→CONN-003。**15/15 覆盖**。
- 拓扑：T1→TOPO-002、T2→TOPO-004、T3→TOPO-003、T4→TOPO-005、T5→TOPO-001/CONN-001/CONN-004/CONN-005/CONN-006、T6→TOPO-008（诊断）、T7→TOPO-009/MOUNT-005、T8→TOPO-009/HOLE-002、T9→TOPO-006、T10→TOPO-007、**T11→TOPO-010（signed_volume 信息项，`v1_check_ids=["T11"]`，非强制）**。**11/11 覆盖**（T11 由具体项目 TOPO-010 承载，不再是"不设项目"的隐含覆盖）。
- 下游 §5：G0→EXPORT-001（下游 GLB 导出）、Blender→BLENDER-001、Three.js→GLTF-001、WebGL→WEBGL-001（V1 为 NOT_TESTED，V2 升为独立项）。**4/4 覆盖**。

覆盖率：Stage A 可验收规格 **30/30 项全覆盖**（15 尺寸 + 11 拓扑 + 4 下游；T11 信息项保留不设 PASS 门槛）。

**映射唯一性与合并映射说明（FIX-03 修订）**：
- `G6` 在 JSON `v1_check_ids` 中**只映射 `GEO-006`**（唯一映射）。`HOLE-004` 是 V2 新增的轴承孔中心位置检查，其高度目标 48 mm 与 G6 设计坐标存在关联、容差依据「类比 G6/G11/G12」仅为 PROPOSED 来源说明，**不构成 G6 的第二次映射**；JSON 中 `HOLE-004.v1_check_ids=[]`，其 PROPOSED 状态、目标 (X=0, 高=48) 及其他判据全部保留。G6 的 Stage A 原始定义与 GEO-006 原始映射未改动。
- Stage A 原有多项目映射保留并明确说明：`T5`→`TOPO-001` / `CONN-001` / `CONN-004` / `CONN-005` / `CONN-006`（连通性独立复算分项）；`T7`→`TOPO-009` / `MOUNT-005`（截面 loops 诊断 + 安装孔贯通）；`T8`→`TOPO-009` / `HOLE-002`（截面 loops 诊断 + 轴承孔贯通）。这些是明确的合并/分项映射，非未说明的重复引用。
- 其余 ID（G1–G5、G7–G15、T1–T4、T6、T9–T11、G0）均为单一映射。JSON 实际 `v1_check_ids` 映射与本节表逐项一致，由语义规则 S10 机器化校验，不依赖本节覆盖率的文字声明。

---

## 9. 尚未确定的验收要求 / UNVERIFIED

- `TOPO-006` 独立面级自交检测能力：Sculta 0.4.7 无独立 API → `UNVERIFIED`；不可实现则保持 `NOT_TESTED`。
- 所有 `PROPOSED` 判据（角度 1.0°、G5/G6/G8 的 PROPOSED 容差类比基准等）须用户批准；未批准前不生效。
- `GEO-007` 主体中心 X 在 Stage A 无独立验收项，目标 0 mm / 容差 ±0.5 为 PROPOSED。
- 所有强制项的实际测量值尚未产生（V2 未执行）：几何尺寸、拓扑独立复算、贯通/连接、下游、渲染均无 `FRESH` 结果。

## 10. 是否存在未获批准的拟议容差

**有，共 13 项，全部明确标记 `PROPOSED`、未生效、须用户批准**：GEO-007、HOLE-002、HOLE-003、HOLE-004、HOLE-005、MOUNT-005、MOUNT-006、MOUNT-007、CONN-001、CONN-004、CONN-005、CONN-006、WEBGL-001。完整清单（每项含判据/建议容差/依据/`PROPOSED_NOT_EFFECTIVE`）见 JSON `tolerances.proposed_pending_approval`，与各项目 `tolerance_source.status="PROPOSED"` 完全一致（13↔13）。**没有任何 PROPOSED 容差被写成正式生效标准**；没有任何原始尺寸容差被降低或放宽。

---

## 11. 结论

本轮完成 V2 验收契约候选稿 FIX-03 定点修订（基于 FIX-02：修正 Stage A G6 重复映射、同步版本标识为 `V2.0.0-DRAFT-2`；**41 项、37 强制、4 诊断**；`TOPO-010` 覆盖 Stage A T11 signed_volume 信息项；`required_evidence_levels`(E1–E6) 与 `required_input_artifacts` 分离），含机器可读 JSON、结构 Schema、迁移与权威文档。V2 `status=DRAFT`，`acceptance_version=V2.0.0-DRAFT-2`，总体 `NOT_TESTED`，**未生效，须用户审核批准**。FIX-03 仅为契约定点修订，不是新版本生效。本轮完成不代表 V2 已生效、不代表 Stage B 通过验收、不代表允许启动 V2 验证实施任务、不代表可归档或进入 Stage C。

---

## 12. Schema 与语义检查的职责边界

**JSON Schema（`stage_b_acceptance_v2.schema.json`）只负责结构层**，不判定测量真伪与验收逻辑：

- JSON 字段类型、必填字段、状态枚举（`itemStatus` / `contractStatus`）。
- 验收项目字段结构、ID 格式正则、SHA256 格式（`^[0-9a-f]{64}$`）。
- 必要的数组/对象约束：`required_evidence_levels` **枚举限定 E1–E6**（拒绝 `INPUT_ARTIFACT`/`DERIVED_RESULT`）、`required_input_artifacts` 的工件 ID 枚举（`formal_glb`/`sculta_model`/`runtime_baseline`）、`evidence.records` 必填溯源字段、非证据分类 level 枚举。
- 说明：Schema 的 `required_evidence_levels` 允许空数组（供 `EXPORT-001` 使用），"每个项目至少有一种判定依据"由语义规则 S9 检查；Schema **不验证** `required_input_artifacts` 的引用目标是否真实存在或已锁定（S9 语义检查负责）。

**语义不变量由独立的语义检查负责**（本轮仅定义规约，不新增正式可执行验收器；Schema 单独无法完成以下校验）：

| # | 语义不变量 |
|---|---|
| S1 | 41 个验收项目 ID 唯一。 |
| S2 | 项目总数 = 41；强制 = 37；诊断 = 4（含 `TOPO-010`）。 |
| S3 | `status_counts` 与实际项目状态一致：37 强制项 `NOT_TESTED`；3 原诊断项 `NOT_APPLICABLE`；`TOPO-010` `NOT_TESTED`；即 `NOT_TESTED=38`、`NOT_APPLICABLE=3`。 |
| S4 | `acceptance_items[].tolerance_source.status=PROPOSED` 的项集与 `tolerances.proposed_pending_approval` 项集完全一致（13↔13，无漏登/重复/额外），且全部 `PROPOSED_NOT_EFFECTIVE`。 |
| S5 | 历史证据只出现在 `historical_context_refs`，且 `freshness=HISTORICAL`；**不得计入当前证据满足度**，不得据此使项目 PASS。 |
| S6 | `evidence_refs` 必须满足项目的 `required_evidence_levels`；本轮全部为空，故无任何项目被证据满足。E2 引擎输出不得用于满足 E3/E4 要求；`INPUT_ARTIFACT` / `DERIVED_RESULT` 非证据分类不得满足任何 E1–E6 要求。 |
| S7 | 总体状态不得允许强制项处于 `NOT_TESTED` 或 `PARTIAL` 时 PASS；诊断项不得掩盖强制项失败。 |
| S8 | 输入哈希不匹配（`formal_glb.sha256` / `sculta_model.sha256`）必须阻断 PASS。 |
| **S9** | **输入工件与证据等级隔离**：`required_evidence_levels` 只能含 E1–E6；`required_input_artifacts` 只能引用 `input_artifacts` 中存在且 `locked=true` 的工件 ID；`INPUT_ARTIFACT`/`DERIVED_RESULT` 不能满足任何 E1–E6；每个项目至少有一个明确判定依据（`required_evidence_levels` 或 `required_input_artifacts` 非空）；输入哈希不匹配阻断总体 PASS；工件存在/被列出不等于对应几何或拓扑项 PASS。 |
| **S10** | **Stage A 项目覆盖完整性与映射唯一性**：对全部 `acceptance_items[].v1_check_ids` 做机器化比对，覆盖 `G1`–`G15`（15 项）、`T1`–`T11`（11 项）、`G0`（下游导出）；每个 ID 至少映射一次；**唯一映射 ID（如 `G6`）只能出现在一个验收项，重复引用必须失败**（不得只检查 `T11` 是否存在）；多重映射 ID（`T5`/`T7`/`T8`）须有明确合并/分项映射说明；JSON 实际映射必须与本文 §8 映射表逐项一致；`T11` 必须由 `TOPO-010` 覆盖。不得仅凭文档声称 100% 覆盖。 |

### 12.1 负向测试设计（用临时内存数据执行，不改任何正式文件）

| 用例 | 注入的缺陷 | 期望（语义检查检出 / Schema 无法检出的部分） |
|---|---|---|
| N1 | 从 `proposed_pending_approval` 删除一项（如 HOLE-002） | S4 FAIL：项集 12↔13 不一致；Schema 仍 PASS（结构合法）——证明该不变量须语义检查。 |
| N2 | 复制一个验收项并保留其 ID | S1 FAIL：ID 重复；Schema 的 `uniqueItems:false` 不会检出。 |
| N3 | 把某 `HISTORICAL` 记录改为 `FRESH` | S5 FAIL：历史证据伪装为 FRESH；Schema 仅校验 `freshness` 枚举值合法，不校验语义真伪。 |
| N4 | 让某 E3 项目的 `evidence_refs` 引用一条 E2 记录 | S6 FAIL：E2 不能满足 E3；Schema 只校验引用为字符串数组，不校验等级匹配。 |
| N5 | 强制项仍为 `NOT_TESTED`，却把 `summary.overall_status` 改为 `PASS` | S7 FAIL：NOT_TESTED 不得 PASS；Schema 只校验 `overall_status` 枚举合法。 |
| N6 | 删除 `TOPO-010` 项目 | S10 FAIL：`T11` 无项目覆盖；Schema 只校验项目数 ≥1，不校验 Stage A 覆盖。 |
| N7 | 把 `TOPO-010.v1_check_ids` 改为不存在的 ID（如 `T11`→`T99`） | S10 FAIL：`T11` 未映射；Schema 只校验 `v1_check_ids` 为字符串数组。 |
| N8 | 把 `INPUT_ARTIFACT` 混入某项的 `required_evidence_levels` | Schema FAIL：枚举仅 E1–E6，拒绝 `INPUT_ARTIFACT`（本例为 Schema 拦截，非语义）。 |
| N9 | 把 `DERIVED_RESULT` 记录用于满足某 E3 项的 `evidence_refs` | S6 FAIL：非证据分类不能满足 E3；Schema 只校验引用为字符串。 |
| N10 | 删除 `EXPORT-001.required_input_artifacts` 中的 `formal_glb`（置空） | S9 FAIL：`EXPORT-001` 两项判定依据皆空；Schema 只校验数组结构。 |
| N11 | 修改 `input_artifacts.formal_glb.sha256` 为不匹配值 | S8 FAIL：输入哈希不匹配阻断 PASS；Schema 只校验哈希格式 `^[0-9a-f]{64}$`。 |
| N12 | 制造一个 `required_evidence_levels=[]` 且 `required_input_artifacts=[]` 的普通项目 | S9 FAIL：无任何明确判定依据；Schema 允许两数组皆空，不校验联合条件。 |
| **N13** | 将 `HOLE-004.v1_check_ids` 人为改回 `["G6"]`，使 G6 同时映射 `GEO-006` 与 `HOLE-004` | S10 FAIL：检出 G6 重复映射（唯一映射 ID 被多项引用）；不能只检查 `T11` 是否存在；Schema 仅校验数组结构，无法检出。 |
| **N14** | 将本文 §8 的 G6 映射人为改为 `HOLE-004`，JSON 仍保持 `GEO-006` | 映射一致性检查 FAIL：文档 §8 映射表与 JSON `v1_check_ids` 逐项比对不一致；Schema 不读取 Markdown，无法检出。 |
| **N15** | 将 `V2_MIGRATION_AND_AUTHORITY.md` §1 版本号人为恢复为 FIX-02 及更早草稿所用的旧版本标识 | 版本一致性检查 FAIL：四份文件版本号与 JSON `acceptance_version=V2.0.0-DRAFT-2` 不一致；Schema 仅校验字符串非空，无法检出。 |

本轮已实际执行 N1–N15（内存数据），结果记录于提交说明与交付报告；不新增正式可执行验收器文件。
