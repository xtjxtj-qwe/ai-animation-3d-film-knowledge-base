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
