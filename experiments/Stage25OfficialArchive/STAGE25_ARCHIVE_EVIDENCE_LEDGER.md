# Stage 25 归档证据台账（STAGE25_ARCHIVE_EVIDENCE_LEDGER）

> 任务：`TASK-STAGE25-OFFICIAL-ARCHIVE-01` ｜ 日期：2026-12-20 ｜ 执行者：Doubao MainAgent
> 归档分支：`archive/stage25-bridge-foundation-01` ｜ 归档版本：`stage25-bridge-foundation-01`
> 正式归档提交 SHA：`ee65e880a629ec72e1a1c0f09039d6e34302c9f2` ｜ 最终归档 HEAD：后续元数据/Manifest 同步提交（最终 HEAD 以远程分支 `refs/heads/archive/stage25-bridge-foundation-01` 为准；精确 SHA 由 WP-08 自检/最终交付记录）

## 1. 证据目录结构

```
experiments/Stage25OfficialArchive/
├── STAGE25_OFFICIAL_ARCHIVE_REPORT.md          # 正式归档总报告
├── STAGE25_ARCHIVE_MANIFEST.json               # 文件路径/字节/SHA-256/版本/时间/口径
├── STAGE25_ARCHIVE_FILE_INVENTORY.md           # 归档文件清单（自动生成）
├── STAGE25_ARCHIVE_VALIDATION_REPORT.md        # WP-03 验证报告
├── STAGE25_ARCHIVE_PROTECTION_AUDIT.md         # WP-04 保护边界审计
├── STAGE25_ARCHIVE_EVIDENCE_LEDGER.md          # 本证据台账
├── STAGE25_ARCHIVE_README.md                   # 归档目录导航
├── scripts/
│   ├── archive_precheck.mjs                    # 归档预检（相机/C06/视频/GAP/Stage24/历史报告）
│   └── archive_manifest.mjs                    # Manifest 与文件清单生成脚本
└── evidence/
    ├── archive_precheck.json                   # 6 项预检原始 JSON（全 PASS）
    ├── logs/
    │   ├── stage25_check_documents.mjs.log
    │   ├── stage25_run_model_checks.mjs.log
    │   ├── stage25_extra_tests.mjs.log
    │   ├── stage25_fix01_tests.mjs.log
    │   ├── stage25_browser_qa.mjs.log
    │   ├── stage25_blender_check.py.log
    │   └── archive_precheck.mjs.log
    └── results/
        ├── stage25_document_check_report.json
        ├── stage25_model_structure_checks.json
        ├── stage25_extra_tests.json
        ├── stage25_fix01_tests_report.json
        ├── stage25_browser_qa_report.json
        └── stage25_blender_geometry_report.json
```

## 2. 测试命令与退出码台账

| 证据 ID | 命令（干净测试工作树 `E:\stage25-archive01-test-wt`） | 退出码 | 结果 | 原始日志 | 原始 JSON |
|---------|------------------------------------------------------|--------|------|----------|-----------|
| E-01 | `node tests/stage25_check_documents.mjs` | 0 | 45/45 PASS | `evidence/logs/stage25_check_documents.mjs.log` | `evidence/results/stage25_document_check_report.json` |
| E-02 | `node tests/stage25_run_model_checks.mjs` | 0 | 444/444 applicable PASS（1080 总，636 N/A） | `evidence/logs/stage25_run_model_checks.mjs.log` | `evidence/results/stage25_model_structure_checks.json` |
| E-03 | `node tests/stage25_extra_tests.mjs` | 0 | 81/81 PASS | `evidence/logs/stage25_extra_tests.mjs.log` | `evidence/results/stage25_extra_tests.json` |
| E-04 | `node tests/stage25_fix01_tests.mjs` | 0 | 29/29 PASS | `evidence/logs/stage25_fix01_tests.mjs.log` | `evidence/results/stage25_fix01_tests_report.json` |
| E-05 | `node tests/stage25_browser_qa.mjs` | 0 | 46/46 PASS | `evidence/logs/stage25_browser_qa.mjs.log` | `evidence/results/stage25_browser_qa_report.json` |
| E-06 | `blender.exe -b --factory-startup --python tests\stage25_blender_check.py` | 0 | 1594 objects / 9 scenes / 29 checks / geometry_failures=0 | `evidence/logs/stage25_blender_check.py.log` | `evidence/results/stage25_blender_geometry_report.json` |
| E-07 | `OUT_FILE=...\evidence\archive_precheck.json node archive_precheck.mjs` | 0 | 6/6 PASS | `evidence/logs/archive_precheck.mjs.log` | `evidence/archive_precheck.json` |

测试快照：`147962d6ec9fe6f97a5e42a59ecae8113a53e1e1`（tree `81d3dccbfb4a4499df2ac9c676f437a9034cb33b`，父 `e062df6…`，干净 detached worktree）。工具版本：Windows 10.0.19045、PowerShell 7.6.4、Git 2.56.0.windows.3、Node v22.23.2、Chrome 159.0.8154.108、Blender 4.5.10 LTS、ffmpeg/ffprobe 9.1-full_build-www.gyan.dev。

## 3. 归档预检 6 项证据对应

| 预检 ID | 目标 | 结果 | 证据字段（`evidence/archive_precheck.json`） |
|---------|------|------|---------------------------------------------|
| CAMERA-SRC-DOC-CONSISTENCY | BRDG-13 相机关闭行为与 `stage25_scene.js` 一致 | PASS | `hasGuard=true, hasNoResetBranch=true, docNoStaleUserOrbitWording=true, lessonClarified=true` |
| C06-MULTIPLIER-DOC-CODE | C06 文案 ×1.5 与逻辑一致、无旧错误倍数残留 | PASS | `logic15=true, stale17Hits=""` |
| VIDEO-INTEGRITY | 三段 MP4 字节/SHA/ffprobe | PASS | 3 段均 `bytesMatch=true, shaMatch=true, streamOk=true` |
| GAP-PROTECTION | GAPS/STAGE24_GAPS/STAGE25_GAPS 未改；181/174/7；GAP-174～181 OPEN | PASS | `gapUnchanged=true`，8 个 GAP 全 `open=true` |
| STAGE24-STATUS-PROTECTED | Stage 24 保持 `REVIEW_STATUS_UNVERIFIED` | PASS | `totalIndexUnverified=true, totalIndexWait=true, readmeUnverified=true` |
| REVIEW-REPORTS-PRESERVED | 两轮审核与 FIX-01 目录原样保留 | PASS | `review1Exists=true, review2Exists=true, diffFromBase=""` |

## 4. 受保护资产哈希证据

- `assets/BRIDGE01_stage25_library.blend`：12,645,437 bytes，SHA-256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d`。
- `assets/stage25_model_dump.json`：Git blob/LF 4,880,395 bytes；工作树 CRLF 5,085,064 bytes，SHA-256 `3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62`。
- 三段 MP4：字节数、SHA-256 与 ffprobe 参数见 `STAGE25_ARCHIVE_VALIDATION_REPORT.md` §3.2 及 `archive_precheck.json`。
- `00_Overview/GAPS.md`：181 条（174 OPEN / 7 CLOSED），工作树 CRLF SHA-256 `991342258d54fa4751a86e9067af81821ae3c52e8e8dbee586957d27fa958c32`；与基线 `e062df6` 归一化行尾后逐字节一致。
- 全量归档文件哈希清单：`STAGE25_ARCHIVE_MANIFEST.json`（路径/字节/SHA-256）与 `STAGE25_ARCHIVE_FILE_INVENTORY.md`。

## 5. 未执行项目证据说明

- `stage25_export_model_dump.mjs`、`stage25_capture_animations.mjs`：`NOT_RUN`；原因见验证报告 §4；未将其写成 PASS。
- WP-08 归档后远程自检：在正式归档提交及后续元数据/Manifest 哈希基准同步提交推送后执行 `git ls-remote origin`、从远程归档分支重新读取 Manifest/文件并比对 Git blob 哈希、核对分支/保护状态；结果记录于最终交付回复与自检记录（不追加自引用提交）。