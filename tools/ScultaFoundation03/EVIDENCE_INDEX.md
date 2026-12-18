# EVIDENCE_INDEX — TASK-SCULTA-03-FOUNDATION-01 证据索引

- 版本：`sculta-3d@0.4.7`
- 路径基准：`PKG=` `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`
- 证据等级：`SRC`（包内源码/类型/GBNF）/ `DOC`（0.4.7 官方参考文档）/ `LIVE`（本地 CLI 只读命令）/ `FOUND`（Foundation01/02 既有实测）
- 说明：本索引把关键结论映射到一手来源；所有 PKG 路径均已在研究时确认真实存在。

## 1. 版本来源

| 结论 | 等级 | 来源 | 位置 |
|---|---|---|---|
| 包版本 0.4.7 / license GPL-3.0-or-later / bin 映射 | SRC | `PKG/package.json` | `version`、`license`、`bin` 字段 |
| CLI 实测 `sculta 0.4.7`、help 首行 `0.4.7 (WASM)` | LIVE | `node PKG/bin/sculta.mjs --version\|--help` | 本任务研究记录 |
| 官方 v0.4.7 = GitHub tag `72f85d57…`、npm latest 0.4.7 | FOUND | `tools/ScultaFoundation01/SCULTA_OVERVIEW.md` | §2.1 / §2.2 |
| 版本一致性判定与选版理由 | FOUND | 同上 | §2.2 |

## 2. 基础几何 / 曲线 / 实体建模

| 结论 | 等级 | 来源 | 位置 |
|---|---|---|---|
| 16+ 图元签名（box/cyl/cone/sphere/icosphere/torus/pipe/revolve/arc_tube/tube/extrude2d/gear/loft/thread/sweep/text3d）| DOC | `PKG/docs/reference/language-and-formats.md` | §Core Primitives 表 |
| 布尔/阵列/镜像/变换/材料/查询算子签名 | DOC | 同上 | §Core Operators and Queries |
| 倒角语义选择器（vertical/top_rim/outer_rim/sharp/all…）| DOC | 同上 | §Semantic selectors |
| 36 项能力冒烟全部通过（图元16+操作18+查询2）| FOUND | `tools/ScultaFoundation01/CAPABILITY_MATRIX.md` | §3；`validation/capability_smoke.json` |
| 曲线/曲面/deform/remesh/scene 算子清单 | LIVE | `node PKG/bin/sculta.mjs spec --topic <name>` | deform/curves/uv/normals/remesh/scene 六个 topic |
| GBNF 完整语法（pipe-op 全集、def、列表推导）| SRC | `PKG/grammar/sculta_pipe.gbnf` | 全文 47 行 |
| JS API 函数与 TypeScript 类型 | SRC | `PKG/lib/index.d.ts`、`PKG/docs/reference/apis.md` | §Top-level functions / §Exported types |
| 无独立 fillet/曲线 offset/约束求解/装配运动 API | SRC | `PKG/grammar/sculta_pipe.gbnf` + `PKG/docs/reference/apis.md` | pipe-op 全集与 API 清单中无对应条目 |

## 3. 参数化 / 拓扑质量

| 结论 | 等级 | 来源 | 位置 |
|---|---|---|---|
| 表达式数学（// % floor/ceil/rand 等）| DOC | `PKG/docs/reference/language-and-formats.md` | §Expression maths |
| 会话快照/回滚、变量作用域、units | DOC | 同上 + `PKG/docs/reference/apis.md` | §Coordinate/§Variables；MCP `tx` 工具 |
| 不变量字段（watertight/NM/B/winding/degenerate/volume/genus…）| SRC | `PKG/lib/index.d.ts`（ScultaInvariants）| 类型定义 |
| 不变量严格阈值（WT/NM=0、紧凑度 1e-9、退化 1e-12）| DOC | `PKG/docs/reference/language-and-formats.md` | §Invariant metrics |
| watertight/NM/边界检查为 Sculta 原生；Blender 焊接后检查为外部 | FOUND | `tools/ScultaFoundation01/CAPABILITY_MATRIX.md` | §1 拓扑检查行 |

## 4. 装配 / 导入导出 / CLI-MCP

| 结论 | 等级 | 来源 | 位置 |
|---|---|---|---|
| 多部件 `--scene`、group/pivot/inst、层级导出 | LIVE | `node PKG/bin/sculta.mjs spec --topic scene` | scene topic 输出 |
| 格式导入导出矩阵（GLB/OBJ/STL/STEP/3MF/PNG/SVG/BLEND/FBX）| DOC | `PKG/docs/reference/language-and-formats.md` | §Export and import formats |
| GLB round-trip 保留/丢弃项（骨骼动画相机灯光丢弃）| DOC | 同上 | §What survives a GLB round trip |
| 导入预算与脚本上限 | DOC | 同上 | §Import safety budgets / 末段 |
| CLI 子命令与 WASM 缺 inspect | DOC | `PKG/docs/reference/cli.md` | §Subcommands 表 |
| CLI 退出码 0/1/2/3、lint 14 码 | DOC | 同上 | §Exit codes / §Lint codes |
| MCP 四工具 eval/inspect/tx/export 与 --root 限制 | DOC | `PKG/docs/reference/apis.md` | §MCP tools / §File-access roots |
| WASM `inspect` 缺失实测、越权路径拒绝 | FOUND | `tools/ScultaFoundation01/GAP.md` | SCULTA-GAP-002 / 012 |
| 多部件导出语义（--scene/_ 前缀）| FOUND | 同上 | SCULTA-GAP-018 |
| Blender/three.js 下游解析（6/6 GLB）| FOUND | `tools/ScultaFoundation02/CONCLUSIONS.md` | §1 第 3 点 |
| Agent 工具权限拒绝调用 Sculta CLI（非引擎问题）| FOUND | `tools/ScultaFoundation02/agent_execution/agent-exec-04/` | 权限阻塞证据与 TASK_REPORT |

## 5. 材质动画渲染 / 限制

| 结论 | 等级 | 来源 | 位置 |
|---|---|---|---|
| 材质/颜色 API、导出到 GLB 读回 | DOC + FOUND | `PKG/docs/reference/language-and-formats.md` + Foundation02 CONCLUSIONS | §Operators §Materials / §1 第 5 点 |
| 无动画/骨骼/灯光/场景相机；GLB animations=0 | DOC + FOUND | `PKG/docs/reference/language-and-formats.md` + `tools/ScultaFoundation01/CAPABILITY_MATRIX.md` | round-trip 表 / §1 矩阵 |
| 渲染为 CPU 软件 PNG + SVG，非电影级 | DOC + FOUND | `PKG/docs/reference/cli.md` + Foundation01 CAPABILITY_MATRIX | §render / §1 渲染行 |
| 复杂曲面/雕刻限制、STEP 未 CAD 回读、Token 无数据 | FOUND | `tools/ScultaFoundation01/GAP.md`、`tools/ScultaFoundation02/CONCLUSIONS.md` | GAP-005/007/008；CONCLUSIONS §2 |
| 文档冲突（token 预算、WASM 体积）| FOUND | `tools/ScultaFoundation01/SCULTA_OVERVIEW.md` | §2.2（GAP-003/004）|

## 6. 本任务交付文件对应关系

| 交付文件 | 引用来源 |
|---|---|
| `SCULTA_047_CAPABILITY_MATRIX.md` | 上面 2–5 节全部来源 |
| `SCULTA_047_API_REFERENCE.md` | PKG package.json / cli.md / apis.md / language-and-formats.md / sculta_pipe.gbnf / lib/index.d.ts |
| `SCULTA_047_LIMITATIONS.md` | PKG 文档 + Foundation01 GAP + Foundation02 CONCLUSIONS + 环境约束 |
| `NEXT_GEOMETRY_TEST_PLAN.md` | 基于能力矩阵与 GAP-007/009/018 设计 |
| `TASK_REPORT.md` | 基线/HEAD/过程/检查 |
