# 安装后环境验证报告（WP-04 A/B）

- 状态：**ENVIRONMENT: PASS**
- 任务：`TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01`
- 主要证据：`evidence/environment_checks.json`（`pass=true`，SHA-256 `60b1ab5b948d453518828bca2023ad0703e7d398aee6b137ff81933af5ce6895`）、`evidence/post_install_state.json`、`evidence/logs/`

## 1. 版本验证（A）

| 工具/组件 | 锁定/预期 | 实测 | 结果 |
|---|---|---|---|
| Node.js | `22.23.2` | `v22.23.2` | PASS |
| npm | `10.9.8` | `10.9.8` | PASS |
| Python（辅助脚本环境） | `3.13.16` | `Python 3.13.16` | 一致 |
| Git | 环境记录 | `git version 2.56.0.windows.3` | 记录 |
| Blender | `4.5.10 LTS` | `Blender 4.5.10 LTS`（build 2026-05-19，hash `6dc0b208d1b5`） | PASS |
| FFmpeg | `9.1` | `ffmpeg version 9.1-full_build-www.gyan.dev` | PASS |
| Chrome（渲染浏览器） | 既有系统 Chrome | `Google Chrome 159.0.8154.108` | 可用 |
| Remotion 四包 | `4.0.550` | `4.0.550` | PASS |
| `@remotion/three` | `4.0.550` | `4.0.550` | PASS |
| React / React DOM | `18.3.1` | `18.3.1` | PASS |
| Three.js | `0.160.0` | `0.160.0` | PASS |
| `@react-three/fiber` | `8.18.0` | `8.18.0` | PASS |
| TypeScript | `5.6.3` | `5.6.3` | PASS |
| `@types/react` | `18.3.12` | `18.3.12` | PASS |
| `@types/react-dom` | `18.3.1` | `18.3.1` | PASS |
| `@types/three` | `0.160.0` | `0.160.0` | PASS |

版本原始日志：`evidence/logs/version_node.log`、`version_npm.log`、`version_python.log`、`version_git.log`、`version_blender.log`、`version_ffmpeg.log`、`version_chrome.log`。

### 1.1 直接依赖版本明细

| 包 | 已安装 | 预期 | 匹配 | license |
|---|---|---|---|---|
| `remotion` | `4.0.550` | `4.0.550` | 是 | `SEE LICENSE IN LICENSE.md` |
| `@remotion/cli` | `4.0.550` | `4.0.550` | 是 | `SEE LICENSE IN LICENSE.md` |
| `@remotion/renderer` | `4.0.550` | `4.0.550` | 是 | `SEE LICENSE IN LICENSE.md` |
| `@remotion/three` | `4.0.550` | `4.0.550` | 是 | `MIT` |
| `react` | `18.3.1` | `18.3.1` | 是 | `MIT` |
| `react-dom` | `18.3.1` | `18.3.1` | 是 | `MIT` |
| `three` | `0.160.0` | `0.160.0` | 是 | `MIT` |
| `@react-three/fiber` | `8.18.0` | `8.18.0` | 是 | `MIT` |
| `typescript` | `5.6.3` | `5.6.3` | 是 | `Apache-2.0` |
| `@types/react` | `18.3.12` | `18.3.12` | 是 | `MIT` |
| `@types/react-dom` | `18.3.1` | `18.3.1` | 是 | `MIT` |
| `@types/three` | `0.160.0` | `0.160.0` | 是 | `MIT` |

注：上表直接依赖版本与 `evidence/environment_checks.json` 中 `direct_package_versions` 的 `expected_version` / `installed_version` 逐项核对，`matches` 均为 `true`。

Remotion 4.0.550 为自定义许可（包 `license` 字段 `SEE LICENSE IN LICENSE.md`）。用户本轮已确认使用主体为个人（Individual）；本报告只记录该事实，不扩展为其他主体或通用免费结论。

## 2. 依赖完整性（B）

`evidence/environment_checks.json` 的 14 项检查全部为 `true`：

| 检查 | 结果 | 说明 |
|---|---|---|
| `node_version_locked` | true | `v22.23.2` 与方案一致 |
| `npm_version_locked` | true | `10.9.8` 与方案一致 |
| `all_direct_versions_match` | true | 12 个直接依赖版本全部匹配 |
| `no_unexpected_lock_drift` | true | lock 非 root 条目 316；`node_modules` 实际存在 267；缺失 49 项全部为 `optional: true` 的平台相关包；非可选缺失为 0；版本冲突为 0 |
| `package_json_unchanged` | true | SHA 与基线和安装前一致 |
| `package_lock_unchanged` | true | SHA 与基线和安装前一致 |
| `npm_ls_depth0_exit0` | true | 顶层 `npm ls --depth=0` exit 0，12 个直接依赖均解析 |
| `npm_ls_all_exit0` | true | `npm ls --all` exit 0，549 行输出；无 `extraneous` / `invalid` / `missing` / `problem` |
| `require_resolve_exit0` | true | `remotion`、`@remotion/cli`、`@remotion/renderer`、`@remotion/three`、`react`、`react-dom`、`three`、`@react-three/fiber`、`typescript` 均可解析 |
| `tsc_no_emit_exit0` | true | 既有工程 `tsc --noEmit` exit 0 |
| `remotion_versions_exit0` | true | `remotion versions` exit 0 |
| `remotion_versions_contains_4_0_550` | true | 输出包含 `4.0.550`，且 “All packages have the correct version.” |
| `remotion_compositions_exit0` | true | 使用系统 Chrome 与 `--bundle-cache=false` 时 exit 0 |
| `remotion_compositions_lists_PipelineValidation` | true | 列出既有 composition：`PipelineValidation 30 1920x1080 360 (12.00 sec)` |

原始日志：

- `evidence/logs/npm_ls_depth0.log`（exit 0，3.760 秒）
- `evidence/logs/npm_ls_all.log`（exit 0，3.489 秒，549 行，无异常标记）
- `evidence/logs/node_require_resolve.log`（exit 0，0.144 秒）
- `evidence/logs/tsc_no_emit.log`（exit 0，4.952 秒）
- `evidence/logs/remotion_versions.log`（exit 0，含 `4.0.550`）
- `evidence/logs/remotion_compositions.log`（exit 0，42.878 秒）
- `evidence/logs/remotion_compositions_attempt1_headless_shell_fail.log`（首次尝试失败，exit 1，69.438 秒，保留为偏差证据）

## 3. Remotion 运行路径说明与偏差

1. **首次 `compositions` 失败**：命令 `remotion compositions src/index.ts` 未指定浏览器时，Remotion 4.0.550 自动下载 Chrome Headless Shell 到 `node_modules/.remotion`（131.1MB 压缩包，展开 317,670,442 B / 20 文件），随后在 Windows 上 spawn 失败（ENOENT，exit 1，耗时 69.438 秒）；webpack 同时生成 `node_modules/.cache`（283,064,337 B / 2 文件）。失败日志已保留，缓存已清理（`evidence/remotion_cache_cleanup.json`）。
2. **成功路径**：使用本机既有 Chrome：
   `--browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe --bundle-cache=false`，并将 `TEMP`/`TMP` 指向 G 盘 worktree 内 `.tasktmp/temp`。命令 exit 0，耗时 42.878 秒，列出 `PipelineValidation`，未重新生成 `.remotion` 或 `.cache`。
3. **对后续阶段的运行约束记录**：Stage36 后续若在 Windows 本机执行 Remotion，必须显式指定 `--browser-executable`（或同等浏览器配置）并使用 `--bundle-cache=false`，避免再次触发外部 Headless Shell 下载缓存膨胀；本任务不修改全局配置、不持久化浏览器二进制到项目外。该约束已写入记录供独立审核和后续任务引用。

## 4. ENVIRONMENT 结论

版本全部与锁定基线一致，依赖树完整且无严重冲突、无未预期版本漂移，TypeScript 与 Remotion 均可正常解析和加载。判定 **ENVIRONMENT: PASS**。最小功能 Smoke Test 与最小渲染结果见 `SMOKE_TEST_REPORT.md`；存储治理按瞬时超限单独判 FAIL，见 `STORAGE_RECHECK.md`。