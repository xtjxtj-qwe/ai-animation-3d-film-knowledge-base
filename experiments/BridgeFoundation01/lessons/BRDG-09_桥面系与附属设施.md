# BRDG-09 桥面系与附属设施（课程导读）

> Stage 25 · 桥梁基础第三阶段 ｜ 完整知识文档：`knowledge/stage25/BRDG-09_桥面系与附属设施.md` ｜ 场景：`DECK`（`src/scenes/stage25.html`）｜ 真实性等级 STRUCTURE_VALIDATED（教学假设）。

## 本课学什么

1. **结构分层**：桥面板（260 mm）→ 防水层（20 mm）→ 铺装层（100 mm），以及纵梁（900×1000 mm）、横隔板（每跨 3 道）的支承关系；z 向层序由 `deck_system.z_layout_mm` 记录，`D02` 验证层厚与叠合。
2. **横断面参数化**：`桥面宽 = 车道数×车道宽 + 中央分隔带 + 2×路肩 + 2×路缘石 + 2×人行道 + 2×护栏`；standard 16000 mm/4 车道、wide 23000 mm/6 车道 + 1000 mm 分隔带；`D01` 验证闭合。
3. **附属设施**：伸缩缝（3 处：两端 + 内支点）、防撞护栏、人行道、路缘石、排水口/排水管（6000 mm 间距）、照明（12000 mm 间距）、标线（10 条）、交通标志、检修通道、电缆管线、引道衔接板——共 16 个图层、123 构件（wide 125）。
4. **桥型比较**：`config/stage25_params.js` 的 `deckFamilyComparison` 对比梁桥/斜拉桥/悬索桥/拱桥/刚构桥桥面系（教学表，非规范）。
5. **表达与交互**：分层显隐（`applyVisibility`）、拆解因子（`applyExplode` 0→1）、浏览器图层复选框与拆解滑条。

## 关键文件与证据

- 参数：`config/stage25_params.js`（`B25.common / variants / scenes.DECK / bounds`）
- 模型：`src/core/stage25/bridge_deck.js`（`BRDG-M09`）+ `component_library25.js` + `model25.js`
- 检查：`src/validation/stage25_checks.js`（D01–D08）→ `validation/stage25_model_structure_checks.json`（18 次运行 444 项 applicable 全 PASS）
- 边界/复用：`tests/stage25_extra_tests.mjs` → `validation/stage25_extra_tests.json`（81/81 PASS）
- 浏览器：`tests/stage25_browser_qa.mjs` → `validation/stage25_browser_qa_report.json`（DECK load/layer/explode/variant PASS）
- 资产：`assets/BRIDGE01_stage25_library.blend`（`STAGE25_DECK` 123 对象，几何失败 0）、`assets/stage25_model_dump.json`
- 截图：`renders/stage25/views/DECK_standard_overview.png`
- 哈希：standard `18774164` / wide `990aa4c0`

## 常见误区

- 只改 `deck_width_mm` 不改车道/分隔带 → `deck_width_decomposition_mismatch` 被拒绝。
- 附属设施悬空或侵入行车道 → `D03` 分带检查；伸缩缝漏内支点 → `D05`。
- 把教学尺寸当规范值或声称工程验算通过。

## 未解决（详见知识文档 §15）

桥面系仅梁桥有两套参数化模型（GAP-176）；细部构造/水力/照度/防撞等级未做（GAP-175、GAP-169）。