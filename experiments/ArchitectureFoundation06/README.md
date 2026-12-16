# ARCH-18 · 地下结构、防水与回填

> 分支：`learning/architecture-foundation-06`　基线：`9ccf9913a5dfb7392163021ae8d7b98aa0426702`（远程 `learning/architecture-foundation-05` 归档后 HEAD）
> 阶段状态：**正式通过 / 已归档**（正式审核通过日期：2026-12-16；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`，SHA 回填提交为分支最终 HEAD）
> 真实性等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；不声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）
> 归档记录：正式审核通过日期 2026-12-16；FIX-01 `64e9277d478a1a0cd9969d5d9283e571d2a59802`、FIX-02 `5312c5660e99a9365a25e7458a92286ac9a7736a`、FIX-02-CLOSEOUT `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；GAP-123～148 全部保持 OPEN；ARCH-19 仍未开始。详见 `STAGE18_REPORT.md` §16。
> 统一契约：`CONVENTIONS.md`（单位、坐标、构件 schema、场景键、ID、文件所有权）

本阶段是建筑基础第八门必修课：地下建筑空间、地下室结构体系、地下室外墙/底板/顶板构造、地下工程防水体系、施工缝/后浇带/穿墙节点、基坑与地下水、肥槽与回填、施工阶段状态机与程序化综合场景。**不是工程设计，也不是结构/防水/岩土计算**。

## 1. 八课与知识沉淀

- `lessons/ARCH-18-01` ～ `ARCH-18-08`：八个独立学习模块；`lessons/GLOSSARY.md` 术语表。
- `knowledge/` 五类正式知识：地下结构构件与空间组织、防水体系与节点、施工顺序与状态变化、程序化建模方法、真实性验证与常见错误。
- 新 GAP 从 **GAP-130** 起独立登记（见 `00_Overview/GAPS.md`）；ARCH-17 的 GAP-123～129 全部保持 OPEN。
- **ARCH-18-FIX-01 修正**：`stateAtProgress(stageId, progress, scenario)` 驱动阶段内真实构件进度；土体拆分为坑内可开挖体/坑外保留体；补齐顶板防水与保护层；WP_B 墙面找平层改为四面完整层；穿墙节点补齐大面防水、管根附加层与收头，并以 `waterstops` 区分翼环止水与 `wp_continuous` 防水连续；检查采用 PASS / FAIL / NOT_APPLICABLE 三分类，必需构件缺失判 FAIL；新缺口 GAP-144～148 保持 OPEN。
- **ARCH-18-FIX-02 修正**：只校正节点特写讲解字幕、课程说明与视频证据的一致性——墙底节点（底板/外墙/止水钢板为已完成结构；S07 出现侧墙防水与阴阳角附加层）、后浇带节点（墙体已完成；S07 出现后浇带与止水带构件，不模拟后期浇筑工艺）、穿墙管道（墙体/套管/管道/止水翼环已安装完成；S07 表现大面防水、管根附加层与收头）；章节重划为 CH-A～CH-F（CH-F 330–360 防水节点特写）；新增 `AUD-16` 字幕语义审计与渲染清单 `node_subtitle_evidence`；模型几何/参数/真实性等级/既有测试标准均未改变。渲染侧另按 `CONVENTIONS.md` §7.3 将保护层与附加层同主防水层分色（仅渲染配色，模型哈希不受影响），修复 S03 段 ≥0.5 s 画面冻结（V05）。

## 2. 复现命令

在 `experiments/ArchitectureFoundation06/` 下执行（Node ≥ 18）：

```bash
node tests/run_model_checks.js
node tests/run_progress_tests.js
node tests/run_node_tests.js
node tests/run_negative_tests.js
node tests/run_hash_tests.js
node tests/check_document_consistency.mjs
node tests/export_model_json.js
blender -b --python tests/blender_build_check.py -- assets/model_dump.json assets/basement_library.blend assets/basement_library.glb validation/blender_geometry_report.json
node tests/run_browser_qa.mjs
node tests/capture_scene.mjs
node tests/render_plates.mjs
npm run remotion:render
node tests/check_video.mjs
node tests/write_render_manifest.mjs
node tests/final_audit.mjs
```

最终审计每次运行的完整逐项输出追加至 `logs/final_audit.log`（保留历史运行块），单行结果摘要追加至 `logs/final_run_ARCH18.log`（二者时间戳与结果一致）；分项日志见 `logs/`，权威结果 JSON 见 `validation/`。`final_audit.mjs` 的完整输出由脚本自身追加写入，不依赖手工重定向。

## 3. 参数与场景

- 唯一参数源：`config/basement.js`（尺寸/土层/水位/防水层次/节点/基坑/回填/阶段/时轴），全部为教学假设。
- 核心模型：`src/core/model18.js`；施工状态机：`src/core/simulation18.js`（`stateAtProgress` 为阶段内进度权威 API，`stateAt` 仅保留阶段开始兼容语义）。
- 场景层 `ARCH18.setProgress(p)` 直接调用 `stateAtProgress`；视频底片逐帧保存关键构件状态证据（`validation/component_progress_evidence.json`），**不使用相机轨道作为施工动画证据**。节点特写字幕（330–360 帧 / CH-F）遵循 `CONVENTIONS.md` §7.2 语义规则，并写入 `renders/plates/plate_report.json` 的 `node_subtitle_semantics`。
- 场景键：`FULL`、`SECTION`、`WP_A`、`WP_B`、`NODE_WALL_SLAB`、`NODE_JOINT`、`NODE_PIPE`、`BACKFILL_BEFORE`、`BACKFILL_DURING`、`BACKFILL_AFTER`。
- 哈希 schema：`arch18-full-v1`，几何 hash + 全量 hash 双哈希。

## 4. 真实性边界

本阶段验证的是：几何尺寸、空间关系、构造层次、防水层与保护层次序、节点构件同轴/相交关系、回填不侵入地下室内部、基坑与水位参数一致、施工阶段对象真实出现/变化、确定性哈希。

**未进行**：地勘、地下水压力与渗流、抗浮、土压力、结构承载力与裂缝、防水等级与规范条文符合性、基坑支护稳定、回填压实度与沉降、施工组织与安全。概念核对资料（GB 50108-2008、GB 50208-2011、GB 50010-2010(2015)、GB 50007-2011、JGJ 120-2012）仅用于术语与概念核对，**未做条文符合性验证**。几何正确 ≠ 地下工程安全。

## 5. 复用清单

| 复用 | 来源 | 本阶段处理 |
|---|---|---|
| 单位/容差/稳定哈希 | `ArchitectureFoundation01/src/core/units.js` | 只读复用，不改源文件 |
| 土层边界数值与施工状态机范式 | `ArchitectureFoundation05/config/foundation.js`、`src/core/simulation.js` | 复用范式与五层边界数值；新增地下结构/防水/回填语义，未复制场景改名 |
| Three.js 表达范式 | `ArchitectureFoundation05/src/scenes/scene.js` | 重写场景与交互，新增 10 场景 / 10 阶段 / 防水与节点显隐 |
| 浏览器 QA 范式 | `ArchitectureFoundation05/tests/browser_harness.mjs` | 复制范式到本目录，改 EXP_DIR 与端口 9406，不改原文件 |
| Remotion / Blender / SVG 范式 | `ArchitectureFoundation05` 同名脚本 | 改为本阶段资产、字幕与图纸 |

完整报告见 `STAGE18_REPORT.md`。
