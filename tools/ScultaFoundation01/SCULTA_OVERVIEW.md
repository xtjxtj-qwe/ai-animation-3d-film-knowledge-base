# Sculta 3D 建模引擎概览与版本核验（SCULTA_OVERVIEW）

- 核验日期：2026-12-17（Asia/Shanghai）
- 最终采用测试版本：**`sculta-3d@0.4.7`（npm / WASM）**
- 上游基准：GitHub `wrong-nebula/sculta` tag `v0.4.7` = commit `72f85d57e766fcaab7cf7d23e638c77cd653566a`
- 说明：本文件是研究性结论，不是官方文档翻译。每条关键事实尽量给出“实测 / 仅文档”证据；所有结论不等于生产验收。

## 1. 一句话结论

**Sculta 是一个面向 AI Agent 的轻量纯 Rust 无头多面体建模引擎**：用声明式 `Sculta-Pipe` 生成带严格水密/非流形检查的参数化几何，可通过 CLI、WASM、MCP 调用，并导出 GLB / STEP / STL / OBJ / 3MF / PNG / SVG（另有可选与 Blender 桥接的 .blend）。它适合机械、建筑、桥梁等**参数化硬表面几何生成与拓扑预检**，**不是 Blender 的全面替代品**：没有角色雕刻、骨骼绑定、动画、场景灯光/相机和电影级渲染；是否节省 Agent Token 本阶段**尚未实测**，只交付可复现实验协议。

## 2. 官方资料与版本交叉核对

### 2.1 来源清单（核验日期 2026-12-17）

| 来源 | URL | 本阶段读取到的版本信息 |
|---|---|---|
| 官网首页 | https://sculta3d.com/ | 未直接显示版本号；宣称 “~1.7 MB Native / ~0.8 MB WASM（reported size）”、GPL-3.0、导出 GLB STEP STL OBJ 3MF PNG SVG；首页 viewport 明确说明“不是 Sculta 引擎，是 JS 线框演示” |
| 官网文档页 | https://sculta3d.com/documentation/ | 未标注版本号；列出 `sculta spec / eval / inspect / lint / render / draw`、MCP 四工具 `eval / inspect / tx / export`、支持格式 |
| 官网下载页 | https://sculta3d.com/download/ | **Latest published release: v0.4.7**；页面标注 “Release details were checked December 16, 2026”；列出 v0.4.7 各平台资产 |
| GitHub 仓库 | https://github.com/wrong-nebula/sculta | 默认分支 `main`；许可证 GPL-3.0；About：pure-Rust B-rep modeling, CLI, MCP server；本阶段 API 查询 `main` HEAD = `bdf85539a2b458ba50e2acd92ec8a15d3bbc048b`（2026-12-14 15:12:09 UTC，tag 之后的一个文档提交） |
| GitHub Releases | https://github.com/wrong-nebula/sculta/releases | 最新正式 Release **v0.4.7**；发布日期 2026-12-14 08:53:18Z；tag 指向 commit `72f85d57…`；“Releases”页面显示 19 assets（含 2 个源码归档）；GitHub API `releases/latest` 返回 17 个二进制/校验资产，published `2026-12-14T08:53:40Z` |
| GitHub tag 源码文档 | https://github.com/wrong-nebula/sculta/tree/v0.4.7/docs | `docs/reference/language-and-formats.md`、`cli.md`、`apis.md`、`how-to/connect-ai-agents.md` 等明确以 `v0.4.7` 为规格版本 |
| npm 包 | `npm view sculta-3d --json` / https://www.npmjs.com/package/sculta-3d | `dist-tags.latest = 0.4.7`；`versions: 0.0.0-stage, 0.4.6, 0.4.7`；0.4.7 发布时间 `2026-12-14T08:58:01.699Z`；`license = GPL-3.0-or-later`；`engines.node >= 18.0.0`；maintainer `wrongnebula` |
| 本地 CLI | `node …/bin/sculta.mjs --version` / `--help` | **`sculta 0.4.7`**；help 首行 `sculta 0.4.7 (WASM)`；GLB `asset.generator = sculta-core 0.4.7` |

### 2.2 版本一致性判定

| 维度 | 版本 / 值 | 是否一致 |
|---|---|---|
| GitHub 最新正式 Release / Tag | v0.4.7 / commit `72f85d5…`（2026-12-14） | 基准 |
| npm `sculta-3d` latest / 本地安装 | 0.4.7 / 0.4.7 | ✅ 一致 |
| 官网下载页 | v0.4.7（页面标注 checked 2026-12-16） | ✅ 一致 |
| 本地 CLI `--version` 与 GLB generator | `sculta 0.4.7` / `sculta-core 0.4.7` | ✅ 一致 |
| GitHub `main` HEAD | `bdf8553…`，比 tag 晚一个文档提交 | ⚠️ 领先 tag，不是发布号冲突；不能将 `main` 文档数字直接当 v0.4.7 行为 |
| 官网文档页 | 无版本标签、随站点滚动更新 | ⚠️ 不作为精确版本依据，以 tag 源码文档为准 |
| WASM 体积表述 | 官方称 ~0.8 MB；实测 raw 1,702,671 B / gzip 705,365 B | ⚠️ 口径差异（可能为压缩后大小），记录 SCULTA-GAP-003 |
| MCP token 预算 | README 称 900 `o200k` tokens；connect 文档称 721；agent-setup 称 `< 800` | ⚠️ 官方文档内部不一致，记录 SCULTA-GAP-004 |

**最终选择测试版本：`sculta-3d@0.4.7`**。理由：
1. 它是 GitHub 最新正式 Release、npm `latest`、官网下载页三方一致的最新版本；
2. npm 版本精确可固定（`sculta-3d@0.4.7`），零运行依赖，Windows x64 上无需 Rust 即可运行；
3. 本机无 Rust/Cargo，原生源码编译路线不可用；npm/WASM 是唯一可在本环境立即验证的官方发布路径；
4. 不使用无版本约束的 `latest`；所有测试命令与证据均指向 `0.4.7`。

## 3. 运行时形态与区别（核验）

| 形态 | 入口 | 本阶段是否本地验证 | 说明（官方文档 + 实测） |
|---|---|---|---|
| Native CLI（Rust 二进制 `sculta`） | `cargo build --release` 或 Release 资产 | ❌ 未验证（无 Rust；未下载预编译 zip） | 原生可执行；支持 `sculta inspect <mesh>`、`render --camera frame.json` 等能力；官方称 ~1.7 MB 原生二进制、~4 ms 预览 |
| npm / WASM CLI | `npx -y sculta-3d@0.4.7 …` 或 `node bin/sculta.mjs …` | ✅ 已验证 | Node ≥18 包装 WASM 引擎；支持 `eval/lint/render/draw/spec/mcp/version/help`；**不支持 `inspect <mesh>` 子命令**（实测 exit 2）；`--help` 标明 `(WASM)` |
| MCP server（stdio JSON-RPC 2.0） | `sculta-mcp`（native 或 npm） / `sculta mcp` | ✅ 已验证（npm WASM MCP + `--root`） | 协议 `2024-11-05`；4 工具 `eval`, `inspect`, `tx`, `export`；4 个工具实测可用；`--root` 限制文件访问 |
| WASM JS/TS 库 | `import { evalPipe, exportMesh, … } from "sculta-3d"` | ❌ 未验证（仅使用 CLI/MCP） | 文档提供 `evalPipe/exportMesh/renderPng/drawSvg/getSpec` 与 session API；可嵌入 Node/Edge/Worker 环境 |
| `sculta-server` HTTP API | 单独 crate `cargo build -p sculta-server` | ❌ 未验证 | opt-in，非默认构建成员；不在本阶段范围 |

> 关键区别：**npm/WASM 与 native 共享 `sculta-lang` / `sculta-core`，但不是 100% 功能等价**（`inspect` 等 CLI 子命令/显式相机仅 native；`.blend` bridge 两者皆可在 Node 路径使用）。完整差异见 `evidence/raw` 对应的官方 `docs/reference/cli.md` 与本地 `--help` 实测。

## 4. Sculta-Pipe 语言能力概览（核验）

### 4.1 语法与执行模型（实测 `spec` + 文档 v0.4.7）

- 方言：`Sculta-Pipe`（默认，管线式表达式 `name = prim | op | op`，支持多行 `|`、宏 `def f(a=1)=expr`、列表推导、字符串拼接、`at=[...]` 批量放置）与 `Sculta-DSL`（compact，`new/add/sub/bev/shl/...` 命令式，本阶段未测）。
- 单位：默认米；支持 `units("m|cm|mm|um|in|ft")` 或 `--unit`；GLB 按米导出，3MF/STEP 携带单位，STL/OBJ 保持数值。
- 坐标系：内部右手 Z-up；GLB 自动转 Y-up（`[x,z,-y]`）。
- 事务：`eval --strict` 默认开启；失败或违反不变量时自动回滚并返回退出码 3、不写输出；会话支持 `checkpoint/rollback/undo`。
- 编译器：`spec --gbnf` 可导出 GBNF 语法（48 行），供本地 LLM 约束解码（本阶段未测试约束解码集成）。

### 4.2 能力清单（本地 36 项冒烟全部通过；详见 CAPABILITY_MATRIX）

| 类别 | 实测通过的能力 |
|---|---|
| 图元（16） | `box`, `cyl`, `cone`, `sphere`, `icosphere`, `torus`, `pipe`, `revolve`, `extrude2d(holes)`, `loft`, `thread`, `text3d`, `arc_tube`, `tube`, `sweep`, `gear` |
| 操作（18） | `cut`, `add`, `intersect`, `bevel(all/vertical/...)`, `shell`, `array`, `radial`, `mirror`, `subsurf`, `extrude(top)`, `inset(top)`, `solidify`, `deform("twist")`, `remesh`, `decimate`, `unwrap`, `flat()` |
| 查询（2） | `section(part, z)`、`clearance(a, b)`；MCP `inspect({part, lint:true})` 返回 `features()`（planes/bores/wall thickness 等） |
| 文档存在但本阶段未逐项实测 | `intersect` 复杂场景、`deform` 的 bend/taper/curve/lattice、`nurbs` 路径、`tangents/vcolor`、`bisect`、`load()` 成功导入、`group/inst/decal_anchor`、`pattern_radial` 全参数、`lint --profile print/mechanical`、接触图检查、`--camera`（native） |

## 5. 格式支持（实测结论，详见 INSTALLATION_AND_ENVIRONMENT §5）

- **GLB**：glTF 2.0（`sculta-core 0.4.7`），支持 PBR 因子、节点名、多部件场景（`--scene`）、UV/切线/顶点色（文档）；本阶段 3 个模型被 Blender 4.5.10 与 three.js r160 成功读取；`units("mm")` 时坐标按米换算。
- **STEP**：ISO-10303-21 AP214（`AUTOMOTIVE_DESIGN`），1 solid / 6·11·103 faces；纯文本解析；未用独立 CAD 内核回读（GAP）。
- **STL**：binary STL，退化三角 0；无单位/材质。
- **OBJ**：文本 OBJ，v/f 计数与模型一致；无分组单部件。
- **3MF**：zip 包，含 `3D/3dmodel.model`，`unit="millimeter"`，顶点/三角数一致。
- **PNG**：CPU 预览 512×512（quad/iso/…），已目视核对。
- **SVG**：三视图工程图，有 `<svg>` 根；未做尺寸标注语义校验。
- **BLEND**：可选 bridge，需本地 Blender（`BLENDER_BIN` 或 PATH）；本阶段 cube 探针成功并可被 Blender 重新打开。

## 6. 能做什么、不能做什么（面向本知识库的判断）

### 6.1 适合

1. **参数化机械/建筑/桥梁硬表面构件**：带孔法兰、套筒、支架、壳体、齿轮、轴、重复阵列、简单放样/扫掠、螺纹。
2. **Agent 几何草模与批量变体**：脚本短、无 GUI、WASM 无重依赖、严格拓扑门禁，适合作为 Agent 的“几何生成 + 预检”子流程。
3. **下游交接**：导出 GLB 给 Blender/three.js；导出 STL/3MF 做打印前检查；导出 STEP 做 CAD 交换候选（需独立验证）。

### 6.2 不适合 / 风险高

1. **角色、有机雕刻、复杂艺术曲面**：无雕刻/笔刷/绑定；曲面能力有限。
2. **骨骼、蒙皮、动画、镜头运动**：无这些场景对象与关键帧。
3. **电影级材质、灯光、相机与成片渲染**：只有材质因子与 CPU 预览；无完整着色网络/灯光/渲染器。
4. **把“能导出 GLB”当作“已验证 Blender/three.js 全兼容”**：本阶段只验证了无贴图简单模型；材质贴图、层级、动画、WebGL 实际渲染均未验证。
5. **把“理论上更少 Token”当作“实测省 Token”**：本阶段没有真实 Token 数据；官方 3.49× 等数字未复现。

## 7. 本阶段对研究问题的回答

| 研究问题 | 当前可给出的回答 | 证据状态 |
|---|---|---|
| Sculta 实际能做什么，不能做什么？ | 能做参数化多面体硬表面建模、严格拓扑检查、GLB/STEP/STL/OBJ/3MF/PNG/SVG 导出与 MCP/CLI 自动化；不能做绑定/动画/灯光/相机/电影级渲染/雕刻 | 实测 + 文档；边界见 CAPABILITY_MATRIX |
| 相较 Blender Python 是否能降低 Agent 的 Token 消耗？ | **尚未验证**；只交付可复现双引擎对照协议（TOKEN_BENCHMARK_PLAN），不给节省比例 | 待 TASK-SCULTA-02 |
| 是否适合机械、建筑、桥梁等参数化几何建模？ | 适合其中“参数化硬表面几何草模 + 拓扑预检”子集；复杂曲面/有机形态/工程级仿真不在其已验证范围 | 实测 36 项 + 文档边界 |
| 导出的模型能否可靠进入 Blender、three.js 和后续动画工作流？ | 简单无贴图 GLB 可被 Blender 4.5.10 与 three.js r160 解析并保持尺寸/材质（注意 mm→m 与顶点焊接）；**动画工作流未验证**（Sculta 不产动画，需在 Blender 中重建绑定/动画） | 实测（导入）；动画未验证 |
| 是否值得为 Agent 建立长期可复用的 Sculta Skill？ | 值得作为“候选/实验性 Skill”继续验证：已产出 `knowledge/SCULTA_AGENT_SKILL_DRAFT.md`，但**不安装到其他 Agent**；需 TASK-SCULTA-02 用真实 Token/成功率数据决定是否转正 | 研究结论，待审核 |

## 8. 官方来源与核验记录

- 官网：https://sculta3d.com/ （首页、documentation、download、installation-guide；2026-12-17 访问）
- 文档：https://sculta3d.com/documentation/
- 源码：https://github.com/wrong-nebula/sculta （tag `v0.4.7`，commit `72f85d57e766fcaab7cf7d23e638c77cd653566a`；`docs/reference/language-and-formats.md`、`docs/reference/cli.md`、`docs/reference/apis.md`、`docs/how-to/connect-ai-agents.md`、`docs/agent-setup.md`、`SKILL.md`、`Cargo.toml`、`LICENSE`）
- Releases：https://github.com/wrong-nebula/sculta/releases/tag/v0.4.7
- npm：https://www.npmjs.com/package/sculta-3d （`npm view sculta-3d --json`，2026-12-17）
- 本地原始输出：`evidence/raw/spec_*.txt`, `evidence/raw/eval_*.json`, `evidence/raw/blender_glb_import.json`, `evidence/raw/three_glb_import.json`, `evidence/raw/mcp_*`