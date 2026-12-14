# HyperFrames Component Catalog 研究与机械动画组件分类示例

> 证据标记：`[OFFICIAL]` / `[SOURCE]` / `[DERIVED]` / `[PROPOSED]`。
> 注意：本节只研究官方 Catalog 的组织方式，不复制其内容；本项目小型目录见 `experiments/MechanicalAnimationTimeline01/catalog/`。

## 1. 官方 Catalog 事实

`[OFFICIAL]` README：约 450 个 ready-made blocks/components，作为**可编辑源码**安装，类型含 transitions、overlays、titles、kinetic type、captions、charts、maps、3D、camera moves。安装：`npx hyperframes add flash-through-white`（shader transition）、`npx hyperframes add instagram-follow`（social overlay）、`npx hyperframes add data-chart`（animated chart）；浏览地址 `hyperframes.heygen.com/catalog`。

`[OFFICIAL]` skills 表：`/hyperframes-registry` 用于在手工实现任何命名视觉效果**之前**先搜索 registry。`/hyperframes` 契约第 12 条要求：命名效果、转场、字幕样式、图表、卡片都要先查 registry。

`[SOURCE]` 提交记录：早期"208 catalog items"恢复提交；条目通过 payload 内嵌 composition 本身，避免写 `docs/public` 预览 HTML（生产环境 404）；带变量的条目显示 live player + 静态 variables 表；variables explorer 当时尚未恢复。仓库目录含 `registry/`、`themes/`、`examples/`。说明 Catalog 随版本从 208 增至约 450；`[DERIVED]` 引用时应写"约"并记录日期。

`[OFFICIAL]` Studio 的 Assets/Blocks 面板可直接 import/drag/drop 资源到 composition；Agent 与人工编辑同一文件。

## 2. 组件如何分类

`[OFFICIAL]` 官方按**视觉/内容用途**分类：transitions、overlays、titles、kinetic type、captions、charts、maps、3D、camera moves、effects、data-chart 等。`[DERIVED]` 该分类面向"成片画面元素"，不是面向机械功能。

`[PROPOSED]` 本知识库需要面向机械动画重新分类，要求每类都能回答"这个组件参与哪一层时间轴"：

| 类别 | 作用层 | 是否可移动 |
|---|---|---|
| `mechanism-body` | 机械主体/机架 | 通常静止 |
| `mechanism-moving-part` | 机械运动部件 | 必须运动 |
| `motion-path` | 运动轨迹/包络 | 派生 |
| `mechanical-annotation` | 机械标注 | 静止或跟随 |
| `data-panel` | 参数/数据面板 | 数值随时间变 |
| `camera-motion` | 摄像机运动 | 独立通道 |
| `transition` | 转场 | 独立时间轴 |
| `caption` | 字幕 | 独立时间轴 |
| `chart` | 图表 | 数据驱动 |
| `scene3d` | 3D 场景 | 由帧数据驱动 |
| `light-effect` | 光效 | 非机械运动 |
| `audio-timeline` | 音频时间轴 | 独立通道 |

## 3. 组件如何检索

`[OFFICIAL]` Agent 入口是 registry skill；CLI 入口 `hyperframes add <component-name>`；Catalog 网站可按类型浏览。条目可声明 variables（带 live player + variables table）。

`[DERIVED]` 可复用机制：组件元数据必须含可被字符串/结构化检索的字段（name、category、description、input_parameters、compatible_components、limitations）。`[PROPOSED]` 本项目检索示例：按 `category` + `input_parameters[].kind` + `evidence_level` + `dependencies` 过滤；禁止只按名称模糊匹配就选用。

## 4. 组件如何描述输入参数

`[OFFICIAL]` 变量用于可替换文案、品牌色、媒体（`data-var-text`、`data-var-src`、`var(--id)`），带变量的 catalog 条目有 variables 表。`[DERIVED]` 说明官方组件把"可变内容"显式化，而非藏在代码里。

`[PROPOSED]` 机械组件的 `input_parameters` 必须额外声明：
- `kind`：`angle_rad` / `length_m` / `vector3_m` / `time_s` / `frame_index` / `asset_id`；
- `unit`：SI 单位；
- `required` / `default`；
- `source`：`computed` / `user_specified` / `project_parameter` / `unresolved`（与第九阶段位置来源分类一致）；
- `evidence_level`。

## 5. 组件如何组合与复用

`[OFFICIAL]` 根 composition 挂载多个子 composition；每个子 composition 自建一个 paused timeline；父级只决定 host 元素何时出现，不手动把子 timeline 加进父 timeline。Track 只用于编辑器展示，绘制顺序由 `z-index` 决定；同一 track 上的 clip 可以重叠。

`[DERIVED]` 可迁移原则：**组合靠显式接口与依赖声明，而不是靠时间线巧合**。本项目组件元数据必须声明 `dependencies` 与 `compatible_components`，组合器据此检查输入/输出匹配。

## 2+3 附录：12 类机械动画组件示例（设计，不是官方条目）

`[PROPOSED]` 本项目目录用 12 个类型作为最小可用集，覆盖任务书建议的 12 个分类：

| # | component_id | category | 机械语境下的职责 |
|---|---|---|---|
| 1 | `mech.base_frame` | mechanism-body | 机架/底板，静止基准 |
| 2 | `mechanical.drive_crank` | mechanical-moving-part | 曲柄输入件，相位来自帧数据 |
| 3 | `mechanical.geneva_wheel` | mechanical-moving-part | 槽轮输出件，index/dwell 状态来自帧数据 |
| 4 | `motion.index_arc` | motion-path | 分度角弧线与相位指示 |
| 5 | `annotation.part_label` | mech-annotation | 部件标注（非运动学来源） |
| 6 | `panel.phase_monitor` | data-panel | 显示 phase、速度比、帧号 |
| 7 | `camera.static_three_quarter` | camera-motion | 固定三分之四视角，可与机械运动独立开关 |
| 8 | `camera.orbit_controlled` | camera-motion | 独立轨道镜头，仅用于对照测试 |
| 9 | `transition.hard_cut` | transition | 场景硬切 |
| 10 | `caption.timeline_note` | caption | 简短测试说明字幕 |
| 11 | `chart.phase_timeline` | chart | 输入角 vs 输出角曲线 |
| 12 | `scene.geneva_drive_3d` | 3d-scene | 由帧数据驱动的 3D/2.5D 场景宿主 |
| 13 | `fx.edge_glow` | light-effect | 非机械光效，须与机械状态隔离 |
| 14 | `audio.click_track` | audio-timeline | 分度点短音，验证音画同步 |

实际目录采用 12 个（含上述核心 12 个，见 `CATALOG.md`）；多于 12 的候选取舍以"可被检索、能参与组合、有明确限制"为准，**不为凑数制造无意义组件**。

## 6. 如何让 Agent 自动选择组件

`[PROPOSED]` 选择流程：
1. 从需求/帧配置抽取所需能力标签（如 `moving_part`、`output_state`、`camera_independent`）。
2. 按 `category` + `capabilities` 检索候选，过滤 `evidence_level` 低于阈值的条目。
3. 检查 `input_parameters` 是否都能从 `evaluate_frame()` 输出获得；不能则记 `UNMET_REQUIREMENT`，不强行替换。
4. 检查 `dependencies` / `compatible_components` 是否闭合；不闭合则拒绝组合。
5. 输出选择理由与拒绝理由；禁止"因为组件存在就选它"。

`[UNVERIFIED]` 该流程在本阶段只做小样本演示，未接入任何自动规划器；与第九阶段 `mechanism_planner.py` 的整合留待后续。

## 7. 官方来源

- https://raw.githubusercontent.com/heygen-com/hyperframes/main/README.md
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/skills.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/video-components.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/data-attributes.mdx
- https://hyperframes.heygen.com/catalog
