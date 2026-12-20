# Stage24 全磁盘临时文件清查与清理报告

- 任务：`TASK-STAGE24-ARCHIVE-FIX-01` WP-B
- 审计时间（UTC）：见 `STAGE24_DISK_AUDIT.json` 的 `audit_time_utc`
- 机器可读清单：`experiments/Stage24ArchiveFix01/STAGE24_DISK_AUDIT.json`（21 项记录；字段含 `path`、`drive`、`exists`、`created_by_this_task`、`category`、`bytes`、`action`、`action_result`、`verification`）
- 转移哈希证据：`experiments/Stage24ArchiveFix01/evidence/transfer_hash_check.json`

## 1. 唯一项目根目录与允许写入磁盘（WP-B01）

| 项目 | 实测结果 | 核验方法 |
| --- | --- | --- |
| 仓库真实绝对路径 | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` | `git rev-parse --show-toplevel` |
| 项目仓库所在盘符 | `G:` | 真实路径盘符 + 实际目录存在性 |
| 项目根目录 | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` | 与远程 origin `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` 对齐 |
| 唯一允许写入磁盘 | **`G:`** | 以仓库真实所在盘为准，未假定 E/C 盘身份 |
| 当前 Agent 工作目录（框架托管） | `C:\Users\lms89\AppData\Local\Doubao\User Data\Default\.doubao\agent_mode\workspace\.sessions\38461214555246338\agents\m_0cwrzVQKb0s` | 仅框架会话元数据，本任务未在此创建项目文件 |
| 当前修正 Worktree | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage24-archive-fix01` | 项目内 G 盘；分支 `fix/stage24-archive-fix-01` |
| 主仓库当前 Worktree | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` | `git worktree list` |
| 其他在列 Worktree | `E:\stage25-*` 共 9 个 Stage25 任务 Worktree（其他任务，禁止清理） | `git worktree list` 核对后未触碰 |

逻辑磁盘实测存在 `C:`、`D:`、`E:`、`F:`、`G:`，另有 PowerShell 临时虚拟盘 `E:\Temp\`；按项目真实位置，仅 `G:` 是项目允许写入盘。

## 2. 全磁盘任务文件清查（WP-B02）

扫描范围与结果：

- E 盘根目录清理前共发现 **18 个** `*stage24*` 对象：3 个临时 Git Worktree + 15 个 `stage24-*` 临时文件/历史输出；
- E 盘根目录清理后 `*stage24*` 残留 **0**；
- `E:\Temp` 无 `stage24` 匹配；
- `C:\Users\lms89\Desktop`、`Downloads`、`Documents`、`C:\Users\lms89\AppData\Local\Temp`、`D:\`、`F:\`（depth ≤ 2）均无 `stage24` 匹配；
- G 盘项目内当前仅有本次修正 Worktree `...\.worktrees\stage24-archive-fix01`（允许位置，保留用于本次交付）；
- 所有 E 盘 `stage25-*` Worktree 与 `E:\stage25-review02-logs` 属于 Stage25 其他任务，保持未动，不混入本任务清理范围；
- 所有确认清理/转移对象均来自 Stage24 前置审核/归档任务系列，未发现用户个人原始文件被纳入；逐项 `created_by_this_task=false`（非本轮 WP 新建）且 `created_by_this_stage24_task_series=true`；本轮新建仅项目内修正 Worktree/证据/策略文件。

## 3. 转移与清理结果（WP-B03）

### 3.1 情况 A：项目必须保留的文件（原样转移）

| 原外部路径 | 项目内路径 | 字节数 | 转移前 SHA-256 | 转移后 SHA-256 | 一致 |
| --- | --- | ---: | --- | --- | --- |
| `E:\stage24-remote-verify.json` | `experiments/Stage24ArchiveFix01/evidence/legacy_external/stage24-remote-verify.json` | 7,058 | `d31e9fc9c96ff2091655d61d27bdf0c02ef280c1db92a53d552894ea71ca17a4` | 同左 | 是 |
| `E:\stage24-archive-remote-verify.json` | `experiments/Stage24ArchiveFix01/evidence/legacy_external/stage24-archive-remote-verify.json` | 16,007 | `d65840ef282f47f2bbce64b72d75256b873cddc14b7198f11142fa40c9e95613` | 同左 | 是 |

- 两文件均为历史 Stage24 验证输出，原样转移（未改内容），转移后源路径已删除；在 Manifest 中类别为 `transferred_legacy_evidence_file`，明确标注为历史证据、非本轮新运行结果。

### 3.2 情况 B：确认无用的临时文件/Worktree（已清理并验证）

Worktree（清理前均核对 HEAD/分支/状态）：

| 路径 | 原大小（bytes） | 清理前核对 | 处理动作 | 清理后存在 |
| --- | ---: | --- | --- | --- |
| `E:\stage24-archive01-wt` | 447,669,950 | HEAD=`64695f2...`，分支 `archive/stage24-bridge-foundation-01`，status 0 行 | `git worktree remove` | False |
| `E:\stage24-review01-wt` | 447,368,514 | HEAD=`3c21fcc...`，分支 `audit/stage24-independent-review-01`，status 0 行 | `git worktree remove` | False |
| `E:\stage24-review01-test-wt` | 467,478,344 | detached HEAD=`7af74da...`，44 项 tracked 测试重跑修改；无新提交/分支；审核证据已在项目内及远程审核分支 | `git worktree remove --force`（核对后） | False |

**`E:\stage24-archive01-wt` 当前不存在（已清理）**；`git worktree list` 中 Stage24 E 盘残留 0，仅剩项目内 `G:/.../.worktrees/stage24-archive-fix-01`。

临时文件（13 个删除，共 33,032 bytes；均核对为 Stage24 评审/归档临时探测脚本、计数/对比脚本或基线日志，无其他引用，必要结果已在项目/远程 Git 保存）：

- `E:\stage24-archive-postpush-verify.mjs` (15,307)
- `E:\stage24-counts.cjs` (956)
- `E:\stage24-dumpcmp.cjs` (799)
- `E:\stage24-filltable.cjs` (2,267)
- `E:\stage24-jsonsum.cjs` (760)
- `E:\stage24-probe1.cjs` (1,550)
- `E:\stage24-probe1.mjs` (1,499)
- `E:\stage24-probe2.cjs` (1,192)
- `E:\stage24-probe3.cjs` (963)
- `E:\stage24-remote-verify.cjs` (4,438)
- `E:\stage24-stage23hash.cjs` (340)
- `E:\stage24-stage23prot.cjs` (1,479)
- `E:\stage24-views-baseline.txt` (1,482)

全部以精确 `Remove-Item -LiteralPath -Force` 删除并逐项验证 `Test-Path=False`，未使用宽泛磁盘清理或递归删除未确认目录。

### 3.3 情况 C：不能确定是否安全

无。`STAGE24_DISK_AUDIT.json` 中 `failed_or_unresolved_items=0`；未处理、未移动任何用户个人文件或其他任务文件。

## 4. 未来工作区规则固化（WP-B04）

已新增项目内规则文档：`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md`，明确 `G:` 为项目唯一允许写入磁盘、Worktree/临时/渲染/测试/日志/缓存必须在项目磁盘内、禁止其他盘及桌面/下载/文档/系统 TEMP/TMP、任务前后路径检查、工具无法满足须停止报告、临时文件生命周期与清理记录、禁止擅自删除用户已有文件；适用于后续所有 Agent 任务。验证见 `STAGE24_STORAGE_POLICY_VALIDATION.md`。

## 5. 本地清理后验证（WP-B05）

可复核证据：

- `STAGE24_DISK_AUDIT.json` 逐项记录清理后 `exists=false`、动作与验证；
- `evidence/transfer_hash_check.json`：`match=true`（两文件）；
- `git worktree list`：Stage24 仅项目内修正 Worktree 一条；
- E 盘根 `stage24` 残留 0；C/D/F 与 E:\Temp 无 stage24 匹配；
- 主仓库与修正分支 Git 状态正常，未登记残留旧 Worktree；远程分支状态将在推送后外部复核。

本次清理统计：删除 E 盘外部 Worktree 目录 3 个（1,362,516,808 bytes）、删除临时文件 13 个（33,032 bytes）、转移并删除源文件 2 个（23,065 bytes）；未处理/失败项 0。