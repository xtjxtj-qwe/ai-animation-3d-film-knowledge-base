# HyperFrames 项目系统分析

> 证据标记：`[OFFICIAL]` 官方 README/文档/API 原文；`[SOURCE]` 官方仓库目录与提交说明可见事实；`[DERIVED]` 从官方事实推导；`[PROPOSED]` 本项目建议；`[UNVERIFIED]` 尚未验证。
> 研究日期：2026-12-14。上游 `heygen-com/hyperframes` main（README 显示 CLI 版本系列 0.10.43，README 徽章要求 Node ≥ 22.19）。
> 安全边界：本轮只读取官方公开资料，未安装、未克隆、未执行任何第三方代码。

## 1. 整体架构

`[OFFICIAL]` HyperFrames 定位："The open-source AI video editor: create, edit, remake."、"Write HTML. Render video. Built for agents."；底层是 Apache 2.0 开源框架，把 HTML/CSS/JavaScript/media/seekable animations 转成 **deterministic MP4**，"No React required"。

`[OFFICIAL]` 官方包结构：

| 包 | 职责 |
|---|---|
| `hyperframes` | CLI：创建、预览、lint、渲染 composition |
| `@hyperframes/core` | 类型、解析器、生成器、linter、runtime、frame adapters |
| `@hyperframes/engine` | seekable 页面捕获引擎（Puppeteer + FFmpeg） |
| `@hyperframes/producer` | 完整渲染流水线：捕获、编码、音频混合 |
| `@hyperframes/studio` | 浏览器合成编辑器 UI |
| `@hyperframes/player` | 可嵌入 `<hyperframes-player>` Web Component |
| `@hyperframes/shader-transitions` | WebGL shader 转场 |
| `@hyperframes/aws-lambda` | 分布式渲染 SDK/部署面 |

`[SOURCE]` 初始开源提交对内部 monorepo 的移植说明补充：`@hyperframes/core`（共享类型、HTML 生成、GSAP 工具、runtime）、`@hyperframes/cli`、`@hyperframes/engine`（BeginFrame + FFmpeg）、`@hyperframes/producer`（Puppeteer + FFmpeg）、`@hyperframes/ui-player`、`@hyperframes/studio`（React 前端 + Hono 后端）。仓库根目录另有 `skills/`、`registry/`、`examples/`、`docs/`、`packages/`、`themes/`、`scripts/`。

`[OFFICIAL]` 四种使用方式：Studio 桌面/Browser app；本地 CLI；AI coding agent + skills；AI chat connector（MCP，托管渲染）。

## 2. HTML/CSS/JavaScript 视频描述方式

`[OFFICIAL]` 根 `index.html` 是 composition 根，声明变量并挂载 `compositions/` 子合成；media/fonts 放 `assets/`。时间信息写在 HTML `data-*` 属性里，GSAP 等 runtime 只负责"怎么动"：

```html
<div id="stage" data-composition-id="launch" data-start="0" data-width="1920" data-height="1080">
  <video class="clip" data-start="0" data-duration="6" data-track-index="0" src="intro.mp4" muted playsinline></video>
  <h1 id="title" class="clip" data-start="1" data-duration="4" data-track-index="1">Launch day</h1>
  <audio data-start="0" data-duration="6" data-track-index="2" data-volume="0.5" src="music.wav"></audio>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.from("#title", { opacity: 0, y: 40, duration: 0.8 }, 1);
    window.__timelines = window.__timelines || {};
    window.__timelines.launch = tl;
  </script>
</div>
```

`[OFFICIAL]` `data-start`（秒，或引用其他 clip ID 如 `intro + 0.5`）、`data-duration`、`data-track-index` 控制时间；track 只是编辑器泳道，**不是图层也不调度**，绘制顺序由 `z-index` 决定。`class="clip"`、稳定 `id`、paused timeline、按 `data-composition-id` 注册到 `window.__timelines` 是渲染生效的硬契约。

`[OFFICIAL]` 支持动画技术：GSAP（主 runtime）、CSS、Lottie、Three.js、Anime.js、WAAPI、TypeGPU、自定义 frame adapter；另有 WebGL shader 转场、motion blur、HDR、路径追踪。`[SOURCE]` 提交记录可见 `shader-transitions`、Lottie 检测、WebGL shader 提取。

## 3. Headless Chrome / Puppeteer 逐帧捕获与 FFmpeg

`[OFFICIAL]` 渲染**从不播放视频**：每一帧单独请求。`@hyperframes/engine` 用整数运算 `time = floor(frame) / fps`，绝不读真实时钟；frame adapter 收到 `seekFrame(frame)` 后把所有动画/DOM/canvas 移到该时刻。

`[OFFICIAL]` 捕获路径：BeginFrame 可用时用 `HeadlessExperimental.beginFrame`；否则用整块栅格截图（`--disable-partial-raster`），使每帧像素不依赖之前绘制历史。FFmpeg 负责编码与音频混合。渲染输出支持 MP4/MOV/WebM/GIF/PNG sequence/HLS；`npx hyperframes render --output final.mp4`，默认 30 fps（或使用根 `data-fps`）。

`[OFFICIAL]` 确定性四层防线（官方 `docs/concepts/determinism.mdx`）：
1. 页面侧虚拟时钟 `VIRTUAL_TIME_SHIM`：`Date`、`performance.now()`、`requestAnimationFrame` 读虚拟帧时间；`Math.random()`/`crypto.getRandomValues()` 每次 seek 用 mulberry32 按帧时间重播种；timers 在 `__renderReady === true` 后切到影片时间。
2. Chromium 启动固定：字体/颜色栅格 pin（`--font-render-hinting=none`、`--disable-lcd-text`、`--force-color-profile=srgb`、`--force-device-scale-factor=1`）；BeginFrame 平台加 `--deterministic-mode` 等；截图回退加 `--disable-partial-raster`。
3. 视频预抽帧：FFmpeg 预抽精确帧并缓存，捕获时把 `<video>` 换成对应 `<img>`；缓存 key 含路径、mtime、size 或内容 SHA-256。
4. lint 规则：`non_deterministic_code`、`timer_in_composition`、`requestanimationframe_in_composition`、`gsap_infinite_repeat`。

`[OFFICIAL]` 限制：motion blur 与"在 tween 首次渲染时才解析随机值"是已知例外；跨机器字体/Chrome 版本仍会造成像素差异，需 `npx hyperframes render --docker --output output.mp4` 固定环境。官方 `frameIndependence.browser.test.ts` 对 screenshot 模式逐像素验证"前向/反向/新页面"结果一致，但该测试**不覆盖** BeginFrame、虚拟时钟、worker 编排、frame adapter 与编码。

## 4. CLI 工作流

`[OFFICIAL]` 最小闭环：

```bash
npx hyperframes init <dir> --skip-skills --skill=hyperframes
npx hyperframes doctor --json
npx hyperframes lint
npx hyperframes check
npx hyperframes snapshot --at 0,0.6,2.9
npx hyperframes render --output final.mp4
```

其他：`timeline --json`、`compositions`、`history`、`memory`、`preview --background`、`info`、`benchmark`、`media-treatment`、`share`、`capture <url>`、`skills update|check`、`add <block>`。

`[OFFICIAL]` skills 通过 `plugin-cli.mjs` launcher 启动 CLI，避免项目 `package.json`/`node_modules`/`.npmrc` 替换程序；发行版 floor 目前 0.10.33。

## 5. 与 Remotion 的区别

`[OFFICIAL]` 官方对比文档给出的实测（同一段提示词、Opus 5.5、各一次运行）：

| 项 | Remotion | HyperFrames |
|---|---|---|
| 渲染 MP4 用时 | 12 min 30 s | 11 min 50 s |
| 产出代码 | 10 个 TS 文件 / 1037 行 | 4 个 HTML 文件 / 822 行 |
| 项目内安装体积 | 约 950 MB `node_modules` | 无 |
| 声音 | 无 | 自动选了音乐床 + 5 个音效 |

`[OFFICIAL]` 本质差异：Remotion 用 React 组件，代码读 `useCurrentFrame()` 返回当前帧的值（纯函数），时间数学由作者完成；HyperFrames 用 HTML + 暂停的 timeline，渲染器 seek 动画到精确时刻再捕获。许可：HyperFrames Apache 2.0；Remotion 自有许可（个人与 ≤3 人公司免费，超过需付费——**需以当前条款为准**）。

`[OFFICIAL]` 官方明确承认：Remotion 更成熟、模板/教程/生产历史更多，Lambda 文档更完善；团队已用 React 时可直接复用组件、设计系统、图表库和带类型校验的 composition 输入；"one pure function of the frame number"心智模型更简单。HyperFrames 的优势：不需 React/build step/组件重写；现有网页、HTML 原型、设计导出、浏览器动画可直接成为 composition；为 agent 编写而设计；Apache 2.0 无席位审查。

`[SOURCE]` README 也提供 remotion→hyperframes 迁移技能：把 `useCurrentFrame`/`interpolate` 映射为 timeline tween、`Sequence` 映射为 clip、帧转秒；拒绝翻译 `useState`/`useEffect` 状态机、异步元数据、第三方 React UI 库。

## 6. 为什么采用 HTML-native

`[DERIVED]` 从官方文档可归纳四点：
1. **可检查性**：composition 就是浏览器可打开的页面，devtools 可见，人类可在同一文件上继续编辑（官方强调 "editable project, not a flattened black box"）。
2. **存量复用**：HTML/CSS/GSAP/Lottie/Three.js 生态无需改写为 React 组件。
3. **Agent 友好**：把"视频规则"编码进 skills，让 agent 写合规 HTML 而不是猜框架；lint + check 给出机器可读反馈。
4. **确定性可由宿主统一保证**：渲染器控制 playhead，作者不需要在每个组件里手写帧数学。

`[DERIVED]` 代价：规则更多（paused timeline、注册 key、clip 属性、禁用 wall clock/随机/timer），违反时"静默地坏掉"（官方原文：breaks quietly if you don't），对机械动画这种必须精确的运动学表达反而增加了间接层。

## 7. 何时比 Remotion 更方便

`[OFFICIAL]` 官方立场 + `[DERIVED]` 本项目判断：

| 场景 | 更方便的一方 | 依据 |
|---|---|---|
| 已有网页/HTML prototype/设计导出要转视频 | HyperFrames | 官方明确"usually drop in close to as-is" |
| 团队已有 React 设计系统/图表库 | Remotion | 官方明确"for free, nothing to translate" |
| agent 从零生成短片并需人继续改 | HyperFrames | skills + browser editor 编辑同一 DOM |
| 需要成熟 Lambda/大量教程 | Remotion | 官方承认更成熟 |
| 许可审查严格、不愿按席位付费 | HyperFrames | Apache 2.0 |
| 纯函数式逐帧计算、可单测的运动学可视化 | Remotion（或其模型） | "one pure function of the frame number"更易推理 |

## 8. 是否适合机械动画生产

**结论：不适合作为机械运动学引擎；可作为"确定性呈现/QA 外壳"候选。**

- `[OFFICIAL]` HyperFrames 是视频制作与渲染框架，不是 CAD、物理仿真或运动学引擎；其能力边界是"把已有动画状态变成确定性视频"。
- `[DERIVED]` 机械机构的角度、速度、阶段必须由经校验的运动学模块先算出，再作为时间函数喂给 DOM/canvas；不能让 GSAP 补间自行"发明"机械运动，否则 `index → dwell` 的物理关系会失真。
- `[DERIVED]` 其虚拟时钟/frame adapter 契约与本知识库"指定帧直接求值"的目标同构，值得借鉴**规范**，但本阶段用户已决定不安装第三方依赖，因此只做研究 + 自研兼容层验证，详见 `ADOPTION_RECOMMENDATIONS.md` 与 `experiments/HyperFramesSeekableAnimation01/`。

## 9. 官方来源

- https://github.com/heygen-com/hyperframes （README、仓库统计、提交说明）
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/README.md
- https://hyperframes.heygen.com/introduction
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/quickstart.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/determinism.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/frame-adapters.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/data-attributes.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/gsap-animation.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/rendering.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/hyperframes-vs-remotion.mdx
