# Stage 24 验证矩阵、真实性与路线图知识

## 1. 五场景基线

| 场景 | 课程 | standard 构件/关系/装配 | standard hash / full | wide hash / full |
|------|------|--------------------------|----------------------|------------------|
| CS 双塔扇形斜拉桥 | BRDG-05 | 168 / 262 / 2 | `7dfc3804` / `e5a12916` | `a7191fa4` / `5eb8ee02` |
| CSH 双塔竖琴形斜拉桥（对比） | BRDG-05 | 168 / 262 / 2 | `a224820d` / `b5bc30f3` | `096f3015` / `65e79457` |
| SB 双塔悬索桥 | BRDG-06 | 126 / 162 / 2 | `d9fa9381` / `0bc8d395` | `1101ee0f` / `cfc140f3` |
| SUB 下部结构/支座/基础装配 | BRDG-07 | 36 / 41 / 0 | `18eaed87` / `7d9edbf5` | `3320c10e` / `7c647eea` |
| LIB 统一构件库 | BRDG-08 | 39 / 12 / 4 | `a796dad9` / `c78f20c3` | `d99efe7b` / `958c162d` |

合计 537 构件；wide 变体保持结构与参数体系一致，改变桥宽/目录间距并产生不同哈希。

## 2. 检查定义（48 项）

- 通用 U01～U12：元数据与真实性边界、ID/关系完整性、几何/包围盒、分类与显示属性、类型字典与字段、关系语义、坐标/单位、图层/拆解、确定性哈希、结构关系覆盖、区元数据。
- CS01～CS10：斜拉桥构件、塔位/塔高、拉索数量、锚固端点、布置形制、索面配置、无悬空/穿入、关系链、参数边界与唯一性、区域同步。
- SB01～SB10：悬索桥构件、主缆连续、悬链线教学形态、吊索数量/间距、吊索端点、鞍座、锚碇连接、无穿模/悬空、支承连接体系、与斜拉桥体系区分。
- SUB01～SUB08：必需构件、装配层级、支座接触与概念标注、群桩参数化、墩台/基础位置、桥台/引道衔接、基础/地层占位边界、分层操作。
- LIB01～LIB08：类型覆盖、索塔装配、接口完备、几何/端点、类型注册一致性、分组/拆解、Stage 23 兼容、跨场景命名/接口一致性。

每项结果按 `PASS` / `FAIL` / `NOT_APPLICABLE` 记录；NA 单列不计 PASS。每项检查均配有真实单点破坏的负向测试，验证目标检查确实返回 FAIL。

## 3. 实际验证证据（以 `validation/stage24_*.json` 为准）

| 验证 | 结果 | 产物 |
|------|------|------|
| 模型结构检查（5 场景 × 2 变体 × 48） | 480 总项；适用 260 / PASS 260 / FAIL 0 / NA 220；allOk=true | `validation/stage24_model_structure_checks.json` |
| Node 功能测试 | 58/58 PASS | `validation/stage24_node_test_results.json` |
| 负向破坏测试 | 48/48 detected PASS | `validation/stage24_negative_test_results.json` |
| 参数变体测试 | 29/29 PASS（完整 48 项检查 + hash 变更） | `validation/stage24_variant_test_results.json` |
| 哈希测试 | 8/8 PASS | `validation/stage24_hash_test_results.json` |
| SVG 参数对应 | 17 文件 / 22 检查 PASS | `validation/stage24_svg_parameter_report.json`、`stage24_svg_drawing_manifest.json` |
| Blender 构建与几何检查 | 5 collection / 537 对象 / 16 检查 PASS；blend 4,898,251 B，SHA256 `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649` | `validation/stage24_blender_geometry_report.json`、`assets/BRIDGE01_stage24_library.blend` |
| 浏览器 QA | 52/52 PASS，16 张真实截图，零页面错误 | `validation/stage24_browser_qa_report.json`、`stage24_scene_screenshots.json` |
| 短验证预览视频 | 28.77 s / 1280×720 / 30 fps / H.264 / 16 截图蒙太奇；SHA256 `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b` | `validation/stage24_video_report.json`、`renders/stage24/stage24_validation_preview.mp4` |

## 4. 真实性等级与禁止宣称

当前等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）。本阶段未达到且不得升级为 KINEMATICS_VALIDATED / PHYSICS_VALIDATED / ENGINEERING_VALIDATED。

禁止宣称：斜拉索/主缆真实受力状态、索力或成桥线形求解、桥墩/桥台/基础地基承载力或沉降验证、支座真实力学模型、抗震/抗风/疲劳/稳定验算、施工阶段可行性、规范符合性、BIM/IFC 工程交换。

## 5. GAP 与 Stage 25 待学习内容

新增 GAP-166～173 全部 OPEN（见 `STAGE24_GAPS.md` 与 `00_Overview/GAPS.md`）；GAP-157～165、GAP-123～156、GAP-114 保持 OPEN。Stage 25（BRDG-09～14）保持待开展：

- BRDG-09 桥面系与附属设施
- BRDG-10 桥梁构件连接与空间装配
- BRDG-11 桥梁施工阶段
- BRDG-12 桥梁与道路、河流、山地的组合
- BRDG-13 桥梁结构展示动画
- BRDG-14 桥梁域综合验证

完成 Stage 24 后停止，不自动启动 Stage 25；后续需独立审核通过后再进入正式归档流程。