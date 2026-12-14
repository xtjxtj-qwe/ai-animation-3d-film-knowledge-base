# HyperFrames 能力采纳建议

> 分类：`[OFFICIAL]` 官方已具备；`[SOURCE]` 官方仓库目录/提交可见；`[DERIVED]` 从官方事实推导；`[PROPOSED]` 本项目建议新增；`[UNVERIFIED]` 尚未验证。
> 决策日期：2026-12-14。用户决策：**不安装 HyperFrames、不安装任何第三方依赖**；本阶段只做研究 + 自研兼容层验证。

## 1. 结论先行

| 问题 | 结论 |
|---|---|
| 是否安装 HyperFrames？ | **否**（用户明确决定）。研究结论不依赖安装。 |
| 是否纳入正式制作流程？ | **暂不纳入**。只吸收框架无关的规范与 QA 思想。 |
| 是否与 Remotion 并存？ | 现有 Remotion 资产（`artifacts/TC-001`）保持不动；未来按需并存，不在本阶段引入新框架。 |
| 是否建立统一机械动画时间轴接口？ | **是**，且应与具体视频框架解耦（本阶段已实现）。 |
| HyperFrames 是否适合作机械运动引擎？ | **否**，官方定位是视频渲染框架，不是 CAD/物理/运动学引擎。 |

## 2. 应该吸收的能力

| 能力 | 分类 | 采纳方式 |
|---|---|---|
| 时间 = `floor(frame)/fps`，整数运算，不读墙钟 | `[OFFICIAL]` | 已写入 `evaluate_frame()` 规范 |
| 任意顺序 `seekFrame(frame)`、同帧同状态 | `[OFFICIAL]` | 已写入确定性接口与测试 |
| frame adapter 契约：有限帧数、支持前后/随机 seek、异步完成、生命周期 | `[OFFICIAL]` | 自研适配器遵循等价契约 |
| 禁止 `Date.now`/无种子随机/渲染中 fetch/timer/`repeat:-1` | `[OFFICIAL]` | 写入机械动画 Skill 契约草案与 QA |
| lint 把非确定性变成机器可读错误 | `[OFFICIAL]` | 自研 QA 入口输出 JSON，不静默失败 |
| 关键帧 snapshot + review 复核 | `[OFFICIAL]` | 交付关键帧联系表，声明不替代人工观看 |
| 组件先检索再手写 | `[OFFICIAL]` | 自建 12 类 catalog，元数据检索示例 |
| 入口 Skill 承载契约 + references 分主题 + CLI JSON 输出 | `[OFFICIAL]`/`[DERIVED]` | 三个 Skill 设计示例（未安装） |
| 视频层与机械层解耦 | `[DERIVED]` | 摄像机状态独立返回，开/关不影响机械字段 |
| 输入/输出部件分类、静止件显式声明 | `[PROPOSED]` | 本阶段 QA 与帧数据 schema |

## 3. 不应该引入的能力

| 能力 | 理由 | 分类 |
|---|---|---|
| HyperFrames CLI/runtime/engine 安装 | 用户明确拒绝第三方依赖；且机械运动学不依赖它 | 决策 |
| Puppeteer/Chrome 下载与 skills 全量安装 | 与本阶段"最小必要"原则冲突；用户已拒绝 | 决策 |
| 用 GSAP tween 生成机械运动 | 会绕过已验证运动学，破坏 index/dwell 物理关系 | `[DERIVED]` |
| HyperFrames 特定 `data-*` 契约作为知识库长期标准 | 框架绑定过强；未来可能改用 Remotion 或自研 | `[DERIVED]` |
| `npx hyperframes capture <url>` 网站转视频 | 与机械动画需求无关，且属远程内容采集 | `[OFFICIAL]` 能力但场景不匹配 |
| Shader 转场 / Lottie / 虚拟形象 / 音乐生成 | 本阶段是技术验证，不追求美术效果 | 场景不匹配 |
| 把 `snapshot --review` 通过当作成片质量通过 | 官方也保留人工复核；自动检查有界 | `[OFFICIAL]`/`[DERIVED]` |

## 4. 与 Remotion 并存策略

`[OFFICIAL]` 官方对比显示两者都从网页出片、都逐帧打开浏览器并编码；差异在"写什么"：Remotion 写 React 组件（帧号纯函数），HyperFrames 写 HTML（paused timeline + seek）。官方明确 Remotion 更成熟、模板与生产历史更多、Lambda 更完善；HyperFrames 在存量网页复用、agent 编写、Apache 2.0 上有优势。

`[DERIVED]` 本项目建议：
1. **保留 Remotion**：`artifacts/TC-001` 是既有已验收资产；不重写、不迁移。
2. **框架无关内核**：机械帧计算、机构能力、布局、QA 全部独立于任何视频框架。
3. **呈现层可插拔**：同一份 `frames.json` 可喂给 Remotion 组件、HTML frame adapter 或 Blender 脚本。
4. **不默认新工具更好**：是否引入 HyperFrames 应由"是否显著减少机械动画制作摩擦"决定，而非新鲜度。

## 5. 长期复用基础模块（本项目建议新增）

| 模块 | 位置 | 证据等级 |
|---|---|---|
| 确定性帧计算接口 `evaluate_frame()` | `experiments/MechanicalAnimationTimeline01/reusable/` | `DERIVED`（基于官方契约 + 已验证机构） |
| 机械动画组件 schema + 12 组件目录 | `experiments/MechanicalAnimationTimeline01/catalog/` | `PROPOSED` |
| 机械动画自动 QA（运动/时间轴/渲染） | `experiments/MechanicalAnimationTimeline01/qa/` | `PROPOSED` |
| 本地兼容 frame adapter + 逐帧渲染 | `experiments/HyperFramesSeekableAnimation01/` | `APPROXIMATION`（未用官方 runtime） |
| Remotion / HyperFrames 对比结论 | `REMOTION_VS_HYPERFRAMES.md` | `DERIVED` + 本阶段实测 |

## 6. 尚未验证的设想 `[UNVERIFIED]`

- 三个 Skill 设计示例未安装、未在本环境执行；
- 官方 HyperFrames 的 `lint/check/snapshot/render` 未运行，相关结论只来自官方文档与源码可见事实；
- 自研兼容层是否满足官方 `FrameAdapter` 的全部契约，未由官方 runtime 验证；
- 组件目录与第九阶段 `mechanism_planner.py` 的自动联动未实现；
- 跨机器像素级一致性（Docker 路径）未验证。

## 7. 能力来源对照

| 结论 | 来源类型 | 依据 |
|---|---|---|
| 逐帧 seek、不读墙钟 | `[OFFICIAL]` | `docs/concepts/determinism.mdx` |
| FrameAdapter 接口与契约 | `[OFFICIAL]` | `docs/concepts/frame-adapters.mdx` |
| 10 个发布 skill、Core vs Community | `[OFFICIAL]` | `docs/guides/skills.mdx`、README |
| 约 450 个 catalog 条目 | `[OFFICIAL]` | README；历史 208 条见 `[SOURCE]` 提交说明 |
| lint 规则清单 | `[OFFICIAL]` | determinism/help/SKILL.md |
| 官方逐像素帧独立性测试范围 | `[OFFICIAL]` | determinism.mdx 对 `frameIndependence.browser.test.ts` 的说明 |
| Remotion 对比数据 | `[OFFICIAL]` | `docs/guides/hyperframes-vs-remotion.mdx`（单次运行，非统计结论） |
| 机械动画必须外部提供运动学 | `[DERIVED]` | 官方定位 + 本项目物理正确性要求 |
| 三个 Skill 设计 | `[PROPOSED]` | 由官方 skill 结构推导 |
| 自研兼容层确定性 | `[UNVERIFIED]` | 本阶段测试可证明自研层一致，不能证明官方 HyperFrames 一致 |

## 8. 官方来源

- https://raw.githubusercontent.com/heygen-com/hyperframes/main/README.md
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/determinism.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/frame-adapters.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/hyperframes-vs-remotion.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/skills.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/rendering.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/help.mdx
