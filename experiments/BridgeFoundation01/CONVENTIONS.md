# BridgeFoundation01 · 工程约定与接口（Stage 23 归档 + Stage 24）

> 适用于 `experiments/BridgeFoundation01/`。与 `00_Overview/CROSS_DOMAIN_3D_FOUNDATION.md`、`DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md`、`AGENT_USAGE.md` 保持一致；坐标、单位、哈希、关系字段与场景结构复用 ArchitectureFoundation01 及后续 ARCH 实验约定，不另立桥梁专用坐标系。

## 0. Stage 24 补充约定（BRDG-05～08，`learning/bridge-foundation-02`）

- **复用同一坐标系与单位协议**：沿用下方 §1（X 顺桥向、Y 横桥向、Z 向上、桥面 0 mm 基准、数据 mm / 场景 m、`TOL_MM = 0.5`、FNV-1a + `stableStringify`），不另立坐标或哈希算法。
- **唯一参数源**：`config/stage24_params.js`（`B24`，含 `meta.truthfulness_level = STRUCTURE_VALIDATED` 与 `meta.engineering_boundary`）；五场景 `CS/CSH/SB/SUB/LIB`，仅通过 `model24.js` 的 `build(sceneId, { variant, overrides })` 合并参数。
- **统一构件库**：`src/core/stage24/component_library.js` 定义 40 个 `TYPE_DEFS`；所有构件必须有唯一 ID、type、category、group、layer、attrs、bbox、材质/颜色与显示属性；拉索/主缆/吊索使用 `oriented_segment` 并带起终点/方向/长度；索塔通过 `buildTowerAssembly`（h/a/portal/column_beam）生成装配；非结构附件 `category=non_structural`、`attrs.structural=false`，禁止作为 `support` 的 `to`。
- **关系语义**：沿用 `support` / `connect` / `opening_in` / `attach` 等，`support` 的 `from` 为被支承构件、`to` 为支承构件；新增关系需在检查器与负向测试中同步验证。
- **三分类与负向规则**：Stage 24 检查 48 项（U01～U12、CS01～10、SB01～10、SUB01～08、LIB01～08），`PASS`/`FAIL`/`NOT_APPLICABLE` 单列，NA 不计 PASS；每项均须有真实单点破坏负向样例验证目标检查 FAIL。
- **统一 API 与表达边界**：Three.js 统一入口 `src/scenes/stage24.html`（`window.BRIDGE24`），Blender 资产 `assets/BRIDGE01_stage24_library.blend`，SVG `drawings/stage24/`，短验证预览为截图蒙太奇（非施工/受力动画）；查询/显隐/拆解操作不得改变原模型哈希。
- **真实性与 GAP**：Stage 24 保持 `STRUCTURE_VALIDATED`；新增 GAP-166～173 全部 OPEN，历史 GAP-157～165、GAP-123～156、GAP-114 保持 OPEN；不得宣称承载力/抗震/抗风/疲劳/稳定/索力找形/支座力学/地基承载力/规范符合性验算。Stage 25（BRDG-09～14）待开展，不启动。
- **Stage 24 新增内容放置**：仅在既有 `experiments/BridgeFoundation01/` 下新增 `config/stage24_params.js`、`src/core/stage24/`、`src/validation/stage24_checks.js`、`src/scenes/stage24.*`、`tests/stage24_*`、`assets/stage24_*`、`assets/BRIDGE01_stage24_library.blend`、`drawings/stage24/`、`renders/stage24/`、`validation/stage24_*.json`、`logs/stage24_*.log`、`lessons/BRDG-05～08_*.md`、`knowledge/stage24/`、`STAGE24_REPORT.md`、`STAGE24_GAPS.md`；不修改 Stage 23 受保护核心与历史资产。

## 0A. Stage 25 补充约定（BRDG-09～14，`learning/bridge-foundation-03`）

- **沿用同一坐标系与单位协议**：X 顺桥向、Y 横桥向（桥面中心线为 0）、Z 向上、桥面铺装顶面 0 mm 基准、数据 mm / 场景 m、`TOL_MM = 0.5`、FNV-1a + `stableStringify`，不另立坐标或哈希算法。
- **唯一参数源**：`config/stage25_params.js`（`B25`，`meta.truthfulness_level = STRUCTURE_VALIDATED`、`meta.grading_ceiling = KINEMATICS_VALIDATED`、`meta.teaching_assumption = true`）；九个场景 `DECK/ASM/CONB/CONC/ENVP/ENVV/ENVU/ANIM/CMP`，只通过 `model25.js` 的 `build(sceneId, { variant, overrides })` 合并参数；未知参数键、越界数值、非正时长/帧率一律拒绝（`validateParams`）。
- **统一构件库与场景输出**：`src/core/stage25/component_library25.js` 定义类型/分类/图层/关系语义；`model25.build` 统一输出 `components / relations / openings / zones / assemblies` 及各场景系统对象（`deck_system / assembly_system / assembly_demo / construction / animation / environment / comprehensive`）与 `hash / hash_full`。
- **通用模块与桥梁专用模块分离**：通用 7 个（`GEN-ASM-01`、`GEN-CON-01`、`GEN-ROAD-01`、`GEN-WAT-01`、`GEN-TER-01`、`GEN-KIN-01`、`GEN-CMP-01`，位于 `src/core/stage25/generic/`）不得依赖桥梁专用语义；桥梁专用 6 个（`BRDG-M09`～`BRDG-M14`）。跨领域调用前不得声称“已跨领域工程验证”。
- **装配系统**：每个节点含 `node_id / component_id / parent_id / local_position_mm / world_position_mm / local_frame / connections / connection_types / constraints / assembly_order / disassembly_order / state`；`setAssemblyState(p)` 对 `p∈[0,1]` 连续可逆，`disassemble(p)` 与 `assemble(1−p)` 严格互逆；`validateAssembly` 与 `checkConstraints` 不通过不得标记装配/运动学有效。
- **施工阶段数据结构**：`stage_id / name / order / component_ids / initial_positions_mm / target_positions_mm / start_s / end_s / preconditions / state / trajectories / switch_logic`；`demonstration_kind = procedural_construction_demonstration`、`not_real_simulation = true`；程序化施工演示≠真实施工仿真，只有时间顺序、位姿、约束、轨迹验证通过才可在该范围内标记 `KINEMATICS_VALIDATED`。
- **动画时间轴**：`duration_s / fps / tracks / events / constraints / playback`；轨道按 `role`（multi / layer_reveal / single / follower / camera）分离，镜头运动（camera 轨道）与物体运动可分别开关；`evaluateTimeline` 确定性可复现。
- **检查器与证据**：`src/validation/stage25_checks.js` 60 项（U01–U12、D01–D08、A01–A09、C01–C08、T01–T09、E01–E08、M01–M06），`PASS/FAIL/NOT_APPLICABLE` 三分类单列，NA 不计 PASS；统一 dump `assets/stage25_model_dump.json`、Blender 资产 `assets/BRIDGE01_stage25_library.blend`、Three.js `src/scenes/stage25.html`（`window.BRIDGE25`）、验证报告 `validation/stage25_*.json`、日志 `logs/stage25_*.log`。
- **真实性与 GAP**：模型/资产/场景保持 `STRUCTURE_VALIDATED`（含 `GEOMETRY_VALIDATED`）；程序化施工/展示动画上限 `KINEMATICS_VALIDATED`；未达到且不得声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。新增 GAP-174～181 全部 OPEN；历史 GAP 全部保持 OPEN，不关闭、不合并、不重编号。Stage 25 完成后停止，不自动开始其他领域或下一阶段。
- **Stage 25 新增内容放置**：仅在既有 `experiments/BridgeFoundation01/` 下新增 `config/stage25_params.js`、`src/core/stage25/`、`src/validation/stage25_checks.js`、`src/scenes/stage25.*`、`tests/stage25_*`、`assets/stage25_model_dump.json`、`assets/BRIDGE01_stage25_library.blend`、`renders/stage25/`、`validation/stage25_*.json`、`logs/stage25_*.log`、`lessons/BRDG-09～14_*.md`、`knowledge/stage25/`、`STAGE25_REPORT.md`、`STAGE25_GAPS.md`、`GENERIC_MODULES_INDEX.md`、`BRDG_01_14_TOTAL_INDEX.md`；不修改 Stage 23、Stage 24 受保护核心与历史资产。

## 1. 坐标与单位协议

- 纵向（跨径/y 向布置的桥长方向）：**X**，从 0 到 `total_bridge_length_mm`；引道位于 `x < 0` 与 `x > total_bridge_length_mm`。
- 横向（桥宽方向）：**Y**，以桥面中心线为 0，双向对称。
- 竖向：**Z**，+Z 向上；`deck_level_mm = 0` 为桥面铺装顶面基准。
- 数据层单位：**mm**；Three.js 与 Blender 场景层统一除以 1000 转为 m；SVG 图以 mm 坐标直接绘制并标注视图参数。
- 几何容差：`TOL_MM = 0.5`（共享 `ArchitectureFoundation01/src/core/units.js`）。
- 确定性哈希：`stableStringify` + FNV-1a 32 位；`hash` 为模型简化字段，`hash_full` 覆盖全部 model body 字段。

## 2. 目录职责

| 目录 | 职责 | 禁止事项 |
|------|------|----------|
| `config/` | 唯一参数源 `bridge_params.js` | 不在模型/场景代码硬编码尺寸 |
| `src/core/` | 总体布置、拱轴线、判别器、五场景模型、模拟状态 | 不写渲染逻辑，不读外部规范 |
| `src/validation/` | 通用与场景检查项，三分类返回 | 不降低检查阈值以通过测试 |
| `src/scenes/` | Three.js 独立查看与对照页 | 不改变模型数据，只做 mm→m 展示 |
| `src/remotion/` | Remotion 12 s 教学动画时间轴 | 不靠纯相机运动伪造构件变化 |
| `tests/` | 可执行测试、导出、图纸、Blender、浏览器、视频与文档/清单校验 | 禁止硬编码 PASS 或伪造 JSON |
| `lessons/`、`knowledge/` | 四课、术语表、知识文档 | 不把教学假设写成规范值 |
| `drawings/`、`assets/`、`renders/` | SVG、模型 dump、Blender 库、视频/关键帧/截图 | 不提交未经验证的资产；截图必须来自真实浏览器 |
| `validation/`、`logs/` | 机器可读结果与真实执行日志 | 不手工改写技术结果或伪造时间戳 |

## 3. 模型数据结构

```json
{
  "meta": { "scene_id": "S", "variant": "standard", "stage": 23, "structural_system": "simply_supported", "teaching_assumption": true, "deck_level_mm": 0 },
  "params": { "...": "合并后的场景参数" },
  "layout": { "total_bridge_length_mm": 22400, "support_stations_mm": [], "cross_section_segments": [], "deck_soffit_level_mm": -260 },
  "components": [{ "id": "GIRDER-T-WEB-01", "type": "girder_web", "category": "structural", "group": "superstructure", "bbox_mm": [minX,minY,minZ,maxX,maxY,maxZ], "attrs": {"structural": true, "teaching_assumption": true, "structural_system": "simply_supported"} }],
  "relations": [{ "id": "REL-001", "type": "support", "from": "...", "to": "...", "contact": "bearing", "tolerance_mm": 0.5 }],
  "openings": [{ "id": "VOID-HOLLOW-01", "host": "HOLLOW-SLAB-UNIT-01", "kind": "void", "bbox_mm": [], "through": true }],
  "zones": [],
  "arch_geometry": { "axis_type": "circle", "span_mm": 24000, "rise_mm": 4800, "rise_span_ratio": 0.2, "arch_segments": 16 },
  "hash": "e89a586d",
  "hash_full": "6f6b9dba"
}
```

- 拱段使用 `geometry_kind: "arch_segment"`、`rotation_rad[1] = −atan2(Δz, Δx)`，bbox 为旋转盒体 8 角点投影；不得退化为普通未旋转盒体。
- 关系 `type` 允许：`support` / `connect` / `opening_in` / `attach`；`support` 的被支承构件 `from` 指向支承构件 `to`。
- 非结构构件（护栏、人行道、中央分隔带、车道、引道、河床占位）必须 `category=non_structural`、`attrs.structural=false`，禁止作为 `support` 的 `to`。

## 4. 参数约定

- 新增/修改参数先在 `config/bridge_params.js` 登记并保留 `teaching_assumption` 声明；`common`、`variants`、`scenes`、`overrides` 的合并只在 `model.js` 的 `compute()` 中进行。
- 参数变更后必须重跑：`run_model_checks`、`node_tests`、`negative_tests`、`hash_tests`、`variant_tests`、`export_model_dump`、`generate_drawings`、`check_drawings`、`blender_build_check.py`、浏览器 QA、视频重渲与 `check_video`、文档一致性、渲染清单；不得只改单个 JSON。
- 不引用具体规范条款；若未来引用，必须登记来源名称、版本/年份、发布机构、条款/页码与适用范围，否则继续标记为教学假设（GAP-158）。

## 5. 新增检查与负向测试规则

1. 每项新检查必须在 `checks.js` 中明确返回 `PASS` / `FAIL` / `NOT_APPLICABLE`，`applicable=false` 时不得计入 PASS。
2. 新增检查必须至少配一个真实可触发的负向测试（在正确模型上做单点破坏，断言预期检查 ID FAIL）；负向测试必须证明错误被检测，不仅测试正确模型。
3. 检查读取真实模型字段与几何，不得依据关键词/名称硬编码 PASS。
4. 修改检查后须同步更新 `validation/negative_test_results.json`、`validation/model_structure_checks.json` 与相应日志。

## 6. 图纸/场景/动画约定

- SVG 必须带 `data-scene`、`data-mode`、`data-hash` 与参数页脚；`check_drawings.mjs` 验证 21 张图纸与 `assets/model_dump.json` 参数一致。
- Blender：每个场景一个独立 collection；对象名与模型 ID 对齐；旋转拱段应用变换后世界 bbox 与模型 bbox 差 ≤ 2 mm；保存库文件到 `assets/BRIDGE01_bridge_library.blend`。
- Three.js：统一从 `assets/model_dump.json` 或同源 `model.js` 读取模型；`compare.html` 同时展示五场景对照；不修改几何数据。
- 动画：12 s / 360 帧 / 30 fps / 1280×720 / H.264；章节 S（0–119）、C（120–239）、P（240–359）；固定相机，靠构件可见性与尺寸/旋转真实状态变化推进；`simulation.js` 提供每帧构件尺寸/位置/旋转状态，`check_video.mjs` 逐帧比较对象几何 hash，`camera_motion_used=false`。若某构件仅静态展示，必须如实标注，不得写成运动验证。

## 7. 真实性与状态用语

- 阶段状态仅使用 `未开始 → 开发完成 / 待独立审核 → 正式通过 / 已归档`；本轮填写 **开发完成 / 待独立审核**，不得提前写“正式通过/已归档”。
- 真实性等级当前为 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED）；不得宣称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
- 文档必须明确“教学假设参数”“不进行承载力/抗震/抗风/疲劳/稳定/预应力/规范符合性计算”；未验证项登记 GAP-157～164，全部保持 OPEN。
- 保护 `main`、ARCH-01～19 历史实验、机械历史成果与跨领域统一验收标准；不启动 ARCH-20 或其他领域课程。

## 8. 提交与日志

- 提交分组：`feat(bridge)` 模型/场景/配置；`test(bridge)` 测试、验证、资产、图纸、渲染与日志；`docs(bridge)` 四课/知识文档/README/CONVENTIONS/STAGE23_REPORT/索引与路线图/GAPS/CHANGELOG 同步。
- 日志为真实执行追加记录；如出现早期重试失败行，保留并说明以最新 `validation/*.json` 为准，不得重写技术结果。
- 最终报告见 `STAGE23_REPORT.md`，须列明分支基线、提交 SHA、文件清单、测试分类结果、未验证内容与新增 GAP；完成后推送远程分支并等待独立审核。