# TASK-SCULTA-02 证据索引（EVIDENCE_INDEX）

- 生成日期：2026-12-18
- 证据根目录：`tools/ScultaFoundation02/`
- 证据原则：每个结论可追溯到实际文件；官方文档/宣传与本地实测分开标记；无 Agent Token 数据不编造。

## 1. 核心验证数据（机器可读）

| 文件 | 内容 | 关键值（2026-12-18） | 生成/复现脚本 |
|---|---|---|---|
| `validation/experiment_manifest.json` | 36 条 Agent 运行清单（顺序、状态、expected 目录、冻结版本/哈希）+ 18 条参考运行 | 36 planned / 0 completed / 0 failed / 36 blocked；reference 18 | `scripts/token_analysis/build_validation_data.mjs` |
| `validation/benchmark_results.json` | 36 条基准记录；Token/时间/修复占位 | `token_usage_available=false`；`completed_runs=0`；全部 `UNAVAILABLE`；节省率 `UNAVAILABLE` | `scripts/token_analysis/build_validation_data.mjs` |
| `validation/quality_results.json` | 6 个参考 GLB 的统一质量结果、解析体积公式 | 6/6 models passed；116/116 checks；Blender 导入 6/6；three parse 6/6；`webgl_render_tested=false` | `validate_geometry.py` → `build_validation_data.mjs` |
| `validation/downstream_summary.json` | Blender 重导入 + three.js GLTFLoader.parse 汇总 | 对象数/名称/尺寸/材质/节点位置 | `scripts/downstream_validation/summarize_downstream.mjs` |
| `validation/token_analysis_summary.json` | Token 统计分析结果 | `status=INSUFFICIENT_DATA_ALL_UNAVAILABLE`；`runs_with_numeric_token_usage=0` | `scripts/token_analysis/analyze_tokens.mjs` |
| `validation/reference_timing_stats.json` | 18 次引擎级参考运行墙钟统计（非 Agent/非 Token） | Sculta mean 522～676 ms；Blender mean 3038～3964 ms | `scripts/token_analysis/analyze_tokens.mjs` |
| `validation/validation_report.json` | 自动化校验汇总（文档/路径/保护/冻结哈希/JSON 一致性、36 Agent、18 参考、6 模型、下游与 GAP 状态） | TASK-SCULTA-02-FIX-01 复跑：18/18 PASS；`head_at_run=8d196c4e0a8e87ba99096e40ff692ac89e51d1f8`；内容冻结 `86ccc0eda5bc83614f4aea25dbc90de00070e198`；脚本 `sculta02-validation-checks-v2-fix01` | `scripts/run_validation_checks.mjs` |

## 2. 原始测量证据

| 目录 / 文件 | 内容 | 说明 |
|---|---|---|
| `evidence/geometry_checks/geometry_results.json` | Blender 4.5.10 重导入 6 个 GLB + 焊接 1e-6 m 后的完整 bmesh/BVH 检查（对象数、顶点/面、size、center、volume、边界/非流形/退化/连通分量/自相交、逐项 probe 明细与 checks） | 由 `scripts/geometry_validation/validate_geometry.py` 运行生成；2026-12-18 清理冗余后已复跑确认 6/6、116/116 |
| `evidence/downstream_import/threejs_import.json` | three.js r160 GLTFLoader.parse 6 个 GLB 的解析结果（mesh_count、triangles、materials、world_position/size、animations/cameras） | Node 环境，无浏览器 WebGL；`webgl_render_tested=false`；由 `scripts/downstream_validation/verify_three.mjs` 生成 |
| `evidence/downstream_import/blender_import.json` | 6 个 GLB 的 Blender 导入摘要（对象名、尺寸、中心、材质、焊接前后边界/非流形） | 由 `scripts/downstream_validation/summarize_downstream.mjs` 汇总 |
| `evidence/raw/reference_engine_runs/reference_summary.json` | 18 次参考运行的总表（run_id、engine、model、repeat、exit_code、wall_ms、输出文件清单与 SHA256） | 引擎级参考；`counted_in_36_agent_runs=false`；全部 exit_code=0 |
| `evidence/raw/reference_engine_runs/REF-*/` | 18 个独立目录：Sculta 9 个含 `.sculta` 脚本、`eval_output.json`、`meta.json`、GLB/STEP/STL；Blender 9 个含 `blender.log`、`meta.json`、GLB/STL | 每次独立目录/独立运行；可核对输出哈希/日志/耗时 |
| `evidence/agent_runs/README.md` | 36 条 Agent 运行阻塞说明、目录约定 | 当前无 Agent 原始运行；全部 BLOCKED |
| `evidence/token_usage/README.md` | Token usage 阻塞说明、归档要求 | 当前无真实 usage，全部 UNAVAILABLE |

### 2.1 18 次参考运行 ID

- Sculta：`REF-SCULTA-FLANGE-01..03`、`REF-SCULTA-GEARSHAFT-01..03`、`REF-SCULTA-BEARING_HOUSING-01..03`
- Blender：`REF-BLENDER-FLANGE-01..03`、`REF-BLENDER-GEARSHAFT-01..03`、`REF-BLENDER-BEARING_HOUSING-01..03`

### 2.2 6 个冻结参考模型与脚本

- Sculta：`models/sculta/flange.sculta|.glb|.step|.stl`、`gearshaft.sculta|.glb|.step|.stl`、`bearing_housing.sculta|.glb|.step|.stl`
- Blender：`models/blender/bl_common.py`、`flange.py`、`gearshaft.py`、`bearing_housing.py` 及各自 `.glb|.stl`
- 参考批运行脚本：`scripts/run_reference_batch.mjs`

## 3. 结论 → 证据映射

| 结论/声明 | 证据 | 边界 |
|---|---|---|
| 36 次 Agent 实验全部阻塞、无真实 Token 数据、节省率不可得 | `validation/experiment_manifest.json` summary；`validation/benchmark_results.json` summary；`validation/token_analysis_summary.json`；`evidence/token_usage/README.md` | 不得宣称任何 Token 节省率 |
| 6/6 参考模型通过 116/116 几何/拓扑检查（两引擎一致标准） | `validation/quality_results.json` summary + `models`；`evidence/geometry_checks/geometry_results.json` | 仅引擎级冻结参考模型，不是 Agent 结果 |
| 法兰体积与解析参考偏差 -0.0196%（Sculta）/-0.0615%（Blender） | `validation/quality_results.json` → `flange_volume_reference` | 解析公式假设连续圆与 1 mm×1 mm 双面外缘倒角 |
| 齿轮轴 3 独立部件、30 齿、齿顶 R=32.0001、齿根 R≈27.5、模数反推≈2.00、装配位置正确 | `validation/quality_results.json` → `models["sculta:gearshaft"]` / `models["blender:gearshaft"]`；`geometry_results.json` 的 probe/checks | 齿廓离散致齿轮体积差约 0.97%（SCULTA-GAP-027）；未做跨对象布尔穿插体积 |
| 轴承座 100×60×65、Ø42 大孔贯通、4×Ø10、加强筋连接、两引擎体积差 0.003 mm³ | `validation/quality_results.json` → `models["sculta:bearing_housing"]` / `models["blender:bearing_housing"]`；`geometry_results.json` | 无独立解析体积参考（SCULTA-GAP-035） |
| Blender 4.5.10 导入 6/6 成功；焊接后拓扑 0 异常 | `validation/quality_results.json` summary；`evidence/downstream_import/blender_import.json` | 导入后未焊接前边界边 >0 属 glTF 顶点拆分，不是破面 |
| three.js r160 GLTFLoader.parse 6/6 成功 | `evidence/downstream_import/threejs_import.json`；`validation/downstream_summary.json` | `webgl_render_tested=false`，不代表 WebGL 渲染通过 |
| 多部件节点原点语义差异（Sculta 全 0 vs Blender 0.012/0.058 m） | `evidence/downstream_import/threejs_import.json` → `files["sculta/gearshaft"]` / `files["blender/gearshaft"]`；`validation/quality_results.json` | SCULTA-GAP-031 |
| 材质解析颜色 `#8cadd9` vs `#c4d7ed`，金属度 0.9/粗糙度 0.25 一致 | `validation/downstream_summary.json`；`evidence/downstream_import/threejs_import.json` | SCULTA-GAP-030 |
| 引擎墙钟 Sculta 均值约 0.14～0.21× Blender | `validation/reference_timing_stats.json`；`reference_summary.json` | 仅固定参考脚本进程墙钟，非 Agent/Token/完整任务耗时 |
| Sculta STEP 非空但未 CAD 回读 | `evidence/raw/reference_engine_runs/REF-SCULTA-*-01/meta.json` outputs；`models/sculta/*.step` 字节大小 | SCULTA-GAP-028 |
| 多部件装配未做独立布尔交集体积量化 | `QUALITY_RESULTS.md` §2.3；`GAP.md` SCULTA-GAP-032 | 设计上为同径配合设计接触 |

## 4. 文档资产索引

| 文件 | 作用 |
|---|---|
| `README.md` | 本阶段总览、目录导航、完成状态与阻塞说明 |
| `EXPERIMENT_PROTOCOL.md` | 冻结实验协议（环境、Skill、矩阵、流程、Token 公式、公平性、复现命令） |
| `MODEL_SPECIFICATIONS.md` | 三个对象统一规格、验收标准、统一任务书模板、解析体积公式 |
| `TOKEN_RESULTS.md` | 36 次 Agent Token 实测结果状态（全 UNAVAILABLE）、参考墙钟表、节省率公式与恢复计划 |
| `QUALITY_RESULTS.md` | 6 个参考模型几何/拓扑/下游结果、解析偏差、差异与限制 |
| `ENGINE_COMPARISON.md` | 能力矩阵摘要、任务选择规则、几何操作成功率/风险、导出/多部件建议、双引擎标准 Agent 提示模板 |
| `CONCLUSIONS.md` | 对任务第十三节 10 问的逐项证据回答与未解决边界 |
| `GAP.md` | 本阶段独立 GAP `SCULTA-GAP-023`～`035`（第一阶段 001～022 未改） |
| `LICENSE_AND_RISK.md` | GPL-3.0-or-later 事实与风险登记（含本阶段实测风险） |
| `skills/BLENDER_AGENT_SKILL_DRAFT.md` + `skills/SKILL_MANIFEST.json` | 冻结 Blender Skill 草稿与两份 Skill 的 SHA256 清单；未安装 |
| `evidence/EVIDENCE_INDEX.md` | 本文件 |

## 5. 官方来源（版本基线，第一阶段核验；本阶段复核 npm 元数据）

| 来源 | 链接 | 核验日期 | 用途 |
|---|---|---|---|
| Sculta 官网 | https://sculta3d.com/ | 2026-12-17（第一阶段） | 定位、FAQ、GPL 表述 |
| 官方文档 | https://sculta3d.com/documentation/ | 2026-12-17（第一阶段） | 文档入口/版本 |
| 安装指南 | https://sculta3d.com/installation-guide/ | 2026-12-17（第一阶段） | Node/npm/MCP 安装要求 |
| 下载页 | https://sculta3d.com/download/ | 2026-12-17（第一阶段） | 发布渠道 |
| GitHub 仓库 | https://github.com/wrong-nebula/sculta | 2026-12-17（第一阶段） | 源码、SKILL.md、许可证 |
| GitHub Release v0.4.7 | https://github.com/wrong-nebula/sculta/releases/tag/v0.4.7 | 2026-12-17（第一阶段） | 版本/变更；tag commit `72f85d57e766fcaab7cf7d23e638c77cd653566a` |
| npm 包 | https://www.npmjs.com/package/sculta-3d | 2026-12-18 复核本地包元数据 | `sculta-3d@0.4.7`、`GPL-3.0-or-later`、`engines.node >=18` |
| 官方 Agent 接入文档 | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/how-to/connect-ai-agents.md | 2026-12-17（第一阶段） | MCP/Agent 接入与 `--root` 权限说明 |
| 官方语言与格式参考 | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/reference/language-and-formats.md | 2026-12-17（第一阶段） | 语法/格式能力（阶段一 Skill 依据） |
| 官方 CLI 参考 | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/reference/cli.md | 2026-12-17（第一阶段） | CLI 子命令/选项 |
| 官方 SKILL.md | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/SKILL.md | 2026-12-17（第一阶段） | 官方 Agent 指南对照 |
| 第一阶段研究成果（只读） | `tools/ScultaFoundation01/README.md`、`CAPABILITY_MATRIX.md`、`LICENSE_AND_RISK.md`、`knowledge/SCULTA_AGENT_SKILL_DRAFT.md` | 2026-12-17/18 | 版本核验、能力矩阵、许可证、Sculta Skill 只读引用 |

## 6. 复现与校验

在 `tools/ScultaFoundation02/` 目录下（Windows PowerShell，Blender 固定在 4.5.10 路径）：

```powershell
# 1) 仅重跑几何/拓扑验证（会读取 models/ 并更新 evidence/geometry_checks/geometry_results.json）
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' -b --factory-startup --python scripts/geometry_validation/validate_geometry.py -- models evidence/geometry_checks/geometry_results.json
# 2) 汇总下游与重建 validation JSON
node scripts/downstream_validation/summarize_downstream.mjs
node scripts/token_analysis/build_validation_data.mjs
node scripts/token_analysis/analyze_tokens.mjs
# 3) 文档/路径/保护/冻结哈希/JSON 一致性检查
node scripts/run_validation_checks.mjs
```

> 注：three.js 解析需先按 `scripts/downstream_validation/verify_three.mjs` 重新生成 `threejs_import.json`（只读复用第一阶段 `.sculta-env/node_modules/three`）；参考批运行脚本 `scripts/run_reference_batch.mjs` 用于重跑 18 次引擎参考（不是 Agent 实验）。

### 6.1 TASK-SCULTA-02-FIX-01 最终校验记录（2026-12-18）

- **执行前基线复核**：分支 `tools/sculta-foundation-02`；本地/远程 HEAD `6e56c173dced92401c7ffbee9d47511173e6d3a7` 一致；第一阶段基线 `6f0cfdf` 是祖先；`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；`tools/ScultaFoundation01/` 无差异；Stage26～Stage32 对应远程分支 `learning/terrain-foundation-01..07` 的 7 个 SHA 未见变化；工作区未提交项均为既有用户文件（`.workbuddy*`、`experiments/`、`production/`、`*.miora`），未改动。
- **验证脚本**：`scripts/run_validation_checks.mjs`，版本 `sculta02-validation-checks-v2-fix01`，SHA256 `d71711e3f28711eadbb4752761f220d37643f9096a15e6aa1eca8c88bf90efab`（同 18 项检查，强化 quality↔geometry、Blender/three 证据与 GLB 字节数交叉校验，并输出显式状态字段）。
- **运行绑定**：`head_at_run=8d196c4e0a8e87ba99096e40ff692ac89e51d1f8`（验证脚本更新提交）；内容冻结提交 `86ccc0eda5bc83614f4aea25dbc90de00070e198`；执行时间 `2026-12-17T17:55:08.729Z`（本地 2026-12-18 01:55:08 +08:00）；结果 **18/18 PASS，0 FAIL，退出码 0**。
- **独立复跑证据**：同一日志内记录（1）`validate_geometry.py` 经 Blender 4.5.10 重跑退出码 0，6/6 模型、116/116 检查，输出与已提交 `evidence/geometry_checks/geometry_results.json` 忽略路径字段后一致；（2）`verify_three.mjs` 重跑退出码 0，6/6 解析，输出与 `evidence/downstream_import/threejs_import.json` 完全一致；（3）18 次参考运行 9+9 全部 exit 0，45 个输出文件字节与 SHA256 与 `reference_summary.json` 一致。
- **状态边界（未改变）**：36 次 Agent 实验 planned 36 / completed 0 / failed 0 / blocked 36（全部 `BLOCKED`）；Token 字段与节省率全部 `UNAVAILABLE`；18 次引擎参考运行不计入 36 次；6/6 参考模型通过 116/116 几何检查（仅引擎级参考）；Blender 导入 6/6；three.js r160 仅 `GLTFLoader.parse` 6/6，`webgl_render_tested=false`（未做 WebGL 渲染，不得表述为 WebGL 通过）；`SCULTA-GAP-023..035` 共 13 项仍 `OPEN`，第一阶段 GAP 未改。
- **完整日志**：`logs/validation_checks.log`（脚本生成）；`logs/fix01_verification_run.log`（基线命令、校验命令、Blender/three 复跑命令的本地/UTC 时间、完整输出与退出码，总聚合失败命令 0）。