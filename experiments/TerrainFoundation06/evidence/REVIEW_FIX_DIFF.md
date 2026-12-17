# Stage31 独立审核修正 · 修正前后对比（TASK-REVIEW-FIX-01～05）

> 分支 `learning/terrain-foundation-06`；修正基线 HEAD `d43ebdd2462c93a4391f939667473175ae9621e6`。
> 本次是审核修正，不是重新开发。修正前原始账本/汇总已冻结副本于 `evidence/pre_fix_baseline/`，未删除、未覆盖。

## 1. 测试汇总对比

| 项 | 修正前 | 修正后 |
|---|---|---|
| 总用例 | 50 | **73** |
| PASS / FAIL | 50 / 0 | **73 / 0** |
| A 松弛 | 12 | 12 |
| B 扩散 | 7 | 7 |
| C FS | 8 | 8 |
| D 滑移 | 7 | 7 |
| G 审核修正新增 | — | **23**（几何3 / 扩散6 / 松弛4 / FS5 / 滑移5） |
| E 静态同源 | 12 | 12 |
| F 场景账本 | 4 | 4 |

新增 23 条均为独立数值/负向验证，非为通过而放宽标准。日志：`logs/stage31_tests.log`。

## 2. 修正项逐条对照

### FIX-01 扩散开放边界量纲错误
- 修正前：`vol = dt*D*grad*factor*areas[i]`，乘控制面积 [m²]，量纲 m⁴，非 m³。
- 修正后：`q=D*grad` [m²/s] → `V=q*L_face[m]*dt[s]` [m³]；面长取真实控制面几何。
- 新账本字段：`externalInputVolume_m3`、`outflowByDirection_m3`、`inputByDirection_m3`、`boundarySampleCount`、`fluxUnit`。
- 反向输入（`ref>z`）不再误标为负 outflow，改为正的外部输入入账。
- 证据：`RF-DIFF-01`（独立解析对照）、`RF-DIFF-02`（反向输入）、`RF-DIFF-03`（水平/垂直面长 dx≠dy）。
- 场景账本不变：集成场景为封闭边界，`conservationError_m3` 前后均 `-3.64e-12`（见 `evidence/pre_fix_baseline/` 与 `validation/`）。

### FIX-02 非等距开放边界距离与控制面几何
- 修正前：`const half = min(dx,dy)/2` 一刀切用于左右/上下与角点，grid_nodes 未区分控制面。
- 修正后：`src/grid31.js` 新增统一几何层：
  - `controlSpans()`：cell_centered 全单元 dx×dy；grid_nodes 角点 dx/2×dy/2、边缘半跨度、内部 dx×dy（与 Stage29 `getSampleAreaWeights` 一致，只读复用）。
  - `openBoundaryFaces()`：左右法向 dx/2、上下 dy/2；角点两个独立外露面，按面长占比分摊，不重复扣减。
  - `sharedFaceLength()`：内部共享面取控制域跨度交集，不用面积平均反推。
  - 松弛与扩散均调用同一几何层，规则不再各自实现。
- 证据：`RF-GEO-01～03`、`RF-DIFF-04`、`RF-REL-03`。

### FIX-03 滑移—堆积输入验证
- 修正前：仅少量 RangeError；deposit 体积表达式 `reduce((s,v,k)=>s+v/areas[k]*areas[k])` 语义混乱；`movedVolume` 含义未声明；终点开放时残余堆在终点。
- 修正后：
  - source/path/deposit 索引有效、唯一、非 NoData；deposit 不得与 source/path 重叠。
  - 厚度有限非负、比例合法、volumes 非负；未实现卷吸时 `entrainmentVolume_m3!==0` 一律拒绝。
  - `movedVolume_m3` 明示为**累计输运量**，不进守恒等式；账本保留 initial/remain/deposit/outflow/mobile。
  - `validateSlideLedger()` 增加 non-finite/负体积/no-initial-mass/负 moved 检查，账本公式不能单独伪造守恒。
  - 开放终点残余计入 outflow（不再堆终点）。
- 证据：`RF-SLIDE-01～05`。

### FIX-04 补足数值验证
- 松弛：`RF-REL-01` 非等距单步解析（剔除原测试遗漏的系数 2 倍问题）；`RF-REL-02` 逐轮超限单调；`RF-REL-03` 四方向分工；`RF-REL-04` floor 物理含义。
- 扩散：`RF-DIFF-05` 时间步收敛；`RF-DIFF-06` 非线性正则化敏感性。
- FS：`RF-FS-01～02` 含 c / 含 u 完整公式独立算例；`RF-FS-03` 单位换算；`RF-FS-04` 四参数趋势；`RF-FS-05` NoData 邻接。
- 每条用例均含 `input / expected / actual / tolerance / unit / fail_reason`（`helpers.numericCase`），失败原因由 `check()` 捕获记录。

### FIX-05 三维可视化证据
- 修正前：仅同源 JSON + 静态字段检查，无实际可查看三维结果。
- 修正后：新增 `scripts/render_stage31_svg.mjs` 复用仓库内 Three.js r160 做真实几何投影，输出 `renders/stage31_terrain_3d.html`（原始/松弛坡面、FS 色带、源/路径/堆积、两条剖面、固定视角、账本），一致性检查 8/8 PASS，日志 `logs/stage31_render.log`。
- 环境阻碍如实标注：Blender 未安装、无浏览器 CLI/headless WebGL → **Blender/WebGL 光栅渲染未完成**，不伪造；本次为 Three.js 几何投影（非 WebGL/物理验证）。见 `renders/README.md`。

## 3. 质量守恒与账本对比结论

| 账本 | 修正前 | 修正后 | 说明 |
|---|---|---|---|
| 松弛 conservationError_m3 | 0（场景） | 0（场景） | 集成场景封闭边界，未变 |
| 松弛新字段 outflowByDirection_m3 | 无 | {west/east/south/north} 全 0 | 场景封闭；开放方向由 RF-REL-03 覆盖 |
| 扩散 outflow / input | 0 / 无 | 0 / 0 | 场景封闭；开放边界由 RF-DIFF-01～04 覆盖 |
| 扩散 conservationError_m3 | -3.64e-12 | -3.64e-12 | 未变 |
| 滑移 balanceError_m3 | 0 | 0 | 账本仍闭合，验证更严 |

修正未改变任何科学公式、步长、场景参数或原始验证 JSON；仅修正量纲/几何错误、补输入验证与数值验证、补三维证据。

## 4. 保护

- `main`、`Stage26～30`、Stage30 归档状态与验证证据：未改。
- 任何 GAP 状态：未关闭、未重编号；GAP-208～214 仍 OPEN。
- 未创建 Stage32；未删除原有测试/日志/证据；未降低测试标准。
