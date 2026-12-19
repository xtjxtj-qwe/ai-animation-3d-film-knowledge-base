# Stage 25 修复验证报告（TASK-STAGE25-REVIEW-FIX-01）

## 1. 验证环境与方式

| 项 | 值 |
|---|---|
| 测试代码版本 | `6c6fb1d0a8be3bed0b990dc6a732c408c5157aa4`（修复分支 `audit/stage25-review-fix-01` 第 2 个提交，代码/测试冻结） |
| 测试工作目录 | `E:\stage25-fix01-test-wt\experiments\BridgeFoundation01`（从 `6c6fb1d` 创建的独立 detached Git worktree，避免覆盖原始已提交资产） |
| 操作系统 | Windows（本地主机） |
| Node.js | `v22.23.2`（仅内置模块；干净 worktree 无 `node_modules`，未安装任何 npm 依赖） |
| 无头浏览器 | Chrome `159.0.8154.108`（经 `tests/browser_harness.mjs` CDP 启动） |
| Blender | `4.5.10 LTS`（后台 `--factory-startup`） |
| ffmpeg / ffprobe | `ffmpeg version 9.1-full_build-www.gyan.dev` |
| 说明 | 本报告/证据提交仅新增文档与证据，不修改任何代码/测试；下一轮复跑可在当前分支 HEAD 的独立 worktree 重做同样命令 |

## 2. 执行命令与结果汇总

所有命令均在 `E:\stage25-fix01-test-wt\experiments\BridgeFoundation01` 下实际执行，退出码为 PowerShell `$LASTEXITCODE`。原始 stdout/stderr 保存于 `evidence/logs/*.log`，脚本写出的 Validation JSON 保存于 `evidence/validation_rerun/*.json`。

| # | 命令 | 退出码 | 状态 | 原始结果摘要 | 原始日志 |
|---|---|---|---|---|---|
| 1 | `node tests/stage25_run_model_checks.mjs` | 0 | **PASS** | `STAGE25_MODEL_CHECKS runs=18 total=1080 applicable=444 pass=444 fail=0 not_applicable=636 allOk=true` | `evidence/logs/stage25_run_model_checks.mjs.log` |
| 2 | `node tests/stage25_extra_tests.mjs` | 0 | **PASS** | `STAGE25_EXTRA_TESTS total=81 pass=81 fail=0 ok=true categories={"boundary":29,"hash_determinism":19,"cross_scene_reuse":15,"api_contract":6,"truth_labels":12}` | `evidence/logs/stage25_extra_tests.mjs.log` |
| 3 | `node tests/stage25_export_model_dump.mjs` | 0 | **PASS** | `STAGE25_MODEL_DUMP scenes=9 total_components=1594 file=assets\stage25_model_dump.json bytes=4880395` | `evidence/logs/stage25_export_model_dump.mjs.log` |
| 4 | `node tests/stage25_browser_qa.mjs` | 0 | **PASS** | `STAGE25_BROWSER_QA checks=46 pass=46 fail=0 ok=true`（9 场景真实 Three.js 加载/显隐/拆解/装配/时间轴/变体，`page_errors` 0） | `evidence/logs/stage25_browser_qa.mjs.log` |
| 5 | `& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests\stage25_blender_check.py` | 0 | **PASS** | `STAGE25_BLENDER_GEOMETRY objects=1594 scenes=9 geometry_failures=0 checks=29 ok=True`；`BLEND saved bytes=12645437 sha256=d974f5449215e0340e0aeee1e1cf4959fea58d63366d0084a70c0a156fd0c916` | `evidence/logs/stage25_blender_check.py.log` |
| 6 | `node tests/stage25_capture_animations.mjs` | 0 | **PASS** | `STAGE25_DYNAMIC_VIDEO videos=3 ok=true`；ANIM_showcase 151 帧、CONB_construction 85 帧、ASM_assembly 30 帧；3 段 MP4 重新生成 SHA256 与已提交视频完全一致 | `evidence/logs/stage25_capture_animations.mjs.log` |
| 7 | `node tests/stage25_check_documents.mjs` | 0 | **PASS** | `STAGE25_DOCUMENT_CHECK total=45 pass=45 fail=0 ok=true` | `evidence/logs/stage25_check_documents.mjs.log` |
| 8 | `node tests/stage25_fix01_tests.mjs` | 0 | **PASS**（新增） | `STAGE25_FIX01_TESTS total=29 pass=29 fail=0 ok=true` | `evidence/logs/stage25_fix01_tests.mjs.log` |

汇总：FAIL 0；NOT_RUN 0（核心项）；NOT_APPLICABLE：模型检查 636 项域不适用子项（脚本内 `NOT_APPLICABLE`，按场景能力域正常跳过），另将**非本阶段适用**的 Blender 动画渲染/Remotion/Cycles 记为 `NOT_APPLICABLE`（未执行、未声称执行）。无被跳过的 Stage 25 核心测试。

## 3. 原有测试复跑逐项明细

### 3.1 模型结构检查（444/444 PASS）
- 9 场景 × standard/wide = 18 次运行，definition 60 项/次，total=1080，applicable=444，PASS=444，FAIL=0，NOT_APPLICABLE=636，`allOk=true`。
- 补强项在真实模型上通过：C06（全构件轨迹端点）、T06（窗口起点+终点连续）、E05（横坡 detail 数值 `left=0.02 / right=0.02`）、A03（派生字段自洽标注）均 PASS。

### 3.2 扩展测试（81/81 PASS）
- 分类：boundary 29、hash_determinism 19、cross_scene_reuse 15、api_contract 6、truth_labels 12。
- OVR 9 场景项改为真实读取 `validateParams` 返回值后全部 PASS；`API-ASM-STATE` 加强谓词后 PASS；计数仍为 81/81，未增删既有测试项。

### 3.3 Three.js 浏览器 QA（46/46 PASS）
- 9 场景加载、分层显隐/恢复、拆解、装配演示、变体切换、时间轴对象运动、镜头/物体运动分别控制、无页面异常全部 PASS。
- `timeline_motion` 使用新谓词 `timelineMotionPass` 全部 PASS，实际值：
  - CONB construction：d=14，moved0=62，movedMid=37，movedEnd=0；
  - CONC construction：d=16，moved0=58，movedMid=28，movedEnd=0；
  - ANIM animation：d=15，moved0=0，movedMid=22，movedEnd=0；
  - CMP construction：d=7，moved0=8，movedMid=5，movedEnd=0；CMP animation：d=8，moved0=0，movedMid=10，movedEnd=0。
- CMP `assembly_demo`：p=0 `state_label=separated, assembled_count=12, total=221, offsets_applied=209, moved0=209`；p=0.5 `assembling, 122/221`；p=1 `assembled, 221/221, moved1=0`；PASS 且 expected 文案明确静态环境占位可保持原位。

### 3.4 Blender 几何检查（29/29 PASS）
- 9 collection / 1594 网格构件（+2 Empty 根节点，对象总数 1596 见既有资产定义）/ 0 几何失败 / 29 项检查 PASS；重建 blend 12,645,437 bytes。
- **资产可用性与哈希**：修复分支提交的 `assets/BRIDGE01_stage25_library.blend` 大小 12,645,437 bytes、SHA256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d`；本次在测试 worktree 实际由 dump 重建并保存的 blend SHA256 为 `d974f5449215e0340e0aeee1e1cf4959fea58d63366d0084a70c0a156fd0c916`（字节数相同）。Blender `.blend` 序列化元数据/顺序非完全确定，哈希差异不表示几何错误；提交资产未被修改（见保护审计），实际可用性由本次 Blender 后台加载 dump、构建并保存、重新统计几何 PASS 证明。

### 3.5 动态视频捕获（3/3 PASS）
重新逐帧捕获并编码 3 段 MP4，重新生成哈希与已提交视频逐一相同（字节级一致）：

| 视频 | 捕获帧数 | bytes | 重生成 SHA256 | 已提交 SHA256 | 一致 |
|---|---|---|---|---|---|
| `renders/stage25/stage25_anim_showcase.mp4` | 151 | 995,037 | `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c` | 同左 | 是 |
| `renders/stage25/stage25_construction_beam_demo.mp4` | 85 | 283,322 | `932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b` | 同左 | 是 |
| `renders/stage25/stage25_assembly_demo.mp4` | 30 | 151,597 | `7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722` | 同左 | 是 |

临时逐帧序列（detached 测试 worktree，不提交）：266 张 PNG、35,988,260 bytes；与 F-03 报告口径一致。

### 3.6 文档与证据一致性检查（45/45 PASS）
包含六门课程章节、关键文件存在、验证报告状态与哈希一致性等 45 项，在修复后的文档（`BRDG_01_14_TOTAL_INDEX.md`、`README.md`、`STAGE25_REPORT.md`）上全部 PASS，证明文档哈希表与章节结构未被本次修改破坏。

### 3.7 模型 dump 语义一致性
- 重新导出 dump：9 场景 / 1594 构件 / **4,880,395 bytes**（测试 worktree 工作树即 LF 字节）。
- 提交 blob（规范 LF）4,880,395 bytes，SHA256 `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0`；Windows CRLF 工作树 5,085,064 bytes。
- 重新导出 SHA256 `54fbbd933e8e54cc25392988c257bbb8817b711991ae10c8ed7a7942168270c1`，与提交 blob 仅 `generated_at` 不同（`2026-12-19T18:41:54.042Z` vs `2026-12-16T15:40:45.443Z`）；删除 `generated_at` 后 JSON 语义逐字段完全一致（`equal_excluding_generated_at=true`）。原始 `assets/stage25_model_dump.json` 未修改。

### 3.8 截图复现性观察（F-07）
本次浏览器 QA 重新捕获 11 张 views：10/11 与已提交截图字节一致，1/11 哈希不同（`renders/stage25/views/CMP_animation_t6.5.png`），与独立审核记录的 9/11 一致、2 张差异（`CMP_animation_t6.5.png`、`ENVU_standard_overview.png`）共同表明浏览器/GPU 像素级非确定性；未覆盖原始截图。验证 worktree 中截图差异不进入提交。

## 4. 新增修复测试（29/29 PASS）逐类说明

`tests/stage25_fix01_tests.mjs` 的真实结果见 `evidence/stage25_fix01_tests_report.json`，覆盖：

1. **文档状态与口径扫描**（11 项）：`DOC-INDEX-01/02`、`DOC-README-01`、`DOC-REPORT-STATUS`、`DOC-REPORT-F03/F04/F05/F07/F08/F09/F06` 全部 PASS；黑名单（“独立审核通过/待正式归档”于索引、旧 README 文案、280 文件/37.3 MB、321 构件、node_modules 继续指向等）均未命中。
2. **源码接入检查**（`SRC-INTEGRATION`）：确认 `stage25_checks.js` 全构件遍历/终点跳变/`left=${left.cross_slope}`/非独立几何标注，`extra_tests` 使用 `overridePass(vr, base, mod)`/`asmStatePass` 且无硬编码 `{ ok: true, baseHash`，`browser_qa` 使用 `timelineMotionPass(tl, src)` 且无旧 `tl.movedMid > 0,`。
3. **C06 正/负向**：CONB PASS 且 detail 标明全部参与构件；改第 2 构件目标位 +500 mm → FAIL（`traj_rest:CONB-S1:CONB-P1-PILE-12`）。
4. **T06 正/负向**：ANIM PASS 且同时输出起点/终点跳变；follower 在 12.5→12.55 s 制造 0→500 mm 跳变 → FAIL `discontinuity_at_window_end`。
5. **E05 正/负向**：ENVP PASS，detail 含 `left=0.02 / right=0.02` 且不含 `undefined`；左右横坡置 0 → FAIL `cross_slope`。
6. **A03 正/负向**：ASM PASS，title 含“非独立几何验证”、detail 含“派生字段”；篡改带父节点的 `world_position_mm[0] += 100` → FAIL `local_world:<node>`。
7. **OVR / API-ASM-STATE / timeline 辅助函数**：正向真实调用 PASS；负向（非法覆盖 `ok=false`、hash 不变、progress 0/1、标签非 assembling、动画初态移动、施工初态静止、末态未归位、中点静止）全部被拒绝。
8. **GAP 只读检查**：`00_Overview/GAPS.md` 表格行 `GAP-174`～`GAP-181` 各恰 1 条且状态列均 `OPEN`，无 `CLOSED`。

## 5. NOT_RUN / NOT_APPLICABLE 与验证限制

| 项 | 状态 | 原因与影响 |
|---|---|---|
| Stage 25 模型检查/扩展测试/浏览器 QA/Blender 几何/动态视频/文档检查/新修复测试 | PASS（全部实际执行） | 无核心 NOT_RUN |
| Blender 场景动画渲染、Remotion、Cycles 渲染 | **NOT_APPLICABLE** | Stage 25 交付不包含这些渲染产物/流程，本修复任务也未要求；未执行、未声称执行 |
| 固定软件渲染环境复现 11/11 截图字节一致 | **NOT_RUN** | 任务书 F-07 明确不要求为哈希一致重做场景，属可选实验；截图仅视觉辅助证据，几何/运动正确性由实跑模型/Blender/浏览器探针与视频复现支撑 |
| Stage 24 独立技术审核 | **NOT_RUN（不在本任务范围）** | 本任务只修复 Stage 25 审核问题，不将 Stage 24 标为审核通过；Stage 24 保持 `REVIEW_STATUS_UNVERIFIED` |

验证限制：测试代码冻结在 `6c6fb1d`；其后的报告/证据提交只新增 `experiments/Stage25ReviewFix01/` 文件，不改变任何被测代码/课程/模型/资产；测试在独立 detached worktree 执行，重新生成的 blend/dump/截图/日志/validation 均留在测试 worktree，未覆盖修复分支原始提交资产（上述重新生成件的哈希已记录于 `evidence/verification_summary.json`）。