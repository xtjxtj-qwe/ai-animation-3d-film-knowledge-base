# ARCH-18-05 施工缝、后浇带与穿墙节点

> 所属阶段：ARCH-18 地下结构、防水与回填 · 课程模块 05 / 08
> 真实性等级：**GEOMETRY_VALIDATED / STRUCTURE_VALIDATED**（节点为教学构造，非施工图）
> 节点场景：`NODE_WALL_SLAB` / `NODE_JOINT` / `NODE_PIPE`（契约 §4、§10）。

## 学习目标
1. 区分施工缝、后浇带、变形缝三种"缝"的成因与作用，并说明本模型用哪些构件表达、哪些仅概念占位。
2. 掌握止水钢板、止水带、套管、止水翼环的功能与埋设位置，能按规范 ID 找到它们。
3. 能用**构件层次 + 空间位置**（不是文字标签）描述三个节点：墙底交接、施工缝/后浇带、穿墙套管。
4. 说清各节点与防水体系的关系：节点是防水连续性的薄弱环节，必须靠附加层与止水构件补强。
5. 明确节点为教学构造示意，不做止水材料、焊接/粘结质量、水压验算，也不替代施工图。

## 关键概念
- **施工缝**：混凝土浇筑因间歇形成的接缝，`type=joint_construction`（`joint_construction`）；因先浇后浇产生，需凿毛、清理并做止水。
- **后浇带**：为释放收缩/沉降而留设、后期再浇筑的带状缝，`type=joint_post_pour`，规范 ID `NODE_JOINT_STRIP`。
- **变形缝**：为适应不均匀沉降/温度变形而设的缝；本模型**未单独建变形缝构件**，以止水带 `NODE_JOINT_BAND` 与后浇带语义作概念表达，不自造 type（见"尚未解决的问题"）。
- **止水钢板**：`waterstop_plate`，规范 ID `NODE_WS_PLATE`，埋在墙底/施工缝截面中部，钢板宽向两侧各埋一半，阻断渗水路径。
- **止水带**：`waterstop_band`，规范 ID `NODE_JOINT_BAND`，埋入后浇带/变形缝接缝中部，常用橡胶/塑料，靠弹性适应变形。
- **套管**：`sleeve`，规范 ID `NODE_PIPE_SLEEVE`，预埋在墙上、供管道穿墙的管状构件。
- **管道**：`pipe`，规范 ID `NODE_PIPE_BODY`，穿越套管与墙体的管线本体。
- **止水翼环**：`wp_extra` 类型的附加止水构件，规范 ID `NODE_PIPE_RING`，焊在套管外壁中部，增大渗径。
- **附加层**：`wp_extra`，规范 ID `NODE_WS_EXTRA`，阴阳角/施工缝处增设的防水层加强层。

## 真实构造逻辑
1. **节点一：墙底交接（`NODE_WALL_SLAB`）**
   - 空间位置：外墙 `WALL_EXT_<N>` 底面与底板 `SLAB_BASE` 顶面交接处，标高约 −5200，沿墙长方向成一条水平缝。
   - 构件层次（由结构到外）：底板结构 `SLAB_BASE` → 底板防水层 `WP_A_MEM_SLAB`/`WP_B_COAT_SLAB` 在墙根向上转折 → 阴角附加层 `NODE_WS_EXTRA`（`wp_extra`，`layer_index` 大于防水层）→ 外贴防水层继续上翻为 `WP_A_MEM_WALL`/`WP_B_COAT_WALL` → 保护层 → 肥槽回填。
   - 止水钢板 `NODE_WS_PLATE`（`waterstop_plate`）**竖向埋设**在缝截面中部：下半埋入底板混凝土、上半埋入墙身，板宽约 300（教学），与缝两侧各埋约一半；它不参加结构传力，不是受力构件。
   - 防水连续性：底板防水与侧墙防水在此转折搭接，`wp_continuous` 端点落在本节点；附加层覆盖阴角圆弧范围。
   - **阶段语义**：底板 `SLAB_BASE` 与止水钢板 `NODE_WS_PLATE` 在 S04 随底板结构形成，外墙 `WALL_EXT_<N>` 在 S05 形成，S04/S05 完成后它们都是**已完成的结构构件**；S07 才出现侧墙防水 `WP_A_MEM_WALL`/`WP_B_COAT_WALL`（或找平层）与阴阳角附加层 `NODE_WS_EXTRA`（`wp_extra`），属于**后续防水处理**。讲解与字幕不得把止水钢板说成“随进度出现”。
2. **节点二：施工缝 / 后浇带（`NODE_JOINT`）**
   - 空间位置：后浇带 `NODE_JOINT_STRIP`（`joint_post_pour`）为一条穿越底板/外墙/顶板的竖向带状缝（教学宽度取 800~1000）；施工缝 `joint_construction` 为局部水平/竖向间歇缝。
   - 构件层次：缝两侧为结构混凝土（`SLAB_BASE`/`WALL_EXT`/`SLAB_ROOF`）→ 缝中部埋设止水带 `NODE_JOINT_BAND`（`waterstop_band`），沿缝通长布置 → 缝口外侧（迎水面）贴防水附加层 `wp_extra` → 外侧防水层/保护层接续。
   - 止水带位置：埋在板/墙厚度中部，带体宽度方向横跨缝两侧、中心对准缝；关系 `joint_at` 指向被切分的结构构件。
   - 防水逻辑：后浇带是结构"后补"的缺口，最容易渗漏，必须靠止水带 + 外侧附加层 + 后期浇筑密实共同成立；仅做其中一项不算完成。
   - **阶段语义**：本场景中的墙体 `WALL_EXT_1`/`WALL_EXT_2` 在 S05 形成，属于**已完成结构**；后浇带 `NODE_JOINT_STRIP` 与止水带 `NODE_JOINT_BAND` 在 S07 作为节点构造构件出现（随 S07 进度长出）。本模型**没有表达后浇带混凝土浇筑全过程**（无凿毛、清理、支模、浇筑、养护、拆模等工序），只表达构造关系与空间位置，字幕和课程不得暗示已经完整模拟施工工艺。
3. **节点三：穿墙套管（`NODE_PIPE`）**
   - 空间位置：套管 `NODE_PIPE_SLEEVE`（`sleeve`）预埋穿越外墙 `WALL_EXT_<N>`，轴线水平；管道 `NODE_PIPE_BODY`（`pipe`）从套管内穿过墙体内外侧。
   - 构件层次（沿管轴由内到外）：室内管道 → 套管内间隙（填料密封，概念）→ 墙体 `WALL_EXT` → 套管外壁中部止水翼环 `NODE_PIPE_RING`（`wp_extra`）→ 墙外侧防水层收头于管根 → 保护层 → 回填。
   - 止水翼环位置：焊接在套管外壁**墙体厚度中段**，环形板垂直于管轴，与套管满焊；它增大渗水路径长度，不替代防水节点密封。
   - 关系：`pierces`（管道穿墙/穿套管）、`sleeved_by`（管道被套管套）、`wp_covers`/`wp_continuous`（防水层在管根收头并与外墙防水连续）。
   - **阶段语义**：墙体 `WALL_EXT_<N>` 与套管 `NODE_PIPE_SLEEVE`、管道 `NODE_PIPE_BODY`、止水翼环 `NODE_PIPE_RING` 在 S05 已安装完成，属于**已完成结构/安装构件**；S07 主要表现大面防水 `NODE_PIPE_WP_WALL`（先，约进度 0.15~0.7）、管根附加防水与收头 `NODE_PIPE_WP_ROOT_W/E/S/N`（后，约进度 0.62~1）。讲解与字幕必须区分结构安装与后续防水施工，不得把套管/翼环说成随防水进度出现。

### 三节点构件清单（按规范 ID 查询，契约 §10）

| 节点场景 | 规范 ID | `type` | `group` | 几何形态 | `layer_index` | 教学意图 |
|---|---|---|---|---|---|---|
| `NODE_WALL_SLAB` | `NODE_WS_EXTRA` | `wp_extra` | `node` | 阴角附加层薄片 | 大于相邻防水层 | 阴阳角补强 |
| `NODE_WALL_SLAB` | `NODE_WS_PLATE` | `waterstop_plate` | `node` | 竖向钢板，两侧各半 | — | 墙底施工缝止水 |
| `NODE_JOINT` | `NODE_JOINT_STRIP` | `joint_post_pour` | `node` | 贯穿板/墙的带状缝 | — | 后浇带缺口 |
| `NODE_JOINT` | `NODE_JOINT_BAND` | `waterstop_band` | `node` | 沿缝通长薄带 | — | 缝中止水/适应变形 |
| `NODE_PIPE` | `NODE_PIPE_SLEEVE` | `sleeve` | `node` | 中空短管 | — | 穿墙预埋套管 |
| `NODE_PIPE` | `NODE_PIPE_BODY` | `pipe` | `node` | 管状实体 | — | 穿越管线本体 |
| `NODE_PIPE` | `NODE_PIPE_RING` | `wp_extra` | `node` | 环形薄板，垂直管轴 | 按防水层次 | 套管外壁止水翼环 |

> 节点场景按契约 §10 **只保留该节点构件与少量邻近结构参照**（如墙底节点带 `SLAB_BASE` / `WALL_EXT` / 底板防水局部），便于局部放大剖切。

### 空间位置推演详表（几何对位，教学假设）

| 节点 | 控制标高 / 轴线 | 构件相对位置 | 几何判据 | 常见错位 |
|---|---|---|---|---|
| 墙底交接 | z ≈ −5200（墙底=底板顶） | 止水钢板竖跨缝：下半在 `SLAB_BASE`、上半在 `WALL_EXT` | 钢板中心 z ≈ −5200，板宽约 300，两侧各半 | 钢板横放、全埋一侧 |
| 后浇带 | 贯穿 −600..−6000（顶板至底板） | `NODE_JOINT_STRIP` 为竖向带（教学宽 800~1000），止水带居板/墙厚中部 | 带中心对准缝、沿缝通长 | 只画缝不设止水带 |
| 穿墙套管 | 外墙厚度中段（墙厚 350） | 套管轴线水平穿 `WALL_EXT`；翼环在套管外壁墙体中段、垂直管轴 | 管道在套管内、与墙同心 | 管道直接穿墙无套管 |

### 节点层次序列（剖面示意，非施工图）

```
墙底交接 NODE_WALL_SLAB（自底板向上）：
  SLAB_BASE（结构）
    └─ 底板防水 WP_A_MEM_SLAB / WP_B_COAT_SLAB
         └─ 阴角附加层 NODE_WS_EXTRA（layer_index 更大）
              └─ 侧墙防水 WP_A_MEM_WALL / WP_B_COAT_WALL（上翻）
                   └─ 保护层 → 肥槽回填
  止水钢板 NODE_WS_PLATE 竖埋于 SLAB_BASE/WALL_EXT 缝中（非层次序列成员）

后浇带 NODE_JOINT（横穿结构）：
  结构混凝土 ── 止水带 NODE_JOINT_BAND（缝中、沿缝通长）── 结构混凝土
  迎水面外侧加 wp_extra 附加层 ── 大面防水接续

穿墙套管 NODE_PIPE（沿管轴由内到外）：
  室内管道 → 套管内填料(概念) → WALL_EXT → 翼环 NODE_PIPE_RING
            → 墙外防水收头 → 保护层 → 回填
```

### 节点关系端点表

| 关系 kind | 起点 | 终点 | 表达含义 |
|---|---|---|---|
| `joint_at` | `NODE_JOINT_BAND` / `NODE_JOINT_STRIP` | 被切分的 `SLAB_BASE`/`WALL_EXT`/`SLAB_ROOF` | 节点定位到结构 |
| `pierces` | `NODE_PIPE_BODY` | `WALL_EXT_<N>` / `NODE_PIPE_SLEEVE` | 管道穿墙/穿套管 |
| `sleeved_by` | `NODE_PIPE_BODY` | `NODE_PIPE_SLEEVE` | 管道被套管套 |
| `wp_covers` | `NODE_WS_EXTRA` | 墙底阴角结构 | 附加层覆盖阴角 |
| `wp_continuous` | 底板防水构件 | 侧墙防水构件 / `NODE_WS_EXTRA` | 防水连续到节点 |

### 变形缝的处理说明（不自造类型）
- 契约 type 白名单无 `deformation_joint`；本阶段以 `waterstop_band` + 后浇带语义作概念占位，并在 `attrs` 标注"变形缝概念表达"。
- 变形缝与后浇带在止水带选型与缝宽适应上不同，本模型未区分（GAP-142）；若需新增构件类型，须经主 Agent 接口评审，不自行改名。
- 节点构件 `attrs` 必含 `teaching_assumption` / `teaching_only` 与 `layer_index`（防水/节点要求），不写"施工验收合格"标记。

## 三维建模方法
- 三个节点分别用 `NODE_WALL_SLAB` / `NODE_JOINT` / `NODE_PIPE` 场景生成，场景内**只保留该节点构件与少量邻近结构参照**（契约 §10），便于局部放大剖切。
- 节点构件用独立 bbox + `type/group=node` + `system`（节点归属 `joint` 或按邻近体系）+ `layer_index` 表达；止水钢板/带、套管/管道/翼环各有唯一规范 ID，按 ID 查询。
- 止水钢板竖向薄板 bbox、止水带沿缝通长薄带 bbox、套管为中空短管 bbox、止水翼环为环形薄板 bbox——用几何形状而非文字标签表达构造。
- 关系写入 `joint_at`（节点定位到结构）、`pierces` / `sleeved_by`（穿墙关系）、`wp_continuous`（防水连续到节点），供连续性检查追踪。
- 节点与 WP_A/WP_B 体系解耦：节点附加层 `wp_extra` 的 `layer_index` 体系无关，可在两种防水体系下复用；节点场景默认展示一种体系的邻近防水作为参照。
- 所有节点构件 `attrs` 含 `teaching_assumption` 或 `teaching_only`、`layer_index`（防水/节点构件要求）；不写入任何"施工验收合格"标记。

## 常见错误
1. 用文字标签（如"此处止水"）代替真实构件 bbox，节点无几何——违反"不能用文字标签代替构造"。
2. 止水钢板横放而非竖向埋在缝中，或未在缝两侧各埋一半，失去阻水意义。
3. 后浇带只画缝、不设止水带与外侧附加层，宣称"节点完成"。
4. 穿墙管道直接穿墙、无套管与止水翼环，防水层在管根断开。
5. 把止水钢板/止水翼环计入结构传力链（`support`），混淆节点与结构语义。
6. 把变形缝当成已有独立构件、自造 `deformation_joint` 类型——契约无此 type，应明确为概念占位。
7. 节点只有单个 `NODE_*` 场景能看，`FULL` 中缺失，导致防水连续性无法在全景核对。

## 验证方法
- **N1 节点齐全**：`NODE_WALL_SLAB` 含 `NODE_WS_EXTRA` + `NODE_WS_PLATE` + 邻近底板/墙防水；`NODE_JOINT` 含 `NODE_JOINT_STRIP` + `NODE_JOINT_BAND`；`NODE_PIPE` 含套管/管道/翼环三构件。
- **N2 类型/归属**：止水钢板 `type=waterstop_plate`、止水带 `type=waterstop_band`、套管 `sleeve`、管道 `pipe`、翼环/附加层 `wp_extra`，均在白名单，`group=node`。
- **N3 空间位置**：墙底节点 z≈−5200 且钢板竖跨缝两侧；后浇带止水带在板/墙厚中部、沿缝通长；翼环在墙体厚度中段、垂直管轴。
- **N4 关系完整**：`joint_at` / `pierces` / `sleeved_by` / `wp_continuous` 端点有效，防水连续可追到节点附加层。
- **N5 非标签化**：每个节点构件有非空 bbox 与体积，非仅文本；节点场景只含少量邻近参照（构件数受控）。
- **N6 真实性**：节点构件带 `teaching_assumption`/`teaching_only` 与 `layer_index`，无越级声明。

### 规范核对与真实性声明（本阶段口径）

| 规范 | 名称 | 本阶段用途 | 符合性验证 |
|---|---|---|---|
| GB 50108-2008 | 地下工程防水技术规范 | 细部构造/止水概念核对 | 仅概念核对，未做条文符合性验证 |
| GB 50208-2011 | 地下防水工程质量验收规范 | 节点质量验收概念核对 | 仅概念核对，未做条文符合性验证 |

- 上限 **STRUCTURE_VALIDATED**；止水钢板/带规格、焊接与密封质量、水压下止水路径均未验算。
- 节点几何示意 ≠ 施工图，不得输出"节点满足规范 / 验收合格"结论。

### 与相邻课程的衔接
- ← 课程 02：墙底施工缝由墙—板 `adjacent` 接触关系定位，止水钢板不计入 `support`。
- ← 课程 04：节点是防水连续性 `wp_continuous` 的断点风险处，靠 `wp_extra` 补强。
- → 课程 06：外墙防水在穿墙套管处收头，肥槽回填从保护层外侧填筑。
- → 课程 07：`NODE_WS_PLATE` 随 S04 底板结构形成、`NODE_PIPE_SLEEVE/BODY/RING` 随 S05 外墙安装完成；`NODE_JOINT_STRIP`/`NODE_JOINT_BAND` 与 `NODE_WS_EXTRA`、管根防水在 S07 作为节点构造/防水构件出现（不模拟后期浇筑工艺）。

### 节点落地检查清单（逐项核对）
- [ ] 三节点场景 ID 齐全：`NODE_WS_*` / `NODE_JOINT_*` / `NODE_PIPE_*`
- [ ] 止水钢板/带、套管/管道/翼环 `type` 合法、`group=node`、带教学标记
- [ ] 止水钢板竖跨缝两侧各半；止水带居板/墙厚中部、沿缝通长；翼环在墙厚中段垂直管轴
- [ ] `joint_at`/`pierces`/`sleeved_by`/`wp_continuous` 端点有效
- [ ] 每个节点构件有非空 bbox 与体积（非文字标签），场景只含少量邻近参照
- [ ] 变形缝明确为概念占位、不自造 `deformation_joint` 类型

## 可复用资产
- 三个节点 ID 组（`NODE_WS_*` / `NODE_JOINT_*` / `NODE_PIPE_*`）：课程 08 程序化建模与测试按 ID 查询的统一入口。
- 关系族 `joint_at` / `pierces` / `sleeved_by` / `wp_continuous`：与课程 04 防水连续性共用。
- `wp_extra` 附加层类型：可同时服务阴阳角附加层与管根/后浇带收头，避免新增 type。
- 节点场景"只保留邻近参照"范式：沿用 ARCH-17 局部放大剖切的组织方式。

## 尚未解决的问题
- **节点非施工图**：止水钢板/带规格、焊缝质量、变形缝 adaptation 均未做工程验算；GB 50108-2008、GB 50208-2011 相关细部**仅概念核对，未做条文符合性验证**。
- **变形缝未独立建模**：无 `deformation_joint` type，以止水带 + 后浇带概念表达，需后续评估是否新增构件。
- **密封材料未指定**：套管填料、遇水膨胀止水条、密封胶等未做材料取值与耐久性校核。
- **水压未校核**：节点抗渗路径在水头 −2000 以下是否足够未计算（GAP 待补）。
- **施工顺序关联**：节点构件按所属阶段出现（`NODE_WS_PLATE` S04、`NODE_PIPE_SLEEVE/BODY/RING` S05、其余节点构件与节点防水 S07），但未细化到每道真实工序；后浇带混凝土浇筑全过程未建模（仅构造关系表达，见 GAP-134、GAP-136）。

## ARCH-18-FIX-01 修正说明
- **穿墙管道方向修正**：`NODE_PIPE_BODY` 与 `NODE_PIPE_SLEEVE` 改为沿 Y 轴穿过墙厚，`NODE_PIPE_RING` 为垂直于管轴的翼环薄板；不再用竖向管线冒充穿墙管。
- **补齐大面防水与管根收头**：新增 `NODE_PIPE_WP_WALL`（穿墙处大面防水，`wp_covers` 覆盖 `WALL_EXT_1`）及 `NODE_PIPE_WP_ROOT_W/E/S/N` 四个管根附加防水/收头构件（`wp_extra`，`layer_index=4`）；`wp_continuous` 只连接 `NODE_PIPE_WP_WALL` 与四个管根附加层。
- **拆分止水与防水连续**：`NODE_PIPE_RING → NODE_PIPE_SLEEVE` 使用 `waterstops` 关系，表示钢止水构造；禁止把翼环/套管几何相邻写成 `wp_continuous`。检查 WP14/NT09 专门拦截这种误用，负向用例 NEG-17/18 验证。
- **边界**：管根附加层为矩形分层示意，未表达圆弧过渡、密封膏/止水条/焊接工艺与材料性能（GAP-146/147）；节点仍非施工图。

## ARCH-18-FIX-02 修正说明
- **节点特写字幕与阶段语义**：节点特写镜头（视频 330~360 帧 / CH-F）统一为 S07 场景，字幕明确区分“已完成结构/已安装构件”与“S07 后续防水处理”：
  - `NODE_WALL_SLAB`：底板、外墙与止水钢板为已完成结构；S07 依次出现侧墙防水与阴阳角附加层。
  - `NODE_JOINT`：墙体为已完成结构；S07 出现后浇带与止水带构件（仅表达构造关系，不模拟后期浇筑工艺）。
  - `NODE_PIPE`：墙体、套管、管道与止水翼环已安装完成；S07 表现大面防水、管根附加层与收头。
- **状态机核对**：S04 可见 `SLAB_BASE`、`WP_A_MEM_SLAB`、`NODE_WS_PLATE`；S05 增加 `WALL_EXT_1` 及 `NODE_PIPE_SLEEVE/BODY/RING`；S07 增加 `WP_A_MEM_WALL_1`、`NODE_WS_EXTRA`（0.4~0.8 窗口，晚于侧墙防水 0.1~0.6）、`NODE_JOINT_STRIP/BAND`、`NODE_PIPE_WP_WALL`（0.15~0.7）与 `NODE_PIPE_WP_ROOT_*`（0.62~1）。模型几何、参数、真实性等级与既有测试标准均未改变。
