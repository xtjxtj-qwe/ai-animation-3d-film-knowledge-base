# STAGE_B_FINAL_ACCEPTANCE_GAP_ANALYSIS — TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01

> 任务性质：**只读审计 + 方案设计**。本轮未执行任何建模、未重跑 Sculta / Blender / Three.js / WebGL / 任何检查器，未修改任何冻结文件。所有结论可由仓库内文件路径、章节、源码行号、JSON 字段复核。无法独立确认者标 `UNVERIFIED`，不推测为 PASS。

---

## 1. Git 基线及审计范围

| 项 | 值 | 复核方式 |
|---|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` | 远程 HEAD 列表 |
| 任务目录 | `tools/ScultaFoundation03/geometry/bearing-housing-01/` | 工作目录 |
| 基线分支 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-07` | `git rev-parse --abbrev-ref HEAD` |
| 基线 SHA | `4ede4dd5344f6763f4d2b3b8ad41dcb0864eff0b` | 创建分支前实测一致（本地=远程） |
| 分析分支 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-final-acceptance-gap-analysis-01` | 创建前本地/远程均不存在 |
| 创建前工作区 | tracked 干净（无 diff / 无 staged diff）；任务目录无改动 | `git status --porcelain` |
| 未跟踪文件 | `.workbuddy/memory/*`、`.workbuddy-ai/`、`experiments/`、`production/` 等为既存文件，未触碰 | 分支切换不影响 |
| main | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未改动 |
| Stage B 原始分支 | `tools/...-stage-b-01` = `1e30d00` | 本地=远程，未改动 |
| FIX-01～07 分支 | `783ddf9 / 8180c59 / bb28dfa / e6cfb68 / e584983 / de703f3 / 4ede4dd` | 本地=远程，未改动 |
| Stage A 归档分支 | `tools/...-archive-01` = `cc24cde` | 未改动 |

**冻结文件字节复核（本轮实测 SHA256，与报告登记值一致）**：

| 文件 | 实测 SHA256 |
|---|---|
| `bearing_housing.sculta` | `287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8` |
| `evidence/raw/sculta/bearing_housing.glb` | `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89`（51396 B） |
| `evidence/geometry_check.json` | `8549188fcbea508dfd44e484ed4c11d88917542324eb830fcd1141acdfe38c11` |
| `evidence/evidence_manifest.json` | `72661e39fdbff599fb4b8c7603857e39d57f265e7bfaeb224f7156a8b78c5c83` |

**审计范围**：`evidence/geometry_check.json`、`evidence/evidence_manifest.json`、`scripts/validate_evidence.mjs`、`scripts/check_geometry.mjs`、`scripts/independent_section_measure.mjs`、`scripts/aux_body_measure.mjs`、FIX-05/06/07 门禁脚本与测试、`evidence/*.json`、`evidence/webgl/*`、`reports/STAGE_B_REPORT.md`、`reports/STAGE_B_EVIDENCE_INDEX.md`、`MODEL_SPEC.md`、`VALIDATION_PLAN.md`、`TASK_REPORT.md`、`run_local.ps1`。

---

## 2. 当前冻结校验器的实际执行逻辑

### 2.1 调用链

`run_local.ps1:81-85`（STEP 5）→ `node scripts/validate_evidence.mjs` → 写 `evidence/evidence_manifest.json` → 非零退出即中止。
正式 PASS 门槛见 `VALIDATION_PLAN.md:106`、`TASK_REPORT.md:174`：`geometry_check.json / blender_import.json / threejs_parse.json` 三项下游状态须为 PASS，WebGL 保持 NOT_TESTED。

### 2.2 `validate_evidence.mjs` 的实际判定（源码逐行）

| 行 | 逻辑 | 现状 |
|---|---|---|
| 29-41 | `REQUIRED` 共 11 项文件 | 11/11 PRESENT |
| 43 | `EMPTY_OK` 仅 `stderr.txt` | 满足 |
| 58-67 | 缺失/空文件 → problems | 无 |
| 69-79 | GLB 头 magic/version/declared=actual | ok=true（51396） |
| 81-89 | Sculta exit code=0 | ok=true |
| 91-101 | `.sculta` SHA 与 `run_meta.input_sha256` 一致 | ok=true |
| 103-110 | stdout 含 `"ok":true` 与 `"parts"` | true |
| 116-126 | 读下游状态；**line 123 `if (geometry !== 'PASS') problems.push('geometry_check overall != PASS (got ' + geometry + ')')`**；line 124/125 blender/threejs；**line 126 `if (webgl !== 'NOT_TESTED') problems.push('webgl_render must stay NOT_TESTED')`** | geometry=`NOT_TESTED` → 触发唯一 problem；blender/threejs=PASS；webgl=`NOT_TESTED` → 不触发 |
| 128-134 | 版本策略委托 `version_policy.mjs` | Blender 4.5.10 / Three 0.160.0 均 ok |
| 149-150 | `overall = (missing===0 && problems.length===0 && glbHeader.ok && exit.ok && inputHash.ok && stdoutOk && blenderVerOk && threeVerOk) ? 'PASS' : 'FAIL'` | problems=1 → **FAIL，exit 1** |

**实测输出**：`evidence/evidence_manifest.json` 的 `counts.problems=1`、`overall=FAIL`、`problems=["geometry_check overall != PASS (got NOT_TESTED)"]`；`evidence/frozen_validator_fix06_run.txt` 复跑一致（overall=FAIL、problems=1）。

### 2.3 `geometry_check.json` 为何是 NOT_TESTED

`check_geometry.mjs:271`：`overall = counts.FAIL>0 ? 'FAIL' : (counts.NOT_TESTED>0 ? 'NOT_TESTED' : 'PASS')`。
`geometry_check.json` → `counts = {OBSERVED:24, FAIL:0, NOT_TESTED:3}`，三项 NOT_TESTED 为 **G5 / G6 / G8**（`geometry_check.json:184-218`），故 overall=NOT_TESTED。

**三项 NOT_TESTED 的根因（源码 `check_geometry.mjs:159-189`）**：

- 方法：`axialWall = P.filter(n.z<0.35 且 |X|<8)`（`162-163`）；`outerTopY = max(n.y>0.7, y>40)`、`outerBotY = min(n.y<-0.7, y<30)`（`164-165`）；`bodyOd = outerTopY-outerBotY`、`bodyCz = 中点`（`170-171`）；G8 进一步要求 `outerOk && bodyOd`（`182-189`）。
- 失效原因：**主体下半部与支撑台体积融合**（`MODEL_SPEC.md:30,44-47`：`cyl(axis=y, at z=48)` 半径 35 → 底部 z=13；支撑台 `z=10..32`，二者在 `z=13..32` 体积重叠）。因此在 `|X|<8, y<30` 区域**没有裸露朝下的主体外壁法线**，`outerBotY=+Infinity` → `outerOk=false` → G5/G6 标 NOT_TESTED，G8 连带 NOT_TESTED。G7 轴承孔因内壁法线仍存在（`166-167,177-178`）故 OBSERVED=30。
- 文档佐证：`STAGE_B_REPORT.md:100` 原文“冻结检查器要求 `|X|<8` 且法线朝下的主体外壁底部点；本模型主体下半部与支撑台融合，无裸露向下外壁法线，故 G5/G6/G8 被标 NOT_TESTED。”

**结论**：NOT_TESTED 表示“原检查器的方法未能取得该项测量”，**不是**“该项几何超差”。`check_geometry.mjs:281` 明确写“NOT_TESTED is never upgraded to PASS”；两项独立方法（FIX-05、FIX-06）已在 ±0.5 mm 内测得 G5/G6/G8（见 §4）。

### 2.4 该要求在契约中的来源（原始契约 vs 后来限制）

| 契约要素 | 出处 | 判定 |
|---|---|---|
| `overall = FAIL → NOT_TESTED → PASS`（有未测项则不升级 PASS） | `VALIDATION_PLAN.md:60`（Stage A 冻结）| **Stage A 原始验收契约** |
| `geometry/blender/threejs` 三项均须 PASS；WebGL 保持 NOT_TESTED | `VALIDATION_PLAN.md:106`、`TASK_REPORT.md:174`、`validate_evidence.mjs:123-126` | **Stage A 原始验收契约** |
| G5/G6/G8 的“外壁上下极值”观测方法 | `VALIDATION_PLAN.md:24-27`（Stage A 冻结）| **Stage A 原始契约规定的方法** |
| 缺项不自动 PASS、`.sculta` 不作测量 | `VALIDATION_PLAN.md:59`、`MODEL_SPEC.md:5`、`check_geometry.mjs:5-6,281` | **Stage A 原始契约** |

**明确回答 A3**：`geometry=PASS` 门槛、G5/G6/G8 的取值方法、`overall` 不到全 OBSERVED 不升级 PASS 的规则，**全部是 Stage A 冻结的原始验收契约**，不是 FIX-01～07 阶段验证器实现中新形成的限制。`validate_evidence.mjs` 与 `check_geometry.mjs` 忠实实现了 `VALIDATION_PLAN.md` §2/§4/§6。真正的新发现是：**原始规定的启发式（外壁极值法）与“主体-支撑台融合”这一实际实体形态不匹配**，这一不匹配在 Stage A 无实体时不可观察。属“契约方法与实测对象不匹配”，不是“验证器擅自加严”。

### 2.5 FAIL 是否只有一项原因 / 是否存在隐藏缺口

**当前 FAIL 唯一原因**：`geometry_check overall != PASS (got NOT_TESTED)`。`evidence_manifest.json` 的 `counts.problems=1`，其余全部绿灯（GLB 头、exit、输入哈希、stdout、版本、blender=PASS、threejs=PASS）。webgl=NOT_TESTED 是 `validate_evidence.mjs:126` 的**要求**，不构成问题。

**潜在隐藏验收缺口（当前不使 FAIL 增加，但影响“最终验收”成立）**：

1. **补充 WebGL 证据与冻结字段的隔离要求及未来合并风险**（当前无实际冲突）：冻结校验器仅从 `threejs_parse.json.webgl_render` 读取 WebGL 状态（`validate_evidence.mjs:119-120` 读文件、`:126` 要求该字段 `!== 'NOT_TESTED'` 即记 problem）；**当前该字段仍为 `NOT_TESTED`**（`evidence/threejs_parse.json` 原文 `webgl_render: NOT_TESTED`，note 亦写明 "WebGL rendering NOT executed; parse != render"）。FIX-06/07 的 WebGL 渲染 PASS 证据位于**独立的** `evidence/webgl/render_result.json`（`status=PASS`，三视角、SwiftShader 软件渲染），**不在冻结字段内**。因此**当前不存在冻结 WebGL 字段被写入 PASS 的实际冲突**，冻结 validator 的 WebGL 判定仍为 NOT_TESTED 且不产生 problem。只有**未来**将 WebGL PASS 合并写入 `threejs_parse.json.webgl_render`（或其他被冻结校验器读取的字段）时，才会触发 `validate_evidence.mjs:126` 的 `webgl_render must stay NOT_TESTED` 限制并新增一个 FAIL。Stage A 契约（`VALIDATION_PLAN.md:62,71`）把冻结 WebGL 字段固定为 NOT_TESTED；**本轮不得、也未将独立 WebGL PASS 写回任何冻结文件**。
2. **拓扑单一引擎来源**：`geometry_check.json` 的 T1～T11 全部来自 Sculta stdout observation（`check_geometry.mjs:86-126`），无独立网格拓扑复算。`T9` 源码注记“no independent face-level numeric test in 0.4.7”。水密性/非流形/边界边/自交均为**引擎自报**。
3. **贯穿方向无独立检查**：`VALIDATION_PLAN.md:53` 明确“轴承孔与四安装孔贯穿性、加强筋连接……无法独立确认的部分标 UNVERIFIED / NOT_TESTED”。`G7` 只测孔径，轴向由 `|N.z|<0.35` 过滤假设（`check_geometry.mjs:163`）隐含，未设独立“贯通全长/轴向”检查项。
4. **融合实体连续性**：`components=1` 为引擎观测；加强筋与主体/底座的体积重叠是设计意图（`MODEL_SPEC.md:40-49`），非独立数值验证。
5. **genus=5 归属**：`geometry_check.json:85-92` 记录引擎观察值=5，恰与 Stage A 理论预期一致；但按用户要求与 `VALIDATION_PLAN.md:46,61`、`MODEL_SPEC.md:64,67`，**genus=5 是设计预期，不得当作独立实测验收值**；它目前是单一引擎观测，非独立算法复核。
6. **倒角命名**：多段 `bevel(vertical,2,segs=1)` 只能称“原生 chamfer / 几何近似”，不可称原生 fillet（`MODEL_SPEC.md:51-56`）；`G13`=2 为该近似的切距观测。

---

## 3. NOT_TESTED 的真实来源及影响

| 问题 | 结论 | 依据 |
|---|---|---|
| 为何仍 NOT_TESTED | 原检查器外壁极值法在融合实体上取不到外壁底部法线 → G5/G6/G8 无测量 → `check_geometry.mjs:271` 判 NOT_TESTED | `check_geometry.mjs:159-189,271`；`STAGE_B_REPORT.md:100` |
| 哪段逻辑要求 PASS | `validate_evidence.mjs:123` `geometry !== 'PASS'` 即记 problem；line 149-150 汇总为 FAIL | 源码 |
| 是契约还是实现限制 | 原始 Stage A 契约（`VALIDATION_PLAN.md:24-27,60,106`；`TASK_REPORT.md:174`） | §2.4 |
| 是否意味几何不合格 | 否。NOT_TESTED = “原方法未完成测量”，不等于超差；两项独立方法已测得三项在 ±0.5 mm 内 | `check_geometry.mjs:281`；§4 证据矩阵 |
| 冻结校验器 FAIL 是否仅此一项 | 是。`counts.problems=1` | `evidence_manifest.json`；`frozen_validator_fix06_run.txt` |
| 隐藏缺口 | 见 §2.5 六项 | 源码/文档/JSON |

**影响边界**：NOT_TESTED 使 Stage B 无法取得 `geometry_check=PASS` → `validate_evidence=FAIL` → 最终结论停在 `PARTIAL`（`STAGE_B_REPORT.md:5-13`、`STAGE_B_EVIDENCE_INDEX.md:100`）。它阻断的是“验收状态升级”，不是“模型几何质量结论”。

---

## 4. FIX-01 至 FIX-07 现有证据能力矩阵

> 关键共性：**所有辅助测量都读同一份正式 GLB**（`e5087d3f…`）。故它们是“同一模型上的算法交叉验证”，不是独立模型/独立仪器验证。这一共同输入事实本身来自证据，不是推测。

| 证据 | 能证明 | 不能证明 | 来源 |
|---|---|---|---|
| FIX-01（径向法线投票定位） | 去掉“用预期中心/半径筛选”的循环论证；中心主票 (0,48) 58048 vs 次票 1152 | 亚毫米精度；独立输入 | `STAGE_B_EVIDENCE_INDEX.md:104-117` |
| FIX-02（法线残差 LS 连续中心） | 连续中心 (0,47.9623)；6 个真实中心可区分 | 合法二维标准误（其 `RMS/√n` 后被 FIX-03 弃用） | 同上 `:119-134` |
| FIX-03（AᵀA 协方差 + Kàsa 独立圆拟合） | 稳定性指标 cond 1.5863 / RMS 0.0873 / SE≤0.01124；LS 与 Kàsa 互证 Δ=0.0377 mm；18 网格用例最大误差 0.0323 mm | 制造公差认证；独立模型 | 同上 `:136-152` |
| FIX-04（逐行重算门禁） | 消除“测试 FAIL 却写 PASS”“只信 `pass=true`”；15/15 负向测试 | 新增几何测量 | 同上 `:154-168` |
| FIX-05 辅助拟合生产门禁 | `aux_body_measure.json`：overall=OBSERVED，G5=70.017 / G6=47.962 / G8=50.000，`production_gate_pass=true`，exit 0；13/13 失败路径测试 | 独立输入；拓扑/贯穿/连续性 | `evidence/aux_body_measure.json`；`STAGE_B_EVIDENCE_INDEX.md:170-182` |
| FIX-06 独立截面测量 | `independent_geometry_measure.json`：status=PASS，G5=69.98518 / G6=48.00083 / G8=50.00000，49/49 截面接受；**不读 NORMAL、不导入 aux_cylinder_fit、不用 Kàsa/LS/设计值筛选** | 只覆盖 G5/G6/G8；同源 GLB；拓扑/贯穿/连续性未测 | 同上 `:184-196`；JSON 字段 `measurements/checks/counts` |
| FIX-07 独立测量失败关闭门禁 | `NOT_TESTED`/异常/截面不足一律非零退出；11/11（含真实进程退出码）；测量内容与 FIX-06 逐字节一致 | 新增几何测量；不改变冻结结果 | 同上 `:212-229`；`independent_measure_gate_tests.json` |
| FIX-06/07 WebGL 三视角渲染 | 真实 Chrome WebGL 2.0 + `render.calls=1` / 1720 三角面 / `gl.getError()=0`；console_error=0、HTTP 失败=0；三视角截图可辨主体/孔/筋/底座 | 几何尺寸合格；GPU 硬件路径（**software_rendering=true，SwiftShader**）；改变 geometry_check | `STAGE_B_REPORT.md:234-271`；`render_result.json` |
| Blender 导入 | 真实 bpy 导入，1 mesh / 1667 verts / 1720 polys，size_mm≈[120,50,83] | 尺寸符合规格的独立判定；拓扑独立复核 | `evidence/blender_import.json` |
| Three.js GLTFLoader 解析 | 真实 `GLTFLoader.parse` 成功，1 mesh / 1667 verts / 1720 tris | 渲染（parse≠render，webgl=NOT_TESTED） | `evidence/threejs_parse.json` |
| Sculta 拓扑检查 | 引擎观察：watertight=true、NM=0、boundary=0、degenerate=0、components=1、genus=5、consistent=true、lint 0 findings | 独立面级自交检测；脱离引擎的拓扑复核 | `evidence/raw/sculta/stdout.txt` → `parts.housing` / `lint` |

**回答 B1**：独立截面测量**可以**作为 `geometry_check.json` 的补充证据，但**不能**作为其替代、更不能写回（`geometry_check.json` 冻结，SHA `8549188f…`）。它能把 G5/G6/G8 从“原方法未测”变为“已由另一算法测得且在容差内”。
**回答 B2**：**不能**证明 Stage A 全部几何要求。它只覆盖 G5/G6/G8 三项；拓扑（T1～T11）、贯穿方向、单一实体连续性、加强筋连接均未由它独立测量。
**回答 B3**：有共同输入（同一 GLB `e5087d3f…`）、共同假设（glTF 轴映射、米→mm ×1000、GLB 忠实表示实体）。方法层面 FIX-06 不读 NORMAL，与冻结检查器的法线假设**无共享**；但网格几何输入相同 → 属算法交叉验证，非独立采集。
**回答 B4**：**不能**。WebGL PASS 只说明真实 WebGL 上下文完成绘制并可截图；报告 `STAGE_B_REPORT.md:250` 原文即声明“不代表模型几何全部合格，也不改变冻结 geometry_check 的 NOT_TESTED”；且为软件渲染。
**回答 B5/B6**：**有必要且可行**增加一份独立的 Stage B 补充验收报告。它引用冻结结果 + 补充证据并明确区分二者，可在**不改写**原 `geometry_check.json` 的前提下形成“独立、可审计的条件性验收结论”；但其结论必须写明“冻结校验器仍 FAIL”，不得表述为“几何检查 PASS”。

---

## 5. Stage A 全部冻结规格的验收覆盖矩阵

**计数口径（重要）**：本矩阵共 **25 行**，其中「信息项 整体高=83」（G3）仅为信息项，**不计入 24 项正式验收指标**。其余 **24 项**的统计为 **13 项已验证 + 11 项部分验证**（第 7 节「24 项」采用同一口径）。「两侧加强筋及对称」一行按几何形态计为「已验证」、其连接部分单列为限制，整体归入 13 项已验证。

状态判定口径：**已验证**＝有直接观测且在容差/契约内；**部分验证**＝有证据但仅单一引擎来源或未独立复核某项；**未验证**＝无可用证据；**不适用**＝非本阶段范围。

| 项目 | 状态 | 证据来源 | 测量方法 | 限制 | 需新增检查 |
|---|---|---|---|---|---|
| 外形尺寸 底座长 X=120 | 已验证 | `geometry_check.json:G1`=120 | GLB bbox | 单一 GLB | 否 |
| 外形尺寸 底座宽 Y=50 | 已验证 | `geometry_check.json:G2`=50 | GLB bbox Z | 单一 GLB | 否 |
| 底座厚=12 | 已验证 | `geometry_check.json:G4`=12 | 水平面 | 单一 GLB | 否 |
| 信息项 整体高=83（G3，不计入24项） | 已验证（信息项，不计入统计） | `geometry_check.json:G3`=83 | GLB bbox | 无容差；仅信息项 | 否 |
| 主体外径=70 | 部分验证 | 冻结 G5=NOT_TESTED；FIX-05=70.017；FIX-06=69.98518 | GLB 圆柱拟合 / 截面圆 | 冻结项为未测；两补充法同 GLB | 是（若要冻结口径） |
| 主体中心高=48 | 部分验证 | 冻结 G6=NOT_TESTED；FIX-05=47.962；FIX-06=48.00083 | 法线 LS / 截面圆中心 | 同上；Kàsa 互证 Δ=0.0377 | 是（若要冻结口径） |
| 主体轴向宽=50 | 部分验证 | 冻结 G8=NOT_TESTED；FIX-05/06=50.000 | GLB Z 跨度 | 同上 | 是（若要冻结口径） |
| 轴承孔直径=30 | 已验证 | `geometry_check.json:G7`=30 | 内壁法线极值 | 单一 GLB | 否 |
| 轴承孔贯穿方向（Y/高度轴贯通） | 部分验证 | `T8` z=48 loops=2；`components=1`；`|N.z|<0.35` 过滤假设 | 截面环 + 引擎拓扑 | **无独立贯通全长数值检查**；`VALIDATION_PLAN.md:53` 记为不可独立确认 | 是 |
| 安装孔数量=4 | 已验证 | `geometry_check.json:G9`=4 | 四象限桶 | 单一 GLB | 否 |
| 安装孔直径=10 | 已验证 | `geometry_check.json:G10`=10 | 四孔半径均值 | 单一 GLB | 否 |
| 安装孔位置 ±45/±15 | 已验证 | `geometry_check.json:G11/G12`=45/15 | 四孔中心均值 | 单一 GLB | 否 |
| 安装孔贯穿方向（Z 向贯通） | 部分验证 | `T7` z=6 loops=5；`components=1` | 截面环 + 引擎拓扑 | 同轴承孔；无独立贯通检查 | 是 |
| 主体↔底座连续连接 | 部分验证 | `T5 components=1`（引擎）；`MODEL_SPEC.md:40-49` 体积重叠设计 | 引擎拓扑 + 设计意图 | 非独立数值验证 | 是（若要求独立） |
| 两侧加强筋及对称 | 已验证（几何）/ 部分（连接） | `G14`=2、`G15`=0 | 端盖聚类 + X 对称误差 | 与主体/底座连接为设计意图 | 连接项：是 |
| 单一连续实体 | 部分验证 | `T5 components=1`（引擎观察） | Sculta observation | 单一引擎来源；无独立网格连通分量复算 | 是（若要求独立） |
| 水密性 | 部分验证 | `T1 watertight=true`（引擎） | Sculta observation | 引擎自报 | 是（若要求独立） |
| 非流形边/边界边 | 部分验证 | `T2=0`、`T3=0`（引擎）；`T4 degenerate=0` | Sculta observation | 引擎自报 | 是（若要求独立） |
| 自交（SELF_INTERSECTION） | 部分验证 | `T9=0`（原生 lint） | Sculta lint | **`check_geometry.mjs:136` 明示无独立面级数值检测** | 是（若要独立） |
| genus=5 | 部分验证 | `T6 observed=5`（引擎） | Sculta observation | **理论预期=5 不得当实测**；单一引擎来源 | 是（若要求独立） |
| 导出文件完整性及哈希 | 已验证 | `evidence_manifest.json:glb_header/exit_code/input_hash`；GLB SHA `e5087d3f…` | 头 + SHA256 三方一致 | — | 否 |
| Blender 导入 | 已验证 | `evidence/blender_import.json status=PASS`，4.5.10 LTS | 真实 bpy 导入 | 下游兼容性，非几何验收 | 否 |
| Three.js GLTFLoader 解析 | 已验证 | `evidence/threejs_parse.json status=PASS`，0.160.0 | 真实 GLTFLoader.parse | parse≠render；webgl=NOT_TESTED | 否 |
| WebGL 实际渲染 | 已验证（渲染能力） | `render_result.json status=PASS`；三视角截图 | 真实 Chrome WebGL 2.0 + render() | **软件渲染 SwiftShader**；非 GPU；不代表几何合格 | 否（若接受软件渲染） |
| 倒角 G13=2（原生 chamfer 非 fillet） | 已验证 | `geometry_check.json:G13`=2 | GLB 角部切距 | 命名须为 chamfer/近似，非 fillet | 否 |

**总计（24 项正式验收指标，不含 G3 信息项）**：已验证 13 项（含「两侧加强筋及对称」按几何形态计）；部分验证 11 项；未验证 0 项；不适用 0 项（本阶段不含载荷/应力/配合/工业设计）。矩阵第 25 行 G3「整体高=83」为信息项，不计入上述 24 项。第 7 节「24 项」沿用同一口径。

---

## 6. 四条最终验收路径对比

> 口径澄清：**路径1 与路径2 都能保留全部冻结文件、不触碰冻结链**，区别只在"是否新增测量/检查器"。路径1 并非唯一合规方案。

| 维度 | 路径1：冻结结果 + 独立补充验收层 | 路径2：保留原证据 + 新独立完整几何检查 | 路径3：维持 PARTIAL |
|---|---|---|---|
| 做法 | 冻结文件/冻结校验器均不动；**不新增任何测量**，仅利用现有补充证据（FIX-05/06/07、WebGL）形成补充性审计报告，明确区分原结果与补充结果 | **同样保留全部冻结文件、不触碰冻结链**；不改动模型/历史报告/旧结果；新增独立检查器及独立证据，对现有正式 GLB 重新完整检查，新结果单独保存 | 保留全部成果，记录 FAIL 原因，维持 PARTIAL，**不改变任何验收权威** |
| 是否使冻结校验器 PASS | **否**（仍 FAIL，`geometry_check=NOT_TESTED`） | **否**（除非另建权威，旧校验器仍 FAIL） | 否 |
| 是否满足原始契约 | **不完全**：契约要求 `geometry_check=PASS`（`VALIDATION_PLAN.md:60,106`），补充层无法产生该状态；须由用户**修订验收口径**才成立 | **不完全**：新检查可覆盖契约可量化项，但旧冻结项仍 NOT_TESTED、冻结 validator 仍 FAIL；须由用户定义"新检查为几何权威"并授权才形成新结论；**此过程同样保留全部冻结文件** | 满足"不越界"，但契约目标未达成、不改变任何验收权威 |
| 证据完整性 | 中：仅汇总现有证据（原证据 + 两条 GLB 补充测量 + WebGL，边界清晰），**不新增测量、不改变冻结结论** | **最高**：新增独立拓扑/贯通/连接检查（GLB 三角面欧拉数、流形性、贯通射线），可补当前**拓扑、贯通、连接关系**的独立证据缺口 | 低：仅陈述现状 |
| 主要风险 | 被误读为"几何 PASS"；须显式声明冻结 FAIL 仍在 | 新检查器自身需验证；拓扑仍可能单一引擎；不得覆盖旧结果；须定义权威性 | 长期停 PARTIAL，阻断 Stage C |
| 成本 | **最低**（不新增测量，仅新增一份审计报告） | **中高**（新检查器 + 合成测试 + 门禁 + 独立证据） | 低（仅记录现状，不形成验收结论） |
| 局限 | 不能改变冻结状态 | 同一 GLB 输入；无法验证物理零件 | 无最终验收结论 |

**第四条路径（可选）**：新建"Stage B 补充验收校验器 v2 + 新 manifest v2"——消费冻结证据 + 补充证据，输出**新的**、不覆盖冻结 manifest 的验收记录，并显式声明"这是经用户授权的**验收口径扩展**，不是对原冻结结果的改写"。**只有用户明确授权验收口径扩展后，才能建立这一新的机器可读验收权威**；未授权则不得建立。必要性：路径1/2 都无法让原冻结校验器输出 PASS；若组织需要一个"机器可读的最终验收状态"，须有一个新的、被授权的判定权威。证据依据：§2.5 的补充 WebGL 证据与冻结字段隔离要求及未来合并风险、§4 的同源 GLB 限制、§5 的 11 项部分验证。

---

## 7. 每条路径的证据完整性、风险、成本、局限

### 路径1
- 完整性：可覆盖 §5 全部 24 项正式验收指标（13 已验证 + 11 部分验证，不含 G3 信息项）并标注缺口；**不新增测量，仅利用现有补充证据形成补充性审计报告**。
- 风险：最大风险是“结论被误读为几何 PASS”。缓解：报告首页写明“冻结 `validate_evidence=FAIL` 未被改变；补充验收为条件性结论”。
- 成本：最低——一份报告；不新增测量、不新增检查器（本轮即属此类分析）。
- 局限：不改变 `geometry_check.json` / `evidence_manifest.json`；**不能改变冻结 validator 的 FAIL**；G5/G6/G8 在冻结口径下仍 NOT_TESTED。

### 路径2
- 合规边界：**同样保留全部冻结文件、不触碰冻结链**；新增独立检查器及独立证据，新结果单独保存。
- 完整性：可针对 §2.5 缺口新增**真正独立**的检查：从 GLB 三角面索引独立计算欧拉示性数→genus、边流形性→水密/非流形/边界、对轴承孔与安装孔做贯通射线检测、连通分量独立复算、加强筋-主体连接数值检查。这些不依赖 Sculta 引擎，能显著增加**拓扑、贯通、连接关系**的独立证据，降低“单一来源”缺口。
- 风险：(a) 新检查器必须自带合成测试与失败关闭门禁，否则重演“测试 FAIL 却写 PASS”；(b) 面级自交检测计算成本高，0.4.7 无 API，需自实现或标 UNVERIFIED；(c) 不得覆盖/改写任何旧结果；(d) 必须定义新检查与冻结检查的权威关系，否则出现“两个几何结论”。
- 成本：中高——新增独立检查器 + 合成测试 + 门禁 + 独立证据，技术成本高于路径1。
- 局限：仍读同一 GLB，不能验证物理零件或制造公差；无法让冻结校验器 PASS。

### 路径3
- 完整性：如实反映现状；**不改变任何验收权威**，保留全部冻结文件。
- 风险：长期 PARTIAL 使 Stage B 无法归档、Stage C 无法启动。
- 成本：最低。
- 局限：无最终验收结论。

### 路径4（可选）
- 完整性：给出机器可读的最终状态，同时保留冻结链。
- 风险：**只有用户明确授权"验收口径扩展"后，才能建立新的机器可读验收权威**；未授权而建立，等同于变相改契约。
- 成本：中。
- 局限：新 manifest 不具备原冻结 manifest 的历史地位，须标注版本与授权来源。

---

## 8. 推荐方案及理由

**推荐：路径 1 作为低成本优先方案——不新增测量，利用现有补充证据形成补充性审计报告；路径 2 的“独立拓扑/贯通补充检查”作为可选增强——同样保留全部冻结文件，但技术成本更高、可增加独立证据；路径 3 维持 PARTIAL；路径 4 仅在用户明确授权验收口径扩展后建立新的机器可读验收权威。四条路径均不得触碰冻结链；路径1 是低成本优先项，但不是唯一合规方案。**

理由：
1. FAIL 的唯一原因是冻结检查器规定方法与融合实体不匹配（`check_geometry.mjs:162-189`、`VALIDATION_PLAN.md:24-27`），不是几何超差；G5/G6/G8 已由两条独立算法在 ±0.5 mm 内测得（FIX-05/06）。事实层面具备“条件性验收”的证据基础。
2. 任务明令禁止改写冻结 `geometry_check.json` / `evidence_manifest.json` / 冻结检查器与历史证据。路径1 与路径2 **都能保留全部冻结文件、不触碰冻结链**：路径1 不新增测量、成本最低，但不能改变冻结 validator 的 FAIL；路径2 新增独立检查器及独立证据、成本中高，可增加拓扑/贯通/连接关系的独立证据。两者均不改写冻结结果，均不违规；路径1 因成本最低而优先，但并非唯一合规方案。
3. 当前 11 项“部分验证”多源于“单一引擎来源”或“无独立贯通/连续性检查”。若审核方要求更强证据，路径2 的独立拓扑/贯通检查（从 GLB 三角面直接计算）是针对性补强，且不改模型、不重跑工具链之外的建模。
4. 路径3 维持 PARTIAL：不改变任何验收权威，代价是阻断 Stage B 归档与 Stage C。
5. 路径4：只有在用户明确授权“验收口径扩展”后，才建立新的机器可读验收权威；未授权不得建立。
6. 最终路径必须由用户确认（任务第六节）；本轮只分析，不选择、不实施。

---

## 9. 若新增验证：精确项目与验收标准

> 以下仅为建议清单，**本轮不执行**。任何实施须另开任务、另建分支、获用户授权。

| 编号 | 验证项目 | 方法 | 验收标准 | 输入 |
|---|---|---|---|---|
| N1 | 独立拓扑复核 | 从 GLB `indices` 构建边表，独立计算 V/E/F、欧拉示性数→genus、边流形性、连通分量 | genus=5、components=1、非流形边=0、边界边=0；与 Sculta observation 一致；否则标 FAIL/NOT_TESTED | 正式 GLB（只读） |
| N2 | 轴承孔贯通 | 沿 glTF Z 轴对孔中心做射线-三角面求交，检查全宽 [-25,25] 无遮挡；孔径多点拟合 | 贯通长度=50±0.5；孔径=30±0.5；轴向偏离≤0.5 mm | 正式 GLB |
| N3 | 安装孔贯通 | 对四孔中心沿高度轴（glTF Y）射线求交，检查贯穿底座 12 mm | 4 孔均贯通；位置 |X|=45±0.5、|Z|=15±0.5；孔径=10±0.5 | 正式 GLB |
| N4 | 主体-底座/加强筋连续性 | 连通分量（N1 复用）+ 体积重叠区的面邻接检查 | components=1；加强筋与主体/底座共享连通分量；无非预期内部面暴露 | 正式 GLB |
| N5 | 面级自交（可选） | 三角面-三角面相交检测（空间哈希加速） | 自交对数=0；若不可实现则明确标 UNVERIFIED，不得写 PASS | 正式 GLB |
| N6 | 失败关闭门禁 | 为 N1～N5 新增纯函数门禁 + 负向测试 | NOT_TESTED/异常一律非零退出；仅全项 OBSERVED 才 exit 0 | 测试内存 |
| N7 | 补充验收记录 | 新 manifest v2，引用冻结结果 + 补充结果，逐项标注来源与状态 | 不覆盖 `evidence_manifest.json`；显式声明冻结校验器 FAIL 仍在 | 既有证据 |

---

## 10. 目前仍然不能成立的结论

1. **`geometry_check.json = PASS`** —— 冻结文件为 NOT_TESTED（SHA `8549188f…`），不得改写。
2. **`validate_evidence = PASS`** —— `overall=FAIL`、`problems=1`（`evidence_manifest.json`）。
3. **“Stage B 最终验收通过 / 可归档 / 可进入 Stage C”** —— 冻结校验器 FAIL 未消除，且须用户确认路径。
4. **“独立模型或独立仪器验证了 G5/G6/G8”** —— FIX-05/06/07 全读同一 GLB（`e5087d3f…`），只是算法交叉验证。
5. **“全部 Stage A 几何要求由一个 PASS 覆盖”** —— 11 项为部分验证；G5/G6/G8 冻结项仍未测。
6. **“独立面级自交检测通过”** —— 仅有 Sculta 原生 lint（`T9` 注记无独立数值 API）。
7. **“贯穿方向/单一实体连续性已独立验证”** —— 仅引擎 observation + 设计意图；`VALIDATION_PLAN.md:53` 明示不可独立确认部分标 UNVERIFIED。
8. **“genus=5 是独立实测值”** —— 它是引擎观察且等于设计理论预期；理论值不得当实测。
9. **“WebGL 在 GPU 硬件路径 PASS”** —— 仅 SwiftShader 软件渲染（`software_rendering=true`）。
10. **“WebGL PASS 构成几何验收依据”** —— 报告 `STAGE_B_REPORT.md:250` 明确否定。
11. **“多段 bevel 是原生 fillet”** —— 只能称原生 chamfer / 几何近似（`MODEL_SPEC.md:51-56`）。
12. **“补充证据已注入冻结 manifest”** —— 未注入；manifest SHA 复跑前后不变（`72661e39…`）。

---

## 11. 后续实施任务的建议顺序

> 仅建议顺序；本轮不启动任何一项。

1. **独立审核本分析报告**（当前任务交付物），确认事实准确、路径可比。
2. **用户裁决验收口径**：选择路径 1 / 2 / 3 / 4，并明确是否授权“验收口径扩展”。这是进入任何实施的前置条件。
3. **若选路径1**：撰写 Stage B 补充验收报告（引用本分析 §4/§5 矩阵），首页声明“冻结校验器 FAIL 保持”；提交到新分支，不触碰冻结文件。
4. **若选路径2**：新建独立拓扑/贯通检查器（N1～N6），先做合成测试与失败关闭门禁，再对正式 GLB 只读运行；新结果单独保存，不覆盖旧结果，并定义与冻结检查的权威关系。
5. **若选路径4**：在用户授权后新建 v2 校验器与 manifest v2（N7），标注授权来源与版本。
6. **独立复核补充证据** → 才讨论 Stage B 归档。
7. **Stage C 启动**须在上述全部完成且用户再次确认后进行；本任务不含。

---

## 12. 提交与停止

本轮仅新增本文件一份；未修改 `.sculta`、正式 GLB、`geometry_check.json`、`evidence_manifest.json`、冻结检查器/validator、FIX-01～07 历史证据、Stage A 归档、main / Stage B / FIX 各分支；未重跑任何工具链；未把 FIX-07 PASS 写回旧结果；未启动 Stage C；未执行 Stage B 归档。完成后提交分析分支并停止，等待独立审核。最终验收路径须用户确认后方可进入实施任务。
