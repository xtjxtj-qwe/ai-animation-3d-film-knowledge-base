# V2_MIGRATION_AND_AUTHORITY — V1/V2 关系、证据迁移与验收权威

> 配套文件：`STAGE_B_ACCEPTANCE_V2.md`（契约正文）、`stage_b_acceptance_v2.json`（机器可读权威）、`stage_b_acceptance_v2.schema.json`（结构校验）。
> 本文件状态：`DRAFT` 配套说明。V2 未生效，须用户审核批准。

---

## 1. 两个验收权威，互不改写

| 维度 | V1（历史冻结验收链） | V2（本契约，候选） |
|---|---|---|
| 版本标识 | 无显式版本号；Stage A 归档基线 `a068e886…` | `acceptance_version=V2.0.0-DRAFT-2`（FIX-03 修订，仍为 DRAFT，未生效） |
| 项目 ID | G1–G15、T1–T11、G0 | `GEO-*` / `HOLE-*` / `MOUNT-*` / `CONN-*` / `TOPO-*` / `EXPORT-*` / `BLENDER-*` / `GLTF-*` / `WEBGL-*`（稳定 ID，见 JSON） |
| 输入清单 | `evidence_manifest.json` 11 项必需文件 | `input_artifacts`：GLB `e5087d3f…`、`.sculta` `287a3794…`、运行时基线 |
| 证据引用 | `evidence/*` 冻结文件 | `evidence.levels` + `evidence.records`（独立清单，含 `record_type` / 溯源字段）；验收项分 `historical_context_refs` 与 `evidence_refs` |
| 测量结果 | `geometry_check.json`（NOT_TESTED） | V2 结果项（本轮全部 NOT_TESTED，无 FRESH） |
| 状态 | 几何 `NOT_TESTED` / manifest `FAIL` / Stage B `PARTIAL` | 全部强制项 `NOT_TESTED` / 总体 `NOT_TESTED` |
| 总体规则 | `overall=FAIL→NOT_TESTED→PASS`（Stage A §4） | `summary.overall_logic.order`（fail-closed，见契约 §5） |

**权威边界**：V2 是**新的一层**验收标准，不是对 V1 的修订或覆盖。V2 PASS 只说明「满足 V2 契约」，**不能**改写 V1 的 `geometry_check.json`、`evidence_manifest.json` 或 Stage B `PARTIAL` 状态。反之，V1 的 FAIL 也不因 V2 存在而消失。

---

## 2. V1 当前结果（永久保留，不得回填）

| 文件 / 状态 | 值 | 依据 |
|---|---|---|
| `evidence/geometry_check.json` | `overall=NOT_TESTED`（G5/G6/G8 NOT_TESTED） | V1 冻结 |
| `evidence/evidence_manifest.json` | `overall=FAIL`，`problems=["geometry_check overall != PASS (got NOT_TESTED)"]` | V1 冻结 |
| Stage B | `PARTIAL` | `STAGE_B_REPORT.md` |
| V1 `threejs_parse.json.webgl_render` | `NOT_TESTED` | V1 冻结；`validate_evidence.mjs:126` 要求保持 NOT_TESTED |

**硬规则**：任何把 V2 PASS 写回上述 V1 字段的行为都被禁止。FIX-06/07 的 WebGL PASS 位于独立 `evidence/webgl/render_result.json`，V1 冻结字段保持 `NOT_TESTED`，两者隔离；V2 的 `WEBGL-001` 引用该独立证据时必须标 `HISTORICAL`，不得写回冻结字段。

---

## 3. 证据迁移规则

### 3.1 新鲜度标签与两类引用字段

- `HISTORICAL`：本轮登记的全部 11 条证据记录均为历史证据（V1 冻结 + FIX-01～07 补充）。它们只能作为参考/交叉验证，**不得**在 V2 执行中被标为 `FRESH`。
- `FRESH`：仅当 V2 经用户授权、对**锁定 GLB** 实际执行测量/检查后产生的结果，才可标 `FRESH`。本轮没有 `FRESH` 记录。
- 禁止把历史补充测量结果（FIX-05 拟合法线、FIX-06 截面圆、FIX-07 WebGL）伪装成新执行结果。
- 验收项设**两个严格分离的引用字段**：
  - `historical_context_refs`：只放历史 V1/FIX 证据，仅供历史对照、背景说明与审计；**不得用于满足当前 V2 的必需证据等级，不得因存在历史参考就把项目标为 PASS**。本轮 41 项中 30 项含此字段（含 `TOPO-010` 引用 `EV-V1-SCULTA-OBS`）。
  - `evidence_refs`：只放实际用于当前 V2 判定的证据；本轮 V2 未执行，41 项全部为空数组。后续只有 `FRESH` 结果写入此处。

### 3.2 同源 GLB 事实

FIX-05、FIX-06、FIX-07 以及 V1 冻结检查器都读**同一份正式 GLB**（SHA256 `e5087d3f…`）。因此：

- 多条算法结果 = 同一模型上的算法交叉验证，**不是多个独立模型来源**。
- 证据分类上（见 JSON `evidence.records[].level` / `record_type`）：FIX-05/06 为 E3 `independent_measurement`，FIX-07 WebGL 为 E6 `render_result`，Sculta stdout 为 E2 `engine_output`。
- 三条历史记录**已校正分类**，不得误标：`bearing_housing.glb` 为 `INPUT_ARTIFACT` / `tested_artifact`（被测工件，身份与 SHA256 锁定在 `input_artifacts.formal_glb`，**不是 E1 原始设计输入**）；`geometry_check.json` 为 `DERIVED_RESULT` / `generated_check_result`、`evidence_manifest.json` 为 `DERIVED_RESULT` / `generated_validation_result`（**均为生成的检查结果，不是 Sculta 原始引擎输出 E2**）。原始引擎输出仅 `evidence/raw/sculta/stdout.txt`（E2）。
- 非证据分类（`INPUT_ARTIFACT` / `DERIVED_RESULT`）**不得用于满足任何 E1–E6 的 `required_evidence_levels`**；Schema 枚举已将 `required_evidence_levels` 限定为 E1–E6，拒绝 `INPUT_ARTIFACT`/`DERIVED_RESULT`。
- **证据等级与输入工件分离**：`required_evidence_levels` 只放 E1–E6；`required_input_artifacts` 只引用 `input_artifacts` 中 `locked=true` 的工件 ID（被测对象，非证据）。`EXPORT-001` 修正为 `required_evidence_levels=[]` + `required_input_artifacts=["formal_glb"]`（导出完整性依赖被测 GLB 工件本身）；其余 40 项 `required_input_artifacts=[]`。每项至少有一个明确判定依据（S9）。工件存在/被列出不等于对应几何或拓扑项 PASS。
- 每条证据记录均含 `source` / `purpose` / `proves` / `cannot_prove`，说明来源、用途、能证明与不能证明。
- V2 新增的 E4（独立拓扑/贯通/连接）虽仍是同一 GLB，但方法是独立的面级复算，能补「单一引擎来源」缺口；仍不能验证物理零件或制造公差。

### 3.3 各证据等级能证明/不能证明

见 `STAGE_B_ACCEPTANCE_V2.md` §3 与 JSON `evidence.levels`。关键禁止项：

- GLTFLoader 成功 ≠ WebGL 实际渲染成功（`GLTF-001` vs `WEBGL-001`）。
- 截图存在 ≠ 渲染过程已验证（WEBGL-001 要求 render calls / gl.getError / 非空像素）。
- WebGL PASS ≠ 几何规格 PASS（WEBGL-001 不替代任何 GEO/HOLE 项）。
- Sculta `watertight` observation ≠ 独立拓扑检查（TOPO-002 要求 E4）。
- 同一 GLB 多算法 ≠ 多个独立模型来源。

---

## 4. 输入哈希锁定与失效规则

| 输入 | SHA256 | 字节 | 锁定 |
|---|---|---|---|
| `evidence/raw/sculta/bearing_housing.glb` | `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89` | 51396 | 是 |
| `bearing_housing.sculta` | `287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8` | — | 是 |

- 每项 V2 结果须关联 `method_version` 与输入文件。
- 输入哈希变化 → 引用该输入的 V2 结果全部失效，必须重新生成；总体判定在证据完整性步骤（overall_logic 第 2 步）FAIL。
- V2 不重新建模、不重新导出、不改变容差。

---

## 5. 容差迁移（只继承，不放宽）

- Stage A 尺寸容差：G1/G2/G4/G5/G6/G7/G8/G10/G11/G12/G13/G15 = ±0.5 mm；G9 = 精确。全部原样继承到 V2，逐项列于 JSON `tolerances.inherited_stage_a`。
- G5/G6/G8 虽因 V1 壁面极值法失败改用独立方法，但**容差仍 ±0.5 mm**，未因 FAIL 或无法测量而放宽。
- FIX-05/06 的实测值（70.017 / 47.962 / 50.000 与 69.98518 / 48.00083 / 50.00000）**仅作历史证据**，不反向修改容差。
- 新增指标的判据/容差标 `PROPOSED`，列于 `tolerances.proposed_pending_approval`，用户批准前不生效。
- 独立面级自交检测能力标 `UNVERIFIED`（`tolerances.unverified`），不猜测。
- 全部 13 项 PROPOSED 已登记于 `tolerances.proposed_pending_approval`（含判据/建议容差/依据/`PROPOSED_NOT_EFFECTIVE`），与验收项 `tolerance_source.status=PROPOSED` 项集完全一致（13↔13）；未批准前均不生效。

---

## 5.1 Schema 与语义检查的职责分离

- `stage_b_acceptance_v2.schema.json`（结构层）：字段类型、必填、状态枚举、SHA256 格式、验收项目字段结构、`required_evidence_levels` 的 E1–E6 枚举、`required_input_artifacts` 的工件 ID 枚举、非证据分类 level 枚举。它**不判定**测量真伪、ID 唯一性、41/37/4 计数、Stage A G1–G15/T1–T11/G0 覆盖（S10）、PROPOSED 项集一致、证据等级满足关系、输入工件引用目标是否存在/已锁定（S9）或总体状态逻辑。
- 语义不变量 S1–S10 与负向测试 N1–N15 见 `STAGE_B_ACCEPTANCE_V2.md` §12，由独立语义检查负责；本轮只定义规约，**未新增正式可执行验收器**。不得声称 JSON Schema 单独完成了语义校验。**S9（输入工件与证据等级隔离）** 与 **S10（Stage A 项目覆盖完整性、映射唯一性、JSON 与契约文档 §8 映射表一致；T11 由 TOPO-010 覆盖）**。

---

## 6. 生效与实施顺序（本轮不执行）

1. **独立审核 V2 契约候选稿**（本轮交付物）：核对 41 项与 Stage A 规格一致性（G1–G15/T1–T11/G0 全覆盖，T11 由 TOPO-010 承载）、`G6` 唯一映射且 JSON 与契约文档 §8 映射表逐项一致、四份文件版本标识一致（`V2.0.0-DRAFT-2`）、JSON/Schema 一致性、容差未放宽、证据等级与输入工件分离（S9/S10）。
2. **用户裁决**：是否批准 V2 生效；逐一确认或驳回 `PROPOSED` 容差/判据。
3. 批准后，将 `acceptance_version` 从 `DRAFT` 升为正式版本、`status` 改为 `ACTIVE`（**另行任务，本轮不做**）。
4. 授权 V2 验证实施任务：新建独立执行器 + 合成测试 + 失败关闭门禁，对锁定 GLB 执行 E3/E4/E6 测量。
5. 生成 `FRESH` 结果，按 `summary.overall_logic` 判定总体状态；仍需用户确认才可谈 Stage B 归档 / Stage C。

本轮**不执行**第 2 步之后的任何一步。

---

## 7. 本轮禁止事项复核

未修改 `.sculta` / 正式 GLB / `geometry_check.json` / `evidence_manifest.json` / 冻结 validator / FIX-01～07 历史文件 / Stage A 归档；未重跑任何工具链；未新增几何测量程序或拓扑检查器；未重新建模或导出；未修改 main / Stage B 原始分支 / FIX-01～07；未归档 Stage B；未启动 Stage C；未将 V2 标记为正式生效；未宣称 Stage B 通过验收。

V2 契约候选稿完成 ≠ V2 生效 ≠ Stage B 通过验收 ≠ 允许启动 V2 实施任务。
