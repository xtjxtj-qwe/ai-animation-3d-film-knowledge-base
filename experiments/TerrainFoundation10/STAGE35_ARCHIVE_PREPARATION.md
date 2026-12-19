# Stage35 · 归档准备清单（WP-07，最终归档版）

> 状态：**已归档（ARCHIVED）**。本文件原为 WP-07 归档准备清单（开发期状态：未归档）；2026-12-20 由 `TASK-STAGE35-ARCHIVE-01` 正式归档，并同步为最终归档版本（开发期旧状态已由 ARCHIVED 取代）。技术成果、测试证据、视频与已披露限制原样保留。
> 开发分支：`learning/terrain-foundation-10-fix-01`｜FIX-01 最终开发 HEAD：`74f77af2eca7b81d2d181afb4d8d58d8c0731647`
> 原始 Stage35 分支：`learning/terrain-foundation-10` @ `3662f14f965c71dbf03ab6c8f93a76bf3545c94d`（保留，未修改）
> 主要技术证据提交：`7a790a7fbefac21e69b12974d786ee2d70935cdd`｜`outputs/wp07/verification_report.json` 中 `git.head`（验证执行时代码快照）：`7a790a7fbefac21e69b12974d786ee2d70935cdd`
> 归档分支：`archive/stage35-ero-07`（从 FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647` 创建，创建基线即该提交）
> 基线：`archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`｜`main`：`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未改）
> 验收结论：**ACCEPTED_WITH_DISCLOSED_LIMITATIONS**（带披露限制验收，不代表 GAP-215～224 已关闭）。

## 1. 归档前置条件核对（最终状态）

| 项 | 状态 | 说明 |
|---|---|---|
| 基线分支与 SHA 核验 | ✅ | `archive/stage34-ero-06` = `e7b162db3f4c109bdf2e70613b036bd52eaf1685`（归档前后远程一致，未变） |
| 开发分支 | ✅ | 原始分支 `learning/terrain-foundation-10` @ `3662f14f…` 保留未改；FIX-01 分支 `learning/terrain-foundation-10-fix-01` 最终 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`，未强推、未改写历史 |
| `main` 保护 | ✅ | `main` = `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改 |
| 上游资产保护 | ✅ | Stage29～34 六个输入文件 SHA256 与 WP-00/构建报告一致；Stage26～34 归档目录与 Stage28 原始课程文档未改 |
| 改动范围 | ✅ | Stage35 提交改动全部位于 `experiments/TerrainFoundation10/`（全局索引仅追加 Stage35 条目）；归档分支新增/更新仅限 Stage35 归档与状态同步文档及 `00_Overview/` 四个索引文件 |
| WP-00～WP-07 完成 | ✅ | 见 `STAGE35_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE35_ARCHIVE_REPORT.md` |
| Gate A～E | ✅ | 38/38 PASS（A 10 / B 8 / C 5 / D 7 / E 8；FIX-01 提交后复跑，`outputs/wp07/verification_report.json`） |
| 自动化测试证据 | ✅ | WP-01 20/20、WP-02 39/39、WP-03 52/52、WP-04 39/39、Three.js 运行时回读 15/15、Blender 重开 104/104、FIX-B 跨引擎逐元素 127/127（侵蚀、沉积位置篡改负向均检出）、FIX-C 三维源序列 300/300 有效帧、WP-07 38/38 |
| 正式成片 | ✅ | 45.0 s / 1920×1080 / 30 fps / 1350 帧，h264 High；SHA256 `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191` |
| 文档齐全 | ✅ | `STAGE35_ARCHIVE_REPORT.md`、`STAGE35_ARCHIVE_MANIFEST.md`、`STAGE35_FIX01_DELIVERY_REPORT.md`、`STAGE35_FIX01_FIX_B_ELEMENTWISE.md`、`STAGE35_FIX01_FIX_C_CAMERA.md`、`STAGE35_TEST_REPORT.md`、`STAGE35_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE35_GAP.md`、`STAGE35_VISUAL_REVIEW.md`、本文件、`evidence/EVIDENCE_INDEX.md`、`README.md`、`STAGE35_DATA_CONTRACT.md` |
| GAP 登记 | ✅ | GAP-215～224 全部 OPEN；历史 GAP 全部 OPEN 未改 |
| 已归档 | ✅ | 归档分支 `archive/stage35-ero-07`；阶段状态 `ARCHIVED`；全局索引 §55 与 ROADMAP 已同步 |
| 未启动 Stage36 | ✅ | `experiments/TerrainFoundation11` 不存在 |

## 2. 关键交付物与哈希（归档审核入口）

| 交付物 | 路径（相对 `experiments/TerrainFoundation10/`） | SHA256 / 摘要 |
|---|---|---|
| WP-01 契约测试 | `outputs/wp01_contract_tests.json` | 20/20 PASS（含 FIX-A：null/非有限按 layout 校验；CT-N12 重哈希后按 `channel_values_numeric` 失败） |
| WP-02 适配器测试 | `outputs/wp02_adapter_tests.json` | 39/39 PASS |
| Stage32 主案例 payload | `outputs/payloads/stage32_payload.json` | 文件 `03feb62d…`；`payload_hash` `b7622f507c6c77a8cd8b0cabbe0028921fb112b30ccad22120727a26c8700f5b`；源数据哈希 `4f137868…` |
| 六个 payload | `outputs/payloads/*.json` | 见 `outputs/payloads/build_report.json` |
| 主案例检查（WP-03） | `outputs/wp03/stage32_checks.json` | 52/52 PASS |
| 浏览器 QA（WP-04） | `outputs/wp04/wp04_qa.json` | 39/39 PASS（含 7 帧逐帧状态，0 控制台错误） |
| Three.js 运行时回读（FIX-B） | `outputs/wp04/stage32_runtime_elements.json` | 15/15 PASS（WebGL2，7 帧 × 400 顶点 + 侵蚀/沉积单元） |
| Blender 重开校验（WP-05） | `outputs/wp05/blender_validate_report.json` | 104/104 PASS |
| 跨引擎逐元素对照（FIX-B） | `outputs/wp05/cross_engine_comparison.json` | 127/127 PASS；五通道逐元素；侵蚀/沉积位置篡改负向测试均 `detected=true` |
| `.blend` | `outputs/wp05/stage35_stage32.blend` | `7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19`（1,683,430 B） |
| Cycles 渲染（2 张） | `outputs/wp05/cycles_stage32_frame06.png`、`outputs/wp05/cycles_stage32_frame00.png` | `6cc16fcdc4da309049fc5dc3ac9c95454956eaa6cb5a66b2225922c55e57d4ae`（812,089 B）/ `2841f6157b52dc85c86a9150ce8708280ba96feddbd3a998cc735c6b7489bc4b`（745,097 B） |
| 三维源序列（FIX-C） | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png` | 300 帧（30 fps / 10.0 s）；逐帧有效性见 `outputs/wp06/cinematic_validation.json`：300/300 有效，异常帧 0，孤立闪烁 0 |
| 三维源视频（FIX-C） | `visualization/remotion/public/stage35_cinematic_3d.mp4` | `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73`（h264 / 960×540 / 300 帧 / 10.0 s / 30 fps） |
| 三维相机清单 | `outputs/wp06/cinematic_frames/camera_manifest.json` | 5 段 / 5 相机关键帧；地形仅在 5 个真实快照间硬切换 |
| Remotion 代理版（45 s） | `outputs/wp06/stage35_lesson_proxy_45s.mp4` | `0eba542ff39f5ac472b47cd4302e280bff84968d703f192cd844ae544d6c3206`（1,176,854 B，960×540，30 fps，1350 帧，45.0 s） |
| Remotion 正式版（45 s） | `outputs/wp06/stage35_lesson_full_45s.mp4` | `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191`（6,189,090 B，1920×1080，30 fps，1350 帧，45.0 s） |
| Remotion 渲染报告 | `outputs/wp06/wp06_render_report.json` | proxy/full 均 RENDERED；11 张抽帧（含 CH9 开始/中间/结束）；随机访问 8/8 一致；cinematic_3d PASS |
| 课程数据 | `visualization/remotion/src/lesson_data.json` | `4fca9088f7282239fc7fc51181d03b0ec220040b83038910a2c09bbcf3db140a`（与 `wp06_render_report.json` 记录一致） |
| 三维镜头数据 | `visualization/remotion/src/cinematic_data.json` | `7e41dce8601b5455a6e558a4a9617d8d894e0ae646ae7743cb15f53153d0d4c7` |
| 自动化验证（WP-07） | `outputs/wp07/verification_report.json` | 38/38 PASS；`git.head` = `7a790a7fbefac21e69b12974d786ee2d70935cdd`（验证执行时快照） |
| 证据索引 | `evidence/EVIDENCE_INDEX.md` | FIX-01 最终版（含 FIX-B/FIX-C 专项报告与归档入口） |
| 归档报告 / 归档清单 | `STAGE35_ARCHIVE_REPORT.md` / `STAGE35_ARCHIVE_MANIFEST.md` | 本归档任务新增 |

> 历史 36 s 初版（`outputs/wp06/stage35_lesson_full.mp4`、`outputs/wp06/stage35_lesson_proxy.mp4`）作为开发过程证据原样保留，不替代 45 s 正式成片。

## 3. 独立审核建议检查项

1. 抽查 `outputs/payloads/*.json` 与上游文件哈希链（`source.source_data_hash` = `provenance.parent_hash`；`payload_hash` 可复算）。
2. 复核 Stage30 无伪造帧/通道；Stage29 账本 unavailable；Stage33 conceptual；Stage34 V14 PARTIAL 未被改写。
3. 复跑 `node tests/test_wp01_contract.mjs`、`node tests/test_wp02_adapters.mjs`、`node scripts/wp03_stage32_case.mjs`、`node scripts/wp05_cross_engine.mjs`、`node scripts/wp06_cinematic_validate.mjs`、`node scripts/wp07_verify_all.mjs`。
4. 抽查 `outputs/wp05/cycles_stage32_frame06.png`、`outputs/wp06/frames/*.png`、`outputs/wp06/cinematic_frames/shot_*.png`、`outputs/wp04/screenshots/*.png` 目视与 `STAGE35_VISUAL_REVIEW.md` 一致。
5. 核对正式视频与三维源视频 SHA256 是否与 `STAGE35_ARCHIVE_MANIFEST.md`、`outputs/wp06/wp06_render_report.json` 一致。
6. 检查所有文档是否出现禁止表述（P3 / 物理验证 / 工程依据 / 插值帧当真实快照）。
7. 核对 `STAGE35_GAP.md` 编号与全局 `00_Overview/GAPS.md` 一致性（GAP-215～224 全部 OPEN）。

## 4. 归档执行记录（TASK-STAGE35-ARCHIVE-01，2026-12-20）

1. 重新 `git fetch origin` 并核验：`origin/learning/terrain-foundation-10-fix-01` = `74f77af2eca7b81d2d181afb4d8d58d8c0731647`；`origin/archive/stage34-ero-06` = `e7b162db3f4c109bdf2e70613b036bd52eaf1685`；`origin/main` = `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；三者与任务书一致，`archive/stage35-ero-07` 归档前不存在。
2. 从 FIX-01 最终 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647` 创建归档分支 `archive/stage35-ero-07`（未从 `main` 创建，未合并到 `main`，未改写历史，未删除或覆盖原开发分支）。
3. 在归档分支上修复本文件、`evidence/EVIDENCE_INDEX.md`、`STAGE35_FIX01_DELIVERY_REPORT.md` 的旧版信息；新增 `STAGE35_ARCHIVE_REPORT.md`、`STAGE35_ARCHIVE_MANIFEST.md`；同步 `00_Overview/INDEX.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`CHANGELOG.md`、`GAPS.md`。
4. 提交信息：`archive(stage35): preserve ERO-07 accepted deliverables`；随后以 SHA 回填提交记录归档提交 SHA 为分支最终 HEAD（精确值以 `git rev-parse origin/archive/stage35-ero-07` 为准）。
5. 归档完成后停止，不启动 Stage36，不关闭任何 GAP，不执行项目清理。