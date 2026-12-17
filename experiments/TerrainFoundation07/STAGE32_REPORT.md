# Stage 32 技术报告：风力侵蚀、沙丘形成与迁移（ERO-04）

> 分支：`learning/terrain-foundation-07`（基线 `269378bdda0055d79ab56f6ecce7f8f4a691939f`）
> 状态：**开发与技术验证完成，等待独立审核，未正式归档**
> 真实性等级：**P2_EMPIRICAL_PROCESS**（风场经验关系 + 阈值/Bagnold 经验闭合 + 饱和松弛 + 守恒 Exner 离散）；坡度—风速反馈为**未标定教学启发式**；1D 沙板 CA 对照为 **P0/P1 教学近似**。不得宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
> 核心原则（用户制定）：技术服务于视觉，视觉服务于叙事，最终以成片质量作为评价标准；本阶段同时明确数值/物理边界，不把教学模型当工程预测。

## 1. 目标与交付结论

建立从风场到沙丘迁移的可复现教学链路：**风场 → 起动阈值 → 输沙饱和通量 → 饱和松弛 → Exner 床面演化 → 沙丘形态/迁移**，并完成 1D/2D 实验、数据契约、同源三维表达、自动化测试与知识沉淀。

| 任务书要求 | 交付 | 证据 |
|---|---|---|
| TASK-01 风沙科学基础研究 | `STAGE32_THEORY.md` | 因果链、变量/单位表、搬运模式、沙丘类型边界 |
| TASK-02 核心算法（阈值/Bagnold/饱和通量/饱和长度/Exner/沙源受限+活性层/简化 CA 或粒子对照） | `src/wind.js`、`src/exner1d.js`、`src/exner2d.js`、`src/ca_compare.js`；`STAGE32_ALGORITHMS.md §0`（7 个模型逐一九项字段）+ §1～§4 | W/D1/D2/CA 测试 44 项；`validation/stage32_ca_comparison.json` |
| TASK-03 成熟工具研究（AeoLiS/Landlab/Blender/Three.js/Gaea/World Machine） | `STAGE32_TOOLS.md` | AeoLiS 官方文档/README/许可证 API 核对；Landlab README/CSDMS 清单核对；本地环境实况 |
| TASK-04 1D 沙丘迁移实验（10 项最低要求 + 6 类对照） | `src/exner1d.js`、`validation/stage32_experiments_1d.json`（10 组）、`validation/stage32_ledgers.json`、`validation/stage32_step_ledgers.json` | D1-01～D1-13；逐组账本/敏感性 |
| TASK-05 2D 风向与沙源实验（8 项最低要求 + 5 类实验） | `src/exner2d.js`、`validation/stage32_experiments_2d.json`（3 组导出 + 测试内 NoData/grid_nodes/网格敏感性/180°） | D2-01～D2-13 |
| TASK-06 数据契约与质量守恒（复用 `terrain-erosion-grid-v1`；逐步账本；区分 5 类沙量项） | `src/grid32.js`、`STAGE32_DATA_CONTRACT.md`；`stepLedgers[]` 覆盖全部时间步 | 网格契约未改定义；D1-13/D2-13 逐步残差与汇总一致 |
| TASK-07 Blender 与 Three.js 同源三维可视化 | `data/stage32_visualization_payload.json` → `renders/stage32_dune_3d.html`；`validation/stage32_cross_engine_report.json` | 10/10 一致性检查；Three.js r160 几何投影 + Canvas 2D；**Blender 未安装未运行**，如实记录 |
| TASK-08 自动化测试 | `tests/run_all.mjs`、`validation/stage32_test_summary.json`、`logs/stage32_tests.log` | **50/50 PASS，0 FAIL**（W 11 / D1 13 / D2 13 / CA 7 / V 6） |
| TASK-09 知识库沉淀 | 本目录 10 个文档（见 §7）+ `renders/README.md`、`evidence/EVIDENCE_INDEX.md` | 本文件与 `evidence/EVIDENCE_INDEX.md` |

## 2. 核心算法摘要（详见 `STAGE32_ALGORITHMS.md`）

1. **风场与摩阻速度**：中性对数风廓线 `U(z)=(u*/κ)ln((z-d)/z0)`；`u*=sqrt(τ/ρ_a)`；`u*` 与某高度风速严格区分（`W-01`、`W-02`）。
2. **起动阈值**：`u*t = A sqrt((ρ_s−ρ_a) g d / ρ_a)`（`A=0.1` 合成值）；`u*<=u*t` 时 `q_sat=0`（硬门控，已声明不连续缺陷）。
3. **Bagnold 型饱和通量**：`q_sat = C_B (ρ_a/g) u*^3`（`C_B=1.5` 合成值，kg m⁻¹ s⁻¹）；体积通量 `q/ρ_bulk`（`ρ_bulk=1600 kg/m³`）。
4. **饱和松弛**：`dq/ds=(q_sat−q)/L_s` 解析解 `q_out=q_sat+(q_in−q_sat)exp(−Δs/L_s)`；`L_s=0` 瞬时饱和。
5. **Exner**：`∂z_b/∂t = −(1/ρ_bulk)∇·q`；1D 有限体积 `ρ_bulk A_i dh_i/dt=Q_i−Q_{i+1}`；2D 方向迎风按投影排序上风先算，面通量按 `|cx|Ly/W_eff`、`|cy|Lx/W_eff` 分配；控制面积/跨度严格沿用 Stage29（`grid_contract.js` 只读复用）。
6. **沙源受限**：可动厚度 `h_k>=0` 覆于固定基底，`z=substrate+h`；侵蚀需求超过 `h_k ρ_bulk A_k/Δt` 时截断并记 `sourceExhaustedEvents`；无外部持续源（2D 边界入流=0）。
7. **坡度—风速反馈（合成教学启发式）**：`f=clamp(1+β·dz/ds, 0.1, 3)`，`u*_local=u*·f`，`β=0.5`。**注意：该反馈不是文献标定闭合；开发中实测 β=0 时均匀风场只侵蚀、无沉积、质心几乎不动，故所有迁移结论均依赖该合成闭合。**
8. **元胞自动机对照（TASK-02 第 7 项）**：1D Werner 型沙板 CA 教学子集（`src/ca_compare.js`）：整数沙板、15° 阴影区、`p_sand=0.6`/`p_bare=0.4` 概率跳跃、`mulberry32(seed)`；与连续模型只对照方向与守恒，不共享风速/通量/时间单位。
9. **稳定性**：`dtMax = cfl·minSpan·h_ref/(q_sat,bound/ρ_bulk)`，`q_sat,bound` 用 `3u*` 的 Bagnold 通量作保守上界；超限抛 `RangeError`（`D1-10`、`D2-09`）。
10. **账本**：1D `residual = initial + inflow − outflow − final`；2D `residual = initial − outflow − final`；逐步 `stepLedgers` 残差 ≤ ~1e−11 m³ 量级；区分网格内沙量变化、边界输入、边界输出、外部沙源输入、数值残差（`STAGE32_DATA_CONTRACT.md §3`）。

## 3. 关键结果（详见 `STAGE32_VALIDATION.md`）

- **1D 基准**（高斯沙丘 n=60, dx=2 m, h_max=4 m；`u*=0.45`、`L_s=8`、`dt=500 s`、400 步）：初始 100.265 m³ → 最终 98.240 m³；边界流出 2.0247 m³；侵蚀 3.0203 m³；沉积 0.9956 m³；残差 −2.84e−14 m³；质心向下风向位移 **+0.508 m**；逐步最大残差 8.53e−14 m³。
- **阈值对照**：`u*=0.20 < u*t=0.2303` → 全部为 0（无侵蚀/沉积/流出/迁移）。
- **敏感性**：高风（0.5）位移 0.678 m、流出 2.752 m³；短 `L_s=3` 位移 0.524 m / 流出 2.124 m³；长 `L_s=40` 位移 0.202 m / 流出 1.700 m³；反向风位移 −0.508 m（严格对称）；非对称沙丘位移 0.719 m。
- **有限沙源**：0.05 m 薄层 → 截断 269 次，侵蚀 0.878 m³ = 初始 10.000 m³ 的 8.8%，厚度非负，残差 −2.13e−14 m³；`abundant`（5 m 基底）vs `limited`（0.02 m）边界流出均为 1.0640 m³，但侵蚀 1.611 vs 1.598 m³、位移 0.081 vs 0.393 m、截断 0 vs 1587 次。
- **2D 基准**（20×20，dx=10 m，dy=30 m，西风，120×300 s）：初始 27369.305 m³ → 27178.485 m³；流出 190.820 m³；侵蚀 202.752 m³；沉积 11.932 m³；残差 2.91e−11 m³；质心 **(+0.3176, 0.0000) m**；逐步最大残差 4.73e−11 m³；`dtMax=24728 s`。
- **2D 风向**：北风（吹向南）→ `(0.0000, −0.2209) m`；东风 20 步 + 北风 20 步 → `(+0.0464, −0.0518) m`。
- **CA 对照**（80 格，dx=2 m，500 轮，seed 42）：250 板守恒（最终 250、流出 0、残差板 0）；质心 +21.064 m（反向 −21.064 m，镜像对称）；seed 8 → +22.992 m。仅结构对照，不可与连续模型位移数值比较。

## 4. 数据契约与账本（详见 `STAGE32_DATA_CONTRACT.md`）

- 网格：只读复用 Stage29 `terrain-erosion-grid-v1`，未新造网格定义；支持非等距 `dx/dy`、`cell_centered`/`grid_nodes`、NoData=`null`、控制面积加权、行列坐标系（`south_to_north`，`x(i)=xOrigin+i·dx`，`y(j)=yOrigin+j·dy`）；`boundaryPolicy` 仅 `open_edge`。
- 风沙字段：风向（来向度/去向单位向量）、`u*`、`u*t`、`q_sat`、`q_sat_local`、`L_s`、面通量/通量大小场、床面高程、沙层厚度、基底、侵蚀/沉积、供给截断、时间步与参数、CA 随机种子。
- 账本：总账 + 每步账本 `stepLedgers[]`（1D 步数=steps，2D 同样）；区分五类沙量项；`erosion/deposition` 为过程量不参与闭合式；`clampedVolume` 为浮点夹零量（~1e−18 m³，不是源汇）。
- 三维载荷：`stage32-aeolian-visualization-v1`，`sourceDataHash_sha256=daf6b1f8983ac7939c24b87eea503bf2ec7fa942ae7a45520955b5edb80325eb`；显示层不改写科学数据；`verticalExaggeration=1.0`。

## 5. 三维表达与引擎边界

- `renders/stage32_dune_3d.html`（439154 字节；sha256 `0cc9fc054baebde62d7e63b7e7ba14dc5d57815eb7c9f831e1dc3d3e9a7dc165`）：20×20 沙丘高度场 7 帧时间序列（step 0→120）、高程/输沙通量双着色、风向与通量箭头、沿风向/垂直风向两条 1:1 剖面、质心位移与速度读数、质量账本、参数、哈希、交互控件；明确标注“非 WebGL 光栅渲染”“未运行 Blender”。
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
| `STAGE32_VALIDATION.md` | 测试 50/50、全部实验数值、账本、三维验证、边界 |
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

## 9. 保护状态

- `main` 保持 V1.0（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）未修改；Stage26～31 未修改；Stage31 归档状态与证据未改；历史 GAP 全部 OPEN；未创建 Stage33；未自行归档 Stage32；用户 3 个 `.miora` 文件未跟踪、未提交。
