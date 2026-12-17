# Stage 28 证据索引（TerrainFoundation03）

> 状态：研究/课程设计完成（第一阶段），未正式归档，等待独立审核；真实性 **R0_RESEARCH**。  
> 本索引记录文档、工具链接核验、保护检查与文档一致性结果，不等同于技术模拟验证。  
> 核验日期：2026-12-17（Asia/Shanghai）。

## 1. 研究文档证据

| 证据 | 路径 | 说明 |
|---|---|---|
| 阶段入口/状态 | `README.md` | Stage 28 范围、交付、结论、保护约束 |
| 约定 | `CONVENTIONS.md` | R0/P0～P3 真实性标签、字段、保护与 SHA 规则 |
| 全面研究报告 | `STAGE28_RESEARCH.md` | 模块 A～F、质量守恒/高度场、与 Stage 26/27/通用模块关联 |
| 工具调研 | `STAGE28_TOOLS.md` | 14 个工具/项目核验：官方/GitHub、许可证、维护、算法、输入输出、集成建议 |
| 算法研究 | `STAGE28_ALGORITHMS.md` | 7 种必需算法 + Flow Routing/Coastal 补充；公式/变量/单位/源汇修正、物理/经验/艺术分类、`R-xx` 引用 |
| 学术参考资料 | `STAGE28_REFERENCES.md` | 18 条 R-01～R-18：论文/著作名称、作者、年份、DOI 或核验链接、支持公式/概念、适用范围与算法章节关联；含无 DOI 历史文献说明 |
| 课程体系 | `STAGE28_CURRICULUM.md` | 五层能力、ERO-01～07 课程（10 项要素）、Stage 28-R1/R2/R3 |
| 技术 GAP | `GAPS/STAGE28_GAP.md` | GAP-191～200 全部 OPEN；GAP-182～190 保持 OPEN |
| 后续路线 | `STAGE28_ROADMAP.md` | 建议 Stage 29～35、验收门槛、风险与禁止事项 |
| 地形总索引 | `TERRAIN_TOTAL_INDEX.md` | Stage 26/27 归档 + Stage 28 研究 + 课程索引 + 跨模块关系 |

## 2. 外部链接核验记录（2026-12-17）

> 核验方式：官方页面/GitHub 页面访问与公开 README/LICENSE/元数据；维护状态和许可证可能随时间变化，后续集成前需重核。

| 项目 | 官方/GitHub 链接 | 许可证/核验要点 |
|---|---|---|
| Blender | https://www.blender.org/ ; https://github.com/blender/blender ; https://www.blender.org/about/license/ | GPL；官方持续维护；无原生科学侵蚀求解器 |
| Houdini HeightField | https://www.sidefx.com/docs/houdini/heightfields/index.html | SideFX 商业闭源；HeightField Erode/Hydro/Thermal/Flow 工作流参考 |
| Gaea | https://quadspinner.com/gaea ; https://docs.quadspinner.com/ | QuadSpinner 商业闭源（Community 免费档）；EULA 限制无头/服务化自动化；仅参考 |
| World Machine | https://www.world-machine.com/ | 商业闭源（Basic 免费非商业、分辨率受限）；节点式侵蚀参考 |
| Landlab | https://github.com/landlab/landlab ; https://landlab.readthedocs.io/ | MIT；2026-12 活跃；流路由/SPL/扩散/沉积等组件 |
| Fastscape | https://github.com/fastscape-lem/fastscape ; https://fastscape.readthedocs.io/ | 顶层 BSD-3-Clause；Fastscapelib 组件 GPL-3.0（许可差异需注意） |
| Badlands | https://github.com/badlands-model/badlands ; https://badlands.readthedocs.io/ | LGPL-3.0/GPL-3.0 混合（按文件）；长期流域/沉积演化参考，依赖重 |
| Three.js | https://github.com/mrdoob/three.js ; https://threejs.org/ | MIT；2026-12-17 活跃；渲染/交互/QA，无侵蚀求解器 |
| BlenderGIS | https://github.com/domlysz/BlenderGIS | GPL-3.0；DEM/GeoTIFF 导入 Blender |
| WhiteboxTools | https://github.com/jblindsay/whitebox-tools ; https://www.whiteboxgeo.com/ | MIT 旧仓库已标 legacy；Next Gen 另仓；水文/地形预处理 |
| RichDEM | https://github.com/r-barnes/richdem | GPL-3.0；填洼/流向预处理；原仓库与维护 fork 需区分 |
| AeoLiS | https://github.com/openearth/aeolis-python ; https://aeolis.readthedocs.io/ | GPL-3.0；供给受限风沙输运过程参考 |
| iSOSIA | https://github.com/mBernAca/iSOSIA-3.4.7.c | 研究代码；许可证未核实，仅文献参考 |
| GOSPL | https://github.com/Geodels/gospl | 开源（需复核依赖/许可）；大尺度源—汇框架观察 |

## 2.1 学术参考资料核验记录（TASK-03，2026-12-17）

| 条目标识 | 主题 | DOI / 可核验链接 | 核验要点 |
|---|---|---|---|
| R-01 | Hydraulic Erosion | https://doi.org/10.1109/PG.2007.15 | Mei, Decaudin & Hu (2007)，PG 2007；支持浅水/水力侵蚀 GPU 流程 |
| R-02 | 图形学 Thermal Erosion / Relaxation | https://doi.org/10.1145/74333.74337 | Musgrave, Kolb & Mace (1989)，SIGGRAPH；术语历史用法（休止角/talus） |
| R-03 | 坡面非线性扩散输运 | https://doi.org/10.1029/1998WR900090 | Roering, Kirchner & Dietrich (1999)，WRR；坡面扩散近似边界 |
| R-04 | 地貌学热侵蚀/冻土术语 | https://doi.org/10.3133/ofr20131161 ; https://pubs.usgs.gov/publication/ofr20131161 | Jones et al. (2013)，USGS OFR 2013-1161；thermal erosion 与 thermokarst/abrasion/denudation 区分 |
| R-05 | Infinite Slope Stability | https://doi.org/10.3133/ofr20081159 | Baum, Savage & Godt (2008)，USGS TRIGRS；无限斜坡 FS 公式 |
| R-06 | Infinite Slope Stability | https://doi.org/10.1029/2009JF001321 | Baum, Godt & Savage (2010)，JGR Earth Surface；降雨入渗—失稳应用 |
| R-07 | Stream Power Law | https://doi.org/10.1029/1999JB900120 | Whipple & Tucker (1999)，JGR；\(E=KA^mS^n\) 与尺度边界 |
| R-08 | Meyer-Peter–Müller | 无 DOI（1948 IAHSR 会议论文）；经 R-09 交叉核对 | Meyer-Peter & Müller (1948)，pp. 39–64；MPM 原始关系 |
| R-09 | Meyer-Peter–Müller | https://doi.org/10.1061/(ASCE)0733-9429(2006)132:11(1159) | Wong & Parker (2006)，J. Hydraul. Eng.；修正拟合与阈值约定 |
| R-10 | Exner Equation | 无 DOI（1925 会议/期刊论文）；经 R-11 交叉核对 | Exner (1925)，Sitzungsberichte 134(IIa), 165–204；床面泥沙守恒 |
| R-11 | Exner Equation | https://doi.org/10.1029/2004JF000274 | Paola & Voller (2005)，JGR；广义 Exner/孔隙率/源汇 |
| R-12 | Bagnold Aeolian Transport | https://doi.org/10.1007/978-94-009-5682-7 | Bagnold (1941 原版；1971 Springer 重印版 DOI)；风沙阈值/通量 |
| R-13 | Aeolian Transport | https://doi.org/10.1088/0034-4885/75/10/106901 | Kok et al. (2012)，Rep. Prog. Phys.；现代风沙/粉尘综述 |
| R-14 | Glen's Flow Law | https://doi.org/10.1098/rspa.1955.0066 | Glen (1955)，Proc. R. Soc. A；多晶冰蠕变 \(n\approx3.2\) |
| R-15 | Shallow Ice Approximation | https://doi.org/10.1029/2008JF001015 | Rutt et al. (2009)，JGR；Glimmer SIA/冰厚演化模型 |
| R-16 | CERC / Shore Protection Manual | 无 DOI（USACE 1984 手册）；扫描件 https://www.luk.staff.ugm.ac.id/USACE/USACE-ShoreProtectionManual1.pdf | USACE/CERC (1984)，4th ed.；CERC 沿岸输沙公式/K 约定 |
| R-17 | Coastal One-Line Model | 无 DOI（1956 会议论文）；多篇同行评议文献交叉引用 | Pelnard-Considère (1956)，4e Journées de l'Hydraulique, Q.III, R.1, 289–298；一线岸线连续性/扩散 |
| R-18 | Coastal One-Line Model | https://doi.org/10.1061/(ASCE)0733-950X(1997)123:4(180) | Larson, Hanson & Kraus (1997)，JWPCOE；一线模型解析解/边界 |

> 核验边界：仅核验题录/DOI/官方页面与公式归属，未在本阶段逐篇精读全文或复现数值；R-08/R-10/R-17 为无 DOI 历史文献，已在 `STAGE28_REFERENCES.md` 标注；不得把文献存在当作本项目物理验证。

## 3. 文档一致性检查与保护证据

| 证据 | 路径/方式 | 说明 |
|---|---|---|
| 自动检查脚本 | `tests/check_stage28_docs.mjs` | 校验必需文档、六模块、工具/许可证/链接、七种算法字段、七门课程 10 项要素、GAP 状态、根索引关联、范围边界与保护约束；C-17/C-18 检查 `STAGE28_REFERENCES.md` 必备条目/章节引用与公式/术语/非等距面积修正结构 |
| 检查结果 JSON | `validation/stage28_docs_check.json` | 运行 `node tests/check_stage28_docs.mjs` 生成；本次 **18/18 PASS，failed=0**；`checked_head` 为运行时实际 HEAD（在内容冻结提交上运行，结果随后单独提交为证据，最终分支 HEAD 为证据提交，不在 JSON 中自引用） |
| 检查日志（本地） | `logs/stage28_docs_check.log` | `*.log` 被 `.gitignore` 忽略，不纳入提交；JSON 为权威结果 |
| 文档检查属性 | 本阶段为文档/引用结构一致性检查 | **不冒充技术测试/物理验证**；本阶段无核心代码/Blender/Three.js 技术资产；文献/DOI 存在与结构检查不等于公式正确性验证 |
| 保护检查 | 相对基线 `4de651edad276a6929c2a1520d9ae227efaaef53` 的 `git diff` | 校验 `main`、Stage 23～27 归档目录零修改；Stage 27 非等距面积数值仅在 Stage 28 文档中核对，不修改其原始数据/资产；3 个用户未跟踪 `.miora` 不提交 |
| GAP/真实性 | `GAPS/STAGE28_GAP.md`、`CONVENTIONS.md` | GAP-191～200 OPEN；GAP-182～190 保持 OPEN；R0_RESEARCH；不得升级物理/工程等级 |

## 4. 变更范围说明

本阶段只新增 `experiments/TerrainFoundation03/` 文档/检查文件，并同步根索引/路线图/GAP 记录；不修改：
- `experiments/TerrainFoundation01/`、`experiments/TerrainFoundation02/` 的源码/资产/参数/测试/报告/索引；
- `experiments/BridgeFoundation01/`、`ArchitectureFoundation01～07` 等既有归档成果；
- `main`、Stage 23～27 任何技术文件。

## 5. 关联

- `README.md`、`STAGE28_RESEARCH.md`、`STAGE28_TOOLS.md`、`STAGE28_ALGORITHMS.md`、`STAGE28_REFERENCES.md`、`STAGE28_CURRICULUM.md`、`STAGE28_ROADMAP.md`
- `GAPS/STAGE28_GAP.md`、`STAGE28_GAP.md`（镜像）、`TERRAIN_TOTAL_INDEX.md`
- 根：`../../README.md`、`../../00_Overview/INDEX.md`、`../../00_Overview/CHANGELOG.md`、`../../00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`../../00_Overview/GAPS.md`