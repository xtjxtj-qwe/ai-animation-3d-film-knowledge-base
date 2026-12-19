# Stage 25 代码、测试补强与原始测试复跑审核

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`（WP-04、WP-06）
- 被审核 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`（分支 `audit/stage25-review-fix-01`）
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具版本：Node `v22.23.2`、Git `2.56.0.windows.3`、Chrome `159.0.8154.108`、Blender `4.5.10 LTS`、FFmpeg `9.1-full_build-www.gyan.dev`、PowerShell `7.6.4`
- 证据目录：`evidence/logs/`、`evidence/validation_rerun/`、`evidence/recompute_results.json`

## 1. WP-04：F-06 测试补强源码级审核

逐项阅读实际实现（`src/validation/stage25_checks.js`、`tests/stage25_extra_tests.mjs`、`tests/stage25_browser_qa.mjs`、`tests/stage25_review_fix_helpers.mjs`、`tests/stage25_fix01_tests.mjs`），并用**审核自建独立变异脚本**（`review02_recompute.mjs` 中的 `F06_independent_negative`，不复用 fix01 测试代码）注入破坏，确认断言确实会失败。

| 检查点 | 实际源码/测试实现（行号） | 是否真检查 | 独立负向变异与结果 | 判定 |
|---|---|---|---|---|
| **C06 全部阶段全部构件** | `stage25_checks.js:542-588`：`for (const s of seq.stages) { for (const cid of s.components) { const comp = c.byId[cid]; if (!comp) missing_comp; pEnd=trajectoryPosition(...,1), pStart=trajectoryPosition(...,0); 校验 pStart==initial_positions、pEnd==target_positions、pEnd==comp.center；随后全序列 Δt=0.05s 采样并对每构件计算 jump 上限 } }` | 是，真正双层遍历全部阶段与全部声明构件；缺构件、起终点不等、静止位不符、超速跳变均报错 | 改 `CONB-S1:CONB-P1-PILE-12` 目标位置 +500 mm → C06 `FAIL`，detail `traj_rest:CONB-S1:CONB-P1-PILE-12`；正常模型 C06 PASS | PASS |
| **T06 窗口起点与终点** | `stage25_checks.js:716-740`：窗口内 3 点查 active 与 follower=leader+offset；`before=win[0]-0.05` 查窗口前未激活；`edge=win[0]` 对 `beforeOff` 得 `edgeDiff`，>TOL 报 `discontinuity_at_window_start`；`afterT=min(duration,win[1]+0.05)`、`edgeEnd=win[1]` 对 after 得 `edgeEndDiff`，当 `afterT>win[1]` 且 >TOL 报 `discontinuity_at_window_end`；detail 同时输出起终点跳变数值 | 是，起点与终点都有真实求值比较；终点检查有 `afterT>win[1]` 保护（窗口终点恰在 duration 时跳过终点后沿采样），当前 ANIM 窗口 [4,12.5] / 总长 15 正常覆盖终点 | 在 ANIM follower 轨道窗口终点后 0.05 s 注入 +500 mm 跳变 → T06 `FAIL`，detail `discontinuity_at_window_end:500.0`，window `[4,12.5]`；正常模型 detail 起点/终点跳变均 `0.000 mm` | PASS |
| **Browser timeline 初态/中间态/末态** | `stage25_browser_qa.mjs:87` 使用 `timelineMotionPass(tl, src)`；`stage25_review_fix_helpers.mjs:7-16` 要求：`d>0 && movedMid>0 && movedEnd===0`，且 animation 要求 `moved0===0`、construction 要求 `moved0>0` | 是，对动画/施工分别设定期望；要求中间态确有位移、末态归零 | 审核独立复算/合成负向用例：`anim_bad_start=false`、`con_bad_start=false`、`bad_end=false`（均被拒绝），真实 `anim_ok=true`、`con_ok=true`；浏览器复跑 46/46 PASS | PASS |
| **OVR 真实调用 validateParams** | `stage25_extra_tests.mjs:41-43`：`const vr = Model.validateParams(sid, {variant:'standard', overrides: ov})`；记录 `validateParamsOk: vr.ok` 与 `errors`；谓词 `overridePass(vr, base, mod)`；helpers L29-32 要求 `validateResult.ok===true && mod.hash!==base.hash && mod.components.length===base.components.length` | 是，不再硬编码 `{ok:true}`，同时验证合法覆盖改变哈希且不改变构件数 | 非法覆盖 `pavement_thickness_mm=-10` → `validateParams ok=false`，errors `["out_of_range:pavement_thickness_mm=-10[40,200]"]`；`overridePass_with_bad_validate=false`；真实 extra 81/81 PASS | PASS |
| **API-ASM-STATE 检测不合理装配状态** | `stage25_extra_tests.mjs:126` 调用 `applyAssemblyState(ASM, progress 0.5)`，用 `asmStatePass(st.assembly_state)`；helpers L18-28 要求 `state_label==='assembling' && 0<assembled_count<total` | 是，端点状态会被拒绝 | 独立三态检测（ASM 147 构件）：p=0 `separated 0/147` → pass=false；p=0.5 `assembling 73/147` → pass=true；p=1 `assembled 147/147` → pass=false | PASS |
| **A03 明确为派生字段一致性检查** | `stage25_checks.js:362-370`：标题改为“局部坐标/世界坐标一致性（派生字段自洽：world = parent.world + local；非独立几何验证）”；detail 声明“本项为派生字段一致性检查，不构成独立几何测量（连接端点/关键节点几何对位见 A04/A06）”；仍真实计算 `exp = parent.world + local` 并报 `local_world:<node>` | 是，已诚实降级表述，不再暗示独立几何验证 | ASM 非根节点 `ASM-P1-COL-01` world +100 mm → A03 `FAIL`，detail `local_world:ASM-P1-COL-01;local_world:ASM-P1-CAP`；正常 PASS 且 detail 含“非独立几何测量” | PASS |
| **E05 横坡字段（F-10 交叉验证）** | `stage25_checks.js:855-873`：判定 `if (!(rd.cross_slope > 0)) errs.push('cross_slope')`；detail 使用 `left.cross_slope/right.cross_slope` | 是，判定与显示一致 | 将 ENVP 左右引道 `cross_slope=0` → E05 FAIL `cross_slope;cross_slope`；正常 PASS 且 detail `横坡 left=0.02 / right=0.02`、无 `undefined` | PASS |

### F-06 独立负向测试汇总（全部来自 `recompute_results.json`）

`F06_pass=true`：

- `C06_neg.status = FAIL`（`traj_rest:CONB-S1:CONB-P1-PILE-12`）
- `T06_neg.status = FAIL`（`discontinuity_at_window_end:500.0`，window `[4,12.5]`）
- `E05_neg.status = FAIL`（`cross_slope;cross_slope`）
- `A03_neg.status = FAIL`（`local_world:ASM-P1-COL-01;local_world:ASM-P1-CAP`）
- `OVR_neg`: `validateParams_ok=false`, `overridePass_with_bad_validate=false`
- `ASM_state`: `pass0=false`, `pass5=true`, `pass1=false`
- `timelineMotion`: `anim_ok=true`, `con_ok=true`, `anim_bad_start=false`, `con_bad_start=false`, `bad_end=false`

### 代码阅读补充观察（不构成阻塞）

1. C06 PASS detail 文案写“×1.7 平滑系数 + 5 mm”，实际源码 `peakPerCp = ... * 1.5` 并对分段轨迹取峰后 `*1.5`，再 `+5 mm` 容差；文案与系数存在轻微表述差异，但检查逻辑非恒真，负向跳变能触发 `jump:`，不影响通过结论。建议后续修正文案，不需要本轮改动。
2. T06 终点检查仅在 `afterT > win[1] + 1e-9` 时生效（当窗口终点小于总时长时成立）；若未来窗口贴齐 duration，应另行确认终点连续性定义。本阶段实际窗口 [4,12.5]、总长 15，检查有效且负向可触发。
3. `tests/stage25_fix01_tests.mjs` 本身包含源码文本/文档黑名单断言（例如禁止 Stage24 被写成审核通过、检查 E05 detail 不含 undefined 等）；本次未仅凭测试名称判断，而是逐项阅读实现并用独立变异确认行为。

## 2. WP-06：干净 worktree 原始测试独立复跑

复跑环境：`E:\stage25-review02-test-wt`，detached HEAD = `c6724800350ec4b1cc909396a5e24240e6b4f1e6`（`git worktree add --detach` 从被审核 SHA 创建，初始无 `node_modules`）。全部命令在 `experiments/BridgeFoundation01` 下执行，原始 stdout 保存至 `evidence/logs/*.out.log`，validation 结果复制至 `evidence/validation_rerun/`。

| # | 实际命令 | 退出码 | 结果摘要（原始日志） | 日志/证据 |
|---|---|---|---|---|
| 1 | `node tests/stage25_run_model_checks.mjs` | `0` | `STAGE25_MODEL_CHECKS runs=18 total=1080 applicable=444 pass=444 fail=0 not_applicable=636 allOk=true` | `evidence/logs/stage25_run_model_checks.mjs.out.log`；`validation_rerun/stage25_model_structure_checks.json` |
| 2 | `node tests/stage25_extra_tests.mjs` | `0` | `STAGE25_EXTRA_TESTS total=81 pass=81 fail=0 ok=true categories={"boundary":29,"hash_determinism":19,"cross_scene_reuse":15,"api_contract":6,"truth_labels":12}` | `evidence/logs/stage25_extra_tests.mjs.out.log`；`evidence/validation_rerun/stage25_extra_tests.json` |
| 3 | `node tests/stage25_export_model_dump.mjs` | `0` | `STAGE25_MODEL_DUMP scenes=9 total_components=1594 file=assets\stage25_model_dump.json bytes=4880395` | `evidence/logs/stage25_export_model_dump.mjs.out.log`；`evidence/model_dump_crosscheck.json` |
| 4 | `node tests/stage25_fix01_tests.mjs` | `0` | `STAGE25_FIX01_TESTS total=29 pass=29 fail=0 ok=true` | `evidence/logs/stage25_fix01_tests.mjs.out.log` |
| 5 | `node tests/stage25_browser_qa.mjs` | `0` | `STAGE25_BROWSER_QA checks=46 pass=46 fail=0 ok=true`（9 场景真实 Three.js + CDP；`pageErrors=[]`） | `evidence/logs/stage25_browser_qa.mjs.out.log`；`evidence/validation_rerun/stage25_browser_qa_report.json` |
| 6 | `& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests\stage25_blender_check.py` | `0` | `STAGE25_BLENDER_GEOMETRY objects=1594 scenes=9 geometry_failures=0 checks=29 ok=True`；重建资产 bytes=12,645,437、SHA256 `d974f544…`（与提交哈希不同，序列化非确定性） | `evidence/logs/stage25_blender_check.py.out.log`；`evidence/validation_rerun/stage25_blender_geometry_report.json` |
| 7 | `node tests/stage25_check_documents.mjs` | `0` | `STAGE25_DOCUMENT_CHECK total=45 pass=45 fail=0 ok=true` | `evidence/logs/stage25_check_documents.mjs.out.log`；`evidence/validation_rerun/stage25_document_check_report.json` |
| 8 | `node tests/stage25_capture_animations.mjs` | `0` | `STAGE25_DYNAMIC_VIDEO videos=3 ok=true`；新捕获 151+85+30=266 PNG、35,988,260 bytes；3 段 MP4 重生成哈希与提交完全一致 | `evidence/logs/stage25_capture_animations.mjs.out.log`；`evidence/validation_rerun/stage25_video_report.json`；`evidence/recompute_results.json` → `F03`/`F07` |

### 复跑真实性说明

- 未修改任何测试数据、参数源或检查逻辑后再声称通过；测试 worktree 是 `c672480` 的干净检出，测试只在其自身目录生成输出文件（dump/blend/validation/logs/frames/renders）。
- 未将 `NOT_RUN` 写成 PASS；8 项核心测试全部实际执行且退出码 0；未跳过任何核心项。
- Blender 测试在 test worktree 中重建并覆盖了该 worktree 的 `assets/BRIDGE01_stage25_library.blend`（仅临时 worktree），审核 worktree 与远程提交资产未改动；提交资产的独立只读核对另见 `evidence/blender_asset_probe.json`。
- 测试 worktree 中 `node_modules` 不存在且未安装依赖，验证了 F-05 的依赖说明。
- 依赖外部工具的测试（Chrome headless、Blender、ffmpeg）均可用，未构成归档阻塞。

## 3. 结论

- **WP-04 PASS**：F-06 的 6 个检查点均为真实实现/真实断言，独立负向变异全部能触发失败。
- **WP-06 PASS**：8 项原始测试在干净 worktree 全部独立复跑成功（退出码 0），原始日志与 validation 证据完整；唯一非确定性现象为 Blender 重建文件哈希与截图像素哈希，已在对应报告披露，不影响核心测试结果。