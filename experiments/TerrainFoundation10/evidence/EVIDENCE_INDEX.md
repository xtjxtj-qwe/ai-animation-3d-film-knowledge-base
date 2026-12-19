# Stage35 · 证据索引（WP-07）

> 所有路径相对 `experiments/TerrainFoundation10/`（另有注明的除外）。证据均来自真实执行产物；哈希/摘要以文件内容为准。

## 1. 契约与适配器（WP-01 / WP-02）

| 证据 | 路径 | 摘要 |
|---|---|---|
| JSON Schema | `visualization/schema/stage35-visualization-v1.schema.json` | `stage35-visualization-v1` 结构定义 |
| 通道身份表 | `visualization/schema/channel_identity.json` | 六阶段通道单位/布局/真实性/显示变换（含 Stage33 `V_ice`） |
| 可执行验证器 | `visualization/schema/validate_payload.mjs` | Schema 子集 + 跨字段规则；CLI 可用 |
| WP-01 测试结果 | `outputs/wp01_contract_tests.json` | 13/13 PASS |
| 六适配器 | `src/adapters/stage29_adapter.mjs` … `stage34_adapter.mjs`、`common.mjs`、`index.mjs` | 只读适配；公共错误码；`finalizePayload` 自动写 `payload_hash` 并验证 |
| 构建脚本 | `scripts/build_payloads.mjs` | 生成 6 payload + `build_report.json` |
| WP-02 测试结果 | `outputs/wp02_adapter_tests.json` | 39/39 PASS |
| 构建报告 | `outputs/payloads/build_report.json` | 6 payload 文件哈希、payload_hash、源哈希、往返验证 PASS |
| 六个 payload | `outputs/payloads/stage29_payload.json` … `stage34_payload.json` | 统一表现层数据（stage32 为主案例） |

## 2. 主验证案例（WP-03）

| 证据 | 路径 | 摘要 |
|---|---|---|
| 主案例检查 | `outputs/wp03/stage32_checks.json` | 52/52 PASS |
| 场景规格 | `outputs/wp03/stage32_scene_spec.json` | 网格/帧/通道/账本规格 |
| 逐帧剖面 | `outputs/wp03/stage32_profiles.json` | 与上游存储剖面 max abs diff = 0 |
| 逐帧账本 | `outputs/wp03/stage32_frame_ledgers.json` | 7 帧账本与重算体积 |
| 案例清单 | `outputs/wp03/stage32_case_manifest.json` | payload 文件哈希/payload_hash/源哈希/检查统计 |
| 运行日志 | `outputs/wp03/wp03_run.txt` | 运行输出 |

## 3. Three.js 独立 Viewer（WP-04）

| 证据 | 路径 | 摘要 |
|---|---|---|
| Viewer | `visualization/threejs/index.html`、`app.js`、`vendor/three.module.js`（r160） | 只读消费 6 payload；`window.__STAGE35_QA__` / `__STAGE35_VIEWER__` |
| 浏览器 QA 脚本 | `scripts/qa_eval.js`、`scripts/wp04_qa_report.mjs` | 39 项检查 + 7 帧逐帧状态 |
| QA 结果 | `outputs/wp04/wp04_qa.json` | 39/39 PASS；0 控制台错误；`stage32_frame_states` 7 帧 |
| QA 原始输出 | `outputs/wp04/qa_raw.txt` | playwright-cli eval 原始返回 |
| URL 随机访问 | `outputs/wp04/wp04_url_access.json` | `?payload=stage33_payload.json&frame=37` → frame 37 / 7600 s / 0 错误 |
| 关键帧截图 | `outputs/wp04/screenshots/*.png` | 10 张（stage29/30/31/32/33/34） |

## 4. Blender / Cycles 与跨引擎对照（WP-05）

| 证据 | 路径 | 摘要 |
|---|---|---|
| 导入脚本 | `visualization/blender/import_stage35.py` | 读取同一 payload；逐帧集合/对象；逐帧显隐关键帧；Cycles 配置与渲染 |
| 重开校验脚本 | `visualization/blender/validate_stage35.py` | 独立重算期望值；104 项检查 |
| 导入报告 | `outputs/wp05/blender_import_report.json` | 7 帧 × 9 对象；Cycles GPU/CUDA/48 samples/OIDN/1280×720/AgX；2 张 PNG；`.blend` 哈希 |
| 导入日志 | `outputs/wp05/blender_import_stdout.txt` | Blender 原始 stdout |
| 重开校验报告 | `outputs/wp05/blender_validate_report.json` | 104/104 PASS；逐帧独立重算差异；`coordinate_tolerance_m=1e-5` |
| 重开校验日志 | `outputs/wp05/blender_validate_stdout.txt` | 原始 stdout |
| 跨引擎对照 | `outputs/wp05/cross_engine_comparison.json` | 83/83 PASS；7 帧 × 12 类量；`frame_table`；最大差异记录 |
| 对照脚本 | `scripts/wp05_cross_engine.mjs` | 读取 wp04/wp05/wp03/payload 生成对照证据 |
| `.blend` | `outputs/wp05/stage35_stage32.blend` | 1,683,430 B；SHA256 `7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19` |
| Cycles 渲染 | `outputs/wp05/cycles_stage32_frame06.png`、`cycles_stage32_frame00.png` | 812,089 B / 745,097 B；哈希见导入报告 |

## 5. Remotion 综合动画（WP-06）

| 证据 | 路径 | 摘要 |
|---|---|---|
| 课程数据生成脚本 | `scripts/wp06_prepare.mjs` | 从已校验 stage32 payload 抽取课程数据 + 复制真实引擎图（校验哈希） |
| 课程数据 | `visualization/remotion/src/lesson_data.json` | SHA256 `4fca9088…`；仅真实值 |
| 数据清单 | `outputs/wp06/lesson_data_manifest.json` | 源 payload 哈希、真实快照标记、资产哈希、阶段目录 |
| 合成入口 | `visualization/remotion/src/index.tsx`、`Lesson.tsx`、`package.json`、`tsconfig.json` | Composition `Stage35Lesson`，1920×1080/30 fps/1080 帧 |
| 代理版视频 | `outputs/wp06/stage35_lesson_proxy.mp4` | 960×540、1080 帧、36.0 s、h264 High；SHA256 `517f9a12…`；RENDERED |
| 正式版视频 | `outputs/wp06/stage35_lesson_full.mp4` | 1920×1080、1080 帧、36.0 s、h264 High；SHA256 `2a9dfc1f…`；RENDERED |
| 渲染报告 | `outputs/wp06/wp06_render_report.json` | 两变体元数据、哈希、日志尾部、抽取帧清单 |
| 渲染日志 | `outputs/wp06/logs/render_proxy.txt`、`render_full.txt` | 退出码与耗时（100 s / 125 s） |
| 随机访问可复现 | `outputs/wp06/stills_check.json` | 8 帧正序/逆序 PNG SHA256 8/8 相同 |
| 静帧 | `outputs/wp06/stills/frame_*_passA.png` | 8 张（30/150/270/400/550/700/880/1020） |
| 视频关键帧 | `outputs/wp06/frames/frame_*.png` | 8 张（1.5/5.0/9.0/13.5/18.5/23.5/29.5/34.5 s） |

## 6. 综合验证与文档（WP-07）

| 证据 | 路径 | 摘要 |
|---|---|---|
| Gate A–E 验证脚本 | `scripts/wp07_verify_all.mjs` | 重跑 node 测试、Blender 重开校验、跨引擎对照、哈希与 git 保护 |
| Gate A–E 结果 | `outputs/wp07/verification_report.json` | 38/38 PASS（A10/B8/C5/D7/E8） |
| 验证日志 | `logs/wp07_verify.txt` | 运行输出 |
| 测试报告 | `STAGE35_TEST_REPORT.md` | 环境、测试总表、修复记录、未运行事项 |
| 验收矩阵 | `STAGE35_FINAL_ACCEPTANCE_MATRIX.md` | WP 验收、Gate、禁止事项核对、不宣称清单 |
| GAP | `STAGE35_GAP.md` | GAP-215～224 全部 OPEN |
| 视觉审查 | `STAGE35_VISUAL_REVIEW.md` | 截图/渲染/视频帧目视记录与修复 |
| 归档准备 | `STAGE35_ARCHIVE_PREPARATION.md` | 归档前置条件与审核入口（未归档） |
| 数据契约 | `STAGE35_DATA_CONTRACT.md` | 契约 + WP-01～WP-06 执行结果 |
| 阶段说明 | `README.md` | 目录、运行方式、结果、边界 |
| 基线审计/资产盘点/范围 | `STAGE35_BASELINE_AUDIT.md`、`STAGE35_ASSET_INVENTORY.md`、`STAGE35_SCOPE_AND_GAP.md` | WP-00 产物 |
| 全局索引 | `../../00_Overview/INDEX.md` §55、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`CHANGELOG.md`、`GAPS.md` | Stage35 条目与 GAP-215～224 |
