# Stage36 正式课程设计与启动申请材料（Stage36CurriculumDesign）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`
- 日期：2026-12-20（Asia/Shanghai）
- 分支：`audit/stage36-curriculum-design-fix-04`（当前收尾分支）
- 原始基线：`audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`
- 本轮基线：`audit/stage36-curriculum-design-fix-03` @ `82a999df8ba3e92dbd67fabb9114770a2eb927a4`
- 输出目录：`experiments/Stage36CurriculumDesign/`

---

## 1. 性质声明（先读）

**本任务是 Stage36 正式开发之前的课程设计与启动申请材料编制，不是 Stage36 正式开发。**

- 未创建 Stage36 正式开发分支（`learning/bridge-production-01` 仅为候选名）。
- 未创建 `experiments/BridgeProduction01/`。
- 未制作桥梁模型、`.blend`、GLB、课程视频或成片。
- 未修改 `main`（`2e090561…`）、Stage24（`7d619ea0…`）、Stage25（`0deb0e13…`）、Stage35（`0047d590…`）归档与历史 GAP。
- 未归档、未启动 Stage36；任务完成后停止等待 ChatGPT 独立审核。

---

## 2. 交付文件清单（17 项）

| # | 文件 | 内容 | 对应工作包 |
|---|---|---|---|
| 1 | `README.md` | 本文件：性质、清单、阅读顺序、结论速览 | WP-10 |
| 2 | `STAGE36_CURRICULUM.md` | 课程定位、与 Stage24/25 区别、能力继承与缺口、6 模块/10 课详细设计（每课 10 要素）、课程与验收对应 | WP-01 / WP-02 |
| 3 | `STAGE36_ROADMAP.md` | 路线位置、前置门槛状态、能力继承表、3 个开发波次、M-0～M-7 里程碑与门禁、项目-课程对应、交付物建议路径 | WP-01 / WP-03 |
| 4 | `FINAL_PROJECT_SPEC.md` | 贯穿项目 `BRIDGE-S36` 定义、统一规范（单位/坐标/原点/命名/层级）、P0–P8 渐进阶段、每阶段检查点；毕业作品硬性规格、验收门 A–J、负向清单 | WP-03 / WP-04 |
| 5 | `TECHNICAL_ARCHITECTURE.md` | 版本锁定基线、数据流、工具分工（做什么/不做什么）、传递矩阵、坐标/单位/相机换算、自动化 vs 人工、防不一致机制、失败与降级、目录结构、许可约束 | WP-05 |
| 6 | `LEARNING_AND_TEACHING_METHOD.md` | 教学原则、难度分级与先修、五段教学法模板与各课落地、Agent 辅助边界、反"Agent 全包"硬规则、考核与通过标准、常见误区 | WP-06 |
| 7 | `ASSET_AND_LICENSE_PLAN.md` | 台账现状 57 条（45 VERIFIED / 9 PENDING / 3 REJECTED）、9 条 PENDING 与 3 条 REJECTED 逐项处理、正式资产规划（S36-A001～A010）、未来素材来源要求、Remotion 许可前置检查 | WP-07 |
| 8 | `VALIDATION_AND_ACCEPTANCE_MATRIX.md` | 五级真实性等级定义与适用性、每级通过条件与证据、TV-01～TV-13 矩阵（当前 13/13 NOT_RUN）、量化阈值、门 A–J、证据分级 E1–E5、当前状态快照 | WP-08 |
| 9 | `STORAGE_AND_RESOURCE_BUDGET.md` | 实测磁盘现状、存储治理规则、正式开发预算（长期保留 0.3–1.0 GB / 硬上限 1.2 GB / 峰值 1.5–2.5 GB / 预警线 3.2 GB / 硬上限 3.5 GB）、每波次新增入库四级分级（≤0.4 GB 正常目标；>0.4 GB 且 ≤0.6 GB 预警并独立审核；0.6 GB 绝对硬上限；>0.6 GB 暂停并申请调整）、保留与可删决策表、每波检查清单 | WP-09 / F-04 |
| 10 | `STAGE36_LAUNCH_APPLICATION.md` | 启动申请：已完成前置条件、尚未解决问题、建议范围、课程规模、最终作品标准、风险与资源、**结论：有条件启动（CONDITIONAL GO）**、启动前条件 C1–C6 | WP-10 |
| 11 | `RISK_REGISTER.md` | 20 项风险（6 高 / 10 中 / 4 低）总表：概率/影响/缓解/早期信号/触发处理；启动前阻断条件；管理节奏 | WP-10 |
| 12 | `EVIDENCE_MANIFEST.json` | 本目录全部交付文件（除 Manifest 自身）的路径、字节数、SHA-256、分类与汇总 | WP-10 |
| 13 | `FIX01_REPORT.md` | `TASK-STAGE36-CURRICULUM-DESIGN-FIX-01` 修正报告：F-01/F-02/F-03 逐项修正结果、全目录一致性扫描摘要、Manifest 验证、Git 保护检查、修正前后差异表、最终 SHA 与文件清单 | FIX-01 |
| 14 | `FIX01_CONSISTENCY_SCAN.md` | 全目录交叉一致性扫描报告（课程/模块/学时、P0–P8↔L01–L10、波次、版本、作品规格、TV 13/13 NOT_RUN、五级等级、台账 45/9/3、Remotion 许可、存储预算、CONDITIONAL GO；含 FIX-02 复核与 F-04 检查项） | FIX-01 / FIX-02 |
| 15 | `FIX02_REPORT.md` | `TASK-STAGE36-CURRICULUM-DESIGN-FIX-02` 修正报告：F-04 每波次入库分级预算修正前后对照、修改文件清单、13 项一致性扫描、Manifest 重建与验证、Git 保护检查、结论 | FIX-02 |
| 16 | `FIX03_REPORT.md` | `TASK-STAGE36-CURRICULUM-DESIGN-FIX-03` 修正报告：F-05 README 文件清单与 F-06 启动申请状态修正前后对照、全目录一致性复核、README 实际文件数量、Manifest 验证命令/结果/退出码、Git 保护检查、未解决问题与限制 | FIX-03 |
| 17 | `FIX04_REPORT.md` | `TASK-STAGE36-CURRICULUM-DESIGN-FIX-04` 修正报告：F-07 启动申请文件数量口径修正、数量冲突处理说明、全目录一致性复核、Manifest 重建与独立验证、Git 保护检查、结论与限制 | FIX-04 |

**数量口径（实测目录扫描，三者一致）**：目录内实际文件 **17 个** = 本清单 **17 项** = `EVIDENCE_MANIFEST.json` 入表 **16 个文件 + Manifest 自身 1 个**。Manifest 不含自身哈希，故入表数比目录总数少 1。

**启动时点构成**：核心课程设计文档 **11 份**（含 `README.md`）+ 修正与审核报告 **5 份**（`FIX01_REPORT.md`、`FIX01_CONSISTENCY_SCAN.md`、`FIX02_REPORT.md`、`FIX03_REPORT.md`、`FIX04_REPORT.md`）+ Manifest **1 份** = **17 份**。

---

## 3. 建议阅读顺序

1. `README.md`（本文件）
2. `STAGE36_LAUNCH_APPLICATION.md`（结论与条件）
3. `STAGE36_CURRICULUM.md` + `STAGE36_ROADMAP.md`（课程与路线）
4. `FINAL_PROJECT_SPEC.md` + `TECHNICAL_ARCHITECTURE.md`（项目与架构）
5. `VALIDATION_AND_ACCEPTANCE_MATRIX.md`（验收标准）
6. `LEARNING_AND_TEACHING_METHOD.md` + `ASSET_AND_LICENSE_PLAN.md` + `STORAGE_AND_RESOURCE_BUDGET.md` + `RISK_REGISTER.md`（教学/合规/资源/风险）
7. `FIX01_REPORT.md` + `FIX01_CONSISTENCY_SCAN.md`（FIX-01 修正结果与全目录一致性扫描，含 FIX-02 复核）
8. `FIX02_REPORT.md`（F-04 每波次入库分级预算修正与验证）
9. `FIX03_REPORT.md`（F-05 README 清单与 F-06 启动申请状态收尾、最终一致性复核与验证）
10. `FIX04_REPORT.md`（F-07 启动申请文件数量口径修正与最终一致性复核）
11. `EVIDENCE_MANIFEST.json`（哈希校验）

---

## 4. 关键结论速览

| 项 | 结论 |
|---|---|
| 课程结构 | **10 课 / 6 模块**（M0 契约 → M1 Blender 场景与镜头 → M2 传递与实时 → M3 Cycles → M4 成片与包装 → M5 综合验收）；教师指导 **28.0 学时**（= 各课学时之和，M5 不单列学时）；学习者总投入约 36–48 小时 = 指导 28.0 学时 + 独立练习/故障注入/项目整合约 8–20 小时（非指导学时，不混淆） |
| 贯穿项目 | `BRIDGE-S36` 三跨连续梁桥，P0–P8 九阶段渐进（0 几何规划 → blockout → 下部/上部/桥面系 → 材质 → 灯光相机 → 跨引擎渲染 → 成片），每阶段留可编辑快照 |
| 最终作品 | 45–60 s / 1920×1080 / 30 fps / H.264；6 章节；≥18 镜；≥120 在镜构件；5 类材质；4 类机位；Cycles 静帧 ≥3 + 短序列 ≥36 实际帧（或降级披露）；Three.js 离线帧 ≥150；字幕 ≥12 条；默认无音频 |
| 技术分工 | Blender 4.5.10：建模/材质/灯光/相机/Cycles；Three.js r160：同源实时查看/回读/QA/离线镜头；Remotion 4.0.550：时间轴/字幕/包装/成片；Node/Python：契约与数值检查；FFmpeg 9.1：客观校验；Cycles CPU 为基线，CUDA 仅极小 smoke；Remotion 核心包（`remotion` / `@remotion/cli` / `@remotion/renderer`）为专有 Remotion License（非 OSI），`@remotion/three` 为 MIT |
| 真实性等级 | 可达 `STRUCTURE_VALIDATED` + 声明范围 `KINEMATICS_VALIDATED` + `VISUAL_VALIDATED` + 表现层跨引擎一致性；**不宣称** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` |
| 当前验收状态 | Stage36 TV-01～TV-13 = **13/13 NOT_RUN**（未启动）；Stage36PipelineValidation PASS 仅为工具链验证，不是 Stage36 验收 |
| 资产台账 | 57 条 = 45 VERIFIED / 9 PENDING / 3 REJECTED（原样继承，未改动）+ 5 条验证专用资产独立统计；`REM-LIC-001` 为带条件 VERIFIED；Remotion 许可资格为生产前置门（C3），非无条件许可 |
| 资源预算 | G 盘唯一位置（禁止为降低统计值转移到其他磁盘）；峰值统计 = 工作树 + `node_modules` + 缓存 + 临时帧 + 正式交付物；预警线 3.2 GB、硬上限 3.5 GB（目标 1.5–2.5 GB）；长期保留 0.3–1.0 GB（硬上限 1.2 GB）；每波次新增入库：目标 ≤ 0.4 GB / > 0.4 GB 预警审核 / 硬上限 0.6 GB / > 0.6 GB 暂停申请调整；G 盘可用 ≥10 GB（当前 20 GB） |
| 风险 | 20 项：6 高（Remotion 许可、Cycles 耗时、跨引擎漂移、教学失效、存储、范围/真实性）、10 中、4 低 |
| 启动建议 | **有条件启动（CONDITIONAL GO）**：需先完成 C1 独立审核、C2 用户授权与正式任务书、C3 Remotion 许可资格确认、C4 依赖安装批准、C5 磁盘确认、C6 无音频策略与开源字体确认；之后按 Wave 1→2→3 分波执行，每波停止等待审核 |

---

## 5. 保护与停止确认

| 项 | 状态 |
|---|---|
| `main` | 未修改（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`） |
| Stage24 归档 | 未修改（`7d619ea0531f01777b3410d651f2c0c25429edde`） |
| Stage25 归档 | 未修改（`0deb0e13a17fe498653f23408901c6418c5f27a3`） |
| Stage35 归档 | 未修改（`0047d59087b8266cf361a6a3bf7d58ee4e126fc0`） |
| 历史 GAP | 未修改（`00_Overview/GAPS.md` 哈希与基线一致） |
| Stage36 正式开发分支 | **未创建** |
| Stage36 正式课程/模型/视频制作 | **未开始** |
| 任务分支 | `audit/stage36-curriculum-design-fix-04`（基于 `audit/stage36-curriculum-design-fix-03` @ `82a999df8ba3e92dbd67fabb9114770a2eb927a4` 的 F-07 数量口径修正）；推送后停止等待独立审核 |
| 新增文件范围 | 仅 `experiments/Stage36CurriculumDesign/` 下 17 个文件（原 12 个 + FIX-01 新增 2 个 + FIX-02 新增 1 个 + FIX-03 新增 1 个 + FIX-04 新增 1 个） |
| 其他磁盘写入 | 无（全部工作树/临时/日志在 G 盘项目根内） |

---

## 6. 校验方式

- 文件完整性：`EVIDENCE_MANIFEST.json` 记录每个交付文件的字节数与 SHA-256（`EVIDENCE_MANIFEST.json` 自身不含自身哈希）。
- 保护检查：`git diff --stat <baseline>..HEAD` 应仅显示 `experiments/Stage36CurriculumDesign/` 新增；受保护分支 SHA 与上表一致。
- 远程校验：`git ls-remote --heads origin` 确认受保护分支与任务分支 SHA。

---

## 7. 修正记录（FIX-01 / FIX-02 / FIX-03 / FIX-04）

- 基线：`audit/stage36-curriculum-design-01` @ `c221d4caa788b3276b1a2cdbfccdbd9a683b87af`；修正分支：`audit/stage36-curriculum-design-fix-01`。
- 本目录文档已按独立审核 F-01 / F-02 / F-03 修正：学时统一 **28.0 学时**（M5 不单列学时）、存储预算统一 **预警线 3.2 GB / 峰值硬上限 3.5 GB / 长期保留 0.3–1.0 GB（硬上限 1.2 GB）/ G 盘可用 ≥10 GB**、Remotion 4.0.550 依赖许可证清单按包区分（核心三包为 Remotion License，`@remotion/three` 为 MIT）。
- 逐项修正结果、前后差异表、Manifest 验证与 Git 保护检查见 `FIX01_REPORT.md`；全目录一致性扫描见 `FIX01_CONSISTENCY_SCAN.md`。
- FIX-02（F-04）：每波次新增入库统一为分级预算——目标 ≤ 0.4 GB / > 0.4 GB 预警并审核 / 绝对硬上限 0.6 GB / > 0.6 GB 暂停并申请调整；详见 `STORAGE_AND_RESOURCE_BUDGET.md` §3.3 与 `FIX02_REPORT.md`。
- FIX-03（F-05 / F-06）：README 文件清单更新为实际 16 项（补入 `FIX02_REPORT.md`、`FIX03_REPORT.md`）、阅读顺序纳入 FIX-02/FIX-03 报告；启动申请第 9 节状态更新为"主体设计完成 → FIX-01 → FIX-02 → FIX-03 收尾与独立审核"的准确阶段历史。详见 `FIX03_REPORT.md`。
- FIX-04（F-07）：启动申请 §2 第 10 项数量口径改为"11 份核心课程设计文档（含 README）+ 5 份修正与审核报告（FIX-01、FIX-01 一致性扫描、FIX-02、FIX-03、FIX-04）+ 1 份 Manifest = 17 个文件"；新增 `FIX04_REPORT.md` 并同步 README 清单、阅读顺序与 Manifest。FIX-03 阶段历史与 CONDITIONAL GO 结论不变。详见 `FIX04_REPORT.md`。
- 本修正不改变 Stage36 启动申请结论（仍为 **CONDITIONAL GO**）；CONDITIONAL GO 只是启动建议，不是用户授权，Stage36 正式开发仍未启动。
