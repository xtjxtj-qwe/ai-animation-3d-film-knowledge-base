# ProjectStorageCleanup01 — 项目存储治理与冗余资产清理

- 任务编号：`TASK-PROJECT-STORAGE-CLEANUP-01`
- 执行分支：`maintenance/project-storage-cleanup-01`（从 `main` `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 创建）
- 项目根目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 唯一允许写入磁盘：`G:`

## 结果摘要

- 清理前快照：14,957,303,180 B（14.957 GB / 13.930 GiB） / 109,491 文件（14 个 Worktree 登记）。
- 清理后快照（含清理任务 Worktree）：1,471,762,336 B（1.472 GB / 1.371 GiB） / 6,312 文件（2 个 Worktree 登记，symlink 0，walk error 0）。
- 实际执行删除动作合计：**103,155 文件 / 13,517,745,655 B（13.518 GB / 12.589 GiB）**：
  - 移除旧 Worktree **12 个**（9 个 Stage25 + 3 个 Stage24）：5,771,212,414 B / 41,916 文件。
  - 根工作区缓存/中间帧/重复备份等 48 个动作：7,746,533,241 B / 61,239 文件。
- 救援与迁移：
  - Stage25 dirty/untracked 38 文件 + runtime agent-work 5 文件 = 43 文件 / 32,423,649 B，SHA-256 全部一致，位于 `evidence/rescued_dirty_files/`、`evidence/rescued_runtime_agent_work/`。
  - Detached HEAD 本地救援分支 2 个（未推送）：`rescue/stage25-archive01-test-wt-147962d6`、`rescue/stage25-archive01-test2-wt-d000e845`。
  - E 盘 TEMP 项目残留 22 文件 / 11,456,755 B 已迁移到 `evidence/external_residual_rescued/E_Temp/` 并逐文件 SHA-256 一致，原路径已移除。
- 保留：根主工作区；5 个已修改 tracked JSON + 18 个 untracked 用户/其他任务文件；64 个正式 MP4、46 个正式 .blend、2 个正式 WAV、7 个无法确认覆盖的唯一 .blend1；全部课程文档、源码、正式归档 Manifest/审核证据保持原样。
- 受保护远程分支 `main`、Stage24/25/35 归档、Stage24/25 开发/审核分支清理前后 SHA 未变；未创建 Stage36，未改 GAP，未强推/重写历史。
- 项目外残留：最终定向扫描未发现其他本项目文件/Worktree/缓存/日志残留（项目相关残留数 0；框架不可配置运行时元数据除外）。

## 交付文件

| 文件 | 内容 |
|---|---|
| `STORAGE_AUDIT.md` / `STORAGE_AUDIT.json` | WP-01 清理前完整空间审计（JSON 为权威原始数据） |
| `WORKTREE_CLEANUP_REPORT.md` | WP-02 / WP-03 12 个旧 Worktree 核验、救援与移除逐项报告 |
| `LARGE_FILE_DUPLICATE_REPORT.md` | WP-04 / WP-05 大文件、重复文件与 Git 对象库诊断 |
| `CLEANUP_ACTIONS.json` | WP-06 实际执行的清理动作汇总（Worktree、根目录、外部残留、救援哈希、保留项） |
| `PRESERVED_ASSETS_MANIFEST.json` | 保留资产与保护文件清单（正式媒体 SHA-256、受保护 refs、救援文件、根工作区受保护条目、保留 .blend1） |
| `STORAGE_BEFORE_AFTER.md` | 清理前后空间对比、根目录删除分类、E 盘残留迁移明细 |
| `GIT_AND_ARCHIVE_PROTECTION.md` | Git 分支/归档/GAP/根工作区保护核验与自清理说明 |
| `STORAGE_POLICY_UPDATE.md` | `00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md` 第 7 节规则更新记录 |
| `README.md` | 本文件（索引与摘要） |
| `scripts/` | 本次审计、快照、救援、清理、迁移与报告生成脚本（可复现） |
| `evidence/` | 清理前/后快照、动作记录、逐文件哈希与救援实际文件 |

## 证据边界

- `STORAGE_AUDIT.json` 与其中大文件/目录/重复/Git 诊断反映清理前状态；实际清理结果以 `CLEANUP_ACTIONS.json`、`evidence/*_ACTIONS.json` 与快照为准。
- `post_cleanup_snapshot.json` 为清理后、提交与清理任务 Worktree 自清理前的实测值；清理任务 Worktree 约 59 MB（含救援证据）在提交推送后移除，项目最终体积会进一步略降（任务提交会使 `.git` 略增）。
- 本任务完成后停止，等待独立审核；不自行宣布审核通过，不启动 Stage36。
