# BRDG-14 桥梁域综合验证（课程导读）

> Stage 25 · 桥梁基础第三阶段 ｜ 完整知识文档：`knowledge/stage25/BRDG-14_桥梁域综合验证.md` ｜ 场景：`CMP` ｜ 真实性等级 STRUCTURE_VALIDATED；运动学上限 KINEMATICS_VALIDATED。

## 本课学什么

1. **综合场景组合**：`CMP`（221 构件 / 125 关系，wide 239）由 `scene_composer` 组合 3 个既有模块：
   - `BRDG-M09-M10-STRUCTURE-AND-DECK`（147 构件 / 123 关系）：主体结构 + 桥面系 + 附属设施 + 支座 + 连接关系；
   - `BRDG-M12-ENVIRONMENT`（73 构件）：地形 9 + 河流 4 + 道路 48 + 周边（树/建筑等）；
   - `BRDG-M13-HOIST-AUX`（1 构件）：`CMP-HOIST-01` 约束跟随示意块体。
2. **四套系统共存**：装配系统（221 节点，装配/拆解演示）、施工片段（`CMP-S1` 第一跨纵梁吊装 0–4.2 s + `CMP-S2` 防撞护栏安装 4.2–7 s）、展示动画（8 s / 30 fps / 11 轨道：10 物体 + 1 镜头；`CMP-CONSTRAINT-HOIST` 约束、5 个事件）、环境（`plain_river`，P1 水中）。
3. **五维验证**：模型（U01–U14 + M02/M06）、装配（A01–A09 + validateAssembly + Blender 层级）、动画/施工（C/T 项 + 浏览器 motion_channels）、场景（环境模块 + 空间台账）、资产（Blender 1594 对象 / Three.js 9 场景 0 错误 / 复用 Stage 23/24 约定）。
4. **综合回归**：`tests/stage25_extra_tests.mjs` 81/81 PASS —— 参数边界 29、哈希确定性 19、跨场景复用 15、API 契约 6、真实性标签 12。

## 关键文件与证据

- 模型：`src/core/stage25/bridge_comprehensive.js`（`BRDG-M14`）+ `src/core/stage25/generic/scene_composer.js`（`GEN-CMP-01`）
- 检查：M01–M06 及全部适用 U/A/C/T/E 项 → `validation/stage25_model_structure_checks.json`（18 次运行 total=1080、applicable=444、PASS=444、FAIL=0）
- 扩展：`validation/stage25_extra_tests.json`（81/81）
- 浏览器：`validation/stage25_browser_qa_report.json`（46/46 PASS）
- Blender：`validation/stage25_blender_geometry_report.json`（9 collection / 1594 对象 / 29 检查 PASS；blend SHA256 在报告内）
- 文档一致性：`tests/stage25_check_documents.mjs` → `validation/stage25_document_check_report.json`
- 截图：`renders/stage25/views/CMP_standard_overview.png`、`CMP_animation_t6.5.png`
- 哈希：standard `1b3e315f` / wide `22cb8283`

## 常见误区

- 为综合场景另写一套建模代码（应组合既有模块，M05）。
- 组合后出现重复 ID / 关系引用断裂（composer/build 会检测，M01/M06）。
- 因检查全通过而声称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 或“工程验证通过”。

## 未解决（详见知识文档 §15）

综合场景仅“梁桥+平原河流”单一组合（GAP-180）；通用模块尚无跨领域真实项目集成（GAP-181）；无精确碰撞检测；无任何工程计算/规范审查。