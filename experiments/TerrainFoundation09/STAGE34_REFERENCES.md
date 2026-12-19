# Stage34 参考文献与可核验来源

> 任务：`TASK-STAGE34-01`｜Gate 1｜日期：2026-12-19
> 规则：优先原始论文/官方手册/同行评议综述/官方文档；不编造 DOI、公式来源或工具能力；历史无 DOI 文献如实标注，不伪造。

## 1. 海岸过程核心文献（继承 Stage28，已核验）

| 编号 | 文献 | 出处 / DOI | 支持内容 | 核验状态 |
|---|---|---|---|---|
| R-16 | USACE/CERC (1984), *Shore Protection Manual*, 4th ed. | USACE Waterways Experiment Station, Vicksburg, MS；无 DOI（官方技术手册）；镜像 https://www.luk.staff.ugm.ac.id/USACE/USACE-ShoreProtectionManual1.pdf | CERC 沿岸输沙 `I=K·P_ls`、`P_ls=(ρw g/16)Hb²cgb·sin(2αb)`、系数约定 | 题录/版次经公开镜像交叉核对；未逐页精读原文（继承 Stage28 声明） |
| R-17 | Pelnard-Considère (1956), *Essai de théorie de l'évolution des formes de rivage…* | 4e Journées de l'Hydraulique, Paris, pp.289–298；无 DOI（会议论文） | 一线岸线模型连续方程、小角度线性扩散近似 | 题录经后续文献交叉引用核对；不伪造 DOI |
| R-18 | Larson, Hanson & Kraus (1997), *Analytical solutions of one-line model for shoreline change near coastal structures* | J. Waterway, Port, Coastal, Ocean Eng. 123(4):180–191；DOI **10.1061/(ASCE)0733-950X(1997)123:4(180)** | 一线模型解析解、结构物边界对照 | DOI 经 Crossref/出版商元数据核对（继承 Stage28） |

> Stage28 `STAGE28_REFERENCES.md` §4 已说明：R-08/R-10/R-16/R-17 等历史文献无 DOI，如实标注；本文件不新增任何伪造 DOI。Bruun Rule 相关仅作条件性经验关系讨论，不宣称真实预测。

## 2. 本阶段新增可核验工具/来源（在线核验 2026-12-19）

| 编号 | 来源 | URL | 核验事实 |
|---|---|---|---|
| R-34-01 | Badlands GitHub / ReadTheDocs | https://github.com/badlands-model/badlands · https://badlands.readthedocs.io/ | Python，LGPL-3.0-or-later，v2.3.1；含 wave-induced longshore drift、海平面/长期演化；本阶段仅文档参考，未运行 |
| R-34-02 | Landlab GitHub / 文档 | https://github.com/landlab/landlab · https://landlab.csdms.io/ | Python，MIT，可见 v2.12.0（2026-12）；通用地表过程组件库，首页未列专用海岸组件；未运行 |
| R-34-03 | AeoLiS ReadTheDocs | https://aeolis.readthedocs.io/ | 供给受限风沙模型（湿度/分选/床坡/粗糙元）；海滩—沙丘衔接参考；未运行 |
| R-34-04 | AeoLiS PyPI JSON / GitHub | https://pypi.org/pypi/aeolis/json · https://github.com/openearth/aeolis-python | GPL-3.0；PyPI 3.0.1（2025-07-11），仓库可见 3.1.0rc1（2026-04）；未运行 |
| R-34-05 | Blender 官方/本地 | `blender --version` | 本地 Blender 4.5.10 LTS（2026-05-19 build），用于 Gate 6 表达层 |
| R-34-06 | Three.js（Stage33 vendored） | `experiments/TerrainFoundation08/visualization/viewer/vendor/three.module.js`（MIT） | 复用本地库，浏览器表达层；不提升过程真实性 |

## 3. 前置阶段内部依据（只读）

| 来源 | 用途 |
|---|---|
| `experiments/TerrainFoundation02/knowledge/TERR-05_河流湖泊与海岸.md`、`water_system.js`（`coastProfile` / `generateCoastScene`） | Stage27 教学合成海岸几何、坐标与分区；静态一致性对照（V14），非物理真值 |
| `experiments/TerrainFoundation05/STAGE30_EROSION_MODELS.md` §6、`experiments/TerrainFoundation04/STAGE29_MASS_LEDGER.md` | Exner / 孔隙率 / 固体体积换算 / 账本结构（概念借鉴，体积口径差异显式标注） |
| `experiments/TerrainFoundation07/STAGE32_THEORY.md` §5.2、`STAGE32_ALGORITHMS.md` M6 | 沙源供给受限 / 饱和长度（用于 `S_source` 上限） |
| `experiments/TerrainFoundation03/STAGE28_ALGORITHMS.md` §9、`STAGE28_CURRICULUM.md` ERO-06 | 算法口径与课程真实性边界 |

## 4. 未决/未核验（如实标注）

- 未逐页精读 R-16 原手册、R-17 1956 会议论文原文（继承 Stage28 声明）；公式符号沿用 Stage28 §9 约定。
- 不同作者对 `K`、`Hb/Hs/Hrms`、`Dc`、`Q` 定义可能不同；本模型固定采用 §4.2 约定并在输出记录，跨文献复用需重新核对。
- Badlands/Landlab/AeoLiS 仅文档级核验，未安装、未运行、未做版本锁定/许可合规审查（GAP-199/211 保持 OPEN）。
- 真实波浪/岸线观测数据未引入、未标定（GAP-196/198 保持 OPEN）。
