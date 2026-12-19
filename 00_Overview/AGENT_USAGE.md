# Agent 知识使用规范（V1.1）

> 知识库不是让 Agent 机械照抄规则，而是让 Agent 具备专业判断能力。先理解创作目的，再选择规则与技术路线。

## 1. 十步工作流

1. **识别任务**：项目类型（短片/广告/交互/教学）、目标视觉风格、交付规格。
2. **判断领域**：从 `INDEX.md` 领域表选 1-4 个相关领域；不确定时查 `ALIASES.md`。
3. **检索知识**：按 ID 读条目；优先 `PRODUCTION` → `LIMITED_PRODUCTION` → `VERIFIED` → `REVIEWED`。
4. **边界检查**：`LIMITED_PRODUCTION` 必须读 `verification_scope`，超出范围即降级为参考。
5. **选技术路线**：查 `TECH_BASELINE.md`；Blender/Three.js/Remotion/GSAP 按适用性选择，不逢新必用。
6. **出方案**：制作前写「视觉方案 + 技术方案」：风格目标、镜头表、beat 表、工具、参数假设。
7. **执行中调用规范**：每个阶段开始前重读对应条目的「Agent 执行规范」，不是开始时就读完忘掉。
8. **自动检查**：交付前复制 `QC_PROFILES/TC-001.json` 为项目 Profile 并改参数，运行 `node artifacts/TC-001/src/validate_qc.mjs --project <id>`；通用规则在 `QC_THRESHOLDS.json`，项目数值/路径/主体/黑场只在 Profile。HARD_CONSTRAINT 失败即停，非硬性失败产生 `REVIEW` 并写偏离理由；`SKIPPED` 表示规则未启用，不计为通过。
9. **人工视觉检查**：执行 QC-001 五遍审片与 VALIDATION_MATRIX 的 LEVEL 4 艺术问题。
10. **沉淀失败**：问题写 Failure Case；验证通过的经验才写新条目并标注证据等级。

## 2. 规则类别的使用方式

| 类别 | Agent 行为 | 偏离条件 |
|------|-------------|----------|
| HARD_CONSTRAINT | 必须遵守，脚本阻断 | 仅项目规格明确声明豁免，且留证据 |
| PROFESSIONAL_PRINCIPLE | 默认遵守；失败记为 REVIEW | 可因创作目的偏离，但必须在方案写明理由 |
| PROJECT_PARAMETER | 按项目 Profile 配置；失败记为 REVIEW | 换项目必须重设，不得继承 |
| SKIPPED（状态，非类别） | 规则未启用，不计 PASS 也不阻断 | 例如未要求确定性渲染、项目无音轨 |

禁止行为：把 `PROJECT_PARAMETER` 说成「行业标准」；把 `LIMITED_PRODUCTION` 说成「已完整验证」；把代码运行成功说成「视觉合格」。

## 3. 状态与证据判断

- 先看 `status`，再看 `evidence_level`，最后看 `verification_scope`。
- `REVIEWED/E1` 只能作为制作参考，不能直接作为最终验收依据。
- `VERIFIED/E2` 可用于技术选型，但不代表适合当前项目。
- `LIMITED_PRODUCTION/E3` 只能在声明范围内作为规范，范围外须重新验证。
- `PRODUCTION/E4` 也需确认适用工具与场景是否匹配。

## 4. 专业判断清单

在生成任何制作方案前回答：

- 这条规则解决什么视觉/叙事问题？
- 当前项目是否有例外条件（风格、媒介、时长、设备）？
- 参数是项目设定还是专业原则？
- 哪个检查项能证明它有效？自动还是人工？
- 如果违背规则，能否说清理由并承担视觉后果？

## 5. 失败沉淀格式

使用 `10_Failure_Cases` 模板：

```
现象 → 根因 → 修正 → 验证 → 防复发规则
```

未验证的修正只能写 DRAFT；重复出现两次以上且修复有效才可升 VERIFIED。

## 6. 与其他文件的关系

- `STATUS_SYSTEM.md`：状态与证据等级定义。
- `METADATA_SCHEMA.md`：条目字段规范。
- `QC_THRESHOLDS.json`：通用机器检查规则（逻辑与类别）。
- `QC_PROFILES/{project_id}.json`：项目参数与项目专用检查；调用关系见 `QC_THRESHOLDS.json` 的 `architecture` 字段。
- `VALIDATION_MATRIX.md`：分级验证任务。
- `TECH_BASELINE.md`：版本与升级触发条件。

## 7. Stage33 / ERO-05 冰川教学模型的特殊边界

- 实验目录 `experiments/TerrainFoundation08/`；阶段性质为 **P2_TEACHING_APPROXIMATION**。先读 `README.md`、`STAGE33_DATA_CONTRACT.md`，再读 `STAGE33_VISUALIZATION_DATA_CONTRACT.md`、`STAGE33_M6_VISUALIZATION.md`、`STAGE33_FIX01_REPORT.md`、`STAGE33_FIX02_REPORT.md`、`STAGE33_FIX03_REPORT.md`、`STAGE33_FIX04_REPORT.md` 与 `STAGE33_FIX05_REPORT.md`。
- 四账本必须分离：冰体运动、基岩侵蚀、碎屑搬运、冰碛/沉积概念账。**冰面下降 ≠ 基岩侵蚀**；SMB 负值是消融，不等于侵蚀。
- V12 拆分口径：原始 V12 占位 NOT_RUN；`V12-BUELER-1D` 可 PASS，`V12-CISM` NOT_RUN。禁止把 Bueler 子项 PASS 写成原始 V12 整体 PASS，或写成真实冰川物理验证。
- M6 动态可视化必须使用真实 `solver.history` 数据；插值帧必须标记 `interpolated=true`；每帧 `channel_sources` 必须保留来源，缺失诊断不得静默补零；模块关闭时零值只能来自显式契约并标记 `contract-zero:*`；垂直夸张与侵蚀/沉积柱归一化只作显示，不得覆盖原始数值。
- 13 通道身份、逐通道 `allowed_source_policies` 与 cell/face/scalar/categories 布局契约以 `visualization/schema/CHANNEL_IDENTITY.json` 为唯一事实源；新增/改名通道必须同步 Schema 语义约束与 JS/Python 两端校验，不得维护第二份策略或硬编码通道布局分类。`V_ice` 为 Schema 独立字段，不并入 13 通道身份表。插值帧来源必须为 `interpolated:display-only`。
- 载荷级六项时间元数据必须存在、有限并与逐帧时间/索引一致；`bool` 不得充当整数、浮点或物理量。整数字段（grid.n、frame_count、frame_index、source_step 等）须按 JS 有限 Number 语义校验，拒超大整数但不引入 2^53 安全整数限制。畸形通道名、帧/网格/模块/时间配置与末帧结构必须返回结构化错误，不得抛未处理异常；文件读取/JSON 解码错误标为输入错误，不冒充物理校验通过。
- Blender 当前只提供数据导入接口；FIX-01 修复基底前后排/冰体四排逐帧更新与逐帧时间元数据，FIX-02 补齐 Python 全通道有限数值与来源/时间校验，FIX-03 加固异常安全、逐通道来源策略与时间元数据，FIX-04 对齐 Python/Schema 规则、修复超大整数异常并统一通道布局唯一源，FIX-05 对齐 Python `_check_int()` 与 JS 有限 Number 整数语义（拒超大整数，不引入 2^53 限制），但 Blender 本体未安装，实际导入状态 NOT_RUN。帧步进 MP4 是真实帧合成，不是实时录屏或正式成片。
- 全量回归 `node tests/run_all.mjs`；M6 专项 `node tests/m6_visualization.mjs`；Blender 静态/数据测试 `node tests/blender_static.mjs`；双端一致性 `node tests/m6_dual_validation.mjs`；浏览器烟测 `node tests/m6_viewer_smoke.mjs`。均为技术一致性证据，不能替代 QC-001 五遍审片或 `PHYSICS_VALIDATED`。
- `TASK-STAGE33-04` 整体最终验收准备：`STAGE33_FINAL_ACCEPTANCE_MATRIX.md`（矩阵按研究设计/M1–M5/V1–V12/M6 契约/双端/viewer/Blender/测试/文档/GAP/真实性/保护 12 部分，严格区分代码存在、静态检查、自动化测试、独立数值验证、实际软件环境验证、真实数据验证六层证据，不得互相替代）；`STAGE33_FINAL_OPEN_ITEMS.md` 按 BLOCKER/NON_BLOCKING/FUTURE_LEARNING 分类，Cycles 深入学习归 FUTURE_LEARNING 不强制安装；`STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md` 给出三选一建议（`READY_WITH_DISCLOSED_LIMITATIONS`），属验收准备而非通过报告。**Stage33 已于 2026-12-19 由 TASK-STAGE33-05 完成正式归档（正式验收结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，归档分支 `learning/terrain-foundation-08`，归档报告 `STAGE33_ARCHIVE_REPORT.md`）；后续学习对归档成果只读引用，不得擅自修改归档文档、代码、测试或证据。** Stage34 未启动，全部历史 GAP 保持 OPEN；真实性仍为 P2_TEACHING_APPROXIMATION，归档不等于物理验证。

## 8. Stage34 / ERO-06 海岸教学模型的特殊边界

- 实验目录 `experiments/TerrainFoundation09/`；真实性 **P2_EMPIRICAL_PROCESS**。先读 `README.md`、`STAGE34_DATA_CONTRACT.md`、`STAGE34_THEORY.md`、`STAGE34_ALGORITHMS.md`，再读 `STAGE34_FINAL_REPORT.md` 与 `STAGE34_FINAL_OPEN_ITEMS.md`。
- CERC 输沙 `Q_bulk` 含孔隙；`Q_solid=(1−λ)Q_bulk`、`m_dot=ρ_s·Q_solid`；不得与 Stage30 Exner 固体体积口径混用。`Dc=hc+B` 必须校验；`xs` 向海为正；`Q>0` 向 +y；`alpha_b=wrapTo90(theta_shore+90−theta_wave)`。
- 剖面为受一线模型驱动的**几何表达层**（`is_hydrodynamic=false`）；波浪动画仅表达波浪，不作输沙证据；输沙箭头必须来自 `transport.Q_bulk`；不得用垂直夸张/镜头透视掩盖几何错误。
- 未标定、无真实波浪/岸线数据、无波浪传播/折射、无跨岸输沙；Bruun 类海平面关系仅条件性参考，不用于真实 SLR 预测；不得宣称工程岸线预测/防护设计/真实风暴或 SLR 预测。
- 验证入口 `node tests/run_all.mjs`（V1–V14）；浏览器 `visualization/viewer/`；Blender 静态检查与实际导入分开（`visualization/blender/import_stage34.py`）。大型求解器（Badlands/Landlab/AeoLiS）仅文档调研，不安装。
- Stage34 已于 2026-12-19 由 `TASK-STAGE34-ARCHIVE-01` **正式归档（`ARCHIVED`）**，归档分支 `archive/stage34-ero-06`，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；归档成果只读引用，后续不得修改归档报告、矩阵、证据与源码。全部历史 GAP 保持 OPEN；V14 保持 PARTIAL，真实性保持 `P2_EMPIRICAL_PROCESS`；不得启动 Stage35。阶段状态见 `00_Overview/INDEX.md` §54.3 与 `experiments/TerrainFoundation09/STAGE34_ARCHIVE_REPORT.md`。
