# TASK-SCULTA-01 · Sculta 3D 建模引擎专项研究与 Agent 工作流验证

- 任务类型：R0 工具专项研究 + 最小环境验证（独立工具支线，不属于地形课程，不并入 Stage32/Stage33）
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`tools/sculta-foundation-01`（从 `main` = `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 创建；不修改 `main`）
- 目录：`tools/ScultaFoundation01/`（所有新增成果均在此目录）
- 核验日期：2026-12-17（Asia/Shanghai）
- 测试版本：**`sculta-3d@0.4.7`**（npm / WASM，精确固定）；Blender 4.5.10 LTS；three.js r160（`three@0.160.0`）
- 状态：**开发/研究完成，等待独立审核**。未启动 TASK-SCULTA-02，未启动任何正式三对象双引擎建模，未安装 Sculta 到全局或任何 Agent MCP 配置，未启动 Stage33，未做专项归档。

> 本次交付的结论边界：官方资料、版本、许可证已核验；环境有真实检测证据；CLI 最小建模/六种格式导出/Blender 与 three.js 导入/MCP 受限目录闭环均实测；Token 节省**没有实测数据**，只交付可复现实验协议；Sculta **不是** Blender 的全面替代品。
> 提交 SHA 与最终 HEAD 由交付报告记录；按经验约定不在本文档内自引用（内容冻结提交与文档收尾提交的真实 SHA 见最终交付说明）。

## 1. 交付文档索引

| 文档 | 内容 |
|---|---|
| [SCULTA_OVERVIEW.md](SCULTA_OVERVIEW.md) | Sculta 是什么、官方资料与版本交叉核验、运行时形态、语言能力、能/不能做什么、对五个研究问题的回答 |
| [INSTALLATION_AND_ENVIRONMENT.md](INSTALLATION_AND_ENVIRONMENT.md) | 实际环境检测、版本要求、项目本地隔离安装步骤、CLI/MCP 实测命令与结果、导出格式与 Blender/three.js 导入细节 |
| [CAPABILITY_MATRIX.md](CAPABILITY_MATRIX.md) | Sculta vs Blender Python 16 项能力矩阵（原生/部分/需额外工具/不支持/尚未验证 + 证据等级） |
| [TOKEN_BENCHMARK_PLAN.md](TOKEN_BENCHMARK_PLAN.md) | 冷启动 vs Skill 预装 × Sculta vs Blender Python 的对照实验协议、三对象统一规格与验收、指标与节省率公式、记录模板 |
| [WORKFLOW_DESIGN.md](WORKFLOW_DESIGN.md) | Agent 建模工作流：CLI/MCP、脚本规范、自检门禁、常见错误修复、Blender/three.js 交接 |
| [LICENSE_AND_RISK.md](LICENSE_AND_RISK.md) | GPL-3.0-or-later 许可证分析（非法律意见）、12 项风险登记与缓解措施 |
| [GAP.md](GAP.md) | 独立 `SCULTA-GAP-001`～`SCULTA-GAP-022`，全部 OPEN |
| [evidence/EVIDENCE_INDEX.md](evidence/EVIDENCE_INDEX.md) | 全部实测证据与官方来源索引（实测 / 仅文档分离） |
| [knowledge/SCULTA_AGENT_SKILL_DRAFT.md](knowledge/SCULTA_AGENT_SKILL_DRAFT.md) | 可供下一阶段 Agent 使用的 Sculta Skill 草稿（**未安装**） |

## 2. 支撑资产

| 路径 | 内容 |
|---|---|
| `models/` | 建模脚本（`cube.sculta`, `holed_plate.sculta`, `flanged_bush.sculta`, `negative_empty_cut.sculta`）、导出产物（GLB/STL/STEP/OBJ/3MF/PNG/SVG/`.blend` 探针）、保留的反例 `flanged_bush_v1_warn.glb` |
| `scripts/` | `run_capability_smoke.mjs`（36 项能力冒烟）、`verify_exports.mjs`（容器解析）、`verify_blender_glb.py`（Blender 导入+焊接拓扑）、`verify_three_glb.mjs`（three.js r160 解析）、`mcp_probe.mjs`（MCP 受限目录闭环）、`probe_blender_capabilities.py`（Blender 能力探针）、`run_validation_checks.mjs`（文档/路径/保护检查） |
| `evidence/raw/` | 原始 CLI JSON、spec 输出、GLB/STL/STEP 容器验证、Blender/three.js 导入 JSON、MCP tools/list 与完整会话记录、负向测试输出 |
| `mcp_workspace/` | MCP 在 `--root` 内生成并通过二次验证的 `mcp_plate.glb/.png`、`mcp_export.glb/.step`、`mcp_view.png` |
| `validation/` | `capability_smoke.json`、`bracket_template_probe.json`、`validation_report.json`（自动化检查结果；**无** `benchmark_results.json`） |
| `logs/` | 运行日志（根 `.gitignore` 忽略 `*.log`，按项目对验收日志的惯例用强制添加入库；不改根 `.gitignore`） |
| `.sculta-env/` | 本地隔离安装目录（`sculta-3d@0.4.7` + `three@0.160.0`），自带 `.gitignore` 忽略全部，不入库；不全局安装 |

## 3. 关键结论摘要

1. **版本一致**：GitHub 最新正式 Release / tag `v0.4.7`（commit `72f85d57e766fcaab7cf7d23e638c77cd653566a`，2026-12-14）、npm `sculta-3d@0.4.7`、官网下载页 `v0.4.7`、本地 CLI `sculta 0.4.7` 与 GLB `generator = sculta-core 0.4.7` 全部一致。GitHub `main`（`bdf8553…`）仅领先 tag 一个文档提交；官方文档间存在 WASM 体积（~0.8 MB vs 实测 raw 1.70 MB / gzip 0.71 MB）与 MCP token 预算（900 / 721 / <800）口径差异，已记录 GAP，不阻塞测试。
2. **环境**：Windows 10 家庭版 19045 x64；Node v22.23.2；npm 10.9.8；**无 Rust/Cargo**（原生编译未测）；Blender 4.5.10 LTS 可用；three.js 本地装 r160；G 盘空闲约 15 GB。采用项目本地 `.sculta-env` 安装 `sculta-3d@0.4.7`，未全局安装、未改任何 Agent MCP 配置。
3. **CLI 实测**：`sculta 0.4.7 (WASM)` 正常启动；`spec`/`--gbnf`/5 个 topic 正常；3 个模型严格求值成功（cube 体积 8、2×2×2；40×40×10 mm 五孔板 V=328/F=672/genus=5/vol=14095.918 mm³；40×40×30 mm 法兰套筒 V=384/F=668/vol≈18829.052 mm³）；全部导出 GLB/STL/STEP/OBJ/3MF/PNG/SVG 非空可解析；`.blend` 经 `BLENDER_BIN` bridge 导出 cube 并可被 Blender 重开。strict 负向用例（切空）退出码 3、未写文件。36/36 能力冒烟通过。
4. **下游导入**：Blender 4.5.10 导入 3 个 GLB，对象数/名称/材质正确；`units("mm")` 的 40 mm 在 Blender/three.js 中为 **0.04 m**（GLB 以米导出）；glTF 法线拆分导致 Blender 原始 bmesh 边界边 >0，`remove_doubles(1e-6)` 后全部为 **0 非流形/0 边界边**，体积一致。three.js r160 `GLTFLoader.parse` 解析成功，Y-up 尺寸与材质因子正确、无动画无相机（未做浏览器 WebGL 渲染）。
5. **MCP 实测**：`tools/list` 暴露 4 个工具 `eval/inspect/tx/export`；在 `--root tools/ScultaFoundation01/mcp_workspace` 下完成“建模 → inspect lint clean → 故意失败自动回滚 → tx rollback 恢复 → 导出 GLB/STEP/PNG”，对 `../escape_probe.glb`、绝对外部路径与越界 `load("../../models/cube.glb")` 全部拒绝且未落盘。npm/WASM CLI **无 `inspect <mesh>` 子命令**（native-only）。
6. **能力边界**：Sculta 原生支持参数化图元/布尔/倒角/壳体/螺纹/阵列/齿轮/严格拓扑检查与多格式导出；复杂曲面仅部分支持；**不支持**骨骼绑定、动画、灯光、摄影机对象，渲染仅为 CPU 预览 PNG/SVG。Blender Python 在绑定/动画/灯光/相机/渲染/材质贴图/自由曲面方面原生覆盖。**不能把 Sculta 当作 Blender 全面替代品。**
7. **Token**：**没有实测节省比例**。`TOKEN_BENCHMARK_PLAN.md` 仅定义 2 引擎 × 2 模式（Cold / Skill）× 3 对象 × 3 重复的协议、统一任务文本、验收值与完整流程指标，供 TASK-SCULTA-02 执行；官方 3.49× 等宣传数字未复现、未引用为结论。
8. **许可证**：GPL-3.0-or-later（npm/Cargo/包内 LICENSE 一致）；内部隔离研究风险低；对外分发/打包 WASM/商业集成前需法务审查，生成模型输出条款也未被默认视为“无限制”。

## 4. 自动化检查与复现

```powershell
# 在 tools/ScultaFoundation01 目录下（先确保 .sculta-env 已安装）
node scripts/run_validation_checks.mjs        # 文档/证据/链接/GAP/路径/保护检查
node scripts/verify_exports.mjs "$PWD\models" "$PWD\evidence\raw\export_container_verification.json"
node scripts/verify_three_glb.mjs "$PWD\models" "$PWD\evidence\raw\three_glb_import.json"
node scripts/mcp_probe.mjs "$PWD\evidence\raw"
node scripts/run_capability_smoke.mjs "$PWD\validation\capability_smoke.json"
# Blender（路径按本机安装）
& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' -b --factory-startup --python scripts/verify_blender_glb.py -- "$PWD\models" "$PWD\evidence\raw\blender_glb_import.json"
```

- 最近一次自动检查结果见 `validation/validation_report.json` 与 `logs/validation_checks.log`（本阶段提交后运行；要求全部 PASS）。
- 未完成项/阻塞：原生 Rust 二进制与 `sculta inspect <mesh>` 未测（无 Rust）；STEP 未用 OCCT/FreeCAD 回读；浏览器 WebGL/贴图/动画/多部件层级未测；Linux/macOS/ARM 未测；正式三对象双引擎 Token 实验未开展。全部见 [GAP.md](GAP.md)。

## 5. 停止条件确认

- [x] 官方资料、版本、许可证核验完成（差异已记录）
- [x] 环境信息有真实检测证据
- [x] CLI 最小建模与多格式导出验证完成
- [x] MCP 配置方案核对 + `--root` 最小闭环实测
- [x] Sculta / Blender 能力矩阵完整
- [x] Token 对照实验协议可复现（无编造节省率）
- [x] 三个测试对象有统一任务规格与验收标准
- [x] Skill Draft 可供下一阶段 Agent 使用（未安装）
- [x] 研究结论有证据索引；GAP 与真实性边界清楚
- [x] 文档检查、路径检查、保护检查自动化通过
- [x] 所有交付提交并推送至 `tools/sculta-foundation-01`
- [x] **未**启动三个正式对象建模、**未**接入生产 Agent、**未**启动 Stage33、**未**执行专项归档；等待独立审核