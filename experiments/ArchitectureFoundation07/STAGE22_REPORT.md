# STAGE22_REPORT · ARCH-19 楼盖体系与楼板类型

> 阶段：第二十二阶段 Stage 22；课程：ARCH-19 楼盖体系与楼板类型；分支：`learning/architecture-foundation-07`；基线 HEAD：`73b9ee779260e49f55a93ce3fdb98e60449a28c3`（ARCH-18 正式归档后 HEAD）；技术审核基线 HEAD：`a92d8893b7ba2d1ecc5dbd768df8201934851aab`。阶段状态：**正式通过 / 已归档**（正式审核通过日期：2026-12-16；独立技术审核结论：正式通过；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准）。真实性等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。

## 1. 目标与范围
按任务书完成楼盖体系基础学习与参数化建模：先研究真实构造概念，再建立唯一参数源与统一数据结构，形成八课、术语表、八份知识文档、六类独立场景、图纸、Blender 资产、Three.js/React 交互场景、约 12 秒 Remotion 教学动画与完整真实验证证据链。只做几何/结构关系/表达验证，不做承载力/配筋/冲切/施工阶段设计计算或规范符合性结论。

## 2. 工作包交付
- **WP-A 资料研究与课程**：`lessons/ARCH-19-01.md`～`08.md`、`lessons/GLOSSARY.md`；`knowledge/01_floor_system_classification.md`～`08_modeling_errors_and_checks.md`（每份 11 节：学习目标、基本原理、真实构件组成、典型构造、三维建模方法、参数和量级、常见错误、已验证内容、教学假设、未验证内容、参考资料与来源链接）。参考来源为机构/大学公开资料与标准名称概念核对，未编造条文号或设计数值。
- **WP-B 参数化模型与资产**：`config/floor_system.js`（唯一参数源，standard/wide）、`src/core/model19.js`、`src/core/classifier.js`、`src/validation/checks.js`、`assets/model_dump.json`、`assets/ARCH19_floor_library.blend`。六类独立场景 A～F；每个场景独立参数、构件清单、关系清单、洞口、检查与哈希。
- **WP-C 验证、图纸与表达**：`src/core/simulation19.js`、`src/scenes/{index.html,scene.js,compare.html,control_panel.bundle.js}`、`src/ui/panel.tsx`、`src/remotion/index.tsx`、`drawings/*.svg` 9 张、`renders/ARCH19_floor_system_lesson.mp4`、`renders/views/` 7 张、`renders/keyframes/` 13 张、`renders/video_frames/` 18 张采样；Blender/浏览器/视频脚本与报告。
- **WP-D 知识库集成**：`README.md`、本报告、`CONVENTIONS.md`、`tests/README.md`；`00_Overview/{INDEX,MULTI_DOMAIN_3D_LEARNING_ROADMAP,CHANGELOG,GAPS}.md` 同步（仅在阶段完成后更新，不触碰 ARCH-01～18 成果与历史 GAP 状态）。

## 3. 八门课程完成情况
| 课程 | 内容 | 状态 |
|---|---|---|
| ARCH-19-01 | 楼盖体系概论与基本组成 | 完成 |
| ARCH-19-02 | 单向板与双向板（含判别器与误判说明） | 完成 |
| ARCH-19-03 | 梁板式楼盖与主次梁体系 | 完成 |
| ARCH-19-04 | 肋梁楼盖与井字梁楼盖（含密肋） | 完成 |
| ARCH-19-05 | 无梁楼盖（Flat Plate/Flat Slab/柱帽/局部加厚，冲切仅概念） | 完成 |
| ARCH-19-06 | 压型钢板组合楼板（含典型截面 SVG） | 完成 |
| ARCH-19-07 | 预制楼板（空心板/叠合板/板缝/支承） | 完成 |
| ARCH-19-08 | 楼盖体系综合建模与验证 | 完成 |
八课全部完成，配术语表 `GLOSSARY.md` 与八份知识文档；均通过文档一致性检查。

## 4. 六类独立场景明细（standard / wide）
| 场景 | 包含内容与关系 | standard 构件/关系/洞口/hash | wide 构件/关系/洞口/hash |
|---|---|---|---|
| A 普通梁板式 | 6 柱、2 主梁、2 边梁、2 次梁、板、非结构面层；楼梯/管线洞口；support/adjacent/opening_in 关系 | 14 / 24 / 2 / `11d1a128` | 14 / 24 / 2 / `23e1b98c` |
| B 单双向板对比 | 5 块独立板（两边/四边/三边/长短跨），每块含板、边梁、角柱、支承关系与判别标签 | 40 / 55 / 0 / `f1df52a1` | 40 / 55 / 0 / `0e33878b` |
| C 肋梁/井字/密肋 | `C_ONE_WAY`/`C_WAFFLE`/`C_DENSE` 三区：4 角柱、边界梁、面板、单向/双向/密肋 | 53 / 147 / 0 / `6b720092` | 53 / 147 / 0 / `f7fb19ea` |
| D 无梁楼盖 | `D_PLATE`/`D_CAPITAL`/`D_DROP`：柱板直接连接、柱帽、柱托板/局部加厚板、无普通梁 | 37 / 34 / 0 / `0a87efaf` | 37 / 34 / 0 / `779a3b3c` |
| E 组合楼板 | 4 钢柱、5 钢梁、压型钢板底、30/35 肋、18/21 栓钉、混凝土叠合层、support/embedded_in/assembly | 59 / 84 / 0 / `4c82f18c` | 67 / 95 / 0 / `a4d464ed` |
| F 预制楼盖 | `F_HOLLOW`（4 空心板+16 void+支承梁柱）与 `F_COMP`（4 叠合底板+3 板缝+叠合层+支承梁柱） | 27 / 52 / 16 / `89a9d31a` | 27 / 52 / 16 / `f1e0c29d` |
每个场景可由 `src/scenes/index.html?scene=X` 独立查看，并可在 `compare.html` / `renders/views/compare_view.png` 统一对比。

## 5. 几何检查与结构关系检查
- 检查定义 33 项：OV01～06 通用（schema/单位/等级/坐标系、ID 与关系引用、bbox/size 一致性、教学标签、结构/非结构分类且非结构不得作 support 源、确定性哈希）；A01～06；B01～04；C01～04；D01～03；E01～04；F01～06。
- 结果（`validation/model_structure_checks.json`）：standard 各场景适用项 12/10/10/9/10/12 = **63/63 PASS**；wide 同样 **63/63 PASS**；FAIL=0，NOT_APPLICABLE=135 单列且不计 PASS。每个必需构件缺失直接 FAIL。
- 参数变体（`validation/variant_test_results.json`）：两变体同一规则 **126/126 PASS**，`ok=true`；哈希差异因尺寸/数量参数不同逐场景成立。
- 检查规则修正记录：B03 由缓存 size 改为 bbox 重算；OV03 增补 size==bbox 跨度校验；F02 支承重叠改为 X 向且覆板宽≥90%；C 默认双向肋；D02 柱帽区允许角柱直接支承板等，均保持/强化标准而非降低。

## 6. 负向测试与专项验证
- 负向测试 20/20 捕获预期 FAIL（`validation/negative_test_results.json`）：NEG-01～04 A（删板、板抬高 50、删板-主梁关系、洞口出界）；NEG-05～07 B（删北边梁、改板几何、改标签）；NEG-08～10 C（删肋、肋下移 40、删肋-边梁关系）；NEG-11～12 D（删柱、局部加厚顶下移 30）；NEG-13～15 E（删栓钉、叠合层下移 20、栓钉下移 10）；NEG-16～20 F（空心板抬高、删 void、空心板错位、叠合层抬高、删叠合梁-柱关系）。
- Node 测试 22/22（`validation/node_test_results.json`）：单位/坐标、变体、六场景、量级、判别器 7 边界案例、洞口、B5 样本、C/D 三体系、E 肋向/叠合层、F void/叠合层、哈希确定性/变体差异、教学标记、关系类型。
- 哈希 18/18（`validation/hash_test_results.json`）：同参两次一致、standard/wide 哈希不同、双变体检查通过。
- 进度状态 7/7（`validation/progress_state_tests.json`）：A/C/E 在固定相机下无 camera 参数，状态函数随 t 真实变化；C 场景尾部调整 slab 相位到 1.00 消除静止段。
- Blender 检查（`validation/blender_geometry_report.json`）：6 场景 **230 对象**，拓扑（8 顶点/6 面）、尺寸回读误差≤1e-4m、无非流形边，`ok=true`，输出 `assets/ARCH19_floor_library.blend`。
- 浏览器 QA（`validation/browser_qa_report.json`）：**29/29 PASS**，含六场景双变体 counts/hash 与 Node 一致、WebGL nonBackgroundRatio>0.035 且 glError=0、5 视角、React 面板选择切换 E/wide、进度 A/C/E 可见数变化、统一对比视图 6 卡片、零页面错误；截图 7 张 SHA 记录于 `scene_screenshots.json`。
- 视频检查（`validation/video_render_report.json`、`video_frame_object_evidence.json`）：**10/10 PASS**；H.264 1280×720 30fps 360 帧 12.0s；13 关键帧/18 采样帧互异；freezedetect 0 命中；A/C/E 三章各 119/119 帧对对象几何发生变化（`camera_motion_used=false` 的固定正交相机模型）；视频 SHA256 与报告/渲染清单一致。

## 7. 参数与量级
唯一参数源 `config/floor_system.js`：standard 柱网 6000、wide 7500 等两套参数；`spanThicknessGuide` 覆盖梁板式、单向/双向板、单向肋梁、井字梁/密肋、无梁平板/柱帽/局部加厚、压型钢板组合板、空心板、叠合板等 10 行量级关系，每行注明体系、跨度、厚度/梁高、比例、来源/教学假设与适用限制；明确不是普遍规范比例、不用于配筋或承载力设计。判别器阈值 3.0 标注 `thresholdAuxiliary:true`，仅作教学辅助。

## 8. 真实性等级
由以下证据推导为 **STRUCTURE_VALIDATED**（包含 GEOMETRY_VALIDATED）：六场景构件/关系/几何尺寸与标高检查通过、支承/装配/洞口/嵌入关系可查询、负向测试可捕获真实错误、参数变体与哈希确定、Blender/Three.js/Remotion 表达与模型同源。未达到 PHYSICS_VALIDATED / ENGINEERING_VALIDATED：没有材料本构、荷载组合、内力/变形/承载力/冲切/疲劳计算或规范符合性验证。

## 9. GAP 状态
- 历史 GAP-123～148 全部保持 **OPEN**，未关闭、未改写、未重编号；GAP-114 保持 OPEN。
- 本阶段新增 GAP（登记于 `00_Overview/GAPS.md`，全部 **OPEN**）：
  - GAP-149：全部几何/材料参数为教学假设，无工程勘察、设计或产品依据。
  - GAP-150：未做结构承载力/稳定/变形/裂缝/冲切/配筋/抗震/防火/耐久及规范符合性计算。
  - GAP-151：单双向板判别器阈值与边界分类为教学简化，未验证连续板/不规则边界/塑性重分布。
  - GAP-152：楼板洞口仅少量矩形样本与空心板 void，未建完整楼梯间/电梯井/设备洞口及加强构造。
  - GAP-153：压型钢板组合楼板仅几何层次与栓钉嵌入示意，未做组合梁/栓钉抗剪/施工阶段/防火验算。
  - GAP-154：预制空心板/叠合板为简化 AABB/圆柱空洞表达，未做预应力、吊装、脱模、接缝耐久与图集符合性。
  - GAP-155：无梁楼盖柱帽/托板/局部加厚仅几何与连接关系，未做冲切承载力、抗剪与配筋验算。
  - GAP-156：未做像素级运动学/跨 GPU 差异/工程 BIM 交换与性能评估；真实性等级保持上限 STRUCTURE_VALIDATED。

## 10. 已验证 / 教学假设 / 未验证
- **已验证**：六场景几何尺寸/标高/对位、构件与关系完整性、支承/装配/孔洞/嵌入语义、分类与非结构约束、参数变体、确定性哈希、负向检查有效性、Blender 几何、浏览器 WebGL/交互/对比视图、视频编码/帧/无冻结/逐帧对象几何变化、文档与证据链一致性。
- **教学假设**：所有参数（柱网、梁柱截面、板厚、肋高肋距、柱帽/托板、钢板/栓钉、预制板/孔洞/板缝/支承长度）、材料类别、边界理想化、动画阶段插值、洞口 25% 面积检查阈值、判别阈值 3.0 等，均逐构件/文档标记。
- **未验证**：任何工程物理/结构计算、承载力/配筋/冲切/抗震/防火/耐久、施工阶段与吊装、真实规范条文符合性、真实 BOM/算量与工程 BIM；禁止将本阶段模型用于设计、施工或安全判断。

## 11. 阶段保护与提交
- 分支 `learning/architecture-foundation-07` 从 `73b9ee779260e49f55a93ce3fdb98e60449a28c3` 创建；未修改 `main`、ARCH-01～18 历史目录（尤其 ARCH-18 正式归档成果）、跨领域统一验收标准、历史 GAP 编号/状态；未重渲 ARCH-18；未启动 ARCH-19 之外内容，未创建新分支/额外项目目录；未跟踪 `.miora` 文件未提交。
- 本报告与 README、文档一致性检查、渲染清单、最终审计共同构成 ARCH-19 开发完成阶段的证据链；独立技术审核已正式通过，正式归档记录见 §12。提交 SHA 与最终 HEAD 以 GitHub `learning/architecture-foundation-07` 分支与 SHA 回填提交记录为准。

## 12. 正式归档记录（ARCH-19-ARCHIVE-01）

- **正式归档状态**：**正式通过 / 已归档**（独立技术审核结论：正式通过；正式审核通过日期：2026-12-16）。
- **技术审核基线 SHA**：`a92d8893b7ba2d1ecc5dbd768df8201934851aab`（Stage 22 / ARCH-19 完整实现提交，独立技术审核通过版本）。
- **正式归档提交 SHA**：`f89887dd3e7973a8674c49ab800c38f3645eaab0`（第一次提交：归档状态、报告、索引、路线图与 CHANGELOG 同步）。
- **SHA 回填提交**：第二次提交，将第一次归档提交 SHA 回填至本报告、`README.md`、`INDEX.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 与 `CHANGELOG.md`；该提交即分支最终 HEAD，具体 SHA 以 `git rev-parse HEAD` 为准。
- **归档日期**：2026-12-16。
- **归档范围**：仅同步 `STAGE22_REPORT.md`、`README.md`、`00_Overview/INDEX.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/CHANGELOG.md`，以及为留存检查证据而由真实执行产生的文档一致性报告与日志；不重新开发模型、不重跑技术测试、不重渲视频、不修改既有技术验证结果。
- **归档保护范围**：`main` 未修改；ARCH-01～18 历史实验目录与归档成果未修改；ARCH-19 模型源码、参数配置、六类场景模型、验证规则与测试源码、Blender 文件、SVG 图纸、MP4 视频、渲染截图、逐帧证据与其余 JSON 验证结果均未修改；跨领域统一验收标准未修改；历史 GAP 编号与状态未修改；未创建新分支或项目目录，未开始 ARCH-20 或其他领域课程。
- **最终技术指标与视频 SHA256（沿用归档前权威结果，未重跑、未改写）**：模型检查 standard 63/63 + wide 63/63（126/126）、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender 6 场景 230 对象、浏览器 29/29、视频检查 10/10、最终审计 24/24；`renders/ARCH19_floor_system_lesson.mp4` SHA256 `14285f6cf010607a6ade619f6177e4a5ba1e60f6a8114bbcf4004f5d49782724`（12.0 s / 360 帧 / 1280×720 / 30fps / H.264）。
- **真实性等级**：保持 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED），未提升为 PHYSICS_VALIDATED 或 ENGINEERING_VALIDATED。
- **GAP 状态**：**GAP-149～156 全部保持 OPEN**；历史 GAP-123～148 全部保持 OPEN；GAP-114 保持 OPEN；未关闭、合并、重编号或删除任何 GAP。
- **分支与目录**：沿用 `learning/architecture-foundation-07` 与 `experiments/ArchitectureFoundation07/`。
- **归档前历史状态记录（仅历史记录，非当前状态）**：归档前状态：**开发完成 / 待独立审核**（2026-12-16 独立技术审核通过后更新为正式通过 / 已归档）。
- **文档一致性检查口径说明**：`validation/document_consistency_report.json` 与 `logs/document_consistency.log` 中保留的 **8/8 PASS** 为 ARCH-19 正式归档前的文档一致性检查口径（验证归档前未提前声称归档及归档前技术证据链），仅作为归档前历史检查证据保留，不再作为归档后状态一致性的独立证据；归档后正式归档状态一致性以独立归档状态审计 `validation/archive_consistency_report.json` 与 `logs/archive_consistency.log` 为准。