# STAGE 31 算法与数值方法（ERO-03）

> 状态：**已通过技术验收并正式归档（2026-12-17；归档前历史状态：开发完成 / 等待独立审核、未归档）**。最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`。
> 真实性：逐项 P1/P2 分级；物理模型验证、真实参数标定、多过程物理耦合均未完成。归档不改变技术结论。
> 依据：Stage 28 `STAGE28_ALGORITHMS.md` §2、§6；Stage 29 `STAGE29_DATA_CONTRACT.md`（只读复用）。

## 0. 术语与真实性边界

| 名称 | 本阶段含义 | 不表示 |
|---|---|---|
| 休止角松弛（Thermal Relaxation） | 图形学历史别名的运动学/经验规则，把超过 `d·tanθr` 的高差按面积加权转移 | 地貌学热侵蚀、冻土融化、温度场 |
| 线性坡面扩散 | 长期小坡度近似 `∂z/∂t=∇·(D∇z)` | 短期滑坡/泥石流 |
| 非线性坡面输运 | `q_s=-D∇z/(1-(|∇z|/Sc)^2)` 的正则化经验/半经验通量 | 已标定的真实坡面过程 |
| 无限斜坡 FS | 极限平衡稳定性判据 | 滑速、滑距、堆积范围、真实滑坡动画 |
| 滑移—堆积 | 明确标注的运动学质量转移 | 完整滑坡/泥石流动力学、深度积分流变、三维块体动力学 |

## 1. 数据契约（复用 Stage29）

- 只读复用 `terrain-erosion-grid-v1`：`src/grid31.js` 直接 import Stage29 `grid_contract.js`，不修改 Stage29 文件。
- `dx_m`/`dy_m` 独立；`cellArea_m2=dx*dy`；`rowOrder=south_to_north`；`nodata=null`。
- 面积权重 `getSampleAreaWeights`：cell_centered 每样本 `A=dx*dy`；grid_nodes 角 A/4、边 A/2、内 A。
- 高程体积 `Σ A_k z_k`；NoData 权重 0；所有算法输出新数组，不改输入。

## 2. 休止角松弛（TASK-02）

超限高程差：

`E_ij = max(0, (z_i - z_j) - d_ij * tan(theta_r))`

成对体积：

`dV = alpha * A_i*A_j/(A_i+A_j) * E_ij`

高程更新：`z_i -= dV/A_i`，`z_j += dV/A_j`。α∈(0,1]，默认 0.5。

多邻居防重复扣减：先收集全部 proposal，再按来源汇总 `ΣdV/A_i`，与可供体积 `A_i*(z_i - floor_i)` 比较，按比例缩放该来源全部 proposal；`floor_i` 默认 0 m，可用 `floorElevation_m` 标量或数组覆盖。同步模式先汇总再一次性更新；顺序模式按 `(from,to)` 排序、逐边重算 E 并实时扣减。确定性由固定邻居/边顺序保证。

顺序模式开放边界（TASK-REVIEW-FIX-06 修正）：每笔转移（内部或外流）都用**当前** z 重算超限 E 与来源剩余 `max(0,(z_i-floor_i)*A_i)`，取 `v=min(live,available)`；外流同样逐面重算并按面长占比分摊，与内部转移共用同一来源上限。修正前外流直接用轮初 proposal 体积、顺序扣减后可突破 floor；修正后不突破。同步模式公式未改（对照用例 `RF6-SEQ-05`）。

开放边界（REVIEW-FIX-02 修正）：`boundary='open'` 时经统一几何层 `src/grid31.js::openBoundaryFaces()` 取各外露面——左右法向距离 `dx/2`、上下 `dy/2`（**不再用 `min(dx,dy)/2` 一刀切**）；角点有 west/east 之一与 south/north 之一两个独立面，按面长占比分摊来源，不重复扣减。超限体积记为 `outflowVolume_m3` 并按方向记 `outflowByDirection_m3`；封闭边界无外部通量。账本：`V_initial = V_final + V_outflow`。控制面几何随 `samplingLayout` 区分：cell_centered 全单元 `dx×dy`；grid_nodes 角 `dx/2×dy/2`、边半跨、内部 `dx×dy`（与 Stage29 `getSampleAreaWeights` 一致，只读复用）。

验证组 A：超限触发、未超限不转移、多邻居不重复扣减、质量守恒、非等距面积加权、NoData 隔离、开放/封闭边界、迭代收敛、确定性、顺序敏感性报告、floor 约束、八邻域。

## 3. 线性/非线性坡面扩散（TASK-03）

量纲（REVIEW-FIX-01 修正）：坡面比通量 `q [m²/s] = D [m²/s] × grad [-]`（单位宽度体积通量），跨面体积 `V [m³] = q × L_face [m] × dt [s]`。**修正前**误用 `dt*D*grad*factor*areas[i]`（乘控制面积 [m²]，量纲 m⁴），已废弃。

内部共享面长 `L_face` 由 `src/grid31.js::sharedFaceLength()` 取两控制域切向跨度交集，**不用 `(A_i+A_j)/(2d)` 反推面长**（角点/边缘节点会错）。`grad=(z_i-z_j)/d_ij`。线性 `q=D*grad`；非线性 `r=min(clampRatio,|grad|/Sc)`、`factor=1/(1-r²)`、`q=D*grad*factor`；接近 Sc 时截断，记录 `clampedPairs`。

开放边界：逐面用真实 `faceLength_m` 与 `normalDistance_m`（左右 dx/2、上下 dy/2）。`vol >= 0` 记 `outflowVolume_m3`；`vol < 0`（参考高程高于边界单元）取绝对值记 `externalInputVolume_m3`，**不得误标为负 outflow**。账本：`V_initial + V_externalInput = V_final + V_outflow`。

稳定性：`dt_max=0.25*min(dx,dy)^2/D`，超限直接抛错，不靠降低标准“变绿”。独立边界通量解析验证见 `RF-DIFF-01～04`。

## 4. 无限斜坡 FS（TASK-04）

`FS = [c' + (gamma*z*cos²beta - u)*tan(phi')] / [gamma*z*sin(beta)*cos(beta)]`

单位：c',u [Pa]（输入 kPa×1000）；gamma [N/m³]（输入 kN/m³×1000）；z [m]；beta/phi [deg→rad]。FS>1 稳定，=1 极限平衡，<1 失稳趋势。**FS 不是运动模型**，不输出速度/滑距/堆积范围。栅格 beta 由 `slopeMagnitude` 中心差分得到；零坡或 NoData 返回 null。

## 5. 滑移—堆积运动学（TASK-05）

源区初始厚度 → 保留比例 `sourceRetentionFraction` → 剩余体积；可动体积沿 `route` 按 `transferFraction` 逐步传递，末端按配置进入 deposit 或 outflow。账本：

`V0 + V_entrain = V_source_remain + V_deposit + V_outflow + V_mobile`

未实现卷吸时 `V_entrain=0`。负向测试拒绝负 deposit / 账本不闭合。该实验是**运动学质量转移近似**，不生成动力学证据。

逐源账本（TASK-REVIEW-FIX-06 修正）：返回值新增 `sourceDetails[]`，对每个源区独立重跑同一线性输运核心，分别给出 `initialVolume_m3`、`sourceRemainVolume_m3`、`movedVolume_m3`（累计输运）、`depositVolume_m3`、`outflowVolume_m3`、`terminalDepositVolume_m3`、`balanceError_m3`。合计账本算法与修正前**完全一致**（已逐字段比对冻结副本 `evidence/pre_fix_baseline/round2/`）；逐源明细使多源区功能可分别核对，而非仅靠总账本闭合。逐源去向之和等于合计 deposit+outflow。

## 6. 跨引擎数据层（TASK-06）

`data/stage31_visualization_payload.json` 为唯一同源数据：高程前后、FS、堆积体积、源区/路径索引、两条剖面、账本、`scientific_data_modified_by_display=false`。Blender/Three.js 只应只读此文件。

验证层次须区分（TASK-REVIEW-FIX-06 统一口径）：
1. **数值测试**：`node tests/run_all.mjs`，86/86 PASS，验证公式、守恒、负向输入 —— 不证明科学正确性。
2. **控制面几何独立验证**：`RF6-GEO-01～06`，直接断言共享面长/外露面长的预期值（输入/预期/实际/单位/容差），**不依赖质量账本闭合**。
3. **Three.js 几何投影**：`scripts/render_stage31_svg.mjs` 复用 Three.js r160 `Vector3.project()` 生成 `renders/stage31_terrain_3d.html`，8/8 数据一致性检查 —— 是可查看的几何投影视图，**不是 WebGL/GPU 光栅渲染**。
4. **WebGL / Blender 光栅渲染**：未完成（本机无 Blender、无 headless WebGL/浏览器 CLI），如实标注为未完成，不伪造。
5. **物理验证**：未完成；正式归档只表示技术验收与证据固化，不构成物理或工程验证。

## 7. 复现

```bash
cd experiments/TerrainFoundation06
node tests/run_all.mjs > logs/stage31_tests.log 2>&1
```

三维几何投影：`node scripts/render_stage31_svg.mjs` → `renders/stage31_terrain_3d.html` + `logs/stage31_render.log`。

输出：`validation/stage31_test_summary.json` 与分账本 JSON；**86/86 PASS**（Node v22.23.4，零第三方包）。分组：A 松弛 12、B 扩散 7、C FS 8、D 滑移 7、G 审核修正 36（含 FIX-06 新增 13）、E 静态同源 12、F 场景账本 4。修正前基线冻结于 `evidence/pre_fix_baseline/`（含 round2）。
