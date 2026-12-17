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
| 算法研究 | `STAGE28_ALGORITHMS.md` | 7 种必需算法 + Flow Routing/Coastal 补充，物理/经验/艺术分类 |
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

## 3. 文档一致性检查与保护证据

| 证据 | 路径/方式 | 说明 |
|---|---|---|
| 自动检查脚本 | `tests/check_stage28_docs.mjs` | 校验必需文档、六模块、工具/许可证/链接、七种算法字段、七门课程 10 项要素、GAP 状态、根索引关联、范围边界与保护约束 |
| 检查结果 JSON | `validation/stage28_docs_check.json` | 运行 `node tests/check_stage28_docs.mjs` 生成；本次 **16/16 PASS，failed=0** |
| 检查日志（本地） | `logs/stage28_docs_check.log` | `*.log` 可能被 `.gitignore` 忽略，不纳入提交；JSON 为权威结果 |
| 文档检查属性 | 本阶段为文档/研究一致性检查 | **不冒充技术测试/物理验证**；本阶段无核心代码/Blender/Three.js 技术资产 |
| 保护检查 | 相对基线 `4de651edad276a6929c2a1520d9ae227efaaef53` 的 `git diff` | 校验 `main`、Stage 23～27 归档目录零修改；3 个用户未跟踪 `.miora` 不提交 |
| GAP/真实性 | `GAPS/STAGE28_GAP.md`、`CONVENTIONS.md` | GAP-191～200 OPEN；GAP-182～190 保持 OPEN；R0_RESEARCH；不得升级物理/工程等级 |

## 4. 变更范围说明

本阶段只新增 `experiments/TerrainFoundation03/` 文档/检查文件，并同步根索引/路线图/GAP 记录；不修改：
- `experiments/TerrainFoundation01/`、`experiments/TerrainFoundation02/` 的源码/资产/参数/测试/报告/索引；
- `experiments/BridgeFoundation01/`、`ArchitectureFoundation01～07` 等既有归档成果；
- `main`、Stage 23～27 任何技术文件。

## 5. 关联

- `README.md`、`STAGE28_RESEARCH.md`、`STAGE28_TOOLS.md`、`STAGE28_ALGORITHMS.md`、`STAGE28_CURRICULUM.md`、`STAGE28_ROADMAP.md`
- `GAPS/STAGE28_GAP.md`、`TERRAIN_TOTAL_INDEX.md`
- 根：`../../README.md`、`../../00_Overview/INDEX.md`、`../../00_Overview/CHANGELOG.md`、`../../00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`../../00_Overview/GAPS.md`