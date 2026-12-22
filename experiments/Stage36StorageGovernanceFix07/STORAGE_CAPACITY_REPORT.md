# FIX-07 存储与容量报告（WP-07）

## 1. 阈值与策略

- 唯一允许写入磁盘：`G:`
- 项目根：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 预警线：`3,200,000,000 B`（3.2 GB）
- 硬上限：`3,500,000,000 B`（3.5 GB）
- 所有 Worktree、临时文件、日志、缓存、测试输出和证据必须位于 G 盘项目根内；未使用系统 TEMP/AppData 存放项目任务数据。

## 2. 任务开始前容量预检

| 指标 | 值 |
|---|---:|
| 项目根占用 | `3,447,310,351 B` |
| G 盘可用空间 | `23,012,876,288 B` |
| 距离 3.5GB 硬上限余量 | `52,689,649 B` |
| 任务开始时是否已处于 3.2GB 预警状态 | 是（> 3.2GB） |
| 是否低于 3.5GB 硬上限 | 是 |

由于开始即处于预警状态，本任务严格限制证据体积，仅保存源码、摘要、哈希和必要测试日志，不执行 `npm ci`、依赖重装或正式 Remotion render/still。

## 3. 写入期间监控

- 所有测试临时目录均位于 FIX-07 Worktree `.tasktmp\` 下，测试结束后由安全清理函数移除；
- 证据写入 `experiments/Stage36StorageGovernanceFix07/evidence/`，未覆盖 FIX-05/FIX-06 历史证据；
- 未修改课程文件、正式成果、用户文件或历史归档证据；
- 未执行 `git clean -fdx`、`git reset --hard`、`git filter-repo`、`git gc --prune=now`；
- 异常记录：执行 Governance 回归时，命令曾将实时日志重定向到 `E:\Temp\gov_run.log`（1 个临时文件），发现后立即永久删除并确认不存在；该文件不属于项目交付物，项目相关源码/证据/临时目录均位于 G 盘，未发现项目外残留任务文件。
- 未执行 B 盘/C 盘/D 盘/E 盘/F 盘的项目目录或项目文件创建操作。

## 4. 结束前容量快照（提交前）

| 指标 | 值 |
|---|---:|
| 项目根占用（含交付文档与 Manifest 后） | `3,459,294,433 B` |
| 项目根文件数 | `58,302` |
| G 盘可用空间 | `22,275,702,784 B` |
| FIX-07 Worktree 占用 | `11,115,909 B` |
| FIX-07 Worktree 文件数 | `1,174` |
| 距离 3.5GB 硬上限余量 | `40,705,567 B` |
| 预警线状态 | 已超过 3.2GB 预警线（原因：既有项目历史证据与多 Worktree 历史占用；本任务新增约 11.1 MB） |
| 硬上限状态 | 未超过 3.5GB |

证据分项（提交前）：

| 证据目录 | 字节数 | 文件数 |
|---|---:|---:|
| approval_tests | 2,035,637 | 193 |
| budget_negative_tests | 1,505,905 | 406 |
| governance_tests | 3,444,262 | 244 |
| ledger_anchor_tests | 21,250 | 10 |
| policy_anchor_tests | 21,464 | 18 |
| production_entry_attack_tests | 239,280 | 42 |
| run_directory_limit_tests | 839,765 | 45 |
| shared_replay_ledger_tests | 1,050,101 | 73 |
| static_callchain_audit | 98,830 | 1 |
| trust_root_tests | 285,321 | 48 |
| user_auth_tests | 17,107 | 12 |

## 5. 最终提交后快照与 Manifest 口径

- 最终提交后重新生成并核对 `EVIDENCE_MANIFEST.json`（排除 Manifest 自身，覆盖 `experiments/Stage36StorageGovernanceFix07/**` 与 `tools/storage-governance/**`）；
- Manifest 核验结果：`manifest_entries=1156`、`current_files=1156`、`manifest_total_bytes=10758628`、`recomputed_total_bytes=10758628`、`path_escape_count=0`、`duplicate_path_count=0`、`missing_file_count=0`、`unlisted_current_file_count=0`、`byte_mismatch_count=0`、`sha256_mismatch_count=0`、`ok=true`；Manifest 自身 `300,872 B`（不计入条目总字节数）；
- 最终提交后将以 `git status` 与 `-VerifyOnly` 再次确认 Manifest 与提交树一致；提交推送后容量快照以最终交付回复为准；
- 本次交付未删除正式课程、源码、视频、Blend 或有效测试证据来降低占用。

## 6. 存储治理结论

- 所有项目相关写入均位于 G 盘项目根内；
- 未触发 `npm ci`/重装依赖，未执行正式 Remotion render/still；
- 项目根处于 3.2GB 预警状态但低于 3.5GB 硬上限；
- 无未授权的项目外持久化任务文件。