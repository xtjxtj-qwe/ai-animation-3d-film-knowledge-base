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
`node tests/test_wp01_contract.mjs` → **20/20 通过**（FIX-01 修订，`outputs/wp01_contract_tests.json`）：
- 合法 payload 通过；可用通道 scalar 接受数值；明确 `UNAVAILABLE`/`layout=unavailable` 通道接受合法 null。
- 非法 `schema_version`、字段缺失 `scene_id`、单位错误 `cm`、布局错配 `node`、时间倒退、payload 哈希错误、账本 `final` 篡改、真实性标签漂移为 `PHYSICS_VALIDATED`、`parent_hash` 不一致、插值帧携带账本、数组长度错配，全部被拒绝。
- FIX-01 修复 `finiteDeep(null)` 误判：数值通道改为逐元素验证（`channel_values_numeric` / `channel_values_finite`），scalar 用 `channel_scalar_numeric` / `channel_scalar_finite`，categories 用独立规则；合法 unavailable null 不受影响。
- CT-N12 修复：数值数组元素改为 null 后**重新计算 payload_hash**，验证器因 `channel_values_numeric:sand_thickness_m:1` 失败（哈希校验通过），错误类别可断言；新增 CT-N13~N18（字符串/false/NaN/Infinity cell、scalar null、unavailable 合法性、unavailable 携带数值）。所有负向测试断言错误类别，非仅 `status=FAIL`。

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

## 5.2 WP-03 / WP-04 主验证案例与独立 Viewer（真实执行）

- **WP-03**：`scripts/wp03_stage32_case.mjs` 读取 `outputs/payloads/stage32_payload.json`，独立重算 7 帧沙层体积、账本闭合、侵蚀/沉积互斥、`surface = bed + sand` 与剖面行；输出 `outputs/wp03/stage32_checks.json` **52/52 PASS**、`stage32_scene_spec.json`、`stage32_profiles.json`、`stage32_frame_ledgers.json`、`stage32_case_manifest.json`（`max_volume_diff_m3 = 3.27e-11`、`max_closure_diff_m3 = 0`、`profile_max_abs_diff_vs_upstream = 0`）。
- **WP-04**：独立 Three.js viewer `visualization/threejs/index.html` + `app.js` + vendored `three.module.js`（r160）。只读消费 6 个 payload，支持 2D 单元网格（stage32）、非等距节点网格（stage29）、单步 before/after（stage31）、1D 冰流幕布（stage33）、1D 岸线条带（stage34）、Stage30 研究目录；`DISPLAY_SCALE = 1`，`vertical_exaggeration` 取自 payload。
- 浏览器 QA（真实 Chromium / WebGL2，playwright-cli）：`scripts/qa_eval.js` → `scripts/wp04_qa_report.mjs` → `outputs/wp04/wp04_qa.json` **39/39 PASS**，`stage32_frame_states` 记录 7 帧逐帧状态（供 WP-05 跨引擎对照）；URL 随机访问 `?payload=stage33_payload.json&frame=37` → frame 37 / 物理 7600 s / 动画 37/12 s / 控制台 0 错误（`outputs/wp04/wp04_url_access.json`）；关键帧截图 10 张（`outputs/wp04/screenshots/`）。

## 5.3 WP-05 Blender / Cycles 与跨引擎数值对照（真实执行）

- `visualization/blender/import_stage35.py`：真实 Blender 4.5.10 LTS 读取同一 `stage32_payload.json`，按真实 SI 比例建几何（Blender `(X,Y,Z) = Three.js (x,z,y)`）：每帧 `Frame_%02d_step_%s` 集合含 `Bed`（400 顶点 / 361 面）、独立 `Sand` 层（400 顶点，仅正沙厚单元建面避免与 bed 共面 z-fighting）、`Erosion`/`Deposition`（非零单元 quad，真实数值 props）、`Profile` + `ProfileCurve`（20 点）、`Wind` 箭头、`Centroid` 球、`Ledger` Empty（含 `physical_time_s/animation_time_s/source_step/interpolated/payload_hash/source_hash/truth_label/ledger_json`）；逐帧 `hide_render/hide_viewport` 关键帧（常量插值）+ timeline markers；保存 `outputs/wp05/stage35_stage32.blend`（1,683,430 B，SHA256 `7af09174…`）。
- Cycles 实际渲染（`outputs/wp05/blender_import_report.json`）：引擎 `CYCLES`，设备 `GPU`（NVIDIA GeForce GTX 1060 6GB，CUDA），48 samples，OIDN 降噪，1280×720，AgX / AgX - Medium High Contrast；frame 6 与 frame 0 各 1 张 PNG（`outputs/wp05/cycles_stage32_frame06.png` 812,089 B、`cycles_stage32_frame00.png` 745,097 B），单帧 ~7 s。
- `visualization/blender/validate_stage35.py`：重开 `.blend`，不引用导入脚本，从 payload 独立重算期望值逐项核对（场景来源属性、时间轴、集合/对象数、bed/sand 全部顶点坐标、侵蚀/沉积单元数与 max/sum、剖面与曲线点、风向、质心、账本、逐帧显隐、Cycles 配置、渲染 PNG 哈希）；**104/104 PASS**（`outputs/wp05/blender_validate_report.json`；Blender 顶点为 float32，容差 1e-5 m，实测最大偏差 < 1e-6 m）。
- `scripts/wp05_cross_engine.mjs`：Three.js（WP-04 逐帧状态）↔ Blender（重开校验）↔ payload 三向对照，7 帧 × 时间步/物理时间/动画时间/顶点数/水平范围/高程范围/侵蚀沉积单元/账本 9 字段/质心/风向/剖面关键点 + 哈希与渲染产物；**83/83 PASS**（`outputs/wp05/cross_engine_comparison.json`；最大差异：时间 0 s、账本 0 m³、Blender float32 顶点 9.53e-7 m）。

## 5.4 WP-06 Remotion 数据驱动综合动画（真实执行）

- `scripts/wp06_prepare.mjs` 从已校验的 stage32 payload 抽取 `visualization/remotion/src/lesson_data.json`（SHA256 `4fca9088…`，与 `outputs/wp06/lesson_data_manifest.json` 一致；仅复制真实值，不做插值/平滑/合成），并只读复制 Cycles 与 Three.js 真实引擎画面到 `visualization/remotion/public/`（哈希记录）。
- `visualization/remotion/`（Remotion 4.0.550 + React 18.3.1，`node_modules` 通过目录联接复用 `ArchitectureFoundation05/node_modules`，已被 `.gitignore` 忽略）：Composition `Stage35Lesson`，1920×1080、30 fps、1080 帧 = 36.0 s，8 章节：标题/真实性 → 初始地形 → 过程条件 → 侵蚀与输运 → 物质再分配与沉积 → 前后剖面与账本 → 跨引擎一致性 → 阶段谱系与来源。所有数值来自 `lesson_data.json`；地图/剖面/账本/统计随真实快照索引跳转，不做帧间数值插值；仅 UI 透明度/进度为时间函数。
- 渲染（`outputs/wp06/wp06_render_report.json`）：
  - 代理版 `stage35_lesson_proxy.mp4`：960×540、30 fps、1080 帧、36.0 s、h264 High、crf 28、concurrency 1，渲染 100 s，1,015,619 B，SHA256 `517f9a12…`，状态 **RENDERED**；
  - 正式版 `stage35_lesson_full.mp4`：1920×1080、30 fps、1080 帧、36.0 s、h264 High、crf 18、concurrency 2，渲染 125 s，5,507,250 B，SHA256 `2a9dfc1f…`，状态 **RENDERED**；
  - 随机访问可复现：8 个帧（30/150/270/400/550/700/880/1020）正序与逆序各渲染一次，PNG SHA256 **8/8 相同**（`outputs/wp06/stills_check.json`）；
  - 视频关键帧 8 张（`outputs/wp06/frames/`）由 ffmpeg 从正式版抽取。
- 边界：Remotion 片为 2D 数据驱动技术展示（平面图/剖面/账本/跨引擎证据画面），不是实时三维 WebGL 录制，不提升真实性等级；详见 `STAGE35_GAP.md`。
