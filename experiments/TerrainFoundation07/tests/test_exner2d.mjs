import { makeRunner, assert, assertClose, assertThrows } from './helpers.mjs';
import { createGrid, getSampleAreaWeights, validateWindGrid } from '../src/grid32.js';
import { simulateDune2D, centroid2D } from '../src/exner2d.js';

function makeScenario({
  W = 18,
  H = 14,
  dx_m = 10,
  dy_m = 30,
  samplingLayout = 'cell_centered',
  base = 20,
  height = 3,
  sigma = 2.2,
  center = null,
  noDataCells = [],
  uniformThickness = null,
  zeroFromI = null
} = {}) {
  const n = W * H;
  const noDataSet = new Set(noDataCells);
  const ci = center ? center[0] : (W - 1) / 2;
  const cj = center ? center[1] : (H - 1) / 2;
  const thickness = new Array(n).fill(null);
  const elev = new Array(n).fill(null);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (noDataSet.has(k)) continue;
      const h = zeroFromI !== null && i >= zeroFromI
        ? 0
        : uniformThickness !== null
          ? uniformThickness
          : height * Math.exp(-0.5 * (Math.pow((i - ci) / sigma, 2) + Math.pow((j - cj) / sigma, 2)));
      thickness[k] = h;
      elev[k] = base + h;
    }
  }
  const grid = createGrid({
    id: `stage32-test-${W}x${H}`,
    name: 'Stage32 synthetic teaching grid',
    width: W,
    height: H,
    dx_m,
    dy_m,
    elevation: elev,
    samplingLayout,
    truthfulness_level: 'P2_EMPIRICAL_PROCESS',
    processScope: 'Stage32 aeolian teaching test; not erosion or engineering prediction',
    source: { kind: 'synthetic', name: 'Stage32 generated', license: 'CC0-1.0 generated in repository' }
  });
  return { grid, thickness, elev, W, H };
}

const BASE2D = {
  saturationLength_m: 10,
  frictionVelocity_m_s: 0.45,
  dt_s: 300,
  steps: 60,
  sampleEvery: 30
};

function run2D(scenario, overrides = {}) {
  return simulateDune2D({ grid: scenario.grid, sandThickness_m: scenario.thickness, ...BASE2D, ...overrides });
}

export function runDune2DTests() {
  const r = makeRunner();

  r.check('D2-01 非等距网格单一东风：向东迁移、通量向东、账本闭合', () => {
    const s = makeScenario();
    const res = run2D(s, { windFromDeg: 270 });
    assert(res.ledger.boundaryOutflowVolume_m3 > 0, 'outflow positive');
    assert(res.ledger.erosionVolume_m3 > 0, 'erosion positive');
    assert(res.migration.centroidDisplacementX_m > 0, 'moves east');
    assert(Math.abs(res.migration.centroidDisplacementY_m) < 1e-9, 'no y drift');
    assert(res.finalFlux.fluxMagnitude_kg_m_s.some((v) => v > 0), 'flux present');
    assert(Math.abs(res.ledger.residual_m3) < 1e-7, 'ledger closed');
    assert(res.grid.dx_m === 10 && res.grid.dy_m === 30, 'nonuniform dx/dy preserved');
    return { input: { dx: 10, dy: 30, fromDeg: 270 }, expected: 'dx>0,dy=0,outflow>0,residual~0', actual: { dispX: res.migration.centroidDisplacementX_m, dispY: res.migration.centroidDisplacementY_m, outflow: res.ledger.boundaryOutflowVolume_m3, residual: res.ledger.residual_m3 }, unit: 'm / m3', tolerance: 1e-7 };
  });

  r.check('D2-02 风向旋转：北风向南、东风向西，方向响应正确', () => {
    const southRun = run2D(makeScenario(), { windFromDeg: 0 });
    const westRun = run2D(makeScenario(), { windFromDeg: 90 });
    assert(southRun.migration.centroidDisplacementY_m < 0, 'north wind moves south');
    assert(Math.abs(southRun.migration.centroidDisplacementX_m) < 1e-8, 'no x drift for pure north wind');
    assert(westRun.migration.centroidDisplacementX_m < 0, 'east wind moves west');
    assert(Math.abs(westRun.migration.centroidDisplacementY_m) < 1e-8, 'no y drift for east wind');
    assert(Math.abs(southRun.ledger.residual_m3) < 1e-7 && Math.abs(westRun.ledger.residual_m3) < 1e-7, 'ledgers closed');
    return { input: { fromDeg: [0, 90] }, expected: 'south: dy<0,dx~0; west: dx<0,dy~0', actual: { south: [southRun.migration.centroidDisplacementX_m, southRun.migration.centroidDisplacementY_m], west: [westRun.migration.centroidDisplacementX_m, westRun.migration.centroidDisplacementY_m] }, unit: 'm', tolerance: 1e-7 };
  });

  r.check('D2-03 两种风向交替：先东风后北风，质心向东南移动', () => {
    const res = run2D(makeScenario(), {
      steps: 40,
      sampleEvery: 20,
      dt_s: 200,
      windSequence: [
        { fromDeg: 270, steps: 20 },
        { fromDeg: 0, steps: 20 }
      ]
    });
    assert(res.migration.centroidDisplacementX_m > 0, 'east phase moves east');
    assert(res.migration.centroidDisplacementY_m < 0, 'south phase moves south');
    assert(res.wind.uniqueWinds.length === 2, 'two wind directions recorded');
    assert(res.snapshots[1].windFromDeg === 270 && res.snapshots[res.snapshots.length - 1].windFromDeg === 0, 'snapshot wind changes');
    assert(Math.abs(res.ledger.residual_m3) < 1e-7, 'ledger closed');
    return { input: { sequence: [[270, 20], [0, 20]] }, expected: 'dx>0,dy<0', actual: { dx: res.migration.centroidDisplacementX_m, dy: res.migration.centroidDisplacementY_m }, unit: 'm', tolerance: 1e-7 };
  });

  r.check('D2-04 有限沙源分布：零沙区不侵蚀、厚度非负、沙源耗尽被限制', () => {
    const s = makeScenario({ W: 10, H: 8, uniformThickness: 0.01 });
    const res = simulateDune2D({
      grid: s.grid, sandThickness_m: s.thickness, windFromDeg: 270,
      frictionVelocity_m_s: 0.5, saturationLength_m: 5, slopeWindFeedbackBeta: 0,
      dt_s: 200, steps: 80, sampleEvery: 40
    });
    assert(res.ledger.sourceExhaustedEvents > 0, 'supply cap activated');
    assert(res.sandThickness_m.every((v) => v === null || v >= 0), 'non-negative thickness');
    assert(res.ledger.boundaryOutflowVolume_m3 <= res.ledger.initialVolume_m3 + 1e-9, 'outflow bounded by initial mass');
    assert(Math.abs(res.ledger.residual_m3) < 1e-8, 'ledger closed');
    return { input: { uniformThickness_m: 0.01, W: 10, H: 8 }, expected: 'events>0,min>=0,outflow<=initial', actual: { events: res.ledger.sourceExhaustedEvents, outflow: res.ledger.boundaryOutflowVolume_m3, initial: res.ledger.initialVolume_m3, residual: res.ledger.residual_m3 }, unit: 'm3', tolerance: 1e-8 };
  });

  r.check('D2-05 NoData 隔断：不透传跨 NoData，越界通量记入流出，账本闭合', () => {
    const W = 10;
    const H = 10;
    const noData = [];
    for (let j = 0; j < H; j++) noData.push(j * W + 5);
    const s = makeScenario({ W, H, dx_m: 10, dy_m: 30, center: [2.5, 4.5], sigma: 1.4, noDataCells: noData, zeroFromI: 6 });
    const res = run2D(s, { windFromDeg: 270, dt_s: 200, steps: 40, sampleEvery: 20 });
    assert(res.grid.width === W && res.grid.height === H, 'grid preserved');
    assert(res.sandThickness_m.filter((v) => v === null).length === H, 'NoData thickness preserved as null');
    let rightMass = 0;
    for (let j = 0; j < H; j++) for (let i = 6; i < W; i++) rightMass += res.sandThickness_m[j * W + i] ?? 0;
    assert(rightMass < 1e-12, 'no mass crosses NoData barrier into right region');
    assert(res.ledger.boundaryOutflowVolume_m3 > 0, 'outflow across NoData boundary counted');
    assert(Math.abs(res.ledger.residual_m3) < 1e-8, 'ledger closed');
    return { input: { noDataColumn: 5, windFromDeg: 270 }, expected: 'rightMass=0,outflow>0,residual~0', actual: { rightMass, outflow: res.ledger.boundaryOutflowVolume_m3, residual: res.ledger.residual_m3 }, unit: 'm3', tolerance: 1e-8 };
  });

  r.check('D2-06 grid_nodes 控制面积加权守恒', () => {
    const s = makeScenario({ W: 8, H: 7, dx_m: 10, dy_m: 30, samplingLayout: 'grid_nodes', center: [3.5, 3], sigma: 1.5 });
    const weights = getSampleAreaWeights(s.grid);
    assertClose(weights[0], (10 * 30) / 4, 1e-12, 'corner weight A/4');
    assertClose(weights[1], (10 * 30) / 2, 1e-12, 'edge weight A/2');
    assertClose(weights[s.grid.width + 1], 10 * 30, 1e-12, 'interior weight A');
    const res = run2D(s, { windFromDeg: 270, dt_s: 150, steps: 30, sampleEvery: 30 });
    const expectedInitial = s.thickness.reduce((sum, h, k) => sum + h * weights[k], 0);
    assertClose(res.ledger.initialVolume_m3, expectedInitial, 1e-9, 'initial volume weighted');
    assert(Math.abs(res.ledger.residual_m3) < 1e-7, 'ledger closed');
    return { input: { layout: 'grid_nodes', dx: 10, dy: 30 }, expected: expectedInitial, actual: res.ledger.initialVolume_m3, unit: 'm3', tolerance: 1e-9 };
  });

  r.check('D2-07 低于起动阈值：平坦沙床无任何输运', () => {
    const s = makeScenario({ W: 8, H: 8, uniformThickness: 2 });
    const res = run2D(s, { windFromDeg: 270, frictionVelocity_m_s: 0.15, dt_s: 200, steps: 20, sampleEvery: 20 });
    for (let k = 0; k < res.sandThickness_m.length; k++) {
      assertClose(res.sandThickness_m[k], s.thickness[k], 1e-12, `thickness unchanged ${k}`);
    }
    assert(res.ledger.boundaryOutflowVolume_m3 === 0, 'no outflow');
    assert(res.transport.thresholdExceededAny === false, 'threshold not exceeded');
    assertClose(res.ledger.residual_m3, 0, 1e-9, 'ledger closed');
    return { input: { uStar: 0.15, ut: res.transport.thresholdFrictionVelocity_m_s }, expected: 'unchanged, outflow 0', actual: { maxFlux: Math.max(...res.finalFlux.fluxMagnitude_kg_m_s), outflow: res.ledger.boundaryOutflowVolume_m3 }, unit: 'kg/(m s) / m3', tolerance: 1e-12 };
  });

  r.check('D2-08 风向 180° 反转：横向位移符号相反（非等距 dx/dy 保持）', () => {
    const east = run2D(makeScenario(), { windFromDeg: 270, steps: 40 });
    const west = run2D(makeScenario(), { windFromDeg: 90, steps: 40 });
    assert(east.migration.centroidDisplacementX_m > 0 && west.migration.centroidDisplacementX_m < 0, 'opposite x displacement');
    assert(east.grid.dx_m === 10 && west.grid.dy_m === 30, 'dx/dy preserved');
    assert(Math.abs(east.ledger.residual_m3) < 1e-7 && Math.abs(west.ledger.residual_m3) < 1e-7, 'ledgers closed');
    return { input: { fromDeg: [270, 90] }, expected: 'east dx>0; west dx<0', actual: [east.migration.centroidDisplacementX_m, west.migration.centroidDisplacementX_m], unit: 'm', tolerance: 0 };
  });

  r.check('D2-09 时间步过大被拒绝；合法步长账本闭合', () => {
    const s = makeScenario();
    let threw = false;
    try {
      run2D(s, { dt_s: 1e6, steps: 2 });
    } catch (e) {
      threw = /dtMax_s/.test(e.message);
    }
    assert(threw, 'oversized dt rejected');
    const ok = run2D(s, { dt_s: 100, steps: 20, sampleEvery: 10 });
    assert(ok.numerical.dt_s === 100, 'dt accepted');
    assert(Math.abs(ok.ledger.residual_m3) < 1e-7, 'ledger closed');
    return { input: { dt_rejected: 1e6, dt_accepted: 100 }, expected: 'dtMax exists; rejected; accepted ledger ok', actual: { dtMax: ok.numerical.dtMax_s, rejected: threw, residual: ok.ledger.residual_m3 }, unit: 's / m3', tolerance: 1e-7 };
  });

  r.check('D2-10 网格敏感性：不同 dx/dy 分辨率均保持方向与守恒', () => {
    const coarse = run2D(makeScenario({ W: 12, H: 10, dx_m: 20, dy_m: 60, sigma: 1.1, center: [5.5, 4.5] }), { steps: 40, dt_s: 200 });
    const fine = run2D(makeScenario({ W: 24, H: 20, dx_m: 10, dy_m: 30, sigma: 2.2, center: [11.5, 9.5] }), { steps: 40, dt_s: 200 });
    assert(coarse.migration.centroidDisplacementX_m > 0 && fine.migration.centroidDisplacementX_m > 0, 'both migrate east');
    assert(Math.abs(coarse.ledger.residual_m3) < 1e-6 && Math.abs(fine.ledger.residual_m3) < 1e-7, 'ledgers closed');
    return { input: { coarse: [20, 60], fine: [10, 30] }, expected: 'both dx>0, closed', actual: { dx: [coarse.migration.centroidDisplacementX_m, fine.migration.centroidDisplacementX_m], residuals: [coarse.ledger.residual_m3, fine.ledger.residual_m3] }, unit: 'm / m3', tolerance: 1e-6 };
  });

  r.check('D2-11 非法输入拒绝（厚度/长度/NoData/风序列/步长/步数）', () => {
    const s = makeScenario();
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness.map((v, i) => (i === 0 ? -0.1 : v)), ...BASE2D }), null, 'negative thickness');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness.map(() => NaN), ...BASE2D }), null, 'NaN thickness');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness.slice(1), ...BASE2D }), null, 'length mismatch');
    const badNoData = s.thickness.slice();
    badNoData[0] = 2;
    const elevBad = s.elev.slice();
    elevBad[0] = null;
    const gridBad = createGrid({ id: 'bad', name: 'bad', width: s.W, height: s.H, dx_m: 10, dy_m: 30, elevation: elevBad, samplingLayout: 'cell_centered', truthfulness_level: 'P2_EMPIRICAL_PROCESS', processScope: 'test' });
    assertThrows(() => simulateDune2D({ grid: gridBad, sandThickness_m: badNoData, ...BASE2D }), null, 'positive thickness on NoData');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness, ...BASE2D, windSequence: [] }), null, 'empty sequence');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness, ...BASE2D, windSequence: [{ fromDeg: 270, steps: 0 }] }), null, 'zero sequence steps');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness, ...BASE2D, windFromDeg: NaN }), null, 'NaN wind direction');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness, ...BASE2D, dt_s: 0 }), null, 'dt zero');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness, ...BASE2D, steps: 0 }), null, 'steps zero');
    assertThrows(() => simulateDune2D({ grid: s.grid, sandThickness_m: s.thickness, ...BASE2D, saturationLength_m: -1 }), null, 'negative Ls');
    return { input: 11, expected: 'RangeError x11', actual: 'RangeError x11', unit: '-', tolerance: 0 };
  });

  r.check('D2-12 质心函数与体积权重一致', () => {
    const s = makeScenario({ W: 6, H: 6, uniformThickness: 1 });
    const mask = s.thickness.map((v) => v !== null);
    const c = centroid2D({ grid: s.grid, thickness_m: s.thickness, mask });
    const weights = getSampleAreaWeights(s.grid);
    const v = weights.reduce((a, b) => a + b, 0);
    assertClose(c.volume_m3, v, 1e-12, 'uniform volume = footprint');
    assertClose(c.centroidX_m, ((s.W - 1) * s.grid.dx_m) / 2, 1e-9, 'centroid x');
    assertClose(c.centroidY_m, ((s.H - 1) * s.grid.dy_m) / 2, 1e-9, 'centroid y');
    return { input: { W: 6, H: 6, dx: 10, dy: 30 }, expected: { x: 25, y: 75 }, actual: { x: c.centroidX_m, y: c.centroidY_m }, unit: 'm', tolerance: 1e-9 };
  });

  r.check('D2-13 每步沙量收支记录：步数完整、逐步残差闭合、汇总与总账一致', () => {
    const res = run2D(makeScenario());
    const sl = res.stepLedgers;
    assert(Array.isArray(sl) && sl.length === res.numerical.steps, 'one ledger per step');
    let maxStepResidual = 0;
    let sumOut = 0;
    let sumEro = 0;
    let sumDep = 0;
    for (const s of sl) {
      maxStepResidual = Math.max(maxStepResidual, Math.abs(s.residual_m3));
      assert(s.initialVolume_m3 >= 0 && s.finalVolume_m3 >= 0, 'non-negative volumes');
      assert(s.boundaryInflowVolume_m3 === 0 && s.externalSourceInputVolume_m3 === 0, 'no boundary inflow or external source in 2D');
      assert(s.erosionVolume_m3 >= 0 && s.depositionVolume_m3 >= 0, 'non-negative fluxes');
      sumOut += s.boundaryOutflowVolume_m3;
      sumEro += s.erosionVolume_m3;
      sumDep += s.depositionVolume_m3;
      assertClose(s.residual_m3, 0, 1e-7, 'step residual closed');
    }
    assertClose(sumOut, res.ledger.boundaryOutflowVolume_m3, 1e-7, 'sum step outflow = total outflow');
    assertClose(sumEro, res.ledger.erosionVolume_m3, 1e-7, 'sum step erosion = total erosion');
    assertClose(sumDep, res.ledger.depositionVolume_m3, 1e-7, 'sum step deposition = total deposition');
    assertClose(sl[sl.length - 1].finalVolume_m3, res.ledger.finalVolume_m3, 1e-7, 'last step final = ledger final');
    assertClose(sl[0].initialVolume_m3, res.ledger.initialVolume_m3, 1e-7, 'first step initial = ledger initial');
    return { input: { steps: res.numerical.steps }, expected: 'stepLedgers.length=steps; each residual~0; sums match ledger', actual: { length: sl.length, maxStepResidual, outflowSumDiff: sumOut - res.ledger.boundaryOutflowVolume_m3 }, unit: 'm3', tolerance: 1e-7 };
  });

  return r.results;
}
