# 测试与验证说明（BridgeFoundation01 / Stage 23）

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
| `tests/check_document_consistency.mjs` | 文档一致性检查（README/STAGE23_REPORT/INDEX/ROADMAP/CHANGELOG/GAPS，26 项，含文档路径报告与审核修正记录） | `validation/document_consistency_report.json`, `logs/document_consistency.log` |\n| `tests/check_document_paths.mjs` | Stage 23 全部 Markdown 本地路径引用检查（外部 URL 排除，缺失/已删除/目录误写判 FAIL，内置 7 项检查器自检） | `validation/document_path_report.json`, `logs/document_path_check.log` |
| `tests/check_stage23_archive.mjs` | Stage 23 正式归档状态一致性检查（24 项：阶段报告/README/INDEX/ROADMAP/CHANGELOG 状态、审核 SHA 与归档 SHA 区分、证据与五模型资产存在、GAP OPEN、零坡度哈希基线、核心/资产零修改、main 保护） | `validation/archive_consistency_report.json`, `logs/archive_consistency.log` |
| `tests/write_render_manifest.mjs` | 绑定模型/视频/截图/图纸/验证报告的 SHA256 渲染清单 | `validation/render_manifest.json`, `logs/render_manifest.log` |

## 2. 运行顺序

按 `README.md` §2 的顺序执行；其中 Blender 使用本机 `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`，Remotion 使用 `package.json` 的 `remotion:render` 脚本或直接 `npx remotion render`，浏览器使用 `C:\Program Files\Google\Chrome\Application\chrome.exe`。

## 3. 结果读取原则

- 所有 JSON 结果包含 `generated_at`、`stage: 23`、`totals` 或等价汇总字段；以最新一次真实执行结果为准。
- 模型检查中 `NOT_APPLICABLE` 单列，不计入 `passed`；任何必需构件缺失或适用检查失败都会使 `failed > 0` 且 `ok=false`。
- 负向测试只有在预期检查 ID 真实返回 `FAIL` 时才算通过；不得只断言“模型可运行”。
- 日志可能保留早期开发重试记录（追加写入），最终结果以 `validation/*.json` 为准；不得手工改写 JSON 或伪造时间戳。
- 验证边界：全部结果只证明几何、空间、构件组成、支承/连接关系、参数变体、确定性与表达链一致性，不证明承载力/抗震/抗风/疲劳/稳定/预应力/规范符合性（GAP-157～164）。

## 4. 当前结果摘要（2026-12-16）

- 模型结构检查：480 项总项，PASS 266 / FAIL 0 / NOT_APPLICABLE 214。
- Node 66/66、负向 27/27、哈希 39/39、参数变体 73/73、SVG 参数对应 78/78；文档路径检查 17 份 Markdown，共 538 项，PASS 538 / FAIL 0，自检 7/7（归档后重跑结果，以 `validation/document_path_report.json` 为准）；归档状态一致性 24/24（`validation/archive_consistency_report.json`）。
- Blender：5 场景 262 对象，ok=true。
- 浏览器 QA 28/28，截图 6 张。
- 视频 10/10：12 s / 360 帧 / 30 fps / 1280×720，freezedetect 无冻结；S/C/P 各 119/119 帧对对象几何变化。
- 归档前文档一致性 26/26 保留为历史证据（`validation/document_consistency_report.json`）；归档后状态一致性以 `tests/check_stage23_archive.mjs` 实测与 `validation/archive_consistency_report.json` 为准；渲染清单以 `validation/render_manifest.json` 为准。





