# 真实性与质量验证：ARCH-17 地基基础

> 正式可复用条目 · ARCH-17 · 适用于五类基础场景、检查、负向测试、哈希、浏览器、Blender 与视频证据链。

## 1. 真实性等级判定
- 本阶段等级：**STRUCTURE_VALIDATED**（几何与结构/施工逻辑层验证通过；同时满足 GEOMETRY_VALIDATED）。
- 未达到且不得声称：PHYSICS_VALIDATED、ENGINEERING_VALIDATED。
- 原因：没有地勘参数、材料本构/强度参数、设计荷载与组合、承载力/沉降/抗浮/渗流/支护计算或规范符合性校核；几何正确不等于地基承载力满足要求。
- 证据等级标签含义（沿用仓库统一体系）：VISUAL_ONLY < GEOMETRY_VALIDATED < STRUCTURE_VALIDATED < KINEMATICS_VALIDATED < PHYSICS_VALIDATED < ENGINEERING_VALIDATED。本阶段以几何/结构为主；施工动画是状态驱动的时间轴表达，不构成真实动力学或施工仿真。

## 2. 检查矩阵（50 项 × 5 场景）
| 组 | 数量 | 检查内容 | 代表检查 |
|---|---:|---|---|
| OV | 5 | 总览/传力链/埋深/分类/真实性标记 | OV1 关系链完整、OV2 埋深为正、OV3 类型完整、OV4 端点有效、OV5 不越级声明 |
| SH | 8 | 浅基础体系 | SH2 独立基础阶梯/垫层/柱脚、SH3 条基连续、SH4 联合双柱、SH5 筏板覆盖墙、SH6 箱形空腔、SH7 基础梁 17 根、SH8 几何签名互异 |
| DP | 7 | 桩基础体系 | DP1 桩型、DP2 尺寸一致、DP3 桩距 ≥3d 与对称、DP4 桩顶嵌入、DP5 归属/数量、DP6 入持力层、DP7 传力链 |

> **DP3 中 3d 的性质与适用范围**：`≥3d` 是**本教学模型**采用的桩距检查阈值（场景 C 四桩承台、d=500、桩距 1800=3.6d），用于几何对位与对称检查（NEG-12 把桩距缩到 2.4d 应被检出）。它是模型内部一致性判据，**不是**对所有桩型、地层条件与工程项目统一适用的规范结论；真实工程桩距须根据桩型、施工方法、地质条件及适用规范和设计要求确定。此项不改变真实性等级，仍为 STRUCTURE_VALIDATED。
| SG | 6 | 地层与地下水 | SG1 土层连续/坑洞、SG2 水位一致、SG3 基坑边界、SG4 垫层落持力层、SG5 桩穿越土层/水位、SG6 visual_only 声明 |
| RB | 6 | 构造与钢筋 | RB1 垫层、RB2 保护层、RB3 柱插筋、RB4 模板间隙/四侧/不穿插、RB5 钢筋齐全、RB6 假设参数边界 |
| CS | 6 | 施工阶段 | CS1 各 10 阶段、CS2 时间窗连续、CS3 依赖顺序、CS4 对象状态变化、CS5 浅/桩差异、CS6 上部/回填不早于混凝土/拆模 |
| SS | 6 | 空间连接 | SS1 柱—基础、SS2 墙—基础/层间、SS3 桩—承台—柱、SS4 支承链无悬空、SS5 基础—土体、SS6 地上/地下剖切范围 |
| PG | 6 | 程序化生成 | PG1 五场景哈希互异、PG2 尺寸配置驱动、PG3 轴网/墙线/柱位布置、PG4 双哈希敏感性、PG5 非法参数拒绝、PG6 字段/ID/关系主题完整 |

- 五场景各 50/50，共 250/250（`validation/model_structure_checks.json`）。
- 每项检查都有说明与错误列表，不以测试数量替代质量；每项负向测试均绑定目标检查 ID。

## 3. 负向测试（38/38）
`tests/run_negative_tests.js` 用 `cloneModel(m)` 深拷贝真实模型、变异后调用 `runOnly(m, targetCheck)`，断言目标检查 `ok=false` 且给出错误。覆盖：
- 缺构件/缺关系（NEG-01/03/05/08/09/14/16/20/21/25/27/34/35/38）
- 错位/越界/穿插（NEG-04/06/12/13/19/24/26/32/33/36）
- 参数/标记篡改（NEG-02/07/10/11/15/18/22/23/28）
- 施工逻辑/状态对象（NEG-29/30/31/37）
结果：38/38 通过（`validation/negative_test_results.json`）。负向测试曾实际暴露并修复的问题：DP6 持力层判定误用 max（应为最深 bearing 层顶面 min），说明负向测试不是形式主义。

## 4. 哈希与确定性（9/9）
- H01 同参重复一致；H02 五场景 hash/hashFull 互异；H03 仅几何 +10mm 改变几何与全量哈希；H04 仅增关系只变全量哈希；H05 仅改 teaching_assumption 标志只变全量哈希（已把 attrs 纳入全文载荷）；H06 payload schema 字段完整；H07 几何载荷覆盖全部构件 bbox；H08 改桩长只影响 C 不影响 A；H09 改 id 必变哈希。
- 最终哈希表见 `validation/hash_test_results.json`；浏览器 B03/B15 验证浏览器与 Node 哈希一致与重复生成一致。

## 5. 浏览器、模型结构、渲染与视频证据
- 浏览器 QA 29/29（`validation/browser_qa_report.json`）：WebGL 正常、五场景哈希一致、Mesh 数=构件数、画面非背景占比>0.05、无 GL 错误、A/B/C/D/TYPES 对象状态变化（B06–B10）、React 面板挂载与按钮/复选框/下拉交互（B11–B14）、相机视图切换（B16）、无 JS 错误（B17）。
- 浏览器造状态采样：`validation/browser_construction_samples.json`（A 场景帧 2/8/20/28/34/50/62/76/86/100/104）。
- 截图与关键帧 23/23（`validation/scene_screenshots.json`）：8 张视图（A/B/C/D/TYPES/桩细节/钢筋细节/平面）+ 15 张关键帧。
- Blender 几何报告 28/28（`validation/blender_geometry_report.json`）：1096 对象、尺寸一致、命名唯一、关系端点、竖向范围、GLB 导出。
- 视频检查 6/6（`validation/video_render_report.json`）：H.264 1280×720 30fps 360 帧 12.000s，SHA256 绑定，6 个解码帧互异，全片无 ≥0.5s 冻结。

## 6. 参数来源与假设标记
- 所有构件 `attrs.teaching_assumption=true`；土层 `visual_only=true, assumed=true`；钢筋 `teaching_only=true`（部分）；模型 meta 与每课文档均声明“非工程设计/施工依据”。
- 概念来源（GB 50007-2011、GB 50202-2018、JGJ 94-2008、16G101-3/22G101-3、GB 50010）仅用于概念核对，未逐条实现条文。
- 任何新参数必须说明是“概念线索”还是“教学假设”，不得冒充地勘/设计/规范数据。

## 7. 未验证事项与能力边界（对应 GAP）
| 缺口 | 内容 |
|---|---|
| GAP-123 | 土层、水位、尺寸、钢筋、工期均为教学假设，无勘察/设计依据 |
| GAP-124 | 未做地基承载力、沉降、抗浮、渗流、支护、结构承载力与规范符合性计算，等级上限 STRUCTURE_VALIDATED |
| GAP-125 | 钢筋为抽样示意（4–8 根/方向、名义 16mm、视觉加粗 60mm、锚固/搭接未校核） |
| GAP-126 | 桩为直桩几何示意，不表达成孔/沉桩工艺、扩底、接桩、完整钢筋笼、检测 |
| GAP-127 | 三维剖切为裁剪平面无实体切面填充；土体为分层 AABB 环形近似，无渗流/真实地质体 |
| GAP-128 | 施工阶段为教学时间轴，未建模工期、机械、支护、降水、施工缝/后浇带与安全 |
| GAP-129 | 桩承台下垫层、桩头凿除/截桩细部未单独建模 |

以上缺口均独立编号、保持 OPEN，不因本阶段检查通过而关闭。

## 8. 复核命令与产物索引
- 复现命令：见 `README.md` 与 `STAGE17_REPORT.md` §8。
- 结果 JSON：`validation/{model_structure_checks,node_test_results,negative_test_results,hash_test_results,browser_qa_report,blender_geometry_report,video_render_report,scene_screenshots,plate_render_report}.json`。
- 绘图：`drawings/` 6 张 SVG（关系图/类型对比/桩承台/钢筋保护层/地层水位/施工时间轴）。
- 视频：`renders/ARCH17_foundation_lesson.mp4`；关键帧 `renders/keyframes/`；视图 `renders/views/`；视频抽帧 `renders/video_frames/`；资产 `assets/foundation_library.blend/.glb`。