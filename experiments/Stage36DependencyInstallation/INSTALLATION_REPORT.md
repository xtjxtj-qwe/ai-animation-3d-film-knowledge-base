# 依赖安装报告（WP-01 / WP-02 / WP-03）

- 状态：**INSTALLATION: PASS**
- 任务：`TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01`
- 证据：`evidence/pre_install_state.json`、`evidence/post_install_state.json`、`evidence/npm_ci_run.json`、`evidence/logs/npm_ci.log`、`evidence/environment_checks.json`

## 1. 基线复核（安装前）

执行前重新核验远程分支与 SHA，未自行选择其他基线。

| 项 | 期望值 | 实际值 | 结果 |
|---|---|---|---|
| 依赖方案分支 `audit/stage36-license-dependency-fix-01` | `1c50140e18859b40b95690c40bcbe2b92e66b815` | `1c50140e18859b40b95690c40bcbe2b92e66b815` | 匹配 |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 同期望 | 匹配 |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 同期望 | 匹配 |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 同期望 | 匹配 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 同期望 | 匹配 |
| `00_Overview/GAPS.md` blob | `52e0a76c14e92b07e28a952386e2eae87e7d181f` | 同期望 | 匹配 |

任务分支 `audit/stage36-dependency-installation-01` 从基线创建独立 worktree；基线 worktree 的已审核方案目录为 `experiments/Stage36LicenseDependencyPlan/`。已阅读 `DEPENDENCY_LOCK_PLAN.md`、`INSTALLATION_APPROVAL_CHECKLIST.md`、`ENVIRONMENT_AND_STORAGE_RECHECK.md`、`FIX01_REPORT.md`、`GO_NO_GO_REPORT.md`、`README.md`，未发现影响安装的缺项或版本冲突。

## 2. 已审核方案复核

| 组件 | 锁定版本 | 方案要求 |
|---|---|---|
| Node.js | `22.23.2` | 运行时锁定，不接受其他版本替代而不报告 |
| npm | `10.9.8` | 与 Node 运行时配套锁定 |
| Blender | `4.5.10 LTS` | 建模/Cycles 渲染基线 |
| Three.js (`three`) | `0.160.0` | lock 直接依赖 |
| `remotion` / `@remotion/cli` / `@remotion/renderer` / `@remotion/three` | `4.0.550` | 四包同版本锁定，不升级 5.x |
| `react` / `react-dom` | `18.3.1` | 直接依赖 |
| `@react-three/fiber` | `8.18.0` | 与 React/Three.js 锁定组合 |
| `typescript` | `5.6.3` | 直接 devDependency |
| `@types/react` | `18.3.12` | 直接 devDependency |
| `@types/react-dom` | `18.3.1` | 直接 devDependency |
| `@types/three` | `0.160.0` | 直接 devDependency |
| FFmpeg | `9.1` | 环境工具，最小编码/解码验证 |

- 安装目标：`experiments/Stage36PipelineValidation/src/remotion/`。
- 直接依赖：12 个（8 个 dependencies + 4 个 devDependencies）；无额外/可选新依赖。
- 安装方式：`npm ci --ignore-scripts=false`（使用现有锁文件确定性安装，不修改 `package.json` / `package-lock.json`）。
- 依赖来源：锁文件 `resolved` 全部 316 条指向 `registry.npmmirror.com`；安装环境显式设置 `npm_config_registry=https://registry.npmmirror.com`。
- 缓存/临时重定向：`TEMP`、`TMP` 指向 `<worktree>/.tasktmp/temp`，`npm_config_cache` 指向 `<worktree>/.tasktmp/npm-cache`。
- 回滚方式：仅删除安装产生的目标 `node_modules` 与本任务临时目录；不删除正式成果或历史证据。详见 `ROLLBACK_INSTRUCTIONS.md`。
- 版本策略：未升级 Remotion 或其他核心依赖，未新增未列入方案的第三方依赖。

## 3. 安装前环境与存储状态（WP-02）

| 项 | 安装前实测 |
|---|---|
| 分支 | `audit/stage36-dependency-installation-01` |
| HEAD SHA | `1c50140e18859b40b95690c40bcbe2b92e66b815` |
| Git 工作区 | 仅交付目录未跟踪（安装前 `?? experiments/Stage36DependencyInstallation/`）；无已跟踪文件修改 |
| Node | `v22.23.2` |
| npm | `10.9.8` |
| Python | `3.13.16` |
| Git | `git version 2.56.0.windows.3` |
| Blender | `Blender 4.5.10 LTS` |
| FFmpeg | `ffmpeg version 9.1-full_build-www.gyan.dev` |
| Chrome | `Google Chrome 159.0.8154.108` |
| npm registry | `https://registry.npmmirror.com/` |
| `package.json` | 1,053 B，SHA-256 `9f26836f690b81ae8794c3823e7c07b8b7e604910ae6a445d39171274731583c` |
| `package-lock.json` | 156,631 B，SHA-256 `038fdccdc5d874c60fb6a827136544c492bd769e5e7ecf4fe83c9cecf5ae70b5` |
| lockfileVersion | `3`；`packages` 317（含 root）；非 root 条目 316 |
| 目标 `node_modules` | 不存在（`target_node_modules_exists=false`） |
| G 盘可用空间 | 26,871,676,928 B（26.872 GB decimal / 25.026 GiB） |
| 项目根大小 | 2,738,360,876 B（2.738 GB），27,960 文件 |
| 任务 worktree 大小 | 87,263,023 B（0.087 GB） |
| 项目外扫描 | 任务相关命中 0；Documents 下部分媒体目录因 Windows 权限跳过（PermissionError） |

安装前已建立 `pre_install_state.json` 回滚快照；历史 `stage36-pipeline-validation-01` worktree 中已有 `node_modules`（约 302MB）属既有状态，未删除、未改动。

## 4. 安装执行（WP-03）

```powershell
# 所有子命令环境在 G 盘 worktree 内
$env:TEMP = "<worktree>\.tasktmp\temp"
$env:TMP = "<worktree>\.tasktmp\temp"
$env:npm_config_cache = "<worktree>\.tasktmp\npm-cache"
$env:npm_config_registry = "https://registry.npmmirror.com"
Set-Location "<worktree>\experiments\Stage36PipelineValidation\src\remotion"
npm ci --ignore-scripts=false
```

| 项 | 结果 |
|---|---|
| 命令 | `npm ci --ignore-scripts=false` |
| 开始/结束（UTC） | 2026-12-21T11:44:11Z → 2026-12-21T11:45:10Z |
| 耗时 | 59.226 秒 |
| 退出码 | `0` |
| 安装输出 | `added 267 packages in 57s` |
| 原始日志 | `evidence/logs/npm_ci.log` |
| 运行记录 | `evidence/npm_ci_run.json` |
| 安装后 `node_modules` | 282,622,938 B / 17,255 文件 |
| 安装后 worktree | 371,343,223 B（0.371 GB） |
| 安装后项目根 | 3,022,441,076 B（3.022 GB） |
| 安装后 G 盘可用 | 26,461,618,176 B（26.462 GB） |

### 4.1 package.json / package-lock.json 变更检查

- 安装前后 `package.json` SHA-256 均为 `9f26836f690b81ae8794c3823e7c07b8b7e604910ae6a445d39171274731583c`。
- 安装前后 `package-lock.json` SHA-256 均为 `038fdccdc5d874c60fb6a827136544c492bd769e5e7ecf4fe83c9cecf5ae70b5`。
- `git diff --exit-code 1c50140e18859b40b95690c40bcbe2b92e66b815 HEAD -- <package.json> <package-lock.json>` exit 0。
- 无 package/lock 修改，因此无 diff；未执行全局升级，未新增直接依赖。

### 4.2 许可字段核对

| 包 | 安装版本 | `package.json` license 字段 |
|---|---|---|
| `remotion` | `4.0.550` | `SEE LICENSE IN LICENSE.md` |
| `@remotion/cli` | `4.0.550` | `SEE LICENSE IN LICENSE.md` |
| `@remotion/renderer` | `4.0.550` | `SEE LICENSE IN LICENSE.md` |
| `@remotion/three` | `4.0.550` | `MIT` |
| `react` / `react-dom` | `18.3.1` | `MIT` |
| `three` | `0.160.0` | `MIT` |
| `@react-three/fiber` | `8.18.0` | `MIT` |
| `typescript` | `5.6.3` | `Apache-2.0` |
| `@types/react` | `18.3.12` | `MIT` |
| `@types/react-dom` | `18.3.1` | `MIT` |
| `@types/three` | `0.160.0` | `MIT` |

用户已确认 Remotion 使用主体为个人（Individual）；本交付仅按该确认记录，不将 Remotion 4.0.550 表述为通用免费许可，也不改变官方许可条款。

## 5. 安装相关偏差与清理（如实披露）

1. **Remotion 首次 `compositions` 尝试失败并触发 Headless Shell 自动下载**：未传 `--browser-executable` 时，Remotion 自动下载 Chrome Headless Shell 到 `node_modules/.remotion`（317,670,442 B / 20 文件），随后在 Windows 上 spawn 失败（ENOENT，exit 1，耗时 69.438 秒）；同时 webpack 生成 `node_modules/.cache`（283,064,337 B / 2 文件）。失败日志保留为 `evidence/logs/remotion_compositions_attempt1_headless_shell_fail.log`。
2. **缓存清理**：两处均为生成缓存而非 npm 依赖，已仅删除 `node_modules/.remotion` 与 `node_modules/.cache`；记录在 `evidence/remotion_cache_cleanup.json`。该瞬时使项目根达到 3,698,706,093 B（3.699 GB），超过 3.5GB 硬上限，详见 `STORAGE_RECHECK.md`。
3. **成功重试**：改用系统 Chrome（`--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe`）并加 `--bundle-cache=false` 后 `compositions` exit 0，列出既有 `PipelineValidation` composition；未再生成 `.remotion` 或 `.cache`。
4. **npm 缓存**：安装缓存重定向到 G 盘 worktree；随后清理了 `.tasktmp/npm-cache` 内 532 文件 / 75,785,456 B，最终 `.tasktmp` 全部清除（1,429,172 B / 566 文件）。
5. **C 盘 npm debug 日志**：基线只读探测 `npm config get registry` / `npm config get cache` 在重定向强制前产生 2 个 debug 日志（1,550 B + 1,544 B = 3,094 B），位于 C 盘沙箱 npm cache。已按内容确认属于本任务后永久删除并验证不存在；同目录 4 个框架启动日志不属于本任务，未删除。详见 `STORAGE_RECHECK.md` 与 `evidence/external_write_post_check.json`。

## 6. INSTALLATION 结论

依赖安装完成且可复现，安装命令 exit 0，锁文件与包清单未改动，12 个直接依赖版本与已审核方案一致，无未预期版本漂移。判定 **INSTALLATION: PASS**。存储治理的瞬时超限单独在 `STORAGE_GOVERNANCE` 判定为 FAIL，不以此否定安装结果，也不隐藏该事件。