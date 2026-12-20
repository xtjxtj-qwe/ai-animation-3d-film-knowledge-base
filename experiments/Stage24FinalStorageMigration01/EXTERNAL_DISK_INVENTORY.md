# 项目外磁盘清查与处理报告

- 任务：`TASK-STAGE24-FINALIZE-AND-STORAGE-MIGRATION-01`
- 项目根目录（实测）：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 唯一允许写入磁盘：`G:`
- 清查范围：`E:\stage25-*` 9 个 Worktree、`E:\stage25-review02-logs`、`E:\stage25-fix01-logs`、E 盘根 Stage25 脚本、`E:\Temp` 中可识别项目相关目录/文件、`C:\experiments` 本项目旧实验输出、`C:\evidence` Stage35 Cycles 证据截图，以及 `C/D/E/F` 与系统临时目录/用户目录的定向扫描
- 机器可读完整清单：`EXTERNAL_DISK_INVENTORY.json`（157 项，字段含 `original_path / drive / entry_type / size_bytes / git_branch / head_sha / worktree_state / uncommitted_files_count / uncommitted_files_paths / has_untracked_files / handling_recommendation / action / action_result / verification`）
- 逐文件哈希报告：`FILE_TRANSFER_HASH_REPORT.json`

## 1. 汇总

| 类别 | 数量 | 结果 |
|---|---:|---|
| Stage25 Worktree 迁移 | 9 个目录（31,790 文件 / 4,413,159,847 字节） | 全部成功迁移至 `G:` 盘 `.worktrees\`；原路径不存在；全文件 SHA-256 一致 |
| 原始日志/脚本/证据/渲染迁移（非 Worktree） | 94 项 / 119 文件 / 13,355,060 字节 | 全部原样迁移至本任务 `migrated_external/`；逐文件 SHA-256 一致；原路径全部删除 |
| 确认可再生临时目录清理（`E:\Temp`） | 48 个目录 / 4,735 文件 / 826,168,651 字节 | 预删除清单哈希已记录；全部清理成功；原路径不存在 |
| 待确认/非本项目保留项 | 6 项（5 个具体路径 + `E:\Temp` 系统/未确认剩余汇总） | 未删除、未移动；见第 5 节 |
| 本项目所有的外部残留 | **0** | 所有已识别并处理的项目外项目文件原路径均不存在；Worktree 全部位于 G 盘 |

## 2. 迁移到 G 盘的文件明细摘要

目标根目录：`experiments/Stage24FinalStorageMigration01/migrated_external/`

| 类别 | 源路径 | 目标路径（相对 `migrated_external/`） | 数量/字节 | 结果 |
|---|---|---|---:|---|
| Stage25 原始日志 | `E:\stage25-review02-logs` | `logs/stage25-review02-logs/` | 12 文件 / 39,414 B | 全文件 SHA-256 一致，原路径不存在 |
| Stage25 原始日志 | `E:\stage25-fix01-logs` | `logs/stage25-fix01-logs/` | 10 文件 / 4,892,038 B | 全文件 SHA-256 一致，原路径不存在 |
| E 盘根 Stage25 脚本 | `E:\stage25_wp08_verify.mjs`、`stage25-fix01-probe.cjs`、`stage25-update-status.mjs`、`stage25-update-status2.mjs`、`stage25-update-status3.mjs`、`verify_manifest.mjs`、`verify_staged_manifest.mjs` | `root_scripts/<原文件名>` | 7 文件 / 22,386 B | 逐个 SHA-256 一致，原路径不存在 |
| C 盘旧机械实验输出 | `C:\experiments\MechanicalSceneTransferValidation01`、`C:\experiments\MechanicalSpatialAssembly01` | `C_experiments/<原目录名>/...` | 2 目录 / 7 文件 / 7,028,859 B | 逐个文件 SHA-256 一致；`C:\experiments` 空目录已移除 |
| C 盘 Stage35 Cycles 截图 | `C:\evidence\cycles_fix01.png` | `C_evidence/cycles_fix01.png` | 1 文件 / 444,406 B | SHA-256 一致；`C:\evidence` 空目录已移除 |
| `E:\Temp` 项目/任务临时文件 | 82 个可识别文件（脚本、日志、JSON 验证输出、参考源码等） | `E_Temp_files/<原文件名>` | 82 文件 / 927,957 B | 逐个 SHA-256 一致；原路径不存在 |

上述迁移项合计 **94 项 / 119 文件 / 13,355,060 字节**；`FILE_TRANSFER_HASH_REPORT.json` 中 `all_transferred_files_hash_equal=true`。其中迁移前/后按原目录结构保留，文件内容未修改；仅删除已经验证复制成功的原文件。

## 3. 清理的确认可再生临时目录（`E:\Temp`）

以下目录由本项目历史任务生成、内容为临时测试输入或浏览器 CDP profile 缓存，不属于有效项目成果，Git 仓库无引用；预删除前已对每个文件记录大小与 SHA-256 并计算树清单哈希，随后删除并验证原路径不存在：

| 类别 | 目录数 | 文件数 | 清理前字节数 | 示例/模式 |
|---|---:|---:|---:|---|
| 空探测目录 | 3 | 0 | 0 | `E:\Temp\arch18_probe`、`arch18_probe2`、`arch18_probe3` |
| Chrome CDP profile 缓存 | 8 | 3,586 | 489,730,338 | `cdp-stage35-cine*`、`cdp-stage35-diag2`、`cdp-stage35-elem`、`cdp-stage35-final`、`cdp-test-stage35` |
| Stage33 Blender `bad.json` 临时测试夹具 | 17 | 17 | 11,864,130 | `E:\Temp\stage33-blender-*` |
| Stage33 dual 临时测试输出 | 20 | 1,132 | 324,574,183 | `E:\Temp\stage33-dual-*`（含 `case_*.json`） |
| **合计** | **48** | **4,735** | **826,168,651** | 全部 `action_result=deleted`、`source_exists_after=false` |

未使用宽泛磁盘清理命令；未删除任何未经确认目录或用户个人文件。

## 4. 已确认不存在的原路径（WP-07 要求）

- `E:\stage24-archive01-wt`：**不存在**（前一任务遗留的外部 Worktree 路径已不存在）。
- 9 个 Stage25 Worktree 原路径（`E:\stage25-archive01-test-wt`、`stage25-archive01-test2-wt`、`stage25-archive01-verify-wt`、`stage25-archive01-verify-wt2`、`stage25-archive01-wt`、`stage25-fix01-wt`、`stage25-review-wt`、`stage25-review02-test-wt`、`stage25-review02-wt`）：**全部不存在**。
- `E:\stage25-review02-logs`、`E:\stage25-fix01-logs`：**不存在**。
- E 盘根 7 个脚本（`stage25_wp08_verify.mjs`、`stage25-fix01-probe.cjs`、`stage25-update-status.mjs`、`stage25-update-status2.mjs`、`stage25-update-status3.mjs`、`verify_manifest.mjs`、`verify_staged_manifest.mjs`）：**全部不存在**。
- `C:\experiments`、`C:\evidence`：**不存在**。
- 48 个已清理的 `E:\Temp` 项目临时目录：**全部不存在**。
- `git worktree list --porcelain`：13 个 Worktree 全部位于 `G:` 盘，项目外 Worktree 数为 **0**。

## 5. 待确认 / 非本项目保留项（未删除、未移动）

| 路径 | 磁盘 | 类型 | 大小 | 原因 | 处理 |
|---|---|---|---:|---|---|
| `C:\projects\gearbox\output\preview.png` | C: | 文件 | 298,514 B | 位于无关 `C:\projects\gearbox` 目录树，无法确认属于本知识库项目 | 保留未动，待确认 |
| `C:\t131_stage` | C: | 目录（1,993 文件） | 281,780,626 B | 路径/名称指向单独 T131 项目，无法确认属于本项目 | 保留未动，待确认 |
| `C:\Temp\t131` | C: | 目录（40 文件） | 6,881,107 B | 单独 T131 项目临时目录，无法确认属于本项目 | 保留未动，待确认 |
| `C:\Temp\t131_pyc` | C: | 目录（37 文件） | 917,405 B | 单独 T131 项目 Python 缓存，无法确认属于本项目 | 保留未动，待确认 |
| `D:\知识库` | D: | 目录（21 文件） | 28,810 B | 个人知识库/笔记目录，不属于本项目输出 | 保留未动 |
| `E:\Temp` 剩余系统/应用/未确认临时文件 | E: | 顶层 275 文件 / 2,390 目录 | 540,957,379 B（顶层文件） | 主要为 UUID 临时文件、浏览器/IDE/pip 缓存、系统日志、应用运行配置（含 `infinite-canvas-native-bridge.json`），无法证明属于本项目或不可安全删除；已清理全部可识别项目目录和文件 | 保留未动，不做宽泛清理 |

> 说明：上述保留项不计入“本项目所有的外部残留”；`E:\Temp` 的剩余内容未发现 stage24/stage25/Stage33/Stage35 等本项目目录或已识别项目文件。若后续需要进一步处理，应先由用户/审核确认归属，禁止直接删除。

## 6. 定向扫描说明

- 对 `E:\` 根目录、`E:\Temp`、`C:\experiments`、`C:\evidence`、`C:\projects`、`C:\Temp`、`C:\t131_stage`、`D:\知识库` 以及 `C:\Users\lms89\AppData\Local\Temp`、桌面/下载/文档进行定向扫描；未发现其他 stage24/stage25/BRDG 等项目匹配。
- 对 `E:\Temp` 顶层自定义命名文件进行内容/名称识别：匹配项目路径、Stage33/34/35、SCULTA、地形/桥梁等任务引用的 82 个文件全部原样迁移；未匹配的 UUID/系统文件不擅自处理。
- 迁移后的 `migrated_external/` 位于 `G:` 盘项目目录内；无项目输出留在 C/D/E/F 盘非项目路径。