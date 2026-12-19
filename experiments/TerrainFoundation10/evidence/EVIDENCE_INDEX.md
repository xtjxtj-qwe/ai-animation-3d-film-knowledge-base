# Stage35 · 证据索引（WP-07，FIX-01 最终归档版）

> 所有路径相对 `experiments/TerrainFoundation10/`（另有注明的除外）。证据均来自真实执行产物；哈希/摘要以文件内容为准。
> 最终状态（2026-12-20 归档）：阶段状态 `ARCHIVED`；归档分支 `archive/stage35-ero-07`（自 FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647` 创建）；主要技术证据提交 `7a790a7fbefac21e69b12974d786ee2d70935cdd`；`outputs/wp07/verification_report.json` 的 `git.head` = `7a790a7fbefac21e69b12974d786ee2d70935cdd`（验证执行时快照）；归档结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`。

## 1. 契约与适配器（WP-01 / WP-02）

| 证据 | 路径 | 摘要 |
|---|---|---|
| JSON Schema | `visualization/schema/stage35_visualization.schema.json` | `stage35-visualization-v1` 结构定义 |
| 通道身份表 | `visualization/schema/channel_identity.json` | 六阶段通道单位/布局/真实性/显示变换（含 Stage33 `V_ice`） |
| 可执行验证器 | `visualization/schema/validate_payload.mjs` | Schema 子集 + 跨字段规则（含 FIX-A：null/非有限数值按 layout 与可用性校验）；CLI 可用 |
| WP-01 测试脚本 | `tests/test_wp01_contract.mjs` | 20 项正向/负向契约测试 |
| WP-01 测试结果 | `outputs/wp01_contract_tests.json` | **20/20 PASS**（FIX-A：CT-N12 重哈希后按 `channel_values_numeric` 失败） |
| 六适配器 | `src/adapters/stage29_adapter.mjs`、`stage30_research_adapter.mjs`、`stage31_adapter.mjs`、`stage32_adapter.mjs`、`stage33_adapter.mjs`、`stage34_adapter.mjs`、`common.mjs`、`index.mjs` | 只读适配；公共错误码；`finalizePayload` 自动写 `payload_hash` 并验证 |
| 构建脚本 | `scripts/build_payloads.mjs` | 生成 6 payload + `build_report.json` |
| WP-02 测试脚本 | `tests/test_wp02_adapters.mjs` | 六适配器 5 类测试 + 往返验证 |
| WP-02 测试结果 | `outputs/wp02_adapter_tests.json` | **39/39 PASS** |
| 构建报告 | `outputs/payloads/build_report.json` | 6 payload 文件哈希、payload_hash、源哈希、往返验证 PASS |
| 六个 payload | `outputs/payloads/stage29_payload.json` … `stage34_payload.json` | 统一表现层数据（stage32 为主案例） |

## 2. 主验证案例（WP-03）

| 证据 | 路径 | 摘要 |
|---|---|---|
| 主案例脚本 | `scripts/wp03_stage32_case.mjs` | 独立重算 7 帧体积/账本闭合/剖面 |
| 主案例检查 | `outputs/wp03/stage32_checks.json` | **52/52 PASS** |
| 场景规格 | `outputs/wp03/stage32_scene_spec.json` | 网格/帧/通道/账本规格 |
| 逐帧剖面 | `outputs/wp03/stage32_profiles.json` | 与上游存储剖面 max abs diff = 0 |
| 逐帧账本 | `outputs/wp03/stage32_frame_ledgers.json` | 7 帧账本与重算体积 |
| 案例清单 | `outputs/wp03/stage32_case_manifest.json` | payload 文件哈希/payload_hash/源哈希/检查统计 |
| 运行日志 | `outputs/wp03/wp03_run.txt` | 运行输出 |

## 3. Three.js 独立 Viewer 与运行时回读（WP-04 / FIX-B）

| 证据 | 路径 | 摘要 |
|---|---|---|
| Viewer | `visualization/threejs/index.html`、`app.js`、`vendor/three.module.js`（r160） | 只读消费 6 payload；`window.__STAGE35_QA__` / `__STAGE35_VIEWER__` |
| 浏览器 QA 脚本 | `scripts/qa_eval.js`、`scripts/wp04_qa_report.mjs` | 39 项检查 + 7 帧逐帧状态 |
| QA 结果 | `outputs/wp04/wp04_qa.json` | **39/39 PASS**；0 控制台错误；`stage32_frame_states` 7 帧 |
| QA 原始输出 | `outputs/wp04/qa_raw.txt` | playwright-cli eval 原始返回 |
| URL 随机访问 | `outputs/wp04/wp04_url_access.json` | `?payload=stage33_payload.json&frame=37` → frame 37 / 7600 s / 0 错误 |
| 关键帧截图 | `outputs/wp04/screenshots/*.png` | 10 张（stage29/30/31/32/33/34） |
| Three.js 运行时回读（FIX-B） | `outputs/wp04/stage32_runtime_elements.json` | **15/15 PASS**（WebGL2；7 帧 × 400 顶点 + 侵蚀/沉积逐单元回读） |

## 4. Blender / Cycles 与跨引擎逐元素对照（WP-05 / FIX-B）

| 证据 | 路径 | 摘要 |
|---|---|---|
| 导入脚本 | `visualization/blender/import_stage35.py` | 读取同一 payload；逐帧集合/对象；逐帧显隐关键帧；Cycles 配置与渲染 |
| 重开校验脚本 | `visualization/blender/validate_stage35.py` | 独立重算期望值；104 项检查 |
| 导入报告 | `outputs/wp05/blender_import_report.json` | 7 帧 × 9 对象；Cycles GPU/CUDA/48 samples/OIDN/1280×720/AgX；2 张 PNG；`.blend` 哈希 |
| 导入日志 | `outputs/wp05/blender_import_stdout.txt` | Blender 原始 stdout |
| 重开校验报告 | `outputs/wp05/blender_validate_report.json` | **104/104 PASS**；逐帧独立重算差异；`coordinate_tolerance_m=1e-5`（实测 <1e-6 m） |
| 重开校验日志 | `outputs/wp05/blender_validate_stdout.txt` | 原始 stdout |
| 跨引擎逐元素对照 | `outputs/wp05/cross_engine_comparison.json` | **127/127 PASS**；7 帧 × 五通道（`bed_elevation_m`、`sand_thickness_m`、`surface_elevation_m`、`erosion_m`、`deposition_m`）逐元素；`elementwise_comparison`、`channel_max_abs_diff_m`、`negative_relocation_tests` |
| 位置篡改负向测试 | `outputs/wp05/cross_engine_comparison.json` → `negative_relocation_tests` | 侵蚀（cell 50→0，0.0040474488 m）与沉积（cell 92→0，5.2442e-7 m）在数量/总量不变时均 `detected=true` |
| 对照脚本 | `scripts/wp05_cross_engine.mjs` | 读取 wp04 运行时回读 / wp05 Blender 重开 / wp03 清单 / payload 生成对照证据 |
| FIX-B 专项报告 | `STAGE35_FIX01_FIX_B_ELEMENTWISE.md` | 三数据源区分、五通道误差表、位置篡改负向测试、边界 |
| `.blend` | `outputs/wp05/stage35_stage32.blend` | 1,683,430 B；SHA256 `7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19` |
| Cycles 渲染 | `outputs/wp05/cycles_stage32_frame06.png`、`outputs/wp05/cycles_stage32_frame00.png` | `6cc16fcdc4da309049fc5dc3ac9c95454956eaa6cb5a66b2225922c55e57d4ae`（812,089 B）/ `2841f6157b52dc85c86a9150ce8708280ba96feddbd3a998cc735c6b7489bc4b`（745,097 B） |

## 5. Remotion 综合动画与真实三维镜头（WP-06 / FIX-C）

| 证据 | 路径 | 摘要 |
|---|---|---|
| 课程数据生成脚本 | `scripts/wp06_prepare.mjs` | 从已校验 stage32 payload 抽取课程数据 + 复制真实引擎图（校验哈希） |
| 课程数据 | `visualization/remotion/src/lesson_data.json` | SHA256 `4fca9088f7282239fc7fc51181d03b0ec220040b83038910a2c09bbcf3db140a`；仅真实值 |
| 数据清单 | `outputs/wp06/lesson_data_manifest.json` | 源 payload 哈希、真实快照标记、资产哈希、阶段目录 |
| 合成入口 | `visualization/remotion/src/index.tsx`、`Lesson.tsx`、`package.json`、`tsconfig.json` | Composition `Stage35Lesson`，1920×1080 / 30 fps / **1350 帧 / 45.0 s**（CH1–CH7 0–960、CH8 960–1050、CH9 三维 1050–1350） |
| 代理版视频（45 s） | `outputs/wp06/stage35_lesson_proxy_45s.mp4` | 960×540、1350 帧、45.0 s、h264 High；1,176,854 B；SHA256 `0eba542ff39f5ac472b47cd4302e280bff84968d703f192cd844ae544d6c3206`；RENDERED |
| **正式版视频（45 s）** | `outputs/wp06/stage35_lesson_full_45s.mp4` | 1920×1080、1350 帧、45.0 s、h264 High；6,189,090 B；SHA256 `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191`；RENDERED |
| 渲染报告 | `outputs/wp06/wp06_render_report.json` | 两变体元数据/哈希/日志尾部、11 张抽帧清单、`cinematic_3d` 区块（PASS） |
| 渲染日志 | `outputs/wp06/logs/render_proxy_45s.txt`、`outputs/wp06/logs/render_full_45s.txt` | 退出码 0 与耗时（133 s / 139 s） |
| 随机访问可复现 | `outputs/wp06/stills_check.json` | 8 帧正序/逆序 PNG SHA256 8/8 相同 |
| 静帧 | `outputs/wp06/stills/frame_*_passA.png` | 8 张（30/150/270/400/550/700/880/1020） |
| 视频关键帧 | `outputs/wp06/frames/frame_*.png` | 11 张（1.5/5.0/9.0/13.5/18.5/23.5/29.5/34.5 s + CH9 三维开始 35.5 s / 中间 40.0 s / 结束 44.5 s） |
| 历史 36 s 初版 | `outputs/wp06/stage35_lesson_full.mp4`、`outputs/wp06/stage35_lesson_proxy.mp4` | 开发过程证据保留，不替代 45 s 正式版 |
| 三维镜头渲染脚本 | `scripts/wp06_cinematic_render.mjs` | CDP 驱动真实 Chrome WebGL2，逐帧 `setCamera()` 截图；低字节帧重试（最多 4 次） |
| **三维源序列** | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png` | **300 帧**（30 fps / 10.0 s，960×540 源序列）；共 300 个 `shot_*.png` |
| 相机清单 | `outputs/wp06/cinematic_frames/camera_manifest.json` | `stage35-cinematic-camera-v1`；5 段 / 5 相机关键帧；真实快照 0/1/3/5/6 映射 |
| 逐帧有效性 | `outputs/wp06/cinematic_validation.json` | **300/300 有效帧，异常帧 0，孤立闪烁 0**，verdict=PASS（地形像素比例 min 0.21994 / mean 0.38764 / max 0.56994） |
| 有效性检测脚本 | `scripts/wp06_cinematic_validate.mjs` | WebGL canvas 区域 17,500 采样点/帧；阈值 2% |
| 三维镜头编码脚本 | `scripts/wp06_cinematic_prepare.mjs` | 300 张真实 PNG → `libx264 -crf 14 -pix_fmt yuv420p` → 三维源视频 + `cinematic_data.json` |
| 三维镜头数据 | `visualization/remotion/src/cinematic_data.json` | SHA256 `7e41dce8601b5455a6e558a4a9617d8d894e0ae646ae7743cb15f53153d0d4c7`；逐帧相机/镜头段/真实快照映射 |
| **三维源视频** | `visualization/remotion/public/stage35_cinematic_3d.mp4` | h264 / 960×540 / 300 帧 / 10.000 s / 30 fps；2,966,537 B；SHA256 `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73` |
| FIX-C 专项报告 | `STAGE35_FIX01_FIX_C_CAMERA.md` | 相机关键帧表、快照映射、逐帧有效性、编码与 Remotion 接入、边界 |

## 6. 综合验证与文档（WP-07）

| 证据 | 路径 | 摘要 |
|---|---|---|
| Gate A–E 验证脚本 | `scripts/wp07_verify_all.mjs` | 重跑 node 测试、Blender 重开校验、跨引擎对照、哈希与 git 保护 |
| Gate A–E 结果 | `outputs/wp07/verification_report.json` | **38/38 PASS**（A10/B8/C5/D7/E8）；`git.head` = `7a790a7fbefac21e69b12974d786ee2d70935cdd`（验证执行时快照） |
| 验证日志 | `logs/wp07_verify.txt` | 运行输出（A10/B8/C5/D7/E8，failed=0） |
| 测试报告 | `STAGE35_TEST_REPORT.md` | 环境、测试总表、修复记录、未运行事项 |
| 验收矩阵 | `STAGE35_FINAL_ACCEPTANCE_MATRIX.md` | WP 验收、Gate、禁止事项核对、不宣称清单 |
| GAP | `STAGE35_GAP.md` | GAP-215～224 全部 OPEN（GAP-222/223 已含 FIX-01 更新说明） |
| 视觉审查 | `STAGE35_VISUAL_REVIEW.md` | 截图/渲染/视频帧目视记录与修复 |
| 归档准备（最终版） | `STAGE35_ARCHIVE_PREPARATION.md` | 已归档状态、最终测试矩阵与哈希、归档执行记录 |
| FIX-01 交付报告 | `STAGE35_FIX01_DELIVERY_REPORT.md` | FIX-A～D 状态、Gate、正式视频路径、HEAD 关系说明（7a790a7 证据提交 / 74f77af 最终开发 HEAD） |
| **归档报告** | `STAGE35_ARCHIVE_REPORT.md` | 正式归档报告：范围、基线、WP-00～07、FIX-A～D、Gate A～E、测试矩阵、引擎职责与边界、哈希、真实性/限制、GAP、验收结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` |
| **归档清单** | `STAGE35_ARCHIVE_MANIFEST.md` | 归档分支/来源分支/最终开发 HEAD/Stage34 基线/证据提交/视频与 `.blend` 哈希/核心报告与测试结果/GAP/归档提交/最终 HEAD |
| 数据契约 | `STAGE35_DATA_CONTRACT.md` | 契约 + WP-01～WP-06 执行结果 |
| 阶段说明 | `README.md` | 目录、运行方式、结果、边界 |
| 基线审计/资产盘点/范围 | `STAGE35_BASELINE_AUDIT.md`、`STAGE35_ASSET_INVENTORY.md`、`STAGE35_SCOPE_AND_GAP.md` | WP-00 产物 |
| 全局索引 | `../../00_Overview/INDEX.md` §55、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`CHANGELOG.md`、`GAPS.md` | Stage35 归档状态、V3.9 归档条、归档变更记录、GAP-215～224（全部 OPEN） |