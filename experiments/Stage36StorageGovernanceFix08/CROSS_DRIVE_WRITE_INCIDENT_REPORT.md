# FIX-07 越盘写入事件追踪报告（WP-01）

## 1. 结论

FIX-07 期间产生的 `E:\Temp\gov_run.log` 已定位为 **Agent 执行 Governance 回归时的手动 PowerShell 重定向命令** 使用 `Join-Path $env:TEMP 'gov_run.log'` 造成：

```powershell
& pwsh -NoProfile -File (Join-Path ... 'run-governance-tests.ps1') -EvidenceDir $ev -ExistingRealRemotionRunDirectory $existing *> (Join-Path $env:TEMP 'gov_run.log')
```

本机用户级环境变量 `TEMP=E:\Temp`、`TMP=E:\Temp`（Machine 级为 `C:\Windows\TEMP`），外层工具进程 `TEMP=E:\Temp`，因此 `Join-Path $env:TEMP 'gov_run.log'` 展开为 `E:\Temp\gov_run.log`。

- 不是治理测试脚本硬编码路径；
- 不是治理脚本内部 `Out-File` 默认行为；
- 不是测试参数导致；
- 属于 **执行命令输出路径失控 + 用户 TEMP 环境变量继承**；
- FIX-07 报告已披露该事件；本任务保留历史事实，不改写 FIX-07 报告、不修改 FIX-07 分支，不通过删除其他磁盘文件掩盖记录。

## 2. 搜索与验证范围

对 FIX-08 基线 `542c11e9ce4fabbc9fa331fbe838568a7829dd09` 的治理脚本与测试脚本检查了：

- `.ps1` / `.cmd` / `.bat` / `.js` / `.mjs` / `.cjs` / `.json` / `.yml` / `.yaml`；
- `E:\`、`C:\Temp`、`D:\Temp`、`$env:TEMP`、`$env:TMP`、`GetTempPath`、`Start-Transcript`、`Out-File`、`Set-Content`、`Add-Content`、`Tee-Object`、`>`/`2>`、`Start-Process`、`RedirectStandardOutput/Error`、缓存环境变量、`os.tmpdir()`、`createWriteStream` 等模式。

治理范围 `tools/storage-governance` 的扫描结果与逐项分类见 `evidence/write_path_audit/write_path_audit.json` 与 `WRITE_PATH_AUDIT.md`。

## 3. FIX-08 期间的额外异常记录（不隐瞒）

在最终 Governance 回归运行的前后快照（`evidence/storage_run_snapshot.json`）中：

- `E:\Temp` 递归文件计数：before `865` → after `866`；
- 检测到 1 个新文件：`E:\Temp\e0b0f3a7-87e0-4e65-9d10-692830ea5688.tmp`；
- 该文件在运行后复查时已不存在，未能取得长度与 SHA256；
- FIX-08 脚本只读取/枚举 `E:\Temp`，没有删除该文件；历史越盘事件与本次快照异常均原样保留。

### 3.1 B 追加观察：写路径审计期间的同类短暂文件

在补充运行 `run-fix08-write-path-audit.ps1`（经 logged runner，耗时较长）的前后枚举中，`E:\Temp` 新增 2 个 GUID `.tmp`：

- `1718cfe4-29a0-4577-ad9a-c4d04fcb2eed.tmp`：0 字节，创建于 `2026-12-22T14:26:08.357Z`，检查时仍存在；
- `eb409f48-94cc-40a0-a7c1-aa09bdec2671.tmp`：检查时已消失。

该审计脚本仅做只读扫描与写 G 盘 JSON，不调用临时文件 API、不启动 Blender/npm/渲染子进程；这进一步支持上述 `E:\Temp` 短暂文件来自共享用户 TEMP 的宿主/Agent 运行时的判断。未删除任何 E 盘文件。

### 3.2 归属调查

新增证据：`evidence/external_temp_attribution_investigation.json`。已执行的最小诊断：

| 诊断 | 条件 | 结果 |
|---|---|---:|
| Blender 直接运行并内联轮询 `E:\Temp` | 子进程 `TEMP/TMP/TMPDIR` 固定为 G 盘 worktree `.tasktmp\diag-temp5`，50ms 轮询 | exit 0，`new_files_in_e_temp=0` |
| npm `config get cache` 直接运行并内联轮询 | 子进程 temp/cache 固定为 G 盘 worktree `.tasktmp\diag-temp-npm` / `diag-cache-npm`，50ms 轮询 | exit 0，输出缓存为 G 盘，`new_files_in_e_temp=0` |
| 路径边界测试经 logged runner 运行 | `invoke-project-logged-command.ps1 -> run-fix08-path-boundary-tests.ps1` | exit 0，`E:\Temp` 前后新增 0 |
| 检查 `E:\Temp` 当前内容 | 2026-12-22T14:16:43Z，只读枚举 | 顶层 86 文件 / 206,567,848 B；递归 866 文件 / 298,028,335 B；存在 4 个 `agent_infra_*.mdat` 及多个会话期间持续更新的长时 GUID `.tmp` |

观察到的宿主/Agent基础设施迹象：

- `agent_infra_shell_f4b9cc9b-5201-4e90-bbd5-fd240ea55ffe.mdat` 在诊断命令执行的同一秒（`14:16:42.290Z`）更新；
- 长时 GUID `.tmp` 如 `81689b51-e059-4c29-9f5a-34493bc69248.tmp`（33,927,081 B）在 FIX-08 Governance 运行窗口内（`14:09:03.083Z`）仍被更新；
- 这些文件位于用户级 `TEMP=E:\Temp`，不属于 FIX-08 项目脚本写入。

### 3.3 诚实结论

- 可确认：FIX-07 `E:\Temp\gov_run.log` 是 Agent 命令重定向使用 `$env:TEMP` 导致；FIX-08 可控测试/日志/子进程输出路径均已整改并验证写入 G 盘。
- 不能确认：`e0b0f3a7-87e0-4e65-9d10-692830ea5688.tmp` 的具体创建进程。当前证据支持宿主/Agent运行时共享用户 TEMP 的活动，但未做 OS 级进程创建审计，不能声称“完全证明零项目外临时文件”。
- 状态标记：`E_TEMP_TRANSIENT_FILE_PROCESS_ATTRIBUTION = NOT_RUN`；`OS_LEVEL_FILESYSTEM_WRITE_SANDBOX_OR_QUOTA = NOT_RUN`。未删除任何其他磁盘文件，未修改 FIX-07 历史报告。

## 4. 是否存在同类路径

治理脚本范围内：

- 未发现硬编码 `E:\Temp`、`C:\Temp`、`D:\Temp` 或 `$env:TEMP` 作为默认项目输出路径；
- `StorageGuard.Common.ps1` 中 `${TEMP}`/`${TMP}` 两处是受签名策略里的占位符展开，不是测试日志输出；
- 新增 `invoke-project-logged-command.ps1` 注释中提到历史 `$env:TEMP` 事件，仅为文档说明；
- 所有负向测试里的 `E:\Temp` 等字面量是攻击输入，必须不创建 marker。

主项目工作树（其他分支）中发现 3 个既有 Node 测试使用 `os.tmpdir()`/`fs.mkdtemp`，未出现在 FIX-08 分支，已列为基线外遗留风险，未修改：
`00_Overview/tests/test_validate_qc.mjs`、`experiments/TerrainFoundation08/tests/blender_static.mjs`、`experiments/TerrainFoundation08/tests/m6_dual_validation.mjs`。

## 5. 整改结果摘要

- 新增 TEST-ONLY 边界模块 `StorageGuard.TestOutputBoundary.ps1`；
- 新增 TEST-ONLY logged runner `invoke-project-logged-command.ps1`，所有 FIX-08 复验日志落入 G 盘 `evidence/run_logs/`；
- 测试 harness 校验 `-EvidenceDir`、`-ExistingRealRemotionRunDirectory`、`-ManifestPath` 等路径；
- 子进程启动前强制校验/注入 G 盘项目本地 `TEMP/TMP/TMPDIR`；
- 详细设计见 `REMEDIATION_DESIGN.md`，攻击测试矩阵见 `PATH_ATTACK_TEST_MATRIX.md`。