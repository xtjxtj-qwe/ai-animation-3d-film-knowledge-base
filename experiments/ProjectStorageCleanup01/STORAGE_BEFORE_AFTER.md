# STORAGE_BEFORE_AFTER — 清理前后空间对比与外部残留处置

- 任务：`TASK-PROJECT-STORAGE-CLEANUP-01`
- 数据来源：`evidence/pre_cleanup_snapshot.json`、`evidence/post_cleanup_snapshot.json`、`evidence/ROOT_CLEANUP_ACTIONS.json`、`evidence/WORKTREE_CLEANUP_ACTIONS.json`、`evidence/EXTERNAL_RESIDUAL_ACTIONS.json`。
- 区分：清理前/后快照为实际磁盘遍历；删除动作合计为各动作实际记录之和。清理后快照测量时，清理任务自身 Worktree（`.worktrees/project-storage-cleanup-01`）仍存在；该 Worktree 将在提交、推送并核验后按任务要求自清理。

## 1. 清理前后总空间

| 时点 | 总字节 | 十进制 GB | GiB | 文件数 | 说明 |
|---|---:|---:|---:|---:|---|
| 清理前初始审计 | 14,948,608,809 | 14.949 | 13.922 | 109,483 | 初始扫描，含全部既有 Worktree |
| 清理前快照 | 14,957,303,180 | 14.957 | 13.930 | 109,491 | `pre_cleanup_snapshot.json`（含清理任务 Worktree） |
| 清理后快照（含清理任务 Worktree） | 1,471,762,336 | 1.472 | 1.371 | 6,312 | `post_cleanup_snapshot.json`；2 个 Worktree 登记，symlink 0，walk errors 0 |
| 清理后快照扣除 `.worktrees` 后的项目本体参考值 | 1,412,633,025 | 1.413 | 1.316 | — | 供自清理参考；最终值以自清理完成后实测为准 |

- 清理动作实际删除合计：**103,155 文件 / 13,517,745,655 B（13.518 GB / 12.589 GiB）**（Worktree 5,771,212,414 B + 根工作区 7,746,533,241 B）。
- 清理前快照与清理后快照差值：**13,485,540,844 B（13.486 GB / 12.559 GiB）**；差值小于删除动作之和，原因是救援副本（Stage25/runtime 43 文件 32,423,649 B；E 盘残留 22 文件 11,456,755 B）、审计证据与 JSON 保留在任务目录中，且快照时刻不同。不得把快照差值等同于净释放动作量。
- 项目体量从约 14.957 GB 降至约 1.472 GB（清理后快照，含任务 Worktree）；删除动作累计释放约 13.518 GB。

## 2. 清理前顶级目录（前 12，按字节）

| 顶层项 | 字节数 | 文件数 |
|---|---:|---:|
| `.worktrees` | 5,792,316,149 | 42,134 |
| `experiments` | 4,293,615,950 | 29,959 |
| `tools` | 2,046,632,062 | 28,689 |
| `production` | 1,905,074,670 | 2,298 |
| `.git` | 814,233,031 | 1,578 |
| `artifacts` | 103,769,968 | 4,711 |
| `00_Overview` | 1,146,318 | 41 |
| `.workbuddy` | 161,987 | 7 |
| `.playwright-cli` | 63,378 | 12 |
| `references` | 52,856 | 6 |
| `09_Reference_Cases` | 45,278 | 13 |
| `.workbuddy-ai` | 35,676 | 4 |

## 3. 清理后顶级目录（前 14，按字节）

| 顶层项 | 字节数 | 文件数 |
|---|---:|---:|
| `.git` | 808,412,266 | 1,502 |
| `experiments` | 516,816,755 | 4,119 |
| `production` | 73,294,121 | 103 |
| `.worktrees` | 59,129,311 | 270 |
| `artifacts` | 12,334,795 | 175 |
| `00_Overview` | 1,146,318 | 41 |
| `.workbuddy` | 161,987 | 7 |
| `tools` | 113,738 | 21 |
| `.playwright-cli` | 63,378 | 12 |
| `references` | 52,856 | 6 |
| `09_Reference_Cases` | 45,278 | 13 |
| `.workbuddy-ai` | 35,676 | 4 |
| `README.md` | 16,741 | 1 |
| `08_Quality_Control` | 16,539 | 3 |

## 4. 根工作区删除动作分类（48 个动作）

| 分类 | 动作数 | 删除文件数 | 删除字节数 |
|---|---:|---:|---:|
| `runtime_profile_cache` | 2 | 27,660 | 2,012,900,938 |
| `node_modules_junction_link` | 4 | 0 | 0 |
| `node_modules_dependency` | 6 | 26,562 | 853,468,601 |
| `python_bytecode_cache` | 13 | 44 | 826,079 |
| `intermediate_frames` | 15 | 3,440 | 2,953,461,251 |
| `chrome_browser_profile_cache` | 2 | 614 | 45,394,888 |
| `production_intermediate_render` | 1 | 2,195 | 1,831,780,549 |
| `intermediate_plates` | 2 | 721 | 35,533,941 |
| `blender_backup_duplicate_history` | 3 | 3 | 13,166,994 |

- 4 个 `node_modules` junction 仅删除链接本身（0 文件 / 0 B），不删除共享目标（其中共享目标对应真实 `node_modules` 在各自路径按独立动作清理）。
- 删除的 3 个 `.blend1` 均与同路径 Git 历史 blob 相同（`basement_library.blend1`、`TERRAIN01_stage26_library.blend1`、`TERRAIN02_stage27_library.blend1`）。
- 6973 个中间帧/plates/ignored 渲染文件及 3 个 `.blend1` 删除前 SHA-256 记录在 `evidence/deleted_intermediate_files_manifest.json`（6,973 文件 / 4,879,337,623 B）。

## 5. 项目外残留迁移（E:\Temp，非 G 盘）

系统环境变量 `TEMP=TMP=E:\Temp`。项目相关残留先复制到 `experiments/ProjectStorageCleanup01/evidence/external_residual_rescued/E_Temp/` 并逐文件核对 SHA-256，再删除原路径。共迁移 **22 文件 / 11,456,755 B**，全部哈希一致=true；移除路径动作 13 项（含 3 个重复 Remotion 临时目录与 4 个空 Remotion webpack bundle 目录）。E 盘原 `E:\stage25-*`、`E:\stage25-review02-logs`、`E:\Temp\bridge_scene_8892_autosave.blend`、`quit.blend`、`remotion-v4.0.550-assets*`、`tmp.D1TRVY9zZt`、`tmp.hgCuP9yrgc`、`tmp.xXYdx1EliR`、项目空 CodeBuddy 目录均已不存在。

| 原路径 | 字节数 | SHA-256（迁移前） | 迁移后校验 |
|---|---:|---|---|
| `E:/Temp/bridge_scene_8892_autosave.blend` | 1,885,908 | `b3ab0251102a3fa903e21e3d96b8ba42acc0252b108b1745bc10525614e1d287` | 一致 |
| `E:/Temp/quit.blend` | 1,886,992 | `d7738ba97bd197e6c21b4218c0655609a4b27fe1202055805df5189b8a3c1461` | 一致 |
| `E:/Temp/remotion-v4.0.550-assets8a9rhska3e/remotion-assets-dir/638791280798614.mp4` | 2,966,537 | `8cea4534c5716195aa85cba9d3eac120b43d20e69d61f7032c7647777f7d5f73` | 一致 |
| `E:/Temp/tmp.D1TRVY9zZt/err.txt` | 151 | `50b33890c637ebabefa27d5d47e5f3b816287d02771614787577d1466adcf0dc` | 一致 |
| `E:/Temp/tmp.D1TRVY9zZt/out.txt` | 4,741 | `ac8c0a8305c902d36a96d198581ddbf6204d4e38217836a2a4ade4f7f3ced4e3` | 一致 |
| `E:/Temp/tmp.D1TRVY9zZt/noscene.glb` | 51,396 | `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/full_a/field_manifest.json` | 1,334 | `379c5598402b76a821dbae957b9c9bac08e6066c93b18c7546f145aa16fefcff` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/full_a/simulation_result.json` | 129,530 | `909f4ffbb86ff8ad3b5f7279437587954fbbf4332b049fc945f82c3719eb0f93` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/m1_a/field_manifest.json` | 1,334 | `379c5598402b76a821dbae957b9c9bac08e6066c93b18c7546f145aa16fefcff` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/m1_a/simulation_result.json` | 41,378 | `21c07b7484712ad4f28e6c68d67e1c88c9ba855a2e525de67b8603c1022b9746` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/m6_run1.json` | 1,135 | `ef56a2d421146dd4412f30fe73afe07421f95c796e235c86221738a5d56eeea5` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/m6_run2.json` | 1,135 | `ef56a2d421146dd4412f30fe73afe07421f95c796e235c86221738a5d56eeea5` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/viz1.json` | 1,061,254 | `7ce9270cc88ede7c6ff5097f1360bf45b95bfd38a4df950d8624267eda4e8ef0` | 一致 |
| `E:/Temp/tmp.hgCuP9yrgc/viz2.json` | 1,061,254 | `7ce9270cc88ede7c6ff5097f1360bf45b95bfd38a4df950d8624267eda4e8ef0` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/full_a/field_manifest.json` | 1,334 | `379c5598402b76a821dbae957b9c9bac08e6066c93b18c7546f145aa16fefcff` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/full_a/simulation_result.json` | 129,530 | `909f4ffbb86ff8ad3b5f7279437587954fbbf4332b049fc945f82c3719eb0f93` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/m1_a/field_manifest.json` | 1,334 | `379c5598402b76a821dbae957b9c9bac08e6066c93b18c7546f145aa16fefcff` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/m1_a/simulation_result.json` | 41,378 | `21c07b7484712ad4f28e6c68d67e1c88c9ba855a2e525de67b8603c1022b9746` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/m6_run1.json` | 1,135 | `5405c24b98c9a440901d9186cfe726ba42246acf98060bb49974ccff554e4d7b` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/m6_run2.json` | 1,135 | `5405c24b98c9a440901d9186cfe726ba42246acf98060bb49974ccff554e4d7b` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/viz1.json` | 1,093,415 | `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960` | 一致 |
| `E:/Temp/tmp.xXYdx1EliR/viz2.json` | 1,093,415 | `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960` | 一致 |

- 最终项目外扫描：E/C/D/F 根目录与目标目录、用户桌面/下载/文档、TEMP 定向扫描未发现其他本项目工作目录、Worktree、日志、渲染或脚本残留；项目外残留数量：**0**。框架运行时元数据（如空 `E:\Temp\codebuddy-lms89` 运行时目录、当前会话自身临时文件）按策略作为不可配置运行时例外，不属于项目成果。`C:\t131_stage`、`F:\t131_r3_models`、`D:\知识库` 等经名称与内容判断为无关项目/用户文件，未触碰。
