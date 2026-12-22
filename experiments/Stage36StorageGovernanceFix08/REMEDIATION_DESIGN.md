# 越盘写入整改设计（WP-03）

## 1. 目标与边界

整改目标是修复 **项目可控写入路径**：测试输出、日志、子进程 stdout/stderr、临时环境变量、运行目录与 Manifest 输出必须固定在当前 G 盘 Worktree 内，并在启动会产生文件写入的子进程前完成校验。

不重装依赖、不修改 `package.json`/lockfile、不执行正式 Remotion render/still、不初始化真实信任根/账本；不将整改宣称为 OS 级文件系统沙盒。

## 2. 核心新增/修改

### 2.1 TEST-ONLY 路径边界模块

文件：`tools/storage-governance/tests/StorageGuard.TestOutputBoundary.ps1`
分类：TEST-ONLY，正式生产入口不加载、不引用。

主要函数：

- `Get-ProjectTestBoundaryContext`：从 Worktree 初始化项目上下文，确认 Worktree 位于 G 盘项目根内。
- `Get-RealNormalizedPathNoReparseEscape`：逐级检查已存在路径段是否存在 ReparsePoint（junction/symlink），使用 `ResolveLinkTarget($true)` 解析真实路径，最多 40 次，防止通过目录联接/符号链接逃逸到 G 盘外。
- `Resolve-ProjectBoundedPathInternal`：拒绝：
  - 空路径、控制字符；
  - 未展开的 `%TEMP%` 等环境占位符；
  - UNC 路径、非盘符绝对路径（包括相对路径）；
  - 任意 `..` 路径段；
  - 路径段末尾空格或点；
  - 非 G 盘路径；
  - 规范化/真实路径不在目标 Worktree（只读输入允许位于项目根内其他 Worktree）。
  - 统一错误格式：`PROJECT_PATH_REJECTED[Purpose]: reason=...`。
- `Resolve-ProjectBoundedOutputPath` / `Resolve-ProjectBoundedReadOnlyPath` / `New-ProjectBoundedOutputDirectory`：创建输出目录前先校验，创建后再复核真实路径未变化。
- `Initialize-ProjectTestOutputBoundary`：固定当前进程 `TEMP/TMP/TMPDIR` 到 `<worktree>\.tasktmp\process-temp`，设置 UTF-8 输出编码，记录原始环境用于恢复。
- `Restore-ProjectTestOutputBoundaryTemp`：恢复原始环境供 harness 收尾。

### 2.2 子进程 helper 修复

文件：`tools/storage-governance/tests/fix05-test-helpers.ps1`

- 顶部自动加载 TEST-ONLY boundary helper（测试 helper 仅被测试 harness 使用，正式入口不引用）；
- `Invoke-Fix05CapturedProcess` 在 `Process.Start` 前：
  - 要求 boundary 已初始化；
  - 校验 `WorkingDirectory` 位于当前 Worktree 内；
  - 校验 `EnvOverrides` 的 `TEMP/TMP/TMPDIR` 必须经 `Resolve-ProjectBoundedOutputPath`，仅允许 G 内路径并在需要时创建；
  - 未显式覆盖时注入项目本地 temp，避免继承用户级 `E:\Temp`；
  - 设置 `ProcessStartInfo` UTF-8 stdout/stderr 编码，避免跨编码误读路径。

### 2.3 安全 logged runner

文件：`tools/storage-governance/tests/invoke-project-logged-command.ps1`

参数：`-LogFile -FilePath -Arguments -WorkingDirectory -TimeoutSeconds`

- 启动子进程前校验 `-LogFile` 与 `-WorkingDirectory` 都在当前 G 盘 Worktree 内；
- 拒绝外部盘、相对穿越、重解析逃逸、未展开环境变量；
- 子进程 `TEMP/TMP/TMPDIR` 固定为 `<worktree>\.tasktmp\process-temp`；
- 捕获 stdout/stderr 以 UTF-8 写入已验证的 G 盘日志；
- 返回子进程退出码；
- 校验失败时直接抛 `PROJECT_PATH_REJECTED`，不创建日志/不启动子进程。

### 2.4 harness 边界接入

以下 11 个测试 harness 增加 boundary 初始化与输入/输出路径边界校验：

- `run-fix03-budget-tests.ps1`
- `run-fix04-approval-tests.ps1`
- `run-fix05-run-directory-limit-tests.ps1`
- `run-fix05-shared-ledger-tests.ps1`
- `run-fix05-trust-root-tests.ps1`
- `run-fix06-ledger-anchor-tests.ps1`
- `run-fix06-policy-anchor-tests.ps1`
- `run-fix06-user-auth-tests.ps1`
- `run-fix07-production-entry-attack-tests.ps1`
- `run-fix07-static-callchain-audit.ps1`
- `run-governance-tests.ps1`

具体：

- `-EvidenceDir` 统一经 `Resolve-ProjectBoundedOutputPath` 校验后才写入；
- Governance `-ExistingRealRemotionRunDirectory` 经 `Resolve-ProjectBoundedReadOnlyPath` 校验（允许项目根内其他 Worktree 的既有证据，禁止项目外/重解析逃逸）；
- FIX-07 Manifest builder 增加 `-ManifestPath` 边界校验；
- 新增 FIX-08 Manifest builder 同样受边界保护。

## 3. 为什么不是简单替换硬编码路径

整改没有把 `E:\Temp\gov_run.log` 简单改成某个新的 G 盘硬编码路径，而是：

1. 禁止在调用命令时使用 `$env:TEMP` 作为项目输出位置，要求经 logged runner 的 `-LogFile` 并校验在 Worktree 内；
2. 在进程边界固定 `TEMP/TMP/TMPDIR`，避免子进程/第三方工具继承用户级 `E:\Temp`；
3. 对所有输入/输出参数（EvidenceDir、WorkingDirectory、LogFile、ManifestPath、只读运行目录）统一走规范化、非重解析逃逸、盘符、相对路径、回退路径检查；
4. 负向测试用独立 marker 验证拒绝发生在文件创建/子进程启动前，而不是仅检查退出码或日志文本；
5. 保留 `E:\Temp` 运行期异常记录，不通过删除文件制造“合规”。

## 4. 明确限制

- 该机制是应用层（PowerShell/ProcessStartInfo）路径边界，不是 OS 级文件系统配额或内核驱动拦截；`OS_LEVEL_FILESYSTEM_WRITE_SANDBOX_OR_QUOTA = NOT_RUN`。
- 外部程序若自身忽略子进程 TEMP 环境并写死用户配置目录，不能由本层完全阻断；当前诊断未发现 Blender/npm 直接子进程在固定 G temp 时写入 E 盘。
- 宿主/Agent 运行时自身共享用户级 `TEMP=E:\Temp`，其临时文件不属于本项目脚本可控范围；本次快照异常已如实记录，未删除。
- 符号链接逃逸测试 P19 因当前会话无管理员权限，状态为 `NOT_RUN`；junction 逃逸 P18 已完成并 PASS。