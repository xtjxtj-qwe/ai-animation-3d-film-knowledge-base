# STORAGE_AUDIT — 项目存储空间审计（清理前基线）

- 任务：`TASK-PROJECT-STORAGE-CLEANUP-01`
- 项目根目录：`G:/mywork/AI/Project/AI代码动画与3D影视制作知识库`
- 机器可读结果：`STORAGE_AUDIT.json`（本报告的权威数值来源）
- 审计时点：清理前初始扫描；`generated_at_utc = 2026-12-20T06:35:44.009Z`
- 说明：本报告摘录初始审计结果，用于记录清理前真实基线；清理动作与清理后数值见 `STORAGE_BEFORE_AFTER.md`、`CLEANUP_ACTIONS.json`。数值均为实际文件系统遍历统计，非按文件数量估算。

## 1. 总量

| 口径 | 字节数 | 十进制 GB | GiB | 文件数 | 说明 |
|---|---:|---:|---:|---:|---|
| 初始审计扫描（已包含所有 13 个既有 Worktree） | 14,948,608,809 | 14.949 | 13.922 | 109,483 | 清理前初始审计 |
| 初始任务基线（创建清理任务 Worktree 前） | 14,936,176,315 | 14.936 | 13.910 | 109,265 | 见 JSON 字段 `pre_task_baseline_measured_before_creating_cleanup_worktree` |
| 清理前快照（创建清理任务 Worktree 并写入审计脚本/JSON 后） | 14,957,303,180 | 14.957 | 13.930 | 109,491 | `evidence/pre_cleanup_snapshot.json`；14 个 Worktree |

- 审计时既有 Worktree 数：14（根工作区 + 12 个历史任务 Worktree + 新建的清理任务 Worktree = 14）。
- 扫描 symlink 数：4；扫描文件数：109,483；walk errors：0。

## 2. 顶级目录（初始审计，按字节数）

| 路径/名称 | 类型 | 字节数 | 文件数 |
|---|---|---:|---:|
| `.worktrees` | directory | 5,783,621,778 | 42,126 |
| `experiments` | directory | 4,293,615,950 | 29,959 |
| `tools` | directory | 2,046,632,062 | 28,689 |
| `production` | directory | 1,905,074,670 | 2,298 |
| `.git` | directory | 814,233,031 | 1,578 |
| `artifacts` | directory | 103,769,968 | 4,711 |
| `00_Overview` | directory | 1,146,318 | 41 |
| `.workbuddy` | directory | 161,987 | 7 |
| `.playwright-cli` | directory | 63,378 | 12 |
| `references` | directory | 52,856 | 6 |
| `09_Reference_Cases` | directory | 45,278 | 13 |
| `.workbuddy-ai` | directory | 35,676 | 4 |
| `README.md` | file | 16,741 | 1 |
| `08_Quality_Control` | directory | 16,539 | 3 |
| `11_Character_Animation_Rigging` | directory | 15,068 | 4 |
| `13_Post_Production_Sound_Design` | directory | 15,057 | 4 |
| `12_Visual_Effects_Simulation` | directory | 14,796 | 4 |
| `01_Animation_Principles` | directory | 10,381 | 2 |
| `02_Cinematography` | directory | 9,712 | 2 |
| `06_Technical_Art` | directory | 8,205 | 2 |
| `04_Lighting_Materials_Rendering` | directory | 7,614 | 2 |
| `.gitignore` | file | 7,459 | 1 |
| `07_Motion_Graphics` | directory | 7,362 | 2 |
| `05_Directing_Storytelling` | directory | 6,995 | 2 |
| `03_Visual_Design` | directory | 6,671 | 2 |
| `AI 代码动画与 3D 影视制作知识库.md` | file | 4,987 | 1 |
| `10_Failure_Cases` | directory | 4,433 | 2 |
| `开始第九阶段任务.miora` | file | 1,978 | 1 |
| `修复双扇门铰链与内外开启方向.miora` | file | 748 | 1 |
| `TASK 状态查询讨论.miora` | file | 516 | 1 |
| `第八阶段任务书.miora` | file | 343 | 1 |
| `建立AI动画制作知识库.miora` | file | 252 | 1 |

## 3. 清理前主要占用（实测）

- `.worktrees`：约 5.78 GB（13 个既有 Worktree 中 9 个 Stage25 + 3 个 Stage24 为完整仓库副本，另有清理任务 Worktree）。
- `experiments`：约 4.29 GB，其中大量为 `node_modules`、Remotion webpack 缓存、中间帧序列、`__pycache__`、旧渲染/plates。
- `tools`：约 2.05 GB，其中 `tools/DoubaoWorkFoundation02/.local` 运行/浏览器 profile 约 1.54 GB。
- `production`：约 1.91 GB，其中 `production/TheLastSignal/02_Render/frames` 约 1.72 GB 为已由最终 MP4/正式 QC 资产覆盖的中间帧。
- `.git`：约 0.81 GB（只做诊断，未清理、未重写历史）。
- 缓存专项统计：
  - Runtime profile / local state：2 目录，2,012,900,938 B（2.013 GB / 1.875 GiB），27,660 文件。
  - `node_modules`：6 目录，853,468,601 B（0.853 GB / 0.795 GiB），26,562 文件。
  - Python 缓存：13 目录，826,079 B（0.001 GB / 0.001 GiB），44 文件。
- 超过 100MB 文件、超过 500MB 目录、重复文件摘要见 `LARGE_FILE_DUPLICATE_REPORT.md`。
- Git 对象库诊断见 `LARGE_FILE_DUPLICATE_REPORT.md` 与 `GIT_AND_ARCHIVE_PROTECTION.md`；WP-05 仅诊断，未删除任何 Git 历史或对象。
