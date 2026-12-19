# Stage35 统一表现层数据契约 `stage35-visualization-v1`

> 任务：`TASK-STAGE35-ERO-07-01`｜日期：2026-12-19
> 文件：`visualization/schema/stage35_visualization.schema.json`、`visualization/schema/channel_identity.json`、`visualization/schema/validate_payload.mjs`
> 定位：**表现层统一契约**，只读消费 Stage29～34 原始输出，不覆盖/不替换上游过程 Schema，不修改科学字段。

## 1. 设计原则

1. **原始数据只读**：适配器读取上游文件并计算哈希；不写回、不重写求解器输出。
2. **父子哈希链**：`source.source_data_hash` = 上游数据文件/载荷 SHA256；`provenance.parent_hash` 必须等于它；`provenance.payload_hash` = 去掉 `payload_hash` 字段后的规范化 JSON SHA256。
3. **物理时间与动画时间分离**：`physical_time` 描述模型时间；`animation_time` 描述播放时间；帧上分别记录 `physical_time_s` 与 `animation_time_s`。
4. **插值帧显式标记**：`interpolated=true` 的帧必须 `ledger_snapshot=null`，不参与账本守恒验证；Stage35 主案例不使用插值帧伪造求解器步。
5. **单位/布局/通道来源显式**：每通道必须有 `units`、`layout`、`truth`、`source_field`、`display_transform`；并与 `channel_identity.json` 一致。
6. **不可用不补零**：`ledger.status` 可为 `available` / `unavailable` / `conceptual`；不支持的通道用 `layout:"unavailable"` 且值为 `null`，不得静默填 0。
7. **真实性不继承升级**：`authenticity.truth_label` 必须等于 `source.truth_label`；禁止出现 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
8. **显示缩放与物理值分离**：`display_transform` 仅说明显示映射；`geometry.vertical_exaggeration` 记录显示比例，不改变通道数值。

## 2. 顶层字段

| 字段 | 类型 | 说明 |
|---|---|---|
| `schema_version` | const `"stage35-visualization-v1"` | 契约版本 |
| `scene_id` | string | 场景标识（适配器确定，可复现） |
| `process_id` | string | `stage29`/`stage30`/`stage31`/`stage32`/`stage33`/`stage34` |
| `process_name` | string | 过程名称 |
| `status` | enum `available`/`research_only` | Stage30 使用 `research_only`（无求解输出） |
| `source` | object | 来源阶段/分支/提交/路径/Schema/哈希/真实性标签 |
| `geometry` | object | 网格布局、尺寸、dx/dy、原点、水平/垂直范围、坐标系、垂直夸张 |
| `physical_time` | object | 物理时间起止、dt、time_scale、frame_count、time_basis |
| `animation_time` | object | fps、动画帧数、时长 |
| `channels[]` | array | 通道声明（name/units/layout/truth/source_field/display_transform/expected_length?） |
| `frames[]` | array | 帧数据（frame_index/physical_time_s/animation_time_s/channels/ledger_snapshot/source_step/interpolated） |
| `ledger` | object | 统一账本摘要（status/unit/initial/input/output/erosion/deposition/final/residual/closure_equation/note） |
| `authenticity` | object | truth_label/calibration_status/limitations |
| `provenance` | object | parent_hash/payload_hash/exporter_version/generated_at/upstream_file_sha256? |
| `process_metadata` | object | 过程特定元数据（账本原文、参数、缺口等），不替代核心字段 |

## 3. 网格布局约定

| `grid_layout` | 含义 | 约束 |
|---|---|---|
| `cell_centered` | 2D 单元中心采样 | `width,height>0`，`dx_m,dy_m>0`；cell 通道默认长度 `width*height` |
| `grid_nodes` | 2D 节点采样（Stage29 非等距 DEM） | `width,height>0`；必须提供 `x_coordinates_m`/`y_coordinates_m` 且严格递增；node 通道长度 `width*height` |
| `1d_profile` | 1D 剖面/冰流网格（Stage33） | `height=1`、`dy_m=0`、`dx_m>0`；cell 通道长度 `width`；face 通道显式 `expected_length` |
| `1d_shoreline` | 1D 岸线网格（Stage34） | `height=1`、`dy_m=0`、`dx_m>0`；cell 通道长度 `width`；Q 通量 face 长度 `width+1` |
| `none` | 无空间网格（Stage30 研究资料） | 仅允许 `status=research_only`、`channels=[]`、`frames=[]` |

`origin` 记录局部坐标原点；`horizontal_extent_m` 记录实际水平范围（米）；`vertical_extent_m` 记录高程/厚度范围（米）；`coordinate_system` 记录轴向与坐标语义（文本）；非等距网格必须保留 `dx_m`/`dy_m` 与坐标数组。

## 4. 通道与账本口径

- 通道 `truth`：`PHYSICS`（上游物理/几何场）、`DERIVED`（由真实场确定性派生，如 bed+sand、厚度差）、`CONCEPTUAL_LEDGER`（Stage33 概念账本）、`RESEARCH_METADATA`（Stage30 研究元数据）、`UNAVAILABLE`。
- 通道 `source_field` 必须精确指向上游字段或确定性派生公式；`channel_identity.json` 为每个过程登记规范单位/布局/truth/source_field/display_transform，验证器拒绝漂移。
- 统一 `ledger` 不混用不同过程体积口径：
  - Stage32：沙层体积 `m^3`，闭合式 `initial + input - output = final + residual`（`input=boundaryInflow+externalSourceInput`、`output=boundaryOutflow`）；`erosion/deposition` 是总过程量，不进入闭合式；`clampedVolume_m3` 为非负诊断量，不进入闭合式。
  - Stage34：bulk 泥沙体积 `m^3`，`initial + input - output = final + residual`（`V_final = V_initial + V_in - V_out + V_source - V_sink`，`residual=V_error`）；`V_erosion/V_deposition` 是总过程量；solid/mass 口径保留在 `process_metadata`，不混入 bulk。
  - Stage33：`status=conceptual`，概念沉积账本（V_transit/V_deposit/V_export + V_ice），不做闭合等式强断言，不补零。
  - Stage31：`status=available`，relaxation 高程体积账本（`initial - erosion + deposition - output = final + residual`），其中 `erosion/deposition` 由 `elevation_before_m/elevation_after_m × cellArea` 确定性派生并与上游 `transferredVolume_m3` 核对；slide 账本独立保存在 `process_metadata`，不混入该闭合式。
  - Stage29：`status=unavailable`（静态 DEM，无侵蚀/沉积账本；`fill_summary` 仅为填洼诊断，保存在 `process_metadata`）。
  - Stage30：`status=unavailable`（R0 研究阶段，无求解输出）。
- 逐帧 `ledger_snapshot`：可用账本必须为对象，至少含 `initial/input/output/erosion/deposition/final/residual`；最终非插值帧的 `final`/`residual` 必须与顶层 `ledger` 一致（相对容差 `1e-6`）。
- Stage33 通道：上游 13 通道 + 帧内额外字段 `V_ice`；Stage35 将 `V_ice` 登记为第 14 个声明通道（`PHYSICS`, `m^3`, scalar），避免丢弃上游字段。
- `status=research_only`（Stage30）：`animation_time` 必须为空（`fps=0, frame_count=0, duration_s=0`），与 `frames=[]` 一致；验证器对 research_only 单独执行 `research_animation_empty` 检查。

## 5. 可执行验证器

`visualization/schema/validate_payload.mjs`：
- 结构验证：按 JSON Schema Draft 2020-12 子集递归检查 `type/required/const/enum/minLength/pattern/minimum/maximum/items/minItems/additionalProperties`。
- 跨字段验证：来源哈希格式、提交 SHA 格式、真实性标签一致且无禁止标签、几何/布局约束、通道身份表一致性、数组长度、非有限值、帧序号/动画时间、物理时间严格递增、插值帧无账本、账本有限性与末帧一致性、`parent_hash` 与 `payload_hash`。
- CLI：`node visualization/schema/validate_payload.mjs <payload.json>`；返回 JSON `{status, errors, checks, payload_hash, frames, ledger_validation_frames}`，FAIL 时退出码 1。

### WP-01 负向测试（真实执行）
`node tests/test_wp01_contract.mjs` → 13/13 通过（`outputs/wp01_contract_tests.json`）：
- 合法 payload 通过；
- 非法 `schema_version`、字段缺失 `scene_id`、单位错误 `cm`、布局错配 `node`、时间倒退、payload 哈希错误、账本 `final` 篡改、真实性标签漂移为 `PHYSICS_VALIDATED`、`parent_hash` 不一致、插值帧携带账本、数组长度错配、通道 null/非有限值，全部被拒绝。

## 5.1 WP-02 适配器与测试（真实执行）

适配器位于 `src/adapters/`：`stage29_adapter.mjs`、`stage30_research_adapter.mjs`、`stage31_adapter.mjs`、`stage32_adapter.mjs`、`stage33_adapter.mjs`、`stage34_adapter.mjs`，公共模块 `common.mjs`，注册表 `index.mjs`。构建脚本 `scripts/build_payloads.mjs` 生成 `outputs/payloads/*.json` 与 `build_report.json`。

`node tests/test_wp02_adapters.mjs` → 39/39 通过（`outputs/wp02_adapter_tests.json`）：每个适配器覆盖有效真实输入、字段缺失、单位或布局错误、哈希篡改、真实性等级漂移；另含 6 个 payload 文件往返验证。

| 适配器 | status | truth | 帧 | 通道 | 关键保留 |
|---|---|---|---|---|---|
| stage29 | available | `P1_KINEMATIC_MASS_TRANSFER` | 1（静态） | 8 | `grid_nodes` 17×17、非等距 dx/dy、x/y 坐标、节点控制面积口径、3 个额外标量场 |
| stage30 | research_only | `R0_RESEARCH` | 0 | 0 | 研究文档哈希、算法/工具目录、GAP-208～214、能力边界；拒绝数值通道/网格 |
| stage31 | available | `P2_KINEMATIC_MASS_TRANSFER` | 1（单步 before/after 双场，不虚构时间轴） | 4 | relaxation 账本闭合、slide 账本与剖面原文、P1/P2 分项 |
| stage32 | available | `P2_EMPIRICAL_PROCESS` | 7（真实快照 step 0/20/…/120） | 10 | 沙层厚度、基底、派生表面高程、侵蚀/沉积、风向、通量、质心、逐帧账本、剖面/迁移/参数 |
| stage33 | available | `P2_TEACHING_APPROXIMATION` | 60 | 14（13+`V_ice`） | 物理/动画时间分离、概念账本、上游动画时间不一致披露 |
| stage34 | available | `P2_EMPIRICAL_PROCESS` | 20 | 10 | 岸线、剖面、波浪、Q_bulk（face）、bulk 账本、solid/mass 原文、V14 PARTIAL 披露 |

## 6. 与上游 Schema 的关系

Stage35 不替换 `terrain-erosion-grid-v1`、`stage31-visualization-payload-v1`、`stage32-aeolian-visualization-v1`、`stage33-visualization-v1`、`stage34-coastal-v1`；适配器在 `process_metadata` 保留上游关键元数据与原始账本，在 `source` 记录来源分支/提交/文件哈希/Schema。任何显示缩放只写入 `geometry.vertical_exaggeration` 与通道 `display_transform`，不回写上游或通道数值。
