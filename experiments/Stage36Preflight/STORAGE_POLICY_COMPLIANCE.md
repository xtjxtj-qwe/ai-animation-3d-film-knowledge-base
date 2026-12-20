# Stage36 预检存储政策合规报告（STORAGE_POLICY_COMPLIANCE）

- 任务：`TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01`（WP-07）
- 政策依据：`00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md`（当前任务分支 worktree 内已存在；2026-12-20 经 `TASK-PROJECT-STORAGE-CLEANUP-01` 再次修订）。
- 项目根目录：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 当前任务 worktree：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-preflight-asset-lock-01`（位于项目根内 `.worktrees/`，分支 `audit/stage36-preflight-asset-lock-01`）
- 唯一允许写入磁盘：**`G:`**

## 1. 存储位置与写入行为核查

| 检查项 | 实测/执行情况 | 结果 |
|---|---|---:|
| 项目文件是否只在 G 盘 | 所有新建/修改：`experiments/Stage36Preflight/`、`.worktrees/stage36-preflight-asset-lock-01/`、worktree 内 `.scratch/tmp` | **PASS** |
| Worktree 是否位于项目根内 | `git worktree list --porcelain` 仅 2 个 worktree：根工作区 `G:\...` 与本任务 `.worktrees\stage36-preflight-asset-lock-01` | **PASS** |
| 是否在 C/D/E/F 盘创建项目工作目录/Worktree/输出/日志/缓存 | 未创建；系统 `TEMP/TMP=E:\Temp`，但所有预检测试显式设置 `$env:TEMP/$env:TMP` 指向 worktree 内 `.scratch/tmp`；未向 E 盘写项目文件 | **PASS** |
| 项目外残留扫描 | 扫描 `E:\Temp`、`$env:LOCALAPPDATA\Temp`、`%USERPROFILE%\AppData\Local\Temp`、`C:\Users\lms89` 顶层匹配 `Stage36Preflight*`、`stage36-preflight-asset-lock-01*`、`BridgeProduction01*`：**未发现匹配项**（扫描时 `E:\Temp` 与两处 Temp 存在） | **PASS** |
| 是否提前下载模型/贴图/依赖包 | 未运行 `npm install` 或任何下载；worktree 中 `node_modules` 不存在（`Test-Path=False`）；未下载外部模型/贴图/HDRI/图片/音频 | **PASS** |
| 是否修改/删除课程、源码、正式成果、有效证据 | 未修改或删除任何历史归档；只读 `git show`/只读 Blender 打开/只读 FFmpeg 解码；本任务仅新增 `experiments/Stage36Preflight/` | **PASS** |
| 是否使用破坏性清理/历史重写 | 未使用 `git clean -fdx`、`git reset --hard`、`git filter-repo`、`git gc --prune=now`、宽泛递归删除；未改写 Git 历史、未强推、未删远程分支 | **PASS** |
| 是否恢复已清理的 Stage25 历史 worktree | 未恢复；仅保留清理任务后现存 2 个 worktree | **PASS** |
| 是否进行新一轮大规模清理 | 未做；仅在任务结束前清理本任务自己的 `.scratch/` 临时目录（非课程/归档资产） | **PASS** |
| 根工作区用户/其他任务改动 | `git status --short` 保持任务开始时状态：5 个 tracked 修改（`experiments/TerrainFoundation10/outputs/wp01_contract_tests.json`、`wp02_adapter_tests.json`、`wp05/blender_validate_report.json`、`wp05/cross_engine_comparison.json`、`wp07/verification_report.json`）+ untracked 条目（`TASK 状态查询讨论.miora`、`tools/`、`修复双扇门铰链与内外开启方向.miora`、`开始第九阶段任务.miora`、`第八阶段任务书.miora`）；未 stage/提交/修改/删除 | **PASS** |
| 当前分支改动范围 | 仅新增 `experiments/Stage36Preflight/`；`.scratch/` 为本地未跟踪临时目录，提交前永久删除，不进入提交 | **PASS（提交前清理见 §3）** |

## 2. 空间现状（预检期间实测，不是清理前后基线）

- 2026-12-20 实测 G 盘：Used `125,519,147,008 B`，Free `23,059,873,792 B`（`Get-PSDrive G`）。
- 项目根目录（含 `.git`、`.worktrees`、根工作区与本任务 worktree）实测：约 `1,523,543,881 B` / `6,915` 文件（`Get-ChildItem -LiteralPath <root> -Recurse -Force -File`，测量时点在报告主体生成前；随后新增报告会小幅增加）。
- 本任务 worktree 实测（测量时点）：`102,279,633 B` / `774` 文件；其中 `.scratch/`（临时导出参考文档、Chrome profile、tmp）`30,556,786 B` / `452` 文件。
- 上一任务 `TASK-PROJECT-STORAGE-CLEANUP-01` 清理后项目总大小基线约 `1,421,223,350 B`；本次增加主要来自本任务 worktree 的**项目检出文件**（不是新下载缓存），以及少量预检证据。`.scratch/` 删除后可回收约 30.6 MB；worktree 在任务结束并合并/审核前保留。
- **不修改**上一任务清理基线，不将本预检报告的现状数字当作清理成果。

## 3. 临时缓存生命周期与本任务收尾

- `.scratch/` 内容：`git show` 导出的路线/归档参考文档副本、Chrome headless 临时 profile（`chrome-profile/`、`chrome-profile2/`）、测试临时目录 `tmp/`；均已确认不被交付或提交引用。
- 收尾动作：在提交前对 `.scratch/` 执行精确路径永久删除（仅删除本任务 worktree 内该目录，不使用宽泛通配符，不触及仓库其他文件）；提交树不包含 `.scratch/`、Chrome profile、tmp 或 node_modules。
- 后续长期规则（详见已有 `00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md` 及上一任务 `STORAGE_POLICY_UPDATE.md`）：每个任务完成后清理自己的临时工作区；正式归档阶段不长期保留多个完整验证 worktree；临时渲染/测试缓存/浏览器缓存必须有生命周期；优先以 Git 提交、Manifest、哈希和必要独立资产保存历史成果；不得用删除学习成果换空间。

## 4. WP-07 结论

- **G7 存储治理 = MET**：唯一写入磁盘为 G 盘；worktree 位于项目根内；临时文件重定向并清理；无外部盘项目残留；未下载大依赖；未修改历史归档/`main`；未做违规清理或历史改写。证据/命令输出见 `evidence/git_baseline.json`、`evidence/environment_checks.json` 及本报告；最终项目根/外部残留复测在提交后由主报告给出。