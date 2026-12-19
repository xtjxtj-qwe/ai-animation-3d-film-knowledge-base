# Stage 25 归档保护边界审计（STAGE25_ARCHIVE_PROTECTION_AUDIT）

> 任务：`TASK-STAGE25-OFFICIAL-ARCHIVE-01`（WP-04 原始资产与保护边界） ｜ 日期：2026-12-20 ｜ 执行者：Doubao MainAgent
> 归档分支：`archive/stage25-bridge-foundation-01`（基于 `e062df6bbb65f604b4815eb2c83dd9c250714d43`）
> 正式归档提交 SHA：`ee65e880a629ec72e1a1c0f09039d6e34302c9f2` ｜ 最终归档 HEAD：后续元数据/Manifest 同步提交（精确 SHA 由远程分支 HEAD 与 WP-08 自检/最终交付记录）

## 1. 保护边界清单与核验结果

| 受保护对象 | 基线/预期 | 实际核验 | 结果 |
|------------|-----------|----------|------|
| Stage 24 原始课程（`knowledge/stage24/`、`STAGE24_REPORT.md` 等） | 与 `e062df6` 一致；状态 `REVIEW_STATUS_UNVERIFIED` | `git diff --name-only e062df6 -- experiments/BridgeFoundation01/knowledge/stage24` 为空；Stage24 状态文本未出现正向“独立审核通过”；`archive_precheck` `STAGE24-STATUS-PROTECTED` PASS | 通过 |
| Stage 25 原始 Blender 模型 `experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend` | 12,645,437 bytes；SHA-256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d` | 归档工作树文件哈希与字节数完全一致；`git diff` 无变更 | 通过 |
| Stage 25 模型 dump `experiments/BridgeFoundation01/assets/stage25_model_dump.json` | Git blob/LF 4,880,395 bytes；工作树 CRLF 5,085,064 bytes，SHA-256 `3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62` | 归档工作树哈希与字节数完全一致；`git diff` 无变更 | 通过 |
| 三段 MP4 原始视频 `renders/stage25/*.mp4` | 哈希见验证报告 §3.2 | `VIDEO-INTEGRITY` 3/3 PASS：字节数、SHA-256、ffprobe 流参数全部匹配；`git diff` 无变更 | 通过 |
| 原始截图 `renders/stage25/views/`（11 张）与捕获帧（266 张 PNG，35,988,260 bytes） | 受保护，不覆盖 | 归档工作树未修改/删除任何原始视图或捕获帧文件；`git diff --name-only e062df6 -- experiments/BridgeFoundation01/renders` 为空 | 通过 |
| Stage 35 归档 `archive/stage35-ero-07` | 远程 SHA `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 任务开始 `git ls-remote origin` 核验一致；归档分支不触碰 Stage 35 文件；归档后 WP-08 再次核验 | 通过（归档前） |
| `main` | 远程 SHA `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 任务开始 `git ls-remote origin` 核验一致；未切换/修改 main；归档后 WP-08 再次核验 | 通过（归档前） |
| `00_Overview/GAPS.md` | 181 条、174 OPEN / 7 CLOSED；SHA-256（工作树 CRLF）`991342258d54fa4751a86e9067af81821ae3c52e8e8dbee586957d27fa958c32`；GAP-174～181 全 OPEN | `GAP-PROTECTION` PASS：与 `e062df6` 内容归一化行尾后逐字节一致；未关闭/合并/删除/重编号 | 通过 |
| `experiments/BridgeFoundation01/STAGE24_GAPS.md`、`STAGE25_GAPS.md` | 与 `e062df6` 一致 | `GAP-PROTECTION` PASS；`STAGE25_GAPS.md` 历史页头按保护要求未修改 | 通过 |
| 两轮独立审核报告（`Stage25IndependentReview/`、`Stage25IndependentReview02/`） | 原样保留 | `REVIEW-REPORTS-PRESERVED` PASS：`review1Exists=true`、`review2Exists=true`、`diffFromBase=""`；Stage25IndependentReview02 为 78 文件 | 通过 |
| FIX-01 报告与证据（`Stage25ReviewFix01/`） | 原样保留 | `archive_precheck` diff 为空；未修改/删除 | 通过 |
| 历史报告/课程（除本轮归档允许文档修正） | 不删除不覆盖 | `git diff --name-only e062df6` 仅列出 9 个允许修改文件 + 归档目录新增文件 | 通过 |
| Stage 36 / 新课程 | 不启动 | 未创建任何 Stage 36 分支、目录、任务或课程文件 | 通过 |

## 2. 归档分支实际变更范围（受控白名单）

相对于 `e062df6bbb65f604b4815eb2c83dd9c250714d43`，归档提交预期且实际仅包含以下已跟踪文件修改（另有 `experiments/Stage25OfficialArchive/` 新增文件）：

| 状态 | 路径 | 归属 |
|------|------|------|
| M | `README.md` | F-ARCH-01 直接相关状态索引（根 README Stage25 资产描述） |
| M | `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` | F-ARCH-01 状态索引 |
| M | `experiments/BridgeFoundation01/README.md` | F-ARCH-01 当前阶段入口与状态索引 |
| M | `experiments/BridgeFoundation01/STAGE25_REPORT.md` | F-ARCH-01 状态页头 + §12 历史说明 + §13 正式归档记录 |
| M | `experiments/BridgeFoundation01/knowledge/stage25/BRDG-13_桥梁结构展示动画.md` | F-ARCH-02 相机行为文案 |
| M | `experiments/BridgeFoundation01/knowledge/stage25/README.md` | F-ARCH-01 状态页头 |
| M | `experiments/BridgeFoundation01/lessons/BRDG-13_桥梁结构展示动画.md` | F-ARCH-02 导读同步说明 |
| M | `experiments/BridgeFoundation01/src/validation/stage25_checks.js` | F-ARCH-03 C06 PASS detail 文案（`×1.7`→`×1.5`，逻辑未变） |
| M | `experiments/BridgeFoundation01/tests/stage25_fix01_tests.mjs` | 归档状态断言适配（29 项计数不变，不放宽其他断言） |
| A | `experiments/Stage25OfficialArchive/**` | 本任务新增归档目录（7 份报告/清单/README、脚本、证据日志/结果/预检 JSON） |

**受保护路径 diff 实测结果（归档提交前）：**
```
git diff --name-only e062df6 -- experiments/BridgeFoundation01/assets experiments/BridgeFoundation01/renders experiments/BridgeFoundation01/validation experiments/BridgeFoundation01/STAGE24_GAPS.md experiments/BridgeFoundation01/STAGE25_GAPS.md experiments/BridgeFoundation01/knowledge/stage24 experiments/Stage25IndependentReview experiments/Stage25IndependentReview02 experiments/Stage25ReviewFix01 00_Overview/GAPS.md
（空输出）
```

## 3. 原始资产哈希记录（归档前实测）

| 文件 | 字节数 | SHA-256 |
|------|--------|---------|
| `assets/BRIDGE01_stage25_library.blend` | 12,645,437 | `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d` |
| `assets/stage25_model_dump.json`（工作树 CRLF） | 5,085,064 | `3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62` |
| `renders/stage25/stage25_anim_showcase.mp4` | 995,037 | `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c` |
| `renders/stage25/stage25_construction_beam_demo.mp4` | 283,322 | `932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b` |
| `renders/stage25/stage25_assembly_demo.mp4` | 151,597 | `7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722` |
| `00_Overview/GAPS.md`（工作树 CRLF） | 109,668 | `991342258d54fa4751a86e9067af81821ae3c52e8e8dbee586957d27fa958c32` |

## 4. 保护结论与归档后复核

- WP-04 归档前保护边界全部通过；未修改 `main`、Stage 24、Stage 35、GAP、历史审核报告与原始资产。
- 归档提交完成后，WP-08 需从远程复核：远程归档 HEAD、Manifest 哈希一致性、原始模型/视频/截图哈希不变、Stage 24/Stage 35/GAP 状态不变、两轮审核报告保留、原开发/审核分支仍存在、`main` 未变、无 Stage 36。WP-08 实测结果将补记于 `STAGE25_ARCHIVE_EVIDENCE_LEDGER.md`。