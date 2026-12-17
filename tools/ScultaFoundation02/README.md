# TASK-SCULTA-02：Sculta 与 Blender 双引擎建模及 Agent Token 实测对照

- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`tools/sculta-foundation-02`（从第一阶段验收基线 `6f0cfdf88e8432bd561bb62571f0415e736bce58` 创建）
- 研究目录：`tools/ScultaFoundation02/`
- 状态日期：2026-12-18
- 阶段定位：R1 实验验证（**非生产工具链接入、非归档、不启动 TASK-SCULTA-03**）

## 1. 当前完成状态（先看结论）

| 任务项 | 状态 | 说明 |
|---|---|---|
| 冻结环境/版本/Skill | 完成 | Sculta 0.4.7、Blender 4.5.10 LTS、three.js r160、Node 22.23.2；Skill SHA256 记入 manifest 与 `skills/SKILL_MANIFEST.json` |
| 三个对象统一规格与任务书 | 完成 | `MODEL_SPECIFICATIONS.md` |
| 双引擎可运行参考模型 | 完成（引擎级参考） | Sculta 3 个 `.sculta` + GLB/STEP/STL；Blender 3 个脚本 + GLB/STL；**不是 Agent 冷启动/预装 Skill 结果** |
| 18 次引擎级参考运行 | 完成 | 3 对象 × 2 引擎 × 3 重复，全部 exit 0；独立目录 `evidence/raw/reference_engine_runs/` |
| 几何/拓扑统一验证 | 完成 | 6/6 参考模型通过，116/116 检查；`validation/quality_results.json` |
| Blender 重导入 | 完成 | 6/6 通过（焊接 1e-6 m 后拓扑 0 异常） |
| Three.js GLTFLoader 解析 | 完成（仅解析） | 6/6 解析成功；`webgl_render_tested=false` |
| **36 次 Agent 实验** | **BLOCKED（0/36 完成）** | 当前环境为单一 MainAgent 会话，无法创建 36 个隔离会话；且无法获取平台真实 Token usage |
| **Token 节省率/Agent 指标** | **UNAVAILABLE** | 未估算、未编造；`validation/token_analysis_summary.json` 为 `INSUFFICIENT_DATA_ALL_UNAVAILABLE` |
| 文档/校验/保护/推送 | 完成（见最终交付记录） | 自动化校验输出 `validation/validation_report.json` 与 `logs/validation_checks.log` |

## 2. 核心实测结果（仅引擎级参考模型）

### 2.1 几何质量与下游

- **6/6 参考 GLB 通过 116/116 自动检查**：每模型项数 flange 17、gearshaft 23、bearing_housing 18（`validation/quality_results.json`）。
- **拓扑**：两引擎所有参考零件焊接 1e-6 m 后边界边 0、非流形 0、退化面 0、非相邻自相交 0；法兰/轴承座单一连通分量；齿轮轴 3 个独立部件。
- **尺寸**：法兰 100×100×12、中心孔 Ø30、6×Ø10 分布圆 Ø72（角度误差 0.0001°）、1 mm 外缘倒角；齿轮轴总长 120、齿数 30、齿顶 R=32.0001、齿根 R≈27.5、挡圈 Ø30/Ø15/厚 4；轴承座 100×60×65、Ø42 大孔贯通、4×Ø10、加强筋与主体连接、1 mm 倒角。
- **体积**：法兰相对独立解析参考（79798.548 mm³）Sculta -0.0196%、Blender -0.0615%；轴承座两引擎 118356.523 vs 118356.526 mm³；齿轮因齿廓采样差异体积差约 0.97%（尺寸合格，见 `SCULTA-GAP-027`）。
- **下游**：Blender 4.5.10 导入 6/6；three.js r160 `GLTFLoader.parse` 6/6；多部件均识别为 3 网格。**未做浏览器 WebGL 渲染**。
- **语义差异**：Sculta 多部件 GLB 节点原点烘焙世界坐标(0,0,0)，Blender 保留对象原点（0.012/0.058 m）；同参数材质解析色 Sculta `#8cadd9` vs Blender `#c4d7ed`；GLB 米单位、Y-up；导入检查前需焊接。详见 `ENGINE_COMPARISON.md` §6 与 `GAP.md`。

### 2.2 引擎级参考墙钟（不是 Token / 不是 Agent 时间）

| 对象 | Sculta 均值 (ms) | Blender 均值 (ms) | Sculta/Blender |
|---|---:|---:|---:|
| flange | 676.33 | 3963.50 | 0.171 |
| gearshaft | 637.88 | 3038.10 | 0.210 |
| bearing_housing | 522.24 | 3823.21 | 0.137 |

### 2.3 Token 实测结论边界

- **36 次 Agent 实验（2 引擎 × 2 模式 × 3 对象 × 3 重复）全部 BLOCKED**，已完成 0、失败 0、阻塞 36；所有输入/输出/总/缓存/工具 Token 字段为 `UNAVAILABLE`。
- 因此：**不能回答**“Sculta 冷启动是否省 Token”“预装 Skill 是否体现优势”“实际节省率多少”“Agent 修复轮数”；不得引用官方宣传数字代替实测。
- 节省率公式固定为：`(Blender Python 总 Token - Sculta 总 Token) / Blender Python 总 Token × 100%`，冷启动与 Skill Prepared 分开报告；当前未代入任何数值。

## 3. 关键判断

- **Sculta 0.4.7**：适合参数化硬表面几何（孔阵列/布尔/倒角/轴/齿轮/多部件）与严格拓扑/水密检查、快速几何导出。
- **Blender 4.5.10 Python**：不可替代的动画/骨骼/复杂曲面/材质节点/灯光/摄影机/渲染与完整场景流程。
- **混合流程**：Sculta 生成并严格校验参数化硬表面部件 → Blender 导入装配/重设 pivot/材质视觉校准/动画渲染（交接规则见 `ENGINE_COMPARISON.md` §4、§6）。
- **不宣布正式纳入工具链，不安装 Skill 到生产 Agent**：等待独立审核及后续真实 Agent 实验。

## 4. 目录导航

```text
tools/ScultaFoundation02/
├── README.md                         # 本文件
├── EXPERIMENT_PROTOCOL.md            # 冻结实验协议
├── MODEL_SPECIFICATIONS.md           # 三对象规格、验收、统一任务书
├── TOKEN_RESULTS.md                  # Token 实测结果状态（全 UNAVAILABLE）与恢复计划
├── QUALITY_RESULTS.md                # 参考模型几何/拓扑/下游结果
├── ENGINE_COMPARISON.md              # 能力矩阵摘要、任务选择规则、导出建议、双引擎提示模板
├── CONCLUSIONS.md                    # 对最终 10 个问题的证据回答
├── GAP.md                            # SCULTA-GAP-023～035（第一阶段 001～022 未改）
├── LICENSE_AND_RISK.md               # GPL-3.0-or-later 与本阶段风险登记
├── skills/                           # BLENDER_AGENT_SKILL_DRAFT.md + SKILL_MANIFEST.json（未安装）
├── models/sculta/                    # 3 个 .sculta + GLB/STEP/STL
├── models/blender/                   # bl_common.py + 3 个对象脚本 + GLB/STL
├── scripts/                          # 参考批运行、几何验证、下游验证、Token 分析、自动校验
├── evidence/
│   ├── EVIDENCE_INDEX.md             # 证据索引与结论映射
│   ├── raw/reference_engine_runs/    # 18 次参考运行原始目录 + reference_summary.json
│   ├── geometry_checks/              # geometry_results.json
│   ├── downstream_import/            # threejs_import.json + blender_import.json
│   ├── agent_runs/README.md          # 36 次 Agent 运行阻塞说明（无原始运行）
│   └── token_usage/README.md         # Token usage 阻塞说明（无真实数据）
├── validation/                       # manifest / benchmark / quality / downstream / token / 自动校验报告
└── logs/                             # 自动校验日志
```

## 5. 复现与校验

在 `tools/ScultaFoundation02/` 下执行（详见 `evidence/EVIDENCE_INDEX.md` §6）：

```powershell
node scripts/downstream_validation/summarize_downstream.mjs
node scripts/token_analysis/build_validation_data.mjs
node scripts/token_analysis/analyze_tokens.mjs
node scripts/run_validation_checks.mjs
```

- 校验范围：必要文件/文档存在、JSON 可读、manifest 36 条与 matrix 一致、冻结哈希一致、参考模型输出非空、无编造 Token/节省率、保护路径未改、GAP 编号从 023 起且第一阶段 001～022 仍存在。
- 结果写入 `validation/validation_report.json` 与 `logs/validation_checks.log`。

## 6. 保护与停止

- 未修改 `main`、第一阶段 `tools/ScultaFoundation01/`（只读引用）、Stage26～Stage32 课程/归档、TERR/ARCH/BRIDGE 及第一阶段 GAP。
- 未启动或创建 Stage33；未启动 TASK-SCULTA-03；未归档 TASK-SCULTA-02；未接入生产 Agent；未修改任何 Agent MCP/默认配置；未全局安装 Sculta。
- 剩余 36 次 Agent 实验见 `TOKEN_RESULTS.md` §4 与 `GAP.md` `SCULTA-GAP-023`～`026`，等待独立审核及具备独立会话与真实 usage 的运行平台。