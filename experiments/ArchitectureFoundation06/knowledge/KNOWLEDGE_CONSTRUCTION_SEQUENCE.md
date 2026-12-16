# 领域知识：地下施工顺序与状态变化（可复用正式条目）

> 来源：ARCH-18 课程 07 学习、十阶段状态机建模与验证（分支 `learning/architecture-foundation-06`）
> 状态：开发完成 / 待正式审核 · 真实性等级：**GEOMETRY_VALIDATED / STRUCTURE_VALIDATED**
> 本条目为长期可复用知识；施工阶段为教学时间轴，未建真实工期、机械、工艺与施工组织。

## 学习目标
1. 顺序复述 S00～S09 十阶段及其前置条件，说明每步必须在前一步之后的原因。
2. 掌握状态机 API `stateAtProgress(stageId, progress, scenario)`（阶段内权威）与兼容入口 `stateAt(stageId, scenario)` 的返回结构与四个状态字段的语义。
3. 识别各阶段的"暂时暴露状态"与"不能同时出现的状态"对。
4. 把施工表达理解成构件真实出现/长高/安装/隐藏，而非镜头移动或换贴图。
5. 能把阶段与场景键（尤其 `BACKFILL_BEFORE/DURING/AFTER`）对应起来并守住真实性边界。

## 关键概念
1. **阶段列表**：`config.stages` 固定 S00…S09 十项，Node 与浏览器共用。
2. **状态机 API**：`stateAtProgress(stageId, progress, scenario) → { stage, label, index, progress, states: Map<id,{visible,scaleY,offset_mm,opacity,bottomAnchor,stage,progress}>, summary, model }`（阶段内权威）；`stateAt(stageId, scenario)` 等价 `progress=0.02` 的阶段开始兼容入口；浏览器暴露 `ARCHKB.simulation18`。
3. **四字段**：`visible`（出现与否）、`scaleY`（自底长出 0→1）、`offset_mm`（从上方落位归零）、`opacity`（暴露/覆盖提示，非真实材料透明）。
4. **前置条件**：后一阶段建立在前一阶段构件完成之上（垫层→防水→底板→墙→顶板→外墙防水→回填→地面）。
5. **暴露窗口**：防水完成后、被下一道工序覆盖前，可检查连续性（底板防水 S03、外墙防水 S07）。
6. **互斥状态**：同一构件在某一时刻状态唯一；挖除土体与回填土体不能同时"完整存在"。
7. **场景正交**：阶段（stateAt）、场景（setScenario）、相机（camera）相互独立，避免用镜头移动冒充施工。

## 真实构造逻辑
- **S00 基坑开挖**：土体 `soil_excavation` 以 `scaleY` 1→0 退场至坑底 −7200，地下结构未出现。
- **S01 坑底处理**：坑底平整暴露，垫层未做（流程占位，无验槽数据）。
- **S02 垫层**：`CUSHION_BASE` 自底长高至厚 100，顶面 −6100。
- **S03 底板防水**：`WP_A_MEM_SLAB`/`WP_B_COAT_SLAB` + 保护层铺于垫层上，防水**外露可查**；底板结构未覆盖。
- **S04 底板结构**：`SLAB_BASE` 出现覆盖防水（转剖切查看）；墙底止水钢板 `NODE_WS_PLATE` 随本阶段埋设。
- **S05 外墙**：`WALL_EXT_<N>`/`WALL_INT_<N>`/`COL_BASE_<N>`/`BEAM_BASE_<N>` 自底长出，墙根防水翻上。
- **S06 顶板与上部**：`SLAB_ROOF` 与 `SLAB_SUP`/`COL_SUP_<N>` 从上方落位（`offset_mm` 归零），地下—地上连接。
- **S07 外墙防水及保护层**：`WP_A_MEM_WALL`/`WP_B_COAT_WALL` + 保护层 + 节点附加层贴墙，肥槽空、防水**外露可查**。
- **S08 分层回填**：`BACKFILL_1..5` 自下逐层出现（`scaleY` 增长）覆盖保护层/防水，`TOP_SOIL` 出现。
- **S09 地面恢复**：`GROUND_RESTORE` 出现，地面回 0，`BACKFILL_AFTER` 完整。
- **不能同时出现**：坑底未开挖却有底板；肥槽已回填却仍显完整开挖土体；防水外露与回填覆盖同时可见；顶板早于外墙；回填早于外墙防水。

### 十阶段—构件—状态字段对照详表

| 阶段 | 主要构件 / ID | `visible` | `scaleY` | `offset_mm` | 暴露 / 隐藏 |
|---|---|---|---|---|---|
| S00 基坑开挖 | `soil_excavation` | 土体退场 | 1→0 | — | 坑底暴露 |
| S01 坑底处理 | （流程占位） | — | — | — | 坑底暴露 |
| S02 垫层 | `CUSHION_BASE` | 出现 | 0→1 | — | 垫层顶 −6100 |
| S03 底板防水 | `WP_*_SLAB` + 保护层 | 出现 | — | — | **防水外露可查** |
| S04 底板结构 | `SLAB_BASE` + `NODE_WS_PLATE` | 出现 | 0→1 | — | 防水转剖切可见 |
| S05 外墙 | `WALL_EXT`/`WALL_INT`/`COL_BASE`/`BEAM_BASE` | 出现 | 0→1 | — | 墙根防水翻上 |
| S06 顶板与上部 | `SLAB_ROOF`/`SLAB_SUP`/`COL_SUP` | 出现 | — | 归零 | 上部落位 |
| S07 外墙防水及保护层 | `WP_*_WALL` + 保护层 + 节点附加层 | 出现 | — | — | **防水外露可查** |
| S08 分层回填 | `BACKFILL_1..5` + `TOP_SOIL` | 出现 | 0→1 | — | 防水被覆盖 |
| S09 地面恢复 | `GROUND_RESTORE` | 出现 | — | — | 地面回 0 |

### 阶段—场景交叉判据（正交性）
- `BACKFILL_BEFORE` 对应 S07 后（肥槽空、防水外露）；`BACKFILL_DURING` 对应 S08 中（部分层、`scaleY` 增长）；`BACKFILL_AFTER` 对应 S09（5 层 + 覆土 + 地面）。
- 固定阶段切相机：`states` 完全不变；固定相机切阶段：相机参数不变——二者互不耦合，是"非镜头移动"判据。
- 节点构件出现时间：`NODE_WS_PLATE` 随 S04、`NODE_PIPE_SLEEVE/BODY/RING` 随 S05、`NODE_JOINT_STRIP/BAND` 与 `NODE_WS_EXTRA`、`NODE_PIPE_WP_WALL`/`NODE_PIPE_WP_ROOT_*` 随 S07 作为节点构造/防水构件出现；不得全阶段常显。后浇带浇筑全过程未建模，阶段只表达构造关系。
- 互斥：`soil_excavation` 退场后 `backfill` 才出现，二者不"双完整"；防水外露与回填覆盖不可同时为真。

### 典型负向用例（施工阶段组）
| 注入错误 | 目标检查 | 期望结果 |
|---|---|---|
| 把 S04 状态套到 S03 | P3 | 前置/顺序失败，`ok=false` |
| 防水早于垫层出现 | P3 | 依赖倒序被检出 |
| 同一 id 给两个 `visible` 状态 | P4 | 互斥失败 |
| `BACKFILL_DURING` 显示全部层 | P5 | 场景无差异被检出 |
| 阶段推进仅改相机不改 `states` | P2/P6 | 非构件状态变化被检出 |

## 三维建模方法
- 场景层按 `states` 驱动 Three.js 对象变换：**构件几何不变**，变的是出现/长高/落位/隐藏。
- `scaleY` 用于"自底长出"（垫层、底板、墙柱、回填层）；`offset_mm` 用于"从上方落位"（顶板/上部柱）；`opacity` 仅作暴露提示。
- 阶段切换不改场景/相机；相机切换是独立 UI（window.ARCH18.camera）——这是"非镜头移动"判据。
- 互斥由状态机保证：同一 id 单阶段 `visible/scaleY` 唯一；`soil_excavation` S00 后退场、`backfill` S08 才出现，不重叠为完整实体。
- 前置条件体现在 `summary` 与状态依赖：跳过前置阶段时后续 `visible` 不成立，测试可构造"倒序"负例检出。
- 节点场景 `NODE_*` 任意阶段可放大，但节点构件出现时间遵循所属阶段（墙底止水钢板随 S04、穿墙套管/管道/翼环随 S05、后浇带/止水带与节点附加层在 S07 作为构造表达出现）。

## 常见错误
| 错误 | 后果 | 对应检查 |
|---|---|---|
| 用相机移动/淡入淡出代替状态变化 | 不是施工表达 | P2/P6 |
| 阶段倒序（防水晚于底板、回填早于防水） | 构造逻辑错 | P3 |
| 互斥状态同时出现 | 同一对象状态矛盾 | P4 |
| 缺前置条件（无垫层铺防水） | 支承缺失 | P3 |
| `BACKFILL_DURING` 显示全部层或三场景无差异 | 回填语义失效 | P5 |
| 节点构件全阶段常显 | 阶段语义破坏 | P6 |
| 把教学时间轴当真实工期/施工仿真 | 越级，违反真实性口径 | P6 |

## 验证方法
- **P1 阶段齐全**：`stages` 恰为 S00…S09，`stateAt` 每项返回合法 `states`。
- **P2 状态变化**：抽样 S00/S02/S04/S06/S08，断言 `visible`/`scaleY` 按序变化。
- **P3 前置/顺序**：构造倒序（S04 套 S03）应被检出；防水早于垫层非法。
- **P4 互斥**：同一 id 单阶段状态唯一；`soil_excavation` 与 `backfill` 不"双完整"。
- **P5 暴露窗口**：S03/S07 防水外露，S04/S08 后覆盖（剖切可见、全景不可见）。
- **P6 场景一致**：`BACKFILL_BEFORE/DURING/AFTER` 与 S07/S08/S09 回填层数吻合；相机切换不改阶段状态。

## 可复用资产
- 开挖状态机范式：ARCH-17 `src/core/simulation.js` 的 `scaleY=1−p` 土体退场、自底长高动画，迁移为 `simulation18.js`。
- 状态字段 `visible/scaleY/offset_mm/opacity`：课程 08 验证与场景实现共用接口。
- 阶段 ID S00…S09 与 `config.stages`：测试按 ID 查询。
- 场景键 `BACKFILL_BEFORE/DURING/AFTER` 与 `NODE_*`：阶段—场景映射公共约定。
- 规范概念线索：GB 50208-2011《地下防水工程质量验收规范》工序验收，仅概念核对。

## 尚未解决的问题
- **无真实工期/机械**：未建 duration、机械、人工、支护、降水的施工组织（GAP 待补）。
- **工艺简化**：验槽、混凝土养护拆模、后浇带后期浇筑仅流程占位，无真实工序判定。
- **opacity 语义**：暴露/覆盖靠透明度提示，非物理遮挡渲染，后续可改进。
- **真实性边界**：施工动画为状态驱动时间轴，不构成真实动力学或施工仿真，上限 STRUCTURE_VALIDATED。
- **规范口径**：GB 50208-2011《地下防水工程质量验收规范》相关工序验收**仅概念核对，未做条文符合性验证**。

## ARCH-18-FIX-01 修正说明
- **阶段内连续状态**：权威 API 为 `stateAtProgress(stageId, progress, scenario)`；`stateAt` 仅保留 `progress=0.02` 的阶段开始兼容语义。
- **真实构件运动**：S00 坑内土体 `SOIL_<key>_PIT` 自上而下退场、`SOIL_EXCAVATION` 自下而上形成坑空间，坑外土 `SOIL_<key>_OUT_*` 保留；垫层/底板/墙柱梁/顶板按 `scaleY` 自底生长；防水先于保护层；回填按层号逐层推进；覆土先于地面恢复。
- **测试与证据**：`PG-01..07` 采样 0/0.25/0.5/0.75/1 验证单调性、顺序、确定性；浏览器 `B13/B14` 固定相机验证构件变化；逐帧底片由 `setProgress` 驱动并保存 `component_progress_evidence.json`，`camera_motion_used=false`。相机/镜头/字幕不得作为动画证据。
- **边界**：进度函数是教学确定性插值，不是工序逻辑、资源约束或真实工期（GAP-144）。

## ARCH-18-FIX-02 修正说明
- **节点阶段语义**：`NODE_JOINT` 不再写“S04~S06 / 后期补浇（概念）”，按状态机实际为：S05 墙体已完成，S07 后浇带 `NODE_JOINT_STRIP` 与止水带 `NODE_JOINT_BAND` 作为节点构造构件出现；`NODE_WALL_SLAB` 在 S04 形成止水钢板、S05 形成外墙、S07 出现侧墙防水与 `NODE_WS_EXTRA`；`NODE_PIPE` 在 S05 安装套管/管道/翼环、S07 出现大面防水与管根收头。
- **字幕与讲解一致**：节点特写字幕与课程说明均区分“已完成结构/已安装构件”与“S07 后续防水处理”，并明确后浇带只表达构造关系、不模拟后期浇筑工艺；模型几何/参数/状态机规则未修改。
