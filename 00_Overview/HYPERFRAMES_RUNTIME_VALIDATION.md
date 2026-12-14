# HyperFrames 官方运行时验证（Stage 11）

> 证据等级：官方 CLI 执行结果 **VERIFIED**（有真实 CLI 输出、报告 JSON、snapshot PNG、render MP4）；
> 官方与自研对比结论 **DERIVED**；性能与工程化结论 **UNVERIFIED**（小规模验证，未做基准）。

**关键区分**：本节所有"官方"结论只来自 `experiments/HyperFramesRuntimeValidation01/` 中真实执行的 `hyperframes@0.10.43` CLI。第十阶段的自研适配器结果不得计入此处。

## 1. 安装与环境

| 项 | 值 |
|---|---|
| 包 | `hyperframes@0.10.43`（npm latest，精确版本 `--save-exact`，未用 `-y`） |
| 许可 | Apache-2.0 |
| 来源 | `https://registry.npmjs.org/` |
| Node | 本机 v22.23.4（要求 ≥22.19.0，满足） |
| 隔离 | 独立目录 `experiments/HyperFramesRuntimeValidation01/`，独立 `package.json`+lockfile；未改根目录、未升级现有 Node/Remotion/Three.js、未装 Skills、未改全局环境 |
| 依赖 | 安装 78 包；`puppeteer-core` 不自动下载 Chrome；doctor 显示首次 render 会下载 chrome-headless-shell 158 |

`doctor`：Required checks passed；5 项 optional 未满足（whisper/TTS/BGM/Docker 等，与本阶段无关）。FFmpeg 9.1、FFprobe、Node、CLI binary 均 ✓。

## 2. 已真实执行的官方命令

| 命令 | 结果 |
|---|---|
| `hyperframes --version` | `0.10.43` |
| `hyperframes doctor` | 必要检查通过 |
| `hyperframes init minimal --example blank --non-interactive --skip-skills` | 创建最小 composition（index.html/hyperframes.json/meta.json） |
| `hyperframes lint minimal` | 0 errors, 0 warnings |
| `hyperframes check minimal --json` | `ok:true`，`browserSkipped:false`；1 个 `sweep_static` 警告（空白模板无运动，预期） |
| `hyperframes lint hf3d_index.html` | 0 errors, 0 warnings |
| `hyperframes check official --json` | `ok:true`，`lint.errorCount=0`、`runtime.errorCount=0`、`layout.errorCount=0`、`layout.warningCount=0` |
| `hyperframes snapshot official --at 1,2,4` | 4 张 PNG（含自动 end-of-timeline 帧）+ contact-sheet |
| `hyperframes snapshot official --at 4,1,4 --no-end` | 乱序 + 重复时间点验证 |
| `hyperframes render official --fps 24 --workers 2` | 见下 |
| 负面测试 `lint negative_missing_timing` | **2 errors + 1 warning**：`missing_timeline_registry`、`root_composition_missing_duration_source`、`missing_data_no_timeline` |

所有 CLI 输出保存在 `experiments/HyperFramesRuntimeValidation01/validation/`。

## 3. Three.js 官方组合验证

- composition：`official/index.html`，根元素 `data-composition-id="main"`、`data-duration="6"`、`data-fps="24"`、1280×720、`data-no-timeline`。
- 资源：`official/hf3d/src/{three.min.js,coordinate_adapter.js,geneva_geometry.js,scene_builder.js,frame_driver.js}` + `official/hf3d/scene/geneva_data.js`（从 Stage 11 自研目录复制，**没有重写运动学**）。
- 官方机制：`window.__hf.buildReady` promise + `hf-seek` 事件 + `event.detail.waitUntil(promise)`；只在 seek 回调里 `poseAt(t)` 与渲染，无 render loop、无 wall-clock timer。
- 机械运动：`poseAt(t)` 调用 `FrameDriver.applyFrameState(data.frames[frame], ctx)`，frame 由 `t × fps` 绝对计算。GSAP 不参与机械运动（本 composition 不加载 GSAP）。

### 3.1 关键证据

- `snapshot --at 2s`：HUD 显示 `frame 048/144 phase dwell input 255° output -90°`，画面为真实三维槽轮（4 槽、轴、底板、曲柄）。
- `check official --json`：`ok:true`, lint/runtime/layout 全 0 error、0 warning。
- 乱序重复：`--at 4,1,4` 的第 1 张与第 3 张（同为 4s）像素差 `bbox=None`（完全一致），且与 1s 帧不同。证明官方逐帧定位无状态依赖。
- 官方 render 输出：`official/official_geneva_6s.mp4`（详见 `validation/OFFICIAL_RUNTIME_RESULTS.json`）。

## 4. 官方 vs 自研 adapter（分离记录）

| 维度 | 官方 HyperFrames | 自研 adapter（Stage 10/11 本地） |
|---|---|---|
| 执行环境 | `hyperframes@0.10.43` CLI + 其下载的 headless Chrome | 本机 Chrome headless + FFmpeg |
| 帧定位 | `hf-seek` 事件 → `poseAt(t)`；渲染器框架管理 seek 顺序 | `?frame=N` URL 参数 → `evaluate_frame()` |
| 机械数据源 | 同一 stage-10 `geneva_data.js` | 同一 stage-10 `geneva_data.js` |
| 三维渲染 | 同一 Three.js 0.160.1 + 同一场景模块 | 同左 |
| 自动 QA | `lint` / `check`（含 runtime、layout、motion、WCAG） | 自研 `run_qa.py` + 浏览器 11 项 |
| 负面测试 | 能发现缺 `__timelines` / 缺 `data-duration`（2 error + 1 warning） | 自研测试覆盖确定性，无 lint 能力 |
| 独立性验证 | 乱序 snapshot 4,1,4 像素一致 | 10 帧 ×2 独立 Chrome 进程哈希一致 |
| 依赖成本 | 78 npm 包 + 首次下载 chrome-headless-shell | 零第三方安装，复用系统 Chrome |

结论：两者在"机械状态由 Python 绝对帧数据提供 + Three.js 渲染"上等价；差异在编排/QA 层。官方提供 lint/check/负面检测与多 worker 渲染，自研提供零依赖与可审计的极简链路。

## 5. 采纳建议

- **建议纳入**：官方 `lint`/`check` 作为交付前质量闸门（尤其负面检测能力是自研 QA 缺失的）。
- **条件纳入**：`snapshot`/`render` 作为可选渲染通道；需接受首次 Chrome 下载与 npm 依赖维护成本。
- **不采纳**：用官方 GSAP/CSS 时间线生成机械运动；机械运动永远由 `evaluate_frame()` 提供。
- **不采纳**：安装全部 Skills 与无关插件；本阶段只用最小 CLI。
- **待验证**（UNVERIFIED）：多 worker 跨进程像素一致性、长时间渲染稳定性、与 Remotion 的同环境基准。

## 6. 已知问题与处理

1. 单文件模式 `snapshot hf3d_index.html` 出现 "No composition found ... No index.html"，但快照仍生成；改用标准目录项目 `official/` 后消息消失。结论：官方偏好目录型 composition。
2. 空白模板 check 的 `sweep_static` 警告是预期的（模板无运动），加 `data-no-timeline` 后消失。
3. 官方渲染器 frozen clock 机制：`Date.now()`/`performance.now()` 在 render 期间返回 seek 时间；composition 未用任何 wall-clock 计时，符合要求。
4. 首次 render 下载 chrome-headless-shell 属官方 CLI 行为，在隔离目录缓存；未改全局环境。
