# Stage36 项目容量治理与可清理资产盘点（STORAGE_INVENTORY）

- 任务：`STAGE36-STORAGE-CLEANUP-01`
- 日期：2026-12-22（Asia/Shanghai）
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 项目根：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 当前分支：`audit/stage36-storage-governance-fix-07`
- 开始盘点时远程/本地 HEAD：`0381da33f25302c203fdbc41b4cac79b9f8acd7e`（一致；工作区干净）
- 交付目录：沿用现有存储治理目录下的 `experiments/Stage36StorageGovernanceFix07/storage-cleanup-01/`，未新建 `Stage36StorageCleanup01/`
- 本轮操作边界：**只盘点、只读检查、制定方案；没有删除、移动或覆盖任何既有文件；没有执行 `git gc --prune=now`、`git prune`、`git reflog expire` 或任何对象清理；没有安装/更新依赖、没有运行测试、没有渲染、没有修改生产代码、没有启动 Wave1、没有归档 FIX-07、没有合并 main、没有在 G 盘以外创建文件。**
- 测量口径：以下字节数与文件数为添加本盘点目录两份交付文件之前、2026-12-22 本轮只读实测；容量目标按十进制 3.5 GB = `3,500,000,000 B`、预警线 3.2 GB = `3,200,000,000 B` 计算。两份盘点文件自身预计 `<100 KB`，提交后最终容量在 Git 交付报告中另报。

---

## 1. 真实容量盘点

### 1.1 项目根总览

| 项目 | 实测值 |
|---|---:|
| 项目根总字节 | **3,476,103,467 B**（约 3.476 GB / 3.237 GiB） |
| 项目根文件数 | **61,417** |
| G 盘可用空间 | **26,783,412,224 B**（约 24.95 GiB / 26.78 GB） |
| 距 3.5 GB 硬上限 | 仅余 **23,896,533 B**（约 22.8 MiB） |
| 距 3.2 GB 预警线 | **超出 276,103,467 B**（约 263.3 MiB） |
| `.worktrees` 占比 | 2,030,106,436 B，占项目根 **58.40%** |
| `.git` 占比 | 841,760,862 B，占项目根 **24.22%** |
| 根工作树（非 `.git`/非 `.worktrees`） | 604,236,169 B，占项目根 **17.38%** |

### 1.2 顶层目录容量（全部在 G 盘项目根内）

| 顶层目录/文件 | 字节数 | 文件数 |
|---|---:|---:|
| `.worktrees` | 2,030,106,436 | 50,746 |
| `.git` | 841,760,862 | 6,129 |
| `experiments` | 516,816,755 | 4,119 |
| `production` | 73,294,121 | 103 |
| `artifacts` | 12,334,795 | 175 |
| `00_Overview` | 1,146,318 | 41 |
| `.workbuddy` | 173,577 | 8 |
| `tools` | 113,738 | 21 |
| `.playwright-cli` | 63,378 | 12 |
| `references` | 52,856 | 6 |
| `09_Reference_Cases` | 45,278 | 13 |
| `.workbuddy-ai` | 35,676 | 4 |
| `08_Quality_Control` | 16,539 | 3 |
| `11_Character_Animation_Rigging` | 15,068 | 4 |
| `13_Post_Production_Sound_Design` | 15,057 | 4 |
| `12_Visual_Effects_Simulation` | 14,796 | 4 |
| `01_Animation_Principles` | 10,381 | 2 |
| `02_Cinematography` | 9,712 | 2 |
| `06_Technical_Art` | 8,205 | 2 |
| `04_Lighting_Materials_Rendering` | 7,614 | 2 |
| `07_Motion_Graphics` | 7,362 | 2 |
| `05_Directing_Storytelling` | 6,995 | 2 |
| `03_Visual_Design` | 6,671 | 2 |
| `10_Failure_Cases` | 4,433 | 2 |
| `.runtime` | 3,820 | 1 |
| 根目录文件（`.gitignore`、`README.md`、`*.miora` 等 8 个） | 33,024 | 8 |
| **合计** | **3,476,103,467** | **61,417** |

**判断**：当前超出 3.2 GB 预警线且距 3.5 GB 硬上限只有 22.8 MiB；主要冗余不在正式知识条目或单个正式资产，而在 `.worktrees` 中 20 个 Stage36 历史工作树副本（尤其两个各带约 283 MB `node_modules` 的工作树）。`.git` 虽有历史对象，但本轮禁止清理且不是首选治理对象。

---

## 2. `.worktrees` 逐工作树盘点

### 2.1 统一检查结果

- `.worktrees` 下共 **20 个工作树目录**，全部在 `.git/worktrees` 中注册；无 `locked` 锁文件，无 `prunable` 标记；`Get-CimInstance Win32_Process` 未发现命令行引用该仓库或 `.worktrees` 的运行进程（检查时）。
- **20 个工作树均无未提交修改、无未跟踪的非忽略文件**（`git status --porcelain=v1 --untracked-files=all` 的 Dirty=0）；忽略文件另列。
- 20 个工作树对应分支的 HEAD 与 `git ls-remote --heads origin` **全部逐字匹配**（均已推送 GitHub，`PUSHED`）；本地分支/提交仍在对象库中。
- 当前实际在使用的是 `stage36-storage-governance-fix-07`（本任务活动工作树）；`stage36-storage-governance-fix-08` 最近写入 22:28，本盘点将其列为 B（保留待审核），不在本轮清理。
- 所有工作树目录内含约 82–83 MiB 的 `artifacts` + `experiments` 全量 checkout 副本（除稀疏 checkout 的 fix-05～08），这是多个工作树重复占用空间的主要原因；这些内容都来自已推送提交，不是工作树本地唯一资产。
- 根项目本身也是一个 Git 工作树（`learning/terrain-foundation-10-fix-01`），与 `.worktrees` 下 20 个不同，单独见 §2.4；根工作树有未提交/未跟踪内容，必须保留。

### 2.2 逐工作树表

> 所有工作树无未提交修改（0）；“未跟踪”列只统计**非忽略**未跟踪文件；忽略文件/依赖详情见 §2.3。完整目录内容摘要与分支/HEAD 见 `CLEANUP_CANDIDATES.json`（`git_tree_sha` + `ignored_manifest_digest`）。

| 工作树 | 分支 | HEAD SHA | 大小 (B) | 文件 | 未跟踪 | 忽略文件 | 分类 |
|---|---|---|---:|---:|---:|---:|---|
| `stage36-curriculum-design-01` | `audit/stage36-curriculum-design-01` | `c221d4caa788b3276b1a2cdbfccdbd9a683b87af` | 86,712,653 | 472 | 0 | 0 | A |
| `stage36-curriculum-design-fix-01` | `audit/stage36-curriculum-design-fix-01` | `60376bd317cd1d20df123183452b01f1c711ef32` | 86,758,236 | 474 | 0 | 0 | A |
| `stage36-curriculum-design-fix-02` | `audit/stage36-curriculum-design-fix-02` | `837f48eeeb14ea067d19c23a1f2ac440c5bd5118` | 86,771,124 | 475 | 0 | 0 | A |
| `stage36-curriculum-design-fix-03` | `audit/stage36-curriculum-design-fix-03` | `82a999df8ba3e92dbd67fabb9114770a2eb927a4` | 86,782,183 | 476 | 0 | 0 | A |
| `stage36-curriculum-design-fix-04` | `audit/stage36-curriculum-design-fix-04` | `e0af7c5f2c15a83a1f43bc2e99db781435a0411d` | 86,797,300 | 477 | 0 | 0 | C |
| `stage36-dependency-installation-01` | `audit/stage36-dependency-installation-01` | `d53ea8a509607fd9280450e5d02b03e126282249` | 369,921,789 | 17,807 | 0 | 17,256 | A |
| `stage36-final-readiness-01` | `audit/stage36-final-readiness-01` | `e7c22867855e45a3c2350bdb196e85920110d714` | 86,884,806 | 491 | 0 | 0 | A |
| `stage36-final-readiness-fix-01` | `audit/stage36-final-readiness-fix-01` | `6202bdde5fa4a4036501f319d770f21e861f931f` | 86,899,404 | 492 | 0 | 0 | C |
| `stage36-license-dependency-fix-01` | `audit/stage36-license-dependency-fix-01` | `1c50140e18859b40b95690c40bcbe2b92e66b815` | 86,974,657 | 501 | 0 | 0 | A |
| `stage36-license-dependency-plan-01` | `audit/stage36-license-dependency-plan-01` | `6a41e9903c98ceae470b11786220a32a77a28ca0` | 86,947,982 | 500 | 0 | 0 | A |
| `stage36-pipeline-validation-01` | `audit/stage36-pipeline-validation-01` | `2ac7c296322306a7f76da6579b0fc13f21913a46` | 369,132,030 | 17,716 | 0 | 17,256 | C |
| `stage36-preflight-asset-lock-01` | `audit/stage36-preflight-asset-lock-01` | `7a5b5e3f16cec4856bfb3562ad813d4f60b2454f` | 72,113,790 | 338 | 0 | 0 | A |
| `stage36-storage-governance-fix-01` | `audit/stage36-storage-governance-fix-01` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | 88,691,465 | 692 | 0 | 0 | A |
| `stage36-storage-governance-fix-02` | `audit/stage36-storage-governance-fix-02` | `70580ee9ead13c2f7da364aece86361b2f9d8748` | 94,601,007 | 986 | 0 | 7 | B |
| `stage36-storage-governance-fix-03` | `audit/stage36-storage-governance-fix-03` | `5808bd7f702c98cbeb4c8938125a445f212261c3` | 100,587,088 | 1,693 | 0 | 8 | B |
| `stage36-storage-governance-fix-04` | `audit/stage36-storage-governance-fix-04` | `5140d0d947ee20fd342c4cebabc8418a38cbbe9c` | 108,879,110 | 2,570 | 0 | 0 | A |
| `stage36-storage-governance-fix-05` | `audit/stage36-storage-governance-fix-05` | `21e813652308f143c2679087b0946b1b55a5fbda` | 11,243,868 | 1,086 | 0 | 0 | A |
| `stage36-storage-governance-fix-06` | `audit/stage36-storage-governance-fix-06` | `af2365290611183d6154b302a5792605676ff672` | 10,738,297 | 1,120 | 0 | 0 | A |
| `stage36-storage-governance-fix-07` | `audit/stage36-storage-governance-fix-07` | `0381da33f25302c203fdbc41b4cac79b9f8acd7e` | 11,210,257 | 1,184 | 0 | 0 | C |
| `stage36-storage-governance-fix-08` | `audit/stage36-storage-governance-fix-08` | `24f8f607a38eec853f51122baeff660a2d513980` | 11,459,390 | 1,196 | 0 | 14 | B |
| **合计** | — | — | **2,030,106,436** | **50,746** | **0** | **34,541** | A13 / B3 / C4 |

### 2.3 依赖目录、缓存与可再生文件

| 工作树/位置 | 目录 | 字节 | 文件 | 说明 |
|---|---|---:|---:|---|
| `stage36-dependency-installation-01` | `experiments/Stage36PipelineValidation/src/remotion/node_modules` | 282,625,600 | 17,256 | 忽略；可由 lockfile 重建；lockfile SHA-256 `038fdccdc5d874c60fb6a827136544c492bd769e5e7ecf4fe83c9cecf5ae70b5`（156,631 B） |
| `stage36-pipeline-validation-01` | `experiments/Stage36PipelineValidation/src/remotion/node_modules` | 282,622,163 | 17,256 | 忽略；保留（本工作树为 C）；lockfile SHA-256 `8878fc25089c2df91d457f3b5f591b51cf65fcb46fbd34a8c3b9a03ec94d60d0`（152,462 B） |
| `stage36-storage-governance-fix-02` | 忽略日志（7 个） | 37,636 | 7 | **本地唯一未跟踪证据候选**，不能当普通缓存直接删 |
| `stage36-storage-governance-fix-03` | 忽略日志（8 个） | 1,478 | 8 | 本地唯一未跟踪日志候选；保留待确认 |
| `stage36-storage-governance-fix-08` | 忽略日志（14 个） | 70,677 | 14 | 本地唯一未跟踪日志候选；保留待确认 |
| `stage36-storage-governance-fix-06` / `-08` | `.tasktmp` | 0 | 0 | 目录存在但为空 |
| 其他工作树 | 无 `node_modules` / `.tasktmp` / `.cache` | 0 | 0 | — |

- 两个 `node_modules` 内容摘要不同（忽略清单摘要 `0d2fff53…` vs `57c6c1e1…`，lockfile 哈希也不同），不可简单视为完全相同的重复目录；但两者均非唯一源资产，且 `pipeline-validation-01` 保留一份可用本地运行时。清理 `dependency-installation-01` 前需知悉：删除其 `node_modules` 后如需复跑依赖需重新安装，当前 C4 依赖安装批准仍未闭环。

### 2.4 根项目工作树（不是 `.worktrees` 子目录，必须保留）

- 分支：`learning/terrain-foundation-10-fix-01`；HEAD：`74f77af2eca7b81d2d181afb4d8d58d8c0731647`；与 GitHub 远端一致。
- **未提交 24 个条目，共 234,908 B**：5 个已修改 JSON（`experiments/TerrainFoundation10/outputs/wp01_contract_tests.json`、`wp02_adapter_tests.json`、`wp05/blender_validate_report.json`、`wp05/cross_engine_comparison.json`、`wp07/verification_report.json`）；19 个未跟踪条目（含 `.runtime/bin/Invoke-ProjectIsolatedChild.ps1` 3,820 B、`tools/ScultaFoundation02/...` 证据与 `flange_model.glb` 等、`*.miora` 4 个文件等）。这些未提交内容不在远端，**不得删除、重置或覆盖**。
- 根工作树忽略（不含 `.worktrees`）**245 个文件 / 24,618,378 B**，分类见 §3.4：B（`.blend1` 与已证实重复文件）以及 D（无法确认归属文件）。
- 根工作树已跟踪内容 + 未提交内容（扣除 B/D 忽略子项）约 **579,617,791 B / 4,297 文件**，是全部正式知识条目、历史实验、生产片与证据的主体，按 C 保留。

---

## 3. `.git` 对象数据库检查

| 检查项 | 实测结果 |
|---|---:|
| `.git` 总大小 / 文件数 | 841,760,862 B / 6,129 文件 |
| `.git/objects` | 835,034,472 B / 5,662 文件 |
| pack 数量 | **3** |
| pack 文件大小 | `pack-098b13006fa5e1bb0167d00f1149ecbf0ac2976f.pack` 702,060,212 B；`pack-dd84034a5dd6af722713ea18869d586d4b6b2a6d.pack` 118,856,128 B；`pack-64e0abe56e78b30db02f4f0e858511a7e1857c70.pack` 406,095 B（均为 `.pack` 本体；`.git/objects/pack` 含 `.idx/.rev/mtimes/multi-pack-index` 共 822,013,271 B） |
| `git count-objects -vH` | loose：5,647 个，12.40 MiB；in-pack：11,435 个；size-pack：783.58 MiB；packs：3；prune-packable：0；garbage：0 |
| 对象总数 / 重复 SHA 组 | 17,082 个对象；**重复 SHA 组 0**（`cat-file --batch-all-objects` 按 SHA 分组核验） |
| 对象可达性（只读 `fsck`） | 从所有 ref 可达唯一对象 16,539；非 ref 可达对象 543（`--no-reflogs` fsck 报告 543 条 unreachable）；使用 reflogs 时 fsck 报告 153 条 unreachable/dangling；**不能据此擅自清理** |
| Git LFS | `.git/lfs` 不存在；无 `.gitattributes`；未使用 Git LFS |
| 本地/远端分支 | 本地 145 个、远端 143 个；**143 个逐字匹配** |
| 未推送本地分支 | **2 个 rescue 分支**，各含 1 个远端没有的唯一提交：`rescue/stage25-archive01-test-wt-147962d6` @ `147962d6ec9fe6f97a5e42a59ecae8113a53e1e1`、`rescue/stage25-archive01-test2-wt-d000e845` @ `d000e845435e266e7eb1a228f9cfac1be06d90b7` |
| 未提交/未推送提交 | 根工作树有 24 个未提交条目（未推送）；当前 `audit/stage36-storage-governance-fix-07` 工作区干净且 HEAD 与远端一致（提交本盘点文件前的基线） |
| 本轮 Git 历史操作 | **0**：未执行 gc/prune/reflog expire，未强推，未改写历史，未删除对象 |

**结论**：`.git` 中确认存在可回收“候选”仅来自未引用/悬空对象与 rescue 分支，但其中 2 个 rescue 分支包含本地唯一提交，且用户明确禁止本轮清理对象；因此 `.git` 整体列为 C（必须保留），不提出任何未经独立审核的对象清理动作。即使未来考虑 GC，也必须先处理/归档 rescue 分支并经独立批准。

---

## 4. `experiments / production / artifacts` 大文件与重复资产

### 4.1 扫描范围与总体结果

- 扫描三个目录共 **4,397 个文件 / 602,445,671 B**（与顶层容量 `516,816,755 + 73,294,121 + 12,334,795 = 602,445,671 B` 一致）。
- `>=1 MB` 大型文件：**102 个**。
- 全部文件已按内容计算 SHA-256（不仅按文件名或大小）用于重复验证。
- 文件数/容量基本由正式交付资产、唯一证据和源工程构成：`.blend/.blend1/.glb/.png/.jpg/.mp4/.mov/.json/.wav` 等；未发现 `node_modules` 或 `.cache` 目录位于这三个根目录内。

### 4.2 大型文件扩展统计（`>=1 MB`）

| 扩展名 | 数量 | 字节数 | 约 MiB |
|---|---:|---:|---:|
| `.blend` | 22 | 68,345,859 | 65.18 |
| `.mp4` | 16 | 62,961,656 | 60.04 |
| `.png` | 40 | 56,791,787 | 54.16 |
| `.json` | 12 | 24,655,735 | 23.51 |
| `.blend1` | 5（全部 7 个中 5 个 >=1MB） | 15,260,263 | 14.55 |
| `.wav` | 1 | 14,400,044 | 13.73 |
| `.js` | 4 | 5,064,409 | 4.83 |
| `.glb` | 2 | 2,800,144 | 2.67 |

### 4.3 大型文件分类（按当前分支跟踪状态与用途）

| 文件（项目内相对路径） | 字节 | 分类与理由 |
|---|---:|---|
| `production/TheLastSignal/03_Post/THE_LAST_SIGNAL.mp4` | 28,350,878 | **C 正式成片/唯一证据**（当前分支跟踪；不可因体积删除） |
| `production/TheLastSignal/02_Render/audio/soundtrack.wav` | 14,400,044 | **C 原创音频源/证据** |
| `experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend` | 12,645,437 | **C 桥梁正式源工程/唯一证据** |
| `experiments/ArchitectureFoundation05/assets/foundation_library.blend` | 7,777,289 | **C 正式源工程** |
| `experiments/ArchitectureFoundation06/assets/basement_library.blend` | 7,493,059 | **C 正式源工程** |
| `experiments/TerrainFoundation10/outputs/wp06/stage35_lesson_full_45s.mp4` | 6,189,090 | **C Stage35 成片证据** |
| `experiments/TerrainFoundation10/outputs/wp06/stage35_lesson_full.mp4` | 5,507,250 | **C Stage35 成片证据** |
| `experiments/TerrainFoundation02/assets/stage27_assets.json` | 5,259,413 | **C 阶段数据契约/唯一资产** |
| `experiments/BridgeFoundation01/assets/stage25_model_dump.json` | 5,085,064 | **C 桥梁源数据导出/只读依据** |
| `experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend` 与 `.blend1` | 各 4,898,251 | `.blend` 为 **C**；`.blend1` 为未跟踪忽略备份，列入 **B-FILE-01**（与 `.blend` SHA 不同，暂不删除） |
| `experiments/MechanicalSceneTransferValidation01/blend/MechanicalSceneTransferValidation01.blend` 与 `.blend1` | 各 4,234,854 | `.blend` 为 **C**；`.blend1` 为 **B-FILE-01** |
| `experiments/MechanicalSceneAutoAssembly01/blend/MechanicalSceneAutoAssembly01.blend` 与 `.blend1` | 各 3,971,629 | `.blend` 为 **C**；`.blend1` 为 **B-FILE-01** |
| 其余 `.blend/.glb/.mp4/.png/.json/.wav` | — | 逐项归入 **C**（正式资产/唯一证据）或 **B/D**（仅未跟踪忽略备份/副本见 §4.4、§4.5） |

> 完整 `>=1 MB` 文件清单、SHA-256 与逐项分类见 `CLEANUP_CANDIDATES.json` 的 `duplicate_asset_findings` 与 §3/§4 汇总；除 7 个 `.blend1` 和 63 个已证实重复的未跟踪忽略文件外，未见可安全删除的跟踪大型文件。

### 4.4 SHA-256 重复文件核验

- `>=1024 B` 重复组：**127 组**，冗余副本占用 **21,086,238 B**（约 20.1 MiB）；其中 `>=1 MB` 组 2 组（冗余 3,882,353 B），`>=100 KB` 组 29 组（冗余 14,567,837 B）。
- 代表性重复组（全部经 SHA-256 确认）：

| 单文件大小 | 份数 | 冗余字节 | SHA-256 | 路径/性质 |
|---:|---:|---:|---|---|
| 1,326,016 | 3 | 2,652,032 | `c6eacae1ec5fd832160227ca7441311c8b30dee0419af87954fb9df6d105bf1f` | TerrainFoundation08/09/10 `three.module.js` 自包含副本，均跟踪 → **C（不建议清理）** |
| 669,891 | 3 | 1,339,782 | `13767d37502d7b7b72296eac9bc699d083743de85b7ba17557f6842fe789b857` | HyperFrames/Mechanical3D `three.min.js`，跟踪 → **C** |
| 669,884 | 3 | 1,339,768 | `170c6789f43217c96b3170f4b42fafe135de7f7cd48497a4218f9757ee1d49fa` | 未跟踪忽略 `three.min.js` 副本 → **B-FILE-02（合并计入 63 文件重复组）** |
| 1,230,321 | 2 | 1,230,321 | `67d64691dc0733361d4ce5a522e8abdf6d54728c3056303146825128e808efd0` | THE LAST SIGNAL determinism `a/b` 同帧，故意保留的确定性证据 → **C** |
| 1,041,344 | 2 | 1,041,344 | `16125e6c448b7593ae54d7ddeb199637eb3ff1eb5cae16d96a611ef4a767c419` | 同片 determinism 证据 → **C** |
| 871,249 | 2 | 871,249 | `3fb0a2899004ca0aeaff1b4d91bd34b264d96006f6b463da420edf76811e27ae` | 同片 determinism 证据 → **C** |
| 812,089 | 2 | 812,089 | `6cc16fcdc4da309049fc5dc3ac9c95454956eaa6cb5a66b2225922c55e57d4ae` | Stage35 Cycles 静帧与 Remotion public 副本，跟踪 → **C** |
| 682,894 | 2 | 682,894 | `b6b509135233cc7e4e7afdc08f62d8e9f091e8725a5f19eb055367dca25309cf` | ArchitectureFoundation07 关键帧/视频帧副本，跟踪 → **C** |
| 196,022 | 3 | 392,044 | `3273b6099462e392b801ff694e32fddb32326d1afbab6d5b46fbfee8cf54c40b` | geneva 数据 JS 副本（部分跟踪/部分未跟踪忽略）→ **C/B 区分** |

> 说明：上表为本轮重复组中的代表性组（均经实测 SHA-256 核验）；其余重复组聚合统计已在上文给出，未在 Markdown 中逐一展开，`CLEANUP_CANDIDATES.json` 的 `duplicate_asset_findings.examples` 亦仅列代表性组。本报告采用保守策略：**跟踪的重复文件一律不因重复而删除**，因为多个实验目录强调自包含，删除可能破坏历史证据/测试路径。

### 4.5 缓存、临时与备份文件

- 在 `experiments/production/artifacts` 中按扩展名/命名筛出的临时/日志类文件共 **226 个 / 17,866,285 B**：
  - `.blend1`：**7 个 / 16,525,794 B**，全部未跟踪且被 `.gitignore` 忽略；逐一与同目录 `.blend` 计算 SHA-256，**全部与当前 `.blend` 不同**（不能证明可再生，可能是上一版状态）；列入 **B-FILE-01**，本轮不删。
  - `.log`：**219 个 / 1,340,491 B**，多为实验运行记录；不按缓存删除，归 C（保留）或随所在工作树保留。
  - 未发现 `.tmp`、`.cache`、`node_modules` 或 `__pycache__` 位于这三个目录。
- 根工作树忽略的未跟踪文件（不含 `.worktrees`）：**245 个 / 24,618,378 B**：
  - `.blend1`：7 文件 / 16,525,794 B → **B-FILE-01**
  - 已证实与跟踪文件或彼此重复的忽略副本：63 文件 / 4,492,640 B → **B-FILE-02**（清单摘要 `288bce6a…`）
  - 其余无法确认归属/必要性的忽略文件：175 文件 / 3,599,944 B → **D-FILE-01**（清单摘要 `284c935d…`），**禁止删除**
  - 含 `.playwright-cli`、`.workbuddy*` 记忆文件、`tools/Sculta...` 环境配置与日志等；均未纳入删除建议。

---

## 5. 清理候选分类与方案

> 完整逐项字段（项目内相对路径、实际大小、文件数量、SHA-256/目录摘要、分支或工作树、是否已推送、是否有其他副本、删除风险、建议、预计释放空间）见同目录 `CLEANUP_CANDIDATES.json`。以下为汇总和方案。

### 5.1 分类总容量（互斥划分，合计 = 项目根实测值）

| 分类 | 对象数 | 字节数 | 文件数 | 预计可释放字节 | 说明 |
|---|---:|---:|---:|---:|---|
| **A 可安全删除（需下一轮批准，本轮不删）** | 13 | 1,269,419,960 | 27,002 | 1,269,419,960 | 12 个干净/已推送/无唯一忽略内容的旧工作树 + 1 个依赖安装历史工作树（保留 pipeline-validation 运行时） |
| **B 可再生/需先确认（暂不删除）** | 5 | 227,665,919 | 3,945 | 227,665,919 | 3 个含本地唯一忽略日志的工作树 + `.blend1` 备份组 + 未跟踪忽略重复文件组 |
| **C 必须保留** | 6 | 1,975,417,644 | 30,295 | 0 | 4 个关键工作树（最终课程/最终就绪/管线验证/当前任务）、根工作树基线、`.git` |
| **D 无法确认归属（禁止删除）** | 2 | 3,599,944 | 175 | 0 | 175 个未知忽略未跟踪文件 + 2 个本地独有 rescue 分支引用（0 字节） |
| **合计** | **26** | **3,476,103,467** | **61,417** | — | 与项目根实测完全一致 |

### 5.2 A 类：可安全删除（下一轮需明确批准）

| ID | 路径（项目内相对） | 字节 | 文件 | 分支 HEAD 已推送 | 摘要 / 关键依据 | 建议 |
|---|---|---:|---:|---|---|---|
| A-WT-01 | `.worktrees/stage36-dependency-installation-01` | 369,921,789 | 17,807 | 是（`d53ea8a5…`） | tree `18a1f74d…`；仅忽略 `node_modules` 282,625,600 B/17,256 文件，可重建，且 pipeline-validation 保留本地运行时 | 批准后移除工作树；保留分支；以后重装依赖需 C4 批准 |
| A-WT-02 | `.worktrees/stage36-storage-governance-fix-04` | 108,879,110 | 2,570 | 是（`5140d0d9…`） | tree `0a53ebe1…`；无忽略文件 | 批准后移除本地工作树 |
| A-WT-03 | `.worktrees/stage36-storage-governance-fix-01` | 88,691,465 | 692 | 是（`72ff78b5…`） | tree `79a2f2cf…`；无忽略文件 | 批准后移除本地工作树 |
| A-WT-04 | `.worktrees/stage36-curriculum-design-01` | 86,712,653 | 472 | 是（`c221d4ca…`） | tree `d28c9930…`；被 fix-04 取代 | 批准后移除本地工作树 |
| A-WT-05 | `.worktrees/stage36-curriculum-design-fix-01` | 86,758,236 | 474 | 是（`60376bd3…`） | tree `67750724…`；被 fix-04 取代 | 批准后移除本地工作树 |
| A-WT-06 | `.worktrees/stage36-curriculum-design-fix-02` | 86,771,124 | 475 | 是（`837f48ee…`） | tree `9bc02703…`；被 fix-04 取代 | 批准后移除本地工作树 |
| A-WT-07 | `.worktrees/stage36-curriculum-design-fix-03` | 86,782,183 | 476 | 是（`82a999df…`） | tree `64fe6c2d…`；被 fix-04 取代 | 批准后移除本地工作树 |
| A-WT-08 | `.worktrees/stage36-final-readiness-01` | 86,884,806 | 491 | 是（`e7c22867…`） | tree `6ff5106c…`；被 fix-01 取代 | 批准后移除本地工作树 |
| A-WT-09 | `.worktrees/stage36-license-dependency-plan-01` | 86,947,982 | 500 | 是（`6a41e990…`） | tree `6881e825…`；无忽略文件 | 批准后移除本地工作树 |
| A-WT-10 | `.worktrees/stage36-license-dependency-fix-01` | 86,974,657 | 501 | 是（`1c50140e…`） | tree `b7f42f8e…`；无忽略文件 | 批准后移除本地工作树 |
| A-WT-11 | `.worktrees/stage36-preflight-asset-lock-01` | 72,113,790 | 338 | 是（`7a5b5e3f…`） | tree `371023d6…`；无忽略文件 | 批准后移除本地工作树 |
| A-WT-12 | `.worktrees/stage36-storage-governance-fix-05` | 11,243,868 | 1,086 | 是（`21e81365…`） | tree `e6a44f02…`；无忽略文件 | 批准后移除本地工作树 |
| A-WT-13 | `.worktrees/stage36-storage-governance-fix-06` | 10,738,297 | 1,120 | 是（`af236529…`） | tree `4eead316…`；无忽略文件，`.tasktmp` 为空 | 批准后移除本地工作树 |
| **A 合计** | — | **1,269,419,960** | **27,002** | — | — | — |

**A 类安全依据（逐项已核实）**：对应分支 HEAD 与 GitHub 远端完全一致；无未提交修改；无非忽略未跟踪文件；无锁、无活动进程引用；无本地唯一忽略资产/证据（A-WT-01 的忽略项仅可再生 `node_modules` 且另有保留运行时）；删除工作树不会删除分支、远端提交或 Git 对象；保留分支即可重建。**本轮不执行删除。**

### 5.3 B 类：可再生/需先确认（暂不删除）

| ID | 路径（项目内相对） | 字节 | 文件 | 主要内容 | 为何暂不删 / 建议 |
|---|---|---:|---:|---|---|
| B-WT-01 | `.worktrees/stage36-storage-governance-fix-02` | 94,601,007 | 986 | 7 个忽略日志 37,636 B | 日志未入 Git（远端无）；先确认是否归档/留证，再决定工作树去留 |
| B-WT-02 | `.worktrees/stage36-storage-governance-fix-03` | 100,587,088 | 1,693 | 8 个忽略日志 1,478 B | 同上；先留证/确认 |
| B-WT-03 | `.worktrees/stage36-storage-governance-fix-08` | 11,459,390 | 1,196 | 14 个忽略 run logs 70,677 B | 最新治理分支、最近使用；先保留到独立审核/日志处置 |
| B-FILE-01 | 7 个 `*.blend1`（逐一路径见 JSON） | 16,525,794 | 7 | Blender 备份；SHA 均与当前 `.blend` 不同 | 不能证明可再生，可能含旧版唯一状态；先核对/保留 |
| B-FILE-02 | 63 个忽略未跟踪重复文件（见 JSON 代表路径与摘要） | 4,492,640 | 63 | 重复 vendor/scene/QA 副本 | 内容已 SHA-256 证实重复，但可能被历史实验引用；确认后再决定 |
| **B 合计** | — | **227,665,919** | **3,945** | — | — |

### 5.4 C 类：必须保留

| ID | 路径（项目内相对） | 字节 | 文件 | 保留理由 |
|---|---|---:|---:|---|
| C-WT-01 | `.worktrees/stage36-curriculum-design-fix-04` | 86,797,300 | 477 | Stage36 最终课程设计审核基线（C1 MET），Wave1 规划只读参考 |
| C-WT-02 | `.worktrees/stage36-final-readiness-fix-01` | 86,899,404 | 492 | 最终就绪/授权清单证据（C1–C6、用户决定事项） |
| C-WT-03 | `.worktrees/stage36-pipeline-validation-01` | 369,132,030 | 17,716 | 端到端管线验证基线；保留唯一本地 Remotion/Three.js `node_modules`（C4 未批准重装） |
| C-WT-04 | `.worktrees/stage36-storage-governance-fix-07` | 11,210,257 | 1,184 | 当前任务活动工作树，正在写入本盘点文件 |
| C-ROOT-01 | `.`（根工作树基线，不含 `.git/.worktrees`，扣除 B/D 忽略文件） | 579,617,791 | 4,297 | 全部跟踪知识库/实验/资产 + 24 个未提交条目（234,908 B，含 `.runtime` 原始启动器、Sculta 输出、`.miora`、Terrain JSON 修改）；不得删除/重置 |
| C-GIT-01 | `.git` | 841,760,862 | 6,129 | 全部 Git 历史与对象库；本轮禁止清理对象/改写历史；含 2 个本地唯一 rescue 分支引用 |
| **C 合计** | — | **1,975,417,644** | **30,295** | — |

### 5.5 D 类：无法确认归属（禁止删除）

| ID | 路径范围（项目内相对） | 字节 | 文件 | 摘要 | 建议 |
|---|---|---:|---:|---|---|
| D-FILE-01 | 根工作树忽略未跟踪文件（`experiments/**`、`.playwright-cli/**`、`.workbuddy*/**`、`tools/ScultaFoundation01/.sculta-env/**`、`tools/ScultaFoundation02/...`） | 3,599,944 | 175 | `284c935d8c5e3c716f3ce4ae947e4d2e71bd7a7055647017b708c530dfb512b1` | 无法确认归属/必要性；禁止删除 |
| D-GIT-01 | `refs/heads/rescue/stage25-archive01-test-wt-147962d6` 与 `rescue/stage25-archive01-test2-wt-d000e845` | 0 | 0 | 各 1 个远端没有的唯一提交 | 本地独有；禁止删除/改写，保留待独立审核 |

---

## 6. 存储预算与清理后预估

### 6.1 预算汇总（十进制字节）

| 指标 | 字节数 | 说明 |
|---|---:|---|
| 当前项目根真实容量 | **3,476,103,467** | 61,417 文件；已超出 3.2 GB 预警线 276,103,467 B |
| 顶层 `.worktrees` | 2,030,106,436 | 20 个工作树；A/B/C 合计精确相等 |
| 顶层 `.git` | 841,760,862 | C，不清理 |
| 顶层 `experiments` | 516,816,755 | 含正式资产、证据、B/D 忽略文件；整体 C 基线 |
| 顶层 `production` | 73,294,121 | 正式生产片与证据；C |
| 顶层 `artifacts` | 12,334,795 | TC-001 最小验证资产；C |
| 其他顶层目录与根文件 | 1,790,498 | C |
| **A 类可安全释放** | **1,269,419,960** | 13 个旧工作树（需下一轮批准，本轮 0 删除） |
| **B 类暂缓候选** | **227,665,919** | 3 个工作树 + `.blend1` + 忽略重复文件；需先留证/确认 |
| **D 类禁止删除** | **3,599,944** | 175 个未知忽略文件（rescue 分支 0 文件字节） |
| 候选对象总容量（A+B+D） | 1,500,685,823 | 不代表全部可删；本轮仅 A 建议进入下一轮批准范围 |
| 按建议清理 A 后预计容量 | **2,206,683,507** | 34,415 文件（34,417 为 C + B+D 文件数；不含本盘点文件） |
| 清理 A 后距 3.2 GB 预警线余量 | 993,316,493 | 低于 3.2 GB |
| 清理 A 后距 3.5 GB 硬上限余量 | 1,293,316,493 | 远高于 0.3 GB |
| Wave1 预计新增峰值 | 275,000,000 | 依据 Stage36 Wave1 规划：长期 83–195 MB + 临时峰值约 78 MB |
| **清理 A + Wave1 峰值预计** | **2,481,683,507** | 仍低于 3.2 GB；距 3.5 GB 余量 1,018,316,493 B |
| 是否满足 ≥0.3 GB 安全峰值空间 | **是（仅按 A 清理后）** | 清理后额外余量 993,316,493 B > 300,000,000 B；叠加 Wave1 峰值后距硬上限 1,018,316,493 B |

**最小必要子集（若不想一次移除全部 13 个 A 工作树）**：移除 `stage36-dependency-installation-01`（369,921,789 B）+ `stage36-curriculum-design-01`（86,712,653 B）+ `stage36-curriculum-design-fix-01`（86,758,236 B）+ `stage36-final-readiness-01`（86,884,806 B）合计 **630,277,484 B**，项目根降至 **2,845,825,983 B**；叠加 Wave1 峰值 275,000,000 B 为 **3,120,825,983 B**，仍低于 3.2 GB（余 79,174,017 B）且距 3.5 GB 硬上限 379,174,017 B（>0.3 GB）。建议优先按 A 全量清理以获得更充足余量，但最终由 ChatGPT 独立审核与用户批准决定。

### 6.2 清理执行前置条件（下一轮，不在本轮执行）

1. 本轮**没有删除授权**；必须先等待 ChatGPT 独立审核 `CLEANUP_CANDIDATES.json` 与 `STORAGE_INVENTORY.md`，并由用户明确批准具体路径/批次。
2. 执行前再次核对：`git -C <worktree> status --porcelain --untracked-files=all --ignored` 应为干净且无未知新增文件；HEAD 与远端匹配；无锁/无进程占用；记录删除前文件数、字节数、Manifest、Git 分支 SHA。
3. A 类工作树应使用 `git worktree remove --force` 或经验证的 `git worktree remove`（不删除分支、不删除远端、不 prune 对象），先移除确认无未跟踪/忽略唯一证据的工作树；若任一工作树出现新文件或变更则立即停止并报告。
4. B 类必须先决定忽略日志与 `.blend1`/重复文件的留证方式；未获单独确认不得删除；D 类与 C 类禁止删除。
5. 清理期间及之后严禁把文件移动到其他磁盘；清理后重新测量项目根容量、G 盘可用空间、顶层目录和 `git status`，并确认历史归档、正式源工程、证据与当前分支未受影响。
6. 清理 A 后仍需保持项目根在 3.2 GB 以下并为 Wave1 留出至少 0.3 GB 安全峰值空间；若后续产生新的工作树，需遵守同样的回收/清理门禁，避免再次累积。

---

## 7. 本轮结论与停止点

- 项目根当前 **3,476,103,467 B / 61,417 文件**，超出 3.2 GB 预警线并接近 3.5 GB 硬上限；主要可回收空间来自 **`.worktrees` 中 13 个可安全清理的旧工作树（1,269,419,960 B）**，其次为 B 类待确认的 3 个含本地忽略日志工作树、`.blend1` 与未跟踪重复文件（合计 227,665,919 B）。
- 已完整核验 20 个工作树的 branch/HEAD/未提交/未跟踪/忽略/依赖/大小，全部 branch 已推送且无未提交修改；3 个工作树存在未入 Git 的唯一忽略日志，已降级为 B 暂不清理；当前活动工作树、最终课程/最终就绪/管线验证基线、根工作树全部列为 C 保留。
- 已核验 `.git` 对象库、3 个 pack、0 个重复 SHA 组、无 Git LFS、2 个本地 rescue 分支各含 1 个未推送唯一提交；未执行任何 GC/prune/历史改写。
- 已对 `experiments/production/artifacts` 4,397 个文件（602,445,671 B）做 SHA-256 重复核验；跟踪的重复文件均为正式/实验自包含证据，不因重复直接删除；7 个 `.blend1` 与 63 个忽略重复文件列为 B，175 个未知忽略文件列为 D。
- 本轮**只创建并提交两份盘点文件**，没有删除、移动或覆盖任何既有项目文件，没有在其他盘创建文件，没有运行测试/渲染/依赖安装；完成后立即停止，等待独立审核与下一轮明确删除授权。