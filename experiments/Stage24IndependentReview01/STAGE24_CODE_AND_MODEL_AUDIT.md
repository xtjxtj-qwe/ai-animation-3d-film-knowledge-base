# Stage24 源码、模型与构件库审核（WP-02 / WP-03）

- 被审核分支/SHA：`learning/bridge-foundation-02` @ `7af74da443627712e10b94d992b08f886a38a01f`
- 开发基线：`5429362daebf063a882e64a8dc5763cfd698e835`
- 审核日期：2026-12-20
- 审核方式：源码精读 + 独立执行 `Model.build / Model.validateParams / Checks.run` + 单点破坏与边界探针（`scripts/run_probes.mjs`，结果 `evidence/code_probe_results.json`、`evidence/model_counts_check.txt`、`evidence/stage23_hash_check.txt`）

## 1. 审核范围

已核查文件（相对 `experiments/BridgeFoundation01/`）：

- `config/stage24_params.js`：元数据、真实性等级、变体、五场景默认参数、构件库类型清单、`bounds`、`sources`；
- `src/core/stage24/component_library.js`：40 个 `TYPE_DEFS`、`box`/`segment` 几何原语、`buildTowerAssembly`、角点/包围盒计算、`validateComponent`、关系 API、哈希与向量工具；
- `src/core/stage24/model24.js`：统一入口 `resolveMerged`/`validateParams`/`build`、ID/重复检查、哈希、`query`/`relationsFor`/`getComponent`/`hierarchy`/`applyVisibility`/`applyExplode`/`explodedModel`/`shiftComponent`/`summary`/`cloneModel`；
- 场景构建器：`cable_stayed.js`（CS/CSH）、`suspension.js`（SB）、`substructure.js`（SUB）、`library_scene.js`（LIB）的 `validate` 与关键构建函数；
- `src/validation/stage24_checks.js`：U01～U12、CS01～CS10、SB01～SB10、SUB01～SUB08、LIB01～LIB08 共 48 项检查（精读元数据/关系/几何/参数边界/区域/真实性相关检查与仿真/装配片段，并按检查 ID 抽查其余实现结构）；
- `src/scenes/stage24.html`、`stage24_scene.js`：确认直接加载同源 `model24.js` 与 Three.js 构建真实网格（见 `STAGE24_BLENDER_THREEJS_VISUAL_AUDIT.md`）；
- `tests/stage24_*`：15 个测试脚本的入口、断言结构（重点精读负向测试、Node 测试 F02、文档检查、哈希测试）。

未逐行精读全部 6 个场景构建器的每一段几何放置代码；对未精读部分采用“独立复跑全部结构/负向/变体测试 + 独立构建比对计数/哈希 + 单点破坏探针 + 截图/Blender 同源核验”的组合审计，并在主报告披露该抽查边界。

## 2. 结构、参数与模型一致性核查（通过项）

### 2.1 构件库与模型规模

| 场景 | 构件数 | 关系数 | 装配数 | 构件类型数 | standard hash / full | 文档/报告声明 | 核验 |
|------|-------|--------|--------|------------|----------------------|----------------|------|
| CS 双塔扇形斜拉桥 | 168 | 262 | 2 | 10 | `7dfc3804` / `e5a12916` | 168/262/2 | 一致 |
| CSH 双塔竖琴形对比 | 168 | 262 | 2 | 10 | `a224820d` / `b5bc30f3` | 168/262/2 | 一致 |
| SB 双塔三跨悬索桥 | 126 | 162 | 2 | 12 | `d9fa9381` / `0bc8d395` | 126/162/2 | 一致 |
| SUB 下部结构/支座/基础 | 36 | 41 | 0 | 16 | `18eaed87` / `7d9edbf5` | 36/41/0 | 一致 |
| LIB 构件库目录 | 39 | 12 | 4 | 26 | `a796dad9` / `c78f20c3` | 39/12/4 | 一致 |
| 合计 | **537** | **739** | **10** | — | — | 537（报告/Blender/dump 一致） | 一致 |

- `component_library.TYPE_DEFS` 实际数量为 40，与 `knowledge/stage24/04` 分类表（8+4+3+6+8+3+8=40）一致；LIB 中 `tower_column` 7 根、`tower_cross_beam` 6 根、`covered_types` 28 项、`covered_assemblies` 4 项、`catalog_index` 28 项，与 BRDG-08 文档一致（`evidence/model_counts_check.txt`）。
- wide 变体哈希与文档表格一致；10 个默认/变体哈希互不相同（H03/H01 通过）。
- Stage23 原有 `src/core/model.js` 五场景 standard/wide 哈希独立重算与 `STAGE24_REPORT.md` 一致，且 H08 测试确认 Stage24 构建不改变 Stage23 模型哈希（`evidence/stage23_hash_check.txt`）。

### 2.2 构件库几何与校验

- `box`（`component_library.js:164-201`）：要求合法大写连字符 ID、3 维坐标、尺寸 `>0 && finite && <=500000`、min<max、已知类型、合法 category/group；中心/包围盒/角点关系由公式保证；非法输入抛错（A03 负向测试覆盖）。
- `segment`（`component_library.js:216-266`）：要求合法 ID、端点有限且长度大于 `1e-6`、width/depth 有限正数；构造正交归一 basis 并保留端点、长度、方向；A02/A04 测试正交归一/非法输入。
- `buildTowerAssembly`：H/A/portal/column_beam 四种索塔形制均生成独立语义构件（A05 测试），不是用一个无语义盒子替代。
- `validateComponent`（`component_library.js:399-455`）：检查 ID、类型、group/classification、结构/非结构标志、`teaching_assumption=true`、library_ref、layer、geometry_kind、bbox 有效性与尺寸上限、角点反算包围盒（1 mm 容差）、box size/bbox 一致、rotation、定向段端点/长度/obb_basis 单位正交/方向一致、connection_points 有限且落在 bbox 容差内。独立抽查空模型/破坏字段可识别（F05 测试与 A08 测试通过）。
- `model24.js`：`build` 校验场景/变体/overrides、合并参数、调用构建器 `validate`、检查重复 ID/关系引用、计算确定性哈希；`applyVisibility`/`applyExplode` 不改变原模型哈希与重建结果（H06/H07 通过）；`query`/`hierarchy` 结果与模型一致（Node D 组 58/58 通过）。

### 2.3 检查器真实性核查

- 48 项检查在 `stage24_checks.js` 中按通用/CS/SB/SUB/LIB 分组，结果三态 `PASS / FAIL / NOT_APPLICABLE`，NA 单列不计 PASS。
- 负向套件 `stage24_negative_tests.mjs` 对每个适用检查做真实单点模型破坏并断言目标检查返回 FAIL，本轮独立复跑 48/48 detected proof；不是仅检查文件存在或字段存在。
- 独立抽查：
  - 正常 CS standard：168 构件/262 关系，28 项适用检查全部 PASS、20 项 NA；
  - 非法 `tower_height_mm=-1`：`validateParams` 返回 `ok:false` 及结构化错误；
  - 删除一根 `stay_cable`：CS03 FAIL（`count:47!=48,bucket:1|L|0=5`）；
  - 将首根拉索塔端起点的 X 偏移 300 mm：CS04 FAIL（`start_point_mismatch:CS-CABLE-T01-L-P1-01`）。
- 多个检查直接校验模型对象而非仅校验 JSON 报告：如 U02 唯一性/引用、U03 几何有限性与包围盒、U05 元数据/真实性、CS04 端点与锚固一一对应、CS09 参数边界、SUB04 群桩参数化、LIB01 类型覆盖等。

## 3. 发现的问题

### F-01（中等，非阻断）参数边界/类型校验空档 + `config.bounds` 未生效/不一致

- 位置：
  - `experiments/BridgeFoundation01/config/stage24_params.js:145-179`（`bounds` 定义并挂在 `B24.bounds`，但 `rg` 全源码/测试显示除定义与导出外无任何读取/校验消费）；
  - `config/stage24_params.js:152` `tower_shapes: ['h','a','portal','column_beam']` vs `src/core/stage24/cable_stayed.js:31` 只允许 `h`/`portal`（A形与组合塔在 LIB 中，注释已说明，但配置元数据范围未反映）；
  - `config/stage24_params.js:161` `spans_mm: [6000, 80000]`、`pier_column_count: [1,4]`、`bearing_sizes: [200,2500]` vs `substructure.js:50` 单跨仅允许 `6000~40000`、`substructure.js:64` 墩柱数 `1~3`、`substructure.js:57-60` 支座平面尺寸仅校验 `>0` 无上限；
  - `cable_stayed.js:66` 用 `Number(p.tower_anchor_min_ratio/max_ratio)` 比较但未校验有限数值；
  - `suspension.js` validate 未校验 `side_cable_diameter_mm`（仅构建时在 `suspension.js:282/309` 使用）；
  - `library_scene.js:13` 只校验 `catalog_origin_mm` 是长度 3 的数组，不校验元素有限数值；
  - `STAGE24_REPORT.md:55` 写“所有非法参数/组合由 `Model.validateParams` 返回结构化错误”；`lessons/BRDG-05` 第 84 行同类表述“非法参数（如…）返回结构化错误”亦偏宽（已核对：示例中的非法塔高、索面数、未知布置、非法塔数确实被拒绝，但非数值比例等字段可绕过 `validateParams`）。
- 实际行为（独立探针 `evidence/code_probe_results.json`）：
  - P1 `CS tower_anchor_min_ratio='abc'`：`validateParams` 返回 `{ok:true, errors:[]}`，随后 `build` 抛 `invalid box CS-ANCH-T01-L-P1-01 560,560,NaN`；
  - P2 `CS tower_anchor_max_ratio='oops'`：同样 `validateParams ok:true`，build 抛 NaN box 错误；
  - P3 `SB side_cable_diameter_mm=-5`：`validateParams ok:true`，build 抛 `invalid segment cross section SB-SIDE-CABLE-LEFT-L-01`；
  - P4 `LIB catalog_origin_mm=[0,0,'x']`：`validateParams ok:true`，build 抛 `invalid box LIB-BEAM-SIMPLY-SUPPORTED-GIRDER 7000,1500,NaN`；
  - P5 `SUB deck_width_mm=24000, pier_cap_width_ratio=1.0, bearing_elastomeric_size_mm=[3000,3000,120]`：`validateParams ok:true` 且 `build` 成功 36 构件/41 关系/hash `6a1818b9`，超出 `bounds.bearing_sizes` 声明的 `[200,2500]`；
  - P6 `SUB pier_column_count=4`：`validateParams ok:false`（校验器按 1~3 拒绝），与 `bounds.pier_column_count [1,4]` 不一致；
  - P7 `CS cable_diameter_mm=100000`：`validateParams ok:true` 且 build 成功 168 构件（无上限边界），仍通过构件的 500000 尺寸上限；
  - P8 未知 overrides 键 `foo_unknown_key`：被并入 `params` 且 `validateParams ok:true`（未影响默认值/几何，但参数白名单未限制）。
- 预期行为：`validateParams` 对上述非数值、负值、超界输入返回结构化错误；`bounds` 应被实际校验逻辑消费或从配置移除/对齐并注明仅文档参考；`STAGE24_REPORT`/课程表述应与实际覆盖范围一致（或明确“常见非法参数示例”）。
- 影响评估：默认五场景及全部交付资产（537 构件）完全有效并通过检查；非有限值无法进入最终模型（在 `box`/`segment` 被拒绝）；超界有限值属于未来实验/覆盖输入的鲁棒性不足，未伪造 PASS，未影响本次归档资产正确性。故为**非阻断**，建议后续单独修复任务处理并补测 P1～P5 类输入。
- 关联测试覆盖缺口：`tests/stage24_node_tests.mjs` F02（589-599）仅覆盖 `cables_per_side='abc'`、`tower_height_mm=-1`、NaN 间距、桩径 0、负列距，未覆盖 `tower_anchor_*`、`side_cable_diameter_mm`、`catalog_origin_mm` 及 `bounds` 上限一致性。

### F-02（低，非阻断）U05 真实性检查中存在空操作循环（弱/死断言）

- 位置：`src/validation/stage24_checks.js:108-112`。
- 实际行为：`for (const tag of forbidden) if (scan.includes(tag) && !(c.model.meta.engineering_boundary || '').includes(tag)) { /* ... */ }` 花括号内只有注释，没有 `errs.push(...)`；若禁止标签只出现在模型任意非 meta/attrs.truthfulness_level 字段（如某个 extra 字段或 boundary 文本之外），该循环不会报错。
- 缓解：U01（元数据协议）与 U05 后续（`stage24_checks.js:113-115` 对 `meta.truthfulness_level` 与 `comp.attrs.truthfulness_level` 的 forbidden 检查）仍然生效；当前全部模型与文档未出现越级声明，负向测试 U05 也通过其他分支触发。
- 预期行为：删除该死循环，或将命中 forbidden 且不在允许说明字段的情况真正 `errs.push('forbidden_truthfulness_tag')`。
- 严重程度：低；不影响归档。

### F-03（低，非阻断）`substructure.js` 恒真边界表达式

- 位置：`src/core/stage24/substructure.js:83`：`if (!(Number(p.abutment_base_level_mm) < Number(p.abutment_base_level_mm) + 1)) errors.push('abutment_base_level_mm 无效');`
- 实际行为：对任何有限数值 `x < x + 1` 恒真，该条件只对 `NaN`（及 +Infinity 等）偶然为真，并非有效的范围/语义校验；`abutment_base_level_mm` 的实际合法性由后文数值/范围校验（及 F-01 关注的边界完备性）承担。
- 预期行为：改为明确的有限性与范围校验并与 `bounds` 对齐。属于代码质量/弱断言，低严重程度，不影响当前交付资产（默认值 -4500 及变体均通过全部检查）。

### F-04（中低，文档准确性，非阻断）BRDG-08 与知识文档构件字段/关系类型与实际对象不一致

- 位置：
  - `lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md:23-25` 写几何字段 `bbox_mm`、`corners_mm`、`center_mm`、`dimensions_mm`，定向段 `start_mm`/`end_mm`/`direction`/`length_mm`/`radius_mm`，语义/显示为顶层 `material`、`color`；
  - `knowledge/stage24/04_component_library_and_interfaces.md:27` 写“每个构件至少包含 … `bbox_mm`、`attrs`、`material`、`color`”，第 29 行写关系类型含 `adjacent`、`assembly` 等。
- 实际行为（独立构建 `Model.build('CS')` 检查首构件键）：顶层字段为 `id,type,category,group,subgroup,layer,system,zone,geometry_kind,bbox,size,center,z_range,rotation_rad,connection_points,attrs,display`；不存在顶层 `bbox_mm`、`corners_mm`、`center_mm`、`dimensions_mm`、`material`、`color`。实际为 `bbox:{min,max}`、`size`、`center`、`z_range`、`rotation_rad`、`connection_points:{start,end,center}`；定向段为 `endpoints:{start,end}`、`direction_unit`、`obb_basis`、`attrs.length_mm/width_mm/depth_mm`；材质在 `attrs.material`，颜色/可见性在 `display.{color,opacity,wireframe,visible,render_order}`；角点由 `getCorners()` 计算而非顶层存储。关系类型白名单为 `support/connect/opening_in/attach`（U02/关系 API），当前模型未使用 `adjacent`/`assembly`。
- 预期行为：文档字段名、嵌套层级与关系类型清单应与实际模型对象/校验器保持一致（或明确标注“规范命名 vs 存储字段映射”）。
- 影响：不影响模型本身与检查通过；但会误导后续 Agent/学习者按不存在的字段编写查询或修复代码，建议在后续文档修订中修正。非阻断。

## 4. 其他正向核验

- 模型对象未发现 NaN/Infinity、空几何、负尺寸、重复 ID、悬空关系；`U02/U03/U04/U06` 在全部 10 个场景/变体运行中通过。
- 负向测试真实有效：独立抽查删除/移动拉索均使目标检查 FAIL；48/48 负向测试本轮重跑全部检测成功。
- 构件数/关系数/装配数/哈希与报告、知识文档、Blender 对象数、dump 构件数五方一致。
- Stage24 源码未修改 Stage23 核心模块；H08 与独立哈希重算证明 Stage23 模型行为与哈希未受影响。
- 未发现将教学近似宣称为物理/工程验证的代码级证据；`config/stage24_params.js` 元数据 `grading_ceiling`/`truthfulness_level` 为 `STRUCTURE_VALIDATED`，`model24.js` 与检查器 U01/U05 设置元数据上限并禁止 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 作为等级。