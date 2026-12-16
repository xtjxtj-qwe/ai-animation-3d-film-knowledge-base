# Stage 24 知识索引 · 桥梁基础第二阶段（BRDG-05～08）

> 所属：`experiments/BridgeFoundation01/` ｜ 分支：`learning/bridge-foundation-02` ｜ 基线：`5429362daebf063a882e64a8dc5763cfd698e835`（Stage 23 最终归档提交）
> 当前状态：**开发完成 / 待独立审核**（未正式归档，等待独立审核）｜ 真实性等级：**STRUCTURE_VALIDATED**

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
- Stage 25（BRDG-09～14：桥面系与附属设施、连接与空间装配、施工阶段、桥-路-河组合、结构展示动画、综合验证）保持待开展；本阶段不启动 Stage 25。