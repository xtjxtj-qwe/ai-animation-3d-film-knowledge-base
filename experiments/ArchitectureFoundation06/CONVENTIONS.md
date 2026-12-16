# ARCH-18 统一接口契约（各工作包必须遵守）

> 本文件是 `learning/architecture-foundation-06` 内所有代码的**唯一接口约定**。主 Agent 负责维护；各工作包只修改自己拥有的文件，遇到接口问题先按本文件执行，不自行改名。

## 1. 单位与坐标

- 数据层：毫米 mm，+Z 向上，右手系；与 ARCH-17 完全一致。
- 场景层：米 m，转换**只**在 `src/scenes/scene.js` 内进行：
  `W(x,y,z) = [(x-CX)*0.001, z*0.001, -(y-CY)*0.001]`，`CX=30000`，`CY=22000`。
- 图纸：模型 mm 缩放到 SVG px，标注单位 mm。
- 不得在核心模型内混入米制。

## 2. 可复用底座（只读复用，不改源文件）

| 复用 | 路径 | 用法 |
|---|---|---|
| 单位/容差/哈希 | `experiments/ArchitectureFoundation01/src/core/units.js` | 浏览器 `<script src="../../../ArchitectureFoundation01/src/core/units.js">`；Node `require('../../../ArchitectureFoundation01/src/core/units.js')` |
| Three.js | `experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js` | 浏览器脚本引用，不使用 CDN |
| 浏览器测试范式 | `experiments/ArchitectureFoundation05/tests/browser_harness.mjs` | 复制范式到本阶段 `tests/`，改 `EXP_DIR` 与调试端口 9406，不改原文件 |
| Remotion / esbuild / TS | `experiments/ArchitectureFoundation05/package.json`、`src/remotion/index.tsx` | 本阶段复制 `package.json` 并改名 `architecture-foundation06`，场景/字幕元数据改为本阶段 |
| Blender 检查范式 | `experiments/ArchitectureFoundation05/tests/blender_build_check.py` | 改本阶段资产名 `basement_library.blend/.glb` |
| ARCH-17 场景 D 的地层/基坑/水位/施工状态表达 | `experiments/ArchitectureFoundation05/config/foundation.js` 的 `soil`、`src/core/simulation.js` 的开挖状态机 | **只复用范式与土层边界数值**，不复制场景改名充当新成果；本阶段必须新增地下结构/防水/回填语义 |

## 3. 唯一参数源

`config/basement.js`（IIFE，暴露 `ARCHKB.basementParams`，Node `module.exports`）。
顶层字段固定：`meta`、`site`、`soil`、`basement`、`waterproof`、`nodes`、`pit`、`backfill`、`stages`、`timeline`、`assumptions`。
`meta.units='mm'`，`meta.grading_ceiling='STRUCTURE_VALIDATED'`，`meta.schema='arch18-full-v1'`。
所有尺寸/土层/水位/工期均为教学假设；禁止在参数中写入工程实测值。

教学参数基线（可由 `config` 调整，但测试须随之更新）：

- 场地 60000×44000，室外地坪 0，场地中心 `CX=30000, CY=22000`。
- 地下室主体 `x:12000..48000, y:10000..34000`（36m×24m），默认 1 层（可参数化 1~2 层）。
- 底板：顶 -5200、底 **-6042**（下方为保护层 50 / 防水层 8 / 垫层 100，垫层底 -6200）；顶板：顶 -600、底 -1100；外墙厚 350，内墙厚 200；柱 600×600；梁 300×600。
- 基坑：`x:11200..48800, y:9200..34800, bottom:-7200`；肥槽宽 800。
- 地下水位 -2000；土层五层与 ARCH-17 相同（0/-800/-3200/-7000/-13500/-22000）。
- 防水体系 A（外贴卷材+保护层）：膜厚 8、保护层 50；体系 B（涂料+结构自防水）：找平层 24 + 涂层 4 + 保护层 30（两体系叠合总厚均 58 mm）。顶板防水/保护层同样置于结构顶板之上，覆土不得直接压结构板。
- 回填 5 层×1440（至地坪）；顶板覆土 500，覆土底标高为 `roof_top + stack_total_mm`（-542）。
- 施工阶段 S00…S09：基坑开挖 → 坑底处理 → 垫层 → 底板防水 → 底板结构 → 外墙 → 顶板 → 外墙防水及保护层 → 分层回填 → 地面恢复。

## 4. 核心模型 API（`src/core/model18.js`）

与 ARCH-17 的 `model05` 同形：

```js
build({ scenario })            // 返回模型对象
validateParams(override)       // {ok, errors}
fullHashPayload(model)         // 确定性载荷
hashGeometryOf(model)          // 几何 hash（8位）
hashFullOf(model)              // 全量 hash（8位）
layerKeyAt(z)                  // 土层 key
scenarioLabel(k)
```

模型对象字段：
`meta, scenario, scenarioLabel, params, components, relations, byId, spaces, soil, groundwater, timeline, summary, hashPayload, hash, hashFull`。
`relationsOf(kind)` 为函数。

**场景键（固定）**：`FULL`（完整综合）、`SECTION`（剖切）、`WP_A`（卷材外防水）、`WP_B`（涂料+自防水）、`NODE_WALL_SLAB`（墙底交接节点）、`NODE_JOINT`（施工缝/后浇带节点）、`NODE_PIPE`（穿墙套管节点）、`BACKFILL_BEFORE`、`BACKFILL_DURING`、`BACKFILL_AFTER`。

## 5. 构件 schema（固定）

```js
{ id, type, role, group, system,
  bbox: { min:[x,y,z], max:[x,y,z] },
  size:[sx,sy,sz], center:[x,y,z], z_range:[z0,z1], volume_mm3,
  attrs: { ... } }
```

`type` 白名单（不得自造）：
`basement_slab, wall_exterior, wall_interior, basement_column, basement_beam, roof_slab, cushion, superstructure_column, superstructure_slab, wp_membrane, wp_coating, wp_protection, wp_extra, waterstop_plate, waterstop_band, sleeve, pipe, joint_post_pour, joint_construction, soil_layer, soil_excavation, groundwater, backfill, top_soil, restored_ground`

`group`：`structure | waterproof | node | soil | water | backfill | superstructure`
`system`：`basement | wp_A | wp_B | joint | excavation | backfill | site`

`attrs` 必含真实性标记之一：`teaching_assumption` / `visual_only` / `teaching_only`（布尔或标记串），防水/节点构件另含 `layer_index`（层次序号，越大越靠外）。

## 6. 关系 kind（固定）

`support, adjacent, wp_covers, wp_protected_by, wp_continuous, pierces, sleeved_by, waterstops, backfills, excavates, joint_at, story_link`

> FIX-01 语义：`waterstops` 专指翼环—套管钢止水构造；不得用 `wp_continuous` 把翼环或套管几何相邻冒充防水层连续。`wp_continuous` 只连接防水层/附加防水层构件。

## 7. 施工状态机 API（`src/core/simulation18.js`）

- `stateAtProgress(stageId, progress, scenario)`：阶段内连续进度 `progress∈[0,1]` 的权威 API，返回 `{ stage, label, index, progress, states: Map<id,{visible,scaleY,offset_mm,opacity,bottomAnchor,stage,progress}>, summary, model }`。
- `stateAt(stageId, scenario)`：保留旧的“阶段刚开始”语义（等价 `progress=0.02`），仅用于兼容阶段级测试/截图。
- 构件状态由真实规则驱动：S00 坑内土体自上而下退场并形成基坑空间；垫层/底板/墙柱梁/顶板自下而上生长；防水层先于保护层；回填逐层自下而上且不早于防水；覆土与地面恢复最后。
- 相机运动、镜头切换、字幕变化不得作为构件动画或施工进度证据；固定相机下必须能观察到构件状态变化。
- `stages` 列表与 `config.stages` 一致；浏览器暴露 `ARCHKB.simulation18`。

## 7.1 验证分类（`src/validation/checks.js`）

- 检查状态固定为 `PASS` / `FAIL` / `NOT_APPLICABLE`。
- 每个场景按必需构件清单判定；必需构件缺失必须为 `FAIL`，不得因 `if (!obj) return ok()` 误判通过。
- `NOT_APPLICABLE` 不计入适用检查总数，也不计入通过数；`run()` 返回 `ok,total,passed,failed,not_applicable,results,summary`，每个场景单独报告 `applicable/passed/not_applicable/failed`。

## 7.2 节点特写字幕与阶段语义规则（ARCH-18-FIX-02）

- 节点特写镜头统一为 S07 场景（`NODE_WALL_SLAB` / `NODE_JOINT` / `NODE_PIPE`），章节为 CH-F（330–360 帧“防水节点特写”）。
- 字幕必须区分**已完成结构/已安装构件**与**S07 后续防水处理**：
  - 墙底节点：底板、外墙、止水钢板为已完成结构；S07 依次出现侧墙防水与阴阳角附加层 `NODE_WS_EXTRA`。
  - 后浇带节点：墙体为已完成结构；S07 出现后浇带 `NODE_JOINT_STRIP` 与止水带 `NODE_JOINT_BAND` 构件（仅表达构造关系，**不模拟后期浇筑工艺**）。
  - 穿墙管道：墙体、套管、管道、止水翼环已安装完成；S07 表现大面防水 `NODE_PIPE_WP_WALL`、管根附加层与收头 `NODE_PIPE_WP_ROOT_*`。
- 禁止把已在 S04/S05 完成的结构/安装构件描述为“随进度出现”，禁止用字幕暗示模型已完整模拟后浇带混凝土浇筑工艺。
- 证据落盘：`renders/plates/plate_report.json` 记录 `subtitle_revision='ARCH-18-FIX-02'` 与 `node_subtitle_semantics`；`validation/render_manifest.json` 的 `node_subtitle_evidence` 引用该字段；`final_audit.mjs` 的 `AUD-16` 校验字幕关键词、CH-F 章节范围与语义字段。

## 7.3 防水构件渲染配色规则（ARCH-18-FIX-02）

- 主防水层（`wp_membrane` / `wp_coating`）按体系上色：WP_A 粉 `0xff7ab8`、WP_B 紫 `0x9b7bf0`。
- 保护层（`wp_protection`）与附加层/找平层（`wp_extra`）**不得与主防水层同色**：保护层 WP_A 绿 `0x2fc99b`、WP_B 青蓝 `0x2f8fd6`；附加层 WP_A 黄 `0xffd166`、WP_B 橙 `0xf08a24`；非体系构件（如止水翼环）沿用 `wp_extra` 类型色。
- 理由：卷材与细石混凝土保护层在教学上必须可区分；且同色时保护层厚度"生长"在远景中几乎不改变像素，会导致 S03 段出现 ≥0.5 s 画面冻结（V05 失败）。
- 该规则**仅作用于渲染配色**，不改变任何构件几何、尺寸、参数、阶段归属、关系与真实性等级；模型几何哈希与全量哈希不受影响。

## 8. 浏览器全局

`index.html` 依次加载：three.min.js → units.js → config/basement.js → core/model18.js → core/simulation18.js → scenes/scene.js → ui 面板 bundle。
暴露：`window.ARCHKB.basementParams / model18 / simulation18`，以及 `window.ARCH18 = { setScenario, setStage, setProgress, setLayer, setCut, probeComponent, probeComponents, camera, state, model, ready }`。

## 9. 文件所有权（避免冲突）

| 工作包 | 独占文件 |
|---|---|
| 主 Agent | `CONVENTIONS.md`、`config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`00_Overview/*`、`STAGE18_REPORT.md`、`README.md` |
| A 知识 | `lessons/*.md`、`knowledge/*.md`（含 GAP 提案 `knowledge/GAP_PROPOSAL.md`） |
| C 场景/视频 | `src/scenes/*`、`src/ui/*`、`src/remotion/*`、`package.json`、`drawings/*.svg` |
| D 测试 | `tests/*`、`logs/*.log`、`validation/*.json`（由脚本生成） |
| E 资产 | `assets/*`、`tests/blender_build_check.py` |

只写自己拥有的文件；不要修改其他包的文件。需要接口变更时向主 Agent 报告。

## 10. 规范 ID（测试与场景按 ID 查询，不猜 ID）

| ID | 含义 |
|---|---|
| `SLAB_BASE` | 地下室底板 |
| `WALL_EXT_<N>` | 地下室外墙（N 为序号 1…4） |
| `WALL_INT_<N>` | 地下室内墙 |
| `COL_BASE_<N>` | 地下室柱 |
| `BEAM_BASE_<N>` | 地下室梁 |
| `SLAB_ROOF` | 地下室顶板 |
| `CUSHION_BASE` | 底板垫层 |
| `COL_SUP_<N>` / `SLAB_SUP` | 地上主体局部柱 / 楼板 |
| `WP_A_MEM_WALL_<N>` / `WP_A_MEM_SLAB` / `WP_A_MEM_ROOF` | 体系 A 外贴卷材（墙四面 / 底板 / 顶板） |
| `WP_A_PROT_WALL_<N>` / `WP_A_PROT_SLAB` / `WP_A_PROT_ROOF` | 体系 A 防水保护层 |
| `WP_B_LEVEL_WALL_<N>` / `WP_B_LEVEL_SLAB` / `WP_B_LEVEL_ROOF` | 体系 B 完整找平层（墙面四面 / 底板 / 顶板） |
| `WP_B_MEM_WALL_<N>` / `WP_B_MEM_SLAB` / `WP_B_MEM_ROOF` | 体系 B 涂料防水层（沿用 `MEM` 命名以保持 `*_MEM_*` 查询一致） |
| `WP_B_PROT_WALL_<N>` / `WP_B_PROT_SLAB` / `WP_B_PROT_ROOF` | 体系 B 保护层 |
| `NODE_WS_EXTRA` / `NODE_WS_PLATE` | 墙底节点附加层 / 止水钢板 |
| `NODE_JOINT_STRIP` / `NODE_JOINT_BAND` | 后浇带 / 止水带 |
| `NODE_PIPE_SLEEVE` / `NODE_PIPE_BODY` / `NODE_PIPE_RING` | 套管 / 管道 / 止水翼环（管道沿 Y 穿墙） |
| `NODE_PIPE_WP_WALL` / `NODE_PIPE_WP_ROOT_W/E/S/N` | 穿墙处大面防水 / 管根附加防水与收头（四边矩形示意） |
| `SOIL_<key>_PIT` | 坑内可开挖土体（S00 期间退场） |
| `SOIL_<key>_OUT_W/E/S/N` | 坑外保留土体（始终保留，形成真实坑外土层） |
| `SOIL_<key>` 旧说明 | 仅用于历史文档/ARCH-17；本阶段已拆分为坑内/坑外分段，不再作为单一整块 ID |
| `GW_PLANE` | 地下水位面 |
| `BACKFILL_<n>` | 肥槽回填第 n 层（n=1…5） |
| `TOP_SOIL` / `GROUND_RESTORE` | 顶板覆土 / 地面恢复 |

节点场景（`NODE_WALL_SLAB` / `NODE_JOINT` / `NODE_PIPE`）只保留该节点的构件与少量邻近结构参照，便于局部放大剖切。

