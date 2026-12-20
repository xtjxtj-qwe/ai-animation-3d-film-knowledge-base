# Stage24 课程内容与知识文档审核（WP-02）

- 被审核分支/SHA：`learning/bridge-foundation-02` @ `7af74da443627712e10b94d992b08f886a38a01f`
- 开发基线：`5429362daebf063a882e64a8dc5763cfd698e835`
- 审核日期：2026-12-20
- 已阅读文档（相对 `experiments/BridgeFoundation01/`）：
  - `lessons/BRDG-05_CABLE_STAYED_BRIDGE.md`、`BRDG-06_SUSPENSION_BRIDGE.md`、`BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md`、`BRDG-08_BRIDGE_COMPONENT_MODELING.md`；
  - `knowledge/stage24/README.md`、`01_cable_stayed_modeling.md`、`02_suspension_modeling.md`、`03_substructure_bearings_foundations.md`、`04_component_library_and_interfaces.md`、`05_validation_truthfulness_and_roadmap.md`、`06_sources_and_references.md`；
  - `STAGE24_REPORT.md`、`STAGE24_GAPS.md`、`README.md`、`CONVENTIONS.md`、`tests/README.md`；
  - 仓库级 `00_Overview/GAPS.md`、`INDEX.md`、`CHANGELOG.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 中 Stage24 条目（重点核对状态、GAP 与索引，不作全文编辑审校）。

## 1. 课程目标、顺序与概念正确性

| 课程 | 主题 | 核心内容与顺序 | 概念/技术解释核查 |
|------|------|----------------|------------------|
| BRDG-05 | 斜拉桥（CS/CSH） | 构件组成与荷载概念路径（主梁→斜拉索→索塔→基础）→ 参数化（塔数/塔距/塔高/索面/每侧索数/布置形制/塔形）→ 建模步骤 → 检查要点 → 负向证据 → GAP | 概念路径与术语正确；明确指出索力、找形、稳定、抗风疲劳均未验算；CS 扇形默认与 CSH 竖琴形对比、三塔/单索面变体说明与源码参数/构建器一致；GAP-157/158/166/169/173 引用与 GAP 表一致且 OPEN |
| BRDG-06 | 悬索桥（SB） | 构件组成（主缆/吊索/加劲梁/索塔/鞍座/锚碇）→ 参数（主跨/边跨/塔高/垂跨比/吊索间距与数量/分段数/索面）→ 主跨悬链线教学近似与连接 → 边界与 GAP | 明确主缆曲线为 `catenary_teaching_approximation` 教学近似、边跨为分段线性近似，不用于真实找形/索力计算；垂度对称、吊索端点、鞍座、锚碇与 SB02～SB10 检查对应；GAP-157/158/166/167/169/172 全 OPEN |
| BRDG-07 | 桥墩/桥台/支座/基础（SUB） | 构件与层级（墩柱/盖梁/桥台/翼墙/背墙/支座/承台/桩/扩大基础/引道/地层）→ 参数 → 检查与负向证据 → 工程边界 | 说明支座高度 120 mm 校验、群桩参数化、固定/活动仅教学概念标注；明确不做地基承载力/沉降/群桩效应/桩土计算，地层为占位；GAP-157/158/159/162/168 全 OPEN；检查编号 SUB01～SUB08 与源码一致 |
| BRDG-08 | 统一构件库与接口（LIB） | 40 类构件分类、构件库模块、统一接口、塔形装配、目录场景、通用操作、与 Stage23 兼容、边界与扩展规则 | 分类数量 8+4+3+6+8+3+8=40 与实际 `TYPE_DEFS=40` 一致；四类索塔装配 H/A/门形/塔柱+横梁组合与 `buildTowerAssembly` 一致；边界明确盒体/定向段近似、GAP-169/170/173；**但构件字段名与关系类型说明存在文档不一致（F-04）** |

知识文档 `knowledge/stage24/01～06` 与四份课程、`STAGE24_REPORT.md` 在以下关键数字上完全一致（并经本轮独立计算核对）：

- 五场景构件/关系/装配：CS 168/262/2、CSH 168/262/2、SB 126/162/2、SUB 36/41/0、LIB 39/12/4，合计 537 构件；10 个 standard/wide 哈希与报告/知识文档表格一致；LIB 中仅塔类实例 26 种、覆盖类型 28 项（24 普通 + 4 装配）、`covered_assemblies` 4、`catalog_index` 28 项、塔柱 7、塔横梁 6，与 BRDG-08 对应；`TYPE_DEFS` 40 类。
- 48 项检查的分组与数量（U01～U12 共 12、CS01～CS10 共 10、SB01～SB10 共 10、SUB01～SUB08 共 8、LIB01～LIB08 共 8）与源码/结果一致。
- 验证证据表（knowledge/05）中 480/260/260/0/220、58/58、48/48、29/29、8/8、SVG 17/22、Blender 5 集合/537 对象/16 检查、浏览器 QA 52/52/16 截图、文档 62/62、视频 28.77 s/H.264/哈希 `67ed2cf1…` 均与本轮复跑一致。

## 2. 状态一致性审核（开发完成 vs 独立审核 vs 正式归档）

被审核目标 SHA `7af74da…` 的 Stage24 相关文档与配置状态统一为**“开发完成 / 待独立审核”**，未混淆“开发完成—审核通过—正式归档”三态：

- `config/stage24_params.js` 的 `meta.status` 为 `开发完成 / 待独立审核`；
- `knowledge/stage24/README.md` 页头写“状态：开发完成 / 待独立审核（未正式归档）”；
- `STAGE24_REPORT.md` 写明“开发完成 / 待独立审核，不自动启动 Stage25；待 ChatGPT/用户独立审核通过后再进入正式归档流程”；
- `STAGE24_GAPS.md` 与 `knowledge/stage24/05` 写 GAP-166～173 全部 OPEN、Stage25 待开展；
- 未在目标树任何 Stage24 文档/配置中发现 `ACCEPTED`、`已正式归档`、`独立审核通过` 或 `REVIEW_STATUS_UNVERIFIED` 缺失却提前宣布通过的无依据声明（详见 `STAGE24_GIT_AND_PROTECTION_AUDIT.md` WP-07 与 `evidence/wp07_status_conflict_audit.json`）。
- 本次审核报告独立于开发文档；目标提交文档不包含本次审核日期或结论，符合“不得追认历史无证据审核、不得回填历史审核日期”的要求。

## 3. 真实性等级与越级宣称检查

- 所有文档与模型元数据将 Stage24 真实性等级限定为 `STRUCTURE_VALIDATED`（含几何验证/`GEOMETRY_VALIDATED` 子项），并明确列出**未达到** `KINEMATICS_VALIDATED`、`PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED`。
- `STAGE24_REPORT.md`、`knowledge/stage24/05`、四份 lessons 均明确“不计算索力、内力、稳定性、抗风疲劳、真实找形、地基承载力、沉降、群桩效应、支座真实刚度”等；明确“视频是截图蒙太奇，不是施工或受力动画”（GAP-171）；明确“Blender 为闭合盒体近似网格”（GAP-170）；“SVG 为投影示意非施工图”（GAP-173）；“所有参数为教学假设，不是规范/实测值”（GAP-158）。
- 未检索到把跨引擎几何一致、结构检查通过、动画/渲染成功或视频可解码表述为物理正确/工程有效的文字；也无 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 作为当前达成等级的正向宣称（仅作为禁止目标/上限出现）。
- `knowledge/stage24/06_sources_and_references.md` 明确参考资料仅作概念/术语核对，声明未核对具体规范条文/页码/版本编号，未编造条文号或工程实例；文中所列参考书目与公开手册为常规来源，未发现虚假“已核对规范条款”声明。

## 4. 课程与报告中发现的问题

### F-04（中低，文档准确性，非阻断）BRDG-08 / 知识 04 的构件字段名与关系类型枚举与实际接口不符

- 文件与位置：
  - `lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md:23-25`
  - `knowledge/stage24/04_component_library_and_interfaces.md:27,29`
- 实际：模型构件顶层字段为 `id,type,category,group,subgroup,layer,system,zone,geometry_kind,bbox,size,center,z_range,rotation_rad,connection_points,attrs,display`；没有顶层 `bbox_mm`/`corners_mm`/`center_mm`/`dimensions_mm`/`material`/`color`；角点由 `getCorners()` 派生；定向段存储 `endpoints:{start,end}`、`direction_unit`、`obb_basis` 与 `attrs.length_mm/width_mm/depth_mm`；材质/颜色分别在 `attrs.material`/`display.color`；关系类型白名单为 `support/connect/opening_in/attach`，未使用 `adjacent`/`assembly`。
- 预期：课程与知识文档给出的接口字段/关系枚举应与实现和 `validateComponent`/关系校验完全一致，避免后续 Agent 按错误字段名开发。
- 影响：文档可读性问题，不影响模型/测试/资产与真实性边界；建议单独文档修订单处理。非阻断。

### F-01（文档侧，非阻断）关于 `validateParams` 拒绝范围表述过宽

- `STAGE24_REPORT.md:55`：“所有非法参数/组合由 `Model.validateParams` 返回结构化错误”；`lessons/BRDG-05` 第 84 行：“非法参数（如负塔高、非法索面数、未知布置、非法塔数）返回结构化错误”。
- 实际核验：上述课程列举的典型非法参数确实返回结构化错误，但 `tower_anchor_min_ratio='abc'`、`side_cable_diameter_mm=-5`、`catalog_origin_mm=[0,0,'x']` 等可绕过 `validateParams`（见 `STAGE24_CODE_AND_MODEL_AUDIT.md` F-01 与 `evidence/code_probe_results.json`）。课程表述用“如…”举例尚可，但报告“所有非法参数”绝对化不实。
- 预期：报告改为“已覆盖的校验项/常见非法参数返回结构化错误”，并在修复任务中补齐校验或调整 bounds 说明。非阻断。

### F-05（低，文档收尾占位，非阻断）`STAGE24_REPORT.md` 最终复核占位未回填

- 位置：`STAGE24_REPORT.md:89`（文档与证据一致性检查行写“见 §9（最终复核后回填）”；`STAGE24_REPORT.md:109` 写“见 §9 回填与最终交付说明”；`STAGE24_REPORT.md:122` 提交 5 行写“本报告回填提交（最终 HEAD，以 git rev-parse HEAD / 远程分支为准）”）。
- 实际：§9.3 实际表与正文只写“以 `validation/stage24_document_check_report.json` / `logs/stage24_document_check.log` 为准”，未直接写明文档检查 62/62（该报告文件确实存在且记录 62/62，本轮复跑也 62/62）；提交记录未写出最终提交 `7af74da…` 的 SHA 值（依赖读者自行查 git）。
- 预期：在报告正文直接回填最终复核结果（62/62、SVG 22/22 等）与最终提交 SHA；注意自引用提交可在独立文档提交中记录，不伪填。
- 影响：不改变实际验证结果与归档资格，但降低报告自包含性与可追溯性。非阻断，建议与归档前文档修订一并处理。

## 5. 课程与文档结论

- BRDG-05～08 四门课程知识顺序合理、概念与技术解释总体准确，教学近似/未验算/非施工图边界清晰，未把视觉渲染或结构检查夸大为物理/工程验证。
- 状态口径统一为“开发完成 / 待独立审核”，无虚假独立审核通过记录；GAP-166～173 与历史 GAP 引用均为 OPEN。
- 存在 F-04（接口字段文档不一致）、F-05（报告占位未回填）、F-01 文档表述过宽三项非阻断文档问题，建议后续单独文档修订；不影响本次“具备归档资格（带披露限制）”的结论。