# Stage 25 独立审核修复总报告（TASK-STAGE25-REVIEW-FIX-01）

## 0. 结论摘要

- **修复状态：`FIX_DELIVERED_PENDING_INDEPENDENT_REVIEW`**。
- 修复对象：Stage 25（BRDG-09～14）独立审核报告（`experiments/Stage25IndependentReview/STAGE25_INDEPENDENT_REVIEW_REPORT.md`，结论 `INDEPENDENT_REVIEW_FAILED`，唯一阻塞为 Stage 24 状态声明冲突）列出的 F-01～F-10 问题。
- 全部 F-01～F-10 已处理：文档状态与口径纠正、报告数字/环境说明修正、弱断言补强并新增负向测试、E05 日志字段修正；受限项（A03 保留为派生字段检查并更名披露；截图非确定性只披露不重做；原始资产零改动）均如实披露。
- 原有 7 类测试与新增修复测试在干净 detached worktree 中全部实际复跑并通过；无 FAIL、无核心 NOT_RUN；Blender 动画/Remotion/Cycles 等非本阶段适用项记 `NOT_APPLICABLE`。
- Stage 24 仍为 `REVIEW_STATUS_UNVERIFIED`；Stage 25 未标记为独立审核通过；`main`、Stage 24 原始内容、Stage 35 归档、GAP 历史、Stage 25 原始课程/模型/Blender/视频/截图均未修改；未创建 Stage 25 归档分支，未启动 Stage 36。

## 1. 精确基线与提交

| 项 | 值 |
|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 修复分支 | `audit/stage25-review-fix-01` |
| 基线 SHA（修复前重新 `git ls-remote origin` 核对匹配） | `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6`（`audit/stage25-independent-review-01`） |
| 被审核原始 Stage 25 HEAD | `03b745f1b84bd53221c5451332bc27abe4ed5219`（父 `e47142c781db8b21eabcbe5770c337db534e3fcc`） |
| 文档修复提交 | `64dbf10`（`docs(bridge): correct stage 24/25 status and audit metrics (FIX-01 A-E,F-I)`） |
| 测试补强提交（测试代码冻结 SHA） | `6c6fb1d0a8be3bed0b990dc6a732c408c5157aa4`（`test(bridge): strengthen stage 25 assertions and add fix01 regression tests`） |
| 本报告/证据提交与最终 HEAD | 报告与证据提交 `60fc0a4`；原始日志补提交 `2aab52fc7edd340cd524f38b0fc1633015e6a107`；随后本报告两处文字同步提交为最终 HEAD（最终 HEAD 与远程 `audit/stage25-review-fix-01` 见最终交付消息；报告不自引用最终提交自身 SHA） |
| 提交数量 | 5（文档修复、测试补强、报告与证据、原始日志 force-add、报告文字同步） |

工作位置：修复分支 worktree `E:\stage25-fix01-wt`；测试在从 `6c6fb1d` 创建的独立 detached worktree `E:\stage25-fix01-test-wt` 中执行，避免覆盖修复分支中受保护的原始 `validation/`、`logs/`、`renders/stage25/views/`、`renders/stage25/*.mp4`、`assets/` 等提交资产。测试 worktree 不在交付范围内。

## 2. F-01～F-10 逐项处理结果

| 编号 | 问题 | 处理结果 | 修改文件 | 验证证据 |
|---|---|---|---|---|
| F-01（FIX-01-A） | 总索引把 Stage 24 写成“独立审核通过，待正式归档”，覆盖 `REVIEW_STATUS_UNVERIFIED` | **已修复**。删除无证据审核通过/待归档表述，Stage 24 统一为“开发完成，独立审核状态尚未核实 `REVIEW_STATUS_UNVERIFIED`，等待正式独立审核，尚未正式归档”，并注明依据 `experiments/Stage24StatusVerification/STAGE24_STATUS_VERIFICATION_REPORT.md`（`audit/stage24-status-verification-01` @ `91135816...`）；明确状态核实完成≠技术审核通过；Stage 25 统一为“开发完成，独立审核修复/复审待完成”。同步 BRDG-05～08 行、BRDG-09～14 行、§2 表与 §6 表述 | `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` | `stage25_fix01_tests.mjs`：`DOC-INDEX-01/02` PASS；`verification_summary.json`：该文件为允许修改路径，只改文档未改他人原始内容 |
| F-02（FIX-01-B） | 入口 README 仍写旧分支/Stage 25 未启动 | **已修复**。新增“当前阶段入口（2026-12-20，FIX-01 更新）”：Stage 25 开发完成、独立审核结论 `INDEPENDENT_REVIEW_FAILED`、当前处于独立审核修复阶段（`audit/stage25-review-fix-01`）、尚未通过最终独立复审、未正式归档，指向独立审核与本次修复报告；Stage 24 明确 `REVIEW_STATUS_UNVERIFIED` 及核实报告/SHA；旧阶段文字改为历史记录或移除；§6 状态重写 | `experiments/BridgeFoundation01/README.md` | `DOC-README-01` PASS（含旧表述黑名单扫描） |
| F-03 | 报告逐帧数“280 文件 / 37.3 MB”与实测不符 | **已修复**。统一为 151+85+30=**266 张 PNG、35,988,260 bytes（约 34.3 MiB）**，明确为独立审核临时捕获统计、**不是已提交资产数量**；§6、§9.1 与 §12.2 同步；本次复跑再次实测 266 张 / 35,988,260 bytes | `experiments/BridgeFoundation01/STAGE25_REPORT.md` | `DOC-REPORT-F03` PASS；`verification_summary.json.frames` 复跑 266/35,988,260；3 段视频帧数 151/85/30 |
| F-04 | 报告称“321 构件”不准确、口径混同 | **已修复**。改为最大 **320 构件**（ENVV wide）、9 个标准场景最大 ENVV standard **301**、CMP standard 221 / wide **239**；并区分 Blender 口径“1594 网格构件 + 2 根 Empty 根节点，对象总数 1596” | 同上报（及 `BRDG_01_14_TOTAL_INDEX.md` §3 Blender 口径） | `DOC-REPORT-F04` PASS；浏览器 QA 记录 ENVV wide=320、ENVV standard=301、CMP wide=239 |
| F-05 | 报告把不存在的 `ArchitectureFoundation05/node_modules` 写成依赖 | **已修复**。明确 Stage 25 测试不依赖 npm/`node_modules`（干净 worktree 中无该目录或链接），列出实际依赖 Node.js 内置模块与相对路径源码、Chrome 无头浏览器、Blender 4.5.10 LTS、视频捕获 ffmpeg；未新增 npm 依赖 | `STAGE25_REPORT.md` §2 | `DOC-REPORT-F05` PASS；本次测试在干净 worktree 未安装任何 node_modules 即通过 |
| F-06 | 测试断言偏弱或硬编码（C06/T06/browser `timeline_motion`/OVR/API-ASM-STATE/A03） | **已逐项处理**（5 项补强/修复 + A03 保留实现并更名披露，见 §3） | `src/validation/stage25_checks.js`、`tests/stage25_extra_tests.mjs`、`tests/stage25_browser_qa.mjs`；新增 `tests/stage25_review_fix_helpers.mjs`、`tests/stage25_fix01_tests.mjs` | extra 81/81、browser 46/46、model 444/444；新增 fix01 29/29（含全部负向测试） |
| F-07 | 截图复现性（原始审核 9/11 字节一致、2 张哈希差异） | **已披露，不重做、不覆盖原始截图**。§12.5 记录独立审核 9/11 一致、2 张差异（`CMP_animation_t6.5.png`、`ENVU_standard_overview.png`，字节数相同）、3 段 MP4 哈希一致，归因浏览器/GPU 像素级非确定性，明确截图为视觉辅助证据、保留原始截图；本次复跑仅 `CMP_animation_t6.5.png` 1 张哈希不同（10/11 一致），进一步印证非确定性；未用重新生成截图覆盖已提交资产 | `STAGE25_REPORT.md` §12.5 | `DOC-REPORT-F07` PASS；`verification_summary.json.videos[*].sha_match=true`；`screenshots` 记录 10/11 与差异文件 |
| F-08 | 模型导出字节统计未说明 Git blob/CRLF 差异 | **已修复说明**（不改原始模型）。记录 Git blob/规范 LF **4,880,395 bytes**（SHA256 `46671bca...`）、Windows CRLF 工作树 **5,085,064 bytes**（SHA256 `3c0f504f...`），差异来自换行符；本次复跑 dump 4,880,395 bytes，排除 `generated_at` 后与提交 blob 逐字段语义一致（`equal_excluding_generated_at=true`）；字节一致不作为语义正确证明 | `STAGE25_REPORT.md` §5/§6/§12.4 | `DOC-REPORT-F08` PASS；`verification_summary.json.assets/tests`；语义比较结果见验证报告 |
| F-09 | CMP 装配演示 12 个零位移构件易被误读 | **已修复说明**。§12.6 明确 CMP 有 12 个零拆解向量环境占位节点（8 棵树 + 4 栋建筑），不参与拆解位移，`p=0` 时 `assembled_count=12/221`、`moved=209`；零位移不等于构件缺失/装配失败；区分环境占位与桥梁主体构件；真实统计未修饰；浏览器 `assembly_demo` expected 文案同步说明 | `STAGE25_REPORT.md` §12.6；`tests/stage25_browser_qa.mjs` | `DOC-REPORT-F09` PASS；browser QA CMP `assembly_demo` PASS（a0 assembled_count=12,total=221,moved0=209） |
| F-10 | E05 日志显示“横坡 undefined” | **已修复**。判定逻辑 `rd.cross_slope > 0` 不变，detail 字段路径由 `left.cross_section.cross_slope` 改为真实 `left.cross_slope` / `right.cross_slope`；日志输出 `left=0.02 / right=0.02`；新增正常+负向测试 | `src/validation/stage25_checks.js` | `E05-POS` PASS（含 `left=0.02`、不含 `undefined`）、`E05-NEG` PASS（横坡置 0 判 FAIL）；model 444/444 |

## 3. F-06 测试质量逐项决定与证据

| 项 | 审核发现 | 决定 | 实现摘要 | 正向/负向证据 |
|---|---|---|---|---|
| C06 | 每阶段仅取首个构件校验轨迹端点 | **补强** | 改为遍历每阶段 `s.components` 全部参与构件校验 p=0 初始位、p=1 目标位与静止位；缺组件记 `missing_comp`；保留连续采样步长上限检查 | `C06-POS` PASS（detail 标明“各阶段全部参与构件”）；`C06-NEG`：篡改 CONB-S1 第 2 个构件目标位 +500 mm → FAIL（`traj_end`/`traj_rest` 指向该构件，实测 detail 为 `traj_rest:CONB-S1:CONB-P1-PILE-12`，因轨迹目标与静止位同时不一致） |
| T06 | 只校验窗口起点连续性，未校验终点 | **补强** | 增加窗口终点 `win[1]` 与窗口后 `win[1]+0.05 s`（不超过 duration）的 follower 位移跳变校验 `discontinuity_at_window_end`；detail 同时输出起点/终点跳变；保留窗口前后 active 检查 | `T06-POS` PASS（起点/终点跳变均输出）；`T06-NEG`：在 follower 轨道 12.5→12.55 s 插入 0→500 mm 跳变 → FAIL 含 `discontinuity_at_window_end` |
| 浏览器 `timeline_motion` | 只检查 `movedMid>0` | **补强** | 新增共享 `timelineMotionPass(tl,src)`：`d>0 && movedMid>0 && movedEnd===0 && (animation ? moved0===0 : moved0>0)`；浏览器 QA 接入该函数，expected 文案与实际判定一致 | browser 46/46 PASS（ANIM animation 0/22/0；CONB 62/37/0；CONC 58/28/0；CMP construction 8/5/0、animation 0/10/0）；`TL-POS`/`TL-NEG` 覆盖动画初态移动、施工初态静止、末态未归位、中点静止均拒绝 |
| OVR-* | `actual.ok` 硬编码，未读取 `validateParams` | **修复** | 实际调用 `vr = Model.validateParams(sid,{variant:'standard',overrides:ov})`，`actual` 记录 `validateParamsOk`/`errors`，谓词改用 `overridePass(vr,base,mod)`（要求 `vr.ok===true && hash 变化 && 构件数一致`） | extra 81/81 PASS；`OVR-POS` PASS（真实返回值 ok=true）；`OVR-NEG-1` 非法 `pavement_thickness_mm=-10` → `vr.ok=false` 且判定拒绝；`OVR-NEG-2` 参数未变化（hash 相同）→ 判定拒绝 |
| API-ASM-STATE | `assembled_count >= 0` 过弱 | **补强** | 改用 `asmStatePass(state)`：`state_label==='assembling' && 0 < assembled_count < total` | extra PASS（ASM progress 0.5：assembling, 73/147）；`ASM-NEG` progress 0（0/147）与 progress 1（147/147）均拒绝；`ASM-NEG-SYN` 旧过弱样例（0、state_label 非 assembling）均拒绝 |
| A03 | 属于派生字段一致性检查，不是独立几何验证 | **保留实现并更名披露**（不改变模型语义、不放宽断言） | 标题改为“局部坐标/世界坐标一致性（派生字段自洽：world = parent.world + local；非独立几何验证）”，detail 明确不构成独立几何测量，连接端点/关键节点几何对位见 A04/A06；检查逻辑本身保留 | `A03-POS` PASS（title 含“非独立几何验证”）；`A03-NEG`：篡改非根节点 `world_position_mm[0] += 100` → FAIL `local_world:<node_id>` |

未删除任何既有测试、未放宽任何断言、未修改测试数据以制造 PASS；原有测试计数契约保持：model checks 1080 total / 444 applicable PASS、extra 81/81、browser 46/46、Blender 29/29、doc 45/45。新增测试放在独立 `tests/stage25_fix01_tests.mjs`（29 项）。

## 4. 修改文件清单（基线 `37ba646` → 测试代码冻结 `6c6fb1d`）

```text
M experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md
M experiments/BridgeFoundation01/README.md
M experiments/BridgeFoundation01/STAGE25_REPORT.md
M experiments/BridgeFoundation01/src/validation/stage25_checks.js
M experiments/BridgeFoundation01/tests/stage25_browser_qa.mjs
M experiments/BridgeFoundation01/tests/stage25_extra_tests.mjs
A experiments/BridgeFoundation01/tests/stage25_fix01_tests.mjs
A experiments/BridgeFoundation01/tests/stage25_review_fix_helpers.mjs
```

报告/证据提交新增（本目录）：

```text
A experiments/Stage25ReviewFix01/README.md
A experiments/Stage25ReviewFix01/STAGE25_REVIEW_FIX_REPORT.md
A experiments/Stage25ReviewFix01/STAGE25_FIX_VALIDATION_REPORT.md
A experiments/Stage25ReviewFix01/STAGE25_PROTECTION_AUDIT.md
A experiments/Stage25ReviewFix01/STAGE25_FIX_EVIDENCE_LEDGER.md
A experiments/Stage25ReviewFix01/evidence/**（日志、复跑 validation、修复测试报告、核验摘要、证据清单）
```

## 5. 未处理/保留事项及理由

1. **A03 不升级为独立几何测量**：其输入 `assembly_system.nodes` 的 `world_position_mm` 为派生字段，`world=parent.world+local` 只能证明派生字段自洽；独立几何验证由 A04/A06 等承担。保留实现并明确披露，不改变模型语义、不放宽或夸大检查含义。
2. **F-07 截图不重做、不覆盖**：追求 11/11 截图字节一致需重做场景或替换原始证据，且不能提高几何正确性；已按审核要求披露非确定性，并保留原始截图。本次复跑仅 1/11 像素哈希差异，进一步支持该解释。
3. **Blender 重建文件字节非确定性**：在 detached 测试 worktree 中重跑 Blender 几何检查 PASS（29/29、0 几何失败），但重建 `.blend` 的 SHA256（`d974f544...`）与提交资产（`1bfb62a4...`）不同，文件字节数相同均为 12,645,437；Blender 文件内元数据/序列化顺序可能非完全确定。提交的原始 `.blend` 未被修改，可用性以实际 Blender 后台重建与几何报告为证（见验证报告）。
4. **F-01/F-02 历史段落**：README 中原 Stage 23/24 历史开发记录保留为历史说明并指回顶部当前入口，避免删除历史归档记录；当前状态以顶部“当前阶段入口”和 §6 为准。
5. **非本阶段验证项**：Blender 动画渲染、Remotion、Cycles 渲染不适用于 Stage 25 本修复验证，记 `NOT_APPLICABLE`；未执行也未声称执行。
6. **无未处理阻塞问题**。本修复未发现需要新增 GAP 的真实新问题；不改写任何历史 GAP。

## 6. 最终结论

`FIX_DELIVERED_PENDING_INDEPENDENT_REVIEW`

本次交付为 Stage 25 独立审核问题修复完成并推送远程，等待独立复审。Stage 24 保持 `REVIEW_STATUS_UNVERIFIED`；Stage 25 尚未通过最终独立复审、未正式归档；是否具备进入正式归档流程条件由下一轮独立复审判定。本任务已停止，未启动 Stage 25 归档、未启动 Stage 36。