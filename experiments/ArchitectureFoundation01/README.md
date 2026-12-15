# ArchitectureFoundation01 · 建筑基础 A01–A04

Stage 16 实验目录。目标不是"盖一栋好看的楼"，而是把**建筑空间、图纸、构件、结构关系**变成可参数化、可校验、可复用的资产。

> STAGE16-FIX：楼板由"每板 2 条边梁关系"修正为**四边各一条**（72 → 144 条，总关系 332 → 404），并新增支承完整性检查 C7 与 T23–T29 七项专项测试。模型哈希因此变为 `3d09aef2`（关系已纳入哈希）。

## 目录

```
config/          唯一尺寸来源（building_default.js、variants.js）
src/core/        单位、轴网、参数校验、模型组装（构件表 + 关系表 + 哈希）
src/components/  构件生成（基础/柱/梁/板/墙）+ 拆解位移索引
src/validation/  几何检查（A/B/C/D 组）、板四边支承分析（slab_support.js）、等级判定（grading.js）
src/drawings/    平面/立面/剖面 SVG 生成 + E1–E6 交叉校验
src/runtime/     时间轴与拆解（assembly.js）、视图与正交取景（views.js）
src/scenes/      building_scene.html / .js（Three.js 场景，seekFrame/setView/probe）
tests/           Node 测试、浏览器 QA（CDP）、关键帧/视频捕获、编码、渲染清单、旧缺陷回放
tools/           图纸导出与 PNG 预览、日志戳（stamp_log.mjs）
drawings/        5 张 SVG（plan_F1/F2/F3、elevation_south、section_B）
renders/         关键帧、PNG 图纸预览、120 帧序列、mp4、contact sheet
validation/      model_checks.json、drawing_model.json、keyframe/render manifest、render_encode.json
knowledge/       A01–A04 知识文档、术语表、常见错误、验收记录
logs/            9 份带命令/环境/退出码的运行日志（含 capture 首跑超时、browser_qa 首跑失败与修复、旧缺陷回放）
```

## 运行

```bash
node tests/run_node_tests.js          # 29 项：模型/检查/图纸/变体/确定性/四边支承（含变异测试）
node tests/run_browser_qa.mjs         # 10 项：WebGL/对齐/视图/帧一致/拆解/画面/等级
node tools/build_drawings.mjs         # 导出 SVG + 交叉校验
node tools/preview_drawings.mjs       # SVG → PNG 预览
node tests/capture_scene.mjs --mode=keyframes
node tests/capture_scene.mjs --mode=video
node tests/encode_video.mjs
node tests/write_render_manifest.mjs
node tests/replay_legacy_defect.js    # 负向对照：回退旧缺陷后 C7 必须 FAIL
```

日志加戳（命令 / 环境 / 退出码 / 结论）：

```bash
node tools/stamp_log.mjs --log=logs/node_tests.log --command="node tests/run_node_tests.js" --exit=0 --note="四边支承回归"
```

无运行时依赖。Three.js 只读引用 `experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js`（r150+，全局 `window.THREE`）。需要本机 `node`（v22 或更高）与 `ffmpeg`（9.1），浏览器捕获使用本机 Chrome + CDP（`--headless=new --enable-unsafe-swiftshader`）。

## 默认建筑

| 项 | 值 |
|----|-----|
| 轴网 | x 6000/6000/5400/5400（22800，轴 1–5）；y 6000/3600/6000（15600，轴 A–D） |
| 层高 | 3900 / 3900 / 3600，总高 11400 |
| 构件 | 基础 20、柱 60、纵梁 48、横梁 45、板 36、墙 12 = 221 |
| 关系 | 404（基础-柱 20、梁端-柱 186、**板-梁 144（每板四边）**、墙-柱 54） |
| 模型哈希 | `3d09aef2`（构件 + 关系共同参与哈希） |
| 视图 | `overview` / `plan`（切 5100）/ `elevation` / `section`（B 轴） |

关系数量不写死：`4 × 板数` 只针对板边部分，完整公式见 `src/validation/checks.js::C1`。变体实测 `variant_wide` 12 板 / 156 条、`variant_tall` 30 板 / 372 条。

## 等级

`STRUCTURE_VALIDATED`（几何 + 结构组成与连接关系 + 板四边支承全覆盖）。**不声称** `KINEMATICS_/PHYSICS_/ENGINEERING_VALIDATED`：拆解动画是展示性位移，无运动副与物理求解，无规范依据。

## 边界

尺寸为教学量级，不来自规范条文；不含门窗、楼梯、幕墙、次梁、垫层、节点构造、配筋。四边支承是**几何接触关系**，不做单向/双向板判断与内力计算。详见 `knowledge/A01~A04`、`knowledge/COMMON_ERRORS.md`、`00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md`。

## 与后续阶段的关系

本目录只完成建筑基础第一组（ARCH-01~04）。ARCH-05~09（基础与结构体系）、ARCH-10~12（围护/材料/室内）、ARCH-13~16（群体/施工/程序化）见 `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 第 3 节。