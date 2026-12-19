# Stage 25 归档前验证报告（STAGE25_ARCHIVE_VALIDATION_REPORT）

> 任务：`TASK-STAGE25-OFFICIAL-ARCHIVE-01`（WP-03 归档前定点回归） ｜ 日期：2026-12-20 ｜ 执行者：Doubao MainAgent
> 被审核/归档基线：`audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43`
> 归档分支：`archive/stage25-bridge-foundation-01` ｜ 正式归档提交 SHA：`ee65e880a629ec72e1a1c0f09039d6e34302c9f2` ｜ 最终归档 HEAD：后续元数据/Manifest 同步提交（精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）

## 1. 环境与工具版本

| 项目 | 值 |
|------|----|
| 操作系统 | Windows 10.0.19045（Local PC） |
| Shell | PowerShell 7.6.4 |
| Git | `git version 2.56.0.windows.3` |
| Node.js | `v22.23.2` |
| Chrome | `159.0.8154.108` |
| Blender | `4.5.10 LTS`（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`） |
| ffmpeg / ffprobe | `9.1-full_build-www.gyan.dev` |
| 归档工作树 | `E:\stage25-archive01-wt`（分支 `archive/stage25-bridge-foundation-01`） |
| 干净测试工作树 | `E:\stage25-archive01-test-wt`（detached candidate snapshot `147962d6ec9fe6f97a5e42a59ecae8113a53e1e1`，树 `81d3dccbfb4a4499df2ac9c676f437a9034cb33b`，基于 `e062df6…`） |
| 测试前状态 | 测试工作树 `git status --short` 为空（clean），未修改任何测试输入 |

说明：测试在提交前候选快照的干净 detached worktree 中执行；最终归档工作树相对该快照的差异仅为新增归档报告、Manifest 与冻结证据文件（`experiments/Stage25OfficialArchive/`），测试涉及的源码、测试与 Stage 25 课程/索引文档一致。

## 2. 实际执行命令、退出码与结果

统一在 `E:\stage25-archive01-test-wt\experiments\BridgeFoundation01` 下执行（PowerShell 7）：

| # | 命令 | 退出码 | 实际输出摘要 |
|---|------|--------|--------------|
| 1 | `node tests/stage25_check_documents.mjs` | `0` | `STAGE25_DOCUMENT_CHECK total=45 pass=45 fail=0 ok=true` |
| 2 | `node tests/stage25_run_model_checks.mjs` | `0` | `STAGE25_MODEL_CHECKS runs=18 total=1080 applicable=444 pass=444 fail=0 not_applicable=636 allOk=true` |
| 3 | `node tests/stage25_extra_tests.mjs` | `0` | `STAGE25_EXTRA_TESTS total=81 pass=81 fail=0 ok=true categories={"boundary":29,"hash_determinism":19,"cross_scene_reuse":15,"api_contract":6,"truth_labels":12}` |
| 4 | `node tests/stage25_fix01_tests.mjs` | `0` | `STAGE25_FIX01_TESTS total=29 pass=29 fail=0 ok=true` |
| 5 | `node tests/stage25_browser_qa.mjs` | `0` | `STAGE25_BROWSER_QA checks=46 pass=46 fail=0 ok=true` |
| 6 | `& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' -b --factory-startup --python tests\stage25_blender_check.py` | `0` | `STAGE25_BLENDER_GEOMETRY objects=1594 scenes=9 geometry_failures=0 checks=29 ok=True` |
| 7 | `$env:OUT_FILE='E:\stage25-archive01-wt\experiments\Stage25OfficialArchive\evidence\archive_precheck.json'; node archive_precheck.mjs`（在 `experiments/Stage25OfficialArchive/scripts` 下） | `0` | `ARCHIVE_PRECHECK total=6 pass=6 fail=0 ok=true` |

原始日志（`evidence/logs/`）：
- `stage25_check_documents.mjs.log`
- `stage25_run_model_checks.mjs.log`
- `stage25_extra_tests.mjs.log`
- `stage25_fix01_tests.mjs.log`
- `stage25_browser_qa.mjs.log`
- `stage25_blender_check.py.log`
- `archive_precheck.mjs.log`

原始 JSON 结果（`evidence/results/` 与 `evidence/archive_precheck.json`）：
- `stage25_document_check_report.json`
- `stage25_model_structure_checks.json`
- `stage25_extra_tests.json`
- `stage25_fix01_tests_report.json`
- `stage25_browser_qa_report.json`
- `stage25_blender_geometry_report.json`
- `evidence/archive_precheck.json`

## 3. 定点回归覆盖核对

| WP-03 要求 | 覆盖方式 | 结果 |
|------------|----------|------|
| 文档检查 | 命令 #1（45 项），含状态索引/Stage 24 状态/归档说明/旧文案检查 | PASS 45/45，exit 0 |
| 模型结构检查 | 命令 #2（18 runs，444 applicable） | PASS 444/444，exit 0 |
| 扩展测试 | 命令 #3（81 项，5 类） | PASS 81/81，exit 0 |
| Three.js 浏览器 QA | 命令 #5（真实 Chrome 9 场景，46 项） | PASS 46/46，exit 0 |
| Blender 几何检查 | 命令 #6（9 场景 1594 对象，29 checks） | PASS，geometry_failures=0，exit 0 |
| FIX-01 新增回归测试 | 命令 #4（29 项，含负向测试） | PASS 29/29，exit 0 |
| C06 相关测试 | 命令 #4 `C06-POS`/`C06-NEG`；`archive_precheck` `C06-MULTIPLIER-DOC-CODE` | PASS |
| T06 相关测试 | 命令 #4 `T06-POS`/`T06-NEG`；命令 #2 T06 时序检查 | PASS |
| OVR 相关测试 | 命令 #4 `OVR-POS`/`OVR-NEG-1`/`OVR-NEG-2`（真实调用 `validateParams`） | PASS |
| 相机行为源码/文档一致性 | `archive_precheck` `CAMERA-SRC-DOC-CONSISTENCY`（检查 `applyCameraOverride` 无 else 复位分支；知识文档与导读含“不会自动复位/setView”，无旧“用户轨道视角”表述） | PASS |
| 三段视频完整性 | `archive_precheck` `VIDEO-INTEGRITY`（字节数 + SHA-256 + ffprobe 流参数） | PASS 3/3 |
| GAP 保护检查 | `archive_precheck` `GAP-PROTECTION`（GAPS/STAGE24_GAPS/STAGE25_GAPS 与 `e062df6` 归一化行尾后逐字节一致；181 条 174 OPEN / 7 CLOSED；GAP-174～181 全 OPEN）+ 命令 #4 `GAP-174-181-OPEN` | PASS |

### 3.1 追加验收门禁对照

任务书预期 vs 实际结果：模型结构 `444/444`（实际 444/444，总 1080 含 636 N/A）；扩展测试 `81/81`（实际 81/81）；浏览器 QA `46/46`（实际 46/46）；Blender 几何检查 `29` 项（实际 29 checks，`ok=True`）；FIX-01 回归 `29/29`（实际 29/29）；文档检查 `45` 项（实际 45/45，无新增错误）。**全部通过，无核心测试失败。**

### 3.2 视频完整性核验明细

| 视频 | 字节数 | SHA-256 | 流参数 |
|------|--------|---------|--------|
| `renders/stage25/stage25_anim_showcase.mp4` | 995,037 | `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c` | H.264 / yuv420p / 1280×720 / 30 fps / 453 帧 / 15.100000 s |
| `renders/stage25/stage25_construction_beam_demo.mp4` | 283,322 | `932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b` | H.264 / yuv420p / 1280×720 / 30 fps / 425 帧 / 14.166667 s |
| `renders/stage25/stage25_assembly_demo.mp4` | 151,597 | `7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722` | H.264 / yuv420p / 1280×720 / 30 fps / 180 帧 / 6.000000 s |

### 3.3 归档预检 6 项结果（`evidence/archive_precheck.json`）

1. `CAMERA-SRC-DOC-CONSISTENCY` PASS（`hasGuard=true`、`hasNoResetBranch=true`、`docNoStaleUserOrbitWording=true`、`lessonClarified=true`）
2. `C06-MULTIPLIER-DOC-CODE` PASS（`logic15=true`、`stale17Hits=""`）
3. `VIDEO-INTEGRITY` PASS（三段字节数/SHA/ffprobe 均匹配）
4. `GAP-PROTECTION` PASS（`gapUnchanged=true`；181/174/7；GAP-174～181 全 OPEN）
5. `STAGE24-STATUS-PROTECTED` PASS（`totalIndexUnverified=true`、`totalIndexWait=true`、`readmeUnverified=true`）
6. `REVIEW-REPORTS-PRESERVED` PASS（`review1Exists=true`、`review2Exists=true`、`diffFromBase=""`）

## 4. 未执行项目及原因（不得记为 PASS）

| 项目 | 状态 | 原因与影响评估 |
|------|------|----------------|
| `node tests/stage25_export_model_dump.mjs` | `NOT_RUN` | WP-03 定点回归清单未要求重新导出；原始 dump 属受保护历史资产，重新导出会改写测试工作树资产且存在时间戳/序列化差异风险；模型结构 444/444 与扩展 81/81 已基于现有 dump 验证。不构成归档阻塞。 |
| `node tests/stage25_capture_animations.mjs` | `NOT_RUN` | 重渲染三段视频成本高且属于原始视频资产；本轮 WP-03 的“视频文件完整性检查”通过 `VIDEO-INTEGRITY`（字节数、SHA-256、ffprobe 帧数/时长/编码）实际执行。视频视觉复核结论沿用第二轮独立审核已披露范围。不构成归档阻塞。 |
| 归档后远程自检（WP-08） | 归档提交推送后执行 | 结果将记录于 `STAGE25_ARCHIVE_EVIDENCE_LEDGER.md` 的 WP-08 章节与最终交付报告。 |

## 5. 验证过程说明与限制

- 归档准备期间预检/测试迭代曾发现并修正：Stage 25 README/索引状态文案与旧断言不一致、预检脚本对报表中旧错误倍数符号的误报、GAP 文件 CRLF/LF 行尾比较方式、BRDG-13 导读缺少“不会自动复位”字面说明；修正后已在最终候选快照上重跑全部 7 项测试并保存通过日志。最终日志为冻结版本。
- 测试执行不修改提交内容；测试工作树运行产生的 `validation/`、`logs/` 与部分视图 PNG/Blend 临时改动不进入归档提交，归档提交保留原始受保护资产。
- 验证结论边界：上述通过结果支持 `STRUCTURE_VALIDATED` 与程序化 `KINEMATICS_VALIDATED`，仅部分支持展示层 `VISUAL_VALIDATED`；**不构成** `PHYSICS_VALIDATED` 或 `ENGINEERING_VALIDATED` 证据。