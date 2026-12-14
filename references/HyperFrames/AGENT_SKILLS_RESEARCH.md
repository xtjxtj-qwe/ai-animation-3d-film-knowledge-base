# HyperFrames Agent Skills 研究

> 证据标记同 `PROJECT_ANALYSIS.md`：`[OFFICIAL]` / `[SOURCE]` / `[DERIVED]` / `[PROPOSED]` / `[UNVERIFIED]`。
> 本阶段未安装任何 HyperFrames skill；以下均为公开资料研究与本项目设计建议。

## 1. Skills 如何组织

`[OFFICIAL]` 发布技能共 10 个（README 与 `docs/guides/skills.mdx`）：

| Skill | 用途 |
|---|---|
| `/hyperframes` | 首先读取；承载 render contract 与 work loop，指向 format/motion/look/captions/film/storyboard 参考 |
| `/hyperframes-cli` | CLI 按任务组织：scaffold、check、看帧、改时间线、preview、本地/云渲染、share、项目历史 |
| `/hyperframes-registry` | 约 450 个可直接安装的 blocks/components（转场、叠层、标题、动态文字、字幕、图表、地图、3D、camera moves） |
| `/media-use` | 音乐、音效、图片、图标、logo、配音、虚拟形象、生成视频、转录、抠图、调色、混音 |
| `/reverse-any-video` | 把任意视频重建为可编辑 HyperFrames 工程（Pro） |
| `/style-sampling` | 五种既定风格生成新片（Pro） |
| `/figma` | Figma 文件/frame 转资源、token、组件、storyboard |
| `/slideshow` | 演示文稿（产出可导航 deck，不是 MP4） |
| `/remotion-to-hyperframes` | 迁移 Remotion/Motion Canvas/Lottie/Three.js/canvas 项目 |
| `/agent-wrapped` | 从 Claude Code/Codex/ChatGPT 历史生成 Wrapped 短片（社区 skill） |

`[SOURCE]` 仓库内 `skills/` 目录实际包含 `community/`、`figma/`、`hyperframes-cli/`、`hyperframes-registry/`、`hyperframes/`、`media-use/`、`remotion-to-hyperframes/`、`reverse-any-video/`、`slideshow/`、`style-sampling/`；每个 skill 以 `SKILL.md` 为入口，带 `references/`、`scripts/`、`assets/` 子目录。另有 6 个 repo-internal skills 位于 `.claude/skills` / `.agents/skills`，默认不发布。

`[SOURCE]` 早期提交：Claude Code plugin manifest `.claude-plugin/plugin.json` 复用 `skills/`，5 个 skills 自动出现在 `hyperframes:` namespace；后续提交把"8 skills"示例与"7 published skills"注释改为"9 skills in skills/"。说明官方 skill 数量随版本演进，**引用时应记版本与日期**。

`[OFFICIAL]` 安装分层：`npx skills add heygen-com/hyperframes` 交互选择 **Core Skills**；非交互 `npx hyperframes skills update` 只装 core + 已存在的 HF skills；`npx hyperframes skills` 装全部已发布（不含 community）；`--all` 含 community；单个 `npx hyperframes skills update <name>`。更新源：`skills.sh` registry blob 可能滞后 main 数小时；`hyperframes skills update` 用与 CLI 版本匹配的 release tag，保证 skill 与 CLI 一致。

## 2. 如何把视频任务拆成 agent 可执行步骤

`[OFFICIAL]` `/hyperframes` SKILL.md 定义的 work loop（本阶段研究重点）：

1. `npx hyperframes memory --json` 读长期偏好；用户给出 "always/never/from now on" 时用 `memory add` 记录并告知。
2. `npx hyperframes doctor --json` 检查 runtime/browser/FFmpeg（只有渲染需要 FFmpeg/FFprobe，缺则**提前**告知）。
3. 已有工程：`timeline --json` 看排期；`history --since mine --who <you>` 看用户自上次以来的修改，在其基础上继续。
4. 新片 > ~15 s：按类型读对应 `references/types/*.md`，再读 `references/story.md`，给三条**真正不同**的故事线（先只用文字），用户选择；随后 `SPEC.md`，把每个形容词变成数字、默认禁止项点名、按帧写镜头。
5. 最后一次编辑后：`check --json`；修所有 error、权衡每个 warning；影片走 `snapshot --review` + `references/review.md`，产出 `REVIEW.md`；小改动只 `snapshot --at/--range/--composition` 并查看。
6. 仅在用户批准 Studio preview、要求文件或无提问模式时渲染；否则停在 preview。

`[DERIVED]` 可提炼的通用模式：**先读约束 → 环境预检 → 读取既有状态 → 结构化规格 → 生成 → 机器检查 → 人工/关键帧复核 → 受控渲染**。每一步都有对应的 CLI JSON 输出，agent 不靠猜。

## 3. 如何约束 Agent 遵守固定流程

`[OFFICIAL]` `/hyperframes` 的 12 条 render contract（直接约束生成内容）：

1. 每个定时元素有 `class="clip"`、`data-start`、`data-duration`，显示区间 `[start, start+duration)`；结束态放在结束前一点。
2. 片长 = 根 `data-duration`；超出截断，提前结束保持末帧。
3. 每个 composition 建**一个 paused timeline**并在 tween 之后注册 `window.__timelines["<data-composition-id>"] = tl`。
4. 禁止 `Date.now()`、无种子 `Math.random()`、网络 fetch、timers、`repeat: -1`；所有可见内容都是 timeline 时间的函数。
5. 不在 `.clip` 上 tween `display`/`visibility`/`autoAlpha`；动子元素。嵌套层用 `autoAlpha` 而非 `visibility`。
6. GSAP 变换的元素不要再写 CSS `transform`；动 transform，不动 `left/top/width/height`。
7. 不 `play()`/`pause()`/seek 媒体；`<video>` 有声需 `data-has-audio="true"`，否则 muted；音乐/配音/替换音效/ J-L cut 用独立 `<audio>`。
8. 每个 `<audio>` 有 `id`，否则不进混音；media 不加 `crossorigin`；给 `<video>` 定时，不给 wrapper 定时。
9. 只有内置字体可按名解析；其他 family 必须 `@font-face` 指向 `assets/fonts/` 文件。
10. 资源路径 `assets/...`（无前导 `/`），子合成同样。
11. 素材的 grade/grain/blur/vignette 走 `media-treatment`，不用 CSS filter。
12. scene 文件把 styles/markup/scripts 放进 `<template>`，根用 `#root` 样式；溢出/重叠须显式 `data-layout-allow-*`。

`[OFFICIAL]` "Keep it editable" 约束：一场景一子合成；定时元素写在 HTML 而非脚本生成且 id 稳定；文案/品牌色/可换素材用变量（`data-var-text`、`data-var-src`、`var(--id)`）；每轨一种 `data-track-kind`；内容在 90% action-safe、字幕与关键文字在 80% title-safe，指南只由 Studio 画，不要画进画面。

`[DERIVED]` 关键机制：**把规范写进入口 skill 的正文 + 用 lint/check 把违反规范化为机器可读错误**，而不是只在 human README 里说明。

## 4. 如何约束输出文件结构

`[OFFICIAL]` 工程结构：`index.html`（根 composition：声明变量、挂载场景、放 media/audio）→ `compositions/*.html`（每场景一个子合成，内容在 `<template>`）→ `assets/`（字体、图片、视频、音频）→ 渲染输出 `renders/`。新项目命令 `npx hyperframes init <dir> --skip-skills --skill=hyperframes`。

`[OFFICIAL]` CLI 是"按任务"组织的：agent 通过 `/hyperframes-cli` 查具体 job，而不是记大量 flag。launcher `hyperframes/scripts/plugin-cli.mjs` 从项目目录启动 npm，但 npm 运行在用户主目录，防止收到的项目用自身 `package.json`/`node_modules`/`.npmrc` 替换 CLI 程序；plugin 可 pin CLI 版本，standalone 可 `--cli-version <v>`；floor 当前 0.10.33。

`[DERIVED]` 对本知识库的启示：实验目录应同样固定结构（配置/数据/场景/验证/输出分离），并让校验器输出 JSON，避免 agent 把"看起来能播放"当成功。

## 5. 预览、检查、渲染

`[OFFICIAL]` 命令链：`doctor --json` → `memory --json` / `timeline --json` → `lint` → `check` → `snapshot --at ...` → `preview --background`（交付前）→ `render --output final.mp4`。`lint` 查项目结构与非确定性模式；`check` 在浏览器里查 runtime/layout/motion/media/contrast；`snapshot` 取指定时间点帧图；`compositions` 查解析后的时长；`benchmark` 评估 worker 配置。渲染格式见 `PROJECT_ANALYSIS.md` §4。

## 6. 设计示例一：视频项目规划 Skill（适配本知识库）

`[PROPOSED]` 名称：`/mechanical-video-plan`。**当前未安装**。

```yaml
---
name: mechanical-video-plan
description: 当用户要求从功能需求/已有机构生成机械动画短片时，先读本 skill；把需求转为按帧可计算的规格与产出目录结构。
---
```

固定流程：
1. 读 `00_Overview/INDEX.md` → `STATUS_SYSTEM.md`；确认三类规则与验证等级。
2. 收集硬参数：fps、总帧数、分辨率、机构来源、目标运动、是否需音频；缺失记为 UNKNOWN，不猜。
3. 复用 `experiments/MechanicalScenePlanningLayout01` 的规划结果；**禁止**在文案里写死机构名。
4. 写 `SPEC.md`：每个形容词量化；镜头按帧号列；机械运动与摄像机运动分两张表。
5. 产出目录固定：`config.json` / `motion.json` / `scene.html` / `validation/` / `renders/` / `qa_report.json`。
6. 预检：调用确定性接口以乱序帧采样，任何 FAIL 阻断后续渲染。
7. 只输出规格与检查报告；渲染须用户明确批准。

## 7. 设计示例二：机械动画制作 Skill

`[PROPOSED]` 名称：`/mechanical-animation-build`。

契约（对应官方 12 条，替换为机械语境）：
1. 每个运动部件有稳定 `part_id`；位移/旋转必须来自 `evaluate_frame()`，不得由 CSS/GSAP 自行补间出机械运动。
2. 时间 = `frame_index / fps`；禁止 `Date.now()`、无种子随机、fetch、setTimeout、repeat:-1。
3. 摄像机状态单独接口返回，禁止把摄像机运动写入机械部件字段。
4. 静止件必须在每一帧返回零位移/零旋转；dwell 阶段输出部件必须静止。
5. 不直接读取"上一帧"；不做增量积分；不依赖播放速度。
6. 所有数值带单位与 `evidence_level`；APPROXIMATION 不得升级为 VERIFIED。
7. 复用已有运动学模块；不得复制公式。
8. 输出 `frames.json` 必须通过 schema 校验后再送渲染。
9. 渲染前跑 `qa/run_qa.py`，失败保留报告不删除。
10. 关键帧联系表与视频同时交付。

## 8. 设计示例三：动画质量验收 Skill

`[PROPOSED]` 名称：`/animation-qa`。

固定流程：
1. `validate schema` → 帧数据字段/有限数值/单位。
2. `determinism`：144 顺序 + 20 随机 + 10 重复，比较位置/旋转/运动参数。
3. `motion-reality`：至少 1 个输入运动件 + 1 个输出运动件真实变化；静止件保持静止；输入-输出关系符合机构原理；无意外跳变/错误方向。
4. `timeline`：帧数、fps、音画时长一致。
5. `render`：文件存在、可解码、分辨率/帧率正确、无空白帧。
6. 输出 `qa_report.json`（机器可读，含 PASS/FAIL/SKIPPED 与证据）+ `QA_SUMMARY.md`；失败不得改成 PASS，只能记 GAP。
7. 明确声明：自动 QA 不替代人工观看，必须保留关键帧联系表。

## 9. 复用与边界

`[DERIVED]` 官方 skill 组织适合本知识库的部分：**入口 skill 承载契约 + references 分主题 + scripts 固定调用 + CLI JSON 输出 + 分层安装**。不适合直接照搬的部分：HyperFrames 特定的 `data-*` 契约、registry 安装、Studio 工作流；本知识库应先建立框架无关的机械时间轴规范，再决定是否需要框架绑定 skill。

`[UNVERIFIED]` 上述三个 Skill 尚未安装、未在本环境执行；其可行性需在实际项目中验证。本阶段用户已明确选择不安装第三方依赖，故保持为设计文档。

## 10. 官方来源

- https://raw.githubusercontent.com/heygen-com/hyperframes/main/skills/hyperframes/SKILL.md
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/skills.mdx
- https://api.github.com/repos/heygen-com/hyperframes/contents/skills?ref=main
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/README.md
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/quickstart.mdx
