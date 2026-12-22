# FIX-07-STORAGE-CHECK-01 存储合规补充核验报告

## 1. 核验对象与范围

- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`audit/stage36-storage-governance-fix-07`
- 原核验时 HEAD：`542c11e9ce4fabbc9fa331fbe838568a7829dd09`（CHECK-01 提交后 HEAD 为 `cdb76c79afb0a73e9c0dc90f41b632e16a7c2b0a`；CHECK-02 修正基于该提交）
- 基线：`af2365290611183d6154b302a5792605676ff672`
- 工作目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-07`
- 交付目录：`experiments/Stage36StorageGovernanceFix07`
- 核验报告目录：`experiments/Stage36StorageGovernanceFix07/storage-check-01/`
- 核验时间：主只读核验 `2026-12-22T14:51:37Z`；补充只读核验 `2026-12-22T14:52:33Z`（UTC）
- 核验方式：只读文件系统元数据/内容/哈希检查、`git status`/`git rev-parse`、按命令行筛选进程；未重跑测试、未执行渲染、未重装依赖、未修改任何生产代码。
- 新产物只写入 G 盘上述 `storage-check-01/` 目录；未使用 `%TEMP%`/`%TMP%` 或其他盘目录作为输出位置。

## 2. CHECK-01：已知外盘文件 `E:\Temp\gov_run.log`

| 项目 | 核验结果 |
|---|---|
| 检查路径 | `E:\Temp\gov_run.log` |
| 检查时间 | `2026-12-22T14:51:37Z` |
| 是否存在 | **不存在** |
| 文件大小 / 修改时间 / SHA-256 | 不适用（文件不存在，未重新创建） |
| 是否属于 FIX-07 | 无现存对象可归属；结合 FIX-07 `STORAGE_CAPACITY_REPORT.md` 历史记录，该路径是 FIX-07 执行 Governance 时曾短暂产生的日志路径，FIX-07 阶段已披露并删除 |
| 同名副本/相关残留 | G 盘项目根递归搜索 `*gov_run*`：0 个；FIX-07 交付目录递归搜索：0 个；目标外盘临时/日志/缓存目录名称与内容匹配：0 个 |
| 处理结果 | 不重新创建、不转移；原路径保持不存在 |

未发生任何文件转移，原路径与新路径清单为空（见 `EXTERNAL_FILE_INVENTORY.json`）。

## 3. CHECK-02：本次任务相关的其他外盘残留

### 3.1 定向检查范围

重点检查了 B/C/D/E/F 盘根目录及临时/日志/缓存相关目录，没有对整台电脑做无边界清理或删除：

| 检查根 | 状态 | 文件数 / 字节数 | FIX-07 相关名称/路径匹配 |
|---|---|---:|---:|
| `E:\Temp` | 存在 | 869 / 332,263,459 | 0 |
| `E:\Logs`、`E:\Cache` | 不存在 | - | - |
| `D:\Temp` | 存在 | 1 / 291 | 0 |
| `D:\Logs`、`D:\Cache` | 不存在 | - | - |
| `F:\Temp`、`F:\Logs`、`F:\Cache` | 不存在 | - | - |
| `B:\Temp`、`B:\Logs`、`B:\Cache` | 不存在 | - | - |
| `C:\Temp` | 存在 | 77 / 7,798,512 | 0 |
| `C:\Logs`、`C:\Cache` | 不存在 | - | - |
| `C:\Windows\Temp` | 存在 | 0 | 0 |
| `C:\Users\lms89\AppData\Local\Temp` | 存在 | 0 | 0（目录当前为空文件集合） |
| `C:\Users\lms89\Temp` | 不存在 | - | - |
| `B:\`、`C:\`、`D:\`、`E:\`、`F:\` 根目录顶层 | B 盘不存在，其余存在 | - | 0 |

匹配模式覆盖：`gov_run`、`fix-07`/`fix07`、`stage36-storage-governance`、`Stage36StorageGovernanceFix07`、`storage-governance-fix-07`。

### 3.2 FIX-07 执行时间窗检查

- 按 FIX-07 报告与事件时间，对 `E:\Temp` 递归检查 UTC 时间窗 `2026-12-21T23:30:00Z` 至 `2026-12-22T02:00:00Z`：匹配条目数 **0**。
- 对 `E:\Temp`、`C:\Temp`、`D:\Temp`、`C:\Windows\Temp` 中小于 2MB 的文本/日志/JSON 文件做内容扫描（模式：`gov_run.log`、`Stage36StorageGovernanceFix07`、`storage-governance-fix-07`）：`E:\Temp` 扫描 22 个文本文件，命中 0；其他根文本文件数为 0，命中 0。
- `Get-CimInstance Win32_Process` 按命令行筛选 `storage-governance-fix-07`、`storage-governance-fix-08`、`gov_run.log`、`Stage36StorageGovernanceFix07`：相关进程数 **0**。

### 3.3 区分：项目文件 / 系统文件 / 其他文件

- 未发现任何可归属于 FIX-07 的外盘项目文件、目录、日志、缓存或测试输出。
- `E:\Temp` 中存在通用 GUID `.tmp` 文件、`agent_infra_*.mdat` 文件及长时临时文件（例如 `agent_infra_shell_cf3fcd02-1e84-4e30-a8ba-e14abbdb99a3.mdat`、`80e8a6ac-dbce-4927-a14a-995affa8026e.tmp`、`81689b51-e059-4c29-9f5a-34493bc69248.tmp` 等），名称和内容未见 FIX-07 匹配模式，但无法确认创建者或归属进程，`belongs_to_fix07` 记为 `unknown`；属于无法确认归属或无法安全处理的外盘遗留/运行时条目，**未删除、未移动**，列入例外清单。
- 在本次只读核验期间（`14:50Z` 之后），`E:\Temp` 观察到宿主/Agent 运行时新产生的条目，例如：
  - `E:\Temp\80e8a6ac-dbce-4927-a14a-995affa8026e.tmp`（0 B，创建 `2026-12-22T14:52:08Z`）
  - `E:\Temp\agent_infra_shell_cf3fcd02-1e84-4e30-a8ba-e14abbdb99a3.mdat`（0 B，创建 `2026-12-22T14:52:09Z`）
  - `E:\Temp\agent_infra_shell_ac0f8edf-45d6-4e0b-8473-6f1c6fddb07f.mdat`（0 B，创建 `2026-12-22T14:52:32Z`）
  - 另有已存在长时 `.tmp` 文件在检查时发生修改时间更新（如 `a51a235c-99be-4305-9066-9a70bae48298.tmp` 修改于 `14:50:11Z`）
- 本次核验脚本本身只执行只读枚举/读取并将报告写入 G 盘，未显式创建外盘文件；但上述宿主/Agent 运行时活动无法由项目脚本控制，因此**不能绝对确认“本次任务期间外盘没有任何新文件出现”**，只能确认没有项目脚本显式写入外盘、没有 FIX-07 相关外盘文件被创建或残留。这是最终状态为 `PASS_WITH_EXCEPTION` 的原因之一。

## 4. CHECK-03：G 盘项目内证据检查

| 项目 | 数值/结果 |
|---|---|
| FIX-07 Worktree 状态 | 干净（检查前 `git status --porcelain` 为空），分支与 HEAD 正确 |
| FIX-07 交付目录文件数 | 1,103 |
| FIX-07 交付目录总字节 | 9,990,255 B |
| 顶层报告文件 | 11 个，共 431,333 B（含原 `EVIDENCE_MANIFEST.json`） |
| 原 FIX-07 Manifest | 1,156 条目，10,758,628 B（覆盖交付目录与 tools 范围） |
| `.tasktmp` 残留 | FIX-07 Worktree 中不存在 |
| `*gov_run*` 文件 | FIX-07 交付目录 0 个；整个 G 盘项目根 0 个 |
| 重复报告 | 顶层 11 个报告文件名唯一，无重复顶层报告 |
| 相同内容哈希组 | 14 组（均为测试 fixture 的重复状态/标记文件，例如 60 个相同 `events_status.json`、25 个 `.redirected-marker.txt` 等；不是重复报告） |
| 不必要大型临时文件 | 未发现；最大文件为 `EVIDENCE_MANIFEST.json` 300,872 B，其余最大为测试结果 JSON 212,857 B，交付目录整体约 9.99MB，无大型临时目录 |

本次新增的核验报告与清单位于 G 盘该交付目录的 `storage-check-01/` 内；除该目录外未修改任何已有文件。

## 5. CHECK-04：容量检查

| 指标 | 上一轮（FIX-07 报告最终） | 本次检查（`2026-12-22T14:51Z`） | 变化 |
|---|---:|---:|---:|
| 项目根总占用 | 3,459,294,433 B | **3,475,944,518 B** | **+16,650,085 B** |
| 项目根文件数 | 58,302 | 61,372 | +3,070 |
| G 盘可用空间 | 22,275,702,784 B | **26,793,332,736 B** | +4,517,629,952 B（环境状态变化） |
| FIX-07 交付目录占用 | 见 FIX-07 报告 | 9,990,255 B / 1,103 文件 | 现有交付目录实测 |
| 3.5GB 硬上限余量 | - | 24,055,482 B | 仍低于硬上限 |
| 3.2GB 预警线 | - | 超出约 275.9MB | 属于既有项目根资产规模，未新增测试产物 |

说明：相对 FIX-07 最终报告的增长主要来自后续 FIX-08 交付、证据与 Git 提交/对象数量增加；本核验未重跑测试、未生成新测试产物。本报告及清单为小型文本文件，写入后仅增加数 KB。未为获得容量数据重复生成测试产物。

## 6. 最终合规结论

**状态：`PASS_WITH_EXCEPTION`**

依据：

1. 已知文件 `E:\Temp\gov_run.log` 当前不存在，未重新创建，项目内无同名副本。
2. 未发现与 FIX-07 本次执行相关的外盘项目文件、目录、临时日志、缓存或测试残留；FIX-07 时间窗 `E:\Temp` 条目数为 0，相关进程数为 0。
3. 未发生文件转移；无需转移 FIX-07 项目文件。
4. 本项目核验脚本未显式写入外盘；生产代码未修改，未重跑测试或渲染，全部新报告/证据位于 G 盘现有项目目录。
5. 例外：`E:\Temp` 存在无法确认归属的通用 `.tmp` / `agent_infra_*.mdat` 条目（无法确认具体创建者，归属记为 `unknown`；既有条目及本次检查期间观察到的目录变化），无法安全删除或移动；因此不能宣称外盘绝对无新文件，按任务规则列为 `PASS_WITH_EXCEPTION` 等待独立审核，不自行宣布 FIX-07 整体验收通过。

## 7. CHECK-02 证据修正与环境控制边界

### 7.1 证据修正

`FIX-07-STORAGE-CHECK-02` 对 `EXTERNAL_FILE_INVENTORY.json` 做了字段修正，不改变原始路径、观察时间、文件大小和“未删除、未移动”的处理事实：

- 将 3 个无法确认归属的 `E:\Temp` 条目由 `belongs_to_fix07: false` 改为 `belongs_to_fix07: "unknown"`；
- 将 `host_runtime_activity_observed_during_check.attribution` 改为 `UNKNOWN_CREATOR_AND_OWNER_NOT_CONFIRMED`，并移除未经证实的归属断言；
- 保留原文件 SHA-256（`15bd056720fbfdd1299510ba40ce66ddb02e4ba17390f0c7ff09aa754d7f37d5`）及修正时间、修正原因；
- 明确 `absolute_zero_external_new_files_confirmed: false`：只确认项目核验脚本未显式写入外盘、未发现 FIX-07 相关外盘残留，未确认检查期间宿主运行时绝对零外盘活动。

### 7.2 环境控制边界（摘要）

- **项目脚本可控**：项目子进程启动器 `.runtime/bin/Invoke-ProjectIsolatedChild.ps1` 在 G 盘项目内设置子进程 `TEMP/TMP/TMPDIR`、`XDG_CACHE_HOME`、`NPM_CONFIG_CACHE`、`REMOTION_TEMP_DIR`、`PROJECT_LOG_DIR`，并校验路径位于 G 盘项目边界内且不经过重解析点；实测 PowerShell 与 Node 子进程解析路径均为 `G:\...\.runtime\tmp`。
- **宿主/用户环境可控性边界**：当前 Agent 进程与用户级 `TEMP/TMP` 为 `E:\Temp`，系统级为 `C:\Windows\TEMP`；宿主工具缓存 `NPM_CONFIG_CACHE` 指向 `C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\.cache\node\npm-cache`。这些由宿主/用户环境控制，本任务未修改全局或用户环境变量。
- **平台限制**：Agent 宿主运行时仍可能在 `E:\Temp` 创建通用 `.tmp` / `agent_infra_*.mdat` 文件，无法由项目脚本控制；本任务未删除或移动这些文件。
- **详细报告**：见 `experiments/Stage36StorageGovernanceFix07/storage-check-02/RUNTIME_ENVIRONMENT_AUDIT.md`、`RUNTIME_ISOLATION_REPORT.md` 与 `RUNTIME_ENVIRONMENT_EVIDENCE.json`。最终状态仍为 `PASS_WITH_EXCEPTION`。