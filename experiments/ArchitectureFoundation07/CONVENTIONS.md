# ARCH-19 统一接口契约（各工作包必须遵守）

> 本文件是 `learning/architecture-foundation-07` 内所有代码的唯一接口约定。主 Agent 负责统一接口和最终集成，各工作包不得随意改动公共 schema。

## 1. 单位与坐标
- 数据层：毫米 mm，+Z 向上，右手系；与 ARCH-17/18 一致。
- 场景层：米 m，仅在 `src/scenes/scene.js` 内通过集中 `toM = mm => mm / 1000` 转换；数据层不得混入米制。
- 图纸：模型 mm 直接映射 SVG 像素，标注单位 mm。

## 2. 可复用底座（只读复用，不改源文件）
| 复用 | 路径 | 用法 |
|---|---|---|
| 单位/容差/哈希 | `experiments/ArchitectureFoundation01/src/core/units.js` | Node require 或浏览器 script 引用 |
| Three.js | `experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js` | 浏览器本地引用，不使用 CDN |
| 浏览器范式 | `experiments/ArchitectureFoundation06/tests/browser_harness.mjs` | 复制范式到本阶段改端口 9407，不改原文件 |
| Remotion/esbuild/React/TS | `experiments/ArchitectureFoundation05/node_modules`（经由本目录 node_modules Junction 共享，不入库） | 本阶段 `package.json` 独立 |
| Blender 检查范式 | `experiments/ArchitectureFoundation06/tests/blender_build_check.py` | 本阶段改写为六场景 230 对象检查，不改原文件 |

## 3. 唯一参数源
`config/floor_system.js`（UMD：Node `module.exports` / 浏览器 `ARCHKB.floorParams`）。
- 顶层字段：`meta`、`variants`（standard/wide）、`classifier`、`spanThicknessGuide`、`assumptions`。
- `meta.schema='arch19-floor-v1'`、`units='mm'`、`grade_ceiling='STRUCTURE_VALIDATED'`。
- 所有主要构件尺寸、柱网、梁网、板厚、肋高/肋距、洞口、支承条件均由参数控制；禁止多文件重复硬编码同一尺寸。

## 4. 统一数据结构（`src/core/model19.js`）
- `build(sceneId, variant)` 输出：`{ meta, sceneId, variant, params, components, relations, openings, zones, hash, hash_full }`；`buildAll(variant)` 返回六场景映射。
- 构件：`id,type,category(structural/non_structural),group,system,zone,bbox{min,max},size,center,z_range,attrs`。
- 关系：`id,kind(support/adjacent/assembly/opening_in/embedded_in),from,to`；`support` 方向为“被支承构件→支承构件”。
- 洞口：`id,type,shape,host,min,max` 或圆柱 `center,radius,length`。
- 六大场景 ID 固定：`A` 梁板式、`B` 单双向板对比、`C` 肋梁/井字/密肋、`D` 无梁、`E` 压型钢板组合、`F` 预制楼盖。不得用一个普通楼板代替六类。
- 非结构构件（面层、填缝、密封等）不得作为 `support` 的支承来源。

## 5. 判别器（`src/core/classifier.js`）
- `classifyPanel({lx,ly,support_edges,continuity})` 返回 `{type,ratio,support_edges,continuity,thresholdUsed,thresholdAuxiliary:true,reason,caveats}`。
- 长宽比阈值 3.0 仅为教学判别辅助，不能冒充规范结论；三边/角部支承返回歧义标签。

## 6. 验证语义（`src/validation/checks.js`）
- `run(model)` 返回 `{ok,total,applicable,passed,failed,not_applicable,results}`；PASS/FAIL/NOT_APPLICABLE 分开统计，不适用不计入 PASS；必需构件缺失必须 FAIL。
- 检查 ID：OV01～06 通用，A01～06、B01～04、C01～04、D01～03、E01～04、F01～06 场景专项。
- 新增或修改检查规则须同步增加负向用例；禁止为通过而降低标准。

## 7. 动画与场景
- `src/core/simulation19.js` 纯函数 `progressFor/stateForScene/summary/animatedBbox` 驱动 A/C/E 三体系固定相机真实构件装配；不得只依赖相机/字幕。
- Three.js 场景统一自本阶段 `src/core/model19.js` 生成 Mesh；React+TS 面板 `src/ui/panel.tsx` 经 esbuild 打包为 `src/scenes/control_panel.bundle.js`。
- Remotion 12s / 360 帧 / 30fps / 1280×720，固定正交相机；配 `tests/check_video.mjs` 检查 SHA256、帧互异、无冻结与逐帧对象变化。

## 8. 文档、真实性等级与 GAP
- `lessons/ARCH-19-01.md`～`08.md`、`lessons/GLOSSARY.md`；`knowledge/` 8 份知识文档均含 11 个规定章节；`README.md`、`STAGE22_REPORT.md`。
- 真实性等级由几何/结构关系/确定性/表达证据推导为 `STRUCTURE_VALIDATED`；禁止写成 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED`；禁止把冲切/承载力/规范符合性写成已验证。
- 新 GAP 从 GAP-149 起，GAP-123～148 保持 OPEN；不得重复编号、覆盖或关闭历史 GAP。
- ARCH-19 当前状态为“开发完成 / 待独立审核”，不得提前写成“正式通过 / 已归档”；正式归档须独立审核确认后执行。

## 9. 保护范围
不得修改 `main`、ARCH-01～18（尤其 ARCH-18 正式归档成果）、ARCH-17 正式归档成果、跨领域验收标准、历史 GAP 编号/状态；不启动其他领域；不创建本阶段之外的仓库或新分支。