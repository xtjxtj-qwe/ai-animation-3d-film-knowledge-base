# ARCH-18 测试 / 验证工作包（D）

所有脚本在 `experiments/ArchitectureFoundation06/` 目录下运行（Node ≥ 18）。脚本只读取
`config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js`
与场景/视频产物，不修改核心模型、参数、场景或文档。结果写入 `validation/*.json` 与 `logs/*.log`。

## 运行顺序

```bash
node tests/run_model_checks.js          # 1. 10 场景 × checks.js 分类检查
node tests/run_node_tests.js            # 2. Node 层：check 调用 + stateAt 单调性/互斥
node tests/run_negative_tests.js        # 3. 14 个真实变异负向用例
node tests/run_hash_tests.js            # 4. 哈希确定性与非法参数
node tests/export_model_json.js         # 5. 导出 assets/model_dump.json（供 Blender）
node tests/check_document_consistency.mjs # 6. 文档一致性
# 以下需场景、UI、视频与图纸就绪后执行
node tests/run_browser_qa.mjs           # 7. 浏览器 QA（CDP，端口 9406）
node tests/capture_scene.mjs            # 8. 8 视图 + 12 关键帧截图
node tests/render_plates.mjs            # 9. 360 帧真实场景逐帧底片（场景/阶段/剖切/相机连续变化）
npm run remotion:render                 # 10. Remotion 合成 12 s 教学短片
node tests/check_video.mjs              # 11. ffprobe 视频检查（含冻结帧）
node tests/write_render_manifest.mjs    # 12. 渲染清单与 SHA256
node tests/final_audit.mjs              # 13. 交叉审计（最后运行）
```

## 脚本用途

| 脚本 | 用途 | 产物 |
|---|---|---|
| `helpers.js` | 公共工具：cloneModel / hashModel / mutate / syncBox / shift / removeRel / writeJson / runOnly，以及 10 场景常量与按 ID 前缀的 8 组分组映射 | — |
| `run_model_checks.js` | 对 10 场景运行同一套 checks.js，校验分组覆盖，按 OV/ST/WP/NT/EX/BF/SG/HS 前缀汇总 | `validation/model_structure_checks.json`、`logs/model_checks.log` |
| `run_negative_tests.js` | 14 个真实变异用例：防水层缺失/顺序错/不连续、墙板错位、回填侵入、管道套管错位、阶段倒序、参数几何失效、水位篡改、基坑越界、肥槽关系缺失、翼环错位、保护层关系缺失 | `validation/negative_test_results.json`、`logs/negative_tests.log` |
| `run_hash_tests.js` | 8 项：同参一致、10 场景哈希互异、几何/关系/attrs 敏感性、载荷排序、非法参数拒绝、哈希契约 | `validation/hash_test_results.json`、`logs/hash_tests.log` |
| `run_node_tests.js` | check.js 结果 + 8 项 Node 层测试：阶段列表/状态字段/单调性/互斥/真实变化/节点结构/ID 端点/真实性 | `validation/node_test_results.json`、`logs/node_tests.log` |
| `browser_harness.mjs` | headless Chrome + CDP 静态服务范式（仓库根、swiftshader、端口 9406），导出 startSession / eval / cdp / screenshot / close | — |
| `run_browser_qa.mjs` | `ARCH18.ready`、10 场景切换、S00~S09 真实构件变化、分层显隐、剖切、相机预设、浏览器/Node 哈希、无 JS/WebGL 错误 | `validation/browser_qa_report.json`、`validation/browser_stage_samples.json`、`logs/browser_qa.log` |
| `capture_scene.mjs` | 8 张视图 + 12 张关键帧（1280×720，nonBg>0.05、glError=0、visible>0） | `validation/scene_screenshots.json`、`logs/capture_scene.log`、`renders/views/`、`renders/keyframes/` |
| `render_plates.mjs` | 逐帧调用真实 Three.js 场景，连续改变场景/阶段/剖切/相机，生成 360 张 1280×720 JPEG 并重写字幕元数据 | `renders/plates/frame_0000~0359.jpg`、`renders/plates/plate_report.json`、`src/remotion/lesson_meta.json` |
| `check_video.mjs` | ffprobe 检查编码/分辨率/30fps/360 帧/12.000s，抽 6 帧互异、无 ≥0.5s 冻结段，记录 SHA256 | `validation/video_render_report.json`、`logs/video_check.log` |
| `export_model_json.js` | 导出 10 场景模型供 Blender 使用 | `assets/model_dump.json` |
| `write_render_manifest.mjs` | 关键文件 SHA256、图纸、截图、模型与验证汇总 | `validation/render_manifest.json` |
| `check_document_consistency.mjs` | 八课 + 术语表 + 5 知识 + GAP + 总览状态 + ARCH-17 保护 + 真实性等级；本阶段状态必须为“开发完成 / 待独立审核” | `validation/document_consistency_report.json`、`logs/document_consistency.log` |
| `final_audit.mjs` | 交叉核对模型哈希、浏览器 vs Node、视频 SHA、清单、文档与日志 | `validation/final_audit.json`、`logs/final_audit.log`（完整逐项输出追加，保留历史块）、`logs/final_run_ARCH18.log`（单行摘要追加） |

## 说明

- 检查项分组与数量取自 `checks.js` 的实际输出，测试脚本不补数、不写死 PASS。
- 负向用例判定：先记录基线检查结果，变异后重跑，只有目标分组出现 `ok:true → ok:false` 的新增失败才算检出。
- 阶段变化以 `simulation18.stateAt` 的 `visible` / `scaleY` 为准；本阶段 `offset_mm` 字段恒为 `[0,0,0]`，测试只校验字段合法，不伪造非零位移。
- `tests/blender_build_check.py` 由资产工作包（E）负责，不属于本工作包。
