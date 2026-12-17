/*
 * TASK-06 独立解析算例：节点控制面积权重、节点汇流面积、节点高度场体积。
 * 这些是新增的独立解析测试，不修改/替换 Stage 29 原有 T-01～T-22 的期望值。
 * 运行：node tests/test_node_area_weights.mjs
 * 输出：validation/stage29_node_area_weights.json、validation/stage29_node_volume_ledger.json
 */
import path from 'node:path';
import { Recorder, REPO_ROOT, approx } from './test_utils.mjs';
import {
  createGrid, getSampleAreaWeights, sampleAreaLedger, loadStage27RealDem, SAMPLE_AREA_BASIS
} from '../src/grid_contract.js';
import {
  routeD8, flowAccumulation, computeVolume, volumeLedger,
  fillDepressionsPriorityFlood, fillLedger, massLedger
} from '../src/terrain_algorithms.js';

const Rw = new Recorder('Stage 29 TASK-06 node area weights');
const Rv = new Recorder('Stage 29 TASK-06 node volume ledger');
const STAGE27_DIR = path.join(REPO_ROOT, 'experiments', 'TerrainFoundation02');

function mk(vals, dx, dy, opts = {}) {
  const rows = vals.length, cols = vals[0].length;
  const elevation = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) elevation.push(vals[j][i]);
  return createGrid({
    id: opts.id || 'node-test', width: cols, height: rows, elevation,
    dx_m: dx, dy_m: dy, samplingLayout: opts.samplingLayout || 'grid_nodes'
  });
}
const sum = a => a.reduce((x, y) => x + y, 0);

// ───────────────────────── A. 节点面积权重 ─────────────────────────

// NAW-01 3x3 网格节点权重：4 角 1/4、4 边 1/2、中心 1，总和 = 4 个完整单元
{
  const g = mk(Array.from({ length: 3 }, () => [10, 10, 10]), 10, 20);
  const w = getSampleAreaWeights(g);
  const A = 10 * 20;
  const expect = [[A / 4, A / 2, A / 4], [A / 2, A, A / 2], [A / 4, A / 2, A / 4]];
  const actual = [0, 1, 2].map(j => [0, 1, 2].map(i => w[j * 3 + i]));
  const ledger = sampleAreaLedger(g);
  Rw.check('NAW-01', '节点面积权重', '3×3 grid_nodes：角 50、边 100、中心 200 m²，总和 800 m² = 4 个完整单元',
    'getSampleAreaWeights + sampleAreaLedger', { weights: expect, total_m2: 4 * A, basis: SAMPLE_AREA_BASIS.grid_nodes },
    { weights: actual, total_m2: sum(w), basis: ledger.areaBasis, footprint_m2: ledger.physicalFootprintArea_m2, fullMatch: ledger.fullGridWeightsEqualFootprint },
    JSON.stringify(actual) === JSON.stringify(expect) && approx(sum(w), 4 * A, 1e-9) && ledger.fullGridWeightsEqualFootprint);
}

// NAW-02 17x17 节点权重：总和 = 16×16 物理单元，不等于 17×17 等权包络
{
  const g = mk(Array.from({ length: 17 }, () => Array(17).fill(1000)), 190.332348, 276.35);
  const w = getSampleAreaWeights(g);
  const A = 190.332348 * 276.35;
  const physical = 16 * 16 * A;
  const envelope = 17 * 17 * A;
  const ledger = sampleAreaLedger(g);
  Rw.check('NAW-02', '节点面积权重', '17×17 grid_nodes：有效控制面积 = 16×16 物理足迹，而不是 17×17 采样计费包络',
    'getSampleAreaWeights(17×17) 解析求和', { physical_m2: physical, envelope_m2: envelope, sampleCount: 289 },
    { total_m2: sum(w), physical_m2: ledger.physicalFootprintArea_m2, envelope_m2: ledger.fullGridEqualWeightArea_m2, sampleCount: ledger.sampleCount, fullMatch: ledger.fullGridWeightsEqualFootprint },
    approx(sum(w), physical, 1e-6) && !approx(sum(w), envelope, 1e-3) &&
    ledger.sampleCount === 289 && ledger.cellCountX === 16 && ledger.cellCountY === 16 && ledger.fullGridWeightsEqualFootprint);
}

// NAW-03 cell_centered 每样本仍为完整 dx*dy；5×5 合成洼地 400 m³ 保持
{
  const g = mk([
    [8, 5, 3, 5, 8], [9, 4, 4, 4, 9], [9, 4, 0, 4, 9], [9, 4, 4, 4, 9], [9, 9, 9, 9, 9]
  ], 10, 10, { samplingLayout: 'cell_centered' });
  const w = getSampleAreaWeights(g);
  const fill = fillDepressionsPriorityFlood(g);
  const ledger = fillLedger(g, fill);
  Rw.check('NAW-03', 'cell_centered 口径', 'cell_centered：每样本权重 = dx*dy=100 m²；5×5 中心 0→4 填洼体积仍为 400 m³',
    'getSampleAreaWeights + fillDepressionsPriorityFlood + fillLedger',
    { weightEach_m2: 100, total_m2: 2500, fillVolume_m3: 400, conserved: true },
    { weightEach_m2: w[0], total_m2: sum(w), fillVolume_m3: fill.filledVolume_m3, ledgerDelta_m3: ledger.ledgerDeltaVolume_m3, conserved: ledger.conserved, areaBasis: ledger.areaBasis },
    w.every(x => x === 100) && approx(sum(w), 2500, 1e-9) && approx(fill.filledVolume_m3, 400, 1e-9) && ledger.conserved);
}

// NAW-04 NoData：角/边/内分别置空，有效控制面积按剩余权重正确计算且不重复
{
  const rows = Array.from({ length: 5 }, () => Array(5).fill(5));
  rows[0][0] = null;  // corner node (0,0)
  rows[0][2] = null;  // edge non-corner node (2,0)
  rows[2][2] = null;  // interior node (2,2)
  const g = mk(rows, 10, 10);
  const w = getSampleAreaWeights(g);
  const ledger = sampleAreaLedger(g);
  const full = 4 * 4 * 100;
  const expected = full - 25 - 50 - 100;
  Rw.check('NAW-04', 'NoData 面积权重', '5×5 节点网格角/边/内各 1 个 NoData：有效控制面积 = 1600-25-50-100 = 1425 m²，缺失权重为 0 且不被重计',
    'getSampleAreaWeights + sampleAreaLedger', { full_m2: full, expected_m2: expected, nodata: 3, zeroWeightsAt: [0, 2, 12] },
    { actual_m2: sum(w), controlArea_m2: ledger.sampleControlArea_m2, nodataCount: ledger.nodataSampleCount, weightsAtNodata: [w[0], w[2], w[12]], controlLessThanFootprint: ledger.controlAreaIsNotFullGridWhenNodata },
    approx(sum(w), expected, 1e-9) && approx(ledger.sampleControlArea_m2, expected, 1e-9) &&
    ledger.nodataSampleCount === 3 && [w[0], w[2], w[12]].every(x => x === 0) && ledger.controlAreaIsNotFullGridWhenNodata);
}

// ───────────────────────── B. 节点汇流面积 ─────────────────────────

// NAF-01 3×3 平面节点网格的手工解析：中心(1,1)→E 出口，终端面积和 = 物理足迹
{
  // z=(2-i)：中心列 E 向递减；(1,1) 是唯一内部节点，指向边界出口 (2,1)。
  const g = mk([[2, 1, 0], [2, 1, 0], [2, 1, 0]], 10, 20);
  const d = routeD8(g);
  const acc = flowAccumulation(g, d.directions);
  const A = 200;
  const expectedAreaAtOutlet = 100 + A; // 边界节点 (2,1) 权重 A/2 + 中心权重 A
  Rw.check('NAF-01', '节点汇流面积', '3×3 节点平面：中心权重 200 → E 出口贡献 300 m²；出口终端和 = 800 m² = 2×2 物理足迹',
    'routeD8 + flowAccumulation（手工推导 C_k=w_k+ΣC_up）',
    { centerWeight_m2: A, centerDirCode: 1, outletArea_m2: expectedAreaAtOutlet, terminalSum_m2: 4 * A, conserved: true },
    { centerDir: d.directions[4], centerArea: acc.contributingArea_m2[4], outletArea: acc.contributingArea_m2[5], terminalSum: acc.stats.outletTerminalArea_m2, totalValid: acc.stats.totalValidArea_m2, conserved: acc.stats.partitionConserved, basis: acc.stats.areaBasis },
    d.directions[4] === 1 && approx(acc.contributingArea_m2[4], A, 1e-9) &&
    approx(acc.contributingArea_m2[5], expectedAreaAtOutlet, 1e-9) &&
    approx(acc.stats.outletTerminalArea_m2, 4 * A, 1e-6) && acc.stats.partitionConserved);
}

// NAF-02 不同 dx/dy 下节点汇流面积按 A=dx*dy 缩放
{
  const rows = [[2, 1, 0], [2, 1, 0], [2, 1, 0]];
  const cases = [[10, 20], [10, 30]].map(([dx, dy]) => {
    const g = mk(rows, dx, dy);
    const d = routeD8(g);
    const acc = flowAccumulation(g, d.directions);
    const A = dx * dy;
    return { dx, dy, A, outletArea: acc.contributingArea_m2[5], terminal: acc.stats.outletTerminalArea_m2, conserved: acc.stats.partitionConserved };
  });
  const ok = cases.every(c => approx(c.outletArea, 1.5 * c.A, 1e-6) && approx(c.terminal, 4 * c.A, 1e-6) && c.conserved);
  Rw.check('NAF-02', '节点汇流面积', '不同 dx/dy（10×20 与 10×30）：出口贡献 = 1.5A、终端和 = 4A，随 A=dx*dy 正确缩放',
    '两组解析平面分别 routeD8 + flowAccumulation',
    { case1: { A: 200, outlet: 300, terminal: 800 }, case2: { A: 300, outlet: 450, terminal: 1200 } },
    cases, ok && cases[0].terminal !== cases[1].terminal);
}

// NAF-03 4×4 上游节点为 NoData 时不计入下游出口面积
{
  const build = (withNodata) => {
    const rows = [];
    for (let j = 0; j < 4; j++) {
      const row = [];
      for (let i = 0; i < 4; i++) row.push((withNodata && i === 1 && j === 1) ? null : 3 - i);
      rows.push(row);
    }
    return rows;
  };
  const gFull = mk(build(false), 10, 10);
  const gNo = mk(build(true), 10, 10);
  const dFull = routeD8(gFull), dNo = routeD8(gNo);
  const aFull = flowAccumulation(gFull, dFull.directions), aNo = flowAccumulation(gNo, dNo.directions);
  const outletAt31Full = aFull.contributingArea_m2[1 * 4 + 3];
  const outletAt31No = aNo.contributingArea_m2[1 * 4 + 3];
  Rw.check('NAF-03', 'NoData 汇流面积', '4×4 节点平面：上游内部节点 (1,1) 置 NoData 后，其 100 m² 控制面积不再计入下游出口 (3,1)',
    'routeD8 + flowAccumulation（full vs upstream NoData）',
    { fullOutlet_m2: 250, nodataOutlet_m2: 150, difference_m2: 100, fullTerminal_m2: 900, nodataTerminal_m2: 800, bothConserved: true },
    { fullOutlet_m2: outletAt31Full, nodataOutlet_m2: outletAt31No, difference_m2: outletAt31Full - outletAt31No, fullTerminal_m2: aFull.stats.outletTerminalArea_m2, nodataTerminal_m2: aNo.stats.outletTerminalArea_m2, fullConserved: aFull.stats.partitionConserved, nodataConserved: aNo.stats.partitionConserved, nodataDir: dNo.directions[1 * 4 + 1], nodataArea: aNo.contributingArea_m2[1 * 4 + 1] },
    approx(outletAt31Full, 250, 1e-9) && approx(outletAt31No, 150, 1e-9) && approx(outletAt31Full - outletAt31No, 100, 1e-9) &&
    approx(aFull.stats.outletTerminalArea_m2, 900, 1e-6) && approx(aNo.stats.outletTerminalArea_m2, 800, 1e-6) &&
    aNo.stats.validCells === 15 && aNo.contributingArea_m2[1 * 4 + 1] === null && aNo.stats.partitionConserved);
}

// NAF-04 真实 17×17 节点 DEM 的出口终端面积等于节点控制面积足迹（与修正前等权包络对照）
{
  const { grid: g } = loadStage27RealDem(STAGE27_DIR);
  const d = routeD8(g);
  const acc = flowAccumulation(g, d.directions);
  const A = g.dx_m * g.dy_m;
  const physical = 16 * 16 * A;
  const envelope = 17 * 17 * A;
  Rw.check('NAF-04', '真实 DEM 节点汇流', 'Stage 27 17×17 节点：出口终端面积 = 16×16 物理足迹 13,465,176.1586688 m²，非 17×17 等权包络',
    'loadStage27RealDem + routeD8 + flowAccumulation',
    { terminal_m2: physical, notEnvelope_m2: envelope, conserved: true },
    { terminal_m2: acc.stats.outletTerminalArea_m2, totalValid_m2: acc.stats.totalValidArea_m2, envelope_m2: envelope, basis: acc.stats.areaBasis, conserved: acc.stats.partitionConserved },
    approx(acc.stats.outletTerminalArea_m2, physical, 1e-5) &&
    !approx(acc.stats.outletTerminalArea_m2, envelope, 1e-3) && acc.stats.partitionConserved);
}

const weightsReport = Rw.write('stage29_node_area_weights.json', {
  task: 'TASK-06 A/B：节点控制面积权重与节点汇流面积的独立解析算例',
  scope: 'analytic-node-control-area-not-physics-validation',
  cannot_prove: '仅证明节点控制面积权重/汇流面积的代数与拓扑一致性；不证明 GIS 投影正确、水文过程真实或侵蚀/泥沙模拟已实现。'
});

// ───────────────────────── C. 节点高度场体积 ─────────────────────────

// NAV-01 3×3 常数高程：积分 = 常数 × 物理网格足迹（4 个单元），而非 9 个等权单元
{
  const g = mk(Array.from({ length: 3 }, () => [10, 10, 10]), 10, 20);
  const v = computeVolume(g);
  Rv.check('NAV-01', '节点体积', '3×3 常数高程 z=10：体积 = 10×800 = 8000 m³（物理足迹 4 单元，不是 9 单元 18000）',
    'computeVolume（节点控制面积加权）', { volume_m3: 8000, area_m2: 800 },
    { volume_m3: v.volumeAboveDatum_m3, area_m2: v.validPlanarArea_m2, cellArea_m2: v.cellArea_m2, basis: v.areaBasis },
    approx(v.volumeAboveDatum_m3, 8000, 1e-9) && approx(v.validPlanarArea_m2, 800, 1e-9) && v.areaBasis === SAMPLE_AREA_BASIS.grid_nodes);
}

// NAV-02 线性平面 z=0.05x+0.1y：解析积分与节点权重积分一致
{
  const dx = 10, dy = 20;
  const rows = [];
  for (let j = 0; j < 3; j++) { const row = []; for (let i = 0; i < 3; i++) row.push(0.05 * i * dx + 0.1 * j * dy); rows.push(row); }
  const g = mk(rows, dx, dy);
  const v = computeVolume(g);
  // 双线性面在矩形 [0,2dx]×[0,2dy] 上的解析积分 = 面积 × 四角平均高程
  const z00 = rows[0][0], z20 = rows[0][2], z02 = rows[2][0], z22 = rows[2][2];
  const analytic = (2 * dx) * (2 * dy) * (z00 + z20 + z02 + z22) / 4;
  Rv.check('NAV-02', '节点体积', '线性平面解析积分：V = 物理足迹 × 四角平均高程 = 800 × 2.5 = 2000 m³',
    'computeVolume vs 双线性解析积分', { analytic_m3: analytic, cornerZ: [z00, z20, z02, z22] },
    { computed_m3: v.volumeAboveDatum_m3, residual_m3: v.volumeAboveDatum_m3 - analytic },
    approx(v.volumeAboveDatum_m3, analytic, 1e-9));
}

// NAV-03 填高角/边/内节点：体积增量 = Δz × 对应节点控制面积
{
  const base = mk(Array.from({ length: 3 }, () => [5, 5, 5]), 10, 20);
  const cases = [
    { name: 'corner', k: 0, dz: 4, weight: 50 },
    { name: 'edge', k: 1, dz: 4, weight: 100 },
    { name: 'interior', k: 4, dz: 4, weight: 200 }
  ].map(c => {
    const afterElev = base.elevation.slice(); afterElev[c.k] += c.dz;
    const after = createGrid({ id: 'raised-' + c.name, width: 3, height: 3, elevation: afterElev, dx_m: 10, dy_m: 20, samplingLayout: 'grid_nodes' });
    const led = volumeLedger(base, after, { expectedDeltaVolume_m3: c.dz * c.weight });
    return { name: c.name, expected_m3: c.dz * c.weight, delta_m3: led.deltaVolume_m3, residual_m3: led.residual_m3, includedArea_m2: led.includedControlArea_m2, conserved: led.ledgerConsistent };
  });
  const ok = cases.every(c => approx(c.delta_m3, c.expected_m3, 1e-9) && c.conserved);
  Rv.check('NAV-03', '节点体积账本', '填高角/边/内节点的 ΔV 分别为 200/400/800 m³（Δz=4 × 权重 50/100/200）',
    'volumeLedger(before, after) 三类节点', { cases: cases.map(c => ({ name: c.name, expected_m3: c.expected_m3 })) },
    cases, ok);
}

// NAV-04 节点洼地填洼：算法体积与填洼账本一致，且按节点控制面积积分
{
  const g = mk([
    [7, 6, 5, 6, 7],
    [6, 4, 4, 4, 6],
    [5, 4, 0, 4, 5],
    [6, 4, 4, 4, 6],
    [7, 6, 5, 6, 7]
  ], 10, 10);
  const fill = fillDepressionsPriorityFlood(g);
  const ledger = fillLedger(g, fill);
  const w = getSampleAreaWeights(g);
  let manual = 0;
  for (let k = 0; k < g.elevation.length; k++) manual += (fill.grid.elevation[k] - g.elevation[k]) * w[k];
  Rv.check('NAV-04', '节点填洼账本', '5×5 节点洼地：算法 filledVolume、手工逐节点加权体积与 fillLedger 三者一致',
    'fillDepressionsPriorityFlood + Σ(depth*weight) + fillLedger',
    { manual_m3: manual, conserved: true },
    { algorithm_m3: fill.filledVolume_m3, manual_m3: manual, ledger_m3: ledger.ledgerDeltaVolume_m3, residual_m3: ledger.residual_m3, basis: fill.stats.areaBasis, conserved: ledger.conserved },
    approx(fill.filledVolume_m3, manual, 1e-9) && approx(ledger.ledgerDeltaVolume_m3, manual, 1e-9) && ledger.conserved);
}

// NAV-05 真实 17×17 节点 DEM 体积账本修正前后对比（修正前等权 56,065,785,025.69032 m³）
{
  const { grid: g } = loadStage27RealDem(STAGE27_DIR);
  const beforeVol = computeVolume(g);
  const fill = fillDepressionsPriorityFlood(g);
  const ledger = fillLedger(g, fill);
  const A = g.dx_m * g.dy_m;
  const oldA = computeVolume(mkStub());
  function mkStub() {
    // 旧等权口径：用 cell_centered 但同样 289 节点，仅为对照，不写入任何科学数据。
    const e = g.elevation.slice();
    return createGrid({ id: 'old-equal-weight-stub', width: 17, height: 17, elevation: e, dx_m: g.dx_m, dy_m: g.dy_m, samplingLayout: 'cell_centered' });
  }
  Rv.check('NAV-05', '真实 DEM 体积', '17×17 节点：修正后基准体积 = 50,332,052,655.52453 m³（修正前等权 56,065,785,025.69032 m³）；填洼 0 守恒',
    'computeVolume(grid_nodes) vs 旧等权 stub + fillLedger',
    { corrected_m3: 50332052655.52453, old_equal_weight_m3: 56065785025.69032, physicalFootprint_m2: 16 * 16 * A, fillVolume_m3: 0, conserved: true },
    { corrected_m3: beforeVol.volumeAboveDatum_m3, old_equal_weight_m3: oldA.volumeAboveDatum_m3, controlArea_m2: beforeVol.validPlanarArea_m2, footprint_m2: 16 * 16 * A, fillVolume_m3: fill.filledVolume_m3, ledgerBefore_m3: ledger.ledger.beforeVolume_m3, residual_m3: ledger.residual_m3, conserved: ledger.conserved },
    approx(beforeVol.volumeAboveDatum_m3, 50332052655.52453, 1e-3) &&
    approx(oldA.volumeAboveDatum_m3, 56065785025.69032, 1e-3) &&
    approx(beforeVol.validPlanarArea_m2, 16 * 16 * A, 1e-5) &&
    fill.filledVolume_m3 === 0 && ledger.conserved);
}

// NAV-06 掩膜不一致：账本必须拒绝声称守恒（面积不重复计入）
{
  const base = mk(Array.from({ length: 3 }, () => [5, 5, 5]), 10, 10);
  const afterElev = base.elevation.slice(); afterElev[4] = null;
  const after = createGrid({ id: 'mask-mismatch', width: 3, height: 3, elevation: afterElev, dx_m: 10, dy_m: 10, samplingLayout: 'grid_nodes' });
  const led = volumeLedger(base, after);
  const w = getSampleAreaWeights(base);
  Rv.check('NAV-06', '掩膜不一致', '中心节点在 after 变 NoData：maskMismatch=1、ledgerConsistent=false，有效控制面积+错配面积=完整足迹且不重计',
    'volumeLedger(before, afterNoData)', { maskMismatchCells: 1, ledgerConsistent: false, included_m2: 400 - 100, mismatch_m2: 100, sum_m2: 400 },
    { maskMismatchCells: led.nodataMaskMismatchCells, maskMismatchArea_m2: led.nodataMaskMismatchArea_m2, includedArea_m2: led.includedControlArea_m2, sum_m2: led.includedControlArea_m2 + led.nodataMaskMismatchArea_m2, fullFootprint_m2: sum(w), ledgerConsistent: led.ledgerConsistent, delta_m3: led.deltaVolume_m3 },
    led.nodataMaskMismatchCells === 1 && !led.ledgerConsistent &&
    approx(led.includedControlArea_m2, 300, 1e-9) && approx(led.nodataMaskMismatchArea_m2, 100, 1e-9) &&
    approx(led.includedControlArea_m2 + led.nodataMaskMismatchArea_m2, sum(w), 1e-9));
}

// NAV-07 massLedger 教学算例在 cell_centered 口径下仍为 636,000 kg
{
  const m = massLedger(400, { rho_s_kg_m3: 2650, porosity: 0.4 });
  Rv.check('NAV-07', '质量账本回归', 'cell_centered 400 m³ 保持：干容重 1590 kg/m³、固体质量 636,000 kg、代数一致',
    'massLedger(400, ρs=2650, λ=0.4)', { rhoBulk: 1590, solidMass_kg: 636000, algebraic: true },
    { rhoBulk: m.dryBulkDensity_kg_m3, solidMass_kg: m.solidMass_kg, algebraic: m.algebraicConsistency },
    m.dryBulkDensity_kg_m3 === 1590 && approx(m.solidMass_kg, 636000, 1e-6) && m.algebraicConsistency);
}

const volumeReport = Rv.write('stage29_node_volume_ledger.json', {
  task: 'TASK-06 C：节点高度场体积与填洼账本的独立解析算例',
  scope: 'analytic-node-volume-ledger-not-physics-validation',
  cannot_prove: '体积为相对高程基准的几何积分；不证明绝对大地测量土方量、水文库容或侵蚀/沉积过程。'
});

console.log(JSON.stringify({
  weights: { total: weightsReport.total, passed: weightsReport.passed, failed: weightsReport.failed },
  volume: { total: volumeReport.total, passed: volumeReport.passed, failed: volumeReport.failed }
}));
process.exit(weightsReport.ok && volumeReport.ok ? 0 : 1);
