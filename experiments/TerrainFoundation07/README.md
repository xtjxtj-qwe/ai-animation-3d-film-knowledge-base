# Stage 32 · ERO-04 风力侵蚀、沙丘形成与迁移

> 分支：`learning/terrain-foundation-07`（基线 Stage31 正式归档提交 `269378bdda0055d79ab56f6ecce7f8f4a691939f`）
> 阶段状态：**开发完成 / 等待独立审核（未正式归档）**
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
| 2D 风向/沙源 | `src/exner2d.js`：任意来向、风向序列交替、NoData、非等距、`cell_centered`/`grid_nodes`、账本 |
| 同源三维 | `data/stage32_visualization_payload.json` → `renders/stage32_dune_3d.html`（Three.js r160 几何投影 + Canvas 2D） |
| 元胞自动机对照 | `src/ca_compare.js`：1D 沙板 CA（Werner 型教学子集），整数沙板账本、阴影区沉积、随机种子可复现；与连续模型仅作方向/结构对照 |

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

- 自动化测试：`validation/stage32_test_summary.json` → **50/50 PASS，0 FAIL**（W 11 / D1 13 / D2 13 / CA 7 / V 6）；日志 `logs/stage32_tests.log`。
- 1D 实验 10 组 + 2D 实验 3 组 + CA 对照 3 组：`validation/stage32_experiments_1d.json`、`stage32_experiments_2d.json`、`stage32_ledgers.json`、`stage32_step_ledgers.json`、`stage32_ca_comparison.json`。
- 每步沙量收支：`stepLedgers` 覆盖 1D/2D 全部时间步（逐步残差量级 1e−11 m³ 以内），逐项汇总与总账一致（`D1-13`、`D2-13`）。
- 三维投影：`logs/stage32_render.log` → **10/10 一致性检查 PASS**；Three.js `REVISION=160`；HTML 嵌入完整 payload hash `daf6b1f8983ac7939c24b87eea503bf2ec7fa942ae7a45520955b5edb80325eb`；HTML sha256 `0cc9fc054baebde62d7e63b7e7ba14dc5d57815eb7c9f831e1dc3d3e9a7dc165`。

## 3. 关键结果

- 1D 基准（高斯沙丘，u*=0.45 m/s，dt=500 s，400 步）：初始沙量 100.265 m³，最终 98.240 m³，边界流出 2.0247 m³，侵蚀 3.0203 m³，沉积 0.9956 m³，残差 −2.84e−14 m³；质心向下风向位移 **0.508 m**。
- 阈值以下（u*=0.20 m/s < u*t=0.2303 m/s）：床面变化 0，流出 0。
- 有限沙源（0.05 m 薄层）：沙源上限触发 269 次，厚度非负，累计侵蚀 0.8780 m³ ≤ 初始 10.000 m³，残差 −2.13e−14 m³。
- 2D 基准（20×20，dx=10 m，dy=30 m，单一西风，120×300 s）：初始 27369.305 m³，最终 27178.485 m³，边界流出 190.820 m³，侵蚀 202.752 m³，沉积 11.932 m³，残差 2.91e−11 m³；质心向东位移 **0.3176 m**（y 位移 ~2.8e−13 m）。
- 2D 风向旋转/交替：北风（吹向南）质心 y 位移 −0.221 m、x≈0；东风 20 步 + 北风 20 步交替，质心 (Δx, Δy)=(+0.046, −0.052) m。
- NoData 隔断和 `grid_nodes` 控制面积加权测试账本闭合（见 `STAGE32_VALIDATION.md`）。
- CA 对照（80 格，dx=2 m，500 轮，seed=42）：250 沙板，最终 250，流出 0，整数残差 0；质心位移 +21.06 m（风向 +x），反向 −21.06 m（镜像对称）；seed=8 时 +22.99 m；侵蚀/沉积过程计数 1966 板次。与连续模型只对照方向与守恒，不换算时间/通量。

## 4. 三维表达

- `renders/stage32_dune_3d.html`：固定视角沙丘高度场时间序列（7 帧）、高程/输沙通量双着色、风向箭头与质心附近通量方向、沿风向与垂直风向两条剖面（1:1 真实米制，无垂直夸张）、质心位移/速度读数、质量账本、参数与来源、哈希。
- 渲染方式：仓内 Three.js r160 在 Node 侧做真实三维几何投影，浏览器用 Canvas 2D 绘制；**不是 WebGL 光栅渲染**。
- Blender：环境未安装，**未在 Blender 中运行任何脚本**；`scripts/verify_blender.py` 为纯 Python 只读载荷检查（普通 Python 3.13 下 7/7 PASS，非 Blender 运行、非物理验证），`validation/stage32_cross_engine_report.json` 明确 `blender_executed=false`。不伪造 Blender 截图或对照。

## 5. 目录

```text
experiments/TerrainFoundation07/
├─ README.md, STAGE32_REPORT.md, STAGE32_THEORY.md, STAGE32_ALGORITHMS.md, STAGE32_TOOLS.md, STAGE32_REFERENCES.md, STAGE32_PARAMETERS.md, STAGE32_DATA_CONTRACT.md, STAGE32_VALIDATION.md, STAGE32_GAP.md
├─ src/        grid32.js, wind.js, exner1d.js, exner2d.js, ca_compare.js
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
4. 坡度—风速反馈 `β=0.5` 为合成教学闭合，仅用于产生迎风加速/背风减速与沉积、迁移现象；没有风洞或野外观测标定。
5. 沙源为初始沙层厚度，无外部持续点源/面源输入（2D 边界入流固定为 0）；无植被、结皮、湿度、粒径分选、跃移粒子—床面动量耦合。
6. 真实沙丘类型（横向/纵向/抛物线/新月形）仅理论整理，未逐一数值复现。
7. 三维页为几何投影交互，不是 Blender/WebGL 完整渲染；无真实引擎跨软件往返验证。

## 7. 保护状态

- `main` 未修改；Stage26～31 未修改；Stage31 归档状态/证据未修改；历史 GAP 全部保持 OPEN；未创建 Stage33；未自行归档 Stage32。
- 3 个用户 `.miora` 文件仍未跟踪、未提交。
