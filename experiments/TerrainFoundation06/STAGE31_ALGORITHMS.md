# STAGE 31 算法与数值方法（ERO-03）

> 状态：开发完成 / 等待独立审核；**未归档**。真实性：逐项分级，整体不得宣称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED。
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

## 6. 跨引擎数据层（TASK-06）

`data/stage31_visualization_payload.json` 为唯一同源数据：高程前后、FS、堆积体积、源区/路径索引、两条剖面、账本、`scientific_data_modified_by_display=false`。Blender/Three.js 只应只读此文件；本阶段仅完成静态数据一致性检查（E-01～E-12），未运行 Blender / Three.js 渲染。

## 7. 复现

```bash
cd experiments/TerrainFoundation06
node tests/run_all.mjs > logs/stage31_tests.log 2>&1
```

输出：`validation/stage31_test_summary.json` 与分账本 JSON；50/50 PASS（Node v22.23.4，零第三方包）。
