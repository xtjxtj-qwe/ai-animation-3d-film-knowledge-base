# Stage34 前置资产清单（Gate 0）

> 任务：`TASK-STAGE34-01`｜Gate 0｜日期：2026-12-19
> 原则：Stage27 海岸几何、Stage30 河流泥沙、Stage32 风沙、Stage33 冰川成果**全部只读**；本清单仅调查与登记，不修改、不复制为 Stage34 自有成果、不混用真实性等级。

## 1. Stage27 海岸几何与水体资产（只读）

| 资产 | 路径 | 关键事实 |
|---|---|---|
| 水体/海岸几何源 | `experiments/TerrainFoundation02/src/core/water_system.js` | UMD，Node 与浏览器同源（`global.TF27.water`）；API：`generateCoastScene`、`validateCoastScene`、`coastProfile(x,y,P)`、`waterMaterialPreset`、`flowField` |
| 海岸场景 | `experiments/TerrainFoundation02/src/scenes/terrain27_scene.js`、`terrain27.html` | Three.js 场景，`setCourse('TERR-05')` / `setFeature('coast')` |
| 海岸参数 | `experiments/TerrainFoundation02/config/terrain_params.js` → `water.coast` | 49×49、10 m 格距；`water_level_m=0`、`land_z_m=32`、`sea_z_m=−18`、`slope_width_m=280`、`beach_width_m=80`、`cliff_band_x_frac=0.62`、`cliff_height_m=38` |
| 海岸知识文档 | `experiments/TerrainFoundation02/knowledge/TERR-05_河流湖泊与海岸.md` | 岸线 45 段；分区 beach_intertidal 240 / coastal_cliff 20 / tidal 53 / sea 432；沙滩最大坡度 8.03°、崖带 74.691°；水面网格 170v/288t |
| 归档报告 | `experiments/TerrainFoundation02/reports/STAGE27_ARCHIVE_REPORT.md`、`STAGE27_TEST_REPORT.md` | `GEOMETRY_VALIDATED`；DEM non-uniform `dx=190.332348`、`dy=276.35`、`cell_size_m=null` |

**海岸剖面函数事实**（`coastProfile`，源码实读）：岸线基准 `baseCoast = 150 + 18·sin(2π x/300)`；沙质区 `y>baseCoast` 时按 `beach_width_m` 与 `beach_slope_deg_target` 抬升，崖带区（`xFrac≥cliff_band_x_frac`）用 12 m 水平距离形成陡崖。**这是教学合成几何，不是真实海岸地貌模型**。其 `x/y` 为网格坐标（单位 m），岸线为 `y≈baseCoast` 的等值带；与 Stage34 的沿岸坐标 `y`、横岸坐标 `x_s`（向海为正）**定义不同**，不得直接等同，需在 V14 做尺度/坐标/显示关系核对。

**Mount Rainier DEM 事实**：Stage27 `dem_adapter.js` 的 DEM 是山地真实 DEM（非等距 `dx/dy`），**不是海岸 DEM**，不得作为 Stage34 海岸验证数据；本阶段只把它作为"非等距网格处理口径"的知识参照，不读取为海岸输入。

## 2. Stage30 河流泥沙 / Exner / 质量账本（只读）

| 资产 | 路径 | 可复用知识 |
|---|---|---|
| 侵蚀模型 | `experiments/TerrainFoundation05/STAGE30_EROSION_MODELS.md` §6 | Exner：`(1−λ)∂z_b/∂t = −∇·q_b + D_v − E_v`；`q_b` 为**固体体积单宽输沙率**（m²/s，不含孔隙）；`ρ_b=ρ_s(1−λ)`、`V_s=(1−λ)ΔV`、`m_b=ρ_s V_s`；**不得把 ΔV 直接当固体输沙量** |
| 质量账本 | `experiments/TerrainFoundation04/STAGE29_MASS_LEDGER.md` | 体积/固体/质量账本分层与换算口径 |
| 可视化分层 | `experiments/TerrainFoundation05/STAGE30_3D_VISUALIZATION_DESIGN.md` | "科学场（真值）→ 可视化"分层；每场须带 `truthfulness_level`/`model_type`/`timeScaleLabel`/`massLedgerRef`；禁止改高度贴图冒充侵蚀 |

Stage34 借鉴其**账本分层与孔隙率/密度换算口径**，但海岸 CERC 的 `Q` 为**含孔隙 bulk volume**（m³/s），与 Exner 的固体体积口径不同；必须在数据契约里显式标注，禁止混用（详见 `STAGE34_DATA_CONTRACT.md`）。

## 3. Stage32 风沙输运与沙源限制（只读）

| 资产 | 路径 | 可复用知识 |
|---|---|---|
| 理论 | `experiments/TerrainFoundation07/STAGE32_THEORY.md` §5.2 | 饱和长度 `L_s`：`dq/ds=(q_sat−q)/L_s`；沙源受限：可侵蚀沙层厚度有限时通量被供给上限截断，实现为 `h≥0`，无无限沙源 |
| 算法 | `experiments/TerrainFoundation07/STAGE32_ALGORITHMS.md` M2–M6 | Bagnold 饱和通量作"容量"而非实际通量；Exner 床面更新；M6 沙源受限与活性层 |
| 求解器 | `experiments/TerrainFoundation07/src/exner1d.js`、`thickness_update.js`、`wind.js` | 已实现 1D Exner + 厚度更新，账本实测通过；Stage34 仅参考结构，不复制为海岸求解器 |

Stage34 的"沙源输入变化"验证（V9）借鉴其供给受限思想：岸线源汇项 `S_source` 必须有上限并进入账本，不得凭空生成泥沙。

## 4. Stage28 ERO-06 理论与参考（只读）

| 资产 | 位置 | 内容 |
|---|---|---|
| 课程 | `experiments/TerrainFoundation03/STAGE28_CURRICULUM.md` §3 ERO-06（L105–L116） | 学习目标、理论、算法、工具、实践、Blender/Three.js 方向、真实性 P2、测试方向、GAP-196/197/198/199 |
| 路线图 | `experiments/TerrainFoundation03/STAGE28_ROADMAP.md` L18 | Stage34 = CERC/一线模型 + 1D 岸线/沙滩剖面 + Three.js；验收=泥沙收支/参数敏感性/非工程声明 |
| 算法 | `experiments/TerrainFoundation03/STAGE28_ALGORITHMS.md` §9（L756–L837） | CERC `I=K·P_ls`、`P_ls=ρ_w g/16·H_b²·c_gb·sin(2α_b)`；`Q=I/[(ρ_s−ρ_w)g(1−λ)]`；一线 `∂x_s/∂t=−(1/D_c)∂Q/∂y`；扩散 `∂x_s/∂t=ε∂²x_s/∂y²`；稳定性 `Δt≤Δy²/(2ε)`；适用范围与缺陷 |
| 参考 | `experiments/TerrainFoundation03/STAGE28_REFERENCES.md` R-16/R-17/R-18 | USACE/CERC 1984 SPM（无 DOI，官方手册）；Pelnard-Considère 1956（无 DOI，会议论文）；Larson/Hanson/Kraus 1997 DOI `10.1061/(ASCE)0733-950X(1997)123:4(180)` |

## 5. Stage33 冰川成果（只读，不强耦合）

`experiments/TerrainFoundation08/`（分支起点）：1D SIA/Glen + SMB + 滑动 + 侵蚀 + 账本；`STAGE33_FINAL_ACCEPTANCE_MATRIX.md` 六层证据分级（L1 代码存在 → L6 真实数据验证）、状态取值 `PASS/PARTIAL/NOT_RUN/NOT_APPLICABLE/OPEN_GAP`、P2 声明。Stage34 借鉴其**证据分级与验收矩阵结构**，但**不把冰川模型与海岸模型强行耦合**，不共享求解器。

## 6. 资产使用边界（写入后续契约）

1. Stage27 海岸场景 = 教学合成几何 → 仅作静态几何参照与可视化一致性对照（V14），不作海岸物理真值。
2. Stage34 岸线演化 = 新建 1D 一线模型（P2），输入为**合成波浪边界**，非真实波浪数据，未标定。
3. Stage30/32 的 Exner/沙源口径可借鉴概念与账本结构；单位/体积口径差异必须显式区分。
4. 所有从 Stage33 复制的结构性文件（如 `three.module.js`）只用于表达层，不携带过程真实性。

> 本清单是 Gate 0 的证据文件之一。更细的文献与工具调研在 Gate 1 的 `STAGE34_THEORY.md` / `STAGE34_TOOLS.md` / `STAGE34_REFERENCES.md` 展开。
