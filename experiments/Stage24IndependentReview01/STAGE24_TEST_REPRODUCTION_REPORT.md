# Stage24 独立测试复跑报告（WP-04）

- 任务：`TASK-STAGE24-INDEPENDENT-REVIEW-01`
- 被审核分支/SHA：`learning/bridge-foundation-02` / `7af74da443627712e10b94d992b08f886a38a01f`
- 独立测试工作树：`E:\stage24-review01-test-wt`（detached HEAD @ `7af74da…`，运行前 `git status --short` 为空）
- 审核工作树：`E:\stage24-review01-wt`（`audit/stage24-independent-review-01`，仅新增 `experiments/Stage24IndependentReview01/`）
- 复跑日期：2026-12-20（Asia/Shanghai，UTC+8；约 11:53–11:56）
- 说明：所有测试在独立 detached 工作树中真实执行；测试脚本会重写该工作树中的 `validation/`、`logs/`、`drawings/`、`renders/`、`assets/` 输出，因此测试后测试工作树为 dirty，**这些测试工作树改动不提交、不回写审核分支或原始资产**。原始资产与本轮证据副本见 `STAGE24_GIT_AND_PROTECTION_AUDIT.md` 及 `evidence/results/`。

## 1. 测试环境与工具版本

| 项目 | 版本/值 |
|------|---------|
| OS | Microsoft Windows NT 10.0.19045.0 (Windows 10 19045) |
| Shell | PowerShell 7.6.4 |
| Node.js | v22.23.2 |
| Git | 2.56.0.windows.3 |
| Chrome | 159.0.8154.108（`C:\Program Files\Google\Chrome\Application\chrome.exe`，headless 用于 QA/截图） |
| Blender | 4.5.10 LTS（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`，hash 6dc0b208d1b5） |
| ffmpeg / ffprobe | 9.1-full_build（Gyan.FFmpeg 9.1） |
| 采集证据 | `evidence/environment.json` |

## 2. 命令、退出码与原始日志

所有命令工作目录：`E:\stage24-review01-test-wt\experiments\BridgeFoundation01`（除注明的独立只读检查）。完整机器可读记录：`evidence/commands_and_exit_codes.json`。

| # | 命令 | 退出码 | 实际输出摘要（本轮） | 原始日志（`evidence/logs/`） | 结果 JSON（`evidence/results/`） |
|---|------|--------|----------------------|------------------------------|------------------------------|
| 1 | `node tests/stage24_run_model_checks.mjs` | 0 | `runs=10 total=480 applicable=260 pass=260 fail=0 not_applicable=220 allOk=true` | `stage24_run_model_checks.mjs.log` | `stage24_model_structure_checks.json` |
| 2 | `node tests/stage24_node_tests.mjs` | 0 | `total=58 pass=58 fail=0 ok=true` | `stage24_node_tests.mjs.log` | `stage24_node_test_results.json` |
| 3 | `node tests/stage24_negative_tests.mjs` | 0 | `total=48 detected=48 pass=48 fail=0 ok=true` | `stage24_negative_tests.mjs.log` | `stage24_negative_test_results.json` |
| 4 | `node tests/stage24_variant_tests.mjs` | 0 | `total=29 pass=29 fail=0 allOk=true` | `stage24_variant_tests.mjs.log` | `stage24_variant_test_results.json` |
| 5 | `node tests/stage24_hash_tests.mjs` | 0 | `total=8 pass=8 fail=0 ok=true` | `stage24_hash_tests.mjs.log` | `stage24_hash_test_results.json` |
| 6 | `node tests/stage24_export_model_dump.mjs` | 0 | `scenes=5 total_components=537 file=assets\stage24_model_dump.json bytes=1858869` | `stage24_export_model_dump.mjs.log` | 导出文件在测试工作树，不提交 |
| 7 | `node tests/stage24_generate_drawings.mjs` | 0 | `drawings=17` | `stage24_generate_drawings.mjs.log` | 17 SVG 在测试工作树，不提交 |
| 8 | `node tests/stage24_check_drawings.mjs` | 0 | `files=17 checks=22 pass=22 fail=0 ok=true` | `stage24_check_drawings.mjs.log` | `stage24_svg_parameter_report.json`、`stage24_svg_drawing_manifest.json` |
| 9 | `node tests/stage24_check_documents.mjs` | 0 | `total=62 pass=62 fail=0 ok=true` | `stage24_check_documents.mjs.log` | `stage24_document_check_report.json` |
| 10 | `node tests/stage24_capture_scene.mjs` | 0 | `checks=52 pass=52 fail=0 screenshots=16 ok=true`；`pageErrors=[]` | `stage24_capture_scene.mjs.log` | `stage24_browser_qa_report.json`、`stage24_scene_screenshots.json` |
| 11 | `node tests/stage24_make_preview_video.mjs` | 0 | `screenshots=16 duration=28.766667s 1280x720 30/1 codec=h264 bytes=1095850 sha256=67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b ok=true` | `stage24_make_preview_video.mjs.log` | `stage24_video_report.json` |
| 12 | `blender.exe --background --factory-startup --python tests\stage24_blender_check.py --python-exit-code 1` | 0 | `objects=537 scenes=5 geometry_failures=0 checks=16 ok=True`；各场景 168/168/126/36/39 对象，max_bbox_diff_mm ≤ 0.003052 | `stage24_blender_check.py.log` | `stage24_blender_geometry_report.json` |

补充独立只读检查（不修改资产，均在审核工作树或只读内存运行）：

| # | 检查 | 退出码 | 实际输出/证据 |
|---|------|--------|----------------|
| 13 | 独立用 Blender 4.5.10 LTS 打开原 `.blend`，输出集合/对象/网格与 8 顶点 6 面检查 | 0 | `evidence/logs/blender_independent_open.log`：5 个 `STAGE24_*` 集合 168/168/39/126/36，537 个 MESH，`BAD_MESH_COUNT 0` |
| 14 | `ffprobe`/`ffmpeg -f null -` 探测与全片解码，抽取 t=1/10/20/27 s 帧 | 0 | `evidence/video_ffprobe.json`、`evidence/video_probe_summary.txt`、`evidence/screenshots/video_frame_*.png`；h264 1280×720 30/1 yuv420p 28.766667 s 863 帧，解码无错误 |
| 15 | 独立正常/非法/破坏/边界探针 `scripts/run_probes.mjs` | 0 | `evidence/code_probe_results.json`（结果见下表与 §4） |
| 16 | 证据采集 `scripts/collect_evidence.mjs` | 0 | `evidence/remote_refs_before_push.json`、`git_review_state.json`、`protection_diff_audit.json`、`gap_audit.json`、`protected_assets_audit.json`、`environment.json`、`wp07_status_conflict_audit.json` |

## 3. 与开发期历史数字对照

| 项目 | 开发期历史基准（仅对照，不预设） | 本轮独立复跑实际 | 差异 |
|------|----------------------------------|------------------|------|
| 模型结构 | 480 项，260 适用/260 通过/0 失败/220 不适用 | 480 / 260 / 260 / 0 / 220（10 runs） | 无 |
| Node | 58/58 | 58/58 | 无 |
| 负向 | 48/48 | 48/48 detected | 无 |
| 变体 | 29/29 | 29/29 | 无 |
| 哈希 | 8/8 | 8/8 | 无 |
| SVG | 17 文件/22 检查 | 17 文件/22 检查全部通过 | 无 |
| Blender 几何 | 16 检查/537 对象 | 16 检查/537 对象/0 geometry failures | 无 |
| 浏览器 QA | 52 检查/16 截图 | 52/52、16 截图、0 页面错误 | 无 |
| 视频 | 28.766667 s / 1280×720 / 30 fps | 28.766667 s（863 帧）/ 1280×720 / 30 fps / H.264 / bytes=1095850 / SHA-256 与原始资产一致 | 无 |
| 文档检查 | 62/62 | 62/62 | 无 |
| dump | 537 构件/5 场景 | 537 构件/5 场景；解析内容与原始 dump 除 `generated_at` 外完全一致 | 仅时间戳/换行差异 |

逐场景模型检查细分（`evidence/results/stage24_model_structure_checks.json`）：CS/CSH/SB 每个变体 48 总项（28 适用 PASS + 20 NA），SUB 每个变体 48 总项（26 PASS + 22 NA），LIB 每个变体 48 总项（20 PASS + 28 NA）；standard/wide 各一轮，共 10 runs × 48 = 480。哈希快照：CS `7dfc3804/a7191fa4`，CSH `a224820d/096f3015`，SB `d9fa9381/1101ee0f`，SUB `18eaed87/3320c10e`，LIB `a796dad9/d99efe7b`（standard/wide），与本轮独立重算一致。

## 4. 独立抽查与负向有效性验证

结果 JSON 见 `evidence/code_probe_results.json`：

- **正常样例** `NORMAL_CS`：标准 CS 构建 168 构件 / 262 关系 / hash `7dfc3804`；48 项检查中 28 适用全部 PASS、0 FAIL、20 NA。
- **非法参数** `INVALID_PARAM_NEG`：`tower_height_mm=-1` 被 `validateParams` 拒绝：`ok:false`，错误 `tower_height_mm 超出教学范围 [4000, 60000]: -1`。
- **单点破坏 1** `MUTATION_REMOVE_CABLE`：独立删除一根 `stay_cable` 后，CS03 返回 `FAIL`，detail `count:47!=48,bucket:1|L|0=5`。
- **单点破坏 2** `MUTATION_MOVE_CABLE`：独立将首根拉索塔端 X 偏移 300 mm 后，CS04 返回 `FAIL`，detail `start_point_mismatch:CS-CABLE-T01-L-P1-01`。
- 上述证明负向测试不是“恒真/空断言”，目标检查确实能检出真实模型破坏。
- 参数边界空档探针 P1～P8：见 `STAGE24_CODE_AND_MODEL_AUDIT.md` §3 F-01（属于审核发现，不影响本轮既有测试的真实通过）。

## 5. 未复跑/未覆盖与声明限制

- 12 项 Stage24 既有测试/检查入口已**全部复跑**，无 `NOT_RUN` 的既有核心入口。
- 未测试其他浏览器/移动端（`NOT_TESTED`）：本阶段 QA 口径为桌面 Chrome headless；不将 Chrome 52/52 外推为跨浏览器兼容性 PASS。
- 未进行真实物理/工程计算验证（`NOT_APPLICABLE`，本阶段不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`）。
- 未进行全量 16 张截图的逐张人工目视或视频全帧逐帧人工审阅；已做全量哈希一致性、浏览器 QA 与抽样目视，详见 `STAGE24_BLENDER_THREEJS_VISUAL_AUDIT.md`。
- 测试工作树的输出改动不纳入审核提交，也不用于覆盖任何原始资产；审核证据 JSON 为本轮测试生成后复制到 `evidence/results/` 的原始副本。