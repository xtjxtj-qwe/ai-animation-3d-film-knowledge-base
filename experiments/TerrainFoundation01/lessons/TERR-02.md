# TERR-02 课程导读 · 地貌学基础与地貌分类

> Stage 26 · 分支 `learning/terrain-foundation-01` · 状态：独立审核通过，正式归档完成（2026-12-17）  
> 完整知识：[../knowledge/TERR-02_地貌分类与参数化模型.md](../knowledge/TERR-02_地貌分类与参数化模型.md)  
> 对应模块：`src/core/landforms.js`、`config/terrain_params.js`（landforms）、`assets/terrain_meshes.json`、`data/landforms_metrics.json`、`drawings/TERR-02_landform_profiles.svg`  
> 自动化测试：`tests/test_terrain02.mjs` → `validation/terrain02_tests.json`（10/10 PASS）

## 1. 学习目标

- 理解地貌学基础概念：内营力/外营力、构造运动、风化/侵蚀/搬运/沉积、地貌时间与演化；
- 区分山地、丘陵、平原、高原、盆地、河谷、峡谷、喀斯特、冰川谷，以及风成/海岸地貌概念；
- 理解地貌形态与地质构造关系、地貌识别与三维表现特征；
- 能把地貌类型转成可检查的参数化形态特征，并说明模型边界（非成因/演化模拟）。

## 2. 必须学习的知识（自查点）

- [ ] 内营力（构造抬升/沉降/岩浆/变质）与外营力（风化/流水/冰川/风/波浪/生物）；
- [ ] 风化、侵蚀、搬运、沉积的定义与区别；
- [ ] 山地、平原、丘陵、高原、盆地的形态差异；
- [ ] 河流地貌（V 形谷/河漫滩/谷坡）与冰川地貌（U 形谷、过深槽）；
- [ ] 风成地貌（沙丘/雅丹）与海岸地貌（海滩/海蚀崖）概念（本阶段未建模）；
- [ ] 喀斯特地貌形成（可溶岩溶蚀、崩塌、残积峰林/峰丛）；
- [ ] 地貌形态与地质构造（水平岩层方山/桌状高原、断层崖、可溶岩基面等）；
- [ ] 地貌时间/演化阶段（幼年/壮年/老年）；
- [ ] 三维建模关键形态控制参数；
- [ ] 易混淆概念：峡谷 vs 河谷、冰川谷 vs 河谷、喀斯特峰林 vs 丘陵、高原 vs 山地、盆地 vs 谷地。

## 3. 必须完成的实践

| 实践 | 操作 | 验收证据 |
|---|---|---|
| A 自然地貌分类体系 | 阅读 `config/terrain_params.js` landforms 与知识文档分类表 | 9 类定义含 zh/en/mechanism/section/color/params；CLS-01/02 |
| B ≥8 种代表性地貌教学模型 | 运行 `node scripts/export_terrain_assets.mjs`，打开 `assets/terrain_meshes.json` | 9 类：山地、丘陵、平原、高原、盆地、河谷、峡谷、喀斯特峰林、冰川谷；每类 1089v/2048t |
| C 每类形态特征说明 | 阅读 `drawings/TERR-02_landform_profiles.svg` 与知识文档 §4/§5 | 9/9 `validateLandform` feature_pass=true |
| D 地貌剖面/结构示意图 | 运行 `node scripts/generate_drawings.mjs` | `drawings/TERR-02_landform_profiles.svg`；资产中 `profile_center_row/col` 各 33 点 |
| E 三维建模关键形态参数 | 阅读知识文档 §6 与 `config/terrain_params.js` | 参数调整后重跑导出与测试不破坏规则 |
| F 地貌类型与后续课程关联索引 | 阅读知识文档 §9 与 `TERRAIN_TOTAL_INDEX.md` | 文档包含 TERR-01/TERR-03 与后续方向映射 |

## 4. 关键形态检查表（FEATURE_RULES 摘要）

| 地貌 | 检查要点 |
|---|---|
| mountain | relief≥400 m，mean_slope≥12°，steep_fraction≥0.15，peaks≥2 |
| hills | 60≤relief≤420 m，2°≤mean_slope≤15°，steep_fraction<0.05 |
| plain | relief≤60 m，mean_slope≤3°，flat_fraction≥0.8 |
| plateau | high_fraction≥0.25，steep_fraction≥0.05，edge_mean−center<−100 m |
| basin | center−mean<−60 m，edge−center≥150 m，relief≥300 m |
| river_valley | edge−center≥120 m，0.15≤floor_frac≤0.75，relief≥200 m |
| canyon | floor_frac≤0.35，steep_fraction≥0.12，relief≥250 m，edge_mean−min≥250 m |
| karst_peak_forest | peaks≥7，base_flat≥0.35，steep≥0.10，relief≥250 m，max_slope≥45° |
| glacier_valley | low_floor_flat≥0.20，floor_frac≥0.35，edge−center≥120 m，relief≥200 m |

说明：这些是**教学形态侧写规则**，用于确保模型体现关键形态差异，不是官方分类标准。

## 5. 逐步练习

1. **不依赖随机噪声**：说明为什么 9 个模型都是确定性参数函数；试改 `hills` 的 `amp1_m` 或 `peak` 参数，观察哪项指标先变化。
2. **易混对比**：在 Three.js 页面分别选 `river_valley`、`canyon`、`glacier_valley`，比较谷底宽度与谷壁陡度，并对照指标 `center_row_floor_fraction`。
3. **高原 vs 山地**：比较 `high_fraction`、`mean_slope` 与剖面形状。
4. **盆地 vs 盆地状谷地**：确认盆地是四周高、中心低（`center_mean_minus_mean_m< -60`，`edge_mean_minus_center≥150`）。
5. **剖面提取**：从资产里取出任意地貌 `profile_center_row`，画出/观察其形状与 `section` 描述是否一致。
6. **失败案例复盘**：理解初版喀斯特规则过严如何导致 0/9 通过，以及如何在不降低形态真实要求的前提下调整规则。

## 6. 常见错误

- 用随机噪声山包冒充不同地貌；
- 只加深谷底但不检查窄深比与周边高差（峡谷≠河谷）；
- 冰川谷做成窄 V 形（应为宽平底 + 陡壁）；
- 把参数化形态模型说成真实地质/地貌演化模拟；
- 指标与模型资产 id 不对应；
- 陡峰处忽略法线不连续问题。

## 7. 交付与边界

- 输出：完整知识文档、分类表、9 个地貌模型、剖面图、形成机制说明、建模参数说明、自动化检查、失败案例与 GAP（GAP-182/185/190）。
- 真实性：**GEOMETRY_VALIDATED**（参数化教学模型）。模型只表达某类地貌的形态特征，**不能证明**真实成因/演化、分类学完备性、地质构造或测绘精度。