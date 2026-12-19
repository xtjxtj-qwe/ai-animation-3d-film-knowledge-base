# Stage35 · 归档内容清单与元数据

> 归档任务：`TASK-STAGE35-ARCHIVE-01`｜归档日期：2026-12-20
> 归档分支：`archive/stage35-ero-07`（创建自 FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647`）
> 结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`｜阶段状态：`ARCHIVED`｜真实性：上游六阶段原样保留、不升级

## 1. 归档元数据

| 字段 | 值 |
|---|---|
| Stage | Stage35 / ERO-07：侵蚀沉积过程的三维表现与综合动画 |
| 阶段状态 | `ARCHIVED` |
| 归档分支 | `archive/stage35-ero-07` |
| 开发来源分支 | `learning/terrain-foundation-10-fix-01`（保留，未覆盖/未删除） |
| 原始 Stage35 分支 | `learning/terrain-foundation-10` @ `3662f14f965c71dbf03ab6c8f93a76bf3545c94d`（保留，未修改） |
| 开发最终 HEAD（FIX-01） | `74f77af2eca7b81d2d181afb4d8d58d8c0731647`（交付报告元数据修订提交） |
| 归档分支创建基线 | `74f77af2eca7b81d2d181afb4d8d58d8c0731647` |
| Stage34 基线 | `archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`（未变） |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未变） |
| 主要技术证据提交 | `7a790a7fbefac21e69b12974d786ee2d70935cdd` |
| 验证快照 HEAD（`verification_report.json` 的 `git.head`） | `7a790a7fbefac21e69b12974d786ee2d70935cdd` |
| WP-07 复跑与 HEAD 回填提交 | `823f6ea4fc8601b8695ebb65ad91b6d413efc4f5` |
| 归档提交信息 | `archive(stage35): preserve ERO-07 accepted deliverables` |
| 归档提交（SHA） | `db7705d2b52a15cd825e4a313f829c156b3d63fc` |
| 初始归档最终 HEAD | `00c9edb6d15afd0d9f17552e94098a45f26799c1`（TASK-STAGE35-ARCHIVE-01 完成时；SHA 回填提交 `docs(stage35): backfill archive commit SHA`，父提交 `db7705d2…`；**初始归档最终 HEAD ≠ 归档提交**） |
| 本次文档修正基线 | `00c9edb6d15afd0d9f17552e94098a45f26799c1`（= 初始归档最终 HEAD） |
| 归档后文档修正提交 | `769dd700c2e820dda0cf4c2bfc5ee7883a3ed95e`（`docs(stage35): correct historical gap states and archive head`，TASK-STAGE35-ARCHIVE-02-FIX；本次修正前远程 HEAD / 父提交） |
| 文档修正提交后的当前 HEAD | 以最终推送后的远程分支 ref 为准（`docs(stage35): reconcile changelog gap history`，TASK-STAGE35-ARCHIVE-03-FIX；不预写自身 SHA，精确 SHA 见交付报告与远程分支核验） |
| GAP 状态 | GAP-215～224 全部 **OPEN**；GAP-001～214 历史状态保持归档前原样、未统一重置或覆盖（原 CLOSED 7 条继续 CLOSED：GAP-001、GAP-002、GAP-003、GAP-004、GAP-005、GAP-017、GAP-063；原 OPEN 207 条继续 OPEN）；本次归档不关闭、不合并、不重编号任何 GAP |

## 2. 核心产物 SHA256

以下哈希对归档分支上原样保留（来自 FIX-01 最终开发 HEAD `74f77af`）的产物计算并核验：

| 产物 | 路径（相对 `experiments/TerrainFoundation10/`） | 大小 | SHA256 |
|---|---|---|---|
| Remotion 正式成片（45 s） | `outputs/wp06/stage35_lesson_full_45s.mp4` | 6,189,090 B | `cb90f6b6ec67d67170eb60cd7b9f4e77bea06cebbd36798ad30e88e3a5e05191` |
| Remotion 代理版（45 s） | `outputs/wp06/stage35_lesson_proxy_45s.mp4` | 1,176,854 B | `0eba542ff39f5ac472b47cd4302e280bff84968d703f192cd844ae544d6c3206` |
| 三维源视频（10 s） | `visualization/remotion/public/stage35_cinematic_3d.mp4` | 2,966,537 B | `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73` |
| Blender 场景 | `outputs/wp05/stage35_stage32.blend` | 1,683,430 B | `7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19` |
| Cycles frame 6 | `outputs/wp05/cycles_stage32_frame06.png` | 812,089 B | `6cc16fcdc4da309049fc5dc3ac9c95454956eaa6cb5a66b2225922c55e57d4ae` |
| Cycles frame 0 | `outputs/wp05/cycles_stage32_frame00.png` | 745,097 B | `2841f6157b52dc85c86a9150ce8708280ba96feddbd3a998cc735c6b7489bc4b` |
| 课程数据 | `visualization/remotion/src/lesson_data.json` | — | `4fca9088f7282239fc7fc51181d03b0ec220040b83038910a2c09bbcf3db140a` |
| 三维镜头数据 | `visualization/remotion/src/cinematic_data.json` | — | `7e41dce8601b5455a6e558a4a9617d8d894e0ae646ae7743cb15f53153d0d4c7` |
| 三维源序列 | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png` | 300 帧 | 逐帧有效性见 `outputs/wp06/cinematic_validation.json`（300/300 有效，异常帧 0） |
| 历史 36 s 初版（保留） | `outputs/wp06/stage35_lesson_full.mp4` | 5,507,250 B | `2a9dfc1f28087833b6ffdff5148cad186ea30c249af2ea1b578e0f5be5dde3ba` |
| 历史 36 s 代理版（保留） | `outputs/wp06/stage35_lesson_proxy.mp4` | 1,015,619 B | `517f9a12bf954620a18ac1e07269b84ab505b411e3ed68f64c77e326a0708b72` |

> 说明：`lesson_data.json` 哈希按 Git 已提交内容（LF）计算，与 `outputs/wp06/wp06_render_report.json` 记录一致。

## 3. 核心报告路径

| 报告 | 路径（相对 `experiments/TerrainFoundation10/`） | 说明 |
|---|---|---|
| 归档报告 | `STAGE35_ARCHIVE_REPORT.md` | 本次归档新增：范围、基线、WP-00～07、FIX-A～D、Gate A～E、测试矩阵、引擎边界、哈希、真实性与限制、GAP、结论 |
| 归档清单 | `STAGE35_ARCHIVE_MANIFEST.md` | 本文件：归档元数据、哈希、核心报告与测试结果 |
| 归档准备清单（最终版） | `STAGE35_ARCHIVE_PREPARATION.md` | 已更新为 `ARCHIVED` 最终归档版（FIX-01 分支/HEAD、127/127、20/20、45 s、300 帧） |
| 证据索引（最终版） | `evidence/EVIDENCE_INDEX.md` | 全量同步 FIX-01 成果，含 FIX-B/FIX-C 专项报告与归档入口 |
| FIX-01 交付报告 | `STAGE35_FIX01_DELIVERY_REPORT.md` | HEAD 关系已修正：`7a790a7` 主要技术证据提交；`74f77af` 最终开发 HEAD |
| FIX-B 专项报告 | `STAGE35_FIX01_FIX_B_ELEMENTWISE.md` | 五通道逐元素对照与位置篡改负向测试 |
| FIX-C 专项报告 | `STAGE35_FIX01_FIX_C_CAMERA.md` | 三维镜头规格、相机轨迹、逐帧有效性、Remotion 接入 |
| 测试报告 | `STAGE35_TEST_REPORT.md` | 执行环境、测试总表、修复记录、未运行事项 |
| 验收矩阵 | `STAGE35_FINAL_ACCEPTANCE_MATRIX.md` | WP 验收、Gate、禁止事项核对、不宣称清单（开发期历史文档原样保留） |
| GAP 登记 | `STAGE35_GAP.md` | GAP-215～224 全部 OPEN |
| 视觉审查 | `STAGE35_VISUAL_REVIEW.md` | 截图/Cycles/视频帧目视记录与修复 |
| 数据契约 | `STAGE35_DATA_CONTRACT.md` | 契约 + WP-01～WP-06 执行结果 |
| 阶段说明 | `README.md` | 目录、复现方式、结果、边界 |
| WP-00 文档 | `STAGE35_BASELINE_AUDIT.md`、`STAGE35_ASSET_INVENTORY.md`、`STAGE35_SCOPE_AND_GAP.md` | 基线审计、资产盘点、范围与 GAP |
| 全局索引 | `../../00_Overview/INDEX.md` §55、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`CHANGELOG.md`、`GAPS.md` | Stage35 归档状态同步 |

## 4. 核心测试结果与证据文件

| 项 | 最终结果 | 证据文件（相对 `experiments/TerrainFoundation10/`） |
|---|---|---|
| WP-01 数据契约测试 | **20/20 PASS** | `outputs/wp01_contract_tests.json` |
| WP-02 六适配器测试 | **39/39 PASS** | `outputs/wp02_adapter_tests.json` |
| WP-03 Stage32 主案例 | **52/52 PASS** | `outputs/wp03/stage32_checks.json` |
| WP-04 Three.js 浏览器 QA | **39/39 PASS** | `outputs/wp04/wp04_qa.json` |
| FIX-B Three.js 运行时回读 | **15/15 PASS** | `outputs/wp04/stage32_runtime_elements.json` |
| Blender 重开验证 | **104/104 PASS** | `outputs/wp05/blender_validate_report.json` |
| FIX-B 跨引擎逐元素比较 | **127/127 PASS** | `outputs/wp05/cross_engine_comparison.json` |
| FIX-B 位置篡改负向测试 | 侵蚀、沉积均 **detected=true** | `outputs/wp05/cross_engine_comparison.json` → `negative_relocation_tests` |
| FIX-C 三维源序列 | **300/300 有效帧**，异常帧 0 | `outputs/wp06/cinematic_validation.json` |
| FIX-C 三维镜头 | **10.0 s，30 fps，300 帧** | `outputs/wp06/cinematic_frames/shot_0000.png` … `shot_0299.png`、`camera_manifest.json` |
| FIX-C Remotion 正式成片 | **45.0 s，1920×1080，30 fps，1350 帧，h264 High，RENDERED** | `outputs/wp06/stage35_lesson_full_45s.mp4`、`outputs/wp06/wp06_render_report.json` |
| Remotion 代理版 / 静帧 / 抽帧 | 45 s RENDERED；静帧 8/8 一致；11 张抽帧 | `outputs/wp06/stage35_lesson_proxy_45s.mp4`、`outputs/wp06/stills_check.json`、`outputs/wp06/frames/` |
| WP-07 Gate A～E | **38/38 PASS**（A10/B8/C5/D7/E8） | `outputs/wp07/verification_report.json`、`logs/wp07_verify.txt` |

## 5. GAP 状态

- GAP-215～224 全部 **OPEN**（详见 `STAGE35_ARCHIVE_REPORT.md` §10、`STAGE35_GAP.md`）；本次归档未关闭、未合并、未重编号、未新增任何 GAP。
- 全局 `00_Overview/GAPS.md` 全表核验（224 条）：GAP-001～214 中 CLOSED 7 条为 GAP-001、GAP-002、GAP-003、GAP-004、GAP-005、GAP-017、GAP-063，其余 207 条 OPEN；GAP-215～224 共 10 条全部 OPEN（全表 CLOSED 7 / OPEN 217）。
- GAP-001～214 的历史状态保持归档前原样，未统一重置或覆盖；其中原已 CLOSED 的条目继续 CLOSED，原 OPEN 的条目继续 OPEN。GAP-215～224 全部 OPEN。本次归档不关闭、不合并、不重编号任何 GAP。
- 本次归档未修改历史 GAP 的编号、状态、关闭证据与关闭条件，也未改写其原文；对 GAP-215～224 仅同步 GAP-222/223 的当前进展说明（保持 OPEN），其余 8 条原文未改。

## 6. 归档后只读原则

归档分支上的 Stage35 报告、矩阵、测试日志、数据契约、源码、测试、可视化数据、视频与证据均为只读交付。后续学习不得修改归档成果，不得把上游真实性升级为物理/工程验证等级，不得把 GAP-215～224 标记为关闭；不得自动启动 Stage36 或合并到 `main`。