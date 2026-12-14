# Remotion 与 HyperFrames 技术路线对比（Stage 10）

> 证据范围：HyperFrames 侧来自官方文档/仓库研究 + 本阶段自研兼容层实测；HyperFrames 官方 runtime **未安装、未运行**（用户决定不安装第三方依赖）。Remotion 侧来自官方对比文档与本仓库现状核查，本阶段**未安装、未实测 Remotion**。因此本对比不是两者同环境基准测试，结论按证据等级标注。

## 1. 本仓库现状（先核实，不臆测）

- `artifacts/TC-001/package.json` 依赖：`pngjs`、`puppeteer-core`、`sharp`、`three`；**没有 `remotion` 依赖**。TC-001 是浏览器/Three.js 确定性测试资产，不是 Remotion 项目。
- `00_Overview/INDEX.md` 收录 Remotion 参考案例 RC-006（动态图形）、RC-011（声画同步），状态 REVIEWED。
- 环境提供 Remotion 系列 skills（best-practices / docs / markup / render），但本阶段未加载、未执行渲染。
- 结论：本阶段不存在可与 HyperFrames 对跑的 Remotion 工程；任何"Remotion 实测更快/更慢"的说法都不成立。

## 2. 对照表

| 比较项目 | Remotion | HyperFrames | 证据 |
|---|---|---|---|
| 项目组织 | React + TypeScript 组件；`Composition` 注册；文件多（官方案例 10 TS / 1037 行） | HTML 根 + `compositions/` 子合成 + `assets/`；官方案例 4 HTML / 822 行 | `[OFFICIAL]` 官方对比文档 |
| 动画表达方式 | 组件读 `useCurrentFrame()`，作者写 `interpolate` 帧数学；纯函数 | HTML `data-start/data-duration` 定时 + paused GSAP timeline，作者写 tween | `[OFFICIAL]` |
| 逐帧定位 | 帧号直接作为函数输入，天然可定位 | 渲染器 seek 每个 timeline 到 `time=floor(frame)/fps`；自定义 adapter 走 `seekFrame(frame)` | `[OFFICIAL]` 两者文档 |
| Three.js 集成 | React 生态内集成；本仓库 TC-001 用 `three` + `puppeteer-core`（非 Remotion） | 官方 runtime 支持 Three.js seek，另有 path-tracing 示例 | `[OFFICIAL]` + 本地核查 |
| Agent Skills | 本环境有 Remotion skills；官方对比用 Remotion 官方 agent skills | 10 个发布 skill；入口 `/hyperframes` 持 render contract；Core vs Community 分层 | `[OFFICIAL]` + 环境核查 |
| 组件复用 | React 组件/设计系统/图表库直接复用 | 约 450 个 catalog blocks，`npx hyperframes add <name>` 安装为可编辑源码 | `[OFFICIAL]` |
| 自动 QA | 依赖 React 测试与自写断言；本阶段未实测 | `doctor/lint/check/snapshot/compositions` + 官方逐像素帧独立性测试（范围有限） | `[OFFICIAL]` |
| 视频渲染 | Remotion CLI / Lambda（官方称更成熟） | Puppeteer/Headless Chrome 逐帧 seek + FFmpeg；本地/Docker/Lambda/Cloud Run | `[OFFICIAL]` |
| 维护成本 | 需 Node 依赖；官方案例中约 950 MB `node_modules` | 官方案例项目内无依赖安装；但要遵守更多 composition 契约，违反会静默出错 | `[OFFICIAL]` |
| 机械动画适用性 | 帧号纯函数模型与"帧 → 机械状态"同构，易做单测；但需自建机构数据层 | 更适合复用网页/3D 页面；**不能**替代运动学，机械数据仍须外部提供；契约多一层 | `[DERIVED]` + 本阶段实践 |

官方单次实测（同一提示词、Opus 5.5、各一次）：Remotion 12 min 30 s / 10 TS 文件 1037 行 / 约 950 MB 依赖 / 无声音；HyperFrames 11 min 50 s / 4 HTML 文件 822 行 / 无项目内依赖 / 自动配乐与音效。官方明确说明单次运行不能判定质量优劣。`[OFFICIAL]`

## 3. 本阶段自研兼容层实测（非 HyperFrames 官方）

| 测试 | 结果 |
|---|---|
| 144 帧顺序定位 | 见 `HyperFramesSeekableAnimation01/validation/seekable_frame_tests.json` |
| 20 帧随机顺序 + 重复基准 | 同上 |
| 10 帧重复 ×3（含干扰帧） | 同上 |
| 10 个独立 Chrome 进程重开一致性 | 同上 |
| 摄像机开/关机械字段不变 | 5 帧通过 |
| 6 s / 1280×720 / 24 fps MP4 | 同上 |

关键限制：这是**本地自研 frame adapter + Chrome + FFmpeg**，只验证了"帧数据 → DOM 状态"的确定性；没有验证官方 HyperFrames 的虚拟时钟、lint、check、snapshot、Puppeteer 引擎或 frame adapter 接口兼容性。相关项在报告中记 `SKIPPED（未安装）`。

## 4. 五个决策问题

### 1）是否应该继续保留 Remotion？
**保留。** 现有知识库有 Remotion 参考案例与 skills；官方承认 Remotion 更成熟、模板/教程/生产历史更多、Lambda 文档更完善。本阶段没有足够证据替换它，也没有 Remotion 实测工程可做替换论证。证据等级：`DERIVED`。

### 2）HyperFrames 是否值得成为辅助视频生产工具？
**有潜力，但本阶段不引入。** 优势是 HTML 存量复用、agent 编写、Apache 2.0、无需项目内依赖；劣势是契约多且违反时静默失败、官方对比仅单次运行、本仓库无实际安装验证。建议保持为"观察候选"，需先有一个真实项目做小范围试点再决定。证据等级：`DERIVED` + `[UNVERIFIED]`（未安装）。

### 3）是否应该建立统一的机械动画时间轴接口？
**是，且已完成。** `evaluate_frame(frame_index, fps, config)` 与 Remotion 的"帧号纯函数"模型同构，同时能喂给 HTML adapter、Blender 脚本或 Remotion 组件。该接口不依赖任一视频框架。证据等级：`DERIVED`（已实现并测试）。

### 4）哪些模块应该独立于具体视频框架？
- 机械运动学与机构能力（第 1–9 阶段模块）
- 确定性帧计算接口与 schema
- 组件目录 schema 与检索/组合规则
- 机械动画 QA（运动真实性、时间轴、渲染检查）
- 需求/规划/布局/冲突处理（第 9 阶段）

呈现层可替换：HTML adapter、Remotion composition、Blender 场景。证据等级：`PROPOSED`。

### 5）哪些能力可以让未来 Agent 自动调用？
按优先级：帧求值 → schema 校验 → 乱序/重复确定性测试 → 组件检索与组合 → QA 报告 → 关键帧联系表 → 渲染（须用户批准）。HyperFrames 的 skills 设计（`入口契约 + references + scripts + CLI JSON`）值得借鉴，但本阶段的三个 Skill 仅为设计文档，未安装、未验证。证据等级：`PROPOSED` / `[UNVERIFIED]`。

## 5. 不因新工具默认更优

- 未安装 HyperFrames，故未声称其渲染质量、速度或稳定性优于 Remotion。
- 官方对比数据明确是单次运行，不是统计结论。
- 自研兼容层证明的是本项目帧数据确定性，不是 HyperFrames 官方能力。
- 任何能力升级为 VERIFIED 前，必须有实际运行证据；本阶段相关项保持 `APPROXIMATION` / `UNVERIFIED`。

## 6. 来源

- `references/HyperFrames/PROJECT_ANALYSIS.md`
- `references/HyperFrames/SEEKABLE_ANIMATION_RESEARCH.md`
- `references/HyperFrames/ADOPTION_RECOMMENDATIONS.md`
- 官方：https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/hyperframes-vs-remotion.mdx
- 本地：`artifacts/TC-001/package.json`、`00_Overview/INDEX.md`
- 本阶段：`experiments/HyperFramesSeekableAnimation01/validation/seekable_frame_tests.json`
