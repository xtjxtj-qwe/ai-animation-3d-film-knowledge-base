# ARCH-18 术语表（地下结构、防水与回填）

> 口径说明：以下为学习与三维建模使用的概念性释义，不是规范条文的逐字引用；参数值如出现均为教学假设，不是勘察/设计/验收数据。
> 真实性上限：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；不得读作 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
> 模型对应列引用的构件 `type`/`group`/`system`、场景键、规范 ID、关系 `kind` 均取自 `CONVENTIONS.md`，可与 `src/core/model18.js` / `src/core/simulation18.js` 交叉核对。

| 术语 | 英文/别名 | 概念释义 | 本阶段模型对应 |
|---|---|---|---|
| 地下室 | Basement | 室外地坪以下、有围护与使用功能的空间层 | `spaces`；场景 `FULL`/`SECTION` |
| 地下空间连续性 | Spatial continuity | 地下各房间/出入口在空间上连通，非孤立盒 | `spaces` + 关系 `adjacent` |
| 室外地坪 | Outdoor ground level | 建筑外围自然地面，本阶段基准 ±0.000 | `restored_ground` / 规范 ID `GROUND_RESTORE` |
| 首层室内地坪 | Ground floor level | 首层使用地面，本阶段与顶板顶有高差（教学 600） | `superstructure_slab` / ID `SLAB_SUP` |
| 标高 | Elevation | 相对基准的竖向坐标，单位 mm、+Z 向上 | `meta.units='mm'`，构件 `z_range` |
| 层高 | Story height | 本层楼面顶到上层楼面顶的垂直距离（教学 4600） | `basement` 参数 + `SLAB_BASE`/`SLAB_ROOF` z |
| 净高 | Clear height | 可使用净空，约等于层高减梁高（教学扣 600） | `basement_beam` / ID `BEAM_BASE_<N>` |
| 埋深 | Embedment / Burial depth | 室外地坪到地下结构控制面的距离（底板底约 6000） | `SLAB_BASE` 底 −6000 |
| 底板 | Basement slab | 地下室最下部水平承重/围护板，厚 800 | `basement_slab` / ID `SLAB_BASE`，`group=structure` |
| 顶板 | Roof slab | 地下室顶部水平构件，厚 500 | `roof_slab` / ID `SLAB_ROOF` |
| 外墙 | Exterior wall | 围合地下室外轮廓、挡土止水，厚 350 | `wall_exterior` / ID `WALL_EXT_<N>` |
| 内墙 | Interior wall | 分隔内部空间，可参与承重，厚 200 | `wall_interior` / ID `WALL_INT_<N>` |
| 地下室柱 | Basement column | 竖向承重构件，截面 600×600 | `basement_column` / ID `COL_BASE_<N>` |
| 地下室梁 | Basement beam | 水平承重构件，截面 300×600 | `basement_beam` / ID `BEAM_BASE_<N>` |
| 垫层 | Cushion / Blinding | 底板下找平与保护的低强度层，厚 100 | `cushion` / ID `CUSHION_BASE` |
| 地上柱 | Superstructure column | 首层及以上竖向构件，与地下柱连续 | `superstructure_column` / ID `COL_SUP_<N>` |
| 首层板 | Superstructure slab | 地上首层水平构件，与顶板衔接 | `superstructure_slab` / ID `SLAB_SUP` |
| 楼层连接 | Story link | 地下与地上结构的竖向连续关系 | 关系 `story_link` |
| 支承关系 | Support | 柱—梁—板—底板的传力连接 | 关系 `support` |
| 相邻关系 | Adjacency | 墙—板、墙—墙的贴合关系 | 关系 `adjacent` |
| 结构自防水 | Structural self-waterproofing | 靠混凝土密实性与厚度防水，第一道防线 | `SLAB_BASE`/`WALL_EXT` 几何与厚度，未验算抗渗 |
| 防水等级 | Waterproofing grade | GB 50108-2008 按使用要求分级（概念引用） | 仅概念核对，**未做条文符合性验证** |
| 多道设防 | Multi-line of defense | 结构自防水 + 附加层 + 保护层 + 节点共同作用 | `config.waterproof` + 节点 + 保护层 |
| 附加防水层 | Additional waterproof layer | 结构迎/背水面增设的连续防水层 | `wp_membrane`/`wp_coating` |
| 卷材防水 | Membrane waterproofing | 用卷材铺贴形成的防水层，膜厚 8 | `wp_membrane` / ID `WP_A_MEM_SLAB`/`WP_A_MEM_WALL`，`system=wp_A` |
| 涂料防水 | Coating waterproofing | 用防水涂料涂刷形成的层，涂层厚 4 | `wp_coating` / ID `WP_B_COAT_SLAB`/`WP_B_COAT_WALL`，`system=wp_B` |
| 外防水 | External waterproofing | 防水层贴在结构迎水面（外侧），本阶段 A/B 均按此外布置 | 防水构件外法线布置，`layer_index` 递增 |
| 内防水 | Internal waterproofing | 防水层贴在背水面（室内侧），本阶段仅概念对照 | 无独立构件，`layer_index` 方向相反需标注 |
| 防水保护层 | Waterproof protection layer | 保护防水层免受回填/施工损伤，A 厚 50 / B 厚 30 | `wp_protection` / ID `WP_A_PROT_*` / `WP_B_PROT_*` |
| 防水覆盖 | WP covers | 防水层覆盖结构的关系 | 关系 `wp_covers` |
| 防水受保护 | WP protected by | 保护层保护防水层的关系 | 关系 `wp_protected_by` |
| 防水连续性 | WP continuity | 底板→侧墙→顶板防水搭接成封闭壳体 | 关系 `wp_continuous` + `layer_index` |
| 层次序号 | Layer index | 防水层/节点构件的层次编号，越大越靠外 | 防水/节点构件 `attrs.layer_index` |
| 阴阳角附加层 | Corner additional layer | 转角阴/阳角增设的防水加强层 | `wp_extra` / ID `NODE_WS_EXTRA` |
| 施工缝 | Construction joint | 混凝土浇筑间歇形成的接缝 | `joint_construction` |
| 后浇带 | Post-pour strip | 为释放收缩/沉降留设、后期补浇的带状缝 | `joint_post_pour` / ID `NODE_JOINT_STRIP` |
| 变形缝 | Deformation joint | 适应不均匀沉降/温度变形的缝（本阶段概念占位） | 以 `waterstop_band` + 后浇带语义表达，无独立 type |
| 缝位关系 | Joint at | 节点定位到被切分结构构件的关系 | 关系 `joint_at` |
| 止水钢板 | Waterstop plate | 埋在墙底/施工缝中部、两侧各埋一半的钢板块 | `waterstop_plate` / ID `NODE_WS_PLATE` |
| 止水带 | Waterstop band | 埋在后浇带/变形缝中部、适应变形的带 | `waterstop_band` / ID `NODE_JOINT_BAND` |
| 套管 | Sleeve | 预埋穿墙、供管道通过的管状构件 | `sleeve` / ID `NODE_PIPE_SLEEVE` |
| 管道 | Pipe | 穿越套管与墙体的管线本体 | `pipe` / ID `NODE_PIPE_BODY` |
| 止水翼环 | Waterstop ring | 焊在套管外壁中部、增大渗径的环形板 | `wp_extra` / ID `NODE_PIPE_RING` |
| 穿墙关系 | Pierces / Sleeved by | 管道穿墙、被套管套的关系 | 关系 `pierces` / `sleeved_by` |
| 墙底交接节点 | Wall-slab joint node | 外墙底与底板顶交接的止水/防水转折节点 | 场景 `NODE_WALL_SLAB` |
| 施工缝/后浇带节点 | Joint node | 后浇带止水带与附加层节点 | 场景 `NODE_JOINT` |
| 穿墙套管节点 | Pipe penetration node | 套管+管道+翼环的穿墙防水节点 | 场景 `NODE_PIPE` |
| 基坑 | Excavation pit | 为施工地下室开挖的地面以下空间 | `soil_excavation`，`pit` 参数 |
| 坑底标高 | Pit bottom level | 基坑底面标高，教学 −7200 | `pit.bottom` |
| 开挖关系 | Excavates | 开挖土体与土层/基坑的关联 | 关系 `excavates` |
| 肥槽 | Working gap / Backfill trench | 基坑边坡与地下室外墙间的环形工作空隙，宽 800 | `pit` 与 `basement` 轮廓之差 |
| 地下水位 | Groundwater table | 地下水自由水面，教学 −2000 | `groundwater` / ID `GW_PLANE`，`group=water` |
| 土层分层 | Soil stratification | 不同土在竖向的层序与厚度 | `soil_layer` / ID `SOIL_<key>`，五层 |
| 土层键 | Layer key | 按 z 返回土层标识 | `layerKeyAt(z)`；fill/bearing_clay/soft_clay/bearing_sand/weathered_rock |
| 回填 | Backfill | 肥槽内填筑，5 层×1000 | `backfill` / ID `BACKFILL_<n>`(n=1..5) |
| 回填关系 | Backfills | 回填与防水层/土体的填筑关系 | 关系 `backfills` |
| 分层回填 | Layered backfill | 从下到上逐层回填的状态 | 场景 `BACKFILL_DURING`，`scaleY` 增长 |
| 顶板覆土 | Top soil | 顶板上回填的覆土，厚 500 | `top_soil` / ID `TOP_SOIL` |
| 地面恢复 | Ground restoration | 回填后恢复到室外地坪 0 | `restored_ground` / ID `GROUND_RESTORE` |
| 施工阶段 | Construction stage | 十个教学阶段 S00…S09 | `stages` + `timeline` |
| 状态机 | State machine | 按阶段给出构件状态 | `simulation18.stateAt(stageId, scenario)` |
| 构件状态 | Component state | 显隐/竖向缩放/偏移/透明度 | `Map<id,{visible,scaleY,offset_mm,opacity}>` |
| 场景键 | Scenario key | 十类固定观察视角 | `FULL/SECTION/WP_A/WP_B/NODE_*/BACKFILL_*` |
| 剖切 | Section cut | 沿竖向展示层次的观察方式 | 场景 `SECTION` + `ARCH18.setCut` |
| 几何哈希 | Geometry hash | 覆盖全部构件 bbox 的 8 位摘要 | `hashGeometryOf(model)` → `model.hash` |
| 全量哈希 | Full hash | 含关系/空间/土层/时间轴/attrs 的 8 位摘要 | `hashFullOf(model)` → `model.hashFull`，schema `arch18-full-v1` |
| 教学假设 | Teaching assumption | 仅用于示意、不可当勘察/设计数据的参数或标记 | `attrs.teaching_assumption=true` |
| 仅视觉 | Visual only | 仅表达外观、不承载工程含义的标记 | 土层 `attrs.visual_only=true` |
| 真实性等级 | Authenticity grade | 本库统一证据标签，本阶段上限 STRUCTURE_VALIDATED | `meta.grading_ceiling` |
| 负向测试 | Negative test | 主动注入错误并断言检查能检出 | 测试脚本 `NEG-*` 用例 |

> 说明：表中"本阶段模型对应"用于文档与代码交叉核对；凡涉及水压力、抗浮、土压力、承载力、防水等级规范符合性、支护稳定、沉降的术语，均为概念学习或教学假设，**未做工程验证**，相关规范（GB 50108-2008、GB 50208-2011、GB 50010-2010（2015 年版）、GB 50007-2011、JGJ 120-2012）**仅概念核对，未做条文符合性验证**。
