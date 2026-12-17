# Stage 32 技术报告：风力侵蚀、沙丘形成与迁移（ERO-04）

> 分支：`learning/terrain-foundation-07`（基线 `269378bdda0055d79ab56f6ecce7f8f4a691939f`）
> 技术验收：**通过（2026-12-17）**；技术验收基线（最终验收 HEAD）`d264a6674a28d0bae95123f46d2e1d4a3e102282`
> 状态：**已通过技术验收，正式归档（归档日期 2026-12-17；归档前历史状态：开发与技术验证完成；已按 TASK-STAGE32-FIX-01（FIX-01/02/03）与 TASK-STAGE32-FIX-02（稳定性科学口径复核）完成修正，等待独立审核，未正式归档）**
> 真实性等级：**P2_EMPIRICAL_PROCESS**（风场经验关系 + 阈值/Bagnold 经验闭合 + 饱和松弛 + 守恒 Exner 离散）；坡度—风速反馈为**未标定教学启发式**；1D 沙板 CA 对照为 **P0/P1 教学近似**。不得宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
> 核心原则（用户制定）：技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准；本阶段同时明确数值/物理边界，不把教学模型当工程预测。

## 1. 目标与交付结论

建立从风场到沙丘迁移的可复现教学链路：**风场 → 起动阈值 → 输沙饱和通量 → 饱和松弛 → Exner 床面演化 → 沙丘形态/迁移**，并完成 1D/2D 实验、数据契约、同源三维表达、自动化测试与知识沉淀。

| 任务书要求 | 交付 | 证据 |
|---|---|---|
| TASK-01 风沙科学基础研究 | `STAGE32_THEORY.md` | 因果链、变量/单位表、搬运模式、沙丘类型边界 |
| TASK-02 核心算法（阈值/Bagnold/饱和通量/饱和长度/Exner/沙源受限+活性层/简化 CA 或粒子对照） | `src/wind.js`、`src/thickness_update.js`、`src/exner1d.js`、`src/exner2d.js`、`src/ca_compare.js`；`STAGE32_ALGORITHMS.md §0`（7 个模型逐一九项字段）+ §1～§4 | W/D1/D2/CA 测试 61 项；`validation/stage32_ca_comparison.json` |
| TASK-03 成熟工具研究（AeoLiS/Landlab/Blender/Three.js/Gaea/World Machine） | `STAGE32_TOOLS.md` | AeoLiS 官方文档/README/许可证 API 核对；Landlab README/CSDMS 清单核对；本地环境实况 |
| TASK-04 1D 沙丘迁移实验（10 项最低要求 + 6 类对照） | `src/exner1d.js`、`validation/stage32_experiments_1d.json`（11 组）、`validation/stage32_ledgers.json`、`validation/stage32_step_ledgers.json` | D1-01～D1-17；逐组账本/敏感性；`mixed_thickness` 厚/薄/零混合对照 |
| TASK-05 2D 风向与沙源实验（8 项最低要求 + 5 类实验） | `src/exner2d.js`、`validation/stage32_experiments_2d.json`（6 组导出：3 组基准 + 2 组斜向风 + 1 组厚/薄/零混合斜向风；测试内 NoData/grid_nodes/网格敏感性/180°） | D2-01～D2-24 |
| TASK-06 数据契约与质量守恒（复用 `terrain-erosion-grid-v1`；逐步账本；区分 5 类沙量项） | `src/grid32.js`、`STAGE32_DATA_CONTRACT.md`；`stepLedgers[]` 覆盖全部时间步 | 网格契约未改定义；D1-13/D2-13 逐步残差与汇总一致；FIX-01 夹零语义见 D1-14/15、D2-21 |
| TASK-07 Blender 与 Three.js 同源三维可视化 | `data/stage32_visualization_payload.json` → `renders/stage32_dune_3d.html`；`validation/stage32_cross_engine_report.json` | 10/10 一致性检查；Three.js r160 几何投影 + Canvas 2D；**Blender 未安装未运行**，如实记录 |
| TASK-08 自动化测试 | `tests/run_all.mjs`、`validation/stage32_test_summary.json`、`logs/stage32_tests.log` | **67/67 PASS，0 FAIL**（W 11 / D1 17 / D2 24 / CA 9 / V 6） |
| TASK-09 知识库沉淀 | 本目录 10 个文档（见 §7）+ `renders/README.md`、`evidence/EVIDENCE_INDEX.md` | 本文件与 `evidence/EVIDENCE_INDEX.md` |

## 2. 核心算法摘要（详见 `STAGE32_ALGORITHMS.md`）

1. **风场与摩阻速度**：中性对数风廓线 `U(z)=(u*/κ)ln((z-d)/z0)`；`u*=sqrt(τ/ρ_a)`；`u*` 与某高度风速严格区分（`W-01`、`W-02`）。
2. **起动阈值**：`u*t = A sqrt((ρ_s−ρ_a) g d / ρ_a)`（`A=0.1` 合成值）；`u*<=u*t` 时 `q_sat=0`（硬门控，已声明不连续缺陷）。
3. **Bagnold 型饱和通量**：`q_sat = C_B (ρ_a/g) u*^3`（`C_B=1.5` 合成值，kg m⁻¹ s⁻¹）；体积通量 `q/ρ_bulk`（`ρ_bulk=1600 kg/m³`）。
4. **饱和松弛**：`dq/ds=(q_sat−q)/L_s` 解析解 `q_out=q_sat+(q_in−q_sat)exp(−Δs/L_s)`；`L_s=0` 瞬时饱和。
5. **Exner**：`∂z_b/∂t = −(1/ρ_bulk)∇·q`；1D 有限体积 `ρ_bulk A_i dh_i/dt=Q_i−Q_{i+1}`；2D 方向迎风按投影排序上风先算，面通量按 `|cx|Ly/W_eff`、`|cy|Lx/W_eff` 分配；控制面积/跨度严格沿用 Stage29（`grid_contract.js` 只读复用）。
6. **沙源受限**：可动厚度 `h_k>=0` 覆于固定基底，`z=substrate+h`；侵蚀需求超过 `h_k ρ_bulk A_k/Δt` 时截断并记 `sourceExhaustedEvents`；无外部持续源（2D 边界入流=0）。**FIX-01**：1D/2D 共用 `applyThicknessDelta`，预测厚度触负时夹到 0，夹零量 `clampedVolume_m3 = (-Δh - h_before)·A >= 0` 仅作诊断（不是边界输入/输出、外部沙源或额外侵蚀），不进入账本公式；`clampedEvents` 记次数，账本残差如实保留。
7. **坡度—风速反馈（合成教学启发式）**：`f=clamp(1+β·dz/ds, 0.1, 3)`，`u*_local=u*·f`，`β=0.5`。**注意：该反馈不是文献标定闭合；开发中实测 β=0 时均匀风场只侵蚀、无沉积、质心几乎不动，故所有迁移结论均依赖该合成闭合。**
8. **元胞自动机对照（TASK-02 第 7 项）**：1D Werner 型沙板 CA 教学子集（`src/ca_compare.js`）：整数沙板、15° 阴影区、`p_sand=0.6`/`p_bare=0.4` 概率跳跃、`mulberry32(seed)`；与连续模型只对照方向与守恒，不共享风速/通量/时间单位。**FIX-03**：`initialThickness_m = initialSlabs×slabThickness_m` 为真实离散初始状态；原始剖面保留于 `requestedInitialThickness_m`；`quantization` 单独记录 `requestedInitialVolume_m3`、`discretizedInitialVolume_m3`、`quantizationErrorVolume_m3`、`maxAbsThicknessError_m`，不进入输运账本。
9. **参考步长上限（FIX-02 科学口径复核后）**：**1D** `dtMax = cfl·dx·h_ref/(q_sat,bound/ρ_bulk)`；**2D** `dtMax = min_{w∈schedule} cfl·ds_min(w)·h_ref/(q_sat,bound(w)/ρ_bulk)`，其中 `ds_k(w)=A_k/(|cx|·Ly+|cy|·Lx)`，`ds_min(w)` 为该风向所有有效单元的最小值，`q_sat,bound(w)=Bagnold(3u*_w)` 保留坡度反馈因子上界 3；覆盖 `cell_centered`/`grid_nodes`/非等距/NoData/多风向序列，无 45° 硬编码。**`h_ref=max(h_k)` 为全局最大沙层厚度**：复核结论是该公式**不能**推出“所有控制体单步沙量周转比例 ≤ cfl”（任意 `h_k<h_ref` 的单元名义周转比 `dt·q_bound/(ρ·ds·h_k) > cfl`）。因此保留公式但降格为**教学参考步长启发式**：`dtMaxGuarantee='none_reference_heuristic_only'`、`providesLocalTurnoverGuarantee=false`；负厚度由有限沙源截断防止（`sourceSupplyTruncationPreventsNegativeThickness=true`），属质量守恒保护而非稳定性证明；`numerical` 暴露 `hRef_m`、`minPositiveThickness_m`、`zeroThicknessCellCount`、`maxNominalTurnoverRatio_initial`、`cellsExceedingCflTurnover_initial`、`maxNominalTurnoverRatio`、`cellsEverExceedingCflTurnover`。未采用方案 A（逐单元稳定性约束），已记入 `STAGE32_GAP.md` 第 10 条。超限抛 `RangeError`（`D1-10`、`D2-09`、`D2-14`～`D2-20`、`D1-17`、`D2-22`～`D2-24`）。
10. **账本**：1D `residual = initial + inflow − outflow − final`；2D `residual = initial − outflow − final`；逐步 `stepLedgers` 残差 ≤ ~1e−11 m³ 量级；区分网格内沙量变化、边界输入、边界输出、外部沙源输入、数值残差（`STAGE32_DATA_CONTRACT.md §3`）。`clampedVolume_m3` 为独立非负诊断量，不参与闭合式。

## 3. 关键结果（详见 `STAGE32_VALIDATION.md`）

- **1D 基准**（高斯沙丘 n=60, dx=2 m, h_max=4 m；`u*=0.45`、`L_s=8`、`dt=500 s`、400 步）：初始 100.265 m³ → 最终 98.240 m³；边界流出 2.0247 m³；侵蚀 3.0203 m³；沉积 0.9956 m³；残差 −2.84e−14 m³；质心向下风向位移 **+0.508 m**；逐步最大残差 8.53e−14 m³。
- **阈值对照**：`u*=0.20 < u*t=0.2303` → 全部为 0（无侵蚀/沉积/流出/迁移）。
- **敏感性**：高风（0.5）位移 0.678 m、流出 2.752 m³；短 `L_s=3` 位移 0.524 m / 流出 2.124 m³；长 `L_s=40` 位移 0.202 m / 流出 1.700 m³；反向风位移 −0.508 m（严格对称）；非对称沙丘位移 0.719 m。
- **有限沙源**：0.05 m 薄层 → 截断 269 次，侵蚀 0.878 m³ = 初始 10.000 m³ 的 8.8%，厚度非负，残差 −2.13e−14 m³；`abundant`（5 m 基底）vs `limited`（0.02 m）边界流出均为 1.0640 m³，但侵蚀 1.611 vs 1.598 m³、位移 0.081 vs 0.393 m、截断 0 vs 1587 次。
- **2D 基准**（20×20，dx=10 m，dy=30 m，西风，120×300 s）：初始 27369.305 m³ → 27178.485 m³；流出 190.820 m³；侵蚀 202.752 m³；沉积 11.932 m³；残差 2.91e−11 m³；质心 **(+0.3176, 0.0000) m**；逐步最大残差 4.73e−11 m³；`dtMax=24728 s`。
- **2D 风向**：北风（吹向南）→ `(0.0000, −0.2209) m`；东风 20 步 + 北风 20 步 → `(+0.0464, −0.0518) m`。
- **2D 斜向风（FIX-02 新增导出）**：`oblique_ne_225`（20×20，dx=10 m，dy=30 m，风从 225° 来吹向东北，60×300 s）：初始 27369.305 m³ → 最终 27288.300 m³；边界流出 81.0055 m³；侵蚀 84.6324 m³；沉积 3.6269 m³；残差 3.64e−11 m³；质心 **(+0.1345, +0.1400) m**；`minEffectiveTransportDistance_m=10.6066 m`，`dtMax=26228.0 s`（由 `ds=A/W_eff=300/(0.7071×40)` 控制）。`oblique_sequence_225_300`（225° 20 步 + 300° 20 步，dt=200 s）：质心 (+0.0727, +0.0073) m；两风向 `dtMax` 分别 26228.0 / 23945.2 s，整体取最小 23945.2 s；残差 2.18e−11 m³。
- **夹零语义（FIX-01）**：全部导出实验 `clampedVolume_m3 >= 0`（1D ~1e−18 m³、2D ~1e−17–1e−16 m³，机器精度，`clampedEvents` 1–76 次）；账本公式不变，`residual` 量级不变。专项测试 D1-14/D1-15/D2-21 覆盖纯函数强制超量夹零（0.18 m³ 诊断量）与真实运行触发夹零分支的薄沙算例。
- **厚/薄/零混合对照（FIX-02 稳定性口径验证，新增导出）**：
  - 1D `mixed_thickness`：50 格（25 格 2 m、1 格 0、24 格 0.0001 m），dx=2 m，u*=0.45，`L_s=8`，dt=100 s，40 步。初始 100.0048 m³ → 最终 99.9671 m³；流出 0.03770 m³、侵蚀 0.04737 m³、沉积 0.009668 m³；`dtMax=3471.85 s`；`hRef=2 m`、`minPositiveThickness=1e−4 m`、零厚度单元 1 个；初始名义周转比最大 **144.02**、24 格超 `cfl`（全程 25 格）；截断 658 次；`clampedVolume=0`；残差 1.71e−13 m³，逐步最大残差 1.42e−13 m³；厚度全程非负。
  - 2D `mixed_thickness_oblique_225`：12×10，dx=10 m/dy=30 m，`cell_centered`，左半 3 m 厚沙 + 4 个零厚度单元 + 其余 0.0001 m；风从 225° 来（吹向东北），u*=0.45，`L_s=10`，dt=100 s，48 步。初始 54001.68 m³ → 最终 53988.27 m³；流出 13.4109 m³、侵蚀 13.4109 m³、沉积 0；`dtMax=27618.36 s`（`minDs=10.6066 m` 控制）；`hRef=3 m`、4 个零厚度单元；初始名义周转比最大 **27.16**、56 个单元超 `cfl`；截断 815 次；夹零 10 次共 9.82e−18 m³；残差 −2.18e−11 m³，逐步最大残差 5.82e−11 m³；质心 `(+0.00336, +0.00571) m`（方向与 225° 去向一致）。
- **CA 对照**（80 格，dx=2 m，500 轮，seed 42）：真实初始 250 个整数沙板（`initialThickness_m = initialSlabs × 0.2 m`），离散化初始体积 100.000 m³；原始高斯剖面体积 100.26514 m³，量化误差 +0.26513 m³、最大单格厚度误差 0.0986 m（≤ 半板厚 0.1 m），单独记录于 `quantization`，不计入账本；250 板守恒（最终 250、流出 0、残差板 0）；质心 +21.064 m（反向 −21.064 m，镜像对称）；seed 8 → +22.992 m。仅结构对照，不可与连续模型位移数值比较，且两者初始状态存在离散化差异。

## 4. 数据契约与账本（详见 `STAGE32_DATA_CONTRACT.md`）

- 网格：只读复用 Stage29 `terrain-erosion-grid-v1`，未新造网格定义；支持非等距 `dx/dy`、`cell_centered`/`grid_nodes`、NoData=`null`、控制面积加权、行列坐标系（`south_to_north`，`x(i)=xOrigin+i·dx`，`y(j)=yOrigin+j·dy`）；`boundaryPolicy` 仅 `open_edge`。
- 风沙字段：风向（来向度/去向单位向量）、`u*`、`u*t`、`q_sat`、`q_sat_local`、`L_s`、面通量/通量大小场、床面高程、沙层厚度、基底、侵蚀/沉积、供给截断、时间步与参数、CA 随机种子。
- 账本：总账 + 每步账本 `stepLedgers[]`（1D 步数=steps，2D 同样）；区分五类沙量项；`erosion/deposition` 为过程量不参与闭合式；`clampedVolume_m3` 为非负夹零诊断量（基准 ~1e−18–1e−16 m³，不是源汇、不进入闭合式），`clampedEvents` 记事件数。
- 三维载荷：`stage32-aeolian-visualization-v1`，`sourceDataHash_sha256=c21f93db00931a600d8c9a729576ded9e0bc30fd7c30f9fe5702c805423b74c3`；显示层不改写科学数据；`verticalExaggeration=1.0`。

## 5. 三维表达与引擎边界

- `renders/stage32_dune_3d.html`（439942 字节；sha256 `8646667899ae29d1ba4418d17bce51e70575c04095930b2e00b8d5863637da6e`）：20×20 沙丘高度场 7 帧时间序列（step 0→120）、高程/输沙通量双着色、风向与通量箭头、沿风向/垂直风向两条 1:1 剖面、质心位移与速度读数、质量账本、参数、哈希、交互控件；明确标注“非 WebGL 光栅渲染”“未运行 Blender”。
- 实现：仓库内 Three.js r160（MIT）在 Node 侧做真实几何投影（`PerspectiveCamera`、`Vector3.project`），浏览器用 Canvas 2D 绘制；10/10 一致性检查通过；未做无头浏览器像素截图，仅静态 `node --check` 校验客户端脚本。
- Blender：环境未安装（`blender` 不在 PATH），**未在 Blender 中运行**；`scripts/verify_blender.py` 仅为纯 Python 只读载荷检查（普通 Python 3.13 下 7/7 PASS，非 Blender 运行、非物理验证）；`validation/stage32_cross_engine_report.json` 记录 `blender.executed=false` 与障碍原因；不伪造 Blender 截图或对照。

## 6. 真实性、限制与未解决问题

- 真实性：连续模型 `P2_EMPIRICAL_PROCESS`；反馈闭合“teaching heuristic, synthetic/uncalibrated”；CA `P0_P1_TEACHING_APPROXIMATION`；无 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- 不可宣称：完整真实风场模拟、高精度沙丘预测、工程预测、完整气候驱动沙漠演化、与 AeoLiS 数值对照。
- 主要限制：硬阈值不连续；参数未标定；坡度反馈合成；2D 方向分解近似；无湿度/植被/结皮/分选/悬移/活性层演化；无持续外部沙源；Blender/WebGL/Remotion 未运行；沙丘类型仅理论。
- GAP：GAP-195、GAP-197、GAP-198、GAP-199、GAP-214 与全部历史 GAP **保持 OPEN**（详见 `STAGE32_GAP.md`）。

## 7. 文档索引

| 文件 | 内容 |
|---|---|
| `README.md` | 快速上手、结果摘要、目录、限制、保护状态 |
| `STAGE32_REPORT.md` | 本文件：总报告与任务书覆盖矩阵 |
| `STAGE32_THEORY.md` | 风沙科学基础与因果链 |
| `STAGE32_ALGORITHMS.md` | 7 个模型九项字段台账 + 风场/通量/1D/2D/CA 算法与数值边界 |
| `STAGE32_TOOLS.md` | AeoLiS/Landlab/Blender/Three.js/Gaea/World Machine 核查与比较 |
| `STAGE32_REFERENCES.md` | R-12～R-21 题录/链接与引用边界 |
| `STAGE32_PARAMETERS.md` | 逐参数台账（含 CA），全部合成未标定 |
| `STAGE32_DATA_CONTRACT.md` | 网格契约复用、风沙字段、账本口径、载荷 schema、单位 |
| `STAGE32_VALIDATION.md` | 测试 67/67、全部实验数值、账本、FIX 专项验证、稳定性口径验证、三维验证、边界 |
| `STAGE32_GAP.md` | GAP 逐条状态与不关闭理由、遗留事项 |
| `renders/README.md` | 三维页面说明、交互与证据等级 |
| `evidence/EVIDENCE_INDEX.md` | 论断 → 文件/日志/哈希映射 |

## 8. 复现命令

```bash
cd experiments/TerrainFoundation07
node tests/run_all.mjs > logs/stage32_tests.log 2>&1
node scripts/export_stage32_assets.mjs > logs/stage32_export.log 2>&1
node scripts/render_stage32_3d.mjs > logs/stage32_render_run.log 2>&1
```

注意：每次运行 `export_stage32_assets.mjs` 会更新 `generated_at_utc`，因此 `sourceDataHash_sha256` 与 HTML 内嵌哈希会变化；三份日志/报告应同步重生成，本文件所列哈希对应 2026-12-17 最后一次实际运行。

## 8.5 独立审核修正记录（TASK-STAGE32-FIX-01）

- **FIX-01**：新增 `src/thickness_update.js`（`applyThicknessDelta`），统一 1D/2D 夹零计算。原实现 `clampedVolume += (before + dThick) * A` 在触零时产生负值；修正为 `(-dThick - before) * A >= 0`。明确 `clampedVolume_m3` 是非负夹零诊断量，不是外部输入、边界输出或额外侵蚀；账本公式未修改，真实质量差仍由 `residual_m3` 报告。新增 `clampedEvents` 与每步 `clampedVolume_m3`；新增 D1-14（纯函数强制超量）、D1-15（1D 实跑触发）、D2-21（2D 实跑触发）。
- **FIX-02**：2D `dtMax_s` 由 `minSpan` 改为实际有效输运距离 `ds=A/W_eff`：对所有风向状态与所有有效控制体求最小 `ds`，保留坡度因子上界 3 的 `Bagnold(3u*)` 通量上界；支持 `cell_centered`/`grid_nodes`/非等距/NoData/多风向；`numerical` 新增 `dtMaxBasis`、`minEffectiveTransportDistance_m`、`dtMaxByWind`。新增 D2-14～D2-20（45°、非 45°、反向、dx≠dy、grid_nodes、多风向序列、上限附近接受/拒绝）。当时表述“体积周转稳定性条件、非严格 PDE CFL 定理”**已被 §8.6 的 TASK-STAGE32-FIX-02 复核取代**：`h_ref=max(h_k)` 仅为参考步长启发式，不提供全控制体局部周转保证。2D 实验 JSON 新增斜向风导出 2 组。
- **FIX-03**：CA 真实初始状态为整数沙板，`initialThickness_m = initialSlabs × slabThickness_m`；原始剖面另存 `requestedInitialThickness_m`；新增 `quantization`（请求体积 100.26514 m³、离散体积 100.000 m³、量化误差 +0.26513 m³、最大厚度误差 0.0986 m）与输运账本分离。新增 CA-08、CA-09；`stage32_ca_comparison.json` 补充 `initial_state_discretization` 与连续/CA 初始状态差异说明。

## 8.6 稳定性科学口径复核记录（TASK-STAGE32-FIX-02）

- **复核结论**：`h_ref = max(h_k)` 公式不能满足“所有控制体单步沙量周转比例 ≤ cfl”。推导：对任意厚度 `h_k < h_ref` 的有效单元，`ratio_k = Δt·q_bound/(ρ_bulk·ds_k·h_k)`，在 `Δt = cfl·ds_min·h_ref·ρ_bulk/q_bound` 下 `ratio_k = cfl·(ds_min/ds_k)·(h_ref/h_k) ≥ cfl·(h_ref/h_k) > cfl`。故保留公式但**禁止**再宣称局部体积周转保证。
- **采用方案 B**：`dtMax_s` 定位为教学参考步长启发式（`dtMaxBasis`、`dtMaxGuarantee='none_reference_heuristic_only'`、`providesLocalTurnoverGuarantee=false`、`sourceSupplyTruncationPreventsNegativeThickness=true`）；`dtMax` 数值与旧版不变（未借修正放宽测试阈值），超限仍抛 `RangeError`。
- **诊断字段（1D/2D 共用）**：`hRef_m`、`minPositiveThickness_m`、`zeroThicknessCellCount`、`maxNominalTurnoverRatio_initial`、`cellsExceedingCflTurnover_initial`、`maxNominalTurnoverRatio`（逐步最大值，含 α 反馈后的局地通量）、`cellsEverExceedingCflTurnover`。
- **新增测试**：`D1-16`（1D 厚/薄/零混合，名义周转比 7.32、48 格超 `cfl`，截断 1754 次，残差 8.0e−15）、`D1-17`（1D 零厚度 10 格 + 上限附近接受/拒绝，逐步残差 7.1e−15）、`D2-22`（2D 非等距厚/薄/零混合，周转比 39.51、103 格超 `cfl`、截断 5277 次、上限附近拒绝/接受、残差 −1.59e−12、逐步 1.48e−12）、`D2-23`（2D `grid_nodes` 角点控制体 + 225° 斜向风 + 混合厚度，`ds=5.3033 m`、`dtMax=9206.12 s`、周转比 108.62、2 格超 `cfl`、逐步残差 1.09e−11）、`D2-24`（2D 多斜向风序列 225°/300° + 非等距 + 混合厚度，`dtMaxByWind` 23015.30 / 15317.82 s，整体 15317.82 s，周转比 81.60、77 格超 `cfl`，逐步残差 6.82e−13）。
- **新增导出**：1D `mixed_thickness`、2D `mixed_thickness_oblique_225`（含逐步账本 `validation/stage32_step_ledgers.json`）。
- **未做（记入 GAP）**：方案 A 逐单元稳定性约束；CFL 条件的严格数学证明；局部时间步/子循环。

## 9. 保护状态

- 归档前（开发/验证阶段）记录：`main` 保持 V1.0（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）未修改；Stage26～31 未修改；Stage31 归档状态与证据未改；历史 GAP 全部 OPEN；未创建 Stage33；未自行归档 Stage32；用户 3 个 `.miora` 文件未跟踪、未提交。现已由 TASK-STAGE32-ARCHIVE-01 正式归档（见 §10）。

## 10. 正式归档记录（2026-12-17）

- **技术验收通过**：技术验收基线 `d264a6674a28d0bae95123f46d2e1d4a3e102282`；证据 `logs/stage32_tests.log` **67/67 PASS、0 FAIL**（W 11 / D1 17 / D2 24 / CA 9 / V 6）、`logs/stage32_render.log` Three.js r160 几何投影 **10/10 一致性检查 PASS**；`renders/stage32_dune_3d.html` sha256 `8646667899ae29d1ba4418d17bce51e70575c04095930b2e00b8d5863637da6e`（439942 字节）；载荷哈希 `c21f93db00931a600d8c9a729576ded9e0bc30fd7c30f9fe5702c805423b74c3`。
- **正式归档完成**：归档日期 2026-12-17；分支 `learning/terrain-foundation-07`；技术验收基线 `d264a6674a28d0bae95123f46d2e1d4a3e102282`；归档提交为 `docs(stage32): formally archive ERO-04 technical stage`（`296f8635dc6947ab36fb91db2781c74bd757215d`，分支 `learning/terrain-foundation-07`）。仅同步阶段状态、索引与证据引用；不修改已验收算法、参数、源代码、测试、运行日志与 GAP。
- **真实性等级**：**P2_EMPIRICAL_PROCESS**（连续教学模型；CA 对照 P0/P1 教学近似）；坡度—风速反馈为未标定教学启发式；归档不构成 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **三维表达边界**：Three.js r160 几何投影由 Canvas 2D 绘制，**不是 WebGL 光栅渲染**；**Blender 未安装、未运行**（`blender.executed=false`）。
- **稳定性口径**：`dtMax_s` 为参考步长启发式（`dtMaxGuarantee=none_reference_heuristic_only`），**不构成逐控制体局部 CFL 周转保证**；未实现方案 A 逐单元局部分步约束。
- **尚未完成的物理验证与进阶研究**：AeoLiS/Landlab 实际运行与数值对照、参数标定与不确定性量化、活性层厚度演化、多过程物理耦合、Blender/WebGL/Remotion 完整对照均未完成；GAP-195/197/198/199/214 及全部历史 GAP 保持 OPEN。
- **保护与统计**：`main`、Stage26～31、已验收源代码/测试/历史日志均未修改；未创建 Stage33、未启动 Stage33；TERR 统计口径不变（`13 / 7 / 0 / 6`），ERO-04 不计为已完成课程。归档完成后停止，等待独立审核。
