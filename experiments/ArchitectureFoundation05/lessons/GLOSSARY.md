# ARCH-17 术语表（地基与基础工程）

> 口径说明：以下为学习与三维建模使用的概念性释义，不是规范条文的逐字引用；参数值如出现均为教学假设。

| 术语 | 英文/别名 | 概念释义 | 本阶段模型对应 |
|---|---|---|---|
| 地基 | Subgrade / Ground | 承受建筑物全部荷载的土层或岩层，是岩土介质而非建筑构件 | `soil_layer` 构件组（geology） |
| 基础 | Foundation | 建筑结构最下部、把上部结构荷载传递给地基的扩大承重构件 | `foundation_isolated_step` / `foundation_strip` / `foundation_combined` / `foundation_raft` / `box_*` / `pile_cap` |
| 上部结构 | Superstructure | 地面以上（或基础顶面以上）的墙、柱、梁、板等结构 | 场景 A/B/C/D 的柱/梁/板/墙 |
| 基础埋置深度 D | Embedment depth | 室外地坪至基础底面的垂直距离 | 场景 A 独立基础底 -1500（D=1.5m，假设） |
| 持力层 | Bearing stratum | 直接支承基础底面、受力较大的土层 | `bearing_clay`、`bearing_sand`、`weathered_rock` |
| 软弱下卧层 | Soft underlying stratum | 位于持力层以下、承载力较低的土层 | `soft_clay`（-3200 ~ -7000） |
| 基础底面 | Base of footing | 基础与垫层/地基接触的下表面 | 各基础/垫层 bbox 底面接触检查 |
| 基底压力 | Contact pressure | 基础底面传给地基的单位面积压力（本阶段未计算） | 无（未验证项） |
| 独立基础 | Isolated footing | 一根柱下单独设置的基础，可台阶式或锥形 | 场景 A 12 个；TYPES 第 1 站 |
| 条形基础 | Strip footing | 沿墙体长度连续布置的基础 | TYPES 第 2 站，长 6500 |
| 联合基础 | Combined footing | 一块底板同时承托两根或多根柱的基础 | TYPES 第 3 站，双柱共用底板 |
| 筏板基础 | Raft / Mat foundation | 覆盖建筑平面的大面积厚板基础 | 场景 B 26000×17000×800 |
| 箱形基础 | Box foundation | 底板+顶板+墙围成中空箱体的基础 | TYPES 第 5 站，空腔空间 |
| 基础梁 | Tie beam / Grade beam | 连接相邻基础、增强整体性的梁 | 场景 A 17 根，连接独立基础上阶 |
| 混凝土垫层 | Lean concrete blinding | 基础底部低强度混凝土找平层，便于施工与保护地基 | 100mm 厚，每边外伸 100mm |
| 混凝土保护层 | Concrete cover | 钢筋外表面至混凝土表面的最小距离 | `cover_mm=40`（教学假设） |
| 柱插筋 | Column starter bars / dowels | 从基础伸入上部柱的预留钢筋，保证柱与基础连接 | `column_dowel` 构件与关系 |
| 锚固长度 | Anchorage length | 钢筋伸入混凝土以保证粘结传力的长度（未校核） | 仅示意弯折与入柱 600mm |
| 模板 | Formwork | 浇筑混凝土时成型与支承的临时结构 | `formwork` 构件，四侧、间隙 30mm |
| 基础回填 | Backfill | 基础施工完成后对基坑空隙的填筑 | `soil_backfill` 四段环形，动画从底增长 |
| 基坑 | Excavation pit | 为施工基础在地面以下开挖的空间 | 场景 A/B/C/D 配置的 `excavation` |
| 验槽 | Inspection of pit bottom | 基坑开挖后对槽底土质、标高、尺寸的检查验收环节 | 施工阶段 `inspection`（流程占位） |
| 桩基础 | Pile foundation | 由承台和桩组成、把荷载传至深层土/岩的基础 | 场景 C 16 桩 / 4 承台 |
| 预制桩 | Precast pile | 预制后沉入土中的桩（锤击/静压等） | `pileTypes.precast`；TYPES 可对比 |
| 灌注桩 | Cast-in-place pile | 现场成孔后浇筑混凝土形成的桩 | 场景 C 默认 `cast_in_place` |
| 单桩 | Single pile | 一根桩独立承载的桩基础形式（概念） | 配置/桩型概念，检查区分单桩/群桩 |
| 群桩 | Pile group | 多根桩通过承台协同工作的桩群 | 场景 C 4 桩/承台 ×4 |
| 桩承台 | Pile cap | 连接桩顶与柱/墙、把荷载分配给群桩的厚块 | `pile_cap` 3400×3400×1000 |
| 桩径 d | Pile diameter | 桩身直径 | 500mm |
| 桩长 L | Pile length | 桩顶至桩底的长度 | 16000mm（顶 -1900 / 底 -17900） |
| 桩距 | Pile spacing | 相邻桩中心距 | 1800mm = 3.6d（≥3d 检查） |
| 桩顶嵌入承台 | Pile embedment | 桩顶伸入承台的高度 | 100mm（检查下限 50mm） |
| 地下水位 | Groundwater table | 地下水的自由水面标高 | -2000mm（教学假设） |
| 土层分层 | Soil stratification | 不同土层在竖向的层序与厚度 | 5 层（fill/bearing_clay/soft_clay/bearing_sand/weathered_rock） |
| 视觉假设参数 | Visual assumption | 仅用于示意表达、不可当勘察/设计数据的参数 | 土层颜色/厚度、水位、所有尺寸与工期 |
| 真实性等级 | Authenticity grade | 本库统一的证据等级标签 | 本阶段：STRUCTURE_VALIDATED（未达 PHYSICS/ENGINEERING） |
| 几何哈希 / 全量哈希 | Geometry / Full hash | 构件几何摘要 / 含关系、土层、空间、时间轴的全量摘要 | `hash` / `hashFull`（schema `arch17-full-v1`） |
| 负向测试 | Negative test | 主动注入错误并断言检查能够检出的测试 | 38 项 `NEG-01～NEG-38` |