# 安装与验证执行日志

- 任务：`TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01`
- 记录日期：2026-12-21（本地 UTC+8；以下同时标注 UTC）
- 工作位置：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01`
- 任务分支：`audit/stage36-dependency-installation-01`
- 基线：`audit/stage36-license-dependency-fix-01` @ `1c50140e18859b40b95690c40bcbe2b92e66b815`

## 1. 统一环境约束

以下命令均在 G 盘 worktree 内执行，并显式设置：

```powershell
$wt = 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01'
$env:TEMP = "$wt\.tasktmp\temp"
$env:TMP = "$wt\.tasktmp\temp"
$env:npm_config_cache = "$wt\.tasktmp\npm-cache"
$env:npm_config_registry = 'https://registry.npmmirror.com'
Set-Location $wt
```

- 未使用 C/D/E/F 盘作为安装缓存、临时目录、渲染输出或脚本工作目录。
- Python 脚本使用 `PYTHONDONTWRITEBYTECODE=1` 防止在交付目录产生 `__pycache__`。
- 所有 Remotion 命令显式使用系统 Chrome：`--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe`，并加 `--bundle-cache=false`。

## 2. 时间线

| 时间（UTC） | 阶段 | 操作 | 结果 | 记录 |
|---|---|---|---|---|
| 11:40:25–11:40:26Z | 基线探测 | 只读 `npm config get registry` / `npm config get cache`（当时尚未强制 cache 重定向） | 返回预期配置；产生 2 个 C 盘 npm debug 日志（合计 3,094 B），已记录并在最终清理时永久删除 | `evidence/external_write_post_check.json` |
| 安装前（约 11:42Z） | WP-01 / WP-02 | 检查远程基线、保护 refs、GAP blob；阅读已审核方案；执行 `python experiments/Stage36DependencyInstallation/scripts/collect_state.py --phase pre` | 基线/保护 refs 全部匹配；预装状态快照写入 | `evidence/pre_install_state.json`（9,177 B，SHA-256 `258dbd11dee493e3cf8100d2e363cf83530497e59f28c0df527d5e80ba90e32d`） |
| 11:44:11Z → 11:45:10Z | WP-03 | 在目标 Remotion 目录执行 `npm ci --ignore-scripts=false` | exit 0；`added 267 packages in 57s`；耗时 59.226s；`package.json`/`package-lock.json` 未改 | `evidence/npm_ci_run.json`、`evidence/logs/npm_ci.log` |
| 11:45Z 之后 | WP-02 后置快照 | `python .../collect_state.py --phase post` | 记录安装后状态（node_modules 282,622,938 B / 17,255 文件；worktree 371,343,223 B；根 3,022,441,076 B；G 可用 26,461,618,176 B） | `evidence/post_install_state.json`（8,812 B，SHA-256 `c97aa68fe9fc8713d63911a286667d3af8a207ed7f2deb2239152d91edf79a34`） |
| 安装后验证 | WP-04 A/B | 执行 `python .../run_environment_checks.py` | 14 项检查全部 true，`pass=true`；含版本、npm ls、require.resolve、tsc、remotion versions、compositions | `evidence/environment_checks.json`（23,150 B，SHA-256 `60b1ab5b948d453518828bca2023ad0703e7d398aee6b137ff81933af5ce6895`）及各日志 |
| Remotion 首次尝试 | WP-04 B 偏差 | 运行 `node node_modules/@remotion/cli/remotion-cli.js compositions src/index.ts`（未传浏览器） | exit 1，69.438s；自动下载 Chrome Headless Shell（131.1MB 压缩包，展开 317,670,442 B）到 `node_modules/.remotion` 后 spawn ENOENT；生成 `.cache` 283,064,337 B | `evidence/logs/remotion_compositions_attempt1_headless_shell_fail.log` |
| 11:51:30Z → 11:51:42Z | WP-05 清理 | 记录清理前快照，删除 `node_modules/.remotion` 与 `node_modules/.cache` | 根从 3,698,706,093 B 降至 3,097,971,314 B；worktree 从 1,047,608,240 B 降至 446,873,461 B；node_modules 回到 282,625,600 B | `evidence/remotion_cache_cleanup.json` |
| 11:51Z 之后 | WP-04 B 重试 | `node .../remotion-cli.js compositions src/index.ts --browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe --bundle-cache=false` | exit 0，42.878s；列出 `PipelineValidation 30 1920x1080 360 (12.00 sec)`；未生成 `.remotion`/`.cache` | `evidence/logs/remotion_compositions.log` |
| Smoke 第一次执行 | WP-04 C/D 自检 | 执行 `python .../run_smoke_tests.py` | 除测试脚本自身 `boxSize` 断言顺序错误外全部通过；非产品失败；修复脚本后重跑 | 无独立旧结果文件（最终结果覆盖为第二次） |
| 11:56Z | WP-04 C/D 最终 | 重跑 `python .../run_smoke_tests.py`（第二次完整执行） | exit 0，`pass=true`，21/21 检查通过；320×180/10fps/6 帧/0.600s H.264 最小渲染成功；FFmpeg/Blender/Three.js/`@remotion/three`/TS 通过；临时 smoke 目录删除 | `evidence/smoke_results.json`（9,936 B，SHA-256 `9031c017a10801a2f20824ba4d615e5dc313f05b16e17f57c07e3bff0aee7074`）、`evidence/logs/remotion_smoke_render.log` 等 |
| 11:59:47Z | WP-05 最终复核 | 执行 `python .../final_audit.py` | 清理 `.tasktmp`（1,429,172 B / 566 文件，含 `chrome-profile`、`npm-cache` 空目录与 `temp`）；删除 2 个已确认的 C 盘任务 debug 日志；存储/外部扫描/保护复核写入 JSON | `evidence/storage_recheck.json`、`evidence/external_write_post_check.json`、`evidence/historical_protection.json` |
| 复核后 | WP-06 | 编写报告、生成 `EVIDENCE_MANIFEST.json`、检查 diff、提交并推送任务分支 | 见任务完成消息与推送后远程 HEAD 核验 | 报告文件、`EVIDENCE_MANIFEST.json` |

## 3. 关键命令原文

### 3.1 安装

```powershell
Set-Location "$wt\experiments\Stage36PipelineValidation\src\remotion"
npm ci --ignore-scripts=false
```

输出（`evidence/logs/npm_ci.log`）：

```text
added 267 packages in 57s
```

### 3.2 环境检查脚本

```powershell
python experiments\Stage36DependencyInstallation\scripts\run_environment_checks.py
```

覆盖：Node/npm 版本、12 个直接包版本、lock drift、package 文件未改、`npm ls --depth=0`、`npm ls --all`、`require.resolve`、既有工程 `tsc --noEmit`、`remotion versions`、`remotion compositions`。

### 3.3 最小 Smoke Test

```powershell
python experiments\Stage36DependencyInstallation\scripts\run_smoke_tests.py
```

脚本内部执行的 Remotion 最小渲染命令：

```text
node <target>/node_modules/@remotion/cli/remotion-cli.js render src/index.ts Stage36Smoke <smoke>/out/stage36_smoke.mp4 --codec=h264 --crf=28 --pixel-format=yuv420p --gl=angle --browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe --concurrency=1 --muted --bundle-cache=false --overwrite --log=verbose --timeout=60000
```

（`<target>` 与 `<smoke>` 分别为 worktree 内安装目标与 `.tasktmp/smoke`，完整命令见 `evidence/logs/remotion_smoke_render.log` 第一行。）

### 3.4 最终审计

```powershell
python experiments\Stage36DependencyInstallation\scripts\final_audit.py
```

执行动作：清理 `.tasktmp`；按内容识别并永久删除 2 个 C 盘任务 npm debug 日志（保留 4 个既有框架日志）；重新计算存储；扫描项目外任务关键词；核验保护 refs、GAP 文件、package 文件与 `git diff --check`。

## 4. 证据文件索引

| 类别 | 文件 |
|---|---|
| 状态快照 | `evidence/pre_install_state.json`、`evidence/post_install_state.json` |
| 安装 | `evidence/npm_ci_run.json`、`evidence/logs/npm_ci.log` |
| 版本 | `evidence/logs/version_node.log`、`version_npm.log`、`version_python.log`、`version_git.log`、`version_blender.log`、`version_ffmpeg.log`、`version_chrome.log` |
| 环境与依赖检查 | `evidence/environment_checks.json`、`evidence/logs/npm_ls_depth0.log`、`npm_ls_all.log`、`node_require_resolve.log`、`tsc_no_emit.log`、`remotion_versions.log`、`remotion_compositions.log`、`remotion_compositions_attempt1_headless_shell_fail.log` |
| 缓存清理 | `evidence/remotion_cache_cleanup.json` |
| Smoke Test | `evidence/smoke_results.json`、`evidence/logs/smoke_threejs_scene.log`、`smoke_remotion_three_import.log`、`smoke_tsc_no_emit.log`、`remotion_smoke_render.log`、`ffprobe_smoke.log`、`ffmpeg_decode_smoke.log`、`ffmpeg_min_encode.log`、`ffmpeg_min_decode.log`、`ffprobe_ffmpeg_smoke.log`、`blender_smoke.log`、`evidence/smoke/stage36_smoke.mp4`、`evidence/smoke/frame_000.png`、`evidence/smoke/frame_005.png` |
| 存储与外部写入 | `evidence/storage_recheck.json`、`evidence/external_write_post_check.json` |
| 历史保护 | `evidence/historical_protection.json` |
| 脚本 | `scripts/collect_state.py`、`scripts/run_environment_checks.py`、`scripts/run_smoke_tests.py`、`scripts/final_audit.py`、`scripts/build_manifest.py` |
| 清单 | `EVIDENCE_MANIFEST.json` |

## 5. 日志完整性声明

- 本文件记录的时间线均来自实际命令执行与 `evidence/*.json` / `evidence/logs/*.log`；没有预填通过结果，也没有用 `NOT_RUN` 代替通过。
- 首次 Remotion `compositions` 失败与 Smoke 脚本自检修正均已保留说明或日志；未删除失败证据。
- 为通过提交前 `git diff --check`，`evidence/logs/*.log` 仅清理了行尾空白与文件末尾多余空行，未改动任何命令行、输出文本、退出码或耗时字段；最终字节数与 SHA-256 以 `EVIDENCE_MANIFEST.json` 为准。
- 任务完成后停止，不自动执行下一阶段，不启动 Stage36 Wave1。