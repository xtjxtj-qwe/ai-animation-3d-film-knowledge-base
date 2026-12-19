# Stage 25 正式归档目录（STAGE25_ARCHIVE_README）

本目录是 **Stage 25（BRDG-09～14 桥梁基础第三阶段）** 的正式归档记录与验证证据集合，对应任务 `TASK-STAGE25-OFFICIAL-ARCHIVE-01`。

## 当前归档状态

- 归档分支：`archive/stage25-bridge-foundation-01`（基于第二轮独立审核提交 `e062df6bbb65f604b4815eb2c83dd9c250714d43`）
- 正式归档提交 SHA：`ee65e880a629ec72e1a1c0f09039d6e34302c9f2`
- 最终归档 HEAD（元数据同步提交）：元数据同步提交（commit2）；精确 SHA 以远程分支 `archive/stage25-bridge-foundation-01` HEAD 与 WP-08 自检/最终交付记录为准
- 归档日期：2026-12-20
- 归档结论：**`ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`**（带已披露限制正式归档）
- 上游审核结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`（`audit/stage25-independent-review-02`）
- Stage 24 依赖状态：`REVIEW_STATUS_UNVERIFIED`（未变）
- Stage 35 归档：`archive/stage35-ero-07` @ `0047d59087b8266cf361a6a3bf7d58ee4e126fc0`（未变）
- GAP：`00_Overview/GAPS.md` 181 条（174 OPEN / 7 CLOSED），GAP-174～181 全 OPEN（未改）

## 文档导航

| 文档 | 用途 |
|------|------|
| `STAGE25_OFFICIAL_ARCHIVE_REPORT.md` | 正式归档总报告：基线 SHA、修正结果、测试摘要、真实性等级、限制与结论 |
| `STAGE25_ARCHIVE_MANIFEST.json` | 归档文件清单与哈希机器可读 Manifest（路径、字节数、SHA-256、版本、时间、统计口径） |
| `STAGE25_ARCHIVE_FILE_INVENTORY.md` | 归档文件清单（人读表格，自动生成） |
| `STAGE25_ARCHIVE_VALIDATION_REPORT.md` | WP-03 归档前定点回归：命令、退出码、环境工具版本、原始日志路径 |
| `STAGE25_ARCHIVE_PROTECTION_AUDIT.md` | WP-04 原始资产与保护边界审计 |
| `STAGE25_ARCHIVE_EVIDENCE_LEDGER.md` | 证据台账（测试/预检/资产哈希/未执行项目） |
| `scripts/archive_precheck.mjs` | 归档预检脚本（6 项检查） |
| `scripts/archive_manifest.mjs` | Manifest 与文件清单生成脚本 |
| `evidence/logs/`、`evidence/results/`、`evidence/archive_precheck.json` | 冻结的原始测试日志、JSON 结果与预检结果 |

## 真实性等级（必须遵守）

- **STRUCTURE_VALIDATED**：已有证据支持。
- **KINEMATICS_VALIDATED**：已有证据支持（仅程序化运动学）。
- **VISUAL_VALIDATED**：受限/部分支持（仅展示层，3 段视频覆盖 ANIM/CONB/ASM；截图存在渲染非确定性）。
- **PHYSICS_VALIDATED**：未达到，不得声称。
- **ENGINEERING_VALIDATED**：未达到，不得声称；Stage 25 是程序化教学模型，不是经独立工程验证的真实桥梁仿真。

## 复现验证

在归档分支检出后，可在仓库根目录执行：

```powershell
# 预检（会输出 evidence/archive_precheck.json；建议设置 OUT_FILE 到临时路径避免覆盖冻结证据）
$env:OUT_FILE="$PWD\\stage25_precheck_recheck.json"
node experiments/Stage25OfficialArchive/scripts/archive_precheck.mjs

# 重生成 Manifest（仅在有意更新归档元数据时使用；会更新 generated_at_utc 与清单）
node experiments/Stage25OfficialArchive/scripts/archive_manifest.mjs
```

## 边界声明

本归档不授权启动 Stage 36，不合并到 `main`，不修改 Stage 24/Stage 35/GAP/历史审核报告，不改变课程原始资产。任何后续操作须由用户与独立审核方另行决定。