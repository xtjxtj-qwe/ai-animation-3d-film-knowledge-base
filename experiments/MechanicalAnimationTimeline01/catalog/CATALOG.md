# 机械动画组件目录（Stage 10 · 小型示例）

> 本目录是**本项目自建**的 13 个组件元数据示例，不是 HyperFrames 官方 Catalog 的复制品。官方组织方式研究见 `references/HyperFrames/COMPONENT_CATALOG_RESEARCH.md`。
> 所有条目均为 `PROPOSED` 设计，证据等级逐条写在 JSON 中，不因组件存在而升级。

## 1. 目录内容

| component_id | category | evidence_level | 作用 |
|---|---|---|---|
| `mech.base_frame` | mechanism-body | APPROXIMATION | 静止机架基准 |
| `mechanical.drive_crank` | mechanical-moving-part | VERIFIED | 输入曲柄 |
| `mechanical.drive_pin` | mechanical-moving-part | VERIFIED | 曲柄销（平移） |
| `mechanical.geneva_wheel` | mechanical-moving-part | VERIFIED | 槽轮输出件（index/dwell） |
| `motion.index_arc` | motion-path | APPROXIMATION | 分度角轨迹 overlay |
| `annotation.part_label` | mechanical-annotation | APPROXIMATION | 部件标注 |
| `panel.phase_monitor` | data-panel | DERIVED | 逐帧状态面板 |
| `camera.static_three_quarter` | camera-motion | APPROXIMATION | 固定机位 |
| `camera.orbit_independent` | camera-motion | APPROXIMATION | 独立轨道机位 |
| `transition.hard_cut` | transition | DERIVED | 整数帧硬切 |
| `caption.timeline_note` | caption | APPROXIMATION | 定时字幕 |
| `chart.phase_timeline` | chart | DERIVED | 输入/输出角曲线 |
| `scene.geneva_drive_3d` | 3d-scene | APPROXIMATION | 帧驱动场景宿主 |
| `fx.edge_glow` | light-effect | APPROXIMATION | 静态光效 |
| `audio.click_track` | audio-timeline | UNVERIFIED | 分度点音轨（未接实际音频） |

实际文件数 14（覆盖任务书所列 12 类，机械运动部件按输入/输出拆分）。

## 2. Schema

字段：`component_id`、`name`、`category`、`description`、`capabilities`、`input_parameters`、`output`、`dependencies`、`compatible_components`、`limitations`、`evidence_level`、`example_usage`。

`input_parameters[].source` 只允许：
- `computed`：必须能由 `evaluate_frame()` 输出提供；
- `user_specified`：用户显式提供；
- `project_parameter`：项目配置，不得当行业定律；
- `unresolved`：缺口，组合时必须拒绝或标 UNMET。

完整 schema：`component_schema.json`。

## 3. 检索示例

```bash
python experiments/MechanicalAnimationTimeline01/scripts/test_catalog.py
```

结果写入 `validation/catalog_test_results.json`。示例查询：

| 查询 | 结果 |
|---|---|
| `capability=intermittent_indexing` 且 `min_evidence=VERIFIED` | `mechanical.geneva_wheel` |
| `category=camera-motion` 且 `capability=independent_channel` | 静态 + 轨道两个摄像机组件 |
| 全文 `dwell` | 槽轮、轨迹、面板等 |
| `category=mechanical-moving-part` 且 `min_evidence=VERIFIED` | 曲柄、销、槽轮；APPROXIMATION 件被过滤 |

检索不是"按名字猜"：先按能力/类别过滤，再按证据等级过滤，再检查输入来源是否可获得。

## 4. 组合示例

`catalog_tools.compose(components, "scene.geneva_drive_3d")` 做三件事：
1. 递归展开 `dependencies`，形成闭合依赖集；
2. 检查每个 `computed` 输入名是否存在于 `evaluate_frame()` 输出字段集合；
3. 检查 `compatible_components` 引用是否存在，并把 `UNVERIFIED` 组件标为警告。

实测结果：`scene.geneva_drive_3d` 组合 `FEASIBLE`，依赖 `mechanical.geneva_wheel → mechanical.drive_pin → mechanical.drive_crank → mech.base_frame`；`audio.click_track` 单独组合为 `FEASIBLE_WITH_WARNINGS`（证据等级 UNVERIFIED，且本阶段未接实际音频）。

## 5. 使用边界

- 组件只描述**如何呈现帧数据**，不产生机械运动学；运动学仍来自 `MechanicalGenevaDrive01`。
- `fx.edge_glow`、`caption.*`、`chart.*` 等派生显示不得作为机械运动证据。
- 摄像机组件必须保持独立通道；开/关不得改变 `mechanism` 字段（已由 5 帧浏览器测试验证）。
- `audio.click_track` 未接入实际音频文件，禁止写成"音画同步已验证"。

## 6. 官方来源

组织方式参考 `references/HyperFrames/COMPONENT_CATALOG_RESEARCH.md`；组件内容为本阶段建议新增（`PROPOSED`）。
