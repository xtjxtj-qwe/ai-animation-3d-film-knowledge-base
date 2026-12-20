# FIX-01 修正报告（FIX01_REPORT）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-FIX-01`（WP-01～WP-05）
- 日期：2026-12-20（Asia/Shanghai）
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 基线分支：`audit/stage36-curriculum-design-01`
- 精确基线 SHA：`c221d4caa788b3276b1a2cdbfccdbd9a683b87af`
- 修正分支：`audit/stage36-curriculum-design-fix-01`
- 性质：**定点修正与一致性复核，不是 Stage36 正式开发**。未创建 `learning/bridge-production-01`，未创建 `experiments/BridgeProduction01/`，未制作桥梁模型/`.blend`/GLB/Cycles 正式渲染/正式视频，未安装或升级依赖，未修改 `main`、Stage24/25/35 归档或历史 GAP。
- 修正范围：仅处理独立审核发现的 **F-01、F-02、F-03** 并做全目录交叉一致性复核；不改变 Stage36 启动申请结论（仍为 **CONDITIONAL GO**）。

---

## 1. 修正结论摘要

| 项 | 结果 | 证据 |
|---|---|---|
| F-01 课程学时统计 | **RESOLVED** | 全目录统一 **28.0 学时**（10 课之和；Wave 11.5+8.5+8.0；M5 不单列学时、不加 0.5）；交付文档中 `28.5` 残留 0 处（仅本报告/扫描报告作历史值引用）；36–48 小时口径已拆分说明 |
| F-02 存储预算硬上限 | **RESOLVED** | 统一 **预警线 3.2 GB / 峰值硬上限 3.5 GB / 长期保留 0.3–1.0 GB（硬上限 1.2 GB）/ G 盘可用 ≥10 GB**；交付文档中 `4 GB`、`12 GB`、`80%` 旧表述残留 0 处（仅本报告/扫描报告作历史值引用）；峰值统计口径明确；G 盘唯一写入、禁止转移其他磁盘 |
| F-03 Remotion 依赖许可证清单 | **RESOLVED** | 新增 8 包逐包许可证清单；核心三包（`remotion`/`@remotion/cli`/`@remotion/renderer`）= Remotion License（非 MIT/Apache）；`@remotion/three` = MIT（不改变运行时约束）；Free License 资格/个人商业视频制作/4.0 与 5.0 不可混用/C3/`REM-LIC-001` 带条件/非法律意见 全部写入 |
| 全目录交叉一致性（12 项） | **12/12 PASS** | `FIX01_CONSISTENCY_SCAN.md` |
| Manifest 重建与验证 | **PASS** | 13 个文件入表（除 Manifest 自身），`225513` 字节，逐文件 SHA-256 独立复算一致 |
| `git diff --check` | **PASS（退出码 0）** | 无空白错误 |
| Git 保护检查 | **PASS** | 受保护引用 SHA 未变；仅修改 `experiments/Stage36CurriculumDesign/`；GAPS blob 未变；无正式开发分支/目录 |
| 启动申请结论 | **未改变：CONDITIONAL GO** | 非已批准、非已启动；即使 FIX-01 审核通过也不代表获得启动授权 |

---

## 2. F-01：课程学时统计修正

### 2.1 问题

10 课学时之和为 **28.0**（3.0+3.0+3.0+2.5+2.5+3.0+3.0+3.0+2.0+3.0），但原交付中 README、STAGE36_CURRICULUM、STAGE36_LAUNCH_APPLICATION、RISK_REGISTER 将总学时写作 **28.5**，与课程表不符；学习者总投入 36–48 小时未说明与指导学时的口径差异。

### 2.2 修正决策

- **不新增 0.5 学时**：M5 综合验收为贯穿各课门禁与 L10 收口的验收活动，不单列学时、不额外增加 0.5 学时；因此总学时统一为 **28.0 学时**（教师指导学时）。
- 同步给出模块小计与波次小计，确保任何拆分口径之和均为 28.0。
- 学习者总投入 **36–48 小时** = 教师指导 28.0 学时 + 独立练习、故障注入与项目整合约 **8–20 小时**；明确两者口径不同、不得混淆。

### 2.3 统一后的学时口径

| 维度 | 明细 | 合计 |
|---|---|---:|
| 课次 | L01 3.0 + L02 3.0 + L03 3.0 + L04 2.5 + L05 2.5 + L06 3.0 + L07 3.0 + L08 3.0 + L09 2.0 + L10 3.0 | **28.0** |
| 模块 | M0 3.0 + M1 8.5 + M2 5.5 + M3 3.0 + M4 8.0 + M5 0（贯穿，不单列学时） | **28.0** |
| 波次 | Wave 1（L01–L04）11.5 + Wave 2（L05–L07）8.5 + Wave 3（L08–L10）8.0 | **28.0** |
| 学习者总投入 | 指导 28.0 学时 + 独立练习/故障注入/项目整合 8–20 小时 | **36–48 小时** |

### 2.4 涉及文件与修改

| 文件 | 修改 |
|---|---|
| `README.md` | 关键结论"课程结构"行改为 28.0 学时 + 36–48 小时拆分口径；文件清单/修正记录同步 |
| `STAGE36_CURRICULUM.md` | 合计行改为 28.0；新增模块小计、M5 不单列学时说明、36–48 小时口径；M5 行学时由 "—" 改为 "0（贯穿，不单列学时）" |
| `STAGE36_ROADMAP.md` | 总量行补充 28.0 学时及 Wave 11.5/8.5/8.0 拆分与 36–48 小时口径 |
| `STAGE36_LAUNCH_APPLICATION.md` | §4.1 课程行、§5 建议学时行改为 28.0 + 拆分口径 |
| `RISK_REGISTER.md` | R-15 改为 28.0 学时 + 36–48 小时拆分 |

### 2.5 验证

- 交付文档（不含本报告/扫描报告的历史值引用）正则扫描 `28\.5` → **0 命中**；`28\.0 学时` → 5 个文件命中且语义一致；10 课学时、模块小计、波次小计三套加总均为 28.0。
- 结论：**F-01 RESOLVED**。

---

## 3. F-02：存储预算硬上限统一

### 3.1 问题

`STORAGE_AND_RESOURCE_BUDGET.md` 关键约束写"任何阶段峰值占用必须 ≤ 4 GB"，与 §3.3 的"硬上限 3.5 GB"冲突；预算预警写"超过预算 80%（3.2 GB）"，与统一预警线 3.2 GB 的表述不一致；多处写"G 盘可用 ≥12 GB"；峰值统计未明确包含项。

### 3.2 统一规则（全部文档一致）

| 指标 | 统一值 |
|---|---:|
| 预算预警线（峰值统计值达到即暂停清理） | **3.2 GB** |
| 工作树峰值硬上限（目标 1.5–2.5 GB） | **3.5 GB** |
| 长期保留目标 | **0.3–1.0 GB** |
| 长期保留硬上限 | **1.2 GB** |
| G 盘可用空间最低值 | **10 GB** |

### 3.3 峰值统计口径（新增，明确写入 STORAGE §3）

**峰值统计值 = 工作树（源码/源工程/`.blend` 快照/GLB/交付目录）+ `node_modules` + 缓存（npm cache / Chrome profile）+ 临时帧（Remotion 渲染临时帧、离线帧中间产物、重复渲染 MP4）+ 正式交付物**，全部位于 G 盘项目根内。

**强制约束**：所有项目文件、Worktree、临时目录、缓存、日志、渲染文件只能写入 G 盘项目根目录；**禁止**为降低统计值把文件转移到其他磁盘；**不删除**正式源工程、学习快照、课程、视频和验收证据。

### 3.4 涉及文件与修改

| 文件 | 修改 |
|---|---|
| `STORAGE_AND_RESOURCE_BUDGET.md` | 删除"≤ 4 GB"冲突表述，改为预警线 3.2 GB / 硬上限 3.5 GB；预警规则改为达到 3.2 GB 即暂停清理；新增峰值统计口径；§3.3 表统一 3.2/3.5/1.2/≥10 GB；"≥12 GB"改为"≥10 GB"；治理规则与风险表补充"禁止转移其他磁盘/禁止删正式证据"；结论同步 |
| `README.md` | 文件说明与资源预算行补充预警线 3.2 GB、峰值口径、长期保留硬上限 1.2 GB、G 盘 ≥10 GB |
| `STAGE36_LAUNCH_APPLICATION.md` | §2 存储治理行、§7.1 R-07、§7.2 磁盘行、C5（≥12 GB → ≥10 GB）统一 |
| `RISK_REGISTER.md` | R-07 缓解/早期信号/触发处理统一为 3.2/3.5/1.2/≥10 GB 与峰值口径；阻断条件 G 盘改为 ≥10 GB |
| `STAGE36_ROADMAP.md` | §8 新增存储约束条目（3.2/3.5/1.2/≥10 GB、G 盘唯一写入） |

### 3.5 验证

- 交付文档（不含本报告/扫描报告的历史值引用）扫描 `4 GB`（独立数字，排除 0.4/0.6 等）→ **0**；`12 GB` → **0**；`80%` → **0**；`3.2 GB`、`3.5 GB`、`1.2 GB`、`≥10 GB` 均在 README/STORAGE/LAUNCH/RISK/ROADMAP 五处一致出现。
- 结论：**F-02 RESOLVED**。

---

## 4. F-03：Remotion 依赖许可证清单

### 4.1 问题

原交付未按包区分 Remotion 核心包与 `@remotion/three`；`TECHNICAL_ARCHITECTURE.md` §1 将 `remotion` / `@remotion/cli` / `@remotion/renderer` / `@remotion/three` 统一标注为 "Remotion License"（不准确：`@remotion/three` 为 MIT）；缺少逐包许可证清单、Free License 资格范围、个人商业视频制作说明、4.0 与 5.0 条款区分。

### 4.2 逐包许可证清单（4.0.550 锁定版本，以安装包元数据与 LICENSE 原文为依据）

| 包 | 版本 | 许可 | 依据 |
|---|---|---|---|
| `remotion` | 4.0.550 | **Remotion License**（专有，非 OSI） | `package.json`: `SEE LICENSE IN LICENSE.md`；`remotion_4.0.550_LICENSE.md`（SHA-256 `53e92b65…`） |
| `@remotion/cli` | 4.0.550 | **Remotion License** | `SEE LICENSE IN LICENSE.md`；`remotion_cli_4.0.550_LICENSE.md` |
| `@remotion/renderer` | 4.0.550 | **Remotion License** | `SEE LICENSE IN LICENSE.md`；`remotion_renderer_4.0.550_LICENSE.md` |
| `@remotion/three` | 4.0.550 | **MIT**（仅集成包；peer 依赖 `remotion@4.0.550`，运行时仍受 Remotion License 约束） | `package.json`: `MIT`；`all_installed_license_metadata.json` |
| React / ReactDOM | 18.3.1 | **MIT** | `react_18.3.1_LICENSE.txt` / `react-dom_18.3.1_LICENSE.txt` |
| Three.js | 0.160.0 | **MIT** | `three_0.160.0_LICENSE.txt` |
| @react-three/fiber | 8.18.0 | **MIT** | `package.json`: `MIT`；`all_installed_license_metadata.json` |
| TypeScript | 5.6.3 | **Apache-2.0**（开发工具） | `typescript_5.6.3_LICENSE.txt` |

### 4.3 许可要点（全部写入文档）

1. **不得**把 `remotion` / `@remotion/cli` / `@remotion/renderer` 标记为 MIT 或 Apache-2.0；只有 `@remotion/three` 与 React/Three 生态为 MIT，TypeScript 为 Apache-2.0。
2. **Free License 资格（4.0.550 LICENSE 原文）**：个人；≤3 名员工的营利组织；非营利/非营利组织；正在评估且尚未商业使用的评估者。
3. **个人商业视频制作**：允许——原文 "Individuals and small companies are allowed to use Remotion to create videos for free (even commercial)"，并授予合格者 "use the software non-commercially or commercially for the purpose of creating videos and images"；但不得出售/出租/许可/再许可 Remotion 代码或其衍生产品，不得提供"用户上传 Remotion 代码渲染"服务。
4. **4.0 与 5.0 不可混用**：4.0.550 适用 4.0 条款；5.0 条款改变人数统计（承包商/创始人计入）与 Automators 遥测要求；锁定 4.0.550，不升级 5.x；升级须重新审计。
5. **C3 保留**：正式生产前仍须由实际使用主体确认 Free License 资格并记录存档（附官方许可快照）；不符合则购买 Company/Enterprise License。
6. **`REM-LIC-001` 保持带条件 VERIFIED**，不改写为无条件许可。
7. 以上为工程合规记录，**非法律意见**；最终由使用主体确认。

### 4.4 涉及文件与修改

| 文件 | 修改 |
|---|---|
| `ASSET_AND_LICENSE_PLAN.md` | §2.3 `REM-LIC-001` 补逐包许可要点；§5.1 重构为 5.1.1 逐包清单、5.1.2 资格/个人商业/4.0 与 5.0、5.1.3 前置检查表；§5.2 改为"非 Remotion 核心依赖"并指向 5.1.1；结论补充非法律意见 |
| `TECHNICAL_ARCHITECTURE.md` | §1 Remotion 行区分核心三包（Remotion License）与 `@remotion/three`（MIT）；升级规则注明 4.0/5.0 不可混用；§9 第 1 条重写为逐包许可 + 资格 + 个人商业 + 4.0/5.0 + C3 + 带条件 + 非法律意见；第 2 条拆分 MIT/Apache 归属 |
| `STAGE36_LAUNCH_APPLICATION.md` | §3 问题 1 补充逐包许可、个人商业、4.0/5.0、非法律意见；§2 台账行注明带条件；§4.1 技术栈注明核心三包 Remotion License；§7.1 R-01 更新；C3 细化 |
| `README.md` | 技术分工、资产台账、关键结论补充逐包许可与带条件说明 |
| `RISK_REGISTER.md` | R-01 更新为逐包许可 + 个人商业 + 4.0/5.0 + 非法律意见；阻断条件表更新 |

### 4.5 验证

- 全目录 `Remotion License`（5 文件）与 `@remotion/three`（6 文件）表述一致；无任何文件把核心三包标为 MIT/Apache。
- 结论：**F-03 RESOLVED**。

---

## 5. 全目录交叉一致性复核（WP-04）

扫描对象：`experiments/Stage36CurriculumDesign/` 全部 14 个文件。详细方法与证据见 `FIX01_CONSISTENCY_SCAN.md`。

| # | 检查项 | 结果 |
|---|---|---|
| 1 | 课程数量、模块数量、学时、学习者总投入 | PASS（10 课 / 6 模块 / 28.0 学时 / 36–48 小时拆分口径） |
| 2 | P0–P8 与 L01–L10 对应 | PASS（P0→L01；P1–P4→L02；P5→L03；P6→L04；P7→L05–L07；P8→L08–L10） |
| 3 | 三个波次的课程、交付物、学时、退出门禁 | PASS（11.5 / 8.5 / 8.0；TV 与阶段对应一致） |
| 4 | 版本一致性 | PASS（Blender 4.5.10 / Cycles CPU / Three.js 0.160.0 / Remotion 4.0.550 / Node 22.23.2 / React 18.3.1 / TS 5.6.3 / FFmpeg 9.1 / Python 3.13.16） |
| 5 | 毕业作品规格一致性 | PASS（45–60 s、1920×1080、30 fps、6 章节、≥18 镜、≥120 构件等） |
| 6 | 13 项 TV 全部 NOT_RUN | PASS（13/13 NOT_RUN，无预填 PASS） |
| 7 | 五级真实性等级边界 | PASS（PHYSICS/ENGINEERING 不适用、永不 PASS；0 处正向声称） |
| 8 | 台账 45 VERIFIED / 9 PENDING / 3 REJECTED | PASS |
| 9 | 5 条验证专用资产独立统计 | PASS |
| 10 | Remotion 许可条件一致 | PASS（F-03 修正后） |
| 11 | 存储预算与 G 盘唯一写入规则 | PASS（F-02 修正后） |
| 12 | 启动申请仍为 CONDITIONAL GO | PASS（0 处已批准/已启动） |

---

## 6. 修正前后差异表

### 6.1 文档差异（相对基线 `c221d4c`，不含 Manifest 重建与新增报告）

| 文件 | 变更（+新增行 / -删除行） | 主要修正点 |
|---|---:|---|
| `ASSET_AND_LICENSE_PLAN.md` | +42 / -8 | F-03 逐包许可清单、资格/个人商业/4.0 与 5.0、前置检查 |
| `README.md` | +21 / -9 | F-01 学时、F-02 预算、F-03 许可、文件清单/修正记录 |
| `RISK_REGISTER.md` | +5 / -5 | F-01 R-15、F-02 R-07、F-03 R-01、阻断条件 |
| `STAGE36_CURRICULUM.md` | +6 / -2 | F-01 合计、模块小计、M5 说明、36–48 口径 |
| `STAGE36_LAUNCH_APPLICATION.md` | +12 / -12 | F-01 学时、F-02 预算/C5、F-03 许可/C3 |
| `STAGE36_ROADMAP.md` | +3 / -2 | F-01 总量学时、F-02 存储约束 |
| `STORAGE_AND_RESOURCE_BUDGET.md` | +16 / -12 | F-02 统一 3.2/3.5/1.2/≥10 GB、峰值口径、治理规则 |
| `TECHNICAL_ARCHITECTURE.md` | +4 / -4 | F-03 逐包许可、升级规则、§9 重写 |
| `EVIDENCE_MANIFEST.json` | 重建 | 全部文件字节数/SHA-256/分类统计更新 |
| `FIX01_REPORT.md` | 新增 | 本报告 |
| `FIX01_CONSISTENCY_SCAN.md` | 新增 | 全目录一致性扫描报告 |

> `FINAL_PROJECT_SPEC.md`、`LEARNING_AND_TEACHING_METHOD.md`、`VALIDATION_AND_ACCEPTANCE_MATRIX.md` 内容未改（经复核与修正项无冲突）。

### 6.2 关键数值前后对照

| 项 | 修正前 | 修正后 |
|---|---|---|
| 总学时 | 28.5（与 10 课之和 28.0 矛盾） | **28.0**（10 课/模块/波次三套加总一致） |
| M5 学时 | "—"（未说明） | 0（贯穿，不单列学时，不额外加 0.5） |
| 学习者总投入口径 | 36–48 小时（未拆分） | 36–48 = 指导 28.0 学时 + 独立练习/故障注入/项目整合 8–20 小时 |
| 峰值占用 | "≤ 4 GB" 与 "硬上限 3.5 GB" 冲突 | 预警线 **3.2 GB**、硬上限 **3.5 GB** |
| 预警规则 | "超过预算 80%（3.2 GB）" | 达到预警线 **3.2 GB** 即暂停清理 |
| G 盘可用 | "≥12 GB" / "≥10 GB" 混用 | 统一 **≥10 GB** |
| 峰值统计口径 | 未明确 | 工作树 + `node_modules` + 缓存 + 临时帧 + 正式交付物 |
| Remotion 核心三包 | 与 `@remotion/three` 一并写 Remotion License | 核心三包 **Remotion License**；`@remotion/three` **MIT**（不改变运行时约束） |
| 逐包许可证清单 | 无 | 8 包清单（§5.1.1） |
| 个人商业视频制作 / 4.0 与 5.0 | 未写明 | 明确允许（附 LICENSE 原文）；4.0 与 5.0 条款不可混用 |

---

## 7. Manifest 重建与验证（WP-05）

| 项 | 结果 |
|---|---|
| 重建方式 | 对 `experiments/Stage36CurriculumDesign/` 全部文件按 LF 规范化字节重新计算字节数与 SHA-256，更新 `EVIDENCE_MANIFEST.json` |
| Manifest 入表文件数 | **13**（除 Manifest 自身；含 11 份原文档 + `FIX01_REPORT.md` + `FIX01_CONSISTENCY_SCAN.md`） |
| 目录实际文件数 | **14**（13 + `EVIDENCE_MANIFEST.json`） |
| 入表总字节数 | **`225513`** |
| 分类统计 | 与逐文件分类累加一致（校验脚本断言） |
| 验证方法 | 独立脚本逐文件读取实际字节 → 计算 SHA-256 → 与 Manifest 的 `path`/`bytes`/`sha256` 比对；并校验文件清单与目录实际文件集合一致（无遗漏、无多余）；非仅 JSON 解析 |
| 验证结果 | **PASS 13/13**（0 缺失、0 多余、0 字节不符、0 哈希不符） |
| Git blob 一致性 | 暂存后 `git show :<path>` 的 SHA-256 与 Manifest 一致（LF 规范化） |

---

## 8. Git 保护检查

### 8.1 受保护引用（远程 `origin` 与本仓库一致）

| 引用 | SHA | 状态 |
|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未变 |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 未变 |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 未变 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 未变 |
| `audit/stage36-pipeline-validation-01`（基线） | `2ac7c296322306a7f76da6579b0fc13f21913a46` | 未变 |
| `audit/stage36-curriculum-design-01`（原审核分支） | `c221d4caa788b3276b1a2cdbfccdbd9a683b87af` | 未强推/未重置/未覆盖 |

### 8.2 修正分支

| 项 | 值 |
|---|---|
| 修正分支 | `audit/stage36-curriculum-design-fix-01` |
| 基线 | `c221d4caa788b3276b1a2cdbfccdbd9a683b87af` |
| 主体修正提交 | `434e21ead38cea69b7b4232abe66b1b5299e8fb6` |
| 最终 HEAD（SHA 回填提交） | 回填 `434e21ead38cea69b7b4232abe66b1b5299e8fb6` 并重建 Manifest 后的分支最新提交（本报告内无法自含该提交 SHA；最终 HEAD 以分支 HEAD 为准） |

### 8.3 变更范围与保护断言

| 检查 | 结果 |
|---|---|
| 基线→HEAD 的变更路径 | 仅 `experiments/Stage36CurriculumDesign/`（修改 8 个文档 + 重建 Manifest + 新增 2 个报告） |
| 该目录之外的文件变更数 | **0** |
| `00_Overview/GAPS.md` blob | 与基线一致（`52e0a76c14e92b07e28a952386e2eae87e7d181f`），历史 GAP 未改 |
| `main` / Stage24 / Stage25 / Stage35 归档 | 远程 SHA 与基线一致，未改 |
| Stage36 正式开发分支 `learning/bridge-production-01` | **未创建** |
| `experiments/BridgeProduction01/` | **未创建** |
| 桥梁模型 / 正式 `.blend` / GLB / Cycles 正式渲染 / 正式视频 | **未制作** |
| 依赖安装或升级 | **未执行**（未运行 `npm install`/`npm ci`/升级命令） |
| G 盘以外项目文件/缓存/Worktree/临时输出 | **无**（仅 G 盘 `.worktrees/stage36-curriculum-design-fix-01`） |
| 删除未确认成果或历史证据 | **无** |
| `git diff --check` | 退出码 0（无空白错误） |
| 任务分支推送 | 推送到 `origin/audit/stage36-curriculum-design-fix-01` 后停止，等待独立审核 |

---

## 9. 最终文件清单

| # | 文件 | 字节数 | SHA-256（LF 规范化） |
|---|---|---:|---|
| 1 | `ASSET_AND_LICENSE_PLAN.md` | `19231` | `ea861c62b2b680f8bd7f488f63e6ed87c211f900bee58e6c701540dcfc5d8fed` |
| 2 | `FINAL_PROJECT_SPEC.md` | `14425` | `86fc1f5ea183efee67f5ffd2af33e45da6cdab43020c0c00e9e89ac277987451` |
| 3 | `LEARNING_AND_TEACHING_METHOD.md` | `11025` | `afa1fb72682b1bd3041678ba857002f4f9a0f966e425f7e5a5da370a340c21e8` |
| 4 | `README.md` | `9784` | `44fc05df67e6509854e3cc6caea02c66295a6a874992b3fabb5f89aed4269e96` |
| 5 | `RISK_REGISTER.md` | `15678` | `8f569a65a9d8b6ed3faad23c7b719a8d3a4ad6137a9ab84eb2f905ceb1e57c20` |
| 6 | `STAGE36_CURRICULUM.md` | `43034` | `37210ed667ce6438b7f850957deeb0bcb35719ea0d1b3216154f4e3fef9ac62f` |
| 7 | `STAGE36_LAUNCH_APPLICATION.md` | `16335` | `c3c55c8de1a9f6561e1256e624637b886fc700bbb9f1febe7e9d04618a7d3fc3` |
| 8 | `STAGE36_ROADMAP.md` | `12697` | `1b6b3f206cc4c87cbf56141938e1ca3f6d2e548a3b7dc1e673ba568a50b3226b` |
| 9 | `STORAGE_AND_RESOURCE_BUDGET.md` | `11970` | `7e4ba558efedced7e10966c028e286302da7450fca382ce25b44fd369f9f006d` |
| 10 | `TECHNICAL_ARCHITECTURE.md` | `23295` | `74b5b57db435fd3738b843079e96b3655248a8c0d4d1c041bc585cc8261ed626` |
| 11 | `VALIDATION_AND_ACCEPTANCE_MATRIX.md` | `17337` | `366a3d12696b4ccea3062078145fad36fce3c744b39c845e64d22f3ec3b8dfad` |
| 12 | `FIX01_CONSISTENCY_SCAN.md` | `9247` | `160bb7cfe9affd188cc11ff9cadc5c8e9c12bd93c83dfabbfb7f419f9a3a2f83` |
| 13 | `EVIDENCE_MANIFEST.json` | 见分支 HEAD（Manifest 自身不入表） |
| 14 | `FIX01_REPORT.md`（本文件） | 见 `EVIDENCE_MANIFEST.json`（Manifest 列出本文件字节数与 SHA-256） |

> 校验入口：读取 `EVIDENCE_MANIFEST.json`，对 `files[]` 每项按 `path` 重新计算字节数与 SHA-256 并比对；本报告自身的哈希以 Manifest 记录为准（报告不能包含自身哈希）。

---

## 10. 结论

- F-01、F-02、F-03 全部 **RESOLVED**；全目录 12 项交叉一致性 **12/12 PASS**；Manifest **PASS 13/13**；`git diff --check` **PASS**；Git 保护检查 **PASS**。
- 所有修改仅位于 `experiments/Stage36CurriculumDesign/`，基于精确基线 `c221d4caa788b3276b1a2cdbfccdbd9a683b87af`；未触碰 `main`、Stage24/25/35 归档、历史 GAP；未创建正式开发分支/目录；未启动 Stage36。
- **Stage36 启动申请结论仍为 CONDITIONAL GO**；即使 FIX-01 审核通过，也不代表 Stage36 获得启动授权。
- 任务完成后停止，等待 ChatGPT 独立审核。
