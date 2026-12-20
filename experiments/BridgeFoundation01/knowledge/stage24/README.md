# Stage 24 知识索引 · 桥梁基础第二阶段（BRDG-05～08）

> 所属：`experiments/BridgeFoundation01/` ｜ 开发分支：`learning/bridge-foundation-02`（开发 SHA `7af74da443627712e10b94d992b08f886a38a01f`）｜ 基线：`5429362daebf063a882e64a8dc5763cfd698e835`（Stage 23 最终归档提交）
> 当前状态：**已完成独立审核（结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`）并正式归档**（归档分支 `archive/stage24-bridge-foundation-01`；正式归档提交 SHA：`ebe4d408d339a29fbe5749613dafdecf2e9ce7c3`；最终化前置提交 SHA（归档分支远程 HEAD）：`64695f2ce0a5394559ef5afaeb89d3544ab83136`（核验见 `experiments/Stage24ArchiveFix01/STAGE24_FINAL_REMOTE_HEAD_VERIFICATION.md`））｜ 独立审核分支 `audit/stage24-independent-review-01` @ `3c21fccb8b9d364ef7ec46d9d0502424f729b111`；被审核 SHA `7af74da443627712e10b94d992b08f886a38a01f`；独立审核报告 `experiments/Stage24IndependentReview01/STAGE24_INDEPENDENT_REVIEW_REPORT.md`；正式归档报告 `experiments/Stage24OfficialArchive/STAGE24_OFFICIAL_ARCHIVE_REPORT.md` ｜ 真实性等级：**STRUCTURE_VALIDATED**（未达且不得宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`）
>
> **披露限制保留**：独立审核结论为 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；F-01 参数校验边界空档、F-02 U05 空操作循环、F-03 恒真边界表达式、F-04 BRDG-08/知识 04 字段名不一致、F-05 报告占位未回填均保留为待后续独立任务处理的问题；人工目视仅抽检部分截图/视频帧；Blender 测试副本哈希变化已披露；测试通过不等同于物理/工程真实性；GAP-166～173 与全部历史 GAP 保持 OPEN；NOT_RUN / NOT_TESTED / NOT_APPLICABLE 不改写为 PASS。

## 1. 四门课程入口

| 课程 | 课程文档 | 主题 | 主要模型场景 |
|------|----------|------|--------------|
| BRDG-05 | `lessons/BRDG-05_CABLE_STAYED_BRIDGE.md` | 斜拉桥基础：索塔、斜拉索、索面与扇形/竖琴形/辐射形布置 | CS（扇形）、CSH（竖琴形对比） |
| BRDG-06 | `lessons/BRDG-06_SUSPENSION_BRIDGE.md` | 悬索桥基础：主缆、吊索、加劲梁、索塔鞍座、锚碇 | SB |
| BRDG-07 | `lessons/BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md` | 桥墩、桥台、支座与基础装配 | SUB |
| BRDG-08 | `lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md` | 桥梁主要构件三维表达与统一构件库 | LIB |

## 2. 专题知识文档

- `knowledge/stage24/01_cable_stayed_modeling.md`：斜拉桥参数化建模、锚固端点与检查要点。
- `knowledge/stage24/02_suspension_modeling.md`：悬索桥主缆悬链线教学近似、吊索连接与鞍座/锚碇。
- `knowledge/stage24/03_substructure_bearings_foundations.md`：下部结构、支座与基础层级及边界。
- `knowledge/stage24/04_component_library_and_interfaces.md`：40 类构件字典、统一接口、场景 LIB 与跨课程复用。
- `knowledge/stage24/05_validation_truthfulness_and_roadmap.md`：验证矩阵、真实性等级、GAP 与 Stage 25 路线。
- `knowledge/stage24/06_sources_and_references.md`：参考资料与来源使用原则。

## 3. 模型、配置与证据入口

- 唯一参数源：`config/stage24_params.js`（`B24`）。
- 统一构件库：`src/core/stage24/component_library.js`；统一模型入口：`src/core/stage24/model24.js`；场景构建器：`cable_stayed.js`、`suspension.js`、`substructure.js`、`library_scene.js`。
- 检查器：`src/validation/stage24_checks.js`（48 项定义：U01～U12 通用 + CS01～CS10 + SB01～SB10 + SUB01～SUB08 + LIB01～LIB08）。
- Three.js 统一场景：`src/scenes/stage24.html` + `stage24_scene.js`（`window.BRIDGE24` API）。
- 模型 dump：`assets/stage24_model_dump.json`（5 场景，537 构件）。
- Blender 资产：`assets/BRIDGE01_stage24_library.blend`（5 collection，537 对象）。
- SVG 图纸：`drawings/stage24/`（17 张）。
- 截图：`renders/stage24/views/`（16 张）；短验证预览：`renders/stage24/stage24_validation_preview.mp4`（截图蒙太奇，28.77 s，非施工/受力动画）。
- 机器可读验证结果：`validation/stage24_*.json`；执行日志：`logs/stage24_*.log`。

## 4. 状态与保护

- 五个默认模型均 `STRUCTURE_VALIDATED`（含 GEOMETRY_VALIDATED）；不做索力/找形/支座力学/地基承载力/抗震抗风疲劳稳定/规范验算。
- 新增 GAP-166～173 全部 OPEN；Stage 23 及历史 GAP（GAP-157～165、GAP-123～156、GAP-114）保持 OPEN。
- Stage 25（BRDG-09～14：桥面系与附属设施、连接与空间装配、施工阶段、桥-路-河组合、结构展示动画、综合验证）已由后续独立任务归档，不属本次 Stage 24 归档范围；本次归档未修改 Stage 25 归档资产与状态；不启动 Stage 26/36。