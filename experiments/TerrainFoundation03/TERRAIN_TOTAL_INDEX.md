# 地形知识体系总索引（Stage 26 / Stage 27 / Stage 28）

> 本文件为 Stage 28 新建的**地形知识体系当前总索引**；Stage 26/27 原有目录与各自 `TERRAIN_TOTAL_INDEX.md` 保持只读，不修改。  
> 状态区分：Stage 26、Stage 27 = 独立审核通过，正式归档完成；Stage 28 = 研究/课程设计完成（第一阶段），未写核心代码，未正式归档，等待独立审核。  
> 研究日期：2026-12-17；分支 `learning/terrain-foundation-03`；基线 `4de651edad276a6929c2a1520d9ae227efaaef53`。

## 1. 阶段总览

| 阶段 | 主题/课程 | 状态 | 目录 | 真实性等级 | GAP |
|---|---|---|---|---|---|
| Stage 26 | TERR-01～03 地形基础与数据表达 | 独立审核通过，正式归档完成（2026-12-17） | `experiments/TerrainFoundation01/` | GEOMETRY_VALIDATED | GAP-182～190 OPEN |
| Stage 27 | TERR-04～06 峡谷/悬崖/陡坡、河流/湖泊/海岸、岩石/土壤/地表材质 + TASK-A/B/C + DEM-XY-01 | 独立审核通过，正式归档完成（2026-12-17） | `experiments/TerrainFoundation02/` | GEOMETRY_VALIDATED | GAP-182～190 OPEN（183/189 等更新进展但不关闭） |
| Stage 28 | TERR-04～06 之后的自然过程：地貌侵蚀与沉积（研究/课程设计第一阶段） | 研究/课程设计完成，未写核心代码，未正式归档，等待独立审核 | `experiments/TerrainFoundation03/` | R0_RESEARCH | 新增 GAP-191～200 OPEN；GAP-182～190 OPEN |
| 后续建议 Stage 29～35 | ERO-01～07（平台/单一过程/搬运沉积/复杂演化/三维动画） | 未启动（需 Stage 28 独立审核与后续任务书） | 未创建实现目录 | 未验证 | 沿用/跟踪 GAP-191～200 |

## 2. Stage 28 阶段文档

- 入口与规范：`experiments/TerrainFoundation03/README.md`、`CONVENTIONS.md`
- 全面研究：`STAGE28_RESEARCH.md`（六大模块 A～F；质量守恒/高度场/尺度/真实性边界）
- 工具调研：`STAGE28_TOOLS.md`（Blender、Houdini HeightField、Gaea、World Machine、Landlab、Fastscape、Badlands、Three.js + BlenderGIS/WhiteboxTools/RichDEM/AeoLiS/iSOSIA/GOSPL）
- 算法研究：`STAGE28_ALGORITHMS.md`（Hydraulic、Thermal Relaxation（图形学休止角松弛，非地貌学热侵蚀）、Stream Power、Sediment Transport、Aeolian、Slope Failure、Glacial + Flow Routing/Coastal；公式/变量/单位/真实性与 `R-xx` 引用）
- 学术参考资料：`STAGE28_REFERENCES.md`（R-01～R-18：论文/作者/年份/DOI 或链接/支持公式/适用范围，关联算法章节）
- 课程体系：`STAGE28_CURRICULUM.md`（五层能力；ERO-01～07 七门课程 × 10 项要素；Stage 28-R1/R2/R3）
- 技术 GAP：`GAPS/STAGE28_GAP.md`（GAP-191～200 全部 OPEN）
- 后续路线：`STAGE28_ROADMAP.md`（建议 Stage 29～35、门槛、风险与禁止事项）
- 证据索引：`evidence/EVIDENCE_INDEX.md`
- 文档一致性检查：`tests/check_stage28_docs.mjs` → `validation/stage28_docs_check.json`

## 3. 地形知识体系课程索引

### 3.1 已归档（Stage 26/27）

- **Stage 26（TERR-01～03）**：坐标/高程/数据清洗/坡度坡向/等高线/垂直夸张；9 种参数化地貌与形态规则；规则网格/TIN/LOD/2×2 分块；详见 `experiments/TerrainFoundation01/README.md`、`reports/STAGE26_REPORT.md`、原 `TERRAIN_TOTAL_INDEX.md`。
- **Stage 27（TERR-04～06）**：峡谷/悬崖/陡坡；河流/湖泊/海岸；岩石/土壤/地表材质；TASK-A 真实 DEM（Copernicus GLO-90 / Open-Meteo，17×17 Mount Rainier）与 DEM-XY-01 非等距修正（dx=190.332348 m、dy=276.35 m、单格面积 \(52{,}598.3443698\ \text{m}^2\)、范围 \(3045.317568\times4421.6\ \text{m}\)、256 单元总面积 \(13{,}465{,}176.1586688\ \text{m}^2\)、289v/512t、`cell_size_m=null`）；TASK-B 网格进阶；TASK-C 跨模块组合；详见 `experiments/TerrainFoundation02/README.md`、`reports/STAGE27_REPORT.md`、原 `TERRAIN_TOTAL_INDEX.md`。

### 3.2 研究/课程设计（Stage 28，待独立审核）

| 课程单元 | 层级 | 主题 | 后续建议阶段 |
|---|---|---|---|
| ERO-01 | L1 | 地貌侵蚀基本原理与高度场守恒 | Stage 29 |
| ERO-02 | L2+L3 | 水力侵蚀、河流地貌与泥沙输运 | Stage 30 |
| ERO-03 | L2+L4 | 坡面重力再分配与休止角松弛（含滑坡与泥石流稳定性入门） | Stage 31 |
| ERO-04 | L2+L3 | 风力侵蚀、沙丘形成与迁移 | Stage 32 |
| ERO-05 | L2+L4 | 冰川运动与冰川侵蚀 | Stage 33 |
| ERO-06 | L2+L4 | 海岸侵蚀、岸线变化与沉积 | Stage 34 |
| ERO-07 | L5 | 侵蚀沉积三维表现与综合动画 | Stage 35 |

> 课程详细内容、10 项要素与真实性要求见 `STAGE28_CURRICULUM.md`；本表只是导航，不代表课程已实施。

## 4. 与 Stage 26 / Stage 27 的关联

- Stage 28 以 Stage 26 的坐标/网格/地形数据基础与 Stage 27 的静态地形/水体/材质/真实 DEM 非等距网格为初始条件/验证边界；
- 继承 Stage 27 DEM-XY-01：非等距 dx/dy 必须进入后续面积、坡度、流向、通量计算，不得回退到统一 `cell_size_m`；
- GAP-183（投影/基准）、GAP-189（真实 DEM 仅采样/管线验证）、GAP-185/186/188/190 等保持 OPEN，不因 Stage 28 研究自动关闭；
- 保护：Stage 26/27 源码、模型、参数、资产、测试与归档文档在 Stage 28 分支中零修改。

## 5. 与机械、桥梁基础通用模块的关联

| 领域/模块 | 可借鉴/接口 | Stage 28 边界 |
|---|---|---|
| 机械基础（MechanicalCamFollower01 等） | 坐标/单位/参数溯源、确定性、几何验证、证据与报告规范 | 不把机械运动学/动力学等级借用到地貌；不开发机械耦合 |
| 桥梁基础（Stage 23～25、`GEN-ROAD/GEN-WAT/GEN-CMP/GEN-ASM/GEN-KIN`） | 通用适配器只读组合方法；Stage 27 TASK-C 已建立 terrain+road+river+CMP 基础接口；未来保留高度场版本/坐标/质量账本/真实性标签接口 | 不开发/不修改道路、桥梁、隧道模块；不把侵蚀过程纳入桥梁工程规范/等级；不越界修改既有通用模块 |
| `GEN-TER`（Stage 26/27 地形扩展） | 只读复用网格/数据契约方法 | 不修改原模块命名空间/行为；未来扩展单独评审 |

## 6. 阶段状态与真实性规则

- Stage 28 = **R0_RESEARCH**；无核心模拟代码、无新增 Blender/Three.js 技术资产、无物理验证；
- Stage 26/27 = `GEOMETRY_VALIDATED`；不得提升到 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED`；
- Stage 28 文档一致性检查 PASS 仅证明文档/字段/GAP/保护一致，不冒充技术测试；
- 未通过 Stage 28 独立审核前不启动 Stage 29、不写核心代码、不归档 Stage 28。