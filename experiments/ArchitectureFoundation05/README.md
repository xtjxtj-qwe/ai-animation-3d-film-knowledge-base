# ArchitectureFoundation05 — ARCH-17：地基与基础工程

> 分支：`learning/architecture-foundation-05`　基线：`6ad12469b32d41e232a84ddeedd12927d3ed9de4`（Stage 19 归档后的 `learning/architecture-foundation-04`）
> 课程：**ARCH-17-01 概论 / 02 浅基础 / 03 桩基础 / 04 地层与地下水 / 05 构造与钢筋 / 06 施工流程 / 07 与上部结构连接 / 08 程序化与综合验证**
> 状态：**开发完成 / 待正式审核**（不是“正式通过/已归档”；ARCH-18、ARCH-19 仍独立“未开始”）
> 真实性等级：**STRUCTURE_VALIDATED**（同时满足 GEOMETRY_VALIDATED）；**未达到 PHYSICS_VALIDATED / ENGINEERING_VALIDATED**
> 验证：模型结构检查 5 场景 × 50 = **250/250**；Node **56/56**；负向 **38/38**；哈希 **9/9**；浏览器 QA **29/29**；截图/关键帧 **23/23**；Blender 几何 **28/28**（1096 对象）；视频检查 **6/6**；最终一致性审计 **27/27**
> 视频：`renders/ARCH17_foundation_lesson.mp4`，H.264 1280×720 30fps，360 帧 = **12.000 s**，1,926,504 B，sha256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`
> 唯一最终运行证据：`logs/final_run_ARCH17.log`；日志口径见 `logs/README.md`

本阶段以“先理解真实建筑构造，再建模”为主线：用同一份参数源和同一套模型生成五类综合场景，所有检查、截图、Blender 资产与 12 秒教学短片都由同一模型派生；柱/墙—基础—垫层/桩—土体的传力关系均以显式几何与关系对象表达。所有尺寸、土层、水位、钢筋与施工时长均为**教学假设**，不能作为设计、施工、规范符合性或地基承载力依据。

---

## 1. 目录结构

```
ArchitectureFoundation05/
├── config/foundation.js              # 唯一参数源（尺寸/柱网/土层/水位/钢筋/模板/施工阶段/场景/校验）
├── src/
│   ├── core/model.js                 # 程序化生成器：五场景 + 双哈希 + 参数校验
│   ├── core/simulation.js            # 施工状态机：对象级 scaleY/位移/可见性/回填/爆炸/剖切
│   ├── validation/checks.js          # OV/SH/DP/SG/RB/CS/SS/PG 共 50 项检查
│   ├── scenes/index.html             # Three.js 场景入口（r160，共享 UMD 库）
│   ├── scenes/scene.js               # 场景/相机/裁剪/爆炸/材质/高亮/全局 API window.ARCH17
│   ├── scenes/control_panel.bundle.js# React+TS 面板打包产物（esbuild）
│   ├── ui/FoundationPanel.tsx        # React+TS 控制面板源码
│   ├── remotion/index.tsx            # Remotion 合成 FoundationLesson（360 帧 + 字幕叠层）
│   └── remotion/lesson_meta.json     # 按帧生成的字幕/阶段/章节元数据
├── lessons/                          # 八课独立文档 + GLOSSARY.md
├── knowledge/                        # 3 篇可复用正式知识文档
├── tests/                            # 模型/Node/负向/哈希/浏览器/Blender/图纸/视频/审计脚本
├── validation/                       # 全部结果 JSON（含 render_manifest.json、final_audit.json）
├── assets/                           # model_dump.json / foundation_library.blend / .glb
├── drawings/                         # 6 张 SVG 工程示意图
├── renders/
│   ├── ARCH17_foundation_lesson.mp4  # 12 s 教学短片（交付）
│   ├── views/                        # 8 张场景视图
│   ├── keyframes/                    # 15 张关键帧
│   ├── video_frames/                 # 6 张解码帧
│   └── plates/                       # 360 帧 JPEG 渲染底片（本地保留，git 忽略，可重跑）
├── logs/                             # 真实执行日志（入库）与临时 profile（忽略）
├── README.md
└── STAGE17_REPORT.md
```

## 2. 快速运行

```powershell
Set-Location experiments/ArchitectureFoundation05
npm install                                      # 安装 react/react-dom/remotion/esbuild/typescript（仅面板与 Remotion 需要）
npm run panel:typecheck && npm run panel:build   # 可选：重建控制面板 bundle

node tests/run_model_checks.js                   # 5 场景 × 50 项模型结构检查 → validation/model_structure_checks.json
node tests/run_node_tests.js                     # 56 项 Node 测试 → validation/node_test_results.json
node tests/run_negative_tests.js                 # 38 项负向测试 → validation/negative_test_results.json
node tests/run_hash_tests.js                     # 9 项哈希/确定性测试 → validation/hash_test_results.json
node tests/run_browser_qa.mjs                    # 29 项浏览器 QA（本机 Chrome + WebGL）→ validation/browser_qa_report.json
node tests/capture_scene.mjs                     # 8 视图 + 15 关键帧 → validation/scene_screenshots.json

node tests/export_model_json.js                  # 导出五场景 JSON → assets/model_dump.json
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --python tests/blender_build_check.py -- `
  assets/model_dump.json assets/foundation_library.blend assets/foundation_library.glb validation/blender_geometry_report.json
node tests/make_drawings.js                      # 6 张 SVG → drawings/
node tests/make_remotion_meta.js                 # 字幕/章节元数据 → src/remotion/lesson_meta.json
node tests/render_plates.mjs                     # 360 帧 WebGL 底片 → renders/plates/
npm run remotion:render                          # Remotion 渲染 → renders/ARCH17_foundation_lesson.mp4
node tests/check_video.mjs                       # 视频编码/帧/冻结/解码帧检查 → validation/video_render_report.json
node tests/write_render_manifest.mjs             # 汇总证据清单 → validation/render_manifest.json
node tests/final_audit.mjs                       # 全证据链一致性审计 → validation/final_audit.json
```

环境：Windows + PowerShell 7、Node v22.23.2、Blender 4.5.10 LTS、Google Chrome、ffmpeg/ffprobe。`renders/plates/`、`node_modules/`、`logs/.chrome-cdp-profile/` 不入库；`*.log` 通过仓库 `.gitignore` 的 ARCH-17 例外规则入库。

## 3. 五类综合场景（同一模型/同一检查集）

| 场景 | 内容 | 构件/关系 | 几何哈希 / 全量哈希 | 竖向范围 (mm) |
|---|---|---|---|---|
| A | 多层框架建筑 + 独立基础（12 柱、12 独立基础、17 基础梁、3 层梁板、10 阶段施工） | 420 / 523 | `05b7b95d` / `6206fecc` | -1700 ~ 10800 |
| B | 剪力墙建筑 + 筏板基础（26000×17000×800，3 道墙线×3 层） | 63 / 50 | `4dbe12d9` / `104d9080` | -1900 ~ 9900 |
| C | 桩基础建筑 + 多桩承台（4 承台 × 4 桩，桩径 500、桩长 16000） | 261 / 311 | `8b5ced93` / `0c7e11ee` | -22000 ~ 6200 |
| D | 地层剖面 + 基坑 + 地下基础（5 层土、4 段水位、坑底独立基础） | 144 / 138 | `e12c072a` / `7313f3ed` | -22000 ~ 1200 |
| TYPES | 浅基础与桩基础对比（独立/条形/联合/筏板/箱形/桩承台 6 站） | 208 / 234 | `a9725a3d` / `8cf2cb03` | -22000 ~ 1400 |

## 4. 八门课程与资产对照

| 课程 | 文档 | 可运行资产/证据 |
|---|---|---|
| ARCH-17-01 概论 | `lessons/ARCH-17-01-foundation-overview.md` | 关系链检查 OV1–OV5；`drawings/overview_upper_foundation_soil.svg`；A/D 场景 |
| ARCH-17-02 浅基础 | `lessons/ARCH-17-02-shallow-foundations.md` | 独立/条形/联合/筏板/箱形 + 基础梁；SH1–SH8；`drawings/shallow_foundation_types.svg`；TYPES |
| ARCH-17-03 桩基础 | `lessons/ARCH-17-03-deep-foundations-piles.md` | 单桩/多桩承台/群桩/桩承台连接细节；DP1–DP7；`drawings/pile_cap_detail.svg`；C、TYPES |
| ARCH-17-04 地层与地下水 | `lessons/ARCH-17-04-soil-strata-groundwater.md` | 5 层土、水位、基坑四段环；SG1–SG6；`drawings/soil_strata_groundwater.svg`；D、C |
| ARCH-17-05 构造与钢筋 | `lessons/ARCH-17-05-foundation-details-rebar.md` | 垫层/基础梁/柱插筋/钢筋网/保护层/模板/爆炸图；RB1–RB6；`drawings/rebar_cover_section.svg`；A/B/C 爆炸视图 |
| ARCH-17-06 施工流程 | `lessons/ARCH-17-06-foundation-construction.md` | 独立/筏板/桩基三套 10 阶段；CS1–CS6；`drawings/construction_timeline.svg`；视频 0–12 s |
| ARCH-17-07 空间连接 | `lessons/ARCH-17-07-foundation-superstructure.md` | A/B/C 上部与基础组合、分解动画、连续剖切；SS1–SS6 |
| ARCH-17-08 程序化与综合验证 | `lessons/ARCH-17-08-procedural-foundation-system.md` | PG1–PG6；配置驱动、双哈希、负向测试、浏览器 QA、Blender、视频与清单 |

## 5. 验证结果（最终）

| 验证 | 结果 | 报告 | 说明 |
|---|---|---|---|
| 模型结构检查 | 250/250 | `validation/model_structure_checks.json` | A/B/C/D/TYPES 各 50/50；覆盖几何、分类、连接、土层、水位、钢筋、施工顺序、程序化 |
| Node 测试 | 56/56 | `validation/node_test_results.json` | 50 项结构检查 + 参数/配置/模拟/元数据 6 项（N01–N06） |
| 负向测试 | 38/38 | `validation/negative_test_results.json` | NEG-01～NEG-38，每项变异真实模型并断言目标检查失败 |
| 哈希/确定性 | 9/9 | `validation/hash_test_results.json` | H01–H09；schema `arch17-full-v1`；浏览器与 Node 双哈希一致 |
| 浏览器 QA | 29/29 | `validation/browser_qa_report.json` | B01–B17（含分场景哈希/像素非空/施工状态变化/面板交互/视图切换/无 JS 错误） |
| 场景截图与关键帧 | 23/23 | `validation/scene_screenshots.json` | 8 视图 + 15 关键帧，均检查 nonBg 与 glError=0 |
| Blender 几何 | 28/28 | `validation/blender_geometry_report.json` | 1096 对象；数量/尺寸（≤2mm）/命名/关系端点/竖向范围；BLEND + GLB |
| 渲染底片 | 360 帧 | `validation/plate_render_report.json` | 1280×720 JPEG q82，28,572,399 B，~49 s，五章 hash 绑定 |
| 视频渲染检查 | 6/6 | `validation/video_render_report.json` | H.264 1280×720 30fps 360 帧 12.000 s；6 解码帧互异；全片无 ≥0.5 s 冻结 |
| 渲染清单 | 通过 | `validation/render_manifest.json` | 汇总模型哈希、验证计数、关键文件 SHA256、图纸与 23 张截图 |
| 最终一致性审计 | 27/27 | `validation/final_audit.json` | 回读当前模型哈希/视频 SHA/清单/文档/日志，交叉核对全部证据 |

## 6. 视频参数

| 项 | 值 |
|---|---|
| 文件 | `renders/ARCH17_foundation_lesson.mp4` |
| 大小 / SHA256 | 1,926,504 B / `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf` |
| 编码 / 分辨率 / 帧率 | H.264 / 1280×720 / 30 fps |
| 时长 / 帧数 | 12.000 s / 360 帧 |
| 合成 | Remotion 4 `FoundationLesson`（`src/remotion/index.tsx`） |
| 渲染方式 | 360 张 Three.js WebGL 逐帧底片（`tests/render_plates.mjs`）+ TSX 章节标签/阶段/字幕/进度条叠层；`--public-dir=renders`，Chrome headless |
| 章节 | CH-A 0–3.6 s（独立基础施工）；CH-B 3.6–6.13 s（筏板施工）；CH-C 6.13–9.0 s（桩基施工）；CH-D 9.0–11.0 s（地层剖切下扫）；CH-T 11.0–12.0 s（类型对比爆炸） |
| 真实对象状态变化 | 土体开挖 `scaleY` 下降/消失；垫层/基础/承台从底部长高；钢筋按序揭示；模板从外侧滑入并在拆模后移出；桩从上方落位归零；上部结构逐件落位；回填从底增长；非相机代动 |

视频没有音轨（`audio_streams=0`），教学信息全部由画面内标题/阶段/字幕/进度条承载。

## 7. 复用与新增模块

**复用（只读，不改既有阶段）**
| 来源 | 复用内容 | 依据 |
|---|---|---|
| `experiments/ArchitectureFoundation01/src/core/units.js` | `TOL_MM`、`stableStringify`、`hashOf`、`roundMm` | 保持与 ARCH-13～16 同一毫米单位与 FNV-1a 哈希口径 |
| `experiments/ArchitectureFoundation01/src/validation/geometry.js` | 几何辅助检查模式 | 与既有验证风格一致 |
| `experiments/ArchitectureFoundation04` | 构件/关系 schema、`browser_harness`/CDP 截图范式、渲染清单与负向测试组织方式 | Stage 19 已验证的工程范式，避免另造一套 |
| `experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js` | Three.js r160 共享 UMD 库 | 仓库已入库的固定版本，不引入 CDN 网络依赖 |

**新增（可被 ARCH-18/19 复用）**
- `config/foundation.js`：唯一参数源与 `validateParams`；场景尺寸/柱网/土层/水位/钢筋/模板/时间轴/视角全部集中。
- `src/core/model.js`：`build({scenario})` 五场景生成器、`addIsolated/addStrip/addCombined/addRaft/addBox/addPileGroup`、`addSoilLayers`、`hashGeometryOf/hashFullOf/fullHashPayload`。
- `src/core/simulation.js`：对象级施工状态机（可见性/底部锚定缩放/位移/钢筋揭示/爆炸/剖切）。
- `src/validation/checks.js`：50 项检查（OV/SH/DP/SG/RB/CS/SS/PG）。
- `src/scenes/*` + `src/ui/FoundationPanel.tsx`：Three.js 双裁剪/爆炸/高亮/视图预设场景与 React+TypeScript 面板。
- `src/remotion/*`：Remotion 合成与字幕元数据。
- `tests/*`：15 个可重跑脚本（模型/Node/负向/哈希/浏览器/截图/Blender/图纸/视频/清单/审计）。
- `assets/foundation_library.blend/.glb`、`drawings/*.svg`、`lessons/*.md`、`knowledge/*.md`。

## 8. 真实性等级与缺口

- 等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）。依据：五场景 250 项检查 + 38 项负向 + 9 项哈希 + 29 项浏览器 + 28 项 Blender + 视频检查全部通过，几何、空间连接、传力链、分类、施工顺序和程序化一致。
- 未达到 PHYSICS/ENGINEERING：无地勘参数、材料强度/本构、荷载组合与任何承载力/沉降/抗浮/渗流/支护/结构计算；几何正确不等于地基承载力满足。
- 所有尺寸、土层厚度/颜色、水位、钢筋、工期均为教学假设并逐构件标记 `teaching_assumption`/`visual_only`/`teaching_only`。
- 未闭环 GAP（全部 OPEN，已登记 `00_Overview/GAPS.md`）：GAP-123 参数无勘察设计依据；GAP-124 未做工程计算与规范符合性；GAP-125 钢筋抽样示意；GAP-126 桩为直桩几何示意；GAP-127 剖切/土体为近似表达；GAP-128 施工阶段未建模工期/机械/支护/降水/安全；GAP-129 承台垫层与桩头细部未单独建模。

## 9. 文档与知识库入口

- 八课：`lessons/ARCH-17-01-foundation-overview.md` ～ `lessons/ARCH-17-08-procedural-foundation-system.md`；术语表 `lessons/GLOSSARY.md`。
- 正式知识：`knowledge/KNOWLEDGE_ARCH17_FOUNDATION_SYSTEMS.md`（领域知识）、`knowledge/PROCEDURAL_FOUNDATION_MODELING.md`（三维建模与程序化）、`knowledge/VALIDATION_AND_AUTHENTICITY.md`（真实性与验证）。
- 知识库总览：`00_Overview/INDEX.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`CHANGELOG.md`、`GAPS.md`。
- 阶段报告：`STAGE17_REPORT.md`（验证数据、负向清单、证据链、未修改证据与提交记录）。