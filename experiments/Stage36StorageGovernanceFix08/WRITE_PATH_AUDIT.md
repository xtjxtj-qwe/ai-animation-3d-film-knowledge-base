# 全项目可控写入路径审计报告（WP-02）

## 1. 审计方法与范围

审计脚本：`tools/storage-governance/tests/run-fix08-write-path-audit.ps1`
原始结果：`evidence/write_path_audit/write_path_audit.json`
运行日志：`evidence/run_logs/fix08_write_path_audit_run.log`

扫描内容：

- FIX-08 分支 `tools/storage-governance/**` 全部 57 个脚本/配置文件；
- 项目主工作树（`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`）内 1,180 个相关脚本/配置文件；
- 覆盖 `.ps1`、`.cmd`、`.bat`、`.js`、`.mjs`、`.cjs`、`.json`、`.yml`、`.yaml`；
- 检索写 API / 重定向 / 临时路径模式：`E:\`、`C:\Temp`、`D:\Temp`、`$env:TEMP`、`$env:TMP`、`GetTempPath`、`Path.GetTempPath`、`Start-Transcript`、`Out-File`、`Set-Content`、`Add-Content`、`Tee-Object`、`>`、`2>`、`Start-Process`、`RedirectStandardOutput`、`RedirectStandardError`、`npm_config_cache`、`REMOTION_TEMP_DIR`、`XDG_CACHE_HOME`、`os.tmpdir()`、`createWriteStream` 等；
- 审计不仅依赖文本命中：对全部 456 个治理范围调用点分类，并逐项核对 42 个 temp 类命中；实际复验通过路径边界负向测试与运行后快照完成。

## 2. 治理范围审计结果

| 指标 | 数值 |
|---|---:|
| 治理文件扫描数 | 57 |
| 写入类调用点总数 | 456 |
| temp 相关命中总数 | 42 |
| 其中：负向测试/审计字面量 | 39 |
| 其中：生产策略模板占位符 | 2 |
| 其中：注释文档说明 | 1 |
| 其中：未预期风险 | **0** |

分类说明：

- 39 个负向测试/审计字面量位于 `run-fix08-path-boundary-tests.ps1` 等测试中，用于构造 E/C/D/F 路径攻击输入；对应 marker 均验证不存在。
- 2 个生产策略占位符为 `StorageGuard.Common.ps1` 的 `'${TEMP}' = $env:TEMP`、`'${TMP}' = $env:TMP`，仅用于受签名策略模板变量展开，不是日志输出路径。
- 1 个注释位于 `invoke-project-logged-command.ps1`，说明 FIX-07 `Join-Path $env:TEMP 'gov_run.log'` 历史事故，不执行写操作。

## 3. 主项目工作树审计结果（基线外披露）

| 指标 | 数值 |
|---|---:|
| 主项目扫描文件数 | 1,180 |
| 含写入 API 的文件数 | 204 |
| PS 写入调用行计数 | 0 |
| JS 写入调用行计数 | 587 |
| 缓存环境变量命中 | 0 |
| `other_drive_temp_env` 风险行计数 | 3 |
| 风险文件数 | 3 |

发现的 3 个风险文件均为既有遗留代码，**不在 FIX-08 基线分支树中**，位于主工作树其他分支（当前主工作树分支 `learning/terrain-foundation-10-fix-01`），本任务未修改、未执行：

| 文件 | 行 | 代码含义 | 处置 |
|---|---:|---|---|
| `00_Overview/tests/test_validate_qc.mjs` | 55 | `fs.mkdtemp(path.join(os.tmpdir(), "qc-v12-"))` | 披露为基线外遗留风险；未修改其他分支文件 |
| `experiments/TerrainFoundation08/tests/blender_static.mjs` | 42 | `fs.mkdtempSync(path.join(os.tmpdir(), 'stage33-blender-'))` | 同上 |
| `experiments/TerrainFoundation08/tests/m6_dual_validation.mjs` | 17 | `fs.mkdtempSync(os.tmpdir(), 'stage33-dual-')` | 同上 |

说明：若这些脚本通过 FIX-08 的 logged runner 运行，runner 会把子进程 `TEMP/TMP/TMPDIR` 固定到 G 盘项目本地 temp，可约束其 `os.tmpdir()` 返回值；但直接运行这些脚本仍可能继承用户级 `E:\Temp`。为避免改动其他工作树/用户文件，本任务未修改它们，需在后续对应阶段单独整改。

## 4. FIX-08 新增/修改写入点审计

| 文件 | 写入/输出目的 | 路径来源 | 越盘风险 | 整改/结论 |
|---|---|---|---|---|
| `tools/storage-governance/tests/StorageGuard.TestOutputBoundary.ps1` | 规范化/校验 G 盘 Worktree 路径、创建 G 内目录、固定进程 TEMP/TMP/TMPDIR | 调用参数 + 当前 Worktree | 低（拒绝非 G/相对/`..`/重解析逃逸） | 新增 TEST-ONLY 边界模块；不在正式入口调用链 |
| `tools/storage-governance/tests/invoke-project-logged-command.ps1` | 将子进程 stdout/stderr 写入 G 盘日志文件 | `-LogFile` 参数 | 启动前先校验，拒绝 E/C/D/F、TEMP 展开、相对穿越、重解析逃逸 | 所有 FIX-08 回归与诊断日志均经此 runner 输出到 G 盘 |
| `tools/storage-governance/tests/run-fix08-path-boundary-tests.ps1` | 负向/正向测试结果 JSON、marker | `-EvidenceDir` + Worktree | 拒绝外部 EvidenceDir；marker 只在 G 内写入，负向 marker 不存在 | 27 PASS / 1 NOT_RUN |
| `tools/storage-governance/tests/run-fix08-write-path-audit.ps1` | 审计 JSON、日志 | `-EvidenceDir` + Worktree | 仅写 G 盘 evidence | 已运行并复核 |
| `tools/storage-governance/tests/fix05-test-helpers.ps1` | 捕获子进程 stdout/stderr、启动子进程 | `WorkingDirectory` + `EnvOverrides` | 原实现可继承/覆盖 TEMP/TMP；现启动前校验 Worktree 与 temp 路径，强制 G 盘项目 temp | 已修改并回归验证 |
| 11 个测试 harness（FIX-03/04/05/06/07/Governance） | 测试证据 JSON、日志、子进程运行目录 | `-EvidenceDir` / 运行目录 | 原仅在脚本内拼接路径；现先经边界校验 | 已逐个修改；原有 200 项与 FIX-07 96 项通过 |
| `build-fix07-evidence-manifest.ps1` / `build-fix08-evidence-manifest.ps1` | Manifest JSON | `-ManifestPath` 或默认 G 内路径 | 校验 ManifestPath，不越 Worktree | 新增 FIX-08 专用 builder；原 builder 仅加边界保护 |
| `run-governance-tests.ps1` 的 T06/T07/T18 等 | 受控测试运行目录 temp/npm-cache、外部扫描 | guard 运行目录 + 测试 fixture | 正常路径均在 G；原有负向测试故意检查外部命中 | 未降低断言；T33/T39 适配说明见 `REGRESSION_TEST_REPORT.md` |

## 5. 结论与边界

- 治理范围（`tools/storage-governance`）未发现未预期的可控越盘定时写入；FIX-08 所有实际测试日志、证据、marker 均写入 G 盘 Worktree。
- 主项目另外分支的 3 个 Node 遗留 `os.tmpdir()` 风险已如实披露，未在本任务基线分支内、未执行。
- 无法通过文本审计证明 OS 级隔离；当前为应用层路径校验、子进程环境固定与运行后快照/监控，`OS_LEVEL_FILESYSTEM_WRITE_SANDBOX_OR_QUOTA = NOT_RUN`。
- 最终 Governance 运行期 `E:\Temp` 出现 1 个短暂未归属 `.tmp`；随后较慢的写路径审计运行期间又观察到 2 个 GUID `.tmp`（其中一个 0 字节文件在检查时仍存在、另一个已消失，均未由 FIX-08 脚本删除）。审计脚本本身只读扫描并写 G 盘 JSON，不创建临时文件；这些观察进一步指向宿主/Agent 运行时共享用户 TEMP `E:\Temp`，但未做 OS 级进程创建审计，不能宣称绝对零项目外临时文件。证据保留在 `evidence/storage_run_snapshot.json`、`evidence/external_temp_attribution_investigation.json` 与 `CROSS_DRIVE_WRITE_INCIDENT_REPORT.md`。