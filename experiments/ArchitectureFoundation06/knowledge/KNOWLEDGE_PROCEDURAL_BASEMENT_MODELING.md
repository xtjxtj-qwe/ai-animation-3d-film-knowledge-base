# 领域知识：地下结构程序化建模方法（可复用正式条目）

> 来源：ARCH-18 课程 08 学习、综合参数化场景与哈希/复现验证（分支 `learning/architecture-foundation-06`）
> 状态：开发完成 / 待正式审核 · 真实性等级：**GEOMETRY_VALIDATED / STRUCTURE_VALIDATED**
> 本条目为长期可复用知识；验证针对几何/结构/程序化一致性，非工程计算或规范符合性。

## 学习目标
1. 用唯一参数源 `config/basement.js` 程序化生成十类场景，理解参数—构件—关系—哈希的链路。
2. 掌握层数（1~2）、尺寸、埋深、防水厚度、回填层数等参数化维度及其联动效果。
3. 掌握显隐/防水连续性查看/阶段切换/回填前中后/多视角/剖切分层的数据接口。
4. 理解稳定哈希（几何哈希 + 全量哈希）的确定性与敏感性，并据此设计负向测试。
5. 掌握复现验证链（Node 结构检查 + 负向 + 哈希 + 浏览器 + Blender + 视频）并守住真实性上限。

## 关键概念
1. **参数源**：`config/basement.js`（IIFE `ARCHKB.basementParams`，Node `module.exports`）；顶层 `meta/site/soil/basement/waterproof/nodes/pit/backfill/stages/timeline/assumptions`；`meta.schema='arch18-full-v1'`、`meta.grading_ceiling='STRUCTURE_VALIDATED'`。
2. **核心 API**：`build({scenario})`、`validateParams(override)→{ok,errors}`、`fullHashPayload(model)`、`hashGeometryOf(model)`、`hashFullOf(model)`、`layerKeyAt(z)`、`scenarioLabel(k)`。
3. **模型对象**：`meta, scenario, scenarioLabel, params, components, relations, byId, spaces, soil, groundwater, timeline, summary, hashPayload, hash, hashFull`；`relationsOf(kind)` 过滤关系。
4. **十场景键**：`FULL`、`SECTION`、`WP_A`、`WP_B`、`NODE_WALL_SLAB`、`NODE_JOINT`、`NODE_PIPE`、`BACKFILL_BEFORE`、`BACKFILL_DURING`、`BACKFILL_AFTER`。
5. **参数化**：层数 1~2（默认 1）、尺寸/埋深/防水厚度/回填层数可变；非法参数被拒。
6. **双哈希**：`hash` 覆盖全部 bbox（8 位）、`hashFull` 含关系/空间/土层/时间轴/attrs（8 位）。
7. **证据链**：视频为表达证据（SHA256 绑定、帧互异、无冻结），不提升真实性等级。

## 真实构造逻辑
- **综合场景装配**：地上主体局部（`COL_SUP_<N>`/`SLAB_SUP`）+ 地下室结构六类 + 两套防水 + 三节点 + 基坑土体/水位 + 肥槽回填 + 施工时间轴 + 剖切分层。
- **参数联动**：层数 1→2 增层构件并改埋深；改地下室 bbox 或底板标高改 bbox→几何哈希变；改防水厚度改防水层 bbox→几何哈希变；仅关系/标记变化→只变全量哈希。
- **显隐与连续性**：`setScenario`/`setStage`/`setLayer`/`setCut` 控制观察；`wp_continuous` + `layer_index` 支持追踪防水封闭壳体；`FULL` 整体、`SECTION` 层次、`WP_A/WP_B` 互比、`NODE_*` 放大、`BACKFILL_*` 看回填。
- **正交性**：阶段（stateAt）、场景（setScenario）、相机（ARCH18.camera）解耦，避免"镜头移动冒充施工"。
- **哈希语义**：同参重复一致；十场景互异；改 bbox(+10mm) 变几何+全量；改关系只变全量；改 `attrs.teaching_assumption` 只变全量（attrs 纳入载荷）；改 id 变全量。
- **视频证据**：Remotion/esbuild/TS 管线，H.264 1280×720 30fps，SHA256 绑定素材与字幕元数据，解码帧互异、无 ≥0.5s 冻结。

### 十场景—关键对象—刻意隐藏对照

| 场景键 | 关键对象 | 刻意隐藏 |
|---|---|---|
| `FULL` | 地上局部 + 地下结构 + 一套防水 + 土/水 | 另一套防水、部分节点 |
| `SECTION` | 顶板—底板—垫层—土层—水位 z 序列 | 平面遮挡 |
| `WP_A` / `WP_B` | 各自防水层 + 保护层 + 结构参照 | 对方体系防水层 |
| `NODE_WALL_SLAB` | `NODE_WS_EXTRA` + `NODE_WS_PLATE` + 邻近墙/板 | 远端结构 |
| `NODE_JOINT` | `NODE_JOINT_STRIP` + `NODE_JOINT_BAND` | 无关节点 |
| `NODE_PIPE` | 套管 / 管道 / 翼环 | 无关节点 |
| `BACKFILL_BEFORE/DURING/AFTER` | 空槽 / 部分层 / 5 层+覆土+地面 | 对应缺失/已完成部分 |

### 参数化维度与哈希联动

| 参数 | 默认 | 可变 | 改动后影响 | 哈希变化 |
|---|---|---|---|---|
| `basement.stories` | 1 | 1~2 | 层构件、层高、埋深 | 几何 + 全量 |
| `basement` x/y 区间 | 36m×24m | 教学可调 | 板/墙 bbox | 几何 + 全量 |
| 底板顶/底 | −5200/−6000 | 教学可调 | 埋深、层高 | 几何 + 全量 |
| 防水厚度 | 8/4、50/30 | 教学可调 | 防水/保护层 bbox | 几何 + 全量 |
| 回填层数 | 5×1000 | 教学可调 | `BACKFILL_<n>` | 几何 + 全量 |
| 地下水位 | −2000 | 教学可调 | `GW_PLANE` | 几何 + 全量 |

### 哈希敏感性判据
| 改动 | `hash` | `hashFull` |
|---|---|---|
| 同参重复 | 不变 | 不变 |
| 切场景 | 变 | 变 |
| bbox +10mm | 变 | 变 |
| 仅改关系 | 不变 | 变 |
| 仅改 `attrs.teaching_assumption` | 不变 | 变 |
| 改 id | 不变（bbox 同） | 变 |

### 典型负向用例（程序化组）
| 注入错误 | 目标检查 | 期望结果 |
|---|---|---|
| 场景键改为 `WP_C` | M1 | `build` 无法识别 |
| 自造 `type=deformation_joint` | M1 | 违反白名单 |
| 在 `scene.js` 外混入米制 | M2 | 尺寸/哈希检查失效 |
| 哈希只含 bbox | M3 | 改关系哈希不变被检出 |
| 非法参数绕过 `validateParams` | M2 | 应被拒绝 |

## 三维建模方法
- `build({scenario})` 按场景装配 `components`/`relations`/`spaces`，统一 mm；`scene.js` 用 `W(x,y,z)=[(x−CX)*0.001, z*0.001, −(y−CY)*0.001]` 转 m，`CX=30000/CY=22000`。
- `byId` 索引全部构件，`relationsOf(kind)` 过滤 11 种关系（support/adjacent/wp_covers/wp_protected_by/wp_continuous/pierces/sleeved_by/backfills/excavates/joint_at/story_link）。
- `validateParams` 建模前校验；负向测试传非法参数应被拒。
- `layerKeyAt(z)` 按五层边界返回 `fill/bearing_clay/soft_clay/bearing_sand/weathered_rock`，供剖面着色与土层检查。
- 浏览器加载顺序：three.min.js → units.js → config/basement.js → core/model18.js → core/simulation18.js → scenes/scene.js → ui bundle；暴露 `ARCHKB.*` 与 `ARCH18={setScenario,setStage,setLayer,setCut,camera,state,model,ready}`。
- 视频管线沿用 ARCH-17 Remotion/esbuild/TS 范式（`package.json` 改名 `architecture-foundation06`），场景/字幕元数据改本阶段。

## 常见错误
| 错误 | 后果 | 对应检查 |
|---|---|---|
| 在 `scene.js` 外做米制转换或核心混米制 | 哈希/尺寸失效 | M2 |
| 场景键拼写错/自造场景 | `build` 无法识别 | M1 |
| 自造构件 type/group/system/ID | 交叉核对失败 | M1 |
| 阶段切换实现为相机移动 | 违反课程 07 原则 | M6 |
| 哈希只覆盖 bbox 不含关系/attrs | "改关系哈希不变"假阳性 | M3 |
| 视频抽帧重复/冻结 | 证据链不完整 | M6 |
| 教学参数当工程数据、越级标 PHYSICS | 违反真实性口径 | M6 |

## 验证方法
- **M1 场景齐全**：十场景可 `build`，`scenarioLabel` 匹配，`components` 非空，`byId` 与 `components` 对应。
- **M2 参数化**：层数/尺寸/埋深/防水厚度/回填层数变化使模型相应变化，非法参数被拒。
- **M3 哈希确定性**：同参重复一致；十场景互异；改几何变几何哈希、改关系/标记只变全量。
- **M4 负向测试**：深拷贝注入错误（缺构件/缺关系/错位/倒序/越级标记），目标检查 `ok=false` 且有错误。
- **M5 浏览器 QA**：WebGL 正常、Mesh 数=构件数、哈希与 Node 一致、交互无 JS 错误。
- **M6 Blender/视频**：对象数/命名唯一/bbox 一致/GLB 导出；视频 SHA256 绑定、帧互异、无冻结。

## 可复用资产
- 核心 API 同形：ARCH-17 `model05` 的 `build/validateParams/fullHashPayload/hashGeometryOf/hashFullOf/layerKeyAt/scenarioLabel`。
- 单位/哈希/容差：ARCH-01 `units.js`；Blender 检查范式：ARCH-17 `tests/blender_build_check.py`（改资产名 `basement_library.blend/.glb`）。
- 浏览器测试范式：ARCH-17 `tests/browser_harness.mjs`（复制改 `EXP_DIR`、端口 9406，不改原文件）。
- Remotion/esbuild/TS 与视频范式：ARCH-17 `package.json`、`src/remotion/index.tsx`（改名/改元数据）。
- 负向测试范式：`cloneModel` 深拷贝 + 定点变异 + 断言目标检查失败。

## 尚未解决的问题
- **工程验证缺失**：上限 STRUCTURE_VALIDATED；抗浮、水压力、土压力、承载力、防水等级规范符合性、支护稳定、沉降均未验证（GAP 待补）。
- **规范口径**：GB 50108-2008、GB 50208-2011、GB 50010-2010（2015 年版）、GB 50007-2011、JGJ 120-2012 **仅概念核对，未做条文符合性验证**。
- **剖切限制**：裁剪平面无实体切面填充；视频为表达证据不提升等级（GAP-127 类）。
- **参数覆盖面**：层数仅 1~2、地形简化、内防水未建模，需后续扩展。
- **复核产物索引**：实现落地后见本阶段 `README.md` / `STAGE18_REPORT.md` 与 `validation/*.json`（由测试脚本生成，本工作包不修改）。
