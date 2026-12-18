# TASK-SCULTA-03-FOUNDATION-01 — Sculta 0.4.7 几何能力边界与 API 核查

## 任务说明

对 `sculta-3d@0.4.7` 做系统性能力边界研究，建立可追溯、可复核的技术能力矩阵。**本任务只做源码、API、CLI、文档及既有证据研究，不建模、不重跑 Agent、不消耗 Token、不启动正式对照实验。**

- 分支：`tools/sculta-foundation-03`（基线 HEAD `eb53339`，从原分支创建，不修改 main）
- 研究日期：2026-12-18
- 版本固定：`sculta-3d@0.4.7`（本地 `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`）

## 研究范围与结论摘要

覆盖基础几何、曲线曲面、实体建模、参数化约束、拓扑质量、装配多零件、导入导出、CLI/WASM/MCP、材质动画渲染九类（详见 `SCULTA_047_CAPABILITY_MATRIX.md`）。

核心结论：

1. Sculta 0.4.7 是**纯 Rust 多面体内核**的参数化硬表面几何生成器，具备 16+ 图元、布尔、倒角/壳体、阵列、扫掠/放样、严格拓扑不变量与多格式导出。
2. 它是**参数化脚本建模**（变量/表达式/宏/列表推导），**不是**完整 CAD 特征树/约束求解系统。
3. 无骨骼、动画、灯光、场景相机、视频输出；复杂曲面/雕刻与电影级渲染由 Blender 负责；Web 渲染由 Three.js 负责。
4. 多面体能组织独立几何与层级导出，但**不支持装配约束/运动关系**。
5. 证据口径严格：每项能力标注 SUPPORTED/PARTIAL/UNSUPPORTED/UNVERIFIED 与来源；多项边界保持 UNVERIFIED，不编造。

## 目录结构

| 文件 | 作用 |
|---|---|
| `README.md` | 本文件：任务说明、范围、结论摘要 |
| `SCULTA_047_CAPABILITY_MATRIX.md` | 完整能力矩阵（九类，逐项状态/证据/限制/建议）|
| `SCULTA_047_API_REFERENCE.md` | API / Sculta-Pipe 语法 / CLI / MCP 参考（均标来源与版本）|
| `SCULTA_047_LIMITATIONS.md` | 已知限制、部分支持、不支持、无法确认、版本/环境/下游依赖 |
| `NEXT_GEOMETRY_TEST_PLAN.md` | 下一阶段四类候选模型的实际几何验证计划（本任务不执行）|
| `EVIDENCE_INDEX.md` | 证据索引：关键结论 ↔ 文件/源码位置/文档/既有实验 |
| `TASK_REPORT.md` | 执行报告：基线、HEAD、环境、过程、结论、检查、交付清单 |
| `scripts/check_foundation03.mjs` | 文档与引用自动检查（只读）|

## 证据来源等级

- `SRC`：0.4.7 包内源码 / 类型定义 / GBNF / package.json / bin / lib
- `DOC`：0.4.7 官方参考文档 `docs/reference/*`（apis / cli / language-and-formats）
- `LIVE`：本地 0.4.7 CLI 只读命令（`--version`、`--help`、`spec --topic`）
- `FOUND`：Foundation01/02 已保存的实测记录（CAPABILITY_MATRIX / GAP / CONCLUSIONS / QUALITY_RESULTS 等）

官网宣传页与滚动文档不作功能已实现依据；其他版本资料仅补充。

## 停止条件遵守

未归档 TASK-SCULTA-02；未修改 Foundation01/02 历史证据；未启动 Stage33；未修改 main/其他阶段；未重跑 Agent、未消耗 Token、未执行任何建模命令；未申请新权限。遇到只能靠新建模才能确认的能力，一律标 UNVERIFIED。

## 阶段任务归档状态（ARCHIVE-01 登记）

沿用本目录既有 README 阶段索引格式；本表只登记归档元数据，不改写已验收报告中的技术数据。

| 字段 | 内容 |
|---|---|
| 任务编号 | TASK-SCULTA-03-GEOMETRY-01 |
| 任务名称 | 法兰基础几何复现 |
| 状态 | ARCHIVED |
| 阶段 A | 独立验收通过 |
| 阶段 B | 独立验收通过 |
| 最终任务 HEAD | `7fd971db6d7afff08d367627bd2f7e37da8db5ac`（原任务分支 `tools/sculta-foundation-03-flange-01`）|
| 建模引擎 | Sculta 0.4.7 |
| 几何验证 | 17/17 OBSERVED |
| Blender | 4.5.10 导入通过 |
| Three.js | 0.160.0 解析通过 |
| WebGL | NOT_TESTED（未实际渲染）|
| 归档性质 | 技术验收完成后的元数据归档 |

- 技术边界：尺寸结论以 Sculta observation 与 GLB 独立几何观测为依据；Blender 历史 `size_mm` 字段错误已在 `geometry/flange-01/VALIDATION_REPORT.md` 披露，不作为尺寸测量证据；本任务不代表 Sculta 全部几何能力通过。
- 归档依据：`geometry/flange-01/VALIDATION_REPORT.md`、`geometry/flange-01/TASK_REPORT.md`、`geometry/flange-01/EVIDENCE_INDEX.md`。
- 归档提交 SHA 与推送状态见交付报告；本表不写入归档分支提交哈希，避免自指失配。
