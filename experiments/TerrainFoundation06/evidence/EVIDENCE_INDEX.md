# STAGE 31 证据索引

> 阶段状态：技术验收通过，**正式归档（2026-12-17；归档前历史状态：开发完成 / 最终审核修正已完成 / 等待再次独立审核（未归档））**。最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`。真实性逐项 P1/P2；物理模型验证未完成。
> 证据边界：自动测试证明结构、账本与数值自洽；**不证明科学正确性或物理真实性**。数值测试、几何投影、WebGL 光栅渲染、物理验证是四类不同证据，不得互替；正式归档不等于物理验证。

## 1. 运行证据

| 项 | 路径 | 说明 |
|---|---|---|
| 运行命令 | `cd experiments/TerrainFoundation06 && node tests/run_all.mjs` | Node v22.23.4，零第三方包 |
| 原始日志 | `logs/stage31_tests.log` | **86 条 PASS、0 FAIL** 的真实输出（FIX-06 最终实跑） |
| 汇总 JSON | `validation/stage31_test_summary.json` | **total=86, passed=86, failed=0**（原 50 + FIX-01～05 23 + FIX-06 13） |
| 审核修正对比 | `evidence/REVIEW_FIX_DIFF.md` | FIX-01～06 逐项对照；冻结副本 `evidence/pre_fix_baseline/` 与 `evidence/pre_fix_baseline/round2/` |
| 松弛账本 | `validation/stage31_relaxation_ledger.json` | 初始/最终体积、outflow、迭代历史、converged |
| 扩散账本 | `validation/stage31_diffusion_ledger.json` | 守恒误差、绝对通量、clampedPairs、dtMax |
| FS 汇总 | `validation/stage31_fs_summary.json` | 栅格 FS、valid/unstable 计数、参数 |
| 滑移账本 | `validation/stage31_slide_ledger.json` | V0/Vin/remain/deposit/outflow/mobile 与 validator |
| 逐源账本明细 | `src/slide_deposit.js` 返回值 `sourceDetails[]` | `RF6-SRC-01` 逐源剩余/累计输运/去向；合计账本字段未变 |
| 几何独立验证 | `tests/test_review_fix.mjs` `RF6-GEO-01～06` | 输入/预期面长/实际面长/单位/容差；不依赖质量账本闭合 |
| 扩散账本（修正后） | `validation/stage31_diffusion_ledger.json` | 新增入流/出流分方向账本、fluxUnit=m3 |
| 跨引擎报告 | `validation/stage31_cross_engine_report.json` | 静态数据检查；`blender_executed=false`, `threejs_executed=false`（修正前记录，保留） |
| 同源数据 | `data/stage31_visualization_payload.json` | 唯一数据入口，显示不修改科学字段 |
| 三维几何投影页 | `renders/stage31_terrain_3d.html` | Three.js r160 几何投影；8/8 一致性检查；**非 WebGL/物理渲染** |
| 渲染日志 | `logs/stage31_render.log` | 引擎版本 REVISION=160、数据来源、P/V 检查明细 |
| 渲染脚本 | `scripts/render_stage31_svg.mjs` | 可复现命令 `node scripts/render_stage31_svg.mjs` |
| 哈希一致性 | `renders/stage31_terrain_3d.html` / `data/stage31_visualization_payload.json` / `logs/stage31_render.log` | 同源 hash `412465db…` 三处一致；Three.js REVISION=160；8/8 CHECK PASS |
| 日志纳入提交 | `logs/stage31_tests.log` / `logs/stage31_render.log` | 仓库 `.gitignore` 忽略 `*.log`，本次用 `git add -f` 显式纳入，确保实跑证据随提交交付 |

## 2. 公式与单位依据

- Stage28 `STAGE28_ALGORITHMS.md` §2（休止角松弛、扩散）、§6（无限斜坡 FS、体积账本）。
- Stage29 `STAGE29_DATA_CONTRACT.md`：非等距 dx/dy、cell_centered/grid_nodes、节点控制面积、体积账本。
- Stage30 归档研究：R0_RESEARCH 边界；未把研究文档当物理验证。
- 本阶段 `STAGE31_ALGORITHMS.md` 与 `STAGE31_PARAMETER_REGISTER.md`：公式、单位、参数来源与合成声明。

## 3. 工具状态证据

- Node.js：**实际运行**（日志与 JSON）。
- Blender：未安装（`command -v blender` 无输出）；`scripts/verify_blender.py` 仅预留，本阶段未运行。
- Three.js r160：**复用仓库内既有库**，已在 Node 中执行几何投影（`REVISION=160`，见渲染日志）；**未执行 WebGL/浏览器光栅渲染**（无 headless WebGL/浏览器 CLI），如实标注为未完成，不伪造。
- Landlab / Badlands / TRIGRS：未安装/未运行；不声称对照完成。

## 4. 保护证据

- 分支 `learning/terrain-foundation-06` 从 Stage30 归档 HEAD `e8a46fa…` 创建；未跟踪错误上游到 Stage30 分支。
- `main` 未修改；Stage26～30 未修改；Stage30 归档状态与验证 JSON 未修改。
- GAP-194/197/198/199/200/214 与 GAP-208～214 全部保持 OPEN；历史 GAP 未改。
- FIX-06 修正前副本冻结于 `evidence/pre_fix_baseline/round2/`；原测试、历史日志与证据未删除。
- 未创建 Stage32；未新增第三方包；未做 WebGL/Blender 完整光栅渲染。

## 5. 正式归档证据（2026-12-17）

- 技术验收基线：最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`；验收证据为 `logs/stage31_tests.log`（86/86 PASS、0 FAIL）与 `logs/stage31_render.log`（Three.js r160、8/8 CHECK PASS），同源数据 `data/stage31_visualization_payload.json` 与 `renders/stage31_terrain_3d.html` 的 hash 一致（`412465db…`）。
- 归档边界：正式归档仅固化上述状态与证据引用，不重跑/改写测试日志，不修改算法、参数、数据契约、GAP 或其他阶段状态；自动测试不证明科学正确性或物理真实性。
- 物理验证状态：完整滑坡物理验证、真实参数标定、多过程物理耦合、Landlab/Badlands/TRIGRS 完整实际对照均未完成；P1/P2 真实性等级不变。
