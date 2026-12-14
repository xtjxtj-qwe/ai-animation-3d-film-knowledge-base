# HyperFrames 官方渲染链路故障排查（Windows / 沙箱环境）

> 状态：VERIFIED（环境阻断与处置在本机实测复现并修复） / DERIVED（日志阶段判读） / UNVERIFIED（其他主机与 CI）
> 适用版本：hyperframes CLI 0.10.43–0.10.44（npx 最新）；Node.js v22.23.4（win32 x64）；FFmpeg/ffprobe 9.1-full_build；Three.js r160
> 首次记录：2026-12-14（第十二阶段 Task 4）；证据目录 `experiments/MechanicalAnimationGeneralization01/validation/`

---

## 1. 为什么需要这条条目

第十一阶段把官方 `render` 记为 FAIL_ENVIRONMENT（Chrome GPU 崩溃 + 沙箱 `reg.exe` 黑名单），但只留下结论，没有可复用的判读方法。第十二阶段重跑时出现了**同一根因、不同退出码、不同报错文案**的变体，如果只按上次的字符串匹配去套，会误判为"项目代码坏了"。本条目把链路阶段、失败模式、归因与处置固化下来。

**核心原则**：官方 render 的成败必须由**官方 CLI 的退出码 + 官方日志阶段 + 官方产物 ffprobe** 三者共同证明。任何"自研逐帧截图 → ffmpeg 合成"的产物都不得写成官方 render 成功。

---

## 2. 官方链路阶段与日志判读

`npx hyperframes render <project> --fps 24 --workers 1 --no-browser-gpu --output out.mp4` 的进度码（`@hf-progress` 行内的 `code` 字段）：

| code | 含义 | 本机典型耗时（144 帧 / 1280×720） |
|------|------|-----------------------------------|
| `compile` | 解析 composition、编译页面 | 0.4–3.7 s |
| `extract_video` | 抽取页面内嵌视频 | 0.0 s（本项目无内嵌视频） |
| `process_audio` | 音频轨处理 | 0.0 s（无音轨） |
| `start_browsers` | 启动浏览器 + GPU 探测 | < 0.2 s |
| `capture` | **逐帧截图捕获**（本机为 screenshot capture / software gpu） | 14.5 s（geneva）、73.8 s（slider，重跑时系统负载高） |
| `encode` | 边捕获边编码（日志标注 `encode (during capture)`） | 与 capture 重叠，不额外计时 |
| `assemble` | 封装成 mp4 | 0.2–0.5 s |

成功判据（三条同时满足，缺一不可）：

1. 进程 `exit=0`；
2. 日志出现 `100%  Render complete` 与 `@hf-result {"operation":"render",...}`；
3. 产物存在且 ffprobe 与规格一致（本例 `h264 / 1280×720 / yuv420p / 24-1 / 144 帧 / 6.000000 s`）。

失败判据：出现 `Unknown flag`、`Browser ... crash`、`Render failed`、或 `exit != 0`。**`@hf-progress` 停在 capture 且无 `assemble`** 时，先查浏览器，不要先怀疑动画数据。

---

## 3. 失败模式表（按本机实际发生顺序）

| # | 现象（原始文案） | 归因 | 处置 | 证据等级 |
|---|------------------|------|------|----------|
| F1 | `browserGpuMode probe → software (probe failed (Chrome exited while opening a render page (exit code 2147483651, signal none)))`，随后 `check` 报 `browserSkipped: true` 且 runtime 只有一条 `check_runtime_failure / Requesting main frame too early!`（selector `[data-composition-id]`） | **环境**（内置 `chrome-headless-shell` 在本机启动即崩，exit `2147483651` = `0x80000003` STATUS_BREAKPOINT） | `HYPERFRAMES_BROWSER_PATH` 指向系统 Chrome/Edge 后重跑，`browserSkipped:false`、runtime `errorCount:0` | VERIFIED |
| F2 | `[Browser:WARN] GL Driver Message (OpenGL, Performance, ...): GPU stall due to ReadPixels` 反复出现，capture 变慢 | **环境/性能**（软件或半软件 GPU 下 readPixels 同步回读） | `--no-browser-gpu` 强制软件路径；只是性能提示，不改变像素结果 | VERIFIED |
| F3 | `PROGRAM BLOCKED BY SECURITY POLICY ... reg.exe (C:\Windows\System32\reg.exe)` | **环境**（沙箱 Program Blacklist，Chrome 遥测调用） | 无需处置：遥测非致命，render 仍 `exit=0`。**不得**换 shell/脚本绕过，也不得重试该程序 | VERIFIED |
| F4 | 日志 `[non-blocking] Failed to load resource: ... 404 (Not Found)` | **框架默认行为**（浏览器自动请求 `/favicon.ico`） | 无需处置；先确认这是唯一 404（见 §4） | VERIFIED |
| F5 | 页面 4 条 runtime error，文案 `Cannot read properties of undefined (reading 'create')` | **项目代码**（装配脚本把驱动器复制到 `assets/src/…`，而 HTML 引用 `assets/universal_frame_driver.js` → 404 → `UniversalFrameDriver` 未定义） | 修正装配表目标路径后 `check` 转 `ok:true`（lint/runtime/layout 全 0） | VERIFIED |
| F6 | `Unknown flag: --out` / `Did you mean --output?` | **CLI 用法**（参数名） | 用 `--output`；不是渲染失败，不产生任何产物 | VERIFIED |

### 3.1 F1 的关键细节：官方 remediation 没覆盖这个退出码

CLI 源码里有一条 Windows 专用补救函数（`windowsChromeCrashRemediation`），只在匹配 `0xC0000409 / 3221225595`（STATUS_STACK_BUFFER_OVERRUN）时输出提示：

```
chrome-headless-shell crashed at launch (Windows STATUS_STACK_BUFFER_OVERRUN, exit 0xC0000409 / 3221225595).
The pinned Chromium build is not stable on this Windows host; point hyperframes at your installed Chrome instead:
  set HYPERFRAMES_BROWSER_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
```

本机实测到的退出码是 `2147483651`（`0x80000003` STATUS_BREAKPOINT），**不匹配**上述判断，因此 CLI 不会给出这条提示，只会表现为 `browserSkipped:true` + `Requesting main frame too early!`——这是最容易误判成"页面脚本写错了"的地方。同一个环境变量对本变体同样有效（本机 `check` 与 `render` 均恢复）。

### 3.2 症状与根因的映射（不要反着读）

- `Requesting main frame too early!` 出现在 `[data-composition-id]` 上时，如果同时 `browserSkipped:true`，先怀疑**浏览器没起来**；只有当 `browserSkipped:false` 且 runtime 报错稳定复现时，才去查页面 `buildReady` / `hf-seek` 逻辑。
- 同一台机器上两个机构项目可能一个成功一个失败（本机 geneva `ok:true`、slider 连续两次失败），**与机制复杂度无关**，是浏览器进程崩溃的时序偶然性。不要据此判断"某个机构的数据有问题"。

---

## 4. 最小诊断流程（推荐顺序）

1. `npx hyperframes doctor`：确认 CLI/Node/Chrome/FFmpeg 路径。本机 Chrome 项显示缓存的是 `chrome-headless-shell 158.0.8127.107`——这正是 F1 的不稳定来源。
2. `npx hyperframes check <project> --json --no-cache`（设置 `HYPERFRAMES_BROWSER_PATH` 后再跑）：
   - `browserSkipped` 必须为 `false`；
   - `lint/runtime/layout/motion/contrast` 的 `errorCount` 必须为 0；
   - 允许的警告：`build/three.min.js is deprecated with r150+`（沿用 r160 的 UMD 构建，非错误）。
3. 先用**最简 composition**（无机械运动，纯文字块）跑一次 `render`，确认链路本身通；再把机构项目接进去。这样一次失败就能区分"链路问题"与"机构项目问题"。
4. 机构项目 `render`：`--workers 1 --no-browser-gpu`，保存完整 stdout/stderr 到 `validation/official_render_<id>.log`。
5. ffprobe 校验产物；把 mp4 与联系表一起归档。

### 4.1 404 的定性方法

`[non-blocking] ... 404` 不足以定性。用本机静态服务逐项请求页面引用的资源：

```
python -m http.server 8731 --bind 127.0.0.1     # 在 official_<id>/ 目录
curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8731/<每个 src>
```

本机结果：11 个 `src`（three.min.js、5 个 template 模块、universal_frame_driver.js、geometry.js、manifest.js、data.js）+ `hyperframes.json` 全部 `200`，仅 `/favicon.ico` 为 `404`。因此该 404 与机构资产完整性无关，不构成 GAP。

---

## 5. 本机官方 render 实测记录

| 项目 | 命令要点 | 结果 | 产物 | ffprobe |
|------|----------|------|------|---------|
| `minimal`（最简 composition，纯文字块） | `--fps 24 --workers 1 --no-browser-gpu` | `exit=0`，compile 0.1 s / capture 20.0 s / assemble 0.2 s，21.6 s 完成 | 21.3 KB | 1920×1080 / 24-1 / 240 帧 / 10.000000 s |
| `official_geneva_external_4slot` | 同上 | `exit=0`，compiled 1.5 s / capture 14.5 s / assemble 0.2 s，17.3 s 完成 | 692.6 KB | 1280×720 / 24-1 / 144 帧 / 6.000000 s |
| `official_slider_crank_inline` | 同上 | `exit=0`，compile 0.4 s / capture 73.8 s / assemble 0.5 s，78.1 s 完成 | 637.6 KB | 1280×720 / 24-1 / 144 帧 / 6.000000 s |

日志：`validation/official_render_minimal.log`、`validation/official_render_geneva_external_4slot.log`、`validation/official_render_slider_crank_inline.log`；环境：`validation/official_doctor.log`；check 报告：`validation/official_check_*.json`。

> 顺序证据链：最简 composition 先通（本机 21.6 s / 240 帧），再接机构项目。因此后续两次机构 render 的问题域被限定在"机构项目资产与装配"，而不是渲染链路本身。

---

## 6. 边界与不可声称项

- 本条目只覆盖 **screenshot capture** 路径（`--no-browser-gpu`，软件 GPU）。官方文档提到的 perf-optimized BeginFrame 路径未启用，未验证。
- `HYPERFRAMES_BROWSER_PATH` 指向系统 Chrome 属于**环境适配**，不是官方默认路径；换机/换 Chrome 版本后必须重跑 `doctor` + `check`。
- 官方 render 耗时受宿主负载影响（同一项目 33.9 s → 78.1 s），**耗时不能作为质量指标**，只有退出码、阶段完成、ffprobe 与画面才是。
- 官方 render 成功**不等于**运动学正确。运动学与静止件约束由 `qa/run_qa.py` 与机构专有检查器负责，两者不可互相替代。
- 自研逐帧截图渲染（`scripts/render_samples.py`）仅用于**随机访问 / 联系表 / 空白帧筛查**，其产物命名与官方产物分开（`renders/<id>_6s.mp4` vs `renders/official_<id>_6s.mp4`），不得混用。
