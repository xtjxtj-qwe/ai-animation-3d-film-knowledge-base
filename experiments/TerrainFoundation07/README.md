# Stage 32 · ERO-04 风力侵蚀、沙丘形成与迁移

> 分支：`learning/terrain-foundation-07`（基线 Stage31 正式归档提交 `269378bdda0055d79ab56f6ecce7f8f4a691939f`）
> 技术验收：**通过（2026-12-17）**；技术验收基线（最终验收 HEAD）`d264a6674a28d0bae95123f46d2e1d4a3e102282`
> 阶段状态：**已通过技术验收，正式归档（归档日期 2026-12-17；归档前历史状态：开发完成 / 已按 TASK-STAGE32-FIX-01 与 FIX-02 完成审核修正 / 等待独立审核（未正式归档））**
> FIX-01～03：`clampedVolume_m3` 修正为非负夹零诊断量且不进入账本公式；2D 步长上限改用实际有效输运距离 `ds=A/W_eff`（覆盖全部风向/有效控制体）；CA 初始状态改为真实整数沙板并单独报告量化误差。
> FIX-02（科学口径）：`dtMax_s` 使用全局最大沙层厚度 `h_ref=max(h_k)`，**仅为教学参考步长启发式（`dtMaxGuarantee=none_reference_heuristic_only`）**，不宣称对所有控制体提供局部体积周转保证；薄层/零厚度单元由有限沙源截断保证非负，并以 `maxNominalTurnoverRatio_initial`、`cellsExceedingCflTurnover_initial` 等诊断字段如实暴露超 `cfl` 单元数。
> 真实性等级：**P2_EMPIRICAL_PROCESS**（风场经验关系、阈值/Bagnold 经验闭合、饱和松弛教学模型）；坡度—风速反馈为**未标定的教学启发式**；不得宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
> 阶段性质：可复现数值教学实验 + 知识整理 + 同源三维技术表达；不是风场 CFD、不是高精度沙丘预测、不是工程预测、不是完整气候驱动沙漠演化。

## 1. 本阶段完成什么

建立并跑通因果链：

**风场 → 沙粒起动 → 输沙通量 → 地表侵蚀/沉积 → 沙丘形态变化 → 沙丘迁移**

| 能力 | 实现 |
|---|---|
| 风场/摩阻速度/切应力 | 中性对数风廓线、`u* = sqrt(tau/rho_a)`、切应力反算 |
| 起动阈值 | Bagnold 型 `u*t = A sqrt((rho_s-rho_a) g d / rho_a)` |
| Bagnold 型输沙率 | `q_sat = C_B (rho_a/g) u*^3`（`u*>u*t`，否则 0） |
| 饱和通量/饱和长度 | `dq/ds=(q_sat-q)/L_s`，解析松弛 `q_out=q_sat+(q_in-q_sat)exp(-ds/L_s)` |
| Exner 床面演化 | 1D/2D 有限体积/方向迎风更新，非等距 `dx/dy` 与 Stage29 控制面积 |
| 有限沙源 | 沙层厚度 `h` 不小于 0，侵蚀受可用沙量上限约束 |
| 1D 沙丘迁移 | `src/exner1d.js`：风向 ±s、沙丘剖面、收敛/稳定性、账本、质心与峰值位移 |
| 2D 风向/沙源 | `src/exner2d.js`：任意来向、风向序列交替、NoData、非等距、`cell_centered`/`grid_nodes`、账本；参考步长上限按 `ds=A/W_eff` 逐风向/逐有效单元取最小，再乘全局 `h_ref=max(h_k)`（`dtMaxGuarantee=none_reference_heuristic_only`） |
| 夹零更新 | `src/thickness_update.js`：1D/2D 共用 `applyThicknessDelta`，`clampedVolume_m3 >= 0` 为诊断量，不进入账本公式（FIX-01） |
| 同源三维 | `data/stage32_visualization_payload.json` → `renders/stage32_dune_3d.html`（Three.js r160 几何投影 + Canvas 2D） |
| 元胞自动机对照 | `src/ca_compare.js`：1D 沙板 CA（Werner 型教学子集），真实初始状态为整数沙板，`initialThickness_m=initialSlabs×slabThickness_m`，原始剖面与量化误差单独记录（FIX-03）；与连续模型仅作方向/结构对照 |

> TASK-02 第 7 项已实现为**简化 1D 沙板元胞自动机对照模型**（P0/P1 教学近似），逐模型九项字段台账见 `STAGE32_ALGORITHMS.md §0`，对照结果见 `validation/stage32_ca_comparison.json`。不得将其规约为真实风沙输运模型或直接与连续模型定量换算。

## 2. 快速运行

```bash
cd experiments/TerrainFoundation07
node tests/run_all.mjs > logs/stage32_tests.log 2>&1
node scripts/export_stage32_assets.mjs
node scripts/render_stage32_3d.mjs
```

环境：Node v22.23.4；Python 3.13.14 可用；零新增第三方包；未安装 Blender。

实际结果：

- 自动化测试：`validation/stage32_test_summary.json` → **67/67 PASS，0 FAIL**（W 11 / D1 17 / D2 24 / CA 9 / V 6）；日志 `logs/stage32_tests.log`。新增 FIX-01（D1-14/15、D2-21）、FIX-02 斜向风（D2-14～D2-20）、FIX-02 稳定性口径（D1-16/17、D2-22～D2-24）、FIX-03（CA-08/09）。
- 1D 实验 11 组（新增 `mixed_thickness` 厚/薄/零混合）+ 2D 实验 6 组（新增 `oblique_ne_225`、`oblique_sequence_225_300`、`mixed_thickness_oblique_225`）+ CA 对照 3 组：`validation/stage32_experiments_1d.json`、`stage32_experiments_2d.json`、`stage32_ledgers.json`、`stage32_step_ledgers.json`、`stage32_ca_comparison.json`。
- 每步沙量收支：`stepLedgers` 覆盖 1D/2D 全部时间步（逐步残差量级 1e−11 m³ 以内），逐项汇总与总账一致（`D1-13`、`D2-13`）；每步含 `clampedVolume_m3`（非负）。
- 三维投影：`logs/stage32_render.log` → **10/10 一致性检查 PASS**；Three.js `REVISION=160`；HTML 嵌入完整 payload hash `c21f93db00931a600d8c9a729576ded9e0bc30fd7c30f9fe5702c805423b74c3`；HTML sha256 `8646667899ae29d1ba4418d17bce51e70575c04095930b2e00b8d5863637da6e`（439942 字节）。

## 3. 关键结果

- 1D 基准（高斯沙丘，u*=0.45 m/s，dt=500 s，400 步）：初始沙量 100.265 m³，最终 98.240 m³，边界流出 2.0247 m³，侵蚀 3.0203 m³，沉积 0.9956 m³，残差 −2.84e−14 m³；质心向下风向位移 **0.508 m**。
- 阈值以下（u*=0.20 m/s < u*t=0.2303 m/s）：床面变化 0，流出 0。
- 有限沙源（0.05 m 薄层）：沙源上限触发 269 次，厚度非负，累计侵蚀 0.8780 m³ ≤ 初始 10.000 m³，残差 −2.13e−14 m³。
- 2D 基准（20×20，dx=10 m，dy=30 m，单一西风，120×300 s）：初始 27369.305 m³，最终 27178.485 m³，边界流出 190.820 m³，侵蚀 202.752 m³，沉积 11.932 m³，残差 2.91e−11 m³；质心向东位移 **0.3176 m**（y 位移 ~2.8e−13 m）。
- 2D 风向旋转/交替：北风（吹向南）质心 y 位移 −0.221 m、x≈0；东风 20 步 + 北风 20 步交替，质心 (Δx, Δy)=(+0.046, −0.052) m。
- **2D 斜向风（FIX-02 新导出）**：45°（风从 225° 来，吹向东北）60×300 s：初始 27369.305 m³，最终 27288.300 m³，边界流出 81.0055 m³，侵蚀 84.6324 m³，沉积 3.6269 m³，残差 3.64e−11 m³；质心 **(+0.1345, +0.1400) m**；`minDs=10.6066 m`、`dtMax=26228.0 s`。斜向风序列（225° 20 步 + 300° 20 步，dt=200 s）：质心 (+0.0727, +0.0073) m，`dtMaxByWind` 分别 26228.0 / 23945.2 s，整体上限取最小 23945.2 s，残差 2.18e−11 m³。
- 夹零量（FIX-01）：全部导出实验 `clampedVolume_m3 >= 0` 且仅 ~1e−18–1e−16 m³（机器精度），`clampedEvents` 记事件数；账本公式未修改。专项薄沙实验可实际触发夹零分支（`D1-15`、`D2-21`）。
- **厚/薄混合对照（FIX-02 稳定性口径）**：1D `mixed_thickness`（50 格：25 格 2 m 厚沙 + 1 格零 + 24 格 0.0001 m 极薄，dt=100 s，40 步）初始 100.0048 m³ → 最终 99.9671 m³，流出 0.0377 m³，`dtMax=3471.85 s`，初始名义周转比最大 **144.0**、24 个单元超 `cfl`（全程 25 个），截断 658 次，厚度非负、残差 1.71e−13 m³。2D `mixed_thickness_oblique_225`（12×10，dx=10/dy=30，左半 3 m 厚沙 + 4 个零单元 + 其余 0.0001 m，225° 斜向风，dt=100 s，48 步）：初始 54001.68 m³ → 最终 53988.27 m³，流出 13.4109 m³，`dtMax=27618.36 s`，名义周转比最大 **27.16**、56 个单元超 `cfl`，截断 815 次，夹零 10 次共 9.82e−18 m³，残差 −2.18e−11 m³。两组均说明超 `cfl` 薄层由沙源截断保非负，而非由 `dtMax` 提供局部周转保证。
- NoData 隔断和 `grid_nodes` 控制面积加权测试账本闭合（见 `STAGE32_VALIDATION.md`）。
- CA 对照（80 格，dx=2 m，500 轮，seed=42）：真实初始为 250 个整数沙板（`initialThickness_m = initialSlabs×0.2 m`），离散化初始体积 100.000 m³；原始高斯剖面（保留于 `requestedInitialThickness_m`）体积 100.26514 m³，量化误差 +0.26513 m³（最大单格厚度误差 0.0986 m），不进入输运账本。最终 250 板，流出 0，整数残差 0；质心位移 +21.06 m（风向 +x），反向 −21.06 m（镜像对称）；seed=8 时 +22.99 m。与连续模型只对照方向与守恒，且初始状态存在离散化差异。

## 4. 三维表达

- `renders/stage32_dune_3d.html`：固定视角沙丘高度场时间序列（7 帧）、高程/输沙通量双着色、风向箭头与质心附近通量方向、沿风向与垂直风向两条剖面（1:1 真实米制，无垂直夸张）、质心位移/速度读数、质量账本、参数与来源、哈希。
- 渲染方式：仓内 Three.js r160 在 Node 侧做真实三维几何投影，浏览器用 Canvas 2D 绘制；**不是 WebGL 光栅渲染**。
- Blender：环境未安装，**未在 Blender 中运行任何脚本**；`scripts/verify_blender.py` 为纯 Python 只读载荷检查（普通 Python 3.13 下 7/7 PASS，非 Blender 运行、非物理验证），`validation/stage32_cross_engine_report.json` 明确 `blender_executed=false`。不伪造 Blender 截图或对照。

## 5. 目录

```text
experiments/TerrainFoundation07/
├─ README.md, STAGE32_REPORT.md, STAGE32_THEORY.md, STAGE32_ALGORITHMS.md, STAGE32_TOOLS.md, STAGE32_REFERENCES.md, STAGE32_PARAMETERS.md, STAGE32_DATA_CONTRACT.md, STAGE32_VALIDATION.md, STAGE32_GAP.md
├─ src/        grid32.js, wind.js, thickness_update.js, exner1d.js, exner2d.js, ca_compare.js
├─ config/     defaults.json
├─ tests/      helpers.mjs, test_wind.mjs, test_exner1d.mjs, test_exner2d.mjs, test_ca.mjs, test_visualization.mjs, run_all.mjs
├─ scripts/    export_stage32_assets.mjs, render_stage32_3d.mjs, verify_blender.py
├─ data/       stage32_visualization_payload.json
├─ validation/ stage32_test_summary.json, stage32_experiments_1d.json, stage32_experiments_2d.json, stage32_ledgers.json, stage32_step_ledgers.json, stage32_ca_comparison.json, stage32_cross_engine_report.json
├─ renders/    stage32_dune_3d.html, README.md
├─ evidence/   EVIDENCE_INDEX.md
└─ logs/       stage32_tests.log, stage32_export.log, stage32_render.log, stage32_render_run.log
```

## 6. 已知限制（必须保密边界）

1. 风场为均匀/坡度反馈降阶场，非 CFD；`u*` 由对数风廓线或直接输入给出，无大气稳定度、阵风、湍流谱。
2. Bagnold 阈值与通量经验系数 `A`、`C_B` 未标定；硬阈值门控在 `u*=u*t` 处存在跳变（模型缺陷，见算法文档）。
3. 1D/2D 使用每步准稳态饱和松弛，显式 Euler 更新；2D 方向通量按网格轴分解近似，非严格二维矢量平流求解。
4. **稳定性口径（FIX-02 复核）**：`dtMax_s` 采用全局最大沙层厚度 `h_ref=max(h_k)` 与实际有效输运距离 `ds=A/W_eff`（2D 取全风向最小），仅为**教学参考步长启发式**（`dtMaxGuarantee=none_reference_heuristic_only`、`providesLocalTurnoverGuarantee=false`），**不保证**每个控制体单步沙量周转不超过 `cfl`（薄层/零厚度单元必然超限，见 `maxNominalTurnoverRatio_initial`、`cellsExceedingCflTurnover_initial`）；负厚度由有限沙源截断防止，属质量守恒保护而非稳定性证明。未实现逐单元稳定性约束（方案 A）。
5. 夹零量 `clampedVolume_m3` 为诊断量（基准中仅机器精度）；真实超量夹零只在强制超量/浮点舍入边界出现，由专项测试验证，不代表已实现复杂活性层物理。
6. 坡度—风速反馈 `β=0.5` 为合成教学闭合，仅用于产生迎风加速/背风减速与沉积、迁移现象；没有风洞或野外观测标定。
7. 沙源为初始沙层厚度，无外部持续点源/面源输入（2D 边界入流固定为 0）；无植被、结皮、湿度、粒径分选、跃移粒子—床面动量耦合。
8. 真实沙丘类型（横向/纵向/抛物线/新月形）仅理论整理，未逐一数值复现。
9. 三维页为几何投影交互，不是 Blender/WebGL 完整渲染；无真实引擎跨软件往返验证。

## 7. 保护状态

- 开发/验证阶段（归档前历史记录）：`main` 未修改；Stage26～31 未修改；Stage31 归档状态/证据未修改；历史 GAP 全部保持 OPEN；未创建 Stage33；未自行归档 Stage32。
- 3 个用户 `.miora` 文件仍未跟踪、未提交。

## 8. 正式归档记录（2026-12-17）

- **技术验收通过**：技术验收基线 `d264a6674a28d0bae95123f46d2e1d4a3e102282`；`logs/stage32_tests.log` **67/67 PASS、0 FAIL**（W 11 / D1 17 / D2 24 / CA 9 / V 6）；`logs/stage32_render.log` Three.js r160 几何投影 **10/10 一致性检查 PASS**；HTML sha256 `8646667899ae29d1ba4418d17bce51e70575c04095930b2e00b8d5863637da6e`（439942 字节）、载荷哈希 `c21f93db00931a600d8c9a729576ded9e0bc30fd7c30f9fe5702c805423b74c3`。
- **正式归档完成**：归档日期 2026-12-17；分支 `learning/terrain-foundation-07`；技术验收基线 `d264a6674a28d0bae95123f46d2e1d4a3e102282`；归档提交为 `docs(stage32): formally archive ERO-04 technical stage`（`296f8635dc6947ab36fb91db2781c74bd757215d`，分支 `learning/terrain-foundation-07`）。仅同步阶段状态、索引与证据引用，不修改已验收算法、参数、源代码、测试、运行日志与历史 GAP。
- **真实性等级**：**P2_EMPIRICAL_PROCESS**（连续教学模型；CA 对照为 P0/P1 教学近似），**不是** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`，归档不构成物理或工程验证。
- **三维表达边界**：Three.js r160 几何投影由 Canvas 2D 绘制，**不是 WebGL 光栅渲染**；**Blender 未安装、未运行**（`blender.executed=false`），无 Blender 截图或跨引擎像素对照。
- **稳定性口径**：`dtMax_s` 为参考步长启发式（`dtMaxGuarantee=none_reference_heuristic_only`），基于全局 `h_ref=max(h_k)`，**不构成逐控制体局部 CFL 周转保证**；未实现逐单元局部步长约束（方案 A）。
- **尚未完成**：AeoLiS/Landlab 实际运行与数值对照、参数标定（`A`/`C_B`/`L_s`/`beta` 等均为合成值）、活性层厚度演化、多过程耦合、Blender/WebGL/Remotion 完整对照。GAP-195/197/198/199/214 及全部历史 GAP 保持 OPEN。
- 归档后未启动 Stage33；TERR 统计口径不变（仍 `13 / 7 / 0 / 6`），ERO-04 不计为已完成课程。
