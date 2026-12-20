# Stage36 技术环境审计（TECHNICAL_ENVIRONMENT_AUDIT）

- 任务：`TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01`（WP-04）
- 审计时间：2026-12-20（本地，UTC+8）
- 机器/环境：本地 Windows PC（`client:582478:2099420047868892`），PowerShell 7.6.4，项目仅在 G 盘
- 证据根目录：`experiments/Stage36Preflight/evidence/`；机器可读汇总：`evidence/environment_checks.json`
- 原则：只记录实际执行与实测结果；**软件可用 ≠ 整个生产流程已验证**；本轮所有测试均为预检 smoke 或归档只读验证，不是 Stage36 正式验收。

## 1. 软件与版本实测

| 软件/依赖 | 实际路径/来源 | 实测版本 | 状态 | 说明 |
|---|---|---|---|---|
| Blender | `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe` | **4.5.10 LTS**（hash `6dc0b208d1b5`，build 2026-05-19） | **AVAILABLE**；**TESTED**（Eevee/Cycles CPU smoke、只读打开 Stage25 `.blend`） | Cycles CPU 可后台渲染；CUDA/OPTIX 设备已检测到，但 GPU 渲染本轮 **NOT_TESTED** |
| Cycles | Blender 4.5.10 内置 | 同上 | **AVAILABLE**；CPU **TESTED smoke**；GPU **NOT_TESTED** | 检测到 `NVIDIA GeForce GTX 1060 6GB (CUDA/OPTIX, use true)`、`Intel Core i7-7700 CPU`；本轮渲染选择 CPU（`compute_device_type=NONE, device=CPU`） |
| Chrome | `C:\Program Files\Google\Chrome\Application\chrome.exe` | **159.0.8154.108** | **AVAILABLE**；**TESTED smoke** | Headless new + `--remote-debugging-port=0` + CDP；WebGL2 经 **SwiftShader 软件路径**可用，不代表硬件 GPU 性能 |
| Three.js（归档 vendor） | `origin/archive/stage35-ero-07:experiments/TerrainFoundation10/visualization/threejs/vendor/three.module.js` | **r160**（`REVISION='160'`；MIT 头已验证） | **AVAILABLE**；**TESTED smoke** | 归档 blob 1,272,972 B / SHA-256 `76dea815...`；工作区 CRLF 检出 1,326,016 B；无 npm 下载 |
| FFmpeg / ffprobe | 系统 PATH | **9.1-full_build-www.gyan.dev** | **AVAILABLE**；**TESTED** | 3 帧 smoke 编解码 + Stage35 归档 45 s 成片完整解码均成功 |
| Node.js（PATH） | `...\sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\node\node.exe` | **v22.23.2** | **AVAILABLE**；预检脚本使用 | 与 Program Files 版本双轨，生产版本尚未锁定 |
| Node.js（Program Files） | `C:\Program Files\nodejs\node.exe` | **v26.11.1** | **AVAILABLE**；本轮未用于脚本 | Stage36 启动前需明确锁定哪个 Node 版本及原因 |
| npm | 随 Node 环境 | **10.9.8** | **AVAILABLE** | **未执行 npm install**；无 node_modules；遵守 WP-07 禁止提前下载大量依赖 |
| Python | 系统/Blender 内置 | 系统 **3.13.16**；Blender 内置 **3.11.11** | **AVAILABLE** | Blender smoke 使用内置 Python |
| Git | 系统 PATH | **2.56.0.windows.3** | **AVAILABLE** | 仅只读查询/提交本任务分支；未改历史 |
| Remotion / React | 仅归档模板 `experiments/TerrainFoundation10/visualization/remotion/package.json` 声明 `remotion ^4.0.550`、`react ^18.3.1`；历史 Stage35 报告记录执行版本 4.0.550 / 18.3.1 | 当前环境**无安装版本** | **UNAVAILABLE（当前运行）**；**NOT_TESTED** | 当前 preflight worktree 无根 `package.json`、无归档 remotion package 检出、无 `node_modules`、无 `remotion` CLI；`require.resolve('remotion')` 返回 `MODULE_NOT_FOUND`；第三方许可条款未本地核验（`REM-LIC-001` PENDING） |
| 操作系统/磁盘 | Windows；`G:` | 检查时 `G:` Used 125,519,147,008 B / Free 23,059,873,792 B | — | 系统 `TEMP/TMP=E:\Temp`，本轮测试显式重定向到项目 worktree `.scratch\tmp` |

来源：`evidence/logs/remotion_dependency_check.log`、`evidence/threejs_smoke_result.json`、`evidence/environment_checks.json`。

## 2. 实际执行的测试与退出码

> 说明：退出码为实际命令执行结果；Blender/FFmpeg 日志与结果文件已落盘。所有测试均未修改任何归档资产（Stage25 `.blend` 打开前后 SHA-256 一致）。

| 测试 ID | 测试内容 | 实际命令/脚本（摘要） | 退出码 | 结果与证据 |
|---|---|---|---|---|
| ENV-T01 | Blender Eevee Next 静态 smoke | `blender.exe -b --python scripts/blender_smoke.py -- --mode eevee --outdir evidence/blender_smoke/eevee` | **0** | PASS(smoke)：`BLENDER_EEVEE_NEXT`，160×90，64 samples，1.849 s，输出 `eevee_static.png` 12,647 B / SHA-256 `1b900f0a...f016d2`；日志 `logs/blender_eevee.log` |
| ENV-T02 | Blender Cycles 静帧 smoke（CPU） | `blender.exe -b --python scripts/blender_smoke.py -- --mode cycles --outdir evidence/blender_smoke/cycles --samples 8` | **0** | PASS(smoke)：Cycles CPU，160×90，8 samples，0.313 s，输出 `cycles_static.png` 27,315 B / SHA-256 `0f25e061...956d3b`；检测到 GTX 1060 CUDA/OPTIX；日志 `logs/blender_cycles.log` |
| ENV-T03 | Blender Cycles 3 帧序列 smoke | `blender.exe -b --python scripts/blender_smoke.py -- --mode sequence --outdir evidence/blender_smoke/sequence --samples 8` | **0** | PASS(smoke)：帧 1–3，12 fps，160×90，CPU，总耗时 0.45 s，3 张 PNG 各 27,313 B；日志 `logs/blender_sequence.log` |
| ENV-T04 | 只读打开 Stage25 归档 `.blend` | `blender.exe -b "...\experiments\BridgeFoundation01\assets\BRIDGE01_stage25_library.blend" --python-expr <只读统计>` | **0** | PASS：9 collections / 1596 objects / 1594 meshes / 2 empties / **0 cameras / 0 lights** / 45 materials；打开前后 SHA-256 均 `1bfb62a4...a5d51d`；日志 `logs/blender_open_stage25_blend.log` |
| ENV-T05 | Three.js r160 加载 + WebGL2 + 相机位移 smoke | `node scripts/three_smoke.mjs`（本地 HTTP server + Chrome headless CDP + SwiftShader） | **0**（脚本 `ok=true`） | PASS(smoke)：`three_revision=160`；WebGL2；两个相机位置 `[3,3,4]` / `[-3.2,2.2,3.6]` 的 `frame_checksum` 由 1674717485 变为 672701219（`camera_motion_changed_pixels_checksum=true`）；结果 `threejs_smoke_result.json`、日志 `logs/threejs_smoke.log` |
| ENV-T06 | FFmpeg 3 帧 encode/decode smoke | `ffmpeg` 编码 3 张 PNG 为 `smoke_3frame.mp4`；`ffprobe`；`ffmpeg -v error -i ... -f null -` | **0 / 0** | PASS：H.264、160×90、12/1、3 帧；解码退出 0，stderr 0 字节；`smoke_video_ffprobe.json`、`logs/ffmpeg_encode_smoke.log`、`logs/ffmpeg_decode_smoke.log` |
| ENV-T07 | Stage35 45 s 归档成片 ffprobe + 完整解码 | `ffprobe` / `ffmpeg -v error -i "...\stage35_lesson_full_45s.mp4" -f null -` | **0** | PASS：SHA-256 `cb90f6b6...a5e05191`；H.264 1920×1080、30/1 fps、1350 帧、45.000 s；完整解码退出 0、stderr 0 字节；`stage35_video_ffprobe.json`、`logs/ffmpeg_full_decode_stage35.log` |
| ENV-T08 | 远程基线与归档关键资产哈希核验 | `scripts/build_preflight_data.mjs`（`git ls-remote --heads origin`、`git show ref:path` 重算 SHA-256） | **0** | PASS：6 项基线 SHA 全匹配；关键归档 SHA 全匹配预期；详见 `git_baseline.json`、`archive_protection.json` |
| ENV-T09 | Remotion 依赖现状检查（只读） | 检查 package.json / node_modules / PATH / `require.resolve('remotion')` | **0**（检查命令成功，结论为缺失） | `remotion_cli_on_PATH=False`；`require.resolve('remotion')` → `NOT_FOUND:MODULE_NOT_FOUND`；日志 `logs/remotion_dependency_check.log` |

## 3. 未执行测试与原因（NOT_RUN / NOT_TESTED）

| 未执行项 | 状态 | 原因 |
|---|---|---|
| **Remotion 视频输出**（Stage36 或 smoke） | **NOT_RUN** | 当前环境无 Remotion/React 运行时（无 package.json/node_modules/CLI，模块解析失败）；WP-07 禁止提前下载大量依赖；Remotion/React 第三方许可未本地核验（PENDING）。Stage35 历史成片只能作为历史归档参考，不能算当前环境测试通过 |
| **Cycles GPU（CUDA/OPTIX）实际渲染** | **NOT_RUN** | 仅检测到 GTX 1060 6GB CUDA/OPTIX 设备；本轮只执行 CPU Cycles 渲染；不能把设备检测当作 GPU 渲染已验证；Stage35 历史 GPU 2 帧是归档证据，不是本轮重测 |
| **Blender → Three.js Stage36 资产传递** | **NOT_RUN** | 尚无 Stage36 场景/契约；本轮仅完成 Stage25 归档 `.blend` 只读打开与 Three.js r160 vendor smoke，不等价于资产转换验证；尚未选择/验证 Stage36 导出格式（JSON/glTF 等） |
| **Blender → Remotion 视频交付方案** | **NOT_RUN** | 依赖 Remotion 运行时缺失与 Stage36 资产未创建；仅预检生成 3 帧 smoke MP4 与 Stage35 成片完整解码 |
| **Stage36 跨软件关键资产一致性检查** | **NOT_RUN** | 无 Stage36 资产/场景；设计见 `VALIDATION_MATRIX.md`（TV-08/TV-09） |
| **Stage36 相机运动验收** | **NOT_RUN** | 仅 Three.js 两个相机位置 smoke；无 Stage36 4 类机位/时间曲线/截图与判定报告 |
| **Stage36 Blender 关键帧/动画导出** | **NOT_RUN** | 无 Stage36 Blender 场景/动画；Stage25 `.blend` 只读且无 camera/light，本轮未制作动画 |
| **Stage36 契约/负向/人工视觉验收** | **NOT_RUN** | Stage36 未启动；不创建 `experiments/BridgeProduction01/` 或开发分支 |

## 4. 两条交付链与缓存/存储可行性评估

### 4.1 Blender → Three.js

- **已有基础**：Blender 4.5.10 可后台运行；Stage25 归档 `.blend` 可只读重开并枚举对象；Three.js r160 MIT 已 vendored 在 Stage35 归档中；Chrome headless + WebGL2 SwiftShader 可加载 ES module 并渲染两帧。
- **尚未验证**：Stage36 的导出格式（JSON schema 或 glTF 等）未选定/未测试；Blender→Three.js 对象名/层级/单位/材质/坐标映射与误差预算未在 Stage36 资产上实测；SwiftShader 不等同于真实 GPU 渲染；Three.js 场景并非从 Blender 自动导出。
- **结论**：**AVAILABLE（组件可用） / NOT_TESTED（Stage36 端到端传递）**。需要在 Stage36 启动后按 `VALIDATION_MATRIX.md` TV-04/TV-08/TV-09 验证，不能提前声称链路成立。

### 4.2 Blender → Remotion

- **已有基础**：FFmpeg 编码/解码、Stage35 历史 45 s MP4 完整解码、Stage35 归档 Remotion 模板源码/package.json（4.0.550/18.3.1 历史记录）。
- **尚未验证**：当前环境 **未安装 Remotion/React**，无 node_modules/lockfile；Remotion/React 许可条款未本地核验；Blender 渲染帧/离线 Three.js 片段进入 Remotion 的路径（OffthreadVideo/Img）未运行；Node v22/v26 双轨未锁定；无音频素材与许可。
- **结论**：**PARTIAL（仅 FFmpeg/Chrome/归档模板可用） / Remotion runtime UNAVAILABLE / 输出链 NOT_RUN**。不得把 Stage35 历史成片当作 Stage36 链路已验证。

### 4.3 渲染缓存与中间文件存储策略

- 唯一工作盘为 `G:` 项目根目录；本任务 worktree 位于 `G:\...\.worktrees\stage36-preflight-asset-lock-01`；系统 `TEMP/TMP=E:\Temp`，所有预检测试显式重定向至 worktree `.scratch\tmp`，未在 E 盘写入项目临时/缓存。
- 未安装依赖、未生成 `node_modules`；预检测试产物很小（`evidence/` 下 PNG/MP4 合计约 130 KB 级别，不含日志），无长期渲染缓存。
- 后续 Stage36 需约定：临时渲染/测试缓存生命周期、每次任务结束清理本任务临时工作区、正式归档不保留多份完整验证 Worktree（见 `storage-policy-compliance` 与 `00_Overview/AGENT_WORKSPACE_STORAGE_POLICY.md` 既有规则）。
- 当前项目根实测（含 `.worktrees` 与本任务 worktree/.scratch）约 **1,523,543,881 B / 6,915 文件**（`Get-ChildItem -Recurse -Force -File`），清理 `.scratch` 与提交前会有小幅变化；不把该数值当作清理任务基线。

## 5. 结论

- **AVAILABLE**：Blender 4.5.10 LTS、Cycles（CPU 实测；GPU 设备检测到但未渲染）、Chrome 159、Three.js r160 vendor、FFmpeg 9.1、Node/npm、Python、Git。
- **TESTED（仅预检 smoke/归档只读）**：ENV-T01～T08。
- **UNAVAILABLE（当前运行）/ NOT_RUN**：Remotion/React 运行时、Remotion 视频输出、Cycles GPU 实际渲染、Blender→Three.js Stage36 资产传递、Blender→Remotion 交付链、Stage36 跨引擎一致性与全部 Stage36 正式验收测试。
- **软件环境并未证明整个生产流程已验证**；当前不具备“Remotion 成片可执行”的实测条件，核心门槛 G4 只能判 `PARTIALLY_MET`。