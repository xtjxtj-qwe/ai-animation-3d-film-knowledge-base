# Stage36 依赖安装与环境验证交付说明

- 任务：`TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01`
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 已审核依赖方案基线分支：`audit/stage36-license-dependency-fix-01`
- 基线 SHA：`1c50140e18859b40b95690c40bcbe2b92e66b815`
- 任务分支：`audit/stage36-dependency-installation-01`
- 任务 worktree：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-dependency-installation-01`
- 交付目录：`experiments/Stage36DependencyInstallation/`

## 最终判定

| 项目 | 判定 | 说明 |
|---|---|---|
| INSTALLATION | **PASS** | `npm ci --ignore-scripts=false` exit 0，267 包；`package.json`、`package-lock.json` 未改；12 个直接依赖版本精确匹配。 |
| ENVIRONMENT | **PASS** | Node/npm/Blender/FFmpeg/Chrome 与锁定基线一致；依赖树、解析、TypeScript、Remotion 版本与 compositions 检查全部通过。 |
| SMOKE_TEST | **PASS** | Three.js 最小场景、`@remotion/three` 导入、TS 编译、Remotion 最小渲染、FFmpeg 编解码、Blender 后台启动全部实际执行通过。 |
| STORAGE_GOVERNANCE | **FAIL** | 最终状态 3.021GB 已回到 3.2GB 预警线下且临时产物已清理，但首次 Remotion 尝试触发了自动下载 Headless Shell 与 webpack 缓存，导致项目根瞬时峰值 3.699GB，超过 3.5GB 硬上限；已如实披露并清理，严格按硬上限判 FAIL。 |
| HISTORICAL_PROTECTION | **PASS** | main、Stage24、Stage25、Stage35 归档、依赖方案基线远程 refs 全部匹配；GAP 文件 blob 与基线字节一致；无 `learning/bridge-production-01`。 |
| STAGE36_WAVE1 | **NOT_AUTHORIZED** | 本任务仅完成依赖安装与环境验证，不代表 Stage36 已启动，不制作正式课程或作品。 |

## 范围声明

本任务只执行 Stage36 正式学习启动前的依赖安装与环境验证，不创建 `learning/bridge-production-01`，不启动 Stage36 Wave1，不制作正式课程或正式资产，不修改 `main`、Stage24/25/35 归档或任何 GAP，不擅自归档 Stage36。

## 交付文件

| 文件 | 内容 |
|---|---|
| `README.md` | 本说明与最终判定。 |
| `INSTALLATION_REPORT.md` | 已审核方案复核、安装前后状态、实际安装过程与偏差。 |
| `ENVIRONMENT_VALIDATION_REPORT.md` | 版本、依赖完整性、锁文件一致性与 Remotion/Chrome 运行说明。 |
| `SMOKE_TEST_REPORT.md` | 最小功能 Smoke Test 与最小渲染验证结果。 |
| `STORAGE_RECHECK.md` | 存储预算、瞬时超限披露、清理与项目外写入检查。 |
| `INSTALLATION_LOG.md` | 任务执行时间线、命令、环境重定向与结果。 |
| `ROLLBACK_INSTRUCTIONS.md` | 仅回滚本次依赖安装与任务提交的安全步骤。 |
| `EVIDENCE_MANIFEST.json` | 证据清单：相对路径、精确字节数、SHA-256、类别与验证状态。 |
| `evidence/` | 安装、版本、检查、清理、Smoke Test、存储与保护检查的 JSON 与原始命令日志。 |
| `scripts/` | 可复现本次状态采集、环境检查、Smoke Test、最终审计与清单生成脚本。 |

## 关键事实

- 依赖安装目标：`experiments/Stage36PipelineValidation/src/remotion/`，所有缓存/TEMP/TMP 重定向到 worktree 内 `.tasktmp/`，仅使用 G 盘。
- 锁文件安装结果：`added 267 packages in 57s`，耗时 59.226 秒；`package.json` SHA-256 保持 `9f26836f690b81ae8794c3823e7c07b8b7e604910ae6a445d39171274731583c`，`package-lock.json` SHA-256 保持 `038fdccdc5d874c60fb6a827136544c492bd769e5e7ecf4fe83c9cecf5ae70b5`。
- 最小 Remotion 渲染：320×180、10fps、6 帧、0.600 秒、H.264、无音轨；输出 `evidence/smoke/stage36_smoke.mp4`（6,348 字节，SHA-256 `0eb868be8478e2ae352ff55803a26e36005d7df8e30becb8199c021fbfb592e6`），FFmpeg 全量解码 exit 0。
- Remotion 4.0.550 为自定义许可（包 `license` 字段为 `SEE LICENSE IN LICENSE.md`）；按用户本轮确认，使用主体为个人（Individual）。本记录仅适用于该主体，不扩展为通用免费授权。
- Git 提交说明：交付文件中的基线为 `1c50140e18859b40b95690c40bcbe2b92e66b815`；本任务提交及最终分支 HEAD 以任务完成消息与推送后 `git ls-remote` 为准，不在交付文件内自引用自身提交 SHA。