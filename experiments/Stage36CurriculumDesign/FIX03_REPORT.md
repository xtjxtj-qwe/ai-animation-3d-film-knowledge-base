# FIX-03 修正报告（FIX03_REPORT）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-FIX-03`（README 文件索引与启动申请状态收尾）
- 日期：2026-12-20（Asia/Shanghai）
- 精确基线：`audit/stage36-curriculum-design-fix-02` @ `837f48eeeb14ea067d19c23a1f2ac440c5bd5118`
- 新分支：`audit/stage36-curriculum-design-fix-03`
- 性质：**最后一轮文档一致性修正**。不重新设计课程、不重新执行工具链验证、不启动 Stage36 正式开发。
- 主体修正提交：`2113323ef36b2af32a6598b0d591c344cd676bcf`（回填后最终 HEAD 以分支 HEAD 为准）

---

## 1. F-05 / F-06 修正前后对照

| 项 | 修正前 | 修正后 |
|---|---|---|
| **F-05 README 文件清单** | 标题写「交付文件清单（14 项）」，实际目录已有 15 个文件；清单缺 `FIX02_REPORT.md`，也未含本轮新增的 `FIX03_REPORT.md`；存储预算文件说明只有总体预算，无每波次入库分级 | 标题改为「交付文件清单（16 项）」；补入 `FIX02_REPORT.md`（第 15 项）与 `FIX03_REPORT.md`（第 16 项）；`FIX01_CONSISTENCY_SCAN.md` 说明补注「含 FIX-02 复核与 F-04 检查项」；`STORAGE_AND_RESOURCE_BUDGET.md` 说明写入每波次入库四级分级；阅读顺序由 8 步扩为 10 步，纳入 FIX-02 / FIX-03 报告；「修正记录」标题改为「FIX-01 / FIX-02 / FIX-03」并保留全部历史记录 |
| **F-05 数量口径** | 清单 14 项、目录 15 个、Manifest 入表 14 个，三者未对齐说明 | 实测目录扫描确认 **16 个文件** = 清单 **16 项** = Manifest 入表 **15 个 + Manifest 自身 1 个**；在 README §2 后显式写出三者口径，说明 Manifest 不含自身哈希故入表数少 1 |
| **F-06 启动申请第 9 节** | 最后一条写「任务在推送 `audit/stage36-curriculum-design-fix-01` 后立即停止……」，把 FIX-01 当作当前最后任务状态，已过期 | 改为准确阶段历史：主体设计完成 → FIX-01 修正 F-01/F-02/F-03 → FIX-02 修正 F-04 → 当前处于 FIX-03 收尾与独立审核阶段；明确 CONDITIONAL GO 只是启动建议、**不是用户授权**；Stage36 正式开发仍未启动；不得创建 `learning/bridge-production-01` 与 `experiments/BridgeProduction01/` |

未删除任何历史修正记录；F-01 / F-02 / F-03 的历史条目与基线 SHA 均保留。

---

## 2. 修改文件清单

| 文件 | 修改内容 |
|---|---|
| `README.md` | 分支/基线元信息更新为 fix-03 与本轮基线；清单 14→16 项，补入 FIX02/FIX03 报告；存储预算说明补入四级分级；新增数量口径说明；阅读顺序 8→10 步；保护确认中的任务分支与文件范围更新；修正记录标题覆盖三轮并补 FIX-03 条目 |
| `STAGE36_LAUNCH_APPLICATION.md` | §9 声明最后一条替换为阶段历史说明（3 条），明确 CONDITIONAL GO 非授权、正式开发未启动、禁止创建正式开发分支与目录 |
| `FIX03_REPORT.md` | 本报告（新增） |
| `EVIDENCE_MANIFEST.json` | 全目录实际扫描后重建，入表 15 个文件 |

未修改其余 12 个文件（11 份原文档中的其他文件 + FIX01_REPORT + FIX01_CONSISTENCY_SCAN + FIX02_REPORT 内容不变）。

---

## 3. 全目录一致性复核（14 项）

| # | 检查项 | 结果 |
|---|---|---|
| 1 | 课程 10 课、6 模块、28.0 教师指导学时 | PASS |
| 2 | 学习者总投入 36–48 小时 | PASS |
| 3 | 45–60 s / 1080p30 / 6 章节 / ≥18 镜 / ≥120 在镜构件 | PASS |
| 4 | TV-01～TV-13 全部 NOT_RUN（13/13） | PASS |
| 5 | 真实性等级边界不变，无 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 正向声称 | PASS |
| 6 | 资产台账 57 条 = 45 VERIFIED / 9 PENDING / 3 REJECTED | PASS |
| 7 | Remotion 核心三包许可与 `@remotion/three` MIT 区分不变 | PASS |
| 8 | 峰值预警 3.2 GB、峰值硬上限 3.5 GB | PASS |
| 9 | 长期保留 0.3–1.0 GB，硬上限 1.2 GB | PASS |
| 10 | G 盘可用空间最低 10 GB | PASS |
| 11 | 每波次入库四级分级（≤0.4 目标 / >0.4 预警审核 / 0.6 硬上限 / >0.6 暂停申请） | PASS |
| 12 | 启动申请仍为 CONDITIONAL GO | PASS |
| 13 | README 文件清单与实际目录逐项一致（16/16/15+1） | PASS |
| 14 | 启动申请不再引用 FIX-01 为当前最后任务状态（过期声明 0 命中） | PASS |

关键词实测：`28.5` 在生效文档 0 处（仅 FIX-01 报告/扫描报告历史引用）；`PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 的所有命中均在「不宣称 / 不可达 / 验收 FAIL / ≠」等禁止或定义语境，0 处正向声称；过期声明模式 `推送 audit/stage36-curriculum-design-fix-01` / `FIX-01 后立即停止` 命中 **0**。

**记录但不扩大修订范围**：`FINAL_PROJECT_SPEC.md` 第 117 行与 `VALIDATION_AND_ACCEPTANCE_MATRIX.md` 第 27–28 行含上述两个等级词，但均为「全库检索无声称」「不可达」「上一等级 ≠ 下一等级」的禁止/定义语境，属标准定义所需，非正向声称，故不修改。

---

## 4. README 实际文件数量（目录扫描）

- 实际文件总数：**16**（含 `EVIDENCE_MANIFEST.json`）
- 清单条目数：**16**
- Manifest 入表文件数：**15**（不含 Manifest 自身）
- 构成：11 份原始课程设计文档（含 README）+ `FIX01_REPORT.md` + `FIX01_CONSISTENCY_SCAN.md` + `FIX02_REPORT.md` + `FIX03_REPORT.md` + `EVIDENCE_MANIFEST.json` = 16

---

## 5. Manifest 重建与验证

- 重建方式：对 `experiments/Stage36CurriculumDesign/` 实际扫描，对除 Manifest 自身外的每个文件记录相对路径、精确字节数、SHA-256 与分类；使用 LF 字节口径（与仓库 Git blob 一致）。
- 结果：入表 `15` 个文件，总计 `248841` 字节；文件集合无遗漏、无多余；总文件数、总字节数、分类统计逐项一致。
- **独立验证命令**（Python 内联，重建后重新运行）：
  - `python` 脚本：读取 `EVIDENCE_MANIFEST.json` → 对 `files[]` 逐项以 `sha256(open(path,'rb').read())` 复算字节数与哈希并比对 → 校验目录实际文件集合 == Manifest 列表集合 → 校验 `summary.total_files == len(files)` → 校验 `summary.total_bytes == sum(bytes)` → 校验每个分类的 `files`/`bytes` 汇总 → 退出码 `0` 时打印 `VERIFY PASS`。
  - 另以 `git show HEAD:<path>` 取仓库 blob 字节，逐文件复算 SHA-256 并与 Manifest 比对。
- 验证结果：**VERIFY PASS**；`blob-vs-manifest: PASS`；退出码：**0**。
- 未采用「仅解析 JSON 即宣称通过」的做法。

---

## 6. Git 保护检查

| 保护对象 | 期望 SHA | 结果 |
|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未修改 |
| Stage24 归档 | `7d619ea0531f01777b3410d651f2c0c25429edde` | 未修改 |
| Stage25 归档 | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 未修改 |
| Stage35 归档 | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 未修改 |
| FIX-02 基线分支 | `837f48eeeb14ea067d19c23a1f2ac440c5bd5118` | 未修改（只读基线） |
| 历史 GAP（`00_Overview/GAPS.md`） | 与基线 blob 一致 | 未修改 |
| Stage36 Pipeline Validation / Preflight | 未触碰 | 未修改 |

- `git diff --check`：退出码 0，无空白错误。
- 变更范围：仅 `experiments/Stage36CurriculumDesign/` 内文件；目录外变更 0。
- 是否创建 Stage36 正式开发分支：**否**（未创建 `learning/bridge-production-01`）。
- 是否创建 `experiments/BridgeProduction01/`：**否**。
- 未制作正式桥梁模型/视频、未安装或升级依赖、未删除历史证据、未在 G 盘以外创建项目文件/工作树/缓存/日志/临时文件、未为通过存储检查删除正式成果或转移磁盘。

---

## 7. 结论与限制

- **F-05 RESOLVED**：README 清单、数量口径、阅读顺序与修正记录标题全部与实测目录一致。
- **F-06 RESOLVED**：启动申请第 9 节改为准确阶段历史，明确 CONDITIONAL GO 非授权、正式开发未启动。
- 启动申请结论仍为 **CONDITIONAL GO**，未改变。
- 未解决问题/限制：Times 等外部依赖安装、Remotion 许可主体资格、正式任务书与用户授权仍未闭环（属启动条件 C1–C6，非本任务范围）；本任务只做文档一致性收尾，不构成 Stage36 启动授权。完成后推送并**立即停止**，等待 ChatGPT 独立审核；不合并、不归档、不启动 Stage36。
