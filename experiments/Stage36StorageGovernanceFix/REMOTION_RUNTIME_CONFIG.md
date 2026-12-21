# Remotion 运行约束

## 固定配置（`tools/storage-governance/storage-policy.json`）

| 项目 | 值 |
| --- | --- |
| 浏览器可执行文件 | `C:/Program Files/Google/Chrome/Application/chrome.exe` |
| 浏览器版本（已验证） | Google Chrome `159.0.8154.108` |
| 渲染 GL | `angle` |
| 并发 | `1` |
| webpack bundle cache | `false` |
| 禁止自动下载浏览器 | `true`（不调用 `remotion browser ensure`，不自动下载 Headless Shell） |
| remotion 预期版本 | `4.0.550` |
| 已安装 Remotion 项目（只读复用） | `.worktrees/stage36-dependency-installation-01/experiments/Stage36PipelineValidation/src/remotion` |
| 禁止缓存目录（相对 Remotion 项目） | `node_modules/.remotion`、`node_modules/.cache` |

本任务未修改 Remotion/React/Three.js/TypeScript 版本，未重新安装依赖。

## 统一入口 `run-remotion.ps1`

仅接受 `-Action compositions | render | still`（当前不暴露 `studio`）。正常模式要求 `ProjectDir` 在项目根和 `G:` 内、存在 `node_modules/@remotion/cli/remotion-cli.js`；`-RemotionCliPath` 仅允许在 `-ControlledFixture` 下用于受控 stub（T08/T09/T11）。

自动附加参数：

| Action | 自动附加 |
| --- | --- |
| `compositions` | `--browser-executable=<policy>`、`--bundle-cache=false` |
| `render` | 上述 + `--gl=angle`、`--concurrency=1` |
| `still` | 上述 + `--gl=angle` |

拒绝用户通过 `RemotionArgs` 传入以下任意前缀（不区分大小写，`--flag` 或 `--flag=value`），直接返回 `exit=30`、`status=WRAPPER_REJECTED`、`reason=forbidden_override_argument_rejected_by_storage_governance`，**不启动 guard 或子进程**：

`--browser-executable`、`--bundle-cache`、`--chrome-mode`、`--binaries-directory`、`--gl`、`--concurrency`、`--config`。

约束检查通过后，`run-remotion.ps1` 调用 `run-guard.ps1`，传入 `-RemotionProject <ProjectDir>`，从而在运行期间额外监听该项目的 `node_modules/.remotion` 与 `node_modules/.cache`；任何增长触发 `VIOLATION_REMOTION_CACHE`、退出码 21，且不自动删除违规目录。

## 验证结果

### 参数约束（T08/T09，受控 stub CLI + 真实 guard）

- T08 `compositions` 实际子进程 argv：`compositions src/index.ts --browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe --bundle-cache=false`。
- T08 `render` 实际子进程 argv：`render src/index.ts PipelineValidation out.mp4 --browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe --bundle-cache=false --gl=angle --concurrency=1`。
- T09 三个覆盖参数样例（`--browser-executable=C:/evil/chrome.exe`、`--bundle-cache=true`、`--concurrency=4`）均 exit 30 / `WRAPPER_REJECTED`，未产生 runtime 文件、未启动 guard/child。
- 证据：`evidence/tests/t08.json`、`t08a_wrapper_compositions.json`、`t08b_wrapper_render.json`、`t09.json`、`t09a/b/c_wrapper_rejected.json`。

### 真实 Remotion `compositions`（T10）

本任务早前（`2026-12-21T12:22:21Z–12:23:10Z`）通过 `run-remotion.ps1` 对旧已安装环境只读执行：

```powershell
pwsh tools/storage-governance/run-remotion.ps1 -Action compositions -RemotionArgs @('src/index.ts') -ProjectDir <旧任务 Remotion 目录> -RunId 'remotion-compositions-real-01' -MonitorIntervalSeconds 2 -TimeoutSeconds 180
```

结果：

- `status=OK`、`exit_code=0`、`monitor_ticks=10`；
- `launch.arguments` 含 `--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe` 与 `--bundle-cache=false`；`launch.resolved_executable` 为 Node（`node.exe`），未调用自动浏览器下载；
- stdout 包含 `PipelineValidation 30 1920x1080 360 (12.00 sec)`；
- `external_write_violation_count=0`、`cache_violation_count=0`；
- 运行峰值 `3,166,201,811 B`（低于 3.5GB 硬上限、低于 3.2GB 预警线）；最终 `3,108,310,074 B`；
- 运行后旧项目 `node_modules/.remotion` 与 `node_modules/.cache` 均不存在；
- 浏览器版本：`159.0.8154.108`。
- 证据：`evidence/tests/runs/remotion-compositions-real-01/run.json`、`events.jsonl`、`stdout.txt`、`t10_real_run_json_copy.json`、`t10.json`。

### 缓存看门狗（T11，受控 stub）

受控 stub 写入 `node_modules/.remotion/leak.txt` 与 `node_modules/.cache/webpack/leak.txt` 后，guard 检测到 2 个禁止缓存增长，终止子进程树，`exit=21`、`status=VIOLATION_REMOTION_CACHE`、`termination_reason=CACHE_VIOLATION`；`auto_deleted=false`，两个违规文件在 harness 清理前仍存在。证据：`evidence/tests/t11.json`、`t11_wrapper_cache_leak_output.json`、`runs/t11-remotion-cache-leak/`。

## 边界与限制

1. 本任务没有执行真实 Remotion `render`/`still`；`render` 参数固定由 T08 stub 验证，`still` 的 `--gl=angle` 组合未单独做 stub argv 测试（代码路径与 render 相同）；真实 Remotion 只读运行仅覆盖 `compositions`。
2. `run-remotion.ps1` 不提供 `studio` 入口；如需启动 studio 需另行设计治理入口，本任务未授权。
3. Remotion 版本 4.0.550 的实际 CLI 行为已在 T10 通过；若未来 Remotion 新增临时目录位置，需在外部监听/`forbidden_cache_dirs_rel` 中更新并补充测试。
4. 系统 Chrome 路径缺失时 wrapper 直接拒绝退出 30，不会回退到下载 Headless Shell。