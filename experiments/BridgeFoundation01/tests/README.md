# 测试与验证说明（BridgeFoundation01 / Stage 23 归档 + Stage 24）

## 0. Stage 24 测试与验证（BRDG-05～08，`learning/bridge-foundation-02`）

Stage 24 全部测试脚本均位于 `tests/`，结果写入 `validation/stage24_*.json` 与 `logs/stage24_*.log`；不修改 Stage 23 历史验证证据。当前状态：**开发完成 / 待独立审核**，真实性等级 **STRUCTURE_VALIDATED**。

| 脚本 | 作用 | 输出 |
|------|------|------|
| `tests/stage24_export_model_dump.mjs` | 统一导出 5 场景（CS/CSH/SB/SUB/LIB）standard/wide 参数、构件、关系、装配、区与哈希 | `assets/stage24_model_dump.json`、`logs/stage24_export_model_dump.log` |
| `tests/stage24_run_model_checks.mjs` | 5 场景 × standard/wide × 48 项检查（U01～U12 + CS01～10 + SB01～10 + SUB01～08 + LIB01～08），三分类 PASS/FAIL/NOT_APPLICABLE | `validation/stage24_model_structure_checks.json`、`logs/stage24_model_checks.log` |
| `tests/stage24_node_tests.mjs` | 58 项 Node 功能/参数/接口/关系/拆解/恢复/兼容测试 | `validation/stage24_node_test_results.json`、`logs/stage24_node_tests.log` |
| `tests/stage24_negative_tests.mjs` | 48 项真实单点破坏负向测试，逐项确认目标检查 ID FAIL | `validation/stage24_negative_test_results.json`、`logs/stage24_negative_tests.log` |
| `tests/stage24_variant_tests.mjs` | 29 个跨场景 standard/wide/overrides 参数变体，完整检查与哈希变更 | `validation/stage24_variant_test_results.json`、`logs/stage24_variant_tests.log` |
| `tests/stage24_hash_tests.mjs` | 8 项哈希基线/确定性/敏感性/操作不变/键顺序/Stage 23 兼容测试 | `validation/stage24_hash_test_results.json`、`logs/stage24_hash_tests.log` |
| `tests/stage24_generate_drawings.mjs` | 从 dump 生成 17 张 Stage 24 SVG 图纸（CS/CSH/SB/SUB/LIB 各视图） | `drawings/stage24/*.svg`、`validation/stage24_svg_drawing_manifest.json`、`logs/stage24_generate_drawings.log` |
| `tests/stage24_check_drawings.mjs` | 校验 SVG 存在、XML/svg 属性、参数 metadata/页脚与 dump 一致、hash/计数/ID 唯一/非法值 | `validation/stage24_svg_parameter_report.json`、`logs/stage24_check_drawings.log` |
| `tests/stage24_capture_scene.mjs` | Chrome headless 浏览器 QA：5 场景 × standard/wide、WebGL、同步、截图、视图、overrides、查询、隐藏/图层/拆解、面板切换 | `validation/stage24_browser_qa_report.json`、`validation/stage24_scene_screenshots.json`、`renders/stage24/views/*.png`、`logs/stage24_browser_qa.log` |
| `tests/stage24_make_preview_video.mjs` | 将 16 张真实截图合成 28.77 s 短验证预览视频（截图蒙太奇，非施工/受力动画） | `renders/stage24/stage24_validation_preview.mp4`、`validation/stage24_video_report.json`、`logs/stage24_video.log` |
| `tests/stage24_blender_check.py` | Blender 4.5.10 后台构建 5 collection / 537 对象，验证闭合网格/非流形/体积/包围盒误差并保存 `.blend` | `assets/BRIDGE01_stage24_library.blend`、`validation/stage24_blender_geometry_report.json`、`logs/stage24_blender_check.log` |
| `tests/stage24_check_documents.mjs` | Stage 24 文档本地链接、关键路径、验证报告数值一致性与 GAP/状态保护自检 | `validation/stage24_document_check_report.json`、`logs/stage24_document_check.log` |

Stage 24 运行顺序：`stage24_export_model_dump.mjs` → `stage24_run_model_checks.mjs` → `stage24_node_tests.mjs` → `stage24_negative_tests.mjs` → `stage24_variant_tests.mjs` → `stage24_hash_tests.mjs` → `stage24_generate_drawings.mjs` → `stage24_check_drawings.mjs` → Blender `stage24_blender_check.py` → `stage24_capture_scene.mjs` → `stage24_make_preview_video.mjs` → `stage24_check_documents.mjs`。

Stage 24 结果摘要（以 `validation/stage24_*.json` 为准）：模型结构检查 480 总项 **PASS 260 / FAIL 0 / NOT_APPLICABLE 220**（allOk=true）；Node 58/58；负向 48/48；变体 29/29；哈希 8/8；SVG 17 文件 / 22 检查 PASS；Blender 5 collection / 537 对象 / 16 检查 PASS（blend SHA256 `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649`）；浏览器 QA 52/52 + 16 截图；短验证视频 28.77 s / 1280×720 / 30 fps / H.264 / SHA256 `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b`。`NOT_APPLICABLE` 单列不计 PASS；负向测试必须真实触发目标检查 FAIL。Stage 24 新增 GAP-166～173 全部 OPEN；不关闭历史 GAP。

---

# Stage 23 测试与历史证据（BRDG-01～04）

## 1. 脚本列表

| 脚本 | 作用 | 输出 |
|------|------|------|
| `tests/export_model_dump.mjs` | 导出 5 场景 × 2 变体模型与哈希到 JSON | `assets/model_dump.json`, `logs/export_model_dump.log` |
| `tests/run_model_checks.mjs` | 对 5 场景 × standard/wide 执行 48 项/场景检查（含通用、LAYOUT、BEAM、S、C、H、ARCH、AS、P、D） | `validation/model_structure_checks.json`, `logs/model_checks.log` |
| `tests/node_tests.mjs` | 单元/逻辑测试（66 项）：桥型判别（6 类正样本 + 刚构/组合体系修正负向与正样本）、构件四分法、字典、总体布置与 0%/±2%/4%/左右独立引道纵坡几何、拱轴、模型关系、命名、C/S 差异等 | `validation/node_test_results.json`, `logs/node_tests.log` |
| `tests/negative_tests.mjs` | 27 个负向破坏测试，验证预期检查 ID 真实 FAIL（含 5 项坡度远端高程/连接不连续/坡面退化/坡向反转/超限配置） | `validation/negative_test_results.json`, `logs/negative_tests.log` |
| `tests/hash_tests.mjs` | 39 项哈希确定性与参数敏感性检查（含修正前五场景 standard/wide 哈希冻结与显式 0% 不变断言） | `validation/hash_test_results.json`, `logs/hash_tests.log` |
| `tests/variant_tests.mjs` | 73 项 standard/wide、拱轴/矢跨比与引道纵坡参数变体检查 | `validation/variant_test_results.json`, `logs/variant_tests.log` |
| `tests/generate_drawings.mjs` | 生成 21 张 SVG（15 模型视图 + 6 桥型示意） | `drawings/*.svg`, `logs/generate_drawings.log` |
| `tests/check_drawings.mjs` | 校验 SVG 数据属性/参数页脚/传力路径文字与模型参数一致 | `validation/svg_parameter_report.json`, `logs/svg_parameter_check.log` |
| `tests/blender_build_check.py` | Blender 构建 5 场景 262 对象、旋转拱段应用变换、拓扑/非流形/包围盒检查并保存库 | `assets/BRIDGE01_bridge_library.blend`, `validation/blender_geometry_report.json`, `logs/blender_checks.log` |
| `tests/browser_harness.mjs` | 启动本地 Chrome headless CDP 测试服务 | `logs/browser_qa.log` |
| `tests/capture_scene.mjs` | 浏览器 QA（双变体、场景、进度、对照页、零错误）与 6 张截图 | `validation/browser_qa_report.json`, `validation/scene_screenshots.json`, `renders/views/*.png`, `logs/browser_qa.log` |
| `tests/check_video.mjs` | 视频属性、freezedetect、关键帧/采样帧、固定相机对象逐帧几何变化证据 | `validation/video_render_report.json`, `validation/video_frame_object_evidence.json`, `logs/video_check.log` |
| `tests/check_document_consistency.mjs` | 文档一致性检查（README/STAGE23_REPORT/INDEX/ROADMAP/CHANGELOG/GAPS，26 项，含文档路径报告与审核修正记录） | `validation/document_consistency_report.json`, `logs/document_consistency.log` |
| `tests/check_document_paths.mjs` | Stage 23 全部 Markdown 本地路径引用检查（外部 URL 排除，缺失/已删除/目录误写判 FAIL，内置 7 项检查器自检；参与归档流程时记录 run_id 并 fresh-log 覆盖日志） | `validation/document_path_report.json`, `logs/document_path_check.log` |
| `tests/check_stage23_archive.mjs` | Stage 23 正式归档状态一致性检查（24 项：阶段报告/README/INDEX/ROADMAP/CHANGELOG 状态、审核 SHA 与归档 SHA 区分、证据与五模型资产存在、GAP OPEN、零坡度哈希基线、核心/资产零修改、main 保护；A18/A20/A24 已增强本轮 run_id、日志 freshness、manifest 文件数/哈希、lineage 时间顺序与证据分类校验） | `validation/archive_consistency_report.json`, `logs/archive_consistency.log` |
| `tests/write_render_manifest.mjs` | 绑定模型/视频/截图/图纸/文档/验证报告与最终文档路径报告的 SHA256 渲染清单；明确排除自身与步骤 3 归档自引用报告/日志（避免循环依赖） | `validation/render_manifest.json`, `logs/render_manifest.log` |

归档证据链最终一致性流程（BRIDGE-STAGE23-ARCHIVE-EVIDENCE-FIX-01）：唯一调度入口为 tests/run_archive_verification.mjs，按 document_path_report → render_manifest → archive_consistency_report → 只读最终审计单向执行，四步共享同一 STAGE23_ARCHIVE_RUN_ID，并用 fresh-log 覆盖写入旧报告/日志，避免旧日志追加或旧结果复用。渲染清单只排除 validation/render_manifest.json（清单自身）、validation/archive_consistency_report.json 与 logs/archive_consistency.log（步骤 3 才生成的归档自引用证据），不排除任何普通课程、模型、图纸、视频或技术测试报告；因此渲染清单绑定文件数为 79，归档报告 A20 读取文件数同为 79。只读最终审计脚本为 tests/audit_archive_evidence.mjs，不写三份报告，仅校验三份报告存在、同一 run_id、严格时间顺序、PASS/FAIL、SHA256、文件数量、日志单轮 freshness、受保护目录 diff 与 main，并在 logs/archive_final_audit.log 留痕。

## 2. 运行顺序

按 `README.md` §2 的顺序执行；其中 Blender 使用本机 `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`，Remotion 使用 `package.json` 的 `remotion:render` 脚本或直接 `npx remotion render`，浏览器使用 `C:\Program Files\Google\Chrome\Application\chrome.exe`。

## 3. 结果读取原则

- 所有 JSON 结果包含 `generated_at`、`stage: 23`、`totals` 或等价汇总字段；以最新一次真实执行结果为准。
- 模型检查中 `NOT_APPLICABLE` 单列，不计入 `passed`；任何必需构件缺失或适用检查失败都会使 `failed > 0` 且 `ok=false`。
- 负向测试只有在预期检查 ID 真实返回 `FAIL` 时才算通过；不得只断言“模型可运行”。
- 归档证据链三份报告日志由调度器以 fresh-log 模式覆盖写入（每轮仅 1 条 run 头），不混入旧日志；其他开发日志可能保留早期重试记录；最终结果以 `validation/*.json` 与只读审计为准；不得手工改写 JSON 或伪造时间戳。
- 验证边界：全部结果只证明几何、空间、构件组成、支承/连接关系、参数变体、确定性与表达链一致性，不证明承载力/抗震/抗风/疲劳/稳定/预应力/规范符合性（GAP-157～164）。

## 4. 当前结果摘要（2026-12-16）

- 模型结构检查：480 项总项，PASS 266 / FAIL 0 / NOT_APPLICABLE 214。
- Node 66/66、负向 27/27、哈希 39/39、参数变体 73/73、SVG 参数对应 78/78；文档路径检查 17 份 Markdown，共 538 项，PASS 538 / FAIL 0，自检 7/7（归档后重跑结果，以 `validation/document_path_report.json` 为准）；归档状态一致性 24/24（`validation/archive_consistency_report.json`，A18/A20/A24 已含证据链一致性校验）；渲染清单 79 文件 / 14 checks PASS（allOk=true），归档报告读取文件数同为 79；只读最终审计 E01～E09 全部 PASS（logs/archive_final_audit.log）。
- Blender：5 场景 262 对象，ok=true。
- 浏览器 QA 28/28，截图 6 张。
- 视频 10/10：12 s / 360 帧 / 30 fps / 1280×720，freezedetect 无冻结；S/C/P 各 119/119 帧对对象几何变化。
- 归档前文档一致性 26/26 保留为历史证据（`validation/document_consistency_report.json`）；归档后状态一致性以 `tests/check_stage23_archive.mjs` 实测与 `validation/archive_consistency_report.json` 为准；渲染清单以 `validation/render_manifest.json` 为准（79 文件，排除归档自引用证据）；最终审计见 logs/archive_final_audit.log。






