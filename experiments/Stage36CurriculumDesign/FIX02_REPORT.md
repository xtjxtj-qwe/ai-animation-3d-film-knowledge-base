# FIX-02 修正报告（FIX02_REPORT）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-FIX-02`（每波次存储预算一致性修正，仅处理 F-04）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-curriculum-design-fix-01` @ `60376bd317cd1d20df123183452b01f1c711ef32`
- 修正分支：`audit/stage36-curriculum-design-fix-02`
- 性质：**定点修正 + 一致性复核，不是 Stage36 正式开发**。未创建正式开发分支、未创建 `experiments/BridgeProduction01/`、未制作模型/视频、未安装依赖、未修改 main/归档/GAP。
- 主体修正提交：`8d7f16c6b3a40ce61b08e279c85e5683c01e6b59`（回填后生成的最终 HEAD 以分支 HEAD 为准）

---

## 1. F-04 问题定位

| 位置 | 修正前 | 冲突 |
|---|---|---|
| `STORAGE_AND_RESOURCE_BUDGET.md` §3.3 总量控制表 | 「每波次新增入库体积：预算/目标 ≤ 0.4 GB；统一值（硬约束）**0.6 GB**」 | 表述上 `0.4 GB` 是目标、`0.6 GB` 是硬上限，但未定义预警与超限处理，读者易把两者当成两个不同硬上限 |
| `STORAGE_AND_RESOURCE_BUDGET.md` §5 每波次存储检查清单 | 「波次结束通过标准：入库新增 ≤ 0.4 GB；仅新增交付目录」 | 与 §3.3 的 `0.6 GB` 硬上限冲突：同一指标在不同章节有 0.4 / 0.6 两个限制值 |
| README / ROADMAP / LAUNCH / RISK | 未写每波次入库分级，只写总体峰值与长期保留预算 | 缺少可执行的波次级预警/硬上限/审批口径 |

结论：`≤ 0.4 GB` 与 `0.6 GB` 并非数值错误，而是**缺乏分级定义与跨章节同步**，导致审核视角出现互相冲突的限制。

---

## 2. 修正方案（采用分级预算，F-04 建议方案）

| 级别 | 阈值 | 处理规则 |
|---|---|---|
| 正常目标 | 每波次新增入库 ≤ 0.4 GB | 正常推进，波次结束照常提交审核 |
| 预警 | > 0.4 GB 且 ≤ 0.6 GB | 暂停合并，登记新增清单与原因；提交独立审核，审核通过并留痕后方可继续，不得自行扩大 |
| 绝对硬上限 | 0.6 GB | 不得突破 |
| 超限 | > 0.6 GB | 立即暂停并申请预算调整，未获批准不得继续；禁止通过删除正式源工程/学习快照/视频/课程/验收证据，或把文件转移到 G 盘以外磁盘来达标 |

`≤ 0.4 GB` 明确为**目标值**，不是硬上限；`0.6 GB` 为**绝对硬上限**。分级口径在 `STORAGE_AND_RESOURCE_BUDGET.md` §3.3 以独立表格定义，并在 §2.8、§5、§6、§7 及 README / ROADMAP / LAUNCH / RISK 同步。

---

## 3. 修改文件清单

| 文件 | 修改内容 |
|---|---|
| `STORAGE_AND_RESOURCE_BUDGET.md` | 顶部新增 FIX-02 修正说明；§2.8 预算预警补充分级；§3.3 表改写为「目标 ≤ 0.4 / 预警并审核 / 硬上限 0.6」并新增「每波次入库分级预算」四级表；§5 波次结束标准改为指向 §3.3 分级（删除单独「≤ 0.4 GB」硬标准）；§6 新增「每波次入库超预算」风险行；§7 结论补充分级口径 |
| `README.md` | 资源预算行补充分级；任务分支与新增文件数更新为 fix-02 / 15 个；§7 修正记录新增 FIX-02 说明 |
| `STAGE36_ROADMAP.md` | §8 存储约束补充分级；停止条件一处更新为 FIX-01 / FIX-02 定点修正 |
| `STAGE36_LAUNCH_APPLICATION.md` | §2 第 9 行存储治理、§7.1 R-07、§7.2 磁盘行补充分级口径 |
| `RISK_REGISTER.md` | R-07 缓解措施与触发信号补充分级（0.4–0.6 预警审核、> 0.6 暂停申请） |
| `FIX01_CONSISTENCY_SCAN.md` | 标题/基线/分支/扫描对象更新；方法补充 F-04 双向检查；检查项 11 标注 F-02/F-04、新增检查项 13；关键词表新增 `0.4 GB`/`0.6 GB`；差异摘要新增 F-04 行；残留说明补充分级历史引用 |
| `FIX02_REPORT.md` | 本报告（新增） |
| `EVIDENCE_MANIFEST.json` | 全部文件字节数与 SHA-256 重算并重建 |

未修改：`FINAL_PROJECT_SPEC.md`、`LEARNING_AND_TEACHING_METHOD.md`、`ASSET_AND_LICENSE_PLAN.md`、`TECHNICAL_ARCHITECTURE.md`、`VALIDATION_AND_ACCEPTANCE_MATRIX.md`、`STAGE36_CURRICULUM.md`、`FIX01_REPORT.md`（内容保持不变）。

---

## 4. 全目录一致性扫描结果（WP-02）

更新后的 `FIX01_CONSISTENCY_SCAN.md` 覆盖 **13 项**检查，全部 PASS：

| # | 检查项 | 结果 |
|---|---|---|
| 1 | 课程数量、模块数量、28.0 学时、学习者 36–48 小时 | PASS |
| 2 | P0–P8 与 L01–L10 对应 | PASS |
| 3 | 三个波次课程/交付/学时/门禁 | PASS |
| 4 | Blender / Cycles / Three.js / Remotion 版本 | PASS |
| 5 | 45–60 s / 1080p30 / 6 章节 / ≥18 镜 / ≥120 构件 | PASS |
| 6 | 13 项 TV 全部 NOT_RUN（13/13） | PASS |
| 7 | 五级真实性等级边界，0 处正向 PHYSICS/ENGINEERING 声称 | PASS |
| 8 | 57 条资产台账 45/9/3 | PASS |
| 9 | 5 条验证专用资产独立统计 | PASS |
| 10 | Remotion 逐包许可证一致 | PASS |
| 11 | 存储预算与 G 盘唯一写入（F-02 / F-04 修正后） | PASS |
| 12 | 启动申请仍为 CONDITIONAL GO | PASS |
| 13 | **每波次入库预算分级一致（F-04）** | **PASS（FIX-02 修正后）** |

关键词扫描实测：`28.5` 仅出现在 FIX-01 报告/扫描报告的历史引用中，生效文档 0 处；`3.2 GB` / `3.5 GB` / `1.2 GB` / `≥10 GB` 在 5 份生效文档一致；`0.4 GB` / `0.6 GB` 在 5 份生效文档均为分级口径，无「≤0.4 GB 单独作硬上限」残留；`13/13 NOT_RUN`、`45/9/3`、`CONDITIONAL GO` 均未变。

---

## 5. Manifest 重建与验证（WP-03）

- `EVIDENCE_MANIFEST.json`：入表 `14` 个文件（11 份原文档 + FIX-01 报告 + FIX-01 扫描报告 + FIX-02 报告），总计 `238099` 字节；Manifest 自身不含自身哈希。
- 验证方式：逐文件按**精确字节**复算 SHA-256 与字节数，并与 Manifest 记录比对；同时校验文件集合、总数、字节总数、分类统计。**不是**仅验证 JSON 可解析。
- 验证结果：**PASS（逐文件一致）**。
- 换行口径：工作树文件统一 LF 后计算，与仓库 blob 一致（仓库 `core.autocrlf=true`）。

---

## 6. Git 保护检查与停止条件

| 保护对象 | 期望 SHA | 结果 |
|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未修改 |
| Stage24 归档 | `7d619ea0531f01777b3410d651f2c0c25429edde` | 未修改 |
| Stage25 归档 | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 未修改 |
| Stage35 归档 | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 未修改 |
| FIX-01 分支 `audit/stage36-curriculum-design-fix-01` | `60376bd317cd1d20df123183452b01f1c711ef32` | 未修改（基线只读） |
| `00_Overview/GAPS.md` | 与基线 blob 一致 | 未修改 |

- `git diff --check`：无空白错误。
- 变更范围：仅 `experiments/Stage36CurriculumDesign/` 内文件；目录外变更 0。
- 未创建 `learning/bridge-production-01`、未创建 `experiments/BridgeProduction01/`；未制作正式桥梁模型、`.blend`、GLB、Cycles 正式渲染或视频；未安装/升级依赖；未在 G 盘以外创建项目文件、Worktree、缓存或临时输出；未删除任何未确认成果或历史证据。
- 完成后推送 `audit/stage36-curriculum-design-fix-02` 并**立即停止**，等待 ChatGPT 独立审核。

---

## 7. 结论

- **F-04 RESOLVED**：每波次新增入库体积统一为分级预算，目标/预警/硬上限/超限审批四级定义清晰，§3.3 与 §5 不再冲突，全目录 5 份生效文档一致。
- 启动申请结论仍为 **CONDITIONAL GO**，未改变。
- **即使 FIX-02 审核通过，也不代表 Stage36 获得启动授权**；不得自行启动 Stage36 正式开发或归档。
