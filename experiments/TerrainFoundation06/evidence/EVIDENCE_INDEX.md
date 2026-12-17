# STAGE 31 证据索引

> 阶段状态：开发完成 / 等待独立审核（未归档）。真实性逐项 P1/P2；未宣称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
> 证据边界：自动测试证明结构、账本与数值自洽；**不证明科学正确性或物理真实性**。

## 1. 运行证据

| 项 | 路径 | 说明 |
|---|---|---|
| 运行命令 | `cd experiments/TerrainFoundation06 && node tests/run_all.mjs` | Node v22.23.4，零第三方包 |
| 原始日志 | `logs/stage31_tests.log` | 50 条 PASS、0 FAIL 的真实输出 |
| 汇总 JSON | `validation/stage31_test_summary.json` | total=50, passed=50, failed=0 |
| 松弛账本 | `validation/stage31_relaxation_ledger.json` | 初始/最终体积、outflow、迭代历史、converged |
| 扩散账本 | `validation/stage31_diffusion_ledger.json` | 守恒误差、绝对通量、clampedPairs、dtMax |
| FS 汇总 | `validation/stage31_fs_summary.json` | 栅格 FS、valid/unstable 计数、参数 |
| 滑移账本 | `validation/stage31_slide_ledger.json` | V0/Vin/remain/deposit/outflow/mobile 与 validator |
| 跨引擎报告 | `validation/stage31_cross_engine_report.json` | 静态数据检查；`blender_executed=false`, `threejs_executed=false` |
| 同源数据 | `data/stage31_visualization_payload.json` | 唯一数据入口，显示不修改科学字段 |

## 2. 公式与单位依据

- Stage28 `STAGE28_ALGORITHMS.md` §2（休止角松弛、扩散）、§6（无限斜坡 FS、体积账本）。
- Stage29 `STAGE29_DATA_CONTRACT.md`：非等距 dx/dy、cell_centered/grid_nodes、节点控制面积、体积账本。
- Stage30 归档研究：R0_RESEARCH 边界；未把研究文档当物理验证。
- 本阶段 `STAGE31_ALGORITHMS.md` 与 `STAGE31_PARAMETER_REGISTER.md`：公式、单位、参数来源与合成声明。

## 3. 工具状态证据

- Node.js：**实际运行**（日志与 JSON）。
- Blender：未安装（`command -v blender` 无输出）；`scripts/verify_blender.py` 仅预留，本阶段未运行。
- Three.js：未安装/未执行浏览器渲染；仅静态 payload 检查。
- Landlab / Badlands / TRIGRS：未安装/未运行；不声称对照完成。

## 4. 保护证据

- 分支 `learning/terrain-foundation-06` 从 Stage30 归档 HEAD `e8a46fa…` 创建；未跟踪错误上游到 Stage30 分支。
- `main` 未修改；Stage26～30 未修改；Stage30 归档状态与验证 JSON 未修改。
- GAP-194/197/198/199/200/214 与 GAP-208～214 全部保持 OPEN；历史 GAP 未改。
- 未创建 Stage32；未新增第三方包；未做完整渲染。
