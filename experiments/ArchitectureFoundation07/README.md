# ArchitectureFoundation07 · ARCH-19 楼盖体系与楼板类型（Stage 22）

> 分支 `learning/architecture-foundation-07`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`（ARCH-18 正式归档后 HEAD）；技术审核基线 `a92d8893b7ba2d1ecc5dbd768df8201934851aab`。阶段状态：**正式通过 / 已归档**（正式审核通过日期：2026-12-16；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准）。真实性等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。本阶段只做建筑楼盖体系的基础学习、参数化几何/关系建模与验证，不做承载力/配筋/冲切/施工阶段设计计算或规范符合性结论。

## 1. 交付内容
- 八课：`lessons/ARCH-19-01.md`～`ARCH-19-08.md`，术语表 `lessons/GLOSSARY.md`。
- 八份知识文档（每份 11 节）：`knowledge/01_floor_system_classification.md`～`08_modeling_errors_and_checks.md`。
- 唯一参数源：`config/floor_system.js`（schema `arch19-floor-v1`，standard/wide 两套教学参数，10 行跨度—板厚/梁高量级表，判别阈值仅教学辅助）。
- 统一数据模型：`src/core/model19.js`（六场景独立构件/关系/洞口/分区/哈希）；判别器 `src/core/classifier.js`；检查 `src/validation/checks.js`；动画状态 `src/core/simulation19.js`。
- 六类独立综合场景：A 普通梁板式、B 单向/双向板对比、C 单向肋/井字/密肋、D 无梁楼盖（Flat Plate/柱帽/局部加厚板）、E 压型钢板组合楼板、F 预制空心板/叠合板。支持独立查看与 `src/scenes/compare.html` 统一对比视图。
- 交互场景：`src/scenes/index.html` + `scene.js`（Three.js）+ `src/ui/panel.tsx`（React+TS 面板，打包为 `control_panel.bundle.js`），六场景/双变体/进度/视角切换。
- 图纸：`drawings/` 9 张 SVG（六场景平面/剖面、压型钢板与预制板典型剖面、综合对照）。
- 教学动画：`renders/ARCH19_floor_system_lesson.mp4`（12.0s / 360 帧 / 30fps / 1280×720 / H.264），A/C/E 三体系固定相机真实构件装配；关键帧 `renders/keyframes/`，采样帧 `renders/video_frames/`，视图 `renders/views/`。
- 资产：`assets/model_dump.json`、`assets/ARCH19_floor_library.blend`。
- 验证与真实日志：`validation/*.json`、`logs/*.log`。
- 报告与接口：`STAGE22_REPORT.md`、`CONVENTIONS.md`、`tests/README.md`、本 README。

## 2. 复现命令（在 experiments/ArchitectureFoundation07 下执行）
```
node tests/run_model_checks.js
node tests/run_variant_tests.js
node tests/run_node_tests.js
node tests/run_negative_tests.js
node tests/run_hash_tests.js
node tests/run_progress_tests.js
node tests/export_model_dump.mjs
node tests/generate_drawings.mjs
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests/blender_build_check.py
node tests/capture_scene.mjs
.\node_modules\.bin\remotion.cmd render src/remotion/index.tsx FloorSystemLesson renders/ARCH19_floor_system_lesson.mp4 --browser-executable="C:\Program Files\Google\Chrome\Application\chrome.exe" --codec=h264 --crf=16 --concurrency=1
node tests/check_video.mjs
node tests/check_document_consistency.mjs
node tests/write_render_manifest.mjs
node tests/final_audit.mjs
```
依赖复用环境已安装的 `react/react-dom/remotion/esbuild/typescript`（本目录 `node_modules` 为不入库的共享目录接入）；浏览器检查用本地 Chrome headless CDP（端口 9407）。

## 3. 六场景与参数变体
| 场景 | 内容 | standard 构件/关系/洞口 | standard hash | wide hash |
|---|---|---|---|---|
| A | 梁板式楼盖：柱/主梁/次梁/边梁/板/面层 + 楼梯/管线洞口 | 14 / 24 / 2 | `11d1a128` | `23e1b98c` |
| B | 单双向板 5 样本：两边/四边/三边/长短跨比 | 40 / 55 / 0 | `f1df52a1` | `0e33878b` |
| C | 单向肋 / 井字梁 / 密肋三子体系 | 53 / 147 / 0 | `6b720092` | `f7fb19ea` |
| D | 无梁楼盖：Flat Plate / 柱帽 / 局部加厚板 | 37 / 34 / 0 | `0a87efaf` | `779a3b3c` |
| E | 压型钢板组合楼板：钢柱/梁/钢板/肋/栓钉/叠合层 | 59 / 84 / 0 | `4c82f18c` | `a4d464ed` |
| F | 预制空心板（16 void）与叠合板/板缝/叠合层 | 27 / 52 / 16 | `89a9d31a` | `f1e0c29d` |

wide 的 A/B/C/D/F 构件与关系数与 standard 相同但尺寸参数不同（哈希均不同），E 因肋/栓钉数量随参数变化为 67/95；两变体均通过同一套检查。

## 4. 验证结果摘要（以 `validation/*.json` 为准）
- 模型检查：standard 63/63 PASS、wide 63/63 PASS（合计 126/126；NOT_APPLICABLE 单列，不计 PASS；必需构件缺失 FAIL）。
- 负向测试 20/20；Node 22/22；哈希 18/18；参数变体 126/126；进度状态 7/7。
- Blender：6 场景 230 对象，拓扑/尺寸/非流形检查通过（`validation/blender_geometry_report.json`）。
- 浏览器 QA：29/29，7 张截图（A～F + 对比视图），无页面错误。
- 视频：10/10（12.0s / 360 帧 / 1280×720 / 30fps；无 ≥0.5s freezedetect；A/C/E 固定相机对象几何逐帧变化 119/119 pairs；SHA256 与清单绑定）。
- 文档一致性检查 8/8；最终审计见 `validation/final_audit.json` 与 `logs/final_run_ARCH19.log` / `logs/final_audit.log`。

## 5. 真实性等级、GAP 与边界
- 真实性等级 **STRUCTURE_VALIDATED**：通过几何、结构关系、支承路径、装配层次、参数变体、确定性哈希与表达检查；不含任何工程承载力/物理计算。
- 历史 GAP-123～148 保持 OPEN；本阶段新增 **GAP-149～156**（全部 OPEN，见 `00_Overview/GAPS.md`）。GAP-114 保持 OPEN（ARCH-19 尚未独立审核归档，不提前关闭）。
- 未验证：结构承载力/稳定/变形/裂缝/冲切/疲劳、配筋与节点锚固、抗震/防火/耐久、施工阶段结构验算、组合梁/栓钉承载力、吊装/脱模、规范符合性；不得把本课程模型作为工程设计或施工依据。
- 保护：不修改 `main`、ARCH-01～18 历史成果与跨领域统一验收标准；未新建项目目录或额外分支。

## 6. 状态与后续
ARCH-19 已通过独立技术审核，阶段状态为 **正式通过 / 已归档**（正式审核通过日期：2026-12-16；技术审核基线 `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD）。归档仅同步状态、报告、索引、路线图与 CHANGELOG，不修改模型源码、参数、几何、视频、图纸、测试源码与既有技术验证结果；真实性等级保持 **STRUCTURE_VALIDATED**，GAP-123～148 保持 OPEN，GAP-149～156 全部保持 OPEN。归档前历史状态记录（仅历史记录，非当前状态）：归档前状态：**开发完成 / 待独立审核**。文档与代码索引见 `00_Overview/INDEX.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/CHANGELOG.md`；完整归档记录见 `STAGE22_REPORT.md` §12。