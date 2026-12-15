# A04 · 基础建筑场景综合验证

| 项 | 内容 |
|----|------|
| 模块 | ARCH-04（Stage 16 第一组收口） |
| 质量等级 | `STRUCTURE_VALIDATED` |
| 场景 | `src/scenes/building_scene.html`（`?frame=N&view=overview|plan|elevation|section`） |
| 运行时 | `src/runtime/assembly.js`、`views.js`；`src/scenes/building_scene.js` |
| 样片 | `renders/architecture_structure_5s.mp4`（1280×720 / 24fps / 120 帧 / 5 s） |
| 证据 | `validation/keyframe_manifest.json`、`validation/render_manifest.json`、`validation/render_encode.json`、`tests/browser_test_results.json` |

---

## 1. 这一组要证明什么

不是"盖了一栋楼"，而是四件事：

1. 一栋多层建筑的**空间与结构逻辑成立**：基础在柱下、柱在基础上、梁搭柱、板搭梁、墙附着于柱。
2. **一套模型能同时支撑**三维场景、二维图纸与自动校验，三者不漂移。
3. 模型是**参数化的**：换一套轴网与层高，同一份代码仍然成立。
4. **可拆解、可重组、可复现**：拆解后能装回去，且位置逐位一致。

---

## 2. 场景的四种视图

| 视图 | 相机 | 剖切 | 用途 |
|------|------|------|------|
| `overview` | 透视，自动按 `explodedEnvelope` 取景 | 无 | 看整体与拆解 |
| `plan` | 正交俯视 | 有，z = 5100（首层板顶 +1200） | 对应 `plan_F2.svg` |
| `elevation` | 正交正视 | 无 | 对应 `elevation_south.svg`，附加"层间缝线"（仅该视图显示，非模型构件） |
| `section` | 正交 | 有，沿 B 轴 | 对应 `section_B.svg` |

**取景要点**：正交相机没有透视缩放，必须按包围盒算 frustum（`views.js::fitOrtho`）；透视相机在拆解状态下要把炸开的屋面板也算进包围盒，否则出画。

---

## 3. 拆解与重组动画

时间轴 120 帧，三阶段（`assembly.js::phaseAt`）：

| 帧区间 | 阶段 | `explode` | 画面 |
|--------|------|-----------|------|
| 0–24 | assembled | 0 → 0.216 | 完整建筑 |
| 24–60 | explode | → 1.0 | 逐层分离，关系线出现 |
| 60–110 | reassemble | 1.0 → 0 | 回到装配态 |
| 110–119 | assembled | 0 | 静止保持 |

**分层错位（`level_steps_mm`）**：如果整组构件同一位移，楼板会互相穿插。所以按类型 + 楼层给不同步长：板每层 +1500、梁每层 +1000、墙每层 +300 并径向外推 2600、基础下移 2400。这样拆开后每层都是"可见的一叠"，不会互相遮挡。

**关系线**：在拆解阶段显示 404 条关系中的关键支承关系（板四边支承 144 条），线段从**接触面中心**到接触面中心（不是构件中心到中心，否则会画成一张绿色蜘蛛网）。墙的附着关系在视觉上过滤掉，因为它数量多且不承担竖向传力。

---

## 4. 参数化验证（三条变体）

| 变体 | 轴网 | 层高 | 构件数 | 结果 |
|------|------|------|--------|------|
| `building_default` | 22800×15600 | 3900/3900/3600 | 221 / 关系 404 | 22/22 通过 |
| `variant_wide` | 21000×15000 | 高度 8400 | 90 / 关系 156 | 22/22 通过 |
| `variant_tall` | 14400×9600 | 总高 17700 | 207 / 关系 372 | 22/22 通过 |

三个变体走同一套生成器与同一套检查，证明参数化不是"改一个数字就崩"的伪参数化。

---

## 5. 视觉表达的两个决策（必须写明）

1. **外墙半透明（`opacity 0.34, depthWrite:false`）是教学剖视**，目的是让框架透出来。**它不是玻璃幕墙**，不得在任何文档中表述为"玻璃幕墙效果"。真实幕墙在 ARCH-10。
2. **地面放在 z = 0（±0.000）**，半透明。这样基础的地下部分（-900 ~ -1350）在视觉上变暗、可见。如果地面放在建筑包围盒底部，基础会像"高跷"一样悬在虚空里。

---

## 6. 测试与证据

| 层 | 项数 | 结果 | 证据 |
|----|------|------|------|
| Node（模型/检查/图纸/变体/确定性/四边支承） | 29 | 29/29 | `tests/node_test_results.json`、`logs/node_tests.log` |
| 浏览器 QA（WebGL、模型对齐、视图、帧一致、拆解、画面、等级） | 10 | 10/10 | `tests/browser_test_results.json`、`logs/browser_qa.log` |
| 图纸交叉校验 | 6 | 6/6 | `validation/drawing_model.json` |
| 渲染产物（帧数、流信息、哈希） | 4 | 全部通过 | `validation/render_encode.json`、`validation/render_manifest.json` |

关键一致性断言：

- **B2**：浏览器内模型哈希 `3d09aef2` = Node 模型哈希；构件 221/221；关系 404/404；模型检查 22/22。
- **B4**：9 个抽样帧在 Node 与浏览器中位置哈希完全一致（`f0:a2412d9c`、`f30:4d18b640`、`f52:ff6f1308`…）。
- **B7**：重组态 f119 与初始态 f0 哈希相同（`a2412d9c`），证明"拆开能装回去"。
- **B8**：切换视图不改变构件位置（四视图同一帧哈希一致）。

**STAGE16-FIX 追加的支承完整性证据**（详见 A03 §4.1）：

- 模型检查新增 **C7-SLAB-EDGE-SUPPORT**：36 块板 × 4 边 = 144 条边梁关系，四边全覆盖（36/36 板完整），接触面积 > 0、梁顶=板底。
- Node 新增 T23–T29 七项：边数/边界计数、逐条指向正确梁、**逐条删除变异 144 次全部被检出**、**同板双删 216 组全部被检出**、三个配置（默认/wide/tall）均满足 `关系数 = 4×板数`、ID 唯一且重建稳定、以及"回退到每板 2 条旧缺陷"的负向对照（`logs/legacy_defect_replay.log`）。
- 关系数由 332 增至 404，模型哈希随之变为 `3d09aef2`（关系已纳入哈希：构件不动但支承图变了，就不是同一个模型）。

---

## 7. 交付的关键帧

| 文件 | 内容 |
|------|------|
| `renders/keyframes/f000_overview_assembled.png` | 装配总览 |
| `renders/keyframes/f030_overview_exploding.png` | 拆解中间态（explode 0.425） |
| `renders/keyframes/f060_overview_exploded_relations.png` | 全拆解 + 关系线 |
| `renders/keyframes/f119_overview_reassembled.png` | 重组态 |
| `renders/keyframes/f000_plan_F2_cut5100.png` | 平面剖切 |
| `renders/keyframes/f000_elevation_south.png` | 南立面 |
| `renders/keyframes/f000_section_axisB.png` | B 轴剖面 |
| `renders/contact_sheet.png` | 8 格总览（含关键帧与视图） |

---

## 8. 等级判定说明（为什么不给 KINEMATICS_VALIDATED）

拆解动画是**展示性位移**：构件沿预设向量平移，没有运动副、没有约束求解、没有接触。按验收标准 2.1，L3 要求"运动对象满足几何约束、周期性/复位正确、无穿透"——本动画没有"运动对象"，只有"分层位移"，所以等级停在 L2。

同理：不声称 `PHYSICS_VALIDATED`（无重力、无碰撞求解）、不声称 `ENGINEERING_VALIDATED`（无规范依据、无外部校核）。

---

## 9. 已验证 / 假设 / 未验证

**已验证**：四视图可切换且裁切正确；拆解与重组确定性；Node↔浏览器模型与逐帧一致；参数变体通过；图纸与模型三向对应；画面非空白且四视图互异。

**假设**：相机机位为教学取景（非摄影构图）；拆解位移为展示目的，不代表真实施工顺序（施工顺序在 ARCH-14）。

**未验证**：性能预算（221 构件规模太小，无法代表城市级场景）；跨设备渲染一致性；真实材质与光照。

---

## 10. 复现

```bash
node tests/run_node_tests.js
node tests/run_browser_qa.mjs
node tests/capture_scene.mjs --mode=keyframes
node tests/capture_scene.mjs --mode=video
node tests/encode_video.mjs
node tests/write_render_manifest.mjs
```