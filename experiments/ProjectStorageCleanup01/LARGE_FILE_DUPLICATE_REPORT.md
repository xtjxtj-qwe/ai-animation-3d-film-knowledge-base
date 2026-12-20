# LARGE_FILE_DUPLICATE_REPORT — 大型文件、重复文件与 Git 对象诊断

- 任务：`TASK-PROJECT-STORAGE-CLEANUP-01`
- 数据来源：`STORAGE_AUDIT.json`（清理前初始审计，非清理后重扫）。
- 说明：本节数值为清理前审计事实；处置结果来自 `CLEANUP_ACTIONS.json` / `ROOT_CLEANUP_ACTIONS.json` / `WORKTREE_CLEANUP_ACTIONS.json`。清理后未重新执行全量重复内容扫描，不伪造清理后重复率。

## 1. 超过 100MB 的文件（清理前共 4 个）

| 路径（相对项目根） | 字节数 | 处置 |
|---|---:|---|
| `.git/objects/pack/pack-098b13006fa5e1bb0167d00f1149ecbf0ac2976f.pack` | 702,060,212 | 保留（Git 历史对象，WP-05 不清理） |
| `experiments/ArchitectureFoundation05/node_modules/.cache/webpack/remotion-production-4.0.550/fa65dd8fef673bf7de6289ae7ee5558d/0.pack` | 133,541,206 | 已清理（可再生的 node_modules/webpack 缓存或 runtime profile 缓存） |
| `tools/DoubaoWorkFoundation02/.local/profile/AppData/Local/doubao_cli/app/current/task-mode-resource/runtime-bundle/packages/base-443d029cf52a32ab98529bf54f395ce1.tar.zst` | 130,222,270 | 已清理（可再生的 node_modules/webpack 缓存或 runtime profile 缓存） |
| `experiments/ArchitectureFoundation05/node_modules/.cache/webpack/remotion-production-4.0.550/fa65dd8fef673bf7de6289ae7ee5558d/3.pack` | 127,156,655 | 已清理（可再生的 node_modules/webpack 缓存或 runtime profile 缓存） |

## 2. 超过 500MB 的目录（清理前共 24 个，列前 20）

| 路径（相对项目根） | 字节数 |
|---|---:|
| `.worktrees` | 5,783,621,778 |
| `experiments` | 4,293,615,950 |
| `tools` | 2,046,632,062 |
| `production/TheLastSignal` | 1,905,074,670 |
| `production` | 1,905,074,670 |
| `production/TheLastSignal/02_Render` | 1,876,156,547 |
| `production/TheLastSignal/02_Render/frames` | 1,723,405,442 |
| `tools/DoubaoWorkFoundation02/.local` | 1,540,028,050 |
| `tools/DoubaoWorkFoundation02` | 1,540,028,050 |
| `tools/DoubaoWorkFoundation02/.local/profile/AppData` | 1,539,778,332 |
| `tools/DoubaoWorkFoundation02/.local/profile` | 1,539,778,332 |
| `tools/DoubaoWorkFoundation02/.local/profile/AppData/Local` | 1,539,778,153 |
| `tools/DoubaoWorkFoundation02/.local/profile/AppData/Local/doubao_cli` | 1,539,708,537 |
| `tools/DoubaoWorkFoundation02/.local/profile/AppData/Local/doubao_cli/sandbox_envs_dir` | 1,130,786,021 |
| `experiments/CinematicAirlock01` | 995,737,804 |
| `experiments/CinematicAirlock01/frames` | 979,959,718 |
| `.git` | 814,233,031 |
| `.git/objects` | 807,415,279 |
| `.git/objects/pack` | 714,575,778 |
| `experiments/MechanicalMotion01` | 634,844,724 |

处理说明：
- `.worktrees` 下 12 个已完成任务 Worktree 已清理（保留根工作区和任务自清理前的清理任务 Worktree）。
- `experiments/*/node_modules`、webpack/remotion 生产缓存、`__pycache__`、Chrome profile 缓存、中间帧序列与 `.blend1` 历史重复备份已按 `ROOT_CLEANUP_ACTIONS.json` 删除。
- `production/TheLastSignal/02_Render/frames` 等中间帧序列已删除 ignored 中间文件，保留最终成片、音频、tracked QC/确定性资产与父目录。
- `tools/DoubaoWorkFoundation02/.local` 与 `tools/ScultaFoundation02/agent_execution/agent-exec-02/.local` 为运行/浏览器/依赖缓存；其中 5 个小型 `agent-work` 文件已先救援并校验 SHA-256 一致，再删除缓存目录。
- `.git` 为唯一保留的 >500MB 目录（WP-05 仅诊断，未重写历史、未激进 GC）。

## 3. 重复文件（清理前 SHA-256 全量比对，≥10KB，排除 .git 与缓存目录）

- 重复组数：**2,315**
- 重复文件数：**25,663**
- 理论浪费空间（bytes × (count-1)）：**5,611,533,501 B（5.612 GB / 5.226 GiB）**
- 方法：SHA-256 exact content comparison for files >=10KB outside .git and cache dirs; candidates with unique size skipped; wasted_bytes = bytes * (count-1).
- 主要重复来源是 12 个完整历史 Worktree 中重复存在的同一份正式成片、音频、`.blend`、渲染图、帧序列与依赖缓存；清理 Worktree 后这些副本已实际释放。
- 清理后保留的相同内容主要是 Git 跟踪文件与其自身合法副本/同一正式交付的多路径引用（例如不同实验中的相同 `three.module.js` vendored 文件、接触表与最终成片等），未因“存在重复哈希”而误删正式资产。

浪费空间最大的 15 个重复组（清理前）：

| # | 单体字节数 | 份数 | 浪费字节数 | 示例路径（相对项目根，首份） |
|---:|---:|---:|---:|---|
| 1 | 28,350,878 | 13 | 340,210,536 | `.worktrees/archive-stage24-sync-01/production/TheLastSignal/03_Post/THE_LAST_SIGNAL.mp4` |
| 2 | 14,400,044 | 13 | 172,800,528 | `.worktrees/archive-stage24-sync-01/production/TheLastSignal/02_Render/audio/soundtrack.wav` |
| 3 | 12,645,437 | 10 | 113,808,933 | `.worktrees/stage25-archive01-test-wt/experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend1` |
| 4 | 7,777,289 | 13 | 93,327,468 | `.worktrees/archive-stage24-sync-01/experiments/ArchitectureFoundation05/assets/foundation_library.blend` |
| 5 | 7,493,059 | 13 | 89,916,708 | `.worktrees/archive-stage24-sync-01/experiments/ArchitectureFoundation06/assets/basement_library.blend` |
| 6 | 4,898,251 | 13 | 58,779,012 | `.worktrees/archive-stage24-sync-01/experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend` |
| 7 | 4,234,854 | 13 | 50,818,248 | `.worktrees/archive-stage24-sync-01/experiments/MechanicalSceneTransferValidation01/blend/MechanicalSceneTransferValidation01.blend` |
| 8 | 3,971,629 | 13 | 47,659,548 | `.worktrees/archive-stage24-sync-01/experiments/MechanicalSceneAutoAssembly01/blend/MechanicalSceneAutoAssembly01.blend` |
| 9 | 3,477,398 | 13 | 41,728,776 | `.worktrees/archive-stage24-sync-01/experiments/MechanicalGearPair01/renders/gear_contact_sheet.png` |
| 10 | 102,190 | 364 | 37,094,970 | `.worktrees/archive-stage24-sync-01/artifacts/TC-001/frames/frame-0117.png` |
| 11 | 5,085,064 | 8 | 35,595,448 | `.worktrees/stage25-archive01-test-wt/experiments/BridgeFoundation01/assets/stage25_model_dump.json` |
| 12 | 2,809,764 | 13 | 33,717,168 | `.worktrees/archive-stage24-sync-01/experiments/MechanicalChainDrive01/renders/chain_B_contact_sheet.png` |
| 13 | 2,704,308 | 13 | 32,451,696 | `.worktrees/archive-stage24-sync-01/experiments/CinematicAirlock01/renders/CinematicAirlock01_15s.mp4` |
| 14 | 1,230,321 | 27 | 31,988,346 | `.worktrees/archive-stage24-sync-01/production/TheLastSignal/02_Render/determinism/a/frame-0600.png` |
| 15 | 2,469,159 | 13 | 29,629,908 | `.worktrees/archive-stage24-sync-01/experiments/CinematicAirlock01/renders/C_final.png` |

## 4. .git 对象库与历史诊断（WP-05，仅诊断未清理）

- `.git` 总大小：814,233,031 B（0.814 GB / 0.758 GiB），文件数 1,578。
- `git count-objects -vH`：count: 1174；size: 88.52 MiB；in-pack: 9748；packs: 3；size-pack: 681.17 MiB；prune-packable: 0；garbage: 0；size-garbage: 0 bytes。
- Git LFS：`lfs_dir_bytes = 0`，`lfs_dir_files = 0`（无 LFS 对象）。
- 对象统计：blobs 7585，commits 380，trees 2957，tags 0，total 10922（解压总字节 1,105,688,209 B（1.106 GB / 1.030 GiB））。
- 分支关系（初始审计时）：本地分支 123 个，远程分支 122 个；仅本地分支只有本条任务的新分支 `maintenance/project-storage-cleanup-01`；无远程独有分支、无未发布本地分支头。
- 诊断结论：.git 约 0.81 GB，主要来自 3 个 pack（size-pack 681.17 MiB）及少量松散对象；未见损坏/垃圾 pack（garbage 0、prune-packable 0）。本次只做诊断，不删除 Git 历史、不重写历史、不删除远程分支、未执行激进 GC。若未来需减小对象库，应由独立维护任务评估（如仅删已合并的 unreachable 对象或外部迁移大 blob 并重写历史的方案），本次不自行执行。

### 最大 Git blob（解压大小 Top 10）

| # | OID | 字节数 |
|---:|---|---:|
| 1 | `5b58b54481b0985f0f59f075a5af56c78470b1cb` | 29,117,327 |
| 2 | `b7dabf931809f17855c802fbaad24ad5d20cd758` | 28,350,878 |
| 3 | `d2884184122d231d39978b62f59ca9c4d48ec284` | 26,336,623 |
| 4 | `36ac9baeaee0b280193a2293a172d2140f8741f3` | 26,199,340 |
| 5 | `5b5eef3d4f8e7ca680c7da11f111e7fbb6fb0995` | 14,400,044 |
| 6 | `fe10f7430727c43d560b8626c3a3a6c51571a9af` | 14,101,983 |
| 7 | `1f3500aba4f48f44b9d718c18db9a0a8dd78eb04` | 12,645,437 |
| 8 | `c09c7dda3a8b27fc19290cae52462e7546bf21c2` | 7,777,289 |
| 9 | `b7eb51b42a7b124b08389a9b3e78885fa0b2dca6` | 7,493,059 |
| 10 | `c6eee134e62adca9d2b7879686aa1341c0101d29` | 7,493,059 |
