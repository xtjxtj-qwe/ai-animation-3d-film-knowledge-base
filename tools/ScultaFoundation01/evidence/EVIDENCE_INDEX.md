# 证据索引（EVIDENCE_INDEX）

- 核验日期：2026-12-17（Asia/Shanghai）
- 测试版本：`sculta-3d@0.4.7`（npm/WASM）；Blender 4.5.10 LTS；three.js r160（`three@0.160.0`）
- 环境：Windows 10 家庭版 19045 x64；Node v22.23.2；npm 10.9.8；无 Rust/Cargo
- 原则：**实测证据与仅文档依据分开**；报告数字均指向下列原始文件或 `validation/` / `logs/`。

## 1. 官方来源（外部，核验日期 2026-12-17）

| 来源 | URL | 用途 |
|---|---|---|
| 官网首页 | https://sculta3d.com/ | 产品定位、功能宣称、格式列表、许可证说明 |
| 官网文档 | https://sculta3d.com/documentation/ | 语言/CLI/检查/格式/MCP/WASM 概览 |
| 官网安装指南 | https://sculta3d.com/installation-guide/ | npm 与原生安装方式、Node/环境说明 |
| 官网下载页 | https://sculta3d.com/download/ | Latest published release v0.4.7（页面标注 checked Dec 16 2026）、平台矩阵、系统要求 |
| GitHub 仓库 | https://github.com/wrong-nebula/sculta | 源码、README、AGENTS.md、SKILL.md；`main` HEAD `bdf85539a2b458ba50e2acd92ec8a15d3bbc048b` |
| GitHub Release v0.4.7 | https://github.com/wrong-nebula/sculta/releases/tag/v0.4.7 | 正式版本与资产列表；tag = commit `72f85d57e766fcaab7cf7d23e638c77cd653566a` |
| 官方语言与格式参考（tag v0.4.7） | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/reference/language-and-formats.md | 坐标/单位/方言/图元/操作/选择器/格式/单位表 |
| 官方 CLI 参考（tag v0.4.7） | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/reference/cli.md | native vs WASM 子命令/选项差异、退出码、lint 码、体积相关 |
| 官方 API 参考（tag v0.4.7） | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/reference/apis.md | MCP 工具/参数/`--root`、JS/WASM API、HTTP server |
| 官方 AI Agent 连接指南（tag v0.4.7） | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/how-to/connect-ai-agents.md | MCP 配置、`--root`、批量 eval/tx/export 建议 |
| 官方 Agent 设置指南（tag v0.4.7） | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/docs/agent-setup.md | 安装检查、MCP 探测、Skill 安装建议 |
| 官方 Skill（tag v0.4.7） | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/SKILL.md | 官方语言速查、模板、常见错误 |
| 官方 Cargo.toml（tag v0.4.7） | https://raw.githubusercontent.com/wrong-nebula/sculta/v0.4.7/Cargo.toml | workspace version 0.4.7、edition 2021、rust-version 1.82、license GPL-3.0-or-later |
| npm 元数据 | `npm view sculta-3d --json`（registry.npmmirror.com） | 版本、dist-tags、发布时间、license、engines、包大小、maintainer |

## 2. 版本 / 环境 / 安装证据

| 证据文件 | 内容 | 证明 / 用途 | 类型 |
|---|---|---|---|
| `evidence/raw/spec_core.txt` | 本地 `sculta spec` 13 行核心规格 | v0.4.7 语言核心语法/图元/操作/选择器/主题列表 | 实测原始输出 |
| `evidence/raw/spec_deform.txt` / `spec_curves.txt` / `spec_uv.txt` / `spec_remesh.txt` / `spec_scene.txt` | 本地 `spec --topic` 输出 | 高级主题能力边界（文档由本地 CLI 吐出） | 实测原始输出 |
| `evidence/raw/spec_pipe.gbnf` | 本地 `spec --gbnf` 48 行 GBNF | 存在约束解码语法（未实测解码） | 实测原始输出 |
| `evidence/raw/blender_capability_probe.json` | Blender 4.5.10 API 探针 | 图元操作符、修改器类型、导出操作符、渲染引擎、Boolean+Bevel 最小操作、材质节点、Camera/Light/Armature/Action 存在性 | 实测 |
| `logs/blender_capability_probe.log` | 上述 Blender 运行日志 | 可复现 | 实测日志 |
| `logs/capability_smoke.log` | 36 项能力冒烟文本结果 | 36/36 PASS 摘要 | 实测日志 |
| `validation/capability_smoke.json` | 每项能力：status、ok、wall_ms、engine_ms、verts/faces/watertight/NM/B/genus/volume/size/components | Sculta 图元/操作/查询逐项水密验证（16 图元 + 18 操作 + 2 查询） | 实测结构化结果 |

## 3. CLI 建模 / 导出 / 负向测试证据

| 证据文件 | 内容 | 证明 | 类型 |
|---|---|---|---|
| `models/cube.sculta` + `evidence/raw/eval_cube.json` | 2×2×2 方块严格求值 | V=8 F=6 WT=ok NM=0 B=0 g=0 vol=8 size=[2,2,2]，elapsed_ms=24.87 | 实测 |
| `models/holed_plate.sculta` + `evidence/raw/eval_holed_plate.json` | 40×40×10 mm 板 + 5 通孔 | V=328 F=672 WT=ok NM=0 B=0 g=5 vol=14095.918 size=[40,40,10]；section loops=6；lint clean；elapsed=97.3ms | 实测 |
| `models/flanged_bush.sculta` + `evidence/raw/eval_flanged_bush.json` | 40×40×30 mm 法兰套筒（`_` 辅助体 + `--scene`） | V=384 F=668 WT=ok NM=0 B=0 g=0 vol≈18829.052 size=[40,40,30]；lint clean；elapsed=193.17ms | 实测 |
| `evidence/raw/eval_flanged_bush_v1_warn.json` + `models/flanged_bush_v1_warn.glb` | 初版辅助体未加 `_`、未 `--scene` 的反例 | 记录 3 个 parts 与“仅导出最后部件”警告的真实行为 | 实测（反例保留） |
| `models/negative_empty_cut.sculta` + `evidence/raw/negative_empty_cut.txt` | 等大方块互切负向用例 | strict 退出码 3、自动回滚、错误信息、未写输出文件 | 实测 |
| `evidence/raw/export_container_verification.json` | 解析 GLB/STL/STEP/PNG/SVG 容器 | GLB glTF2.0 / generator 0.4.7 / 节点与三角数；STL binary + 三角数 + 退化 0 + 包围盒；STEP AP214 + solid/face 计数；PNG 512×512；SVG 根 | 实测 |
| `logs/blender_glb_import.log` + `evidence/raw/blender_glb_import.json` | Blender 4.5.10 导入 3 个 GLB | 对象数/名称、尺寸（m）、材质、原始 vs 焊接后边界/非流形边、焊接后体积 | 实测 |
| `evidence/raw/three_glb_import.json` | three.js r160 `GLTFLoader.parse` 3 个 GLB | 解析成功、网格名、三角数、Y-up 尺寸、材质参数、动画/相机=0 | 实测 |
| `evidence/raw/blend_export_probe.txt` + `models/cube.blend` + `logs/` 外命令行记录（本文件 §6） | `.blend` bridge 导出 | `BLENDER_BIN` 下导出 cube.blend 377,720 B；Blender 重开对象 `cube` MESH 尺寸 [2,2,2] | 实测（最小探针） |
| `models/holed_plate.obj` / `models/holed_plate.3mf` | OBJ / 3MF 实体文件 | OBJ v=328 f=672；3MF zip 内 3D/3dmodel.model，<vertex>=328 <triangle>=672 unit=millimeter（统计命令与结果记录于 `INSTALLATION_AND_ENVIRONMENT.md` §5） | 实测 |
| `validation/bracket_template_probe.json` + `evidence/raw/bracket_bevel_probe.txt` | 参数化 L 形支架模板（成功）与两种 bevel 选择器边界（警告 / 报错） | 模板 exit=0 WT=ok size=[60,40,36]；bevel(all) 回退警告；bevel(vertical) 折叠错误 exit 1 | 实测 |

> OBJ/3MF 的具体统计命令与结果记录于 `INSTALLATION_AND_ENVIRONMENT.md` §5；文件本身可直接用任意文本/zip 工具复核。

## 4. MCP 验证证据

| 证据文件 | 内容 | 证明 | 类型 |
|---|---|---|---|
| `scripts/mcp_probe.mjs` | 最小 stdio JSON-RPC 客户端 | 可复现：spawn `sculta-mcp.mjs --root mcp_workspace`，执行 initialize/tools/list/eval/inspect/tx/export/越界测试 | 实测脚本 |
| `evidence/raw/mcp_tools_list.json` | `tools/list` 完整响应（5,300 B） | 暴露且仅暴露 `eval`、`inspect`、`tx`、`export` 及 inputSchema | 实测原始输出 |
| `evidence/raw/mcp_session.jsonl` | 完整收发 JSON-RPC transcript | 可逐条复核请求/响应、错误消息、isError | 实测原始记录 |
| `evidence/raw/mcp_probe_summary.json` | 分步响应对象 | 每步 isError 与返回文本（含 exit 语义等） | 实测结构化结果 |
| `mcp_workspace/mcp_plate.glb`、`mcp_plate.png`、`mcp_export.glb`、`mcp_export.step`、`mcp_view.png` | MCP 实际产出物 | 非空、可解析；GLB 21,012 / 21,248 B，STEP 14,530 B，PNG 25,078 B | 实测产物 |
| `evidence/raw/mcp_export_verification.json` | MCP 导出容器解析 | mcp_plate.glb / mcp_export.glb glTF2.0 三角 672；STEP 1 solid/11 faces | 实测 |
| `evidence/raw/blender_mcp_import.json` + `logs/blender_mcp_import.log` | Blender 导入 MCP GLB | 对象 `plate`，尺寸 0.04×0.04×0.008 m，材质 steel，焊接后 0 NM/0 B | 实测 |

## 5. 文档 / 校验 / 保护检查证据（由 `scripts/run_validation_checks.mjs` 生成）

| 文件 | 内容 | 说明 |
|---|---|---|
| `validation/validation_report.json` | 自动化检查逐项结果（必需文件、路径、保护、GAP、链接、占位符、Git 范围） | 实测生成 |
| `logs/validation_checks.log` | 上述检查文本摘要 | 实测日志 |
| `validation/benchmark_results.json` | **本阶段不创建/不存在** | 表示未开展正式双引擎实验、无实测 Token 数据 |

## 6. 一次性命令记录（本文件补充，因 `*.log` 被根 `.gitignore` 忽略需强制跟踪）

- 本阶段 `logs/*.log` 为验收证据，提交时用 `git add -f`（根 `.gitignore` 忽略 `*.log`；本次不改根 `.gitignore` 以遵守保护范围）。
- `.blend` 重开验证输出：`BLEND_OBJECTS [('cube', 'MESH', [2.0, 2.0, 2.0])]`。
- WASM 体积实测：`wasm_raw=1702671 wasm_gzip=705365`；MCP tools/list JSON `5300` bytes。
- 负向测试输出：`exit=3`、`ERR: line 3: invariant violation on 'a': empty result … (auto-rolled back)`、`stray_file_exists=False`。
- 开发遗留占位符检查（三种常见未完成标记）与 Markdown 相对链接检查由 `scripts/run_validation_checks.mjs` 自动执行。

## 7. 证据缺口（与 GAP 对应）

- 未测 native Rust 二进制与 `sculta inspect <mesh>`：SCULTA-GAP-001/002。
- 未用独立 CAD 内核验证 STEP：SCULTA-GAP-005。
- 未做真实 Token / 三对象双引擎实验：SCULTA-GAP-008/022。
- 未测浏览器 WebGL 渲染/贴图/动画/多部件层级：SCULTA-GAP-006/014/018。
- 未测 Linux/macOS/ARM：SCULTA-GAP-010。