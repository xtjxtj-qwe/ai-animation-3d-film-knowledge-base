# 项目子进程运行路径隔离报告

## 1. 隔离方案与 `G:\...\.runtime` 创建结果

- 创建前确认 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime` 不存在，无冲突。
- 仅在 G 盘既有项目根目录内创建：
  - `.runtime\bin\Invoke-ProjectIsolatedChild.ps1`
  - `.runtime\tmp`
  - `.runtime\logs`
  - `.runtime\cache`
  - `.runtime\cache\npm`
- 项目根、`.runtime` 及其子目录属性检查均为普通目录，`REPARSE=False`（不是符号链接/目录联接）。
- 未修改全局 Windows 环境变量、用户持久环境变量或 Agent 宿主全局配置；未修改 FIX-07/FIX-01～FIX-06 生产代码；未重跑 296 项测试或 Remotion 渲染；未安装/更新依赖。

## 2. 启动器行为与路径边界

启动器：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime\bin\Invoke-ProjectIsolatedChild.ps1`

- 脚本大小：`3,820 B`；SHA-256：`e17a1d80b59de86cd818b540a52c3a53ebeac6591cd3a8bb0c3b2d8fe44f9211`。
- 规范化所有目标路径，要求位于 G 盘项目根边界内，并拒绝路径分量中的重解析点（符号链接/目录联接）。
- 校验 `ChildScript` 必须位于 G 盘项目根内且为真实文件。
- 只向子进程环境设置以下变量（不修改持久环境）：
  - `TEMP`、`TMP`、`TMPDIR` → `.runtime\tmp`
  - `XDG_CACHE_HOME` → `.runtime\cache`
  - `NPM_CONFIG_CACHE`、`npm_config_cache` → `.runtime\cache\npm`
  - `REMOTION_TEMP_DIR` → `.runtime\tmp\remotion`
  - `PROJECT_LOG_DIR` → `.runtime\logs`
- 子进程通过 `Start-Process` 启动，标准输出/错误日志同样重定向到 `.runtime\logs\child-*.stdout.log` / `.stderr.log`；启动前验证日志路径在 G 盘项目边界内。
- 启动器所在目录本身未被 `git add`；本次 Git 提交只包含报告/证据文件与明确要求修正的 storage-check-01 文件。

## 3. 实际验证命令与过程

验证执行时间：`2026-12-22T15:04:41Z–15:04:52Z`（UTC）。

实际启动命令：

```powershell
& 'C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\pwsh\pwsh.exe' `
  -NoProfile -NonInteractive `
  -File 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime\bin\Invoke-ProjectIsolatedChild.ps1' `
  -ChildScript 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime\tmp\check02-child.ps1'
```

子进程实际执行内容（仅低风险探针，不调用正式渲染/测试）：

- 读取子进程环境变量与 `[IO.Path]::GetTempPath()`；
- 在解析出的临时目录写入 `check02-ps-probe.txt`；
- 在 `PROJECT_LOG_DIR` 写入 `check02-child-log.txt`；
- 再通过 `node -e` 启动孙进程，读取 `os.tmpdir()` 并写入 `check02-node-probe.txt`。

## 4. 启动前后环境变量解析结果

| 观察对象 | 启动前 | 启动后/子进程实际值 |
|---|---|---|
| 外层 PowerShell `TEMP` / `TMP` | `E:\Temp` / `E:\Temp` | `E:\Temp` / `E:\Temp`（启动器运行在独立进程中，未改变外层进程环境） |
| 隔离启动器进程内 `TEMP/TMP` | 继承自外层 `E:\Temp` | 仅其子进程覆盖为 `G:\...\.runtime\tmp` |
| 子进程 `TEMP` / `TMP` / `TMPDIR` | - | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime\tmp` |
| 子进程 PowerShell `[IO.Path]::GetTempPath()` | - | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime\tmp\` |
| Node 孙进程 `os.tmpdir()` | - | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime\tmp` |
| 子进程 `XDG_CACHE_HOME` | - | `G:\...\.runtime\cache` |
| 子进程 `NPM_CONFIG_CACHE` | - | `G:\...\.runtime\cache\npm` |
| 子进程 `REMOTION_TEMP_DIR` | - | `G:\...\.runtime\tmp\remotion` |
| 子进程 `PROJECT_LOG_DIR` | - | `G:\...\.runtime\logs` |
| 子进程退出码 / stderr | - | `0` / 空（0 B） |
| 验证后 User `TEMP/TMP` | `E:\Temp` / `E:\Temp` | `E:\Temp` / `E:\Temp`（未变） |
| 验证后 Machine `TEMP/TMP` | `C:\Windows\TEMP` / `C:\Windows\TEMP` | `C:\Windows\TEMP` / `C:\Windows\TEMP`（未变） |

## 5. 测试输出路径、大小、SHA-256 与清理结果

| 产物 | 绝对路径 | 大小 | SHA-256 | 清理结果 |
|---|---|---:|---|---|
| PowerShell 探针 | `G:\...\.runtime\tmp\check02-ps-probe.txt` | 45 B | `cab8e6623de1eb69686d0bedcf52d79e2dc6966515fbbf318e8de0aa0618d5e6` | 已删除；不存在 |
| Node 探针 | `G:\...\.runtime\tmp\check02-node-probe.txt` | 34 B | `50e6257894932a1934eb79265c35689c3a3f93b33630da566f73dff37fd34857` | 已删除；不存在 |
| 子进程日志探针 | `G:\...\.runtime\logs\check02-child-log.txt` | 39 B | `685c8681f50c3ab4183a19694ff464449f3819ab2e876aca64363a48ca6cc4c5` | 已删除；不存在 |
| 子进程 stdout 日志 | `G:\...\.runtime\logs\child-20261222T150450842Z.stdout.log` | 2,426 B | `07442a35cc6bccb8933d2df0bd4a7eb99af6b3e089cabbd8815b2baed178cf88` | 已删除；不存在 |
| 子进程 stderr 日志 | `G:\...\.runtime\logs\child-20261222T150450842Z.stderr.log` | 0 B | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 已删除；不存在 |
| 临时子脚本 | `G:\...\.runtime\tmp\check02-child.ps1` | 2,008 B | `e068e71b6a4c57f8c41a82fdf87cecc7f66496a1de5152957dc6be0935acce96` | 已删除；不存在 |

清理后 `.runtime` 中仅剩启动器脚本 `bin\Invoke-ProjectIsolatedChild.ps1`（3,820 B）；测试输出全部清理，未在其他盘创建任何探针文件。项目 Worktree 在写入报告前 `git status --short` 为空。

## 6. 外盘副作用、平台限制与容量变化

- 验证窗口内未在 E/D/C/F 盘显式创建任何项目文件；所有探针、日志均由 G 盘子进程写入。
- 但 `E:\Temp` 在项目验证期间仍有宿主运行时活动：`15:04:41Z` 为 870 个文件 / 301,639,838 B，`15:04:52Z` 为 869 个文件 / 301,660,958 B；期间观察到 2 个新宿主条目（0 B）：`E:\Temp\5853537f-78da-4959-b372-f8837cb1222b.tmp`（`15:05:08Z`）、`E:\Temp\agent_infra_shell_f2b0efa2-2461-4353-a3c0-ff88fe9d4860.mdat`（`15:05:11Z`）。`E:\Temp\gov_run.log` 仍不存在。
- 上述宿主条目无法归属，未删除、未移动；这证明宿主仍可能在 `E:\Temp` 创建运行时临时文件，项目脚本无法控制，属于平台限制，不能宣称外盘绝对零新增。
- 验证前项目根：`3,475,974,977 B` / `61,385` 文件；验证清理后：`3,475,972,969 B` / `61,384` 文件；G 盘剩余空间：验证前 `26,790,141,952 B`，验证后 `26,790,137,856 B`，均远大于 10 GB。

## 7. 结论分类与最终状态

- **已验证**：通过 G 盘 `.runtime` 启动器运行的 PowerShell 子进程、Node 孙进程实际解析的临时目录及日志/缓存环境均指向 G 盘项目内 `.runtime`；测试文件 SHA-256 已记录并已清理；全局/用户环境未改。
- **未验证**：未运行正式 296 项测试或 Remotion 渲染（任务禁止），因此不对这些流程实际运行中的所有工具内部缓存行为作已验证声明；仅验证了受控子进程环境传递和实际解析写入。
- **平台无法控制**：Agent 宿主/浏览器运行时仍可能向 `E:\Temp` 或 C 盘宿主缓存写入临时项。
- **需要用户授权才能修改**：修改 User/Machine `TEMP/TMP` 或宿主全局缓存配置；本任务未修改。

**最终状态：`PASS_WITH_EXCEPTION`**——可控制的项目子进程运行路径已验证隔离，报告/证据完整；宿主仍有无法控制的外盘运行时行为，符合任务定义的例外状态。等待 ChatGPT 独立审核，不自行宣布 FIX-07 整体验收通过。