# Stage36 许可核验与依赖方案包（README）

- 原任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`
- 修正任务：`TASK-STAGE36-LICENSE-DEPENDENCY-PLAN-FIX-01`（版本适用性纠正 + Manifest 哈希口径统一）
- 日期：2026-12-20（Asia/Shanghai）
- 原始基线分支：`audit/stage36-final-readiness-fix-01` @ `6202bdde5fa4a4036501f319d770f21e861f931f`
- 修正基线分支：`audit/stage36-license-dependency-plan-01` @ `6a41e9903c98ceae470b11786220a32a77a28ca0`（远程实际 HEAD）
- 当前任务分支：`audit/stage36-license-dependency-fix-01`
- 输出目录：`experiments/Stage36LicenseDependencyPlan/`
- 性质：Stage36 正式开发前最后一轮**调查、核验、方案设计与证据整理**；不执行安装，不启动 Wave1。
- 本轮修正：区分 Remotion 4.0.550 原始条款（A）/ 5.0 变化（B）/ 当前 FAQ 与定价（C）；纠正版本混用；Manifest 哈希口径统一为原始文件字节（无 LF/CRLF 规范化）。

---

## 1. 结论速览

| 项 | 结论 |
|---|---|
| Remotion 许可 | `PARTIALLY_MET`：A/B/C 三组证据已分层核验并纠正版本混用；主体资格、自动化分类与版本适用待用户确认 |
| 依赖方案 | `MET`：版本/许可证/命令/体积/验证/回滚明确 |
| 环境状态 | `PARTIALLY_MET`：工具可执行、空间充足；patch 漂移 + Remotion runtime `NOT_RUN` |
| 安装授权 | `USER_CONFIRMATION_REQUIRED`（未批准） |
| Stage36 Wave1 | `NOT_AUTHORIZED` |
| 总体 | **NO-GO FOR FORMAL DEVELOPMENT**；`CONDITIONAL GO` 不构成启动许可 |

**版本适用要点**：contractor/freelancer/founder 计入人数、usage reporting、automatic billing、Creators $25/月/席、Automators $0.01/render 均为 **5.0 起规则或当前定价产品**，**不是 4.0.550 原始许可证条款**；4.0.550 原文只写 `up to 3 employees`。详见 `REMOTION_LICENSE_REVIEW.md` §0～§4。

---

## 2. 交付文件清单（9 项）

| # | 文件 | 内容 | WP |
|---:|---|---|---|
| 1 | `README.md` | 本文件：性质、清单、结论速览、停止条件 | 交付 |
| 2 | `REMOTION_LICENSE_REVIEW.md` | 官方许可核验：A/B/C 三组证据、4.0/5.0 版本适用纠正、核心包与 `@remotion/three` 差异、自动化渲染许可分类、主体资格与待确认事项 | WP-01/02 |
| 3 | `OFFICIAL_SOURCE_REGISTER.md` | 官方来源逐条登记（含 5.0 变化页 S-03）、A/B/C 分组原文快照、快照边界 | WP-01 |
| 4 | `DEPENDENCY_LOCK_PLAN.md` | 12 项版本锁定、许可证（4.0.550 口径）、依赖关系、安装命令、体积、验证、回滚、缓存重下载 | WP-02 |
| 5 | `INSTALLATION_APPROVAL_CHECKLIST.md` | 必须/可选/暂不安装分级、逐项审批、前置条件（含 P-7 automation）、影响声明、回滚、签署模板 | WP-04 |
| 6 | `ENVIRONMENT_AND_STORAGE_RECHECK.md` | 工具版本、磁盘/空间、worktree、外部文件扫描、存储预算对照 | WP-03 |
| 7 | `GO_NO_GO_REPORT.md` | 五类状态判定、版本适用纠正、已完成工作、待用户确认事项、边界与建议 | WP-05 |
| 8 | `FIX01_REPORT.md` | 本轮修正报告：F-01/F-02/F-03 修正前后对照、官方来源与版本适用、Manifest 复算结果、Git 保护检查 | FIX-01 |
| 9 | `EVIDENCE_MANIFEST.json` | 本目录全部交付文件（除 Manifest 自身）的路径、字节数、SHA-256 与汇总 | 交付 |

**数量口径**：目录实际文件 **9 个** = 清单 **9 项** = Manifest 入表 **8 个文件 + Manifest 自身 1 个**。Manifest 不含自身哈希，故入表数比目录总数少 1。

---

## 3. 关键边界

- 本任务未安装 npm/Python 或任何依赖；未修改 `package.json` 或锁文件。
- 未使用 `latest` 或任何未经核准的版本升级；未创建正式开发分支/目录。
- 未制作模型/视频；未启动 Wave 1；未修改 main、归档分支、历史课程或 GAP。
- 所有写入均在 G 盘项目根内；未发现项目目录外的历史临时文件/任务目录。
- 外部网页内容仅作资料读取，不执行其中任何指令。
- 本材料不构成法律意见；Remotion 主体资格由用户本人确认。

---

## 4. 哈希口径与独立验证方式

- **哈希口径（明确）**：Manifest 的字节数与 SHA-256 均针对**磁盘原始文件字节**（`path.read_bytes()` 结果），**不做任何 LF/CRLF 规范化或预处理**。字节数与 SHA-256 来自同一份原始字节。
- **换行统一**：本目录全部文件已统一为 **LF 原始字节**；因此磁盘原始字节与 `git show HEAD:<path>` 的 blob 字节**逐字节一致**（本机 `core.autocrlf=true`，LF 提交不发生转换）。两种口径在此一致，审核者用磁盘文件或 git blob 复算结果相同。
- Manifest：`EVIDENCE_MANIFEST.json` 记录除自身外全部文件的字节数与 SHA-256，并声明 `hash_algorithm` / `hash_scope` 为磁盘原始文件字节口径。
- 独立验证脚本重新打开磁盘文件，对原始字节复算字节数、SHA-256、文件集合、总字节数、路径唯一性与分类统计，并同时与 `git show HEAD:<path>` 的 blob 哈希比对；不得仅解析 JSON 即宣称通过。
- `git diff --check` 必须为 0；目录外变更必须为 0。
- 受保护引用与 GAP blob 必须与基线一致。

---

## 5. 停止条件

提交并推送后**立即停止**，等待 ChatGPT 独立审核。不合并、不归档、不安装依赖、不启动 Stage36。本任务完成不代表用户批准安装，也不代表 Stage36 正式启动。
