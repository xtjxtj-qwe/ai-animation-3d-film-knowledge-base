# 领域知识：地下工程防水体系与节点（可复用正式条目）

> 来源：ARCH-18 课程 04/05 学习、两套防水体系与三类节点建模验证（分支 `learning/architecture-foundation-06`）
> 状态：开发完成 / 待正式审核 · 真实性等级：**GEOMETRY_VALIDATED / STRUCTURE_VALIDATED**
> 本条目为长期可复用知识；防水构造为教学示意，未做抗渗等级与规范条文符合性验证。

## 学习目标
1. 掌握"结构自防水 + 附加防水层 + 保护层 + 节点处理"多道设防原理，明确单一材料层不构成完整防水。
2. 掌握防水等级的概念来源（GB 50108-2008 分级）与设防概念，并守住"仅概念核对、未做条文符合性验证"边界。
3. 区分 WP_A（外贴卷材 + 保护层）与 WP_B（涂料 + 结构自防水）两套体系的构件、厚度与布置。
4. 能用构件层次 + 空间位置描述墙底交接、施工缝/后浇带、穿墙套管三个节点，而非文字标签。
5. 理解防水连续性 `wp_continuous` 与层次序号 `layer_index` 如何支持"封闭壳体"检查。

## 关键概念
1. **防水等级**：GB 50108-2008 按工程使用要求分级（一级不允许渗水、二级不允许漏水等，概念引用）；**本阶段未验证任何工程等级符合性**。
2. **设防构成**：结构自防水（底板 800/外墙 350/顶板 500 混凝土本体）为根本；附加防水层加强；保护层防刺破；节点补强薄弱处。
3. **卷材 WP_A**：`wp_membrane`，`system=wp_A`，膜厚 8，保护层 `wp_protection` 厚 50；ID `WP_A_MEM_SLAB/WALL`、`WP_A_PROT_SLAB/WALL`。
4. **涂料 WP_B**：`wp_coating`，`system=wp_B`，涂层厚 4，保护层厚 30；ID `WP_B_COAT_SLAB/WALL`、`WP_B_PROT_SLAB/WALL`，更强调结构自防水复合。
5. **外防水/内防水**：外防水贴迎水面（外侧，本阶段 A/B 均按此外布置）；内防水贴背水面（室内侧），仅概念对照、无独立构件。
6. **防水连续性**：`wp_continuous` 把底板→侧墙→顶板防水层连成封闭壳体，任何断点都是渗漏通道。
7. **层次序号**：防水/节点构件 `attrs.layer_index`，越大越靠外（结构→防水→保护→回填）。
8. **三类缝**：施工缝 `joint_construction`、后浇带 `joint_post_pour`（`NODE_JOINT_STRIP`）、变形缝（概念占位，以止水带 + 后浇带语义表达，无独立 type）。

## 真实构造逻辑
- **底板序列**：使用空间 → `SLAB_BASE`(−5200..−6000) → `WP_A_MEM_SLAB`/`WP_B_COAT_SLAB`(8/4) → `WP_A_PROT_SLAB`/`WP_B_PROT_SLAB`(50/30) → `CUSHION_BASE`(100) → 坑底/持力土。
- **外墙序列**：室内 → `WALL_EXT_<N>`(350) → `WP_A_MEM_WALL`/`WP_B_COAT_WALL` → 保护层 → 肥槽回填 `BACKFILL_<n>`。
- **顶板序列**：室内 → `SLAB_ROOF`(−1100..−600) →（防水/保护层按体系核对）→ `TOP_SOIL`(500) → `GROUND_RESTORE`(0)。
- **墙底节点 `NODE_WALL_SLAB`**：外墙底与底板顶交接处 z≈−5200，水平缝；层次为底板结构→防水转折→阴角附加层 `NODE_WS_EXTRA`→侧墙防水上翻→保护层→回填；止水钢板 `NODE_WS_PLATE` 竖埋缝中、两侧各半，不参加传力。**阶段语义**：底板 `SLAB_BASE`、外墙 `WALL_EXT_<N>` 与止水钢板 `NODE_WS_PLATE` 在 S04/S05 已形成，是已完成结构；S07 才出现侧墙防水与阴阳角附加层 `NODE_WS_EXTRA`（0.4~0.8 窗口，晚于侧墙防水 0.1~0.6）。
- **后浇带节点 `NODE_JOINT`**：`NODE_JOINT_STRIP` 贯穿底板/外墙/顶板（教学宽 800~1000），止水带 `NODE_JOINT_BAND` 埋在板/墙厚度中部、沿缝通长，迎水面外侧加附加层；关系 `joint_at` 定位被切分结构。**阶段语义**：墙体 `WALL_EXT_1/2` 在 S05 已完成；后浇带与止水带在 S07 作为节点构造构件出现，只表达构造关系与空间位置，**不模拟后浇带混凝土浇筑全过程**（无凿毛/支模/浇筑/养护/拆模工序）。
- **穿墙节点 `NODE_PIPE`**：套管 `NODE_PIPE_SLEEVE` 预埋穿外墙，管道 `NODE_PIPE_BODY` 从套管内穿过，止水翼环 `NODE_PIPE_RING`（`wp_extra`）焊在套管外壁墙体厚度中段、垂直管轴；关系 `pierces` / `sleeved_by`；外墙防水在管根收头并与大面防水连续。**阶段语义**：墙体、套管、管道与止水翼环在 S05 已安装完成；S07 表现大面防水 `NODE_PIPE_WP_WALL`（0.15~0.7）与管根附加防水/收头 `NODE_PIPE_WP_ROOT_W/E/S/N`（0.62~1）。
- **"贴一层不算完成"**：缺结构自防水→混凝土开裂即漏；缺保护层→回填刺破卷材；缺连续搭接→阴阳角/施工缝渗漏；缺节点处理→管根/后浇带渗漏。四者缺一不可。

### 防水 / 节点构件 ID 对照详表（教学假设）

| 规范 ID | `type` | `group` | `system` | 厚度 (mm) | `layer_index` | 场景 |
|---|---|---|---|---:|---:|---|
| `WP_A_MEM_SLAB/WALL` | `wp_membrane` | `waterproof` | `wp_A` | 膜 8 | 1 | `WP_A` |
| `WP_A_PROT_SLAB/WALL` | `wp_protection` | `waterproof` | `wp_A` | 50 | 2 | `WP_A` |
| `WP_B_COAT_SLAB/WALL` | `wp_coating` | `waterproof` | `wp_B` | 涂层 4 | 1 | `WP_B` |
| `WP_B_PROT_SLAB/WALL` | `wp_protection` | `waterproof` | `wp_B` | 30 | 2 | `WP_B` |
| `NODE_WS_EXTRA` | `wp_extra` | `node` | 按邻近体系 | 附加层 | >防水层 | `NODE_WALL_SLAB` |
| `NODE_WS_PLATE` | `waterstop_plate` | `node` | `joint` | 板宽约 300 | — | `NODE_WALL_SLAB` |
| `NODE_JOINT_STRIP` | `joint_post_pour` | `node` | `joint` | 教学宽 800~1000 | — | `NODE_JOINT` |
| `NODE_JOINT_BAND` | `waterstop_band` | `node` | `joint` | 沿缝通长 | — | `NODE_JOINT` |
| `NODE_PIPE_SLEEVE` | `sleeve` | `node` | `site` | 中空短管 | — | `NODE_PIPE` |
| `NODE_PIPE_BODY` | `pipe` | `node` | `site` | 管状 | — | `NODE_PIPE` |
| `NODE_PIPE_RING` | `wp_extra` | `node` | 按邻近体系 | 环形薄板 | 按防水层次 | `NODE_PIPE` |

### 防水层次与连续路径（剖面可读）
1. 底板：`SLAB_BASE` → `WP_A_MEM_SLAB`/`WP_B_COAT_SLAB` → 保护层 → `CUSHION_BASE` → 坑底。
2. 外墙：`WALL_EXT_<N>` → `WP_A_MEM_WALL`/`WP_B_COAT_WALL` → 保护层 → `BACKFILL_<n>`。
3. 顶板：`SLAB_ROOF` →（防水/保护层按体系核对）→ `TOP_SOIL` → `GROUND_RESTORE`。
4. 墙底转折：底板防水 → `NODE_WS_EXTRA` 阴角补强 → 侧墙防水上翻；`wp_continuous` 端点落此处。
5. 墙顶收头：侧墙防水上翻至顶板顶，与大面防水搭接；管根由 `NODE_PIPE_RING` + 防水收头封闭。
6. 层次方向：`layer_index` 越大越靠外；外防水沿结构外法线递增，内防水（概念）方向相反需标注。

### 典型负向用例（防水 / 节点组）
| 注入错误 | 目标检查 | 期望结果 |
|---|---|---|
| 删保护层 | W1 | 防水直接暴露，`ok=false` |
| 交换 `layer_index` 顺序 | W3 | 层次反向被检出 |
| 删 `wp_continuous` | W4 | 连续壳体断裂被检出 |
| `NODE_WS_PLATE` 横放、bbox 置空 | N3/N5 | 节点非标签化/位置失败 |
| 把止水钢板加入 `support` | N2 | 节点与结构语义混淆被检出 |
| WP_A 误用 `wp_coating` | W2 | 类型/体系错配被检出 |

## 三维建模方法
- 防水/保护/附加/止水构件用独立 bbox + `group=waterproof|node` + 契约 `system` + `layer_index`，厚度取参数（8/4/50/30/100）。
- 两套体系各自独立 `system`，`WP_A`/`WP_B` 场景分别只保留该体系防水/保护层 + 结构参照，便于互比；`FULL` 默认展示一种。
- 节点场景 `NODE_WALL_SLAB`/`NODE_JOINT`/`NODE_PIPE` 只保留该节点构件与少量邻近结构参照（契约 §10），用几何形状（竖板/通长带/中空短管/环形板）而非文字标签表达。
- 关系族：`wp_covers`/`wp_protected_by`/`wp_continuous`/`joint_at`/`pierces`/`sleeved_by` 写入 `relations`，`relationsOf(kind)` 可查询。
- `wp_extra` 同时服务阴阳角附加层、管根/后浇带收头、止水翼环，避免新增 type；节点附加层 `layer_index` 与体系无关，可跨体系复用。
- 哈希敏感性：切换体系改变几何哈希（防水/保护层几何不同）；仅改 `wp_continuous` 关系只变全量哈希——课程 08 验证抓手。
- 所有防水/节点构件 `attrs` 含 `teaching_assumption`/`teaching_only` 与 `layer_index`，不写"验收合格"标记。

## 常见错误
| 错误 | 后果 | 对应检查 |
|---|---|---|
| 只贴一层防水即宣称完成 | 缺自防水/保护/节点，渗漏风险 | W1/W5 |
| WP_A 误用 `wp_coating` 或 `system=wp_B` | ID/类型错配，交叉核对失败 | W2 |
| 外防水画在结构内侧、`layer_index` 反向 | "外防水"名实不符 | W3 |
| 保护层缺失或厚度错（应 50/30） | 防水层被回填刺破 | W1 |
| 防水在墙底/墙顶断开、无 `wp_continuous` | 阴阳角/施工缝渗漏 | W4 |
| 止水钢板横放、后浇带无止水带 | 节点失去阻水意义 | N3 |
| 管道直接穿墙、无套管/翼环 | 管根渗漏 | N1 |
| 把止水钢板计入 `support` 传力链 | 混淆节点与结构语义 | N2 |
| 自造 `deformation_joint` 类型 | 违反白名单 | N2 |
| 声称符合 GB 50108/50208 条文 | 越级，违反真实性口径 | W6 |

## 验证方法
- **W1 体系完整**：`WP_A` 场景膜厚 8/保护 50、`WP_B` 场景涂层 4/保护 30，构件齐全。
- **W2 类型/系统**：防水构件 `group=waterproof`、`system` 匹配、`type` 为 `wp_membrane`/`wp_coating`/`wp_protection`。
- **W3 层次顺序**：`layer_index` 递增与外法线一致，`wp_covers`/`wp_protected_by` 方向正确。
- **W4 连续性**：墙底、墙顶两处 `wp_continuous` 存在且端点搭接，可沿"底板→侧墙→顶板"追踪。
- **W5 节点配套**：`NODE_*` 场景含附加层/止水构件，穿墙有套管与翼环。
- **W6 真实性**：防水等级/抗渗无越级声明，构件带 `teaching_assumption` + `layer_index`。
- **N1~N6**：节点三构件 ID 齐全、类型归属合法、空间位置正确、`joint_at`/`pierces`/`sleeved_by`/`wp_continuous` 端点有效、非标签化、带教学标记。

## 可复用资产
- 两套防水参数块：`config.waterproof`（体系 A/B 厚度与层次），课程 08 程序化生成复用。
- 关系族 `wp_covers`/`wp_protected_by`/`wp_continuous`/`joint_at`/`pierces`/`sleeved_by`：课程 05 节点与课程 08 连续性验证共用。
- `layer_index` 契约（§5）：与课程 03 构造层次、课程 05 节点统一。
- 节点 ID 组 `NODE_WS_*`/`NODE_JOINT_*`/`NODE_PIPE_*`：程序化建模与测试按 ID 查询的统一入口。
- 规范概念线索：GB 50108-2008《地下工程防水技术规范》、GB 50208-2011《地下防水工程质量验收规范》，仅概念核对。

## 尚未解决的问题
- **防水等级未验证**：未据工程类别定级、未做设防标准与条文符合性验证；GB 50108-2008、GB 50208-2011 **仅概念核对，未做条文符合性验证**。
- **抗渗未计算**：混凝土抗渗等级、裂缝宽度、水压未校核（GAP 待补）。
- **材料未指定**：卷材/涂料品种、搭接宽度、粘结强度、耐久性未做工程取值。
- **节点非施工图**：阴阳角圆弧半径、附加层层数、管根密封、焊缝质量均为教学示意。
- **变形缝未独立建模**：无 `deformation_joint` type，需后续评估是否新增构件。
- **内防水未建模**：仅概念对照，体系切换时层次方向处理待完善。

## ARCH-18-FIX-01 修正说明
- **完整防水壳体**：WP_A/WP_B 均补齐顶板防水与保护层（WP_B 另有找平层），总厚 58mm；侧墙防水上翻至 -600 并通过 `wp_continuous` 接到顶板防水，覆土从 -542 起。
- **WP_B 找平层语义**：`WP_B_LEVEL_WALL_1..4`、`WP_B_LEVEL_SLAB`、`WP_B_LEVEL_ROOF` 是完整基面层，位于结构基层与防水层之间，不是墙角局部附加块。`layer_index` 顺序为找平层 2→防水层 3→保护层 4（WP_A 为防水层 2→保护层 3）。
- **穿墙节点**：`NODE_PIPE_WP_WALL` 大面防水 + `NODE_PIPE_WP_ROOT_W/E/S/N` 管根附加/收头；`wp_continuous` 只连防水层；翼环—套管改用 `waterstops`。WP14/NT09 检查并拦截“翼环冒充防水连续”。
- **验证口径**：WP12/WP13/WP14 与负向 NEG-15～19 只证明构造层次与关系完整，不证明水密性、搭接宽度规范符合性或材料耐久性（GAP-132/146/147 仍 OPEN）。

## ARCH-18-FIX-02 修正说明
- **节点特写字幕口径**：三类节点特写统一在 S07 展示，字幕区分“已完成结构/已安装构件”与“S07 后续防水处理”——墙底：底板/外墙/止水钢板已完成，S07 出现侧墙防水与阴阳角附加层；后浇带：墙体已完成，S07 出现后浇带与止水带构件（仅构造关系，不模拟后期浇筑工艺）；穿墙管道：墙体/套管/管道/止水翼环已安装完成，S07 表现大面防水、管根附加层与收头。
- **语义核对依据**：`stageOfComponent` 将 `NODE_WS_PLATE` 归 S04、`NODE_PIPE_SLEEVE/BODY/RING` 归 S05、其余节点构件归 S07；S07 内 `NODE_WS_EXTRA`（0.4~0.8）晚于侧墙防水（0.1~0.6），`NODE_PIPE_WP_WALL`（0.15~0.7）早于管根收头（0.62~1），`NODE_JOINT_STRIP/BAND` 随 S07 进度同步长出。
- **不改变模型**：几何、参数、关系、真实性等级（仍 STRUCTURE_VALIDATED）与既有检查标准均未修改；后浇带浇筑工艺仍为未建模缺口（见 GAP-134、GAP-136）。
- **渲染配色规则**：主防水层（卷材/涂膜）按体系上色（WP_A 粉、WP_B 紫），保护层（WP_A 绿、WP_B 青蓝）与附加层/找平层（WP_A 黄、WP_B 橙）**不得与主防水层同色**——这既是教学可读性要求（卷材与细石混凝土保护层必须能在画面上区分），也是视频证据要求（同色时保护层厚度“生长”在远景中几乎不改变像素，会造成 ≥0.5 s 画面冻结）。该规则仅作用于渲染层（`src/scenes/scene.js` 的 `colorOf()`），模型几何哈希与全量哈希不受影响。
