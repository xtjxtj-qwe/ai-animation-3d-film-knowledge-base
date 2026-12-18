# TASK_REPORT — TASK-SCULTA-03-FOUNDATION-01

## 一、基本信息

| 项 | 值 |
|---|---|
| 任务 | Sculta 0.4.7 几何能力边界与 API 核查（纯研究）|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 分支 | `tools/sculta-foundation-03` |
| 基线 HEAD | `eb53339c6754cc0b56ff3ebb08c846e8b1dda90e`（创建分支时，远程核对一致）|
| main HEAD | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改）|
| 内容提交 SHA | `2d74a80297dcf5e49fac5abcb3801b8723186281`（研究文档首次提交）|
| 最终 HEAD | 以交付报告与仓库实际 HEAD 为准（本文件不自引用其所在提交哈希，避免自指循环）|
| 研究日期 | 2026-12-18 |
| 研究环境 | Windows 10 x64；Node v22.23.4；Sculta CLI 以 `node <PKG>/bin/sculta.mjs` 调用 |

## 二、研究环境与技术版本确认

- 对象：`sculta-3d@0.4.7`，本地路径 `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`。
- 版本确认方式（三方一致）：
  1. `package.json` `version=0.4.7`、`license=GPL-3.0-or-later`；
  2. 本地 CLI `node …/bin/sculta.mjs --version` → `sculta 0.4.7`，`--help` 首行 `sculta 0.4.7 (WASM)`；
  3. 官方 v0.4.7（GitHub tag `72f85d57…`、npm latest 0.4.7、官网下载页 v0.4.7）——依据 Foundation01 `SCULTA_OVERVIEW.md §2`。
- CLI 不在 PATH；本任务所有 LIVE 证据均以 `node <PKG>/bin/sculta.mjs` 只读方式取得（仅 `--version`/`--help`/`spec --topic`）。

## 三、研究过程

1. **基线核对**：`git fetch`，确认远程 HEAD 与本地一致、工作区干净、新分支无远程冲突；从 `eb53339` 创建 `tools/sculta-foundation-03`。
2. **既有证据阅读**：Foundation01 `CAPABILITY_MATRIX.md`（36 项冒烟）、`GAP.md`（SCULTA-GAP-001～022）、`SCULTA_OVERVIEW.md`（版本来源）；Foundation02 `CONCLUSIONS.md`、`ENGINE_COMPARISON.md`、`QUALITY_RESULTS.md`。未修改任何原始证据。
3. **一手源码核查**：`package.json`、`bin/sculta.mjs`、`bin/sculta-mcp.mjs`、`lib/index.mjs`、`lib/index.d.ts`、`lib/edge.mjs`、`lib/workerd.mjs`、`wasm/sculta.wasm`、`grammar/sculta_pipe.gbnf`、`docs/reference/{apis,cli,language-and-formats}.md`、`SKILL.md`、`README.md`。
4. **LIVE 交叉核验**：`sculta --version`、`--help`、`spec --topic deform|curves|uv|normals|remesh|scene`，与文档一致。
5. **能力矩阵编写**：按第 4 章九类逐项标注 SUPPORTED/PARTIAL/UNSUPPORTED/UNVERIFIED + 来源 + 限制 + 后续验证。
6. **自动检查**：`scripts/check_foundation03.mjs` 验证文档齐全、状态词合法、源码路径真实、版本一致、无虚构结果、链接有效、范围受控、无大二进制。

## 四、主要结论

1. Sculta 0.4.7 为纯 Rust 多面体内核的参数化硬表面几何生成器；16+ 图元、布尔、倒角/壳体、阵列、扫掠/放样、严格拓扑不变量、多格式导出均有 0.4.7 一手证据（SUPPORTED）。
2. 参数化是脚本级（变量/表达式/宏/列表推导），**非** CAD 特征树/约束求解；几何约束、草图约束、约束求解、特征依赖明确 UNSUPPORTED。
3. 无骨骼、动画、灯光、场景相机、视频输出；复杂曲面/雕刻与电影级渲染由 Blender 承担，Web 由 Three.js 承担，视频由 Remotion 承担。
4. 装配仅能组织独立几何与层级导出，无装配约束/运动关系。
5. 多面体内核限制、离散精度、文档口径冲突（token 预算/WASM 体积）、Agent 工具权限问题均如实记录；多项边界保留 UNVERIFIED，不编造。

详细逐项见 `SCULTA_047_CAPABILITY_MATRIX.md`；API 见 `SCULTA_047_API_REFERENCE.md`；限制见 `SCULTA_047_LIMITATIONS.md`。

## 五、未解决问题

- 曲线 offset、高曲率 loft/sweep/deform 精度、独立 fillet 曲率精度、native 二进制行为、非 Windows 平台、compact 方言完整语法、`sculta-server` 运行行为——均 UNVERIFIED。
- STEP 工程级质量未用 OCCT/FreeCAD 回读（GAP-005）；MCP token 预算与 WASM 体积文档口径冲突（GAP-003/004）——本任务不解决，保留记录。

## 六、交付文件清单

| 文件 | 作用 |
|---|---|
| `README.md` | 任务说明、范围、结论摘要 |
| `SCULTA_047_CAPABILITY_MATRIX.md` | 九类完整能力矩阵 |
| `SCULTA_047_API_REFERENCE.md` | API/语法/CLI/MCP 参考 |
| `SCULTA_047_LIMITATIONS.md` | 限制/部分支持/不支持/未验证/下游依赖 |
| `NEXT_GEOMETRY_TEST_PLAN.md` | 四候选模型验证计划 |
| `EVIDENCE_INDEX.md` | 结论↔来源证据索引 |
| `TASK_REPORT.md` | 本报告 |
| `scripts/check_foundation03.mjs` | 只读自动检查脚本 |

## 七、自动检查结果

`node scripts/check_foundation03.mjs`：8 项检查，最终全部 PASS（详见提交后复核）。

## 八、后续建议

按 `NEXT_GEOMETRY_TEST_PLAN.md` 顺序：法兰 → 轴承座 → 管道弯头 → 机械壳体，逐层验证；补齐 STEP CAD 回读、WebGL 渲染、native 行为与 compact 方言测试；正式 Token 对照实验另立任务，本任务不启动。

## 九、停止条件复核

未归档 TASK-SCULTA-02；未修改 Foundation01/02 历史证据；未启动 Stage33；未修改 main 或其他阶段；未重跑 Agent、未消耗 Token、未执行任何建模命令；未申请新权限。遇到只能靠新建模确认的能力，全部标 UNVERIFIED，未为填满矩阵编造结论。

---

## 十、FIX-01 修正记录（TASK-SCULTA-03-FOUNDATION-01-FIX-01）

### 10.1 基线与分支

| 项 | 值 |
|---|---|
| 修正基线 | `8ab98ddeb2770550737768430f660442cca34413`（核对时原研究分支 `tools/sculta-foundation-03` HEAD 一致）|
| 原研究分支 | `tools/sculta-foundation-03`（未修改）|
| 修正分支 | `tools/sculta-foundation-03-fix-01`（从基线创建；创建时远程不存在同名分支）|
| main | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改）|
| 修正日期 | 2026-12-18 |

### 10.2 修改文件清单（7 项，全部在 `tools/ScultaFoundation03/`）

1. `SCULTA_047_CAPABILITY_MATRIX.md`
2. `SCULTA_047_LIMITATIONS.md`
3. `NEXT_GEOMETRY_TEST_PLAN.md`
4. `EVIDENCE_INDEX.md`
5. `SCULTA_047_API_REFERENCE.md`
6. `TASK_REPORT.md`
7. `scripts/check_foundation03.mjs`

### 10.3 每个问题的修正说明

| 编号 | 问题 | 修正 |
|---|---|---|
| FIX-01-01 | 曲线偏移状态分类矛盾 | 统一为 `UNVERIFIED`：矩阵行保留 UNVERIFIED 并补“未发现 API 不足以证明功能绝对不存在”；从矩阵 `UNSUPPORTED` 汇总删除曲线偏移；从限制文档 PARTIAL 表移除；放入限制文档 UNVERIFIED 清单第 1 项；同步 API 参考与证据索引措辞（“未发现曲线 offset API，不等同不支持”）。未为填补证据执行新实验。 |
| FIX-01-02 | 状态列不符合四态定义 | 矩阵状态列全部严格四态：`PARTIAL（以 bevel 实现）`→`PARTIAL`、`SUPPORTED（Native+WASM）`→`SUPPORTED`、`PARTIAL（仅 Native）`→`PARTIAL`、`UNSUPPORTED（场景对象）`→`UNSUPPORTED`（解释移入限制列）；“外部 GLB 检查（外部工具）”移出能力表，单列为“外部工具检查（非 Sculta 能力，不计入能力状态）”表；“Agent 工具权限阻止执行（环境限制）”移出能力表，单列为“环境说明（非 Sculta 能力，不计入能力状态）”；汇总计数按实际行数校正（拓扑质量 11 + 外部 1、CLI/WASM/MCP 10 + 环境 1、实体建模 17 实际）。未改变原有技术结论。 |
| FIX-01-03 | 法兰 `genus=孔数` 歧义 | 明确为：1 个中心通孔 Ø30 + 6 个 Ø10 螺栓通孔 = 7 个独立贯穿孔 → `genus` 理论预期值 = 7；明确标注为测试设计的理论预期、不是实测结果；若存在其他连通结构/盲孔/非贯穿孔须重算；实际验收以真实模型拓扑与观测值为准。 |
| FIX-01-04 | 弯头 `SELF_INTERSECTION=0` 检测归属不明 | 核实 0.4.7 证据：`SELF_INTERSECTION` 为原生 lint 诊断码（warn，`sculta lint` / `eval --critique` / MCP `inspect({lint:true})`；`docs/reference/cli.md §Lint codes`），`--strict` 门禁拒绝自交结果（exit 3；`cli.md §Exit codes`、`docs/how-to/units-and-mesh-processing.md`；wasm 内含该码字符串）。计划因此标注归属为 Sculta 原生 lint 码 + strict 门禁；同时注明 `lib/index.d.ts` invariants 无自交数值字段（无精确面级计数/位置 API），外部独立复检候选工具/方法留待后续测试阶段确定；本次仅补充计划，不执行检测。证据索引同步新增该结论来源行。 |
| FIX-01-05 | 0.4.7 软件包来源远程不可复核 | 证据索引新增 §0、API 参考新增 §1.1：npm 包 `sculta-3d@0.4.7`；官方 tarball `https://registry.npmjs.org/sculta-3d/-/sculta-3d-0.4.7.tgz`；`dist.integrity=sha512-oeWFnEh7Hopje/6h5GTnkAQCjExSiFHFs/9YKz3mlsMg93T00QEtr/w9lucLIJvlmY+zWeDGt5iK+vtElJ0lOg==`（与本地 `.sculta-env/package-lock.json` 逐字符一致）；`dist.shasum`（SHA-1）`fef76050691acdfe3a6f47f339324ac0bef665c5`；原始 tarball SHA256 标 **UNVERIFIED**（本地无 tarball，不重新下载/安装）；GitHub tag `v0.4.7` = commit `72f85d57e766fcaab7cf7d23e638c77cd653566a`（GitHub API 只读查询 2026-12-18，与 Foundation01 `SCULTA_OVERVIEW.md §2` 一致）；官方仓库/tag URL；本地 `package.json` 的 name/version/license/bin/exports/repository 字段。npm registry 与 GitHub API 仅做只读元数据查询，未安装、未升级、未替换环境、未下载 tarball。 |

### 10.4 自动检查结果（`node scripts/check_foundation03.mjs`）

- 脚本版本 2.0：保留原 8 项，新增 6 项（9 状态列逐行四态+计数校验、10 曲线偏移一致性、11 外部工具/Agent 权限分离、12 法兰拓扑口径、13 SELF_INTERSECTION 归属、14 来源字段可复核）。
- 结果：**14/14 PASS**（`counts={"PASS":14}`，exit 0，`overall=PASS`）；矩阵 8 张含状态列表格共 93 行状态全部为合法四态，汇总计数与表格一致；`integrityMatchesLock=true`、`tagMatchesFoundation01=true`。
- 输出中另列 `manual_review`（4 项）与 `unverified`（3 项），不计入 PASS。

### 10.5 人工复核项（自动脚本不作为 PASS）

| 编号 | 项 | 原因 |
|---|---|---|
| MR-1 | 能力状态语义判断（四态归类是否符合 0.4.7 源码与实测）| 自动脚本仅校验形式/一致性/引用真实性，不能证明技术判断本身正确 |
| MR-2 | 外部工具检查与 Agent 权限环境说明移出矩阵后的归属表述是否恰当 | 静态检查只能确认已单列与措辞，语义需人工判断 |
| MR-3 | SELF_INTERSECTION 原生归属及“无独立数值 API”表述与 0.4.7 文档一致性 | 静态检查确认措辞与证据存在，未重新运行 lint |
| MR-4 | npm registry / GitHub tag 来源信息与官方页面长期一致性 | 在线元数据会变化，本次仅记录 2026-12-18 只读查询结果 |

### 10.6 UNVERIFIED 项（保留，不编造）

| 编号 | 项 | 说明 |
|---|---|---|
| UV-1 | `sculta-3d-0.4.7.tgz` 原始 tarball SHA256 | 本地无原始 tarball；本任务不重新下载/安装 |
| UV-2 | 曲线偏移（curve offset）是否绝对不存在 | 0.4.7 未发现对应 API，按 UNVERIFIED 记录 |
| UV-3 | `SELF_INTERSECTION` 精确面级相交计数/位置数值 API | `lib/index.d.ts` invariants 无该字段，仅 lint 码与 strict 门禁 |

### 10.7 声明

本次未执行 Sculta 建模、未运行 Blender/Three.js 几何验证、未重跑 CodeBuddy Agent、未运行豆包 Agent、未启动 Token 对照实验、未消耗新的 Agent Token、未申请额外系统权限；未修改 Foundation01/02/Stage26～32/main 或其他任务目录；未归档 TASK-SCULTA-02、未启动 Stage33。仅对 npm registry 与 GitHub API 做只读元数据查询以补全来源证明，未下载 tarball、未安装或升级软件包。

### 10.8 提交记录

| 项 | 值 |
|---|---|
| 内容提交 SHA | `28dadf537fcf98cb59454b33cdc0c59fdab5972e`（7 文件：能力矩阵 / 限制 / 测试计划 / 证据索引 / API 参考 / 本报告 / 检查脚本）|
| 元数据提交 | 本文件回填 `10.8` 的提交（紧随内容提交，仅修改 `TASK_REPORT.md`）|
| 最终远程 HEAD | 以完成报告中的实际 `origin/tools/sculta-foundation-03-fix-01` HEAD 为准（避免自引用哈希在文件内循环）|
