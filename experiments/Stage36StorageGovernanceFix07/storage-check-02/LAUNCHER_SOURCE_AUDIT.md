# 隔离启动器源码审计报告

## 1. 审计范围与固定信息

- 任务：`FIX-07-STORAGE-CHECK-03`
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`audit/stage36-storage-governance-fix-07`
- 远程起始 HEAD（`git ls-remote` 实测）：`c344d263174e1e76718893acf35cdc1d863ad679`
- 本地起始 HEAD：`c344d263174e1e76718893acf35cdc1d863ad679`（与远端一致）
- 审计时间（UTC）：`2026-12-22T15:13:41Z` 至 `2026-12-22T15:14:14Z`
- 审计方式：读取原始启动器真实源码、字节/哈希核对、PowerShell AST 语法解析和人工静态审查；本轮未运行隔离实验、未执行启动器、未重跑测试或渲染。

## 2. 原始启动器与 Git 归档副本核对

| 项目 | 原始启动器 | Git 归档副本 |
|---|---|---|
| 路径 | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.runtime\bin\Invoke-ProjectIsolatedChild.ps1` | `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-07\experiments\Stage36StorageGovernanceFix07\storage-check-02\Invoke-ProjectIsolatedChild.ps1` |
| 大小 | `3,820 B` | `3,820 B` |
| SHA-256 | `e17a1d80b59de86cd818b540a52c3a53ebeac6591cd3a8bb0c3b2d8fe44f9211` | `e17a1d80b59de86cd818b540a52c3a53ebeac6591cd3a8bb0c3b2d8fe44f9211` |
| 修改时间（UTC） | `2026-12-22T15:04:27Z` | 复制时保留源元数据，内容逐字节一致 |
| 行数 / AST | 102 行 | 102 行；PowerShell 解析错误 `0`，tokens `707` |

- 与 CHECK-02 记录核对：CHECK-02 `RUNTIME_ISOLATION_REPORT.md` 与 `RUNTIME_ENVIRONMENT_EVIDENCE.json` 记录的启动器大小为 `3,820 B`、SHA-256 为 `e17a1d80b59de86cd818b540a52c3a53ebeac6591cd3a8bb0c3b2d8fe44f9211`，**与实际原始文件完全一致**。
- 副本与原始文件字节大小及 SHA-256 完全一致（`BYTE_IDENTICAL_HASH=True`）；原始 `.runtime` 启动器未被修改、未被重写、未被重新生成。
- Git 归档副本是 `Copy-Item` 直接复制，未做换行转换或内容改写。

## 3. 逐项静态审查结果

| 审查项 | 结论 | 依据与说明 | 风险等级 |
|---|---|---|---|
| 路径规范化与 G 盘项目根边界 | **通过** | `Assert-ProjectPath` 使用 `[IO.Path]::GetFullPath` 规范化，校验 `StartsWith($boundaryFull + '\', OrdinalIgnoreCase)`，并强制 `GetPathRoot($full) == 'G:\'`。前缀附带分隔符，不能通过同名前缀目录绕过；`runtime_root`、`child_script`、各运行目录及 stdout/stderr 日志路径均调用该校验。 | 低 |
| 相对路径穿越（`..`） | **通过** | `GetFullPath` 会先折叠 `..` 再校验边界；解析到项目根外的路径被拒绝。相对 `ChildScript` 以调用者当前目录解析，但只要结果不在 G 盘项目根内即被拒绝；若当前目录在项目根内则允许，不存在越界通过路径。 | 低 |
| 符号链接/目录联接绕过 | **通过（含残留竞态）** | 校验从目标路径逐级向上检查已存在路径分量的 `ReparsePoint` 属性，发现即抛错；不存在路径会检查已存在祖先。存在“检查后、`CreateDirectory`/`Start-Process` 使用前被并发替换为联接”的 TOCTOU 窗口，在本地单用户环境风险有限，未发现可直接绕过校验的静态路径。 | 低（TOCTOU 残留） |
| ChildScript、临时目录、日志目录边界 | **通过** | `ChildScript` 必须位于 G 盘项目根内且 `Test-Path -Leaf` 为文件；`RuntimeRoot` 由 `$PSScriptRoot\..` 推导而非外部参数；`tmp/logs/cache/npm/remotion` 与日志文件均先规范化再边界校验，创建目录后再校验目录路径。 | 低 |
| 参数或环境变量重定向输出 | **部分覆盖，存在残留** | 启动器没有接收 runtime 根路径或输出目录参数，无法通过参数改变 `.runtime` 根；会覆盖子进程 `TEMP/TMP/TMPDIR`、`XDG_CACHE_HOME`、`NPM_CONFIG_CACHE`、`npm_config_cache`、`REMOTION_TEMP_DIR`、`PROJECT_LOG_DIR`。但 `LOCALAPPDATA`、`APPDATA`、`USERPROFILE`、`HOME`、`NPM_CONFIG_USERCONFIG/GLOBALCONFIG` 及自定义环境变量仍从宿主继承，可能被某些工具用于向 C/D/E 盘写配置或缓存；`-ChildArgs` 也会直接传给子脚本，子脚本本身可主动改写环境或写外盘。启动器是“正常项目子进程默认路径隔离”，不是无法绕过的文件系统沙箱。 | 中 |
| 子进程环境继承 | **通过（由 CHECK-02 实测，本轮静态复核）** | 源码在 `Start-Process` 之前设置 `$env:TEMP/$env:TMP/$env:TMPDIR` 等变量；子进程继承当前进程环境。CHECK-02 已验证 PowerShell 子进程和 Node 孙进程实际解析到 `G:\...\.runtime\tmp`；本轮未重新执行隔离实验。 | 低 |
| 启动失败、路径不存在、校验失败时的安全退出 | **基本通过（有运维缺口）** | `$ErrorActionPreference='Stop'`；`ChildScript` 不存在或路径校验失败在 `CreateDirectory`/`Start-Process` 前抛错，不会主动向项目外写文件；`Start-Process` 或 `CreateDirectory` 失败会终止脚本。缺口：没有 `try/catch/finally` 结构化失败日志/清理；子进程返回非零时启动器自身仍输出 JSON 并正常结束（退出码不传播子进程失败）；没有超时控制；并发启动同一毫秒可能生成相同日志文件名。 | 低—中（运维/自动化） |
| 日志增长与容量 | **低风险但未治理** | stdout/stderr 全部写入 `.runtime\logs` 下带 UTC 毫秒时间戳的文件，无自动清理/轮转/大小上限；长期大量调用会持续占用 G 盘容量。 | 低—中 |
| 路径/参数含空格时的命令行引用 | **存在未来兼容性问题** | `-ArgumentList @('-NoProfile','-NonInteractive','-File',$ChildFull) + $ChildArgs` 未显式给 `$ChildFull` 或含空格参数加引号；当前固定 G 盘项目根路径不含空格且 CHECK-02 实测成功，但若未来项目根或子脚本路径/参数含空格，可能解析失败或参数错位。 | 中（未来适用性） |

## 4. 发现的问题与风险汇总

1. **L-01（中）**：子进程非零退出码未传播给启动器进程退出码，调用方必须解析 JSON 中的 `child_exit_code` 才能判断成败。
2. **L-02（中）**：未覆盖 `LOCALAPPDATA`/`APPDATA`/`USERPROFILE`/`HOME`/宿主 npm 配置路径等环境变量，也未阻止子脚本自行改写环境或向其他盘写入；不能把本启动器当作针对恶意子进程的安全沙箱。
3. **L-03（中）**：没有子进程执行超时或终止机制，挂起子进程会导致启动器无限等待。
4. **L-04（中，未来兼容性）**：`Start-Process -ArgumentList` 未处理含空格路径/参数引用；当前固定项目路径不含空格，仅在当前路径下可可靠使用。
5. **L-05（低）**：路径校验与创建/启动之间存在 TOCTOU 竞态窗口，未做句柄级原子校验。
6. **L-06（低—中）**：日志文件无轮转/清理/大小限制，毫秒时间戳有极小并发碰撞可能。
7. **L-07（低）**：失败路径没有结构化错误日志或部分失败清理；但路径校验失败发生在目录/子进程创建前，不会主动跨盘写入。

## 5. 是否适合未来项目子进程使用

**有条件适合，不建议直接接入所有生产流程。**

- 适合：在固定 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` 路径下，供正常、可信项目脚本的 PowerShell/Node 子进程设置默认 `TEMP/TMP`、日志与常用缓存目录；当前静态审查未发现路径穿越、`..` 越界或已存在符号链接/目录联接到其他盘的绕过路径，且 CHECK-02 已实测环境变量传递到 PowerShell/Node 子进程。
- 不适合/需先加固：需要严格防止恶意或任意第三方脚本向其他盘写入的场景（它不是 OS 沙箱）；需要可靠自动化退出码、超时控制、并发安全日志、含空格路径参数和日志容量治理的生产编排场景。建议未来在正式接入前修复 L-01～L-04，并明确 `LOCALAPPDATA` 等宿主变量策略或使用真正的文件系统限制机制。

## 6. 本轮声明与证据校验

- 未修改全局 Windows 环境变量、未修改 User/Machine 持久环境变量、未修改 Doubao 宿主全局配置。
- 未修改 FIX-07/FIX-01～FIX-06 生产代码；未将启动器接入生产流程；未修改原始 `.runtime` 启动器。
- 未重跑 296 项测试、未执行 Remotion 正式渲染、未安装或更新依赖、未启动 Stage36 Wave1、未归档 FIX-07。
- 未在 G 盘项目目录外创建文件；未删除或移动 E 盘归属不明的临时文件；未为了补证据重新创建外盘文件。
- 更新前核对 CHECK-02 原 `EVIDENCE_MANIFEST.json` 的 6 个条目：全部存在，字节数与 SHA-256 均匹配，0 项不一致。
- 本轮新增并提交：`Invoke-ProjectIsolatedChild.ps1`（原始启动器逐字节副本）、`LAUNCHER_SOURCE_AUDIT.md` 本报告，以及更新后的 `EVIDENCE_MANIFEST.json`（纳入新增源码与审计报告并重新计算全部文件条目）。