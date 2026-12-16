# ARCH-19 测试与复现脚本说明

> 所有脚本均在 `experiments/ArchitectureFoundation07/` 目录下运行（Node v22、ffmpeg/ffprobe、Chrome、Blender 4.5 可用）。日志为真实追加记录，不手工编写。

## 模型与关系
- `node tests/run_model_checks.js` → `validation/model_structure_checks.json`、`logs/model_checks.log`；六场景 standard/wide 各场景适用检查，总 PASS 63/63 + wide 63/63。
- `node tests/run_variant_tests.js` → `validation/variant_test_results.json`、`logs/variant_tests.log`；同一规则验证两个变体（126/126）。
- `node tests/run_node_tests.js` → `validation/node_test_results.json`、`logs/node_tests.log`；22 项单位/坐标/分类/判别器/洞口/层次/哈希/教学标记测试。
- `node tests/run_negative_tests.js` → `validation/negative_test_results.json`、`logs/negative_tests.log`；20 项故意变异必须被检查捕获（删梁板肋钉/孔洞/关系、标高错位、标签错误）。
- `node tests/run_hash_tests.js` → `validation/hash_test_results.json`、`logs/hash_tests.log`；18 项确定性/变体差异/双变体检查。

## 动画状态、导出、图纸
- `node tests/run_progress_tests.js` → `validation/progress_state_tests.json`、`logs/progress_tests.log`；7 项 A/C/E 固定相机真实构件装配状态变化。
- `node tests/export_model_dump.mjs` → `assets/model_dump.json`、`logs/export_model_dump.log`；导出六场景完整模型与 wide 摘要。
- `node tests/generate_drawings.mjs` → `drawings/*.svg`（9 张）、`logs/generate_drawings.log`。

## Blender / 浏览器 / 视频
- `"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests/blender_build_check.py` → `assets/ARCH19_floor_library.blend`、`validation/blender_geometry_report.json`、`logs/blender_checks.log`。
- `node tests/capture_scene.mjs` → `validation/browser_qa_report.json`、`validation/scene_screenshots.json`、`renders/views/*.png`、`logs/browser_qa.log`（headless Chrome CDP 端口 9407）。
- Remotion 渲染：`.\node_modules\.bin\remotion.cmd render src/remotion/index.tsx FloorSystemLesson renders/ARCH19_floor_system_lesson.mp4 --browser-executable="C:\Program Files\Google\Chrome\Application\chrome.exe" --codec=h264 --crf=16 --concurrency=1`（或 `npm run remotion:render`）。
- `node tests/check_video.mjs` → `validation/video_render_report.json`、`validation/video_frame_object_evidence.json`、`renders/keyframes/*`、`renders/video_frames/*`、`logs/video_check.log`；10 项视频/帧/冻结/逐帧对象变化检查。

## 文档与最终审计
- `node tests/check_document_consistency.mjs` → `validation/document_consistency_report.json`、`logs/document_consistency.log`；8 项文档/课程/状态/保护/证据链一致性检查。
- `node tests/write_render_manifest.mjs` → `validation/render_manifest.json`、`logs/render_manifest.log`；关键文件 SHA256 清单与交叉核对。
- `node tests/final_audit.mjs` → `validation/final_audit.json`、`logs/final_run_ARCH19.log`、`logs/final_audit.log`；最终证据链审计（完整逐项输出写入两份日志）。

## 交互面板构建
- `npm run panel:build` 或 `.\node_modules\.bin\esbuild.cmd src/ui/panel.tsx --bundle --format=iife --target=es2019 --outfile=src/scenes/control_panel.bundle.js`。

## 注意
- 不修改 ARCH-01～18、`main`、跨领域验收标准与历史 GAP；不手工伪造测试结果；新增检查须同步负向用例。
- 修改参数仅改 `config/floor_system.js`，随后重跑全部检查、导出、图纸、Blender、浏览器、视频与审计。