# STAGE 16 阶段报告 · 跨领域三维基础体系规划与建筑基础学习启动

| 项 | 内容 |
|----|------|
| 阶段 | 第十六阶段（Stage 16） |
| 分支 | `learning/architecture-foundation-01` |
| 基线提交 | `6bec4354d85ea577e9309fc847f391c3642ba861`（Stage 15 正式归档，与 `origin/learning/mechanical-multi-mechanism-physics-01` 同步） |
| 本阶段提交 | `82f2a6b`（代码 + 三份总纲）、`3972870`（图纸/渲染/校验产物）、`b2e6fb3`（知识文档/阶段报告/INDEX/CHANGELOG/GAPS）、`a86a859`（SHA 回填）、`295a0ec`（四边支承 + C7 + T23–T29 + 日志工具）、`0d2a411`（9 份运行日志 + 全量回归 JSON + 重渲染）、`9b51ecd`（知识文档/阶段报告/INDEX/CHANGELOG/GAPS 同步） |
| main | 未改动（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`） |
| 日期 | 2026-12-15 |
| 结论 | 通过（建筑基础第一组完成，跨领域路线与共用标准建立；STAGE16-FIX 补全楼板四边支承与运行日志） |

---

## 1. 本阶段回答的核心问题

**问：为什么不再继续机械单线深入？**

答：十五个阶段后，机械方向已到"多机构 + 基础物理"，但建筑/桥梁/地形/城市/人物车辆几乎没有可检索知识与可复用资产。真实影片里机械总在建筑内、桥上、地形上、城市里，由人操作。继续加深单根枝条，收益递减且无法支撑跨领域影片。因此本阶段把知识库从"机械专项"改为"六域基础体系"，并先横向铺满基础课程。

**问：为什么建筑只做 4 个模块，却能算"开学"而不是"完成"？**

答：本阶段只完成 ARCH-01~04（空间尺度、图纸↔模型、基础构件、综合验证），是建筑 16 个模块中的第一组。路线文档明确 Stage 17（ARCH-05~09）、Stage 18（ARCH-10~12）、Stage 19（ARCH-13~16）三段后继计划，**建筑基础体系尚未完成**。

**问：一栋楼能证明什么？**

答：能证明的不是"会建模"，而是：参数化空间定义成立；图纸可由模型派生且可反推（E6 往返一致）；构件有显式支承关系、传力路径连续；同一模型同时驱动三维场景、二维图纸与自动校验；换轴网与层高后同一套代码仍成立。

---

## 2. 交付物清单

### 2.1 跨领域总纲（3 份，新增）

| 文件 | 内容 | 规模 |
|------|------|------|
| `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` | 六域划分与编号、机械回顾（已掌握/盲区/留进阶）、建筑 16 模块、桥梁 14、地形 13、城市 11、人物车辆 10、依赖与并行规则、阶段拆分、进阶门槛、进度看板 | 约 300 行 |
| `00_Overview/CROSS_DOMAIN_3D_FOUNDATION.md` | 10 项共用能力（7 EXECUTABLE / 3 DOC_ONLY / 0 MISSING）、工具职责边界（Blender/Three.js/Remotion/HyperFrames）、跨域接口协议、5 条复用红线、跨域验证诚实清单 | 约 230 行 |
| `00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md` | 九项强制检查、六级标签（VISUAL_ONLY→ENGINEERING_VALIDATED）、逐级升级条件、6 条禁止升级红线、证据包要求、模块验收模板、领域补充要求 | 约 190 行 |

模块数量对照任务书下限：建筑 16 ≥ 12 ✅、桥梁 14 ≥ 12 ✅、地形 13 ≥ 12 ✅、城市 11 ≥ 10 ✅、人物车辆 10 ≥ 8 ✅。

### 2.2 建筑实验（`experiments/ArchitectureFoundation01/`）

| 类别 | 文件 |
|------|------|
| 配置（唯一尺寸来源） | `config/building_default.js`、`config/variants.js` |
| 核心 | `src/core/{units,grid,params,model}.js` |
| 构件 | `src/components/members.js` |
| 校验 | `src/validation/{geometry,slab_support,checks,grading}.js` |
| 图纸 | `src/drawings/{builders,svg,drawing_checks}.js` |
| 运行时 | `src/runtime/{assembly,views}.js` |
| 场景 | `src/scenes/building_scene.html`、`building_scene.js` |
| 测试 | `tests/{run_node_tests.js,run_browser_qa.mjs,browser_harness.mjs,capture_scene.mjs,encode_video.mjs,write_render_manifest.mjs,replay_legacy_defect.js}` |
| 工具 | `tools/{build_drawings.mjs,preview_drawings.mjs,stamp_log.mjs}` |
| 知识文档 | `knowledge/{A01_SPACE_AND_SCALE,A02_DRAWING_TO_MODEL,A03_BASE_MEMBERS,A04_INTEGRATED_SCENE,BUILDING_TERMINOLOGY,COMMON_ERRORS,ACCEPTANCE_ARCH-01_03}.md`（7 篇） |
| 图纸 | `drawings/{plan_F1,plan_F2,plan_F3,elevation_south,section_B}.svg` |
| 渲染 | `renders/keyframes/`（7 张）、`renders/drawings_preview/`（5 张）、`renders/frames/`（120 帧，gitignore）、`renders/architecture_structure_5s.mp4`、`renders/contact_sheet.png` |
| 校验产物 | `validation/{model_checks,drawing_model,keyframe_manifest,render_manifest,render_encode,video_frame_trace}.json` |
| 日志（带命令/环境/退出码） | `logs/{node_tests,drawings,browser_qa,capture_keyframes,capture_video,render_ffmpeg,render_manifest,legacy_defect_replay,capture_try1}.log`（9 份，含 2 份失败记录） |

---

## 3. 技术设计与关键决策

| 决策 | 选择 | 理由 |
|------|------|------|
| 单位分层 | 数据层 mm / 场景层 m | 图纸与参数用整数 mm 便于校验；Three.js 用 m 避免精度问题 |
| 坐标系 | z-up，右手系 | 与既有机械阶段一致，便于复用相机与工具 |
| 建模方式 | 纯参数化代码（未引入 Blender 源） | 本轮重点是"参数→模型→图纸→校验"闭环；Blender 从 ARCH-10 起介入 |
| 构件几何 | 盒体 | 梁柱板墙用盒体是合理简化；曲面构件（拱/索）留到桥梁域换几何类型 |
| 关系表达 | 显式四元组 `{type,from,to,contact}` | 让"结构是否成立"可计算，而非看图判断 |
| 图纸生成 | 由模型派生 + `data-cid` 可回溯 | 禁止两套来源；E6 往返校验依赖此设计 |
| 平面剖切标高 | 首层板顶 + 1200 = 5100 | 切在楼板层，能同时看到板分格、剖切柱与墙带 |
| 视图取景 | 正交按包围盒算 frustum；透视按 `explodedEnvelope` | 正交无透视缩放；炸开后屋面板会出画 |
| 拆解位移 | 按类型 + 楼层分级（板 1500/层、梁 1000/层、墙 300/层 + 外推 2600、基础 -2400） | 同一位移会导致楼板穿插 |
| 外墙表达 | `opacity 0.34, depthWrite:false` + 文档标注"教学剖视" | 让框架透出；明确不是玻璃幕墙 |
| 等级判定 | 由检查结果推导（`grading.js`） | 防止真实性虚高 |
| 测试分层 | Node 29 + 浏览器 10 + 图纸 6 + 渲染 4 | 覆盖模型、运行时、图纸、产物四层 |

---

## 4. 测试与证据矩阵

| 层 | 项数 | 结果 | 证据文件 |
|----|------|------|----------|
| Node（模型/检查/图纸/变体/确定性/四边支承） | 29 | **29/29** | `tests/node_test_results.json`、`logs/node_tests.log` |
| 浏览器 QA（CDP + headless Chrome + SwiftShader） | 10 | **10/10** | `tests/browser_test_results.json`、`logs/browser_qa.log` |
| 图纸交叉校验 E1–E6 | 6 | **6/6** | `validation/drawing_model.json` |
| 模型检查（A/B/C/D 组，含 C7 四边支承） | 22 | **22/22** | `validation/model_checks.json` |
| 渲染产物（ffprobe + 帧数 + 哈希） | 4 | 通过 | `validation/render_encode.json`、`render_manifest.json` |

关键数字：

- 模型：221 构件（FND 20 / COL 60 / BMX 48 / BMY 45 / SLB 36 / WAL 12），关系 404（板四边 144），hash `3d09aef2`，bbox `(-900,-900,-1350)~(23700,16500,11400)`。
- 一致性：浏览器 hash = Node hash；9 个抽样帧位置哈希逐位一致；f119（重组）= f0（装配）= `a2412d9c`。
- 参数变体：`variant_wide`（90 构件 / 关系 156）、`variant_tall`（207 构件 / 关系 372）均 22/22 通过。
- 影片：1280×720 / 24 fps / 120 帧 / 5.000 s / h264 yuv420p / 722843 B / sha256 `1a7cf6b1…221a38`（STAGE16-FIX 重渲，关系线增至 144 条板边关系后帧内容变化）。
- 图纸确定性：同一模型两次导出 SVG 逐字节一致。

---

## 5. 真实性等级与边界（本阶段最重要的一节）

| 模块 | 等级 | 依据 |
|------|------|------|
| ARCH-01 空间与尺度 | `GEOMETRY_VALIDATED` | 轴网/层高/截面自洽、变体复现、参数校验拒绝非法配置 |
| ARCH-02 图纸↔模型 | `GEOMETRY_VALIDATED` | E1–E6 全通过，含参数往返一致 |
| ARCH-03 基础构件 | `STRUCTURE_VALIDATED` | 404 条关系全解析、板四边支承 144/144 全覆盖、传力标高连续、墙标为非结构 |
| ARCH-04 综合验证 | `STRUCTURE_VALIDATED` | 四视图 + 拆解重组确定性 + 图纸三向对应 |

**明确不声称**：

- `KINEMATICS_VALIDATED`：拆解动画是展示性分层位移，无运动副、无约束求解；按验收标准 2.1，无"运动对象"不得声称 L3。
- `PHYSICS_VALIDATED`：无重力、无接触求解、无材料。
- `ENGINEERING_VALIDATED`：无规范条文依据、无外部校核。

**明确不做**：承载力/配筋/节点构造；门窗、楼梯、电梯井、女儿墙、幕墙、次梁、垫层与回填、内隔墙；施工工序；材质真实感。

尺寸口径：全部为"教学量级"，**不来自任何规范条文**，不得表述为"符合规范"。

---

## 6. 本阶段踩坑与修正（真实过程，保留为证据）

| # | 问题 | 修正 |
|---|------|------|
| 1 | E2 平面外包把基础虚线算进去 | 外包只取 column/wall 两类 |
| 2 | E3 尺寸文字是字符串与数字比较 | `Number(e.text)` 后再比 |
| 3 | E5 立柱覆盖 30/60（只出一层平面） | 每层出平面，provenance 取合集 → 60/60 |
| 4 | 二层/三层平面误画基础虚线 | 仅 `level.index === 0` 绘制 |
| 5 | 场景脚本在 `<head>` 导致 `body` 为 null | 全部脚本移到 `</body>` 前 |
| 6 | 剖面尺寸文字被页边距裁切 | 包围盒计入文字宽度，`margin_mm` 700→1200 |
| 7 | 地面放包围盒底部致基础"高跷" | 地面固定在 z=0，半透明 |
| 8 | 不透明外墙遮住结构 | 外墙半透明 + 标注"教学剖视" |
| 9 | 拆解整组同位移致楼板穿插 | 引入 `level_steps_mm` 分级位移 |
| 10 | 关系线画成中心到中心蜘蛛网 | 改为接触面中心到中心，过滤墙附着关系 |
| 11 | 平面视图切 F1+1200 几乎空白 | 改切首层楼板层 5100，视图标签同步为 `plan_F2.svg` |
| 12 | B2 浏览器 probe 缺关系数 | probe 增加 `relations` |
| 13 | B9 用 40000B 判"非空白"过严 | 阈值降到 22000B，并保留 triangles 断言（明确为弱代理） |

---

## 7. 缺口结算（详见 GAPS.md GAP-099~106）

| 编号 | 缺口 | 优先级 |
|------|------|--------|
| GAP-099 | 尺寸为教学量级，无规范依据 | P2 |
| GAP-100 | 剖切无实体切面填充（仅 2D 图纸有填充，三维剖切为裁切面） | P2 |
| GAP-101 | 柱按层分段，柱-柱无连续关系 | P1（ARCH-06 必修） |
| GAP-102 | 门窗、女儿墙、楼梯、电梯井未建模 | P1（ARCH-09/10） |
| GAP-103 | 仅 AABB 干涉初筛，非网格级 | P2 |
| GAP-104 | 大场景性能未验证（221 构件规模不足） | P1（CITY-09） |
| GAP-105 | 材质/灯光/后期仅 DOC_ONLY | P2（ARCH-11） |
| GAP-106 | "非空白"画面检查用字节数代理，非像素级 | P3 |

---

## 8. 与机械成果的复用关系

| 复用项 | 来源 | 用法 |
|--------|------|------|
| Three.js 运行时 | `experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js` | 只读引用，未修改 |
| CDP 逐帧捕获思路 | `MechanicalMultiMechanismPhysics01/tests/browser_harness.mjs` | 重写为本实验 `tests/browser_harness.mjs`（场景 URL、探查接口不同） |
| 帧驱动协议 | `UNIVERSAL_MECHANICAL_FRAME_DRIVER.md` | 沿用 `seekFrame(n)` 语义，保证与 HyperFrames 兼容 |
| 坐标/相机/注册表 | Stage 12 `template/*.js` | 概念复用；建筑侧因无关节链，重写最小实现（见底座文档 2.1） |
| AABB 干涉 | Stage 8 `reusable/spatial_validation` | 思路复用（本实验内联实现） |

**未复用的部分及原因**：机械的运动学/物理模块（齿轮、连杆、接触求解）**不适用**建筑——建筑无可动机构，需要的是静力关系而非刚体求解。此点已写入 `CROSS_DOMAIN_3D_FOUNDATION.md` 第 2.8 与第 5 节红线。

---

## 9. 复现（完整命令序列）

```bash
cd experiments/ArchitectureFoundation01
node tests/run_node_tests.js           # 29/29
node tests/run_browser_qa.mjs          # 10/10
node tools/build_drawings.mjs          # 5 SVG + E1-E6
node tools/preview_drawings.mjs        # PNG 预览
node tests/capture_scene.mjs --mode=keyframes
node tests/capture_scene.mjs --mode=video
node tests/encode_video.mjs
node tests/write_render_manifest.mjs
node tests/replay_legacy_defect.js     # 负向对照：旧缺陷必须被 C7 拒绝
# 每步之后给日志加戳（命令/环境/退出码/结论）：
node tools/stamp_log.mjs --log=logs/node_tests.log --command="node tests/run_node_tests.js" --exit=0
```

环境：STAGE16-FIX 复跑使用 Node v26.11.1、ffmpeg 9.1、Chrome（CDP `--headless=new --enable-unsafe-swiftshader --use-angle=swiftshader`）。首轮（`82f2a6b`）为 Node v22.23.2，两套 Node 下关系数、哈希与检查结果一致。

---

## 10. 下一阶段（Stage 17）入口条件

1. 本分支合入后，以本阶段最后提交为新基线，新建 `learning/architecture-foundation-02`。
2. 首个任务 ARCH-05（地基、基础与地下结构）：四类基础族（独立/条形/筏板/桩基）+ 埋深剖面 + 地下室外墙 + 回填。
3. 必须先补 GAP-101（柱-柱连续关系），否则分层建模的错误会被框架体系继承。
4. 不得提前进入结构计算、配筋与工程校核。

---

## 11. 结论

本阶段交付了跨领域六域路线规划（建筑 16 / 桥梁 14 / 地形 13 / 城市 11 / 人物车辆 10 个实质模块）、共用技术底座（10 项能力，状态可查）与统一验收标准（九项检查 + 六级标签 + 升级红线），并以建筑第一组 A01–A04 做了完整闭环验证：221 构件、404 条支承关系（含板四边 144 条）、5 张派生图纸、E1–E6 全通过、Node 29/29、浏览器 10/10、5 秒样片与 7 张关键帧。

**本阶段只是建筑基础体系的第一组，不代表建筑基础完成。** 后续必须按 ARCH-05~16 的课程顺序继续深入，直到建筑 16 个模块全部完成，再转向桥梁域；六域基础全部完成后，才进入统一进阶阶段。
---

## 12. STAGE16-FIX（复核修正：楼板四边支承 + 运行日志归档）

### 12.1 复核发现的两个问题

| # | 问题 | 性质 |
|---|------|------|
| 1 | `buildRelations()` 每块楼板只建 2 条边梁关系（`y_from` 的 X 向梁、`x_from` 的 Y 向梁），共 72 条；而 A03/A04 文档写"板四周落在梁上" | **结构关系遗漏**，且 C1 的期望公式同样用 `2 × 板数`，等于用错误公式验证错误实现 |
| 2 | 阶段报告列出 `logs/*.log`，但这些日志未入库（`.gitignore` 未忽略，实际是没提交），且内容不含命令/环境/退出码 | 证据不可审计 |

### 12.2 修正内容

**A. 四边支承（`src/core/model.js`）**

- 四条边各一条关系，ID 规则 `REL-SLB-<楼层>-<分格>-<边界>`，边界取 `Y_MIN / Y_MAX / X_MIN / X_MAX`，另带 `edge` 与 `edge_at_mm` 元数据便于追溯。
- 默认模型：36 板 × 4 = **144** 条，总关系 332 → **404**。
- 期望公式改为 `4 × 板数`（`checks.js::C1`），**不写死 404**：`variant_wide` 12 板 → 156 条，`variant_tall` 30 板 → 372 条，均由公式推导。
- 关系纳入模型哈希（此前只哈希构件）：构件不动但支承图变化，就不再是同一个模型。哈希 `a7328e8b` → **`3d09aef2`**。

**B. 支承完整性检查（`src/validation/slab_support.js` + C7）**

- 不看关系自己的 `edge` 标签，而是**从梁的坐标反推它落在哪条边界**，再与"该板该边界应有的梁 `BMX/BMY-<层>-<轴>-<跨>`"比对——标签写错或关系虚构都会失败。
- 逐条核查：梁存在、类型（X 向梁托 Y 边界 / Y 向梁托 X 边界）、同层、梁顶 = 板底（≤0.5 mm）、接触轴为 z、接触面积 > 0、沿边方向有实际搭接长度。
- 新检查 **C7-SLAB-EDGE-SUPPORT**，模型检查由 21 项增至 22 项。

**C. 专项测试（`tests/run_node_tests.js` T23–T29）**

| 测试 | 断言 | 结果 |
|------|------|------|
| T23-SLAB-EDGE-COUNT | 每板恰好 4 条、四个边界各 36 次 | PASS |
| T24-SLAB-EDGE-TARGETS | 144 条逐条命中"该板该边界应有的梁"，且真实接触 | PASS |
| T25-SLAB-EDGE-MUTATION-1 | **逐条删除 144 次**，每次都必须被检出失败 | 144/144 检出 |
| T26-SLAB-EDGE-MUTATION-2 | **同板双删 36×6=216 组**，每次都必须失败 | 216/216 检出 |
| T27-SLAB-EDGE-VARIANTS | 默认/wide/tall 均满足四边覆盖且关系数=公式 | 404 / 156 / 372 |
| T28-SLAB-EDGE-IDS | 404 条 ID 无重复、重建稳定、可按板号+边界追溯 | PASS |
| T29-SLAB-EDGE-LEGACY-GUARD | 负向对照：回退"每板 2 条"后 C7 必须 FAIL | FAIL(正确)，缺 72 条边 |

另新增 `tests/replay_legacy_defect.js` 作为可复现的负向对照，输出归档在 `logs/legacy_defect_replay.log`。

**D. 运行日志（Task C）**

- 新增 `tools/stamp_log.mjs`：为日志写入 `COMMAND / CWD / ENV（node、平台、ffmpeg）/ 输出 / EXIT CODE / RESULT`，正文原样保留，重复加戳不重复。
- 本次实际执行并归档 9 份：`logs/node_tests.log`、`logs/browser_qa.log`、`logs/drawings.log`、`logs/capture_keyframes.log`、`logs/capture_video.log`、`logs/render_ffmpeg.log`、`logs/render_manifest.log`、`logs/legacy_defect_replay.log`，以及首轮捕获超时的原始失败记录 `logs/capture_try1.log`（exit 1，未据此产出任何帧）。
- **保留失败记录**：`browser_qa.log` 的最初一次运行因 `building_scene.html` 未加载新增的 `slab_support.js` 而失败（`scene init failed: Cannot read properties of undefined (reading 'run')`，退出码 1）；补上 `<script src="../validation/slab_support.js">` 后重跑 10/10。失败与修复都写在日志 note 与 Git 历史里。
- `.gitignore` 检查（修正后）：根 `.gitignore` 原有一条全局 `*.log`，会把全部日志挡在版本库外——已加反例 `!experiments/ArchitectureFoundation01/logs/*.log`，并用 `git add -n` 验证 9 份日志均可入库；仍忽略 `logs/.chrome-cdp-profile/`（临时浏览器 profile）与 `logs/scene_page_errors.log`（页面错误中转）。

### 12.3 回归结果（STAGE16-FIX 复跑，Node v26.11.1）

| 项 | 结果 |
|----|------|
| Node 全量 | **29/29**（新增 T23–T29 七项） |
| 浏览器 QA | **10/10**；B2 关系 404/404、hash `3d09aef2` 一致；B10 浏览器内 checks 22/22 |
| 图纸 E1–E6 | **6/6**（不受关系变化影响，图纸由构件派生） |
| 模型检查 | **22/22**（C7 通过） |
| 参数变体 | wide 156 条 / tall 372 条，22/22 |
| 关键帧 | 7 张重捕获（`logs/capture_keyframes.log`） |
| 样片 | 120 帧重渲 → 722843 B / sha256 `1a7cf6b1bc890788916ce0802cff09ddc7660b81c4a11e0c27fe92ed5a221a38` |
| 等级 | 仍为 `STRUCTURE_VALIDATED`，未越级；`KINEMATICS/PHYSICS/ENGINEERING` 仍不声称 |

### 12.4 提交

| SHA | 内容 |
|-----|------|
| `295a0ec` | `model.js`（四边支承 + 关系入哈希）、`checks.js`（C1 公式 + C7）、`slab_support.js`、`building_scene.html`、`run_node_tests.js`（T23–T29）、`replay_legacy_defect.js`、`stamp_log.mjs`、`.gitignore` 放行日志 |
| `0d2a411` | `logs/` 9 份、`tests/*_results.json`、`validation/*.json`、`renders/`（7 关键帧 + contact sheet + 5s 样片） |
| `9b51ecd` | `README.md`、`STAGE16_REPORT.md`、`knowledge/` 4 篇、`00_Overview/{INDEX,CHANGELOG,GAPS}.md` |

### 12.5 新增缺口

GAP-107（四边支承为几何接触关系，未做单向/双向板判断与内力）、GAP-108（关系数量随分格线性增长，未做超大网格的关系生成性能）。详见 `00_Overview/GAPS.md`。

### 12.6 本阶段边界（再次声明）

四边支承修的是**结构关系完整性**，不是板的受力正确性：没有单向/双向板判定、没有弯矩挠度、没有连续板负弯矩、没有次梁。这些留给 ARCH-08（楼盖体系）与统一进阶阶段。