# 审计修订记录（TASK-POST-STAGE35-ROADMAP-AUDIT-FIX-01 / FIX-02）

> 修订日期：2026-12-20 ｜ FIX-01 修订基线：`audit/post-stage35-roadmap-01` @ `cc2c7abc06866d3591d30a698f1601aa07874811`（自 `archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0`）；FIX-02 修订基线：`audit/post-stage35-roadmap-fix-01` @ `7ccb7bd546c8d2875383598587d57d83d0ddbdc2`
> 修订分支：FIX-01 `audit/post-stage35-roadmap-fix-01`；FIX-02 `audit/post-stage35-roadmap-fix-02` ｜ 性质：仅修订/新增 `experiments/PostStage35RoadmapAudit/` 下审计报告；不修改任何既有项目文件、课程、资产、代码、测试、GAP、归档分支或 `main`
> 说明：原始审计报告保留在 `audit/post-stage35-roadmap-01` 分支作为历史记录（本 FIX-01 未改写该分支提交历史）；本文件记录修订前的错误表述、证据核查结果与修订后口径。本次提交 SHA 与最终远程 HEAD 由交付消息报告（不在提交内预写自身 SHA）。

## 1. 修订任务与范围

`TASK-POST-STAGE35-ROADMAP-AUDIT-FIX-01` 要求在原始审计（GATE A～E，`audit/post-stage35-roadmap-01` @ `cc2c7ab…`）基础上做定点修订：

| 编号 | 修订项 | 结论 |
|---|---|---|
| FIX-A | 核实 Stage24 独立审核状态 | **无法核实 → `REVIEW_STATUS_UNVERIFIED`**；撤回“索引称审核通过/审核通过未归档”的认定；不得写成已通过独立审核或已归档 |
| FIX-B | 确认 Stage25 状态 | 保持 **`DEVELOPMENT_COMPLETE_PENDING_INDEPENDENT_REVIEW`**；与 `STAGE25_REPORT.md`、`STAGE25_GAPS.md` 原始报告一致 |
| FIX-C | Stage36 启动门槛 | 由“建议前置澄清（非永久阻塞）”改为**五项硬性依赖**；FIX-02 进一步建立逐项状态矩阵（1–3 `NOT_MET`、4 `MET_FOR_CURRENT_AUDIT / REVALIDATE_BEFORE_STAGE36`、5 `PARTIALLY_MET`）；五项未全部达到要求，Stage36 当前不得启动（详见 §9） |
| FIX-D | Cycles 降级/插值规则与帧数-帧率-时长口径 | 新增 GATE D §7.1 六条硬性规则；短序列口径统一为 **1280×720、12 fps、≥3 s、≥36 个实际渲染帧**（3 s=36 帧、5 s=60 帧；降级须披露实际覆盖） |
| FIX-E | 路线文档版本元数据 | 登记 `MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 顶部信息表 `V1.9` 与正文变更记录 `V3.9`（2026-12-20）不一致，以及进度板 BRDG 行“Stage25 待开展”与实际的偏差；只登记不修改 |

## 2. FIX-A：Stage24 独立审核状态核查

### 2.1 核查到的原始文档状态（互相矛盾）

| 文件/位置 | 原文/状态 |
|---|---|
| `experiments/BridgeFoundation01/STAGE24_REPORT.md` L10、L139 | “开发完成/待独立审核” |
| `experiments/BridgeFoundation01/README.md` | Stage24 开发完成/待独立审核（未写审核通过） |
| `00_Overview/INDEX.md` L8、L2687 | 开发完成/待独立审核 |
| `00_Overview/CHANGELOG.md` L186、L188 | 开发完成/待独立审核 |
| `00_Overview/GAPS.md` L239–254 | 待独立审核/未归档口径，无审核通过记录 |
| `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` L319 | Stage24 开发完成/待独立审核 |
| `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` L3、L13–16、L29 | “独立审核通过，尚未正式归档/待正式归档”——全仓库唯一写“审核通过”的位置 |

### 2.2 唯一“审核通过”文字的来源

- 提交：`03b745f1b84bd53221c5451332bc27abe4ed5219`（2026-12-17 00:02:36 +0800，作者 WorkBuddy Agent，提交说明 `docs(bridge): fix stage 24 review status in BRDG total index`）。
- `git show --stat 03b745f…`：仅修改 `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` 单文件。
- 提交说明与改动中**没有**：审核者身份、审核日期、被审核的提交 SHA、审核结论/范围、审核报告路径或其他可追溯位置。

### 2.3 Git / GitHub 可追溯证据核查结果（公开仓库 `xtjxtj-qwe/ai-animation-3d-film-knowledge-base`）

| 检查 | 结果 |
|---|---|
| GitHub API `GET /repos/xtjxtj-qwe/ai-animation-3d-film-knowledge-base/pulls?state=all` | `[]`（无 PR，含已关闭） |
| GitHub API `GET /repos/xtjxtj-qwe/ai-animation-3d-film-knowledge-base/issues?state=all` | 0 条（无 Issue 记录审核） |
| GitHub API `GET /repos/xtjxtj-qwe/ai-animation-3d-film-knowledge-base/commits/7af74da443627712e10b94d992b08f886a38a01f/comments` | 0 条 |
| GitHub API `GET /repos/xtjxtj-qwe/ai-animation-3d-film-knowledge-base/commits/03b745f1b84bd53221c5451332bc27abe4ed5219/comments` | 0 条 |
| `git ls-remote origin 'refs/pull/*'` | 无输出 |
| `git ls-remote origin 'refs/notes/*'`、`'refs/tags/*'` | 无输出 |
| 远程分支检索 | 桥梁相关仅 `learning/bridge-foundation-01`（`5429362daebf063a882e64a8dc5763cfd698e835`）、`-02`（`7af74da443627712e10b94d992b08f886a38a01f`）、`-03`（`03b745f1b84bd53221c5451332bc27abe4ed5219`）；`archive/*` 仅 `archive/stage34-ero-06`、`archive/stage35-ero-07`；无 `archive/stage24*` |
| Stage24 提交链 | 最终提交 `7af74da443627712e10b94d992b08f886a38a01f`（2026-12-16 21:54:14 +0800）；其前 4 提交 `9cf9233`、`aa19372`、`ae4cbce`、`6d49347` 均无审核记录/审核报告 |
| 仓库审核报告文件 | 未发现 Stage24 独立审核报告文件 |

### 2.4 结论与修订

- **结论：Stage24 独立审核状态 = `REVIEW_STATUS_UNVERIFIED`**。唯一“审核通过”文字由 `03b745f` 单文件引入，无审核者/日期/被审核 SHA/审核结论/可追溯位置；与其余文档“开发完成/待独立审核”冲突。原审计“索引称审核通过/审核通过未归档”的认定**撤回**。
- **后续要求**：Stage24 审核状态须由独立审核明确，必要时完成独立审核和正式归档；在此之前不得表述为“已通过独立审核”或“已归档”。
- **修订位置**：`BRDG_09_14_EXISTING_ASSET_AND_PROGRESS_AUDIT.md` §2.3、§5 B-05；`STAGE36_LEARNING_GAP_ANALYSIS.md` D1/§3；`STAGE36_PROPOSED_CURRICULUM.md` §1–§3、§9；`POST_STAGE35_LEARNING_ROADMAP_PROPOSAL.md` §2–§4、§6、§9；`AUDIT_FINAL_REPORT.md` §1–§10。

## 3. FIX-B：Stage25 状态确认

| 检查 | 结果 |
|---|---|
| `experiments/BridgeFoundation01/STAGE25_REPORT.md` 第 3 行 | “开发完成 / 待独立审核” |
| `experiments/BridgeFoundation01/STAGE25_GAPS.md` 第 3 行 | “开发完成 / 待独立审核” |
| `learning/bridge-foundation-03` 远程 HEAD | `03b745f1b84bd53221c5451332bc27abe4ed5219` |
| 该分支提交链 | 9 个提交：`58ad23b→fa24313→97678e9→101568c→ab731a6→074370b→b9b477b→e47142c→03b745f` |
| 独立审核证据 | 无独立审核报告、无被审核 SHA、无审核通过记录；GitHub PR/Issue/comments 均为 0；无 `archive/stage25*` 分支 |
| 开发期验证（不等同独立审核） | 模型 444/444 PASS（total 1080、NA 636、allOk=true）、扩展 81/81、浏览器 46/46、Blender 9 collection/1594 对象/0 几何失败、文档 45/45、动态样片 3 段 ok=true（ANIM 15.1 s/453 帧、CONB 14.17 s/425 帧、ASM 6 s/180 帧，fps_capture 5–10，1280×720）；`BRIDGE01_stage25_library.blend` SHA256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d`；`stage25_model_dump.json` 实际 5,085,064 B（原报告记 4,880,395 B 的口径差异已在 GATE B 注明）SHA256 `3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62` |

- **结论：Stage25 状态保持 `DEVELOPMENT_COMPLETE_PENDING_INDEPENDENT_REVIEW`**，与原始报告一致；开发期自测 PASS 不得写成独立审核通过或正式归档。
- **修订位置**：GATE B §2.4、§5 B-06；GATE C D1/§3；GATE D §3/§10；GATE E §2–§4/§6；`AUDIT_FINAL_REPORT.md` §1–§10。

## 4. FIX-C：Stage36 硬性启动门槛

GATE D §3 已由“建议前置澄清（非永久阻塞）”改为以下五项**硬性依赖**；FIX-02 进一步补充逐项状态矩阵（见 §9；不再使用旧版笼统表述）。五项未全部达到要求前 Stage36 只能保持候选方案，不得创建开发分支、不得启动开发、不得将 Stage24/25 开发期成果表述为已审核/已归档成果：

1. Stage24 审核状态明确（当前 `REVIEW_STATUS_UNVERIFIED`，门槛状态 `NOT_MET`；必要时完成独立审核和归档；`REVIEW_STATUS_UNVERIFIED` 不得解释为已审核通过）；
2. Stage25 完成独立审核（当前 `DEVELOPMENT_COMPLETE_PENDING_INDEPENDENT_REVIEW`，门槛状态 `NOT_MET`；开发期测试 PASS 不等于独立审核通过）；
3. Stage25 正式归档（门槛状态 `NOT_MET`；尚无正式归档分支与归档提交）；
4. Stage24/25 原始课程与 GAP 状态得到保护（门槛状态 `MET_FOR_CURRENT_AUDIT / REVALIDATE_BEFORE_STAGE36`；仅代表当前审计保护核验，启动前及开发结束后仍须复核）；
5. Stage36 使用的资产、分支、SHA 和数据来源全部明确（门槛状态 `PARTIALLY_MET`；已有候选资产、分支和部分 SHA 信息，尚未形成最终完整资产来源清单；候选资产信息不等同于最终批准的资产清单）；五项全部达到要求后仍须用户明确授权与独立任务书确认，不自动启动。

- 同步位置：`STAGE36_PROPOSED_CURRICULUM.md` §3.1/§3.2/§9；`POST_STAGE35_LEARNING_ROADMAP_PROPOSAL.md` §3（Stage36 行、判断段）、§6 风险表、§9 基线表、§10 结论；`STAGE36_LEARNING_GAP_ANALYSIS.md` D1/§3/§4；`AUDIT_FINAL_REPORT.md` §5～§8。Stage36 基线与分支命名均明确为“候选建议，门槛满足前不得创建”。

## 5. FIX-D：Cycles 降级/插值规则与口径统一

### 5.1 新增硬性规则（GATE D §7.1，GATE E §5 与最终报告引用）

1. 必须记录源时间点、帧率、采样间隔、实际渲染帧数（以及分辨率/采样数/降噪器/设备与每帧耗时）；
2. 允许降低分辨率、采样数、渲染帧数或选择关键时间点渲染，但必须有记录；
3. 不得把插值后的构件状态冒充真实模拟状态；未实际渲染的帧须注明来源（插值/重复/未覆盖）；
4. 相机运动插值与结构/施工状态插值必须分开管理；结构/施工状态只来自既有源时间轴/阶段定义或经核实的源状态；
5. Remotion 补帧/补间仅属视频表现处理，不提升物理真实性，也不得作为 Cycles 实际渲染覆盖的证明；
6. 降级后必须如实披露 Cycles 实际渲染覆盖范围（实际渲染源时间点清单/区间、帧率、采样间隔、实际渲染帧数、未渲染区间及处理方式），并在阶段报告与 GAP 登记。

### 5.2 帧数-帧率-时长口径核对

- 原审计仅写“短序列 ≥36 帧（1280×720，3 s 左右）”，未注明帧率，且与“允许减少帧数”的降级表述存在口径不清。
- FIX-01 统一为：**短序列目标 1280×720、12 fps、≥3 s、≥36 个实际渲染帧**（3 s=36 帧、5 s=60 帧）；该口径同步写入 GATE D §4.1、§4.2 表 D、§5 M2/S36-03、§7.1、§9 风险表，GATE E §5 工具能力表/STAGE39/STAGE41 与 §6 风险表，以及 `AUDIT_FINAL_REPORT.md` §5、§8。
- 降级时报告必须写“目标覆盖 vs 实际覆盖”，不得以 12 fps/3 s 名义掩盖实际渲染帧数不足；完整 45 s Cycles 成片仍不作为 Stage36 验收硬门槛。

## 6. FIX-E：路线文档版本元数据登记（仅记录，不修改）

| 问题 | 证据 | 处理 |
|---|---|---|
| 版本元数据 V1.9 vs V3.9 不一致 | `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` L6 顶部信息表版本 `V1.9`；正文变更记录 L338–340 已到 `V3.9`（2026-12-20） | 已在 GATE E §6.1、`AUDIT_FINAL_REPORT.md` §3/§8 登记；本任务不修改该文件 |
| 进度看板与 Stage25 实际不符 | 同文件 L315–319 列定义“域 | 模块总数 | 已完成（有资产+证据）| 已完成（仅文档）| 未开始”；BRDG 行 = 14 | 8（Stage23 4 门归档 + Stage24 4 门开发完成/待独立审核）| 0 | 6（Stage 25 BRDG-09～14 待开展），与 Stage25 开发完成待审核不符 | 已在 GATE E §6.1 登记；后续文档同步任务处理 |

## 7. 修订前后对照（关键表述）

| 位置（原始审计） | 修订前 | 修订后 |
|---|---|---|
| `BRDG_09_14_EXISTING_ASSET_AND_PROGRESS_AUDIT.md` / 最终报告 §3 | “Stage24 索引称审核通过但未正式归档”／“Stage24（05～08）审核通过未归档” | Stage24 独立审核状态 `REVIEW_STATUS_UNVERIFIED`（无审核证据、仅 03b745f 单文件文字、撤回原认定） |
| `STAGE36_LEARNING_GAP_ANALYSIS.md` D1 | “开发完成待审核部分”；“Stage24 索引称审核通过” | “Stage24 开发完成但审核状态未核实；Stage25 开发完成待审核”；硬性门槛 |
| `STAGE36_PROPOSED_CURRICULUM.md` §3 | “建议前置澄清（非永久阻塞，但须在 Stage36 启动计划中处理）”；“确认前仍可只读引用开发期成果” | §3.1 五项硬性启动门槛及逐项状态矩阵（1–3 `NOT_MET`、4 `MET_FOR_CURRENT_AUDIT / REVALIDATE_BEFORE_STAGE36`、5 `PARTIALLY_MET`），五项未全部达到要求，仅候选方案、不得创建开发分支/启动；§3.3 授权规则 |
| `STAGE36_PROPOSED_CURRICULUM.md` §4.2 D / §5 M2 | “短序列 ≥36 帧（1280×720，3 s 左右）”；“短序列可降至 24–36 帧或 12 fps 采样并由 Remotion 补间” | 目标 1280×720、12 fps、≥3 s、≥36 实际渲染帧；降级按 §7.1，如实披露实际覆盖；Remotion 补帧仅表现处理、不提升真实性 |
| `POST_STAGE35_LEARNING_ROADMAP_PROPOSAL.md` §2/§3/§6/§9 | “Stage24 审核通过未归档”；“成立（有条件）”；“启动前由独立审核确认，或 Stage36 文档显式声明” | “Stage24 `REVIEW_STATUS_UNVERIFIED`”；“方向有条件成立但五项硬门槛未全部达到要求、仅候选不得启动”；五项硬门槛；候选基线/分支；新增 §6.1 元数据登记 |
| `AUDIT_FINAL_REPORT.md` §4/§5/§8 | “部分完成：总索引称审核通过但未正式归档”；“若审核方认为必须先闭合…仍可在确认后或带声明启动” | “部分完成（审核状态未核实）`REVIEW_STATUS_UNVERIFIED`”；“五项门槛未全部达到要求，当前不得启动”；风险与自检同步 |

> 原始错误表述仅作为本修订记录中的历史对照保留；`audit/post-stage35-roadmap-01` 分支提交 `cc2c7ab…` 原文未被改写，便于独立审核追溯。

## 8. 保护核验（提交前与推送后）

- 修订范围：仅 `experiments/PostStage35RoadmapAudit/` 下 5 份报告修改 + 本 `AUDIT_CORRECTION_RECORD.md` 新增；`STAGE35_POST_ARCHIVE_BASELINE_AUDIT.md` 未修改。
- `00_Overview/GAPS.md`：工作树与基线 `cc2c7ab…` 对比 diff = 0；逐行统计仍为 224 条（CLOSED 7：GAP-001～005、017、063；OPEN 217；GAP-215～224 全部 OPEN）。
- 受保护引用：`main`、`archive/stage34-ero-06`、`archive/stage35-ero-07`、`audit/post-stage35-roadmap-01`、`learning/bridge-foundation-01/02/03`、`learning/terrain-foundation-10`、`learning/terrain-foundation-10-fix-01` 远程 SHA 均未变化；Stage24/25 原始文件、Stage23～35 归档成果、Stage28 课程与实验目录零改动。
- 未创建任何 Stage36 开发分支/目录，未启动 Stage36，未执行清理。
- 具体命令输出、最终提交 SHA 与远程 HEAD 记录在交付消息及最终核验中；本记录不预写自身提交 SHA。

## 9. FIX-02 补充修订（TASK-POST-STAGE35-ROADMAP-AUDIT-FIX-02）

> FIX-02 修订基线：`audit/post-stage35-roadmap-fix-01` @ `7ccb7bd546c8d2875383598587d57d83d0ddbdc2`；修订分支：`audit/post-stage35-roadmap-fix-02`；仅修改 `experiments/PostStage35RoadmapAudit/` 下审计报告，未修改任何课程、资产、GAP 或归档成果，未创建 Stage36 分支或目录。

### 9.1 FIX-A：五项启动门槛状态矩阵（已复核）

复核依据（FIX-02 开始时重新核验）：`STAGE24_REPORT.md` L10/L139 仍为“开发完成/待独立审核”，`STAGE25_REPORT.md` 与 `STAGE25_GAPS.md` 第 3 行仍为“开发完成/待独立审核”；远程分支无 `archive/stage24*`、`archive/stage25*`；受保护分支远程 SHA 与 FIX-01 一致（`main` `2e090561…`、`archive/stage35-ero-07` `0047d590…`、`learning/bridge-foundation-02` `7af74da4…`、`learning/bridge-foundation-03` `03b745f1…` 等）；`00_Overview/GAPS.md` 哈希 `e45586d11e388d54d484f3e17687fe5969db2fde` 未变；工作树对受保护路径 diff 为 0。未发现状态变化，按以下矩阵登记：

| 门槛 | 当前状态 | 说明 |
|---|---|---|
| 1. Stage24 审核状态明确 | `NOT_MET` | 当前为 `REVIEW_STATUS_UNVERIFIED`，尚未由独立审核明确；不得解释为 Stage24 已审核通过 |
| 2. Stage25 完成独立审核 | `NOT_MET` | 当前仍待独立审核（`DEVELOPMENT_COMPLETE_PENDING_INDEPENDENT_REVIEW`）；开发期测试 PASS 不等于独立审核通过 |
| 3. Stage25 正式归档 | `NOT_MET` | 尚无正式归档分支与归档提交 |
| 4. Stage24/25 原始课程与 GAP 得到保护 | `MET_FOR_CURRENT_AUDIT / REVALIDATE_BEFORE_STAGE36` | 本轮审计未修改受保护内容；仅代表当前审计保护核验，不代表未来 Stage36 开发保护结果，Stage36 启动前及开发结束后仍须再次复核 |
| 5. Stage36 资产、分支、SHA 及来源明确 | `PARTIALLY_MET` | 已有候选资产、分支和部分 SHA 信息，但尚未形成最终完整资产来源清单；候选资产信息不等同于最终批准的资产清单 |

规则：`REVIEW_STATUS_UNVERIFIED` 不等于已审核通过；Stage25 开发期测试通过不等于独立审核通过；当前审计保护核验不等于未来 Stage36 开发保护结果；第 5 项区分候选资产信息与最终批准的资产清单；若重新核验发现状态变化，以实际证据为准，不照抄矩阵。

### 9.2 FIX-B：结论统一

- 将旧版笼统的门槛状态表述统一改为逐项状态矩阵表述（`AUDIT_FINAL_REPORT.md` §1/§5/§8、`STAGE36_PROPOSED_CURRICULUM.md` §3.1、`STAGE36_LEARNING_GAP_ANALYSIS.md` §3、`POST_STAGE35_LEARNING_ROADMAP_PROPOSAL.md` §3/§6/§9、本记录 §1/§4/§7 与本节）。
- 最终结论统一为：**Stage36 当前不得启动**。主要阻塞项：Stage24 状态未明确（`NOT_MET`）、Stage25 尚未独立审核（`NOT_MET`）及正式归档（`NOT_MET`）、Stage36 最终资产来源清单尚未完成（`PARTIALLY_MET`）。第四项当前审计保护状态已核实（`MET_FOR_CURRENT_AUDIT / REVALIDATE_BEFORE_STAGE36`），但未来启动前及开发结束后仍须复核。

### 9.3 FIX-C：启动授权规则

五项门槛全部达到要求后，也不代表 Agent 可以自动启动 Stage36；仍须等待用户明确授权，并由独立任务书确认：正式基线 SHA、资产来源与哈希、只读保护范围、开发分支、课程实施范围。未获授权与独立任务书确认前，不得创建开发分支、目录或启动 Stage36，不得自动派发下一阶段任务。该规则同步写入 `STAGE36_PROPOSED_CURRICULUM.md` §3.3、`AUDIT_FINAL_REPORT.md` §5/§6/§8、`POST_STAGE35_LEARNING_ROADMAP_PROPOSAL.md` §3/§9/§10。

### 9.4 保护核验与停止声明（FIX-02）

- 本次修改仅涉及 `experiments/PostStage35RoadmapAudit/` 下审计报告文件（`AUDIT_FINAL_REPORT.md`、`STAGE36_PROPOSED_CURRICULUM.md`、`STAGE36_LEARNING_GAP_ANALYSIS.md`、`POST_STAGE35_LEARNING_ROADMAP_PROPOSAL.md`、`AUDIT_CORRECTION_RECORD.md`、`BRDG_09_14_EXISTING_ASSET_AND_PROGRESS_AUDIT.md`）；`STAGE35_POST_ARCHIVE_BASELINE_AUDIT.md` 未修改。
- `00_Overview/GAPS.md` 哈希保持 `e45586d11e388d54d484f3e17687fe5969db2fde`（224 条：CLOSED 7、OPEN 217；GAP-215～224 全 OPEN）；受保护路径 diff 为 0；`main`、Stage23～35 归档分支、Stage24/25 原始课程/代码/模型/资产、Stage28 课程、原始路线规划文件均未修改。
- 未创建 Stage36 分支或目录，未启动 Stage36，未执行项目清理。提交 SHA 与最终远程 HEAD 由交付消息报告（不在提交内预写自身 SHA）；完成后停止，等待 ChatGPT 独立审核。