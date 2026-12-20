# Stage24 工作区存储规则与执行验证

- 任务：`TASK-STAGE24-ARCHIVE-FIX-01` WP-B04 / WP-B05
- 规则文件：`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md`
- 项目真实根目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 唯一允许写入磁盘：`G:`

## 1. 已固化规则要点

`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md` 已包含：

1. 项目仓库实际所在磁盘为唯一允许写入磁盘（本次实测为 `G:`，并说明不得沿用过期盘符假设）。
2. 所有 Agent 工作目录必须位于项目根目录内部或专用工作区；所有 Git Worktree 必须位于项目所在磁盘；禁止在其他盘创建 Worktree。
3. 所有临时文件、渲染输出、测试输出、日志和缓存均不得写入其他磁盘；禁止用户桌面、下载目录、文档目录、系统临时目录及系统 `TEMP`/`TMP`（含 PowerShell 虚拟临时盘 `E:\Temp` 示例）。
4. 工具默认使用其他盘时必须先配置到项目内路径；执行任务前检查路径，任务完成后再次检查；工具无法满足约束必须停止并报告，不得绕过。
5. 临时文件必须有明确生命周期与清理记录；禁止宽泛清理、递归删除未确认目录、删除用户原有文件或其他任务/项目文件；无法确认是否安全时列入待确认清单。
6. 规则适用于本仓库后续所有 Agent 任务，不仅 Stage24；不改变各任务对 `main`、历史归档、原始资产、GAP 与审核结论的保护边界。

## 2. 本轮执行验证

| 验证项 | 实际结果 | 证据 |
| --- | --- | --- |
| 规则文件路径与内容 | 已创建并纳入本次修正分支：`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md`；包含唯一盘、Worktree、临时文件、TEMP/TMP、任务前后检查、生命周期、禁止删除用户文件、停止报告等要求 | 文件本体；本分支 Git 暂存记录；Manifest `stage24_archive_fix01_evidence` 类别 `workspace_storage_policy_document` |
| 项目内工作目录约束 | 本次修正 Worktree 建在 `G:\...\AI代码动画与3D影视制作知识库\.worktrees\stage24-archive-fix01`，位于 G 盘项目根内；未在 C/D/E/F 新建任何 Worktree | `STAGE24_DISK_AUDIT.json`；`git worktree list` |
| 临时/输出/日志/缓存约束 | 本轮所有报告、JSON、脚本、转移证据均直接写在 G 盘项目内修正 Worktree；远程读取输出、审计结果、哈希检查均保存于项目内 `experiments/Stage24ArchiveFix01/evidence/` | `STAGE24_DISK_AUDIT.json`；`evidence/` 文件列表 |
| 禁止系统 TEMP/TMP/用户目录 | 扫描 `C:\Users\lms89\AppData\Local\Temp`、`Desktop`、`Downloads`、`Documents`（depth ≤ 2）及 `E:\Temp`，未发现本任务 stage24 残留；本轮未向这些位置写入项目文件 | `STAGE24_DISK_AUDIT.json` `scan_summary` 与 `scan_scope` |
| 其他盘清理与不反复写入 | E 盘 3 个旧 Stage24 Worktree 与 15 个临时文件已按规则核对后清理/转移；清理后 E 盘 `stage24` 残留 0；未再在 E 盘创建新工作区 | `STAGE24_DISK_AUDIT_REPORT.md`；`STAGE24_DISK_AUDIT.json` |
| 转移哈希一致性 | 2 份历史外部验证 JSON 转移至 G 盘项目内，转移前后 SHA-256 逐项相同（`match=true`） | `evidence/transfer_hash_check.json` |
| 工具/脚本路径 | 本轮脚本（`scripts/write_disk_audit.mjs`、`verify_protection.mjs`、`generate_fix_manifest.mjs`、`verify_manifest_consistency.mjs`）均以 `process.cwd()` 解析修正 Worktree 根目录，输出仅写项目盘；无 `E:\`/`C:\Temp` 输出路径 | `experiments/Stage24ArchiveFix01/scripts/*.mjs`；Git 暂存/Manifest 记录 |
| 框架托管目录说明 | 当前系统注入的 Agent workspace 位于 C 盘用户配置目录，仅承载框架运行元数据；本轮未将项目输出、证据、脚本或 Worktree 写入其中 | `STAGE24_DISK_AUDIT.json` 对应条目；C 用户目录扫描无 stage24 匹配 |

## 3. 结论

工作区存储规则文件已落到项目内并在本次修正分支中提交；本轮项目文件、Worktree、临时证据输出全部位于 `G:` 项目根目录内，项目外旧 Stage24 临时内容已转移或清理且验证无残留。后续任务必须遵守该规则；工具若无法满足路径约束，应停止并报告。