# Stage24 归档 Manifest 一致性检查报告

- 任务：`TASK-STAGE24-ARCHIVE-FIX-01` WP-A02
- 生成时间（UTC）：2026-12-20T04:57:44.281Z
- 检查对象：`experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json`
- 检查基线：修正分支 `fix/stage24-archive-fix-01`（基于远程归档分支实际 HEAD `64695f2ce0a5394559ef5afaeb89d3544ab83136`）
- Manifest schema：`stage24-official-archive-manifest-v2`

## 1. 结论

- 登记文件总数：**192**
- 登记总字节数：**14317087**（与 `summary.all_registered` 一致：true）
- 逐文件字节数与 SHA-256 不匹配数：**0**
- 重复登记路径数：**0**
- 汇总字段（各分组文件数/总字节）一致：**true**
- **全部登记文件零不匹配：true**

比较口径：实际值从 Git 暂存索引 blob（`git show :<path>`）读取，即推送后远程 `git show <commit>:<path>` 的规范字节（文本 LF，二进制原样）；Manifest 中记录值为登记字段。逐项机器可读结果见 `experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json`。

## 2. 分组登记汇总

| 分组 | 键 | 文件数 | 字节数 |
| --- | --- | ---: | ---: |
| Stage24 原始课程资产（开发被审核版本 7af74da） | `stage24_original_course_assets` | 93 | 11,528,455 |
| Stage24 独立审核资产（审核 HEAD 3c21fcc） | `stage24_independent_review_assets` | 60 | 2,451,520 |
| 归档状态修订文件（含历史导入和本次修正） | `archive_status_revision_files` | 7 | 83,305 |
| Stage24 官方归档报告与证据（原归档任务） | `official_archive_report_and_evidence` | 12 | 109,948 |
| TASK-STAGE24-ARCHIVE-FIX-01 新增修正报告、证据、脚本与工作区规则 | `stage24_archive_fix01_evidence` | 20 | 143,859 |
| **合计** | `all_registered` | **192** | **14,317,087** |

## 3. 本次修正导致的已登记文件变更（旧值 → 新值）

| 文件路径 | 旧字节数 | 新字节数 | 旧 SHA-256 | 新 SHA-256 | 一致 |
| --- | ---: | ---: | --- | --- | --- |
| `experiments/BridgeFoundation01/README.md` | 20215 | 20354 | `6d109302a2bf20d5aea2eac2bd8a596eabac1068f377f77b1dc72c2e285b1a7e` | `c490d92c63a06d5c701d3ff197f15b4ce3f56398e1cb079a1ba71f7386eb2f61` | 一致 |
| `experiments/BridgeFoundation01/knowledge/stage24/README.md` | 4684 | 4823 | `a3c062f03c7d66f8e710b9e326a30d0400e140e83bf0595b80b8c0e5a2422cf9` | `9f7d8a44d30ff678501d276d51d2ab98243a18f4b5987bd6b92950687e8934fa` | 一致 |
| `experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` | 12736 | 13109 | `30766c5418eea469de2ec5ae46a2f18b8e24a27588ff04a65002304b325a9cd1` | `5ac583cbf2525b8868d41a3596365aa673b764a1a836552b201a256d5a91a84c` | 一致 |
| `experiments/Stage24StatusVerification/STAGE24_ARCHIVE_STATUS_SUPPLEMENT.md` | 3437 | 3649 | `0b52b3cb3ef9e0356a96fbff94dfff96c7cd6d2a3ca54f655f96545ccf13a167` | `700da08c39d084841c1b363637a36a31a223ae795a5cfa596c53d0fc85fc19cb` | 一致 |
| `experiments/Stage24OfficialArchive/README.md` | 3075 | 3456 | `03b5b146ae38a3632c1b9f85885d5af55ef91c90624eb2e7f475ebf6ea2213a5` | `045443de9dfdec0decd2d23cac5953f732bdb8c67878a35bb80d0dc3782abc35` | 一致 |
| `experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_VALIDATION_REPORT.md` | 5520 | 6517 | `e5673e75e72515a4f0568e51a894375c08dc4242797fc24a96d111c7e88eea80` | `1d8cbdce72ec0867c21762d8320b72b715cb1ad5ffdeba6a4104e686e0f73c62` | 一致 |
| `experiments/Stage24OfficialArchive/STAGE24_GIT_AND_PROTECTION_AUDIT.md` | 6775 | 7837 | `bac6fb53d12ab804b93f16c5bde379514fa8cad6218f033ca106809b8f72ef9a` | `4ddd50fbfcefe4263b36bee55fb918553a0a3cd3c706ca3de8639f734b5b1a39` | 一致 |
| `experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md` | 12662 | 13086 | `ba9644f25e4baa895b2f8fd02143b38887a064a867a1c044935d18486aab94a7` | `98c1e18b1b23a56e1ca184cc85b31301e374f3189a5d42b784fffc76d6c3efcb` | 一致 |

以上旧值来自归档提交 `64695f2ce0a5394559ef5afaeb89d3544ab83136` 的旧 Manifest；新值为修正分支最终暂存内容。原始 Stage24 课程资产（93 项）与独立审核资产（60 项）均未出现在变更列表中，保持旧字节/旧 SHA-256。

## 4. Manifest 自测量与互斥说明

- Manifest 自身外部测量：154840 字节，SHA-256 `87139fb94708e4c508648771afcd92c69445ee222e822b938a648dc07811e9cd`。
- Manifest 不在 `files` 或其他登记数组中登记自身，因此无法在自身内部伪造自身或本修正提交的 SHA；该外部测量由一致性报告记录，避免 Git 自引用。
- 以下派生/自引用相关文件明确排除在登记数组之外（其内容依赖 Manifest 或用于核验 Manifest）：

- `experiments/Stage24OfficialArchive/STAGE24_ARCHIVE_MANIFEST.json` — worktree exists=true，Git index exists=true
- `experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY.json` — worktree exists=true，Git index exists=true
- `experiments/Stage24ArchiveFix01/STAGE24_MANIFEST_CONSISTENCY_REPORT.md` — worktree exists=true，Git index exists=true

- 原始 Stage24 课程资产、独立审核资产、归档状态修订文件、官方归档报告与本次修正证据分别以独立分组/类别登记，未把修正报告冒充原始课程资产。
- 本检查未重新运行 Stage24 历史测试，也未改写历史验证数字；仅核对文档与证据文件的实际字节/哈希一致性。

## 5. 逐文件不匹配清单

无（0 项不匹配）。
