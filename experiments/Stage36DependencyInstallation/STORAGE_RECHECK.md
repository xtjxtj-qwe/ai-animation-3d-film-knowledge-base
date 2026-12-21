# 存储复核与项目外写入检查（WP-05）

- 任务：`TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01`
- 状态：**STORAGE_GOVERNANCE: FAIL**（最终状态符合预算，但存在已披露并已修复的瞬时硬上限超限）
- 证据：`evidence/storage_recheck.json`（SHA-256 `0e01acda3b881559a24bcf0773c180e3ac7ef92b9f2574ed84ee16d1f160eb80`）、`evidence/external_write_post_check.json`（SHA-256 `cff95052aa79acdfbc8cbf72d4b7776162d70a555cbeef428c5490cac7bbe1d5`）、`evidence/remotion_cache_cleanup.json`、`evidence/pre_install_state.json`、`evidence/post_install_state.json`

## 1. 预算口径

依据已审核 `ENVIRONMENT_AND_STORAGE_RECHECK.md` 与任务要求：

| 预算项 | 限制 | 口径 |
|---|---:|---|
| 工作树/项目峰值预警 | 3.2 GB（decimal） | 项目根目录占用 |
| 工作树/项目峰值硬上限 | 3.5 GB（decimal） | 项目根目录占用 |
| 长期保留目标 | 0.3–1 GB | 任务长期保留增量 / worktree 依赖与交付资产 |
| 长期保留硬上限 | 1.2 GB | 同上 |
| G 盘可用空间 | ≥10 GB | 全程检查 |

说明：项目根目录在本任务开始前已有 2.738 GB 历史内容（含 `.git` 0.824 GB、历史 worktrees 1.310 GB），因此长期保留 0.3–1GB / 1.2GB 指标按本任务 worktree/依赖增量核对；同时本报告仍完整披露项目根整体大小供独立审核判断。

## 2. 存储时间线

| 阶段 | 项目根 | 任务 worktree | `node_modules` | G 盘可用 | 说明 |
|---|---:|---:|---:|---:|---|
| 安装前（WP-02） | 2,738,360,876 B / 2.738 GB | 87,263,023 B / 0.087 GB | 不存在 | 26,871,676,928 B / 26.872 GB | 27,960 文件；`.tasktmp` 272,358 B |
| 安装后即时（`post_install_state.json`） | 3,022,441,076 B / 3.022 GB | 371,343,223 B / 0.371 GB | 282,622,938 B / 0.283 GB（17,255 文件） | 26,461,618,176 B / 26.462 GB | 当时 `.tasktmp` 1,719,455 B（npm cache 随后继续增长） |
| **瞬时峰值事件**（首次 Remotion `compositions` 后、清理前） | **3,698,706,093 B / 3.699 GB** | 1,047,608,240 B / 1.048 GB | 883,360,379 B / 0.883 GB | — | 自动下载 `.remotion` 317,670,442 B + webpack `.cache` 283,064,337 B；`.tasktmp` 77,165,166 B |
| 删除 `.remotion` 与 `.cache` 后 | 3,097,971,314 B / 3.098 GB | 446,873,461 B / 0.447 GB | 282,625,600 B / 0.283 GB | — | `evidence/remotion_cache_cleanup.json` |
| 清理 npm cache（较早操作）后至 Smoke 结束 | — | — | 282,622,938 B / 0.283 GB | — | npm cache 清理 532 文件 / 75,785,456 B；smoke 目录已删除 |
| **最终清理后（本次复核）** | **3,021,916,441 B / 3.021 GB** | **369,818,588 B / 0.370 GB** | **282,622,938 B / 0.283 GB** | **26,086,281,216 B / 26.086 GB** | 45,169 文件；`.tasktmp` 已不存在；交付目录 219,884 B（写正式报告前） |

## 3. 瞬时硬上限超限披露（关键）

- **事件**：首次运行 `remotion compositions src/index.ts` 时未指定 `--browser-executable`，Remotion 自动下载 Chrome Headless Shell 131.1MB 压缩包并展开到 `node_modules/.remotion`（317,670,442 B / 20 文件），同时 webpack 生成 `node_modules/.cache`（283,064,337 B / 2 文件）。在清理前，项目根实测为 3,698,706,093 B（**3.699 GB**），超过 **3.5 GB 硬上限** 约 199 MB；任务 worktree 峰值 1,047,608,240 B（1.048 GB），未超过 3.2GB 预警线。
- **原因与性质**：不是 `npm ci` 安装体积超限（安装后项目根 3.022 GB < 3.2 GB 预警线），而是失败的 Remotion 首次尝试触发自动下载与 webpack 缓存导致的瞬时膨胀；失败原因为 Windows 无法 spawn 下载的 Chrome Headless Shell（ENOENT，exit 1）。失败日志保留：`evidence/logs/remotion_compositions_attempt1_headless_shell_fail.log`。
- **修复**：仅删除生成缓存 `node_modules/.remotion` 与 `node_modules/.cache`（非 npm 依赖），项目根立即回到 3.098 GB；随后改用系统 Chrome `--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe` 与 `--bundle-cache=false`，`compositions` 与最小渲染均成功且未再生成这两处缓存。
- **判定**：任务明确“不得为了安装依赖而突破上述限制”，且硬上限是硬性约束。尽管已披露、已修复、最终状态合格，本次仍将 **STORAGE_GOVERNANCE 判为 FAIL**，不将瞬时超限隐藏或弱化为 PASS。最终状态的所有子检查（`evidence/storage_recheck.json` 的 `final_checks`）均为 `true`，供独立审核决定是否接受该已披露偏差。

## 4. 最终存储明细（清理后）

| 路径/项 | 大小（字节） | GB（decimal） | GiB | 文件数 | 预算判定 |
|---|---:|---:|---:|---:|---|
| 项目根 | 3,021,916,441 | 3.021 | 2.813 | 45,169 | < 3.2 GB 预警；< 3.5 GB 硬上限；但高于 1.2GB 长期线（见下说明） |
| `.git` | 824,091,339 | 0.824 | 0.767 | 422 | 历史仓库数据 |
| `.worktrees` | 1,592,592,753 | 1.593 | 1.483 | 40,206 | 含本任务 worktree 与其他历史 worktree |
| 任务 worktree | 369,818,588 | 0.370 | 0.344 | 17,794 | 长期目标 0.3–1.0 GB 内；< 1.2 GB |
| Remotion 项目目录 | 282,806,035 | 0.283 | 0.263 | 17,266 | 含依赖与既有源码 |
| 目标 `node_modules` | 282,622,938 | 0.283 | 0.263 | 17,255 | 锁文件安装结果；保留供后续验证 |
| 交付目录 | 219,884 | 0.000 | 0.000 | 38 | 报告与证据（此处为最终清理时口径，正式报告写入后会增长） |
| `.tasktmp` | 0（不存在） | 0 | 0 | 0 | 已清除 |
| G 盘可用 | 26,086,281,216 | 26.086 | 24.295 | — | ≥ 10 GB，PASS |

**长期保留说明**：本任务 worktree 0.370 GB 位于 0.3–1GB 目标内、低于 1.2GB 硬上限；其中依赖 0.283 GB，临时目录已清零。项目根整体 3.021 GB 高于 1.2GB，但任务开始前项目根已为 2.738 GB（历史数据占绝大部分），所以本报告不把项目根整体宣称为满足 1.2GB；若审核按项目根整体机械套用 1.2GB 长期硬上限，则该口径本身不满足，特此明示。

## 5. 清理记录

1. `node_modules/.remotion`：317,670,442 B / 20 文件，已永久删除并复核不存在。
2. `node_modules/.cache`：283,064,337 B / 2 文件，已永久删除并复核不存在。
3. `.tasktmp/npm-cache`：清理 532 文件 / 75,785,456 B（安装下载缓存），重建空目录后最终随 `.tasktmp` 一并移除。
4. 最终 `.tasktmp` 清理前明细：`temp` 1,429,172 B / 566 文件；`chrome-profile` 0 B；`npm-cache` 0 B；合计 1,429,172 B / 566 文件。已删除整个 `.tasktmp`，复核不存在。
5. Smoke 临时目录 `.tasktmp/smoke`：先移除 `node_modules` junction（仅删除链接不触碰目标），再删除临时工程、渲染视频、两帧以外产物、FFmpeg 输出、Blender `.blend` 与脚本；复核目标 `node_modules` 仍存在（17,255 文件）。
6. 保留用于证据的最小文件：`evidence/smoke/stage36_smoke.mp4` 6,348 B；`frame_000.png` 18,116 B；`frame_005.png` 18,976 B；其余证据为 JSON/日志/脚本与报告。
7. 未执行 `git clean -fdx`、`git reset --hard`、`git gc --prune=now` 等破坏性命令；未删除正式课程、源码、归档、视频或历史证据。

## 6. 项目外写入检查

### 6.1 显式扫描结果

- 安装前扫描：Desktop、Downloads、Documents、`C:\Users\lms89\AppData\Local\Temp`、`E:\Temp`、`D:\WorkBuddyData`，以及 C/D/E/F 盘 depth≤2，任务关键词命中 0；Documents 下 `My Videos`、`My Pictures`、`My Music` 因 Windows 权限被跳过（PermissionError），已记录。
- 最终扫描（`evidence/external_write_post_check.json`，2026-12-21T11:59:49Z）：
  - 显式根目录（Desktop 1,086 项、Downloads 14 项、Documents 111 项、AppData\Local\Temp 5 项、`E:\Temp` 10,981 项、`D:\WorkBuddyData` 4,677 项，depth≤4）：命中 **0**。
  - C/D/E/F 盘浅层扫描（depth≤2：C 26,008 项、D 1,398 项、E 5,275 项、F 52,030 项）：命中 **0**。
  - Windows 系统受保护/无权限目录被安全跳过并列于 JSON `scan_errors_sample`（如 `C:\Windows\Temp`、`C:\Program Files\WindowsApps`、部分 `$Recycle.Bin` 等），未绕过权限。
  - 结论：清理后无任务相关文件残留在项目外。

### 6.2 C 盘沙箱 npm cache 的已识别外部写入与处置

- 路径：`C:\Users\lms89\AppData\Local\Doubao\User Data\sandbox_runtime\.cache\node\npm-cache`（沙箱/框架默认 npm cache，不在 G 盘）。
- 发现 6 个 `_logs` debug 日志：
  - 4 个时间戳为 2026-12-21T11:36Z 的日志属于框架/插件启动（`npx chatcut-desktop-mcp`、`npx jianying-mcp`、`npm view @pippit-dev/cli`），不属于本任务，**未删除、未改动**。
  - 2 个时间戳为 2026-12-21T11:40:25Z–11:40:26Z 的日志由本任务基线阶段的只读探测命令 `npm config get registry`、`npm config get cache` 产生（在环境重定向前），分别为 1,550 B 与 1,544 B，合计 3,094 B。已按内容确认归属，执行永久删除（不进入回收站），并逐项验证不存在；删除前 SHA-256 记录在 `evidence/external_write_post_check.json`。
- 同目录 `_cacache`、`_npx`、`_update-notifier-last-checked` 与剩余 4 个框架日志均保持原状；本任务 `npm ci`、环境检查、Smoke Test 均显式将 cache/temp 指向 G 盘 worktree，未在 C 盘产生依赖缓存或项目文件。
- 另检查方案中提到的旧默认路径 `C:\Users\lms89\AppData\Local\npm-cache`：目录存在，顶层为 `_cacache`、`_logs`、`_update-notifier-last-checked`；`_logs` 中无任务时间窗内新日志，顶层无任务关键词命中，未删除任何内容。

## 7. 存储检查结论

最终存储检查全部通过（`final_checks_pass=true`）：项目根 3.021 GB < 3.2 GB 预警线，worktree 0.370 GB 在 0.3–1 GB 目标内，G 盘可用 26.086 GB ≥ 10 GB，`.tasktmp` 已清除，`.remotion`/`.cache` 不存在，Smoke 临时产物已清理。任务相关项目外残留为 0（已披露并删除的 3,094 B 日志除外）。但因存在 3.699 GB > 3.5 GB 硬上限的瞬时超限记录，按严格治理标准 **STORAGE_GOVERNANCE: FAIL**，等待独立审核评估是否接受该已修复偏差。