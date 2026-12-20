# 全目录交叉一致性扫描报告（FIX01_CONSISTENCY_SCAN，含 FIX-02 复核）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-FIX-01`（WP-04）+ `TASK-STAGE36-CURRICULUM-DESIGN-FIX-02`（WP-02 重扫）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-curriculum-design-01` @ `c221d4caa788b3276b1a2cdbfccdbd9a683b87af`（FIX-01）；`audit/stage36-curriculum-design-fix-01` @ `60376bd317cd1d20df123183452b01f1c711ef32`（FIX-02）
- 修正分支：`audit/stage36-curriculum-design-fix-01`、`audit/stage36-curriculum-design-fix-02`
- 扫描对象：`experiments/Stage36CurriculumDesign/` 全部 15 个文件（11 份原文档 + 2 份 FIX-01 报告 + 1 份 FIX-02 报告 + `EVIDENCE_MANIFEST.json`）
- 性质：**只读扫描 + 修正后复核**；未启动 Stage36 正式开发。

---

## 1. 扫描方法

1. 逐文件读取 UTF-8 文本，按关键词/正则统计（Python 脚本，只读，不修改文件）。
2. 对修正项做"修正前 → 修正后"双向检查：确认旧值（28.5 学时、4 GB 峰值、12 GB 下限、80% 预警等）在除本报告/`FIX01_REPORT.md` 历史引用外的交付文档中已无残留，新值在全目录一致；FIX-02 追加检查"每波次入库 ≤0.4 GB 与 0.6 GB 硬上限"两种口径是否被明确分级、不再互相冲突。
3. 人工核对上下文语义：对 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 等禁止声称，逐条确认均处于否定/禁止/不适用语境；对"已启动/已批准"逐条确认均为否定或条件句。
4. 逐项对照 `STAGE36_CURRICULUM.md`、`STAGE36_ROADMAP.md`、`FINAL_PROJECT_SPEC.md`、`VALIDATION_AND_ACCEPTANCE_MATRIX.md` 四份事实源文件。

---

## 2. 12 项重点检查结果

| # | 检查项 | 结果 | 证据/说明 |
|---|---|---|---|
| 1 | 课程数量、模块数量、学时、学习者总投入 | **PASS（F-01 修正后）** | 10 课 / 6 模块（M0–M5）/ 教师指导 **28.0 学时**（3.0+3.0+3.0+2.5+2.5+3.0+3.0+3.0+2.0+3.0 = 28.0）；模块小计 M0 3.0 / M1 8.5 / M2 5.5 / M3 3.0 / M4 8.0 / M5 0（贯穿，不单列学时）；学习者总投入 36–48 小时 = 指导 28.0 学时 + 独立练习/故障注入/项目整合 8–20 小时。交付文档（不含本报告/`FIX01_REPORT.md` 历史引用）中 `28.5` 残留 **0** 处。 |
| 2 | P0–P8 阶段与 L01–L10 课程对应 | **PASS** | `STAGE36_ROADMAP.md` §6 与 `FINAL_PROJECT_SPEC.md` §3：P0→L01；P1–P4→L02；P5→L03；P6→L04；P7→L05–L07；P8→L08–L10；9 阶段 ↔ 10 课，无遗漏、无重复分配。 |
| 3 | 三个开发波次的课程、交付物、学时与退出门禁 | **PASS** | Wave 1 = L01–L04（11.5 学时；TV-01/05/12；P0–P4）；Wave 2 = L05–L07（8.5 学时；TV-04/05/08/09，TV-02/03 按实际或降级；P5–P7）；Wave 3 = L08–L10（8.0 学时；TV-06/07/10/11/13；P8）；合计 28.0 学时。 |
| 4 | Blender / Cycles / Three.js / Remotion 版本一致性 | **PASS** | Blender 4.5.10 LTS；Cycles CPU 基线（CUDA 仅极小 smoke，OptiX/HIP/oneAPI NOT_TESTED）；Three.js r160 = 0.160.0；Remotion 4.0.550；Node 22.23.2；React/ReactDOM 18.3.1；@react-three/fiber 8.18.0；TypeScript 5.6.3；FFmpeg 9.1；Python 3.13.16。各文件无版本冲突。 |
| 5 | 毕业作品规格一致性 | **PASS** | 45–60 s（目标 54 s = 1620 帧）、1920×1080、30 fps、H.264、6 章节、≥18 镜、≥120 在镜构件（上限 221）、5 类材质、≥3 灯光、4 类机位、Cycles 静帧 ≥3 + 短序列 ≥36 实际帧（或降级披露）、Three.js 离线帧 ≥150、字幕 ≥12 条、默认无音频。各文件一致。 |
| 6 | 13 项 TV 验收保持 NOT_RUN | **PASS** | `VALIDATION_AND_ACCEPTANCE_MATRIX.md` TV-01～TV-13 全部 `NOT_RUN`（13/13）；README/LAUNCH/RISK/LEARNING/CURRICULUM 均一致表述为 13/13 NOT_RUN；无任何预填 PASS。 |
| 7 | 五级真实性等级边界一致 | **PASS** | 可达 `STRUCTURE_VALIDATED` + 声明范围 `KINEMATICS_VALIDATED` + `VISUAL_VALIDATED` + 表现层跨引擎一致性；`PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 不适用、永不 PASS。禁止词扫描命中均为否定/禁止/不适用语境（0 处正向声称）。 |
| 8 | 57 条资产台账 45/9/3 | **PASS** | `ASSET_AND_LICENSE_PLAN.md`、README、CURRICULUM、ROADMAP、TECHNICAL_ARCHITECTURE、LAUNCH 均为 57 = 45 VERIFIED / 9 PENDING / 3 REJECTED；未改任何状态/原因；`REM-LIC-001` 保持带条件 VERIFIED。 |
| 9 | 5 条验证专用资产独立统计 | **PASS** | 明确"另 5 条验证专用资产（`VAL-ASSET-001..005`）不计入 57 条"；未混入课程资产。 |
| 10 | Remotion 许可条件全文件一致 | **PASS（F-03 修正后）** | 核心三包 `remotion`/`@remotion/cli`/`@remotion/renderer` 4.0.550 = **Remotion License**（非 OSI）；`@remotion/three` 4.0.550 = MIT（不改变运行时约束）；React/ReactDOM、Three.js、@react-three/fiber = MIT；TypeScript = Apache-2.0。Free License 资格、个人商业视频制作允许、4.0 与 5.0 条款不可混用、C3 前置确认、`REM-LIC-001` 带条件、非法律意见——ASSET §5.1 / TECH §9 / LAUNCH §3/§7/§8/§9 / README / RISK R-01 一致。 |
| 11 | 存储预算与 G 盘唯一写入规则一致 | **PASS（F-02 / F-04 修正后）** | 统一值：预警线 **3.2 GB**、工作树峰值硬上限 **3.5 GB**（目标 1.5–2.5 GB）、长期保留 **0.3–1.0 GB**（硬上限 **1.2 GB**）、每波次新增入库分级（目标 ≤ 0.4 GB / > 0.4 GB 预警并审核 / 硬上限 0.6 GB / > 0.6 GB 暂停并申请调整）、G 盘可用 **≥10 GB**；峰值口径 = 工作树 + `node_modules` + 缓存 + 临时帧 + 正式交付物；G 盘唯一写入、禁止转移其他磁盘、禁止删除正式源工程/快照/课程/视频/验收证据。交付文档（不含本报告/`FIX01_REPORT.md` 历史引用）中 `4 GB`、`12 GB`、`80%` 旧表述残留 **0** 处。 |
| 12 | 启动申请仍为 CONDITIONAL GO | **PASS** | `STAGE36_LAUNCH_APPLICATION.md` §8 仍为 **有条件启动（CONDITIONAL GO）**，条件 C1–C6 齐全；无任何"已批准/已启动/已获授权"正向表述；README 同步；明确"即使 FIX-01 / FIX-02 审核通过，也不代表 Stage36 获得启动授权"。 |
| 13 | 每波次入库预算分级一致（F-04） | **PASS（FIX-02 修正后）** | `STORAGE_AND_RESOURCE_BUDGET.md` §3.3 与 §5 口径统一：目标 ≤ 0.4 GB、> 0.4 GB 预警并审核、绝对硬上限 0.6 GB、> 0.6 GB 暂停并申请调整；§2.8、§6 风险表、§7 结论同步；README / ROADMAP §8 / LAUNCH §2、§7.1、§7.2 / RISK R-07 均一致写为分级口径。原 §5「入库新增 ≤ 0.4 GB」已改为指向 §3.3 分级，不再与 §3.3 硬上限 0.6 GB 冲突。 |

---

## 3. 关键词扫描结果（修正后）

| 关键词/模式 | 命中文件数 | 结论 |
|---|---:|---|
| `28.0 学时` | 5（README、CURRICULUM、ROADMAP、LAUNCH、RISK） | 统一 |
| `28.5` | **0** | 旧值已清除 |
| `36–48` | 5（同上） | 均注明 = 指导 28.0 学时 + 独立练习/故障注入/项目整合 8–20 小时 |
| `4 GB`（含 `4GB`） | **0**（排除 `0.4 GB`/`0.6 GB` 等子串误配后为 0） | 旧上限已清除 |
| `12 GB` | **0** | 统一为 ≥10 GB |
| `80%` | **0** | 改为预警线 3.2 GB |
| `3.2 GB` / `3.5 GB` / `1.2 GB` / `≥10 GB` | 各 5（README、STORAGE、LAUNCH、RISK、ROADMAP） | 统一 |
| `0.4 GB` / `0.6 GB`（每波次入库） | 6（STORAGE、README、ROADMAP、LAUNCH、RISK、扫描报告） | 均为分级口径：≤0.4 目标 / >0.4 预警审核 / 0.6 硬上限 / >0.6 暂停申请；无单独"≤0.4 硬上限"残留 |
| `Remotion License` | 5（ASSET、TECH、LAUNCH、README、RISK） | 核心三包 |
| `@remotion/three` | 6（上述 5 + CURRICULUM） | 均为 MIT 且注明不改变运行时约束 |
| `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` | 全部上下文为否定/禁止/不适用/门禁定义 | 0 处正向声称 |
| `已批准` / `已启动` / `已获授权` | 全部为否定或条件句 | 0 处已启动声称 |
| `CONDITIONAL GO` | 2（README、LAUNCH） | 结论未变 |

---

## 4. 修正前后差异摘要（按 F 问题）

| 问题 | 修正前 | 修正后 | 涉及文件 |
|---|---|---|---|
| **F-01** 学时 | 总学时写作 28.5（与 10 课之和 28.0 不符）；学习者 36–48 小时未拆分口径 | 统一 **28.0 学时**（10 课之和；Wave 11.5+8.5+8.0；M5 不单列学时、不额外加 0.5）；36–48 小时 = 28.0 指导 + 8–20 独立练习/故障注入/项目整合 | README、CURRICULUM、ROADMAP、LAUNCH、RISK |
| **F-02** 存储 | STORAGE 关键约束写"峰值 ≤ 4 GB"、预警写"超过预算 80%（3.2 GB）"；多处写"≥12 GB"；峰值口径未明确包含项 | 统一 **预警线 3.2 GB / 峰值硬上限 3.5 GB / 长期保留 0.3–1.0 GB（硬上限 1.2 GB）/ G 盘可用 ≥10 GB**；明确峰值 = 工作树+`node_modules`+缓存+临时帧+正式交付物；禁止转移其他磁盘、禁止删正式证据 | STORAGE、README、LAUNCH、RISK、ROADMAP |
| **F-03** 许可 | 未按包区分 Remotion 核心与 `@remotion/three`；TECH 版本表把 4 个包统一写成 Remotion License；无逐包许可证清单；未写明个人商业视频制作与 4.0/5.0 条款区分 | 新增逐包许可证清单（8 包：核心三包 Remotion License，`@remotion/three` MIT，React/ReactDOM、Three.js、@react-three/fiber MIT，TypeScript Apache-2.0）；写明 Free License 资格、个人商业视频允许、禁止转售/再许可、4.0 与 5.0 不可混用、C3 保持、`REM-LIC-001` 带条件、非法律意见 | ASSET、TECH、LAUNCH、README、RISK |
| **F-04** 每波次入库 | STORAGE §3.3 写"目标 ≤ 0.4 GB / 硬上限 0.6 GB"，§5 波次结束通过标准却写"入库新增 ≤ 0.4 GB"，同一指标在不同章节口径冲突；未定义预警与超限处理 | 统一为**分级预算**：目标 ≤ 0.4 GB、> 0.4 GB 预警并审核、绝对硬上限 0.6 GB、> 0.6 GB 暂停并申请调整；§3.3 增设分级表、§2.8/§5/§6/§7 同步，README/ROADMAP/LAUNCH/RISK 同步 | STORAGE、README、ROADMAP、LAUNCH、RISK |

---

## 5. 残留说明与限制

1. 本扫描为文本/关键词级 + 人工上下文复核，不替代独立审核；未对未修改文件做语义重写。
2. 行尾特性：仓库 `core.autocrlf=true`，工作树检出为 CRLF、仓库 blob 为 LF；`EVIDENCE_MANIFEST.json` 记录的是 LF 规范化后的字节与 SHA-256（与仓库 blob 一致）。
3. `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 仍会出现在"禁止/不适用/门禁"语境中（属于标准定义所需），不得视为正向声称。
4. 本修正不改变 Stage36 启动申请结论（仍为 CONDITIONAL GO），不构成启动授权，不代表 Stage36 已启动；FIX-02 审核通过同样不构成启动授权。
5. 本报告与 `FIX01_REPORT.md` 中出现的 28.5、4 GB、12 GB、80% 等为修正前历史值引用（用于前后对照），不属于生效规则；生效规则以 `STORAGE_AND_RESOURCE_BUDGET.md`、`STAGE36_CURRICULUM.md` 等为准。
6. 本报告与 `FIX02_REPORT.md` 中对"≤ 0.4 GB 单独作为硬上限"的描述为 F-04 修正前历史冲突引用（用于前后对照），不属于生效规则；生效规则以 `STORAGE_AND_RESOURCE_BUDGET.md` §3.3 的分级预算为准。
