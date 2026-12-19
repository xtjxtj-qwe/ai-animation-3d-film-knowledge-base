# Stage33 · M6 可视化数据契约（stage33-visualization-v1）

> 本文件只定义表现层消费接口。物理量含义仍以 `STAGE33_DATA_CONTRACT.md` 为准；本契约不新增物理过程、不改变求解器结果。

## 1. 顶层字段

| 字段 | 类型/约束 | 含义 |
|---|---|---|
| `schema_version` | 常量 `stage33-visualization-v1` | 版本锁；不匹配即拒绝 |
| `model_version` | string | 模型版本 |
| `solver_commit` | string | 生成时求解器提交 SHA，可追溯 |
| `parameter_set` | object | 实际归一化配置 |
| `grid_definition` | `{dimension,n,x,dx,unit_width_m,initial_bed_elevation_m}` | 1D 单元中心坐标；`x.length=n`，`initial_bed_elevation_m.length=n` |
| `physical_time` | `{t_start_s,t_end_s,dt_ice_s,dt_ero_s}` | 真实物理时间，单位 s |
| `animation_time` | `{frame_count,frame_duration_s,total_duration_s}` | 动画时间，与物理时间分离 |
| `time_scale` | `{acceleration_ratio,interpretation,vertical_exaggeration}` | `animation_time_s = physical_time_s / acceleration_ratio` |
| `spatial_units` | `m` | 水平单位 |
| `vertical_units` | `m` | 垂直单位；显示夸张不得改写此字段 |
| `data_channels` | array | 通道元数据（name/units/layout/truth/description） |
| `validation_status` | object | 校验状态与残差 |
| `truth_label` | 常量 `P2_TEACHING_APPROXIMATION` | 真实性标签，禁止在表现层升级 |
| `frames` | array | 真实帧序列 |

## 2. 帧结构

```json
{
  "frame_index": 29,
  "source_step": 30,
  "physical_time_s": 6000,
  "animation_time_s": 2.5,
  "is_final": false,
  "interpolated": false,
  "channel_sources": { "z_b": "solver-field", "...": "..." },
  "channels": { "...": "..." }
}
```

- `frame_index` 从 0 开始；`source_step` 为求解器快照 step，严格递增。
- `channel_sources` 逐帧记录 13 通道来源；`physical_time_s` 单调递增。
- `interpolated=false`：来自真实 `solver.history` 快照。
- `interpolated=true`：仅用于 UI 补间，必须显式标记，**不得作为物理证据**。
- `is_final=true` 且仅末帧；账本等于模拟总账。

## 3. 数据通道（13 项）

| 通道 | 布局 | 单位 | truth | 说明 |
|---|---|---|---|---|
| `z_b` | cell (n) | m | PHYSICS | 当前基岩床面 |
| `s` | cell (n) | m | PHYSICS | 冰面 = `z_b + H` |
| `H` | cell (n) | m | PHYSICS | 冰厚，非负 |
| `q_def` | face (n+1) | m²/s | PHYSICS | Glen 变形通量（有符号） |
| `q_slide` | face (n+1) | m²/s | PHYSICS | 底部滑动通量（有符号） |
| `u_b` | cell (n) | m/s | PHYSICS | 底部滑动标量大小；方向由 `q_slide` 给出 |
| `SMB` | cell (n) | m/s | PHYSICS | 表面质量平衡；负值是消融，不等于侵蚀 |
| `z_ELA` | scalar | m | PHYSICS | 平衡线高度 |
| `erosion_rate` | cell (n) | m/s | PHYSICS | 基岩侵蚀速率（教学参数化） |
| `delta_z_b` | cell (n) | m | DERIVED | `z_b - grid.initial_bed_elevation_m`；负=下切 |
| `V_transit` | scalar | m³ | CONCEPTUAL_LEDGER | 在途碎屑概念账 |
| `V_deposit` | categories | m³ | CONCEPTUAL_LEDGER | `ground/lateral/terminal/outwash` 四类 |
| `V_export` | scalar | m³ | CONCEPTUAL_LEDGER | 出口输出概念账 |
| `V_ice` | scalar | m³ | PHYSICS | 冰体积（导出器附加帧字段，非 CHANNELS 13 项） |

> `V_ice` 位于 `frame.channels` 但不属于 `data_channels` 的 13 项必需元数据通道；导出器与消费者必须保留。

## 4. 强制不变量

导出器 `visualization/exporters/export_visualization.mjs` 在写出前逐帧检查；任一失败即抛错：

1. `z_b.length = s.length = H.length = n`；`q_def.length = q_slide.length = n+1`。
2. `all(H >= 0)` 且所有数值有限。
3. `|s - (z_b + H)| <= 1e-9 m`（逐格）。
4. `delta_z_b[i] = z_b[i] - grid.initial_bed_elevation_m[i]`（逐格，除四舍五入误差）。
5. `physical_time_s` 严格递增，`animation_time_s = physical_time_s / acceleration_ratio`。
6. `SMB`、`erosion_rate`、`delta_z_b` 独立存在；不得用其中一个替代另一个。
7. `V_deposit` 四类均存在且非负有限。
8. 末帧 `is_final=true`；历史帧不得复制末帧账本。
9. 任何插值帧必须 `interpolated=true`。

负向测试覆盖：负冰厚、时间倒退、冰面失配、面布局错误、非有限账本。

## 4.1 FIX-01 来源与零值契约

- `channel_sources` 允许值：`solver-field`、`derived-from-solver-fields`、`contract-zero:*`、`interpolated:display-only`。
- 真实零值仍标 `solver-field`；由模块关闭产生的零值必须标 `contract-zero:sliding_disabled` / `contract-zero:smb_disabled` / `contract-zero:erosion_disabled` / `contract-zero:sediment_disabled`，且对应 `parameter_set.modules.<name>` 必须显式为 `false`。
- 物理模块开启时必需诊断字段缺失、长度错误或出现 NaN/Infinity，导出直接拒绝；不得回退零数组。
- Schema 由 `visualization/schema/schema_validator.mjs`（版本 `stage33-jsonschema-lite-v1`）按 JSON Schema 文件解释执行；“JSON.parse 成功”不算 Schema 验证通过。
- `layout` 枚举为 `cell/face/scalar/categories`；`truth` 枚举为 `PHYSICS/DERIVED/CONCEPTUAL_LEDGER`。

## 4.2 FIX-02 通道身份与双端校验闭环

- **唯一身份源**：`visualization/schema/CHANNEL_IDENTITY.json` 定义 13 个通道的 `name/layout/units/truth/source_field`、合法来源枚举、零值契约白名单、solver-only 与 derived-only 列表。`channel_identity.mjs` 为 JS 端读取入口；导出器 `CHANNELS` / `MODULE_ZERO_CONTRACT` 不再在 exporter 内重复定义。
- **Schema 语义约束**：`data_channels` 增加 `uniqueItemProperties:["name"]` 与 `x-semantic:"stage33-m6-channels-v1"`；验证器实际解释执行语义，不允许通道重名、遗漏、单位/布局/真实性标签漂移或 `source_field` 与通道身份错配。
- **来源契约**：`q_def` 必须来自 `solver-field`；`delta_z_b` 必须来自 `derived-from-solver-fields`；`z_b/s/H` 等几何通道不得使用沉积/滑动模块关闭的 `contract-zero:*`；插值帧全部标 `interpolated:display-only`，非插值帧禁止该标签。
- **双端一致性**：JS `validatePayloadDetailed()` 与 Blender Python `validate_payload()` 对同一份 JSON 执行同口径检查，错误均带类别；共享样本目录 `tests/fixtures/m6_validation/` 在 FIX-02 的 1 合法 + 5 非法 fixture 基础上，FIX-03 新增 13 类负向 fixture，共 1 合法 + 18 非法；另有 21 类逐项非法输入、3 组正向输入与 32 类畸形结构/类型边界，两端判断必须一致。
- 非有限值样本：标准 JSON 无 `NaN`/`Infinity` 字面量，fixture 用 `null` 或字符串哨兵表示被禁止值；JS 内存测试另用真实 `NaN`/`Infinity`。两端均拒绝，不伪造物理模拟结果。

## 4.3 FIX-03 逐通道来源策略与时间元数据

- **逐通道来源策略**：`CHANNEL_IDENTITY.json` 为每个通道定义 `allowed_source_policies`，不再只依赖全局 `source_policies`、`solver_only_channels`、`derived_only_channels` 的叠加推断。`z_b/s/H/q_def/z_ELA` 只允许 `solver-field`；`delta_z_b` 只允许 `derived-from-solver-fields`；`q_slide/u_b/SMB/erosion_rate/V_transit/V_deposit/V_export` 才可按身份使用对应 `contract-zero:*`；所有通道在插值帧只允许 `interpolated:display-only`。
- **载荷投影**：`data_channels` 只携带六项身份字段（`name/source_field/units/layout/meaning/truth`），来源策略保留在唯一身份文件中，不重复写入载荷；导出器 `DATA_CHANNELS` 与 Schema 均按此口径。
- **Schema 语义分发**：`channel_sources` 增加 `x-semantic:"stage33-m6-source-policies-v1"`；语义版本只能来自唯一身份文件，验证器不维护第二套规则。
- **时间元数据**：`physical_time.t_start_s/t_end_s`、`animation_time.frame_count/frame_duration_s/total_duration_s`、`time_scale.acceleration_ratio` 六项必须存在、类型正确且有限；`t_start_s == frames[0].physical_time_s`、`t_end_s == frames[-1].physical_time_s`、`frame_count == len(frames)`、`total_duration_s == frame_count × frame_duration_s`、每帧 `animation_time_s == physical_time_s / acceleration_ratio`，统一 `abs_tol=1e-9`。
- **类型边界**：`bool` 不得作为整数/浮点或物理量；`frame_index`、`source_step` 必须为非布尔整数；`is_final`/`interpolated` 必须为布尔；`V_deposit` 必须且仅含 `ground/lateral/terminal/outwash` 四类。
- **Python 异常安全**：畸形通道名、帧结构、网格/时间配置、末帧非对象均返回结构化 `ok=false`；文件读取与 JSON 解码错误以 `INPUT_ERROR` 返回，不冒充物理校验通过。

## 4.4 FIX-04 Python/Schema 契约一致性与布局唯一源

- **Schema 规则全对齐**：Python `validate_payload()` 覆盖 `VISUALIZATION_SCHEMA.json` 实际使用的全部必需字段、类型、下限与 `additionalProperties:false`：`physical_time.t_start_s/t_end_s/dt_ice_s/dt_ero_s`、`time_scale.interpretation/vertical_exaggeration`、顶层/`grid_definition`/`parameter_set`/`animation_time`/`validation_status`/`frames`/`frame`/`channel_sources`/`channels`/`V_deposit` 的必需字段与额外字段。不存在 Python 接受而 JS Schema 拒绝的已知结构输入。
- **数值异常安全**：Python `_finite()` 排除 bool、NaN、±Infinity 与非数字对象；超大整数（如 `10**400`）由 `try/except (OverflowError, TypeError, ValueError)` 收敛为结构化错误，完整载荷路径（含嵌套数组）不抛未处理异常。
- **布局唯一源**：`CHANNEL_IDENTITY.json` 的 `layout_contract_version=stage33-m6-channel-layout-v1` 与逐通道 `layout`/`minimum` 为布局唯一事实源：cell=n、face=n+1、scalar 单值、categories 为 `ground/lateral/terminal/outwash` 四类非负对象；JS 与 Python 均从身份文件派生布局，不再各自维护 `CELL_CHANNELS`/`FACE_CHANNELS` 等硬编码列表。`V_ice` 为 Schema 独立字段（`extra_channels` 注明），不属于 13 通道身份表。
- **Schema 语义分发**：`x-semantic` 新增 `stage33-m6-channel-layout-v1`，验证器实际解释执行布局校验；语义版本只能来自唯一身份文件。
- **新增负向样本**：`tests/fixtures/m6_validation/` 在 FIX-03 基础上新增 12 类（dt 缺失/非法、interpretation 缺失、vertical_exaggeration 非法、顶层/帧/通道额外字段、超大整数与嵌套、布局契约错配），共 31 组共享 fixture；双端判断一致、错误类别可对应。

## 4.5 FIX-05 整数字段 JS/Python 数值边界一致性

- **问题**：Python `int` 为任意精度，`_check_int()` 原仅检查类型与下限，会接受 JS 侧 `JSON.parse` 解析为 `Infinity`、`Number.isInteger()` 判定为 false 的超大整数，造成双端判断不一致。
- **修复**：`_check_int()` 增加 `_finite(value)` 有限 JS Number 约束：拒 bool、拒低于下限、拒无法表示为有限 JS Number 的整数；`float(value)` 溢出由 `_finite()` 既有异常捕获处理，无未处理异常。对齐语义为「有限且为整数」，**不引入 2^53 安全整数限制**；`_finite()` 职责不变，未通过放宽它修复整数问题。
- **覆盖整数字段**：`grid_definition.n`、`animation_time.frame_count`、`frames[].frame_index`、`frames[].source_step`（`grid_definition.dimension` 按整数 1 精确匹配）。
- **新增负向样本**：`oversized_source_step`、`oversized_source_step_sequence`、`oversized_frame_index`、`oversized_grid_n` 四类，超大值以真实 JSON 数字字面量写入，共 35 组共享 fixture；双端一致拒绝，错误类别可对应，Python 无 `PYTHON_ENTRY`。
- **本轮不宣称物理验证能力升级**，仅封闭契约层整数字段边界一致性。

## 5. 显示映射规则

| 映射 | 规则 | 是否改物理值 |
|---|---|---|
| 高程显示 | `y_display = elevation_m × vertical_exaggeration` | 否；HUD 显示倍率 |
| 带宽 | 展示用 z 宽度，按 x 跨度比例取景 | 否；不参与方程 |
| 冰流箭头 | 方向取 `sign(q)`，长度按本帧 `|q|/max|q|` 归一化 | 否；真实数值仍在 JSON |
| SMB 点 | 蓝=积累，橙=消融 | 否 |
| 侵蚀柱 | 高度按本帧最大 `|delta_z_b|` 归一化 | 否；`userData.delta_z_b_m` 保留原值 |
| 沉积柱 | 高度按本帧四类 `V_deposit` 总量归一化 | 否；`userData.volume_m3` 保留原值 |

显示归一化必须同时满足：

- UI 图例/HUD 明确写“仅显示”。
- 原始值不四舍五入、不被显示缩放覆盖。
- 不得据此反推真实侵蚀深度或真实沉积厚度。

## 6. 时间轴与插值

- 真实帧来自 `solver.history`，当前演示 `snapshotEvery=1`，无插值。
- 若未来需要补间，只能线性插值同一布局通道；face 与 cell 不得混插。
- 插值帧 `interpolated=true`，不得用于账本闭合、误差范数或论文级对照。
- 加速比只改动画播放速度，不改 `physical_time_s`。

## 7. Blender 消费约定

`visualization/blender/import_glacier.py`：

1. 读取顶层 JSON，校验 `schema_version`、`truth_label` 与几何不变量。
2. 以 `grid_definition.x` 建立静态顶点 x 坐标；1 Blender unit = 1 m。
3. 每帧同步更新基底**前后两排**与冰体**顶部/底部两侧共四排**顶点并 `keyframe_insert`；逐帧检查顶点数/面数一致。
4. 保留 `acceleration_ratio`、物理/动画时间、四类沉积账本、`interpolated` 与 `source_step`；逐帧元数据写入 `stage33_frame_0000...` 场景属性和 `stage33_frame_metadata` 文本块，不止保留末帧。
5. 显式设置 `scene.render.fps=30`、`fps_base=30×frame_duration_s`，避免默认 FPS 隐式改变时间关系；物理→动画映射仍只由 `acceleration_ratio` 决定。
6. 不自动创建材质、灯光、镜头或成片；概念沉积账本不生成真实沉积地形。

当前环境未安装 Blender，实际导入状态 **NOT_RUN**；已完成的是 Python 静态编译、纯数据校验与可独立测试数据转换逻辑。

## 8. 与其他契约的关系

- 求解器字段、单位、账本：`STAGE33_DATA_CONTRACT.md`。
- 验证状态与残差：`outputs/visualization/m6_demo_visualization.json` → `validation_status`。
- 场景实现与证据：`STAGE33_M6_VISUALIZATION.md`。
- Schema 原文：`visualization/schema/VISUALIZATION_SCHEMA.json`；验证器：`visualization/schema/schema_validator.mjs`；唯一通道身份源：`visualization/schema/CHANNEL_IDENTITY.json`。
- FIX-01 修复报告：`STAGE33_FIX01_REPORT.md`；FIX-02 修复报告：`STAGE33_FIX02_REPORT.md`；FIX-03 修复报告：`STAGE33_FIX03_REPORT.md`；FIX-04 修复报告：`STAGE33_FIX04_REPORT.md`；FIX-05 修复报告：`STAGE33_FIX05_REPORT.md`。双端测试：`tests/m6_dual_validation.mjs`、`tests/fixtures/m6_validation/`。

## 9. 禁止表述

- “Blender 已验证” —— 否，未安装未运行。
- “MP4 是渲染成片/实时录屏” —— 否，是真实帧步进合成。
- “侵蚀柱高度=真实下切深度” —— 否，仅归一化显示。
- “沉积柱=真实冰碛地形” —— 否，是概念账本。
- “P2 可视化通过即物理验证通过” —— 否。
