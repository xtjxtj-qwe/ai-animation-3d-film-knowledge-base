# BRDG-12 桥梁与道路、河流、山地的组合（课程导读）

> Stage 25 · 桥梁基础第三阶段 ｜ 完整知识文档：`knowledge/stage25/BRDG-12_桥梁与道路河流山地组合.md` ｜ 场景：`ENVP` / `ENVV` / `ENVU` ｜ 真实性等级 STRUCTURE_VALIDATED（地形/水文/道路为教学近似）。

## 本课学什么

1. **三种环境场景**：
   - `ENVP` 平原河流（219 构件）：两岸平坦地形 9 patch + 河道（河床/河岸/水面）+ 左右引道 48 构件 + 周边 11；P1 位于水中。
   - `ENVV` 山谷跨越（301 构件）：17 段起伏剖面（谷底 -9600、山顶 +2000）+ 谷底河 + 三跨 3×12000 高墩梁桥 + 引道/边坡防护/隧道洞门/植被。
   - `ENVU` 城市道路衔接（248 构件）：平原河道 + 主线引道 + 两条横向交叉道路 + 建筑 8 + 路灯 6 + 滨河步道 + 行道树。
2. **通用模块**：`GEN-ROAD-01`（道路横断面/纵坡/横坡/标线）、`GEN-WAT-01`（河床/河岸/水面/净空/水中墩）、`GEN-TER-01`（分段地形/高度查询/结构—地形适配）、`GEN-CMP-01`（场景组合）。
3. **空间融合校验**：`E01–E08` —— 地形为实体分块、水位介于河床与岸顶、桥面高于水面、基础嵌入河床/地形不悬空、桥面板不穿地、引道与桥面高程/宽度/坡度衔接、引道外端落在地形上、周边设施齐全且全为三维实体（禁止背景图占位）。
4. **教学近似说明**：平原/城市地形为“平坦阶地 + 中间河槽 patch”近似；山谷为 17 段线性剖面；均非真实 DEM/测绘/水文数据。

## 关键文件与证据

- 模型：`src/core/stage25/bridge_environment.js`（`BRDG-M12`）+ `src/core/stage25/generic/{road_generator,water_river,terrain,scene_composer}.js`
- 检查：E01–E08 → `validation/stage25_model_structure_checks.json`（全 PASS）
- 复用：`REGR-ENV-*`、`REUSE-STRUCT-ENVP-ANIM`、`REUSE-DECK-ENVV` → `validation/stage25_extra_tests.json`
- 浏览器：`validation/stage25_browser_qa_report.json`（三场景 load/layer/explode/variant PASS）
- 截图：`renders/stage25/views/ENVP_standard_overview.png`、`ENVV_standard_overview.png`、`ENVU_standard_overview.png`
- 哈希：ENVP `a2c21364`/`180c4c37`；ENVV `7efd2cbf`/`e009f81c`；ENVU `f8223d27`/`3a30db12`

## 常见误区

- 用平面图片/背景贴图充当环境（`E01/E08` 会失败）。
- 河槽内基础按两岸阶地校核导致误判悬空（应按河床顶面，`E04`）。
- 水面高于岸顶/低于河床、引道与桥面标高或车道宽不一致（`E02/E05`）。

## 未解决（详见知识文档 §15）

无真实 DEM/GIS/水文；道路无平竖曲线/超高/视距/排水；环境类型有限、无动态元素（GAP-177）。