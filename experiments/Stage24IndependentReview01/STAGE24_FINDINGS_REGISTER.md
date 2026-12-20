# Stage24 独立审核问题登记（Findings Register）

- 被审核分支/SHA：`learning/bridge-foundation-02` @ `7af74da443627712e10b94d992b08f886a38a01f`
- 审核日期：2026-12-20
- 结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`（未发现阻断级缺陷；以下问题为披露项/非阻断项，建议后续单独修复）
- 严重程度口径：阻断（影响归档资格）> 严重 > 中等 > 低 > 披露/提示。本审查未发现“阻断”项。

## 1. 问题总表

| 编号 | 摘要 | 严重程度 | 影响归档 | 类别 |
|------|------|----------|----------|------|
| F-01 | 参数边界/类型校验空档；`config.bounds` 未被消费且部分范围不一致；报告/课程“所有非法参数”表述过宽 | 中等 | 否（非阻断） | 源码/校验契约/文档表述 |
| F-02 | `stage24_checks.js` U05 存在禁止标签空操作循环（死/弱断言） | 低 | 否 | 检查器代码质量 |
| F-03 | `substructure.js:83` 边界表达式恒真（仅偶然拦截 NaN） | 低 | 否 | 代码质量/弱断言 |
| F-04 | BRDG-08 与 knowledge/04 构件字段名、嵌套路径、关系类型枚举与实际接口不一致 | 中低 | 否（非阻断） | 课程/文档准确性 |
| F-05 | `STAGE24_REPORT.md` 文档检查 62/62 与最终提交 SHA 占位未回填 | 低 | 否（非阻断） | 报告完整性 |
| F-06 | WP-07：目标树无 `BRDG_01_14_TOTAL_INDEX.md`，Stage24 无虚假审核通过表述；Stage25 归档该索引为 `REVIEW_STATUS_UNVERIFIED` | 提示 | 否 | 状态冲突调查结论 |
| F-07 | 视觉/视频人工目视仅抽检 4 张截图 + 4 帧视频；未全量逐张逐帧人工审阅 | 披露限制 | 否 | 审核范围披露 |
| F-08 | 测试工作树重生成的 `.blend` 字节哈希变化（`ac33cc41…`），原审核工作树资产未变（`0c10a2b6…`） | 披露说明 | 否 | 测试隔离说明 |

## 2. 逐项详情

### F-01 — 参数边界/类型校验空档及 `bounds` 元数据不一致（中等，非阻断）

- **文件与位置**
  - `experiments/BridgeFoundation01/config/stage24_params.js:145-179`（`bounds` 定义并导出，但全仓 `rg` 无消费者）；
  - `config/stage24_params.js:152`（`tower_shapes` 列 `h/a/portal/column_beam`）vs `src/core/stage24/cable_stayed.js:31`（仅允许 `h/portal`）；
  - `config/stage24_params.js:161,163`（`spans_mm:[6000,80000]`、`pier_column_count:[1,4]`、`bearing_sizes:[200,2500]`）vs `src/core/stage24/substructure.js:50`（单跨 6000～40000）、`:64`（墩柱 1～3）、`:57-60`（支座尺寸只校验正数无上限）；
  - `src/core/stage24/cable_stayed.js:66`（`tower_anchor_min/max_ratio` 未校验有限性）；
  - `src/core/stage24/suspension.js` validate 段（未校验 `side_cable_diameter_mm`，构建处见 `:282,309`）；
  - `src/core/stage24/library_scene.js:13`（`catalog_origin_mm` 仅检查长度 3，不检查元素有限数值）；
  - `STAGE24_REPORT.md:55`（称“所有非法参数/组合由 `Model.validateParams` 返回结构化错误”）；
  - `lessons/BRDG-05_CABLE_STAYED_BRIDGE.md:84`（“非法参数（如…）返回结构化错误”未限定覆盖范围）。
- **实际行为**（独立探针，`evidence/code_probe_results.json`）
  - P1 `CS tower_anchor_min_ratio:'abc'` → `validateParams` `{ok:true,errors:[]}`；`build` 抛 `invalid box CS-ANCH-T01-L-P1-01 560,560,NaN`。
  - P2 `CS tower_anchor_max_ratio:'oops'` → `validateParams ok:true`；build 同上 NaN box 错误。
  - P3 `SB side_cable_diameter_mm:-5` → `validateParams ok:true`；build 抛 `invalid segment cross section SB-SIDE-CABLE-LEFT-L-01`。
  - P4 `LIB catalog_origin_mm:[0,0,'x']` → `validateParams ok:true`；build 抛 `invalid box LIB-BEAM-SIMPLY-SUPPORTED-GIRDER 7000,1500,NaN`。
  - P5 `SUB deck_width_mm:24000, pier_cap_width_ratio:1.0, bearing_elastomeric_size_mm:[3000,3000,120]` → `validateParams ok:true` 且 build 成功（36 构件/41 关系/hash `6a1818b9`），超出 `bounds.bearing_sizes` 上限 2500。
  - P6 `SUB pier_column_count:4` → `validateParams ok:false`（校验器按 1～3），与 `bounds` 的 `[1,4]` 不一致。
  - P7 `CS cable_diameter_mm:100000` → `validateParams ok:true` 且 build 成功 168 构件（无上限），未触发构件 500000 硬上限。
  - P8 未知 overrides 键 `foo_unknown_key:123` → 被并入 params，`validateParams ok:true`，build 成功且 hash 因参数变化（`b3eda361`）。
- **预期行为**：`validateParams` 对所有声明的边界/类型返回结构化错误；`bounds` 被实际校验消费或删除/对齐并明确标注仅供参考；报告与课程表述改为“已覆盖的常见非法参数示例”，或修复后实现真正的全覆盖。
- **是否影响归档**：否。默认 5 场景/537 构件与全部交付资产完全有效；非有限值无法进入模型（`component_library.box/segment` 拒绝 `NaN`）；P5/P7 属自定义有限超界输入，未造成现有交付构件的非法几何或虚假 PASS。属鲁棒性与契约问题，建议后续单独修复并补充 P1～P6 负向测试。
- **修复建议**：以 `bounds` 为单一事实源（或明确移除）补齐数字有限性、正负、上下限及白名单校验；对齐 `config` 与各场景 `validate`（塔形/跨长/墩柱数/支座尺寸）；在 `tests/stage24_node_tests.mjs` 增加 P1～P6 类别用例；同步修订 `STAGE24_REPORT.md:55` 与 BRDG-05 第 84 行。

### F-02 — U05 禁止标签循环为空操作（低，非阻断）

- **文件与位置**：`experiments/BridgeFoundation01/src/validation/stage24_checks.js:108-112`。
- **实际行为**：`for (const tag of forbidden) if (scan.includes(tag) && !(c.model.meta.engineering_boundary || '').includes(tag)) { /* 仅注释 */ }` 没有 `errs.push`，命中 forbidden 标签时该分支不产生错误；U01 与 U05 后续 `:113-115` 对 `meta.truthfulness_level` 与 `comp.attrs.truthfulness_level` 的检查仍有效。
- **预期行为**：命中禁止标签且不在允许说明字段时真正记录错误，或删除无效循环避免误以为已扫描所有字段。
- **是否影响归档**：否（当前模型无越级等级，负向测试 U05 仍通过其他路径触发；且未发现伪造真实性声明）。
- **修复建议**：在空块内 `errs.push('forbidden_tag:' + tag)` 或删除该循环并说明只检查等级字段；增加把 forbidden 标签写入非等级字段的负向测试。

### F-03 — `substructure.js:83` 恒真边界表达式（低，非阻断）

- **文件与位置**：`experiments/BridgeFoundation01/src/core/stage24/substructure.js:83`。
- **实际行为**：`if (!(Number(p.abutment_base_level_mm) < Number(p.abutment_base_level_mm) + 1)) errors.push('abutment_base_level_mm 无效');` 对任何有限数恒真，仅对 NaN/+Infinity 偶然为真。
- **预期行为**：改为显式有限性及范围判断（按 `bounds` 或教学范围），避免恒真/自比较表达式。
- **是否影响归档**：否（默认及变体值合法；实际上下界另由后续数值校验约束，未导致当前模型错误）。
- **修复建议**：替换为显式 `Number.isFinite` + 范围校验并增加负向测试。

### F-04 — BRDG-08 / knowledge/04 构件字段与关系类型说明不符（中低，非阻断）

- **文件与位置**：
  - `experiments/BridgeFoundation01/lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md:23-25`；
  - `experiments/BridgeFoundation01/knowledge/stage24/04_component_library_and_interfaces.md:27,29`。
- **实际行为**：文档称顶层字段含 `bbox_mm`、`corners_mm`、`center_mm`、`dimensions_mm`、`material`、`color`，定向段用 `start_mm/end_mm/direction/length_mm/radius_mm`；实际模型对象为 `bbox:{min,max}`、`size`、`center`、`z_range`、`rotation_rad`、`connection_points`、`attrs`、`display`；定向段为 `endpoints:{start,end}`、`direction_unit`、`obb_basis`、`attrs.length_mm/width_mm/depth_mm`（`radius_mm` 不存在，宽度为 `width_mm`/`depth_mm`）；材质为 `attrs.material`，颜色/显隐为 `display.*`；角点由 `getCorners()` 计算。关系白名单仅 `support/connect/opening_in/attach`，未使用 `adjacent`/`assembly`。
- **预期行为**：文档与实际 `component_library.box/segment/validateComponent` 及关系校验一致，或显式给出“概念字段→存储字段”映射表。
- **是否影响归档**：否（仅文档表述；模型/资产/测试全部通过）。建议文档修订任务修正。
- **修复建议**：按实际对象 schema 更新两处文档，并修正关系类型枚举。

### F-05 — `STAGE24_REPORT.md` 占位未回填（低，非阻断）

- **文件与位置**：`experiments/BridgeFoundation01/STAGE24_REPORT.md:89,109,122`。
- **实际行为**：§5 文档与证据一致性检查行写“见 §9（最终复核后回填）”，§8 写“见 §9 回填与最终交付说明”，§9.3 只指向 `validation/stage24_document_check_report.json` / `logs/stage24_document_check.log` 未直接给出 62/62；§9.1 提交 5 的 SHA 列写“本报告回填提交（最终 HEAD，以 git rev-parse HEAD / 远程分支为准）”，未直接写出 `7af74da443627712e10b94d992b08f886a38a01f`。
- **预期行为**：报告正文写清最终文档检查 62/62、SVG 22/22 等复核数字，并记录提交 5 的实际 SHA（可在后续单独文档提交或归档任务中补记，避免自引用伪填）。
- **是否影响归档**：否（实际验证 JSON/日志存在且本轮 62/62 复跑通过；不影响归档资格，但削弱自包含性）。
- **修复建议**：在后续文档修订或 Stage24 正式归档任务中回填；本审核报告已独立确认实际数字。

### F-06 — WP-07 状态冲突调查（提示，非缺陷）

- **调查对象**：`experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md` 历史“Stage24 独立审核通过”表述。
- **实际结果**：目标树 `7af74da…` 中不存在该文件，也不存在 Stage24 独立审核通过的任何无依据声明；Stage24 文档统一“开发完成 / 待独立审核”。该总索引文件在后续 Stage25 树中出现并已将 Stage24 标为 `REVIEW_STATUS_UNVERIFIED`，引用 `audit/stage24-status-verification-01`（`91135816…`）。
- **处理建议**：不修改该文件；如后续获授权正式归档，以本报告 + 精确 `7af74da…` 作为审核状态依据更新总索引，不追认历史无证据审核，不回填历史日期。详见 `STAGE24_GIT_AND_PROTECTION_AUDIT.md` §6。

### F-07 — 视觉/视频人工抽检范围披露（披露限制）

- 16 张原始截图全部核对哈希且与测试重生成 16 张一致；人工目视抽检 4 张 overview（CS/SB/SUB/LIB）与 4 帧视频（t=1/10/20/27 s）；未逐张人工审阅全部 16 张，也未逐帧人工观看 863 帧视频。视频为截图蒙太奇（GAP-171），全片解码无错误；Blender 对象/几何由脚本全量 537 对象检查（16 检查）+独立打开检查。该限制已在主报告与视觉报告披露，不将抽样目视表述为全量人工目视 PASS。

### F-08 — 测试工作树重生成 `.blend` 哈希差异说明（披露说明）

- 测试工作树 `E:\stage24-review01-test-wt` 中 Blender 检查脚本保存了测试副本，产生 `.blend` 字节 SHA-256 `ac33cc41dec9685c8848d03b9a8ba38ec4815a2f69395b2db3450dc5f832de9e`（4,898,251 B）；审核工作树原始 `.blend` 保持 `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649` 未动；副本几何/对象检查 16/16 通过。测试工作树任何重生成输出均未提交，不构成原始资产修改。

## 3. 已核查且未发现问题的关键项（非发现）

- 被审核 SHA 精确匹配；基线全部固定 SHA 匹配；无保护边界异常。
- 48 项结构检查 260/260 适用通过，0 FAIL，220 NA 单列；58/58 Node、48/48 负向、29/29 变体、8/8 哈希、17 SVG/22 检查、62/62 文档、52/52 浏览器 QA、16 项 Blender 检查全部独立复跑通过。
- 构件/关系/装配计数（537/739/10）与五场景哈希、dump、Blender 对象数、知识文档/报告一致；Stage23 模型哈希未受影响。
- 负向测试真实破坏模型（独立删除/移动拉索均触发目标检查 FAIL）；非空断言/恒真套件不存在（除上述 F-02/F-03 局部弱断言外）。
- 无 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 越级宣称；视觉/视频/Blender 边界披露充分。
- Stage24 原始资产、Stage25 归档、Stage35 归档、main、历史 GAP 与 Stage24 GAP-166～173 全部保护通过；无 Stage24 归档分支、无 Stage36。

## 4. 审核结论

- **无阻断级缺陷**；最终结论 **`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`**，具备 Stage24 正式归档资格（仅资格，不执行归档）。
- 建议后续在单独授权任务中处理 F-01～F-05；本任务仅审核、不修复，完成后停止等待 ChatGPT 独立审核。