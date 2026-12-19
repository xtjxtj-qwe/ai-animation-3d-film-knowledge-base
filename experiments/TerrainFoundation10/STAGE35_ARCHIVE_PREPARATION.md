# Stage35 · 归档准备清单（WP-07）

> 状态：**未归档（NOT_ARCHIVED）**。本文件仅准备归档所需材料与核验项，不执行任何归档动作；归档需用户明确授权并在独立审核通过后另行任务执行。
> 分支：`learning/terrain-foundation-10`｜基线：`archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`
> 建议验收结论：**READY_WITH_DISCLOSED_LIMITATIONS**（等待独立审核）。

## 1. 归档前置条件核对

| 项 | 状态 | 说明 |
|---|---|---|
| 基线分支与 SHA 核验 | ✅ | `archive/stage34-ero-06` = `e7b162db3f4c109bdf2e70613b036bd52eaf1685` |
| 开发分支 | ✅ | `learning/terrain-foundation-10`，基于基线创建，未强推/未改写历史 |
| `main` 保护 | ✅ | `main` = `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改 |
| 上游资产保护 | ✅ | Stage29～34 六个输入文件 SHA256 与 WP-00/构建报告一致；Stage26～34 归档目录未改 |
| 改动范围 | ✅ | 基线以来全部提交改动位于 `experiments/TerrainFoundation10/`（全局索引更新仅追加 Stage35 条目） |
| WP-00～WP-07 完成 | ✅ | 见 `STAGE35_FINAL_ACCEPTANCE_MATRIX.md` |
| Gate A～E | ✅ | 38/38 PASS（`outputs/wp07/verification_report.json`） |
| 自动化测试证据 | ✅ | WP-01 13/13、WP-02 39/39、WP-03 52/52、WP-04 39/39、WP-05 104/104 + 83/83、WP-06 2 变体 RENDERED + 8/8 静帧、WP-07 38/38 |
| 文档齐全 | ✅ | `STAGE35_TEST_REPORT.md`、`STAGE35_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE35_GAP.md`、`STAGE35_VISUAL_REVIEW.md`、本文件、`evidence/EVIDENCE_INDEX.md`、`README.md`、`STAGE35_DATA_CONTRACT.md` |
| GAP 登记 | ✅ | GAP-215～224 全部 OPEN；历史 GAP 全部 OPEN 未改 |
| 未自行归档 | ✅ | 无 `STAGE35_ARCHIVE_REPORT.md` / `STAGE35_ARCHIVE_MANIFEST.md`；全局索引 Stage35 状态为“开发完成，等待独立审核” |
| 未启动 Stage36 | ✅ | `experiments/TerrainFoundation11` 不存在 |

## 2. 关键交付物与哈希（归档审核入口）

| 交付物 | 路径 | SHA256 / 摘要 |
|---|---|---|
| Stage32 主案例 payload | `outputs/payloads/stage32_payload.json` | 文件 `03feb62d…`；payload_hash `b7622f507c6c77a8cd8b0cabbe0028921fb112b30ccad22120727a26c8700f5b`；源数据哈希 `4f137868…` |
| 六个 payload | `outputs/payloads/*.json` | 见 `outputs/payloads/build_report.json` |
| 主案例检查 | `outputs/wp03/stage32_checks.json` | 52/52 PASS |
| 浏览器 QA | `outputs/wp04/wp04_qa.json` | 39/39 PASS（含 7 帧逐帧状态） |
| Blender 重开校验 | `outputs/wp05/blender_validate_report.json` | 104/104 PASS |
| 跨引擎对照 | `outputs/wp05/cross_engine_comparison.json` | 83/83 PASS |
| `.blend` | `outputs/wp05/stage35_stage32.blend` | `7af091746a5fd6c53c013b240105157cdce8a163700f286b553074979f469b19`（1,683,430 B） |
| Cycles 渲染 | `outputs/wp05/cycles_stage32_frame06.png` / `frame00.png` | `6cc16fcd…`（812,089 B）/ `2841f615…`（745,097 B） |
| Remotion 代理版 | `outputs/wp06/stage35_lesson_proxy.mp4` | `517f9a12bf954620a18ac1e07269b84ab505b411e3ed68f64c77e326a0708b72`（1,015,619 B，960×540，36.0 s） |
| Remotion 正式版 | `outputs/wp06/stage35_lesson_full.mp4` | `2a9dfc1f28087833b6ffdff5148cad186ea30c249af2ea1b578e0f5be5dde3ba`（5,507,250 B，1920×1080，36.0 s） |
| 课程数据 | `visualization/remotion/src/lesson_data.json` | `4fca9088f7282239fc7fc51181d03b0ec220040b83038910a2c09bbcf3db140a` |
| 自动化验证 | `outputs/wp07/verification_report.json` | 38/38 PASS |
| 证据索引 | `evidence/EVIDENCE_INDEX.md` | — |

## 3. 独立审核建议检查项

1. 抽查 `outputs/payloads/*.json` 与上游文件哈希链（`source.source_data_hash` = `provenance.parent_hash`；`payload_hash` 可复算）。
2. 复核 Stage30 无伪造帧/通道；Stage29 账本 unavailable；Stage33 conceptual；Stage34 V14 PARTIAL 未被改写。
3. 复跑 `node tests/test_wp01_contract.mjs`、`node tests/test_wp02_adapters.mjs`、`node scripts/wp03_stage32_case.mjs`、`node scripts/wp05_cross_engine.mjs`、`node scripts/wp07_verify_all.mjs`。
4. 抽查 `outputs/wp05/cycles_stage32_frame06.png`、`outputs/wp06/frames/*.png`、`outputs/wp04/screenshots/*.png` 目视与 `STAGE35_VISUAL_REVIEW.md` 一致性。
5. 检查所有文档是否出现禁止表述（P3 / 物理验证 / 工程依据 / 插值帧当真实快照）。
6. 核对 `STAGE35_GAP.md` 编号与全局 `00_Overview/GAPS.md` 一致性。

## 4. 若获授权归档时的建议步骤（本任务不执行）

1. 用户明确授权归档并完成独立审核。
2. 新建 `archive/stage35-ero-07` 分支（指向审核通过的最终 HEAD）。
3. 同步阶段状态为 ARCHIVED，补 `STAGE35_ARCHIVE_REPORT.md`、`STAGE35_ARCHIVE_MANIFEST.md`，更新 `00_Overview/INDEX.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`CHANGELOG.md`、`GAPS.md` 的 Stage35 状态行（不改技术成果/证据/历史 GAP）。
4. 提交信息建议：`archive(stage35): preserve ERO-07 accepted deliverables`。
5. 不启动 Stage36。

> 再次声明：本任务到此停止，等待独立审核；未归档 Stage35、未启动 Stage36。
