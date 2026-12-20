# Stage24 独立审核证据账本（Evidence Ledger）

- 被审核分支/SHA：`learning/bridge-foundation-02` @ `7af74da443627712e10b94d992b08f886a38a01f`
- 审核分支：`audit/stage24-independent-review-01` @ 审核工作树 `E:\stage24-review01-wt`
- 审核日期：2026-12-20（Asia/Shanghai）
- 证据完整性：本目录全部新增文件的路径、字节数、SHA-256 见 `STAGE24_REVIEW_MANIFEST.json`（基于 Git staged blob 规范字节计算，与远程提交字节一致）；Manifest 自身哈希在交付/推送后由外部核验记录。
- 复跑环境：`evidence/environment.json`（Windows 10.0.19045 / PowerShell 7.6.4 / Git 2.56.0.windows.3 / Node v22.23.2 / Chrome 159.0.8154.108 / Blender 4.5.10 LTS / ffmpeg 9.1）。

## 1. 测试原始日志（`evidence/logs/`，本轮真实执行产物）

| 日志文件 | 对应命令 | 退出码 | 关键原始输出 |
|----------|----------|--------|--------------|
| `stage24_run_model_checks.mjs.log` | `node tests/stage24_run_model_checks.mjs` | 0 | `STAGE24_MODEL_CHECKS runs=10 total=480 applicable=260 pass=260 fail=0 not_applicable=220 allOk=true` |
| `stage24_node_tests.mjs.log` | `node tests/stage24_node_tests.mjs` | 0 | `STAGE24_NODE_TESTS total=58 pass=58 fail=0 ok=true` |
| `stage24_negative_tests.mjs.log` | `node tests/stage24_negative_tests.mjs` | 0 | `STAGE24_NEGATIVE_TESTS total=48 detected=48 pass=48 fail=0 ok=true` |
| `stage24_variant_tests.mjs.log` | `node tests/stage24_variant_tests.mjs` | 0 | `STAGE24_VARIANT_TESTS total=29 pass=29 fail=0 allOk=true` |
| `stage24_hash_tests.mjs.log` | `node tests/stage24_hash_tests.mjs` | 0 | `STAGE24_HASH_TESTS total=8 pass=8 fail=0 ok=true` |
| `stage24_export_model_dump.mjs.log` | `node tests/stage24_export_model_dump.mjs` | 0 | `STAGE24_MODEL_DUMP scenes=5 total_components=537 ... bytes=1858869` |
| `stage24_generate_drawings.mjs.log` | `node tests/stage24_generate_drawings.mjs` | 0 | `STAGE24_SVG_GENERATE drawings=17` |
| `stage24_check_drawings.mjs.log` | `node tests/stage24_check_drawings.mjs` | 0 | `STAGE24_SVG_CHECK files=17 checks=22 pass=22 fail=0 ok=true` |
| `stage24_check_documents.mjs.log` | `node tests/stage24_check_documents.mjs` | 0 | `STAGE24_DOCUMENT_CHECK total=62 pass=62 fail=0 ok=true` |
| `stage24_capture_scene.mjs.log` | `node tests/stage24_capture_scene.mjs` | 0 | `STAGE24_BROWSER_QA checks=52 pass=52 fail=0 screenshots=16 ok=true` |
| `stage24_make_preview_video.mjs.log` | `node tests/stage24_make_preview_video.mjs` | 0 | `STAGE24_PREVIEW_VIDEO ... sha256=67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b ok=true` |
| `stage24_blender_check.py.log` | `blender --background --factory-startup --python tests\stage24_blender_check.py --python-exit-code 1` | 0 | 五场景 objects=168/168/126/36/39；`STAGE24_BLENDER_GEOMETRY objects=537 scenes=5 geometry_failures=0 checks=16 ok=True` |
| `blender_independent_open.log` | 审核工作树独立打开原 `.blend`（只读） | 0 | `BLENDER_OPEN_OK 4.5.10 LTS`；537 对象全为 8 顶点/6 面，`BAD_MESH_COUNT 0` |

> 测试日志为 PowerShell 重定向的原始完整输出副本；`evidence/commands_and_exit_codes.json` 记录全部命令、退出码、日志与结果文件映射。

## 2. 本轮复跑结果 JSON（`evidence/results/`，12 份）

| 结果文件 | 生成者（测试工作树） | 关键字段（2026-12-20 本轮时间） |
|----------|----------------------|----------------------------------|
| `stage24_model_structure_checks.json` | `stage24_run_model_checks.mjs` | `totals={runs:10,total:480,applicable:260,passed:260,failed:0,not_applicable:220}`；10 runs 哈希与基线一致 |
| `stage24_node_test_results.json` | `stage24_node_tests.mjs` | `total=58, passed=58, failed=0, ok=true` |
| `stage24_negative_test_results.json` | `stage24_negative_tests.mjs` | `total=48, detected=48, passed=48, failed=0, ok=true` |
| `stage24_variant_test_results.json` | `stage24_variant_tests.mjs` | `total=29, passed=29, failed=0, allOk=true` |
| `stage24_hash_test_results.json` | `stage24_hash_tests.mjs` | `total=8, passed=8, failed=0, ok=true` |
| `stage24_svg_parameter_report.json` | `stage24_check_drawings.mjs` | 17 文件/22 检查，22 PASS，0 FAIL |
| `stage24_svg_drawing_manifest.json` | SVG 生成/检查 | 17 个 SVG 清单与映射 |
| `stage24_document_check_report.json` | `stage24_check_documents.mjs` | `total=62, passed=62, failed=0, ok=true` |
| `stage24_browser_qa_report.json` | `stage24_capture_scene.mjs` | 52 检查全 PASS，16 截图，`pageErrors=[]` |
| `stage24_scene_screenshots.json` | `stage24_capture_scene.mjs` | 16 张截图路径/清单元数据 |
| `stage24_video_report.json` | `stage24_make_preview_video.mjs` | 16 截图×1.8 s，28.766667 s，1280×720，30/1，h264，bytes=1095850，sha256=`67ed2cf1…4a14b`，`kind=screenshot_montage_validation_preview` |
| `stage24_blender_geometry_report.json` | `stage24_blender_check.py` | 5 集合/537 对象/4296 顶点/3222 面/0 geometry failures/16 检查全 ok；五场景 model_hash 与模型一致 |

## 3. 独立探针与自动采集证据（`evidence/`）

| 文件 | 来源/方法 | 关键结论 |
|------|-----------|----------|
| `commands_and_exit_codes.json` | 手工汇总实际命令与退出码 | 16 组命令/检查退出码均 0（C01～C16） |
| `environment.json` | `scripts/collect_evidence.mjs` + 本机版本查询 | 完整环境与工具版本 |
| `video_ffprobe.json`、`video_probe_summary.txt` | `ffprobe` 9.1 | H.264/yuv420p/1280×720/30fps/28.766667s/863 帧/1,095,850 B |
| `code_probe_results.json` | `scripts/run_probes.mjs` | 正常 CS 28/28 PASS；非法塔高被拒；删除/移动拉索触发 CS03/CS04 FAIL；P1～P8 边界探针（F-01） |
| `model_counts_check.txt` | 独立 Node 构建五场景 | 168/168/126/36/39 构件、262/262/162/41/12 关系、2/2/2/0/4 装配；TYPE_DEFS=40；LIB 26 类型/28 covered/4 装配/7 塔柱/6 横梁 |
| `stage23_hash_check.txt` | 独立 `src/core/model.js` 构建 | Stage23 五场景 standard/wide 哈希与归档基线一致 |
| `remote_refs_before_push.json` | `git ls-remote --heads origin`（审核提交前） | 六个基线 ref 全匹配；审核前远程无 `audit/stage24-independent-review-01` |
| `git_review_state.json` | `git rev-parse/status/log` | HEAD `7af74da…` 匹配；记录 5 提交链；初始无受保护路径改动 |
| `protection_diff_audit.json` | `git diff --name-status 5429362d..7af74da` | 96 A / 7 M / 0 D；7 M 全为允许文档；清单外修改=[] |
| `stage23_protected_hashes.json` | 逐文件比较基线/目标 blob SHA-1 | 138 个基线 Stage23 既有文件中 136 不变，2 个为允许文档（CONVENTIONS/README） |
| `gap_audit.json` | 解析跨版本 `00_Overview/GAPS.md` / `STAGE24_GAPS.md` | 目标新增 GAP-166～173 全 OPEN；165 个历史 GAP 状态零变化；Stage25/Stage35 中历史 GAP 与 Stage24 GAP 均未变 |
| `protected_assets_audit.json` | 逐文件 SHA-256 + `git hash-object` 对比目标 blob | 43/43 匹配（config、dump、blend、mp4、4 lessons、报告、GAPS、16 视图截图、17 SVG） |
| `wp07_status_conflict_audit.json` | `git ls-tree/grep/show` 调查 | 目标树无 `BRDG_01_14_TOTAL_INDEX.md` 且无虚假通过声明；Stage25 归档中该索引标 `REVIEW_STATUS_UNVERIFIED` |

## 4. 截图与视频帧（`evidence/screenshots/`，8 张 PNG）

| 文件 | 来源 | 用途 |
|------|------|------|
| `CS_standard_overview.png` | 原始 `renders/stage24/views/` 副本 | CS 目视抽检（双塔+扇形拉索+基础） |
| `SB_standard_overview.png` | 同上 | SB 目视抽检（主缆/吊索/鞍座/锚碇） |
| `SUB_standard_overview.png` | 同上 | SUB 目视抽检（墩/盖梁/支座/承台/桩/桥台/引道） |
| `LIB_standard_overview.png` | 同上 | LIB 目视抽检（构件目录实例） |
| `video_frame_t1s.png`、`video_frame_t10s.png`、`video_frame_t20s.png`、`video_frame_t27s.png` | 独立 `ffmpeg -ss` 从原 MP4 抽帧 | 验证视频可解码、内容为截图蒙太奇 |

> 4 张原截图副本与审核工作树原文件 SHA-256 一致；未修改原件。全部 16 张原始截图的哈希均与 `E:\stage24-views-baseline.txt` 基线一致（0 差异）。

## 5. 可复现脚本（`scripts/`）

| 文件 | 作用 | 写操作边界 |
|------|------|------------|
| `collect_evidence.mjs` | 生成远程 refs/diff/GAP/资产哈希/WP-07/环境 JSON | 只读仓库与受保护资产；仅写本审核目录 `evidence/` |
| `run_probes.mjs` | 正常/非法/单点破坏/参数边界探针 | 仅内存操作测试工作树模型；仅写 `evidence/code_probe_results.json` |
| `generate_manifest.mjs` | 生成本次审核 Manifest（staged blob 字节的 SHA-256/大小） | 仅写 `STAGE24_REVIEW_MANIFEST.json` |

## 6. 证据链对应关系（问题 → 证据）

| 结论/问题 | 支撑证据 |
|-----------|----------|
| 测试全量复跑通过、数字与基线一致 | `evidence/logs/*`、`evidence/results/*.json`、`commands_and_exit_codes.json` |
| F-01 参数边界空档/bounds 未消费 | `code_probe_results.json`（P1～P8）、`STAGE24_CODE_AND_MODEL_AUDIT.md`、源码路径与行号 |
| F-02 U05 空循环 | 源码 `stage24_checks.js:108-112`（静态精读） |
| F-03 恒真表达式 | 源码 `substructure.js:83`（静态精读） |
| F-04 文档字段不一致 | 独立 `Model.build('CS')` 键集输出、`lessons/BRDG-08:23-25`、`knowledge/04:27,29` |
| F-05 报告占位 | `STAGE24_REPORT.md:89,109,122,131-135`、`results/stage24_document_check_report.json`（62/62） |
| F-06 WP-07 | `wp07_status_conflict_audit.json`、`STAGE24_GIT_AND_PROTECTION_AUDIT.md` §6 |
| Blender/Three.js/视频真实性 | `logs/blender_independent_open.log`、`logs/stage24_blender_check.py.log`、`results/stage24_blender_geometry_report.json`、`results/stage24_browser_qa_report.json`、`video_ffprobe.json`、`video_probe_summary.txt`、`screenshots/*` |
| 保护边界通过 | `remote_refs_before_push.json`、`git_review_state.json`、`protection_diff_audit.json`、`stage23_protected_hashes.json`、`gap_audit.json`、`protected_assets_audit.json` |

## 7. 证据账本结论

- 所有关键结论均有原始日志、机器可读 JSON 或源码/资产哈希支撑；C01～C16 退出码均为 0；无伪造/复制历史数字冒充本轮结果；测试工作树输出不提交、不覆盖原始资产。
- 证据文件完整哈希见 `STAGE24_REVIEW_MANIFEST.json`；本账本不重复列出 SHA-256 以避免与 Manifest 双份手工维护不一致，Manifest 为唯一哈希事实源。