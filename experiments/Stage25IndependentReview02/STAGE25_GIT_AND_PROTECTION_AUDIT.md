# Stage 25 Git 基线、历史保护与 Stage 24 状态复核

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`（WP-01、WP-02、WP-08）
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 被审核 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具：Git `2.56.0.windows.3`、Node `v22.23.2`、PowerShell `7.6.4`
- 实际命令与退出码：
  - `node experiments/Stage25IndependentReview02/scripts/review02_gap_protection_audit.mjs` → exit `0`（日志 `evidence/logs/review02_gap_protection_audit.out.log`，结果 `evidence/gap_and_protection_audit.json`）
  - `git -C E:\stage25-review02-wt ls-remote origin`（脚本内执行）→ exit `0`
  - 以下 `git grep`/`git cat-file`/`git show` 只读命令均完成；完整输出 `evidence/stage24_status_scan.txt`
- 证据：`evidence/gap_and_protection_audit.json`、`evidence/stage24_status_scan.txt`
- 未执行：未在审核前预先创建远程审核分支；未修改任何受保护分支/文件；`main` 上旧版 `GAPS.md` 仅作引用核验，不作为保护基线（见 §3.4）。

## 1. 远程分支与 SHA 基线（2026-12-20 `git ls-remote origin`）

| 远程分支 | 远程 SHA | 任务书要求 | 核验 |
|---|---|---|---|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 固定基线 | 匹配 |
| `learning/bridge-foundation-02`（Stage 24 开发） | `7af74da443627712e10b94d992b08f886a38a01f` | 状态核实链路 | 匹配 |
| `audit/stage24-status-verification-01` | `91135816a9c46475521b7c9d4c33eec468550478` | Stage 24 状态核实依据 | 匹配 |
| `learning/bridge-foundation-03`（Stage 25 原始开发） | `03b745f1b84bd53221c5451332bc27abe4ed5219` | 原始 Stage25 HEAD | 匹配 |
| `audit/stage25-independent-review-01` | `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6` | 上一轮独立审核 | 匹配 |
| `audit/stage25-review-fix-01`（被审核） | `c6724800350ec4b1cc909396a5e24240e6b4f1e6` | 修复后精确 HEAD | 匹配 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | Stage 35 归档保护 | 匹配 |
| `audit/post-stage35-roadmap-fix-02` | `4f9c2f2a7c90e2bc3b22035a7d96f89070966357` | 参考 | 存在 |
| `audit/stage25-independent-review-02` | 推送前不存在（`null`） | 本次新建 | 推送前无冲突 |

- `origin/audit/stage25-review-fix-01` 远程 SHA 与任务书被审核 SHA 一致；若 HEAD 变化本应停止，本次未变化。
- 远程列出的相关受保护分支无 `archive/stage25*`、无 `archive/stage24*`，Stage 35 归档 SHA 保持 `0047d590…`。

## 2. Git 提交关系与历史完整性

审核脚本验证结果（`evidence/gap_and_protection_audit.json`）：

- `git merge-base --is-ancestor 37ba646… c672480…` → **true**（修复分支严格从上一轮审核提交派生）。
- `git merge-base --is-ancestor 03b745f… 37ba646…` → **true**（原始 Stage 25 开发提交是上一轮审核提交祖先）。
- `37ba646..c672480` 共 **5** 个提交、**0** 个合并提交；逐提交父提交检查均为单父且首尾相接：

```text
03b745f (Stage25 原始开发)
  └─ 37ba646 (round-1 independent review)
       └─ 64dbf10 docs(bridge): correct stage 24/25 status and audit metrics (FIX-01 A-E,F-I)
            └─ 6c6fb1d test(bridge): strengthen stage 25 assertions and add fix01 regression tests
                 └─ 60fc0a4 docs(audit): add stage 25 review fix reports and verification evidence
                      └─ 2aab52f docs(audit): add raw stage 25 fix validation logs (force add ignored *.log)
                           └─ c672480 docs(audit): sync stage 25 fix report commit metadata
```

- 单父线性链 + 父提交逐级匹配，无 merge、无 squash/filter/重写迹象；受保护分支（上一轮审核、原始开发、Stage24 核实、Stage35、main）远程 SHA 均与任务书一致，未观察到 force-push 改写旧引用。
- 修复分支工作区在被审核 SHA 初始状态干净（`git status --porcelain` 仅本次审核新增目录）。

### 变更文件清单（`git diff --name-status 37ba646..c672480`，共 30 个）

**允许修改的核心文件（8 个）**

| 状态 | 路径 | 归属 |
|---|---|---|
| M | `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` | F-01 文档修复 |
| M | `experiments/BridgeFoundation01/README.md` | F-01/F-02 文档修复 |
| M | `experiments/BridgeFoundation01/STAGE25_REPORT.md` | F-03～F-10 文档与统计口径 |
| M | `experiments/BridgeFoundation01/src/validation/stage25_checks.js` | F-06/F-10 验证逻辑补强 |
| M | `experiments/BridgeFoundation01/tests/stage25_browser_qa.mjs` | F-06/F-09 测试补强 |
| M | `experiments/BridgeFoundation01/tests/stage25_extra_tests.mjs` | F-06 测试补强 |
| A | `experiments/BridgeFoundation01/tests/stage25_fix01_tests.mjs` | F-06 新增回归测试 |
| A | `experiments/BridgeFoundation01/tests/stage25_review_fix_helpers.mjs` | F-06 新增断言助手 |

**新增修复报告/证据（22 个，全部位于 `experiments/Stage25ReviewFix01/`）**

- 5 份报告：`README.md`、`STAGE25_REVIEW_FIX_REPORT.md`、`STAGE25_FIX_VALIDATION_REPORT.md`、`STAGE25_PROTECTION_AUDIT.md`、`STAGE25_FIX_EVIDENCE_LEDGER.md`
- 1 个 manifest：`evidence/EVIDENCE_MANIFEST.json`
- 8 个原始日志：`evidence/logs/stage25_{blender_check.py,browser_qa.mjs,capture_animations.mjs,check_documents.mjs,export_model_dump.mjs,extra_tests.mjs,fix01_tests.mjs,run_model_checks.mjs}.log`
- 8 个结果：`evidence/{stage25_fix01_tests_report.json,verification_summary.json}` + 6 个 `evidence/validation_rerun/stage25_*.json`

**结论**：无额外未披露文件；无删除文件；被审核分支未修改 Stage 24 原始资产、Stage 25 原始模型/视频/截图、Stage 35 归档、`00_Overview/GAPS.md`。

## 3. 保护边界对照（`37ba646..c672480` 与原始资产）

命令：`git diff --name-status 37ba646..c672480 -- 00_Overview/GAPS.md experiments/Stage24StatusVerification experiments/Stage35 experiments/Stage25IndependentReview experiments/BridgeFoundation01/assets experiments/BridgeFoundation01/renders experiments/BridgeFoundation01/logs experiments/BridgeFoundation01/validation experiments/ArchitectureFoundation05` → 输出为空（无差异）。

| 保护对象 | 核验结果 |
|---|---|
| `00_Overview/GAPS.md` | 无 diff；且 `03b745f`、`37ba646`、`c672480` 三处文本逐字节一致 |
| Stage 24 原始资产 / 核实分支 | 未修改；核实分支 `91135816` 本身保持原 SHA |
| Stage 25 原始模型/视频/截图/logs/validation | `git diff --name-status 03b745f..c672480 -- experiments/BridgeFoundation01/{assets,renders,logs,validation}` 为空；原始 `blend`、`stage25_model_dump.json`、3 段 MP4 的 Git blob 在 `03b745f`、`37ba646`、`c672480` 三处完全相同：`blend=1f3500ab…`、`dump=bba4dc43…`、`anim=ecdd35fe…`、`conb=06208ab1…`、`asm=b4fcbadde…` |
| Stage 35 归档 | 远程 `archive/stage35-ero-07` = `0047d590…` 未变；无 diff |
| 上一轮审核报告 | `experiments/Stage25IndependentReview/**` 未修改（仅从原始开发版看为新增保留，修复范围内无 diff） |
| `main` | `2e090561…` 未变 |
| 原 `knowledge/stage25/**`、`lessons/BRDG-09..14` | 本轮修复未改动；课程内容审核见 `STAGE25_COURSE_CONTENT_AUDIT.md` |

补充：`git diff --name-status 03b745f..c672480` 中 `experiments/BridgeFoundation01/{assets,renders,logs,validation}` 及 `00_Overview/GAPS.md` 均无变化；`Stage25ReviewFix01` 和 `Stage25IndependentReview` 目录为修复/审核新增报告，不属于原始技术资产覆盖。原始 `blend` 在测试 worktree 被 Blender 重新保存后哈希改变，但审核/修复分支提交资产 blob 未变化（见 `STAGE25_ASSET_AND_SCENE_AUDIT.md` §3）。

## 4. WP-02 Stage 24 状态专项（硬性门槛）

### 4.1 全库状态声明扫描

在 `c672480` 树执行（排除前轮审核/修复报告目录 `experiments/Stage25IndependentReview`、`experiments/Stage25ReviewFix01`）：

- `git grep -n "独立审核通过"` 仅命中 4 个文件、7 行，全部为**否定句、历史删除说明、未来条件句或黑名单测试代码**，无正向状态声明：
  1. `experiments/BridgeFoundation01/README.md:5`：`...不得写成“独立审核通过”`（否定句）
  2. `experiments/BridgeFoundation01/STAGE25_REPORT.md:197`：`已删除 Stage 24 “独立审核通过/待正式归档”等无证据表述`（历史修复说明）
  3. `experiments/BridgeFoundation01/knowledge/stage24/05_validation_truthfulness_and_roadmap.md:56`：`后续需独立审核通过后再进入正式归档流程`（未来条件，非已通过陈述）
  4. `experiments/BridgeFoundation01/tests/stage25_fix01_tests.mjs:32-34`：黑名单正则 `!/独立审核通过|待正式归档/`（测试代码）
- `git grep -n "待正式归档"` 仅命中 `STAGE25_REPORT.md:197`（历史修复说明）与 `stage25_fix01_tests.mjs:32-34`（黑名单），均为否定/历史语境。
- 相关历史索引/路线图文档（`00_Overview/CHANGELOG.md`、`INDEX.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`STAGE24_REPORT.md`、`STAGE24_GAPS.md`）提到 Stage 24 均为“开发完成 / 待独立审核”或“未正式归档”，没有“审核通过/已归档”正向表述。

### 4.2 关键文件逐项确认

| 文件 | 实际内容 | 判定 |
|---|---|---|
| `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` L3 | Stage 24：开发完成，**独立审核状态尚未核实 `REVIEW_STATUS_UNVERIFIED`**，等待正式独立审核，尚未正式归档；依据 `Stage24StatusVerification` 报告 + 核实分支 `audit/stage24-status-verification-01` @ `91135816…` | 符合 |
| 同文件 L13～16（BRDG-05～08 行） | 全部为“开发完成，REVIEW_STATUS_UNVERIFIED，等待正式独立审核，未归档” | 符合 |
| 同文件 L29（Stage 24 状态表） | “开发完成，独立审核状态尚未核实（REVIEW_STATUS_UNVERIFIED），等待正式独立审核；尚未正式归档” | 符合 |
| `experiments/BridgeFoundation01/README.md` L5 | Stage 24 状态 `REVIEW_STATUS_UNVERIFIED`；明确“状态核实任务完成不等于 Stage 24 技术审核通过，不得写成‘独立审核通过’” | 符合 |
| `experiments/BridgeFoundation01/README.md` L1/L58/L132 | 标题为“Stage 24 开发完成待独立审核”；“当前实际状态：Stage 24 开发完成、`REVIEW_STATUS_UNVERIFIED`”；§6 同口径 | 符合 |
| `experiments/BridgeFoundation01/STAGE25_REPORT.md` L3、L187、L197～198 | 基线注明“Stage 24 审核状态仍为 `REVIEW_STATUS_UNVERIFIED`”；Stage 25 为“开发完成 / 独立审核修复/复审待完成，未正式归档”；说明已纠正总索引错误 | 符合，且未把 Stage24 核实误当审核 |

### 4.3 状态核实报告性质核验

- `experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md` 在分支 `audit/stage24-status-verification-01` @ `91135816a9c46475521b7c9d4c33eec468550478` 中存在，blob `84300d20dfad4ea0169084e249884c7cffeba683`。
- 报告开头明确：任务 `TASK-STAGE24-STATUS-VERIFICATION-01`（**状态核实，不是补做审核、不是归档**）。
- 最终判定：`REVIEW_STATUS_UNVERIFIED`；未找到独立审核任务书、审核报告、审核者/日期、被审核 SHA 或独立复核测试记录；Stage 24 开发期自测证据存在但“不构成独立审核”。
- 该报告没有被误当成技术审核报告；文档引用时均标注“状态核实依据”，并强调状态核实≠审核通过。
- **追溯细节（非阻塞）**：该报告文件当前仅存在于核实分支，不在 `c672480` 树中；`git cat-file -t c672480:...` 返回不存在，文档通过分支名 + SHA 提供可追溯引用（`git show 91135816:...` 可读取）。不构成虚假审核声明或门槛失败，但已列为披露限制。

### 4.4 门槛结论

**WP-02 通过**：未发现任何残留的、无证据的 Stage 24“独立审核通过/待正式归档”正向声明；Stage 24 保持 `REVIEW_STATUS_UNVERIFIED` 且未标记正式归档。硬性门槛未触发失败。

## 5. WP-08 GAP 保护复核

只读脚本 `review02_gap_protection_audit.mjs` 独立解析 `00_Overview/GAPS.md`：

| 指标 | 结果 |
|---|---|
| 文件字节数（候选） | 109,668 bytes |
| GAP 行总数 / 唯一 ID 数 | **181 / 181**（无重复） |
| 缺号 | 1～181 范围内无缺号，最大 GAP-181 |
| 状态统计 | **OPEN 174 / CLOSED 7** |
| 历史 GAP（1～173） | 173 条；其中 7 条原有 CLOSED：GAP-001～005、GAP-017、GAP-063；其余 166 条全部 OPEN；无历史状态变化 |
| GAP-174～181 | 全部 **OPEN**（施工、桥面附属、桥型、环境、装配、动画、综合、跨领域/工程共 8 条） |
| 与 `37ba646`（上一轮审核基底）比较 | 文本逐字节一致；新增 0、删除 0、状态变化 0、文本变化 0 |
| 与 `03b745f`（Stage25 原始开发）比较 | 文本逐字节一致；新增/删除 0 |
| 与 `origin/main` `2e090561` 比较 | `main` 的 GAPS.md 仅 5 行旧版基线，**不作为 Stage25 保护比较基线**；保护结论以上述分支区间逐字节一致为准 |

- 未发生意外关闭、合并、删除或重编号；Stage 24/Stage 25 相关 GAP 保持原状态；Stage 35 归档引用未变化（远程分支未变动且修复区间无 diff）。
- 本轮审核未修改 GAP 文件（见最终提交文件清单）。

## 6. 工具/命令/未执行项摘要

- 全部 Git 读取均在审核 worktree 执行，不写仓库（除新增审核目录外）；`git ls-remote origin` 为只读网络查询。
- 未执行任何 force-push 检测的服务器日志审计（无法访问远端 reflog）：改为对远程 refs 的当前 SHA 与本地提交祖先/单父链/任务书锚点做交叉核对，未发现历史重写迹象；此为 Git 审计固有限制并如实说明。
- 未在 `main` 或受保护分支上运行写命令；未 checkout/切换主工作树（主工作树 dirty terrain 文件未触碰）。