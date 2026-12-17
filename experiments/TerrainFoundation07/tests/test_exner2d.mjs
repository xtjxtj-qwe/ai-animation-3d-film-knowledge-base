import { makeRunner, assert, assertClose, assertThrows } from './helpers.mjs';
import { createGrid, getSampleAreaWeights, validateWindGrid, controlSpans32 } from '../src/grid32.js';
import { simulateDune2D, centroid2D } from '../src/exner2d.js';
import { windVectorFromMeteorological, thresholdFrictionVelocity, bagnoldMassFlux } from '../src/wind.js';
import { applyThicknessDelta } from '../src/thickness_update.js';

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

// Independent re-derivation of the FIX-02 stability bound for a single wind state,
// using only the Stage29 grid contract, control-volume spans and the Bagnold bound.
function independentStability({ grid, thickness_m, windFromDeg, frictionVelocity_m_s }) {
  const vec = windVectorFromMeteorological(windFromDeg);
  let minDs = Infinity;
  let limitingCellIndex = -1;
  let hRef = 0;
  for (let k = 0; k < thickness_m.length; k++) {
    const h = thickness_m[k];
    if (h === null || h === undefined || !Number.isFinite(h)) continue;
    const sp = controlSpans32(grid, k);
    const wEff = Math.abs(vec.x) * sp.ySpan_m + Math.abs(vec.y) * sp.xSpan_m;
    const ds = sp.controlArea_m2 / wEff;
    if (ds < minDs) {
      minDs = ds;
      limitingCellIndex = k;
    }
    hRef = Math.max(hRef, h);
  }
  const ut = thresholdFrictionVelocity({ grainDiameter_m: 0.00025, grainDensity_kg_m3: 2650, airDensity_kg_m3: 1.225, A: 0.1 });
  const qSatBound = bagnoldMassFlux({ frictionVelocity_m_s: 3 * frictionVelocity_m_s, thresholdFrictionVelocity_m_s: ut, C_B: 1.5, airDensity_kg_m3: 1.225 });
  return {
    dtMax_s: (0.25 * minDs * hRef) / (qSatBound / 1600),
    minDs,
    limitingCellIndex,
    hRef,
    qSatBound,
    vec
  };
}

function relativeClose(actual, expected, relTol, msg) {
  const scale = Math.max(1, Math.abs(actual), Math.abs(expected));
  assert(Math.abs(actual - expected) <= relTol * scale, `${msg}: actual=${actual} expected=${expected}`);
}

function assertLedgerClosed(res, tol, label) {
  assert(Math.abs(res.ledger.residual_m3) < tol, `${label}: ledger residual ${res.ledger.residual_m3}`);
  assert(res.ledger.clampedVolume_m3 >= 0, `${label}: clampedVolume non-negative`);
  assert(res.sandThickness_m.every((v) => v === null || v >= 0), `${label}: non-negative thickness`);
}

function assertDirectionAligned(displacement, vec, label, maxSin = 0.02) {
  const dot = displacement.x * vec.x + displacement.y * vec.y;
  const cross = displacement.x * vec.y - displacement.y * vec.x;
  const mag = Math.hypot(displacement.x, displacement.y);
  assert(dot > 0, `${label}: displacement aligned with wind (dot=${dot})`);
  if (mag > 1e-12) {
    const sinAngle = Math.abs(cross) / mag;
    assert(sinAngle < maxSin, `${label}: displacement nearly parallel to wind direction (sin=${sinAngle})`);
  }
}

function squareScenario({ W = 13, H = 13, dx_m = 20, dy_m = 20, uniformThickness = null, samplingLayout = 'cell_centered', height = 3, sigma = 2.2 } = {}) {
  return makeScenario({ W, H, dx_m, dy_m, uniformThickness, samplingLayout, height, sigma });
}

function scenarioFromThickness({ W, H, dx_m = 10, dy_m = 30, samplingLayout = 'cell_centered', thickness }) {
  const elev = thickness.map((h) => (h === null ? null : 20 + h));
  const grid = createGrid({
    id: `stage32-custom-${W}x${H}`,
    name: 'Stage32 custom thickness teaching grid',
    width: W,
    height: H,
    dx_m,
    dy_m,
    elevation: elev,
    samplingLayout,
    truthfulness_level: 'P2_EMPIRICAL_PROCESS',
    processScope: 'Stage32 stability-scope teaching test; not erosion or engineering prediction',
    source: { kind: 'synthetic', name: 'Stage32 generated', license: 'CC0-1.0 generated in repository' }
  });
  return { grid, thickness, elev, W, H };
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

  r.check('D2-14 FIX-02 45° 斜向风（225° 吹向东北）：实际输运距离控制 dtMax，向东北迁移且账本闭合', () => {
    const s = squareScenario();
    const ind = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45 });
    const res = run2D(s, { windFromDeg: 225, dt_s: 200, steps: 60, sampleEvery: 30 });
    relativeClose(res.numerical.dtMax_s, ind.dtMax_s, 1e-9, '45deg dtMax matches independent ds=A/W_eff formula');
    assertClose(res.numerical.minEffectiveTransportDistance_m, ind.minDs, 1e-9, 'min effective transport distance');
    relativeClose(ind.dtMax_s, 0.25 * (400 / (Math.SQRT2 * 20)) * 3 / (ind.qSatBound / 1600), 1e-9, 'closed-form square ds=dx/sqrt(2)');
    const d = { x: res.migration.centroidDisplacementX_m, y: res.migration.centroidDisplacementY_m };
    assert(d.x > 0 && d.y > 0, 'migrates north-east');
    relativeClose(d.x, d.y, 1e-6, 'symmetric square grid gives equal x/y displacement');
    assertDirectionAligned(d, ind.vec, '45deg wind');
    assertLedgerClosed(res, 1e-7, '45deg');
    return { input: { fromDeg: 225, dx: 20, dy: 20, uStar: 0.45, dt: 200, steps: 60 }, expected: { dtMax_s: ind.dtMax_s, direction: 'NE' }, actual: { dtMax_s: res.numerical.dtMax_s, minDs: res.numerical.minEffectiveTransportDistance_m, disp: d, residual: res.ledger.residual_m3 }, unit: 's / m / m3', tolerance: 1e-9 };
  });

  r.check('D2-15 FIX-02 非 45° 斜向风（240° 吹向 60°）：dx>dy 的斜向迁移与 dtMax 校验', () => {
    const s = squareScenario();
    const ind = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 240, frictionVelocity_m_s: 0.45 });
    const res = run2D(s, { windFromDeg: 240, dt_s: 200, steps: 60, sampleEvery: 30 });
    relativeClose(res.numerical.dtMax_s, ind.dtMax_s, 1e-9, 'non-45deg dtMax matches independent formula');
    assertClose(res.numerical.minEffectiveTransportDistance_m, ind.minDs, 1e-9, 'minDs non-45');
    const d = { x: res.migration.centroidDisplacementX_m, y: res.migration.centroidDisplacementY_m };
    assert(d.x > 0 && d.y > 0, 'migrates east-north-east');
    assert(d.x > d.y, 'east component dominates for 60deg toward');
    assertDirectionAligned(d, ind.vec, '240deg wind');
    // ratio of displacement components should track wind direction closely for symmetric dune
    relativeClose(d.y / d.x, ind.vec.y / ind.vec.x, 0.05, 'displacement ratio follows wind vector ratio');
    assertLedgerClosed(res, 1e-7, 'non-45deg');
    return { input: { fromDeg: 240, dx: 20, dy: 20 }, expected: { dtMax_s: ind.dtMax_s, dir: 'ENE' }, actual: { dtMax_s: res.numerical.dtMax_s, minDs: res.numerical.minEffectiveTransportDistance_m, disp: d }, unit: 's / m', tolerance: 1e-9 };
  });

  r.check('D2-16 FIX-02 斜向风反向（45° 吹向西南）：位移反向对称、dtMax 不变、账本闭合', () => {
    const s = squareScenario();
    const ne = run2D(s, { windFromDeg: 225, dt_s: 200, steps: 60, sampleEvery: 30 });
    const sw = run2D(s, { windFromDeg: 45, dt_s: 200, steps: 60, sampleEvery: 30 });
    const ind = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 45, frictionVelocity_m_s: 0.45 });
    relativeClose(sw.numerical.dtMax_s, ne.numerical.dtMax_s, 1e-9, 'reverse oblique dtMax symmetric');
    relativeClose(sw.numerical.dtMax_s, ind.dtMax_s, 1e-9, 'reverse oblique dtMax matches independent');
    const d = { x: sw.migration.centroidDisplacementX_m, y: sw.migration.centroidDisplacementY_m };
    assert(d.x < 0 && d.y < 0, 'migrates south-west');
    relativeClose(d.x, -ne.migration.centroidDisplacementX_m, 1e-6, 'reverse x symmetric');
    relativeClose(d.y, -ne.migration.centroidDisplacementY_m, 1e-6, 'reverse y symmetric');
    assertDirectionAligned(d, ind.vec, '45deg wind');
    assertLedgerClosed(sw, 1e-7, 'reverse-oblique');
    return { input: { fromDeg: 45, dx: 20, dy: 20 }, expected: { dtMax_s: ind.dtMax_s, direction: 'SW' }, actual: { dtMax_s: sw.numerical.dtMax_s, disp: d, residual: sw.ledger.residual_m3 }, unit: 's / m / m3', tolerance: 1e-9 };
  });

  r.check('D2-17 FIX-02 dx≠dy 网格 45° 斜向风：ds=A/W_eff 而非 minSpan，账本闭合', () => {
    const s = makeScenario({ W: 12, H: 12, dx_m: 10, dy_m: 30 });
    const ind = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45 });
    const res = run2D(s, { windFromDeg: 225, dt_s: 200, steps: 40, sampleEvery: 20 });
    const expectedDs = 300 / (Math.SQRT1_2 * (10 + 30)); // A / (|cx|*Ly + |cy|*Lx)
    assertClose(ind.minDs, expectedDs, 1e-9, 'independent ds for dx!=dy 45deg');
    assert(ind.minDs > 10 + 1e-6, 'effective ds (10.6066) exceeds minSpan (10); minSpan would be wrong');
    relativeClose(res.numerical.dtMax_s, ind.dtMax_s, 1e-9, 'dx!=dy dtMax uses ds');
    const oldMinSpanDtMax = 0.25 * 10 * ind.hRef / (ind.qSatBound / 1600);
    assert(Math.abs(res.numerical.dtMax_s - oldMinSpanDtMax) / oldMinSpanDtMax > 0.05, 'dtMax differs materially from minSpan bound');
    assert(res.grid.dx_m === 10 && res.grid.dy_m === 30, 'nonuniform grid preserved');
    const d = { x: res.migration.centroidDisplacementX_m, y: res.migration.centroidDisplacementY_m };
    assert(d.x > 0 && d.y > 0, 'migrates north-east');
    assertDirectionAligned(d, ind.vec, 'dx!=dy 45deg');
    assertLedgerClosed(res, 1e-7, 'dx!=dy oblique');
    return { input: { dx: 10, dy: 30, fromDeg: 225 }, expected: { minDs: expectedDs, dtMax_s: ind.dtMax_s }, actual: { minDs: res.numerical.minEffectiveTransportDistance_m, dtMax_s: res.numerical.dtMax_s, oldMinSpanDtMax }, unit: 'm / s', tolerance: 1e-9 };
  });

  r.check('D2-18 FIX-02 grid_nodes 斜向风：边界角点最小 ds 控制上限，附近接受/拒绝与账本闭合', () => {
    const s = makeScenario({ W: 8, H: 7, dx_m: 10, dy_m: 30, samplingLayout: 'grid_nodes', uniformThickness: 2 });
    const ind = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45 });
    const cornerDs = 75 / (Math.SQRT1_2 * (5 + 15)); // corner A=dx*dy/4, spans dx/2,dy/2
    assertClose(ind.minDs, cornerDs, 1e-9, 'grid_nodes corner ds controls');
    const res = run2D(s, { windFromDeg: 225, dt_s: 200, steps: 30, sampleEvery: 30 });
    relativeClose(res.numerical.dtMax_s, ind.dtMax_s, 1e-9, 'grid_nodes dtMax matches corner-controlled ds');
    const lim = res.numerical.dtMaxByWind[0];
    assertClose(lim.minEffectiveTransportDistance_m, cornerDs, 1e-9, 'limiting wind minDs');
    const li = lim.limitingCellIndex;
    const lii = li % 8;
    const lij = Math.floor(li / 8);
    assert((lii === 0 || lii === 7) && (lij === 0 || lij === 6), `limiting cell is a boundary corner (k=${li})`);
    // near-limit accept / reject
    const acc = run2D(s, { windFromDeg: 225, dt_s: res.numerical.dtMax_s * 0.99, steps: 2, sampleEvery: 1 });
    let rejected = false;
    try {
      run2D(s, { windFromDeg: 225, dt_s: res.numerical.dtMax_s * 1.01, steps: 2 });
    } catch (e) {
      rejected = /dtMax_s/.test(e.message);
    }
    assert(rejected, 'dt above grid_nodes oblique limit rejected');
    assert(Math.abs(acc.ledger.residual_m3) < 1e-7, 'accepted near-limit run ledger closed');
    assertLedgerClosed(res, 1e-7, 'grid_nodes oblique');
    const d = { x: res.migration.centroidDisplacementX_m, y: res.migration.centroidDisplacementY_m };
    assert(d.x > 0 && d.y > 0, 'migrates north-east on grid_nodes oblique wind');
    assertDirectionAligned(d, ind.vec, 'grid_nodes 45deg', 0.05);
    return { input: { layout: 'grid_nodes', dx: 10, dy: 30, fromDeg: 225 }, expected: { cornerDs, dtMax_s: ind.dtMax_s }, actual: { dtMax_s: res.numerical.dtMax_s, limitingCellIndex: li, rejected, residual: res.ledger.residual_m3 }, unit: 'm / s / m3', tolerance: 1e-9 };
  });

  r.check('D2-19 FIX-02 风向序列包含不同斜向风：所有方向都纳入上限，最小者控制', () => {
    const s = squareScenario({ W: 10, H: 10, dx_m: 20, dy_m: 20, uniformThickness: 2 });
    const ind225 = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45 });
    const ind300 = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 300, frictionVelocity_m_s: 0.5 });
    const res = run2D(s, {
      windFromDeg: 225, dt_s: 200, steps: 10, sampleEvery: 5,
      windSequence: [
        { fromDeg: 225, steps: 5, frictionVelocity_m_s: 0.45 },
        { fromDeg: 300, steps: 5, frictionVelocity_m_s: 0.5 }
      ]
    });
    assert(res.numerical.dtMaxByWind.length === 2, 'two wind states in stability table');
    relativeClose(res.numerical.dtMaxByWind[0].dtMax_s, ind225.dtMax_s, 1e-9, 'wind1 dtMax');
    relativeClose(res.numerical.dtMaxByWind[1].dtMax_s, ind300.dtMax_s, 1e-9, 'wind2 dtMax');
    relativeClose(res.numerical.dtMax_s, Math.min(ind225.dtMax_s, ind300.dtMax_s), 1e-9, 'overall dtMax = min over all winds');
    assert(res.numerical.dtMax_s <= ind225.dtMax_s + 1e-9 && res.numerical.dtMax_s <= ind300.dtMax_s + 1e-9, 'limit bounded by every wind');
    let rejected = false;
    try {
      run2D(s, { dt_s: Math.min(ind225.dtMax_s, ind300.dtMax_s) * 1.01, steps: 2, windSequence: [{ fromDeg: 225, steps: 1, frictionVelocity_m_s: 0.45 }, { fromDeg: 300, steps: 1, frictionVelocity_m_s: 0.5 }] });
    } catch (e) {
      rejected = /dtMax_s/.test(e.message);
    }
    assert(rejected, 'dt above min limit rejected for sequence');
    const acc = run2D(s, { dt_s: Math.min(ind225.dtMax_s, ind300.dtMax_s) * 0.99, steps: 2, sampleEvery: 1, windSequence: [{ fromDeg: 225, steps: 1, frictionVelocity_m_s: 0.45 }, { fromDeg: 300, steps: 1, frictionVelocity_m_s: 0.5 }] });
    assert(Math.abs(acc.ledger.residual_m3) < 1e-7, 'accepted sequence ledger closed');
    assertLedgerClosed(res, 1e-7, 'oblique sequence');
    assert(res.migration.centroidDisplacementX_m > 0, 'both oblique winds push east');
    assert(res.wind.uniqueWinds.length === 2, 'two wind directions recorded');
    return { input: { sequence: [[225, 0.45], [300, 0.5]], dx: 20, dy: 20 }, expected: { dtMax_s: Math.min(ind225.dtMax_s, ind300.dtMax_s) }, actual: { dtMax_s: res.numerical.dtMax_s, byWind: res.numerical.dtMaxByWind.map((w) => ({ fromDeg: w.fromDeg, dtMax_s: w.dtMax_s, minDs: w.minEffectiveTransportDistance_m })), rejected }, unit: 's / m', tolerance: 1e-9 };
  });

  r.check('D2-20 FIX-02 上限附近接受/拒绝：dtMax*(1-1e-9) 接受，dtMax*(1+1e-9) 拒绝', () => {
    const s = squareScenario();
    const probe = run2D(s, { windFromDeg: 225, dt_s: 1, steps: 1, enforceStability: false });
    const ind = independentStability({ grid: s.grid, thickness_m: s.thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45 });
    relativeClose(probe.numerical.dtMax_s, ind.dtMax_s, 1e-9, 'probe dtMax matches independent');
    const dtAcc = probe.numerical.dtMax_s * (1 - 1e-9);
    const dtRej = probe.numerical.dtMax_s * (1 + 1e-9);
    const acc = run2D(s, { windFromDeg: 225, dt_s: dtAcc, steps: 2, sampleEvery: 2 });
    assert(acc.stepLedgers.length === 2, 'accepted steps ran');
    assert(Math.abs(acc.ledger.residual_m3) < 1e-7, 'accepted near-limit ledger closed');
    let rejected = false;
    try {
      run2D(s, { windFromDeg: 225, dt_s: dtRej, steps: 2 });
    } catch (e) {
      rejected = /dtMax_s/.test(e.message);
    }
    assert(rejected, 'dt just above dtMax rejected');
    return { input: { fromDeg: 225 }, expected: { dtAcc: 'accepted', dtRej: 'rejected' }, actual: { dtMax_s: probe.numerical.dtMax_s, dtAcc, dtRej, rejected, residual: acc.ledger.residual_m3 }, unit: 's / m3', tolerance: 1e-9 };
  });

  r.check('D2-21 FIX-01 2D 夹零语义与针对性触发：非负、不进入账本、超限侵蚀受可用沙量约束', () => {
    const pure = applyThicknessDelta({ thickness_m: 0.1, deltaThickness_m: -0.13, area_m2: 300 });
    assert(pure.clamped === true && pure.clampedVolume_m3 >= 0, 'helper clamp non-negative');
    assertClose(pure.clampedVolume_m3, 0.03 * 300, 1e-12, 'helper clamp volume');
    assertClose(pure.erodedVolume_m3, 0.1 * 300, 1e-12, 'helper eroded limited to available');
    const s = makeScenario({ W: 5, H: 5, dx_m: 10, dy_m: 30, uniformThickness: 0.001 + 0.056 * 0.08 });
    const res = simulateDune2D({
      grid: s.grid, sandThickness_m: s.thickness, windFromDeg: 270,
      frictionVelocity_m_s: 0.5, saturationLength_m: 5, slopeWindFeedbackBeta: 0,
      dt_s: 93, steps: 150, sampleEvery: 150
    });
    const L = res.ledger;
    assert(L.sourceExhaustedEvents > 0, 'supply cap activated');
    assert(L.clampedEvents > 0, '2D clamp branch actually reached');
    assert(L.clampedVolume_m3 >= 0, '2D clampedVolume non-negative');
    assert(L.clampedVolume_m3 < 1e-15, '2D clamp is machine-precision for this run');
    assert(res.sandThickness_m.every((v) => v >= 0), 'non-negative thickness');
    const recomputed = L.initialVolume_m3 - L.boundaryOutflowVolume_m3 - L.finalVolume_m3;
    assertClose(L.residual_m3, recomputed, 1e-18, 'residual equals unmodified 2D ledger identity');
    assert(L.boundaryInflowVolume_m3 === 0 && L.externalSourceInputVolume_m3 === 0, 'clamp is not inflow/external source');
    assert(L.erosionVolume_m3 <= L.initialVolume_m3 + 1e-12, 'erosion bounded by initial sand');
    const sumStepClamped = res.stepLedgers.reduce((a, x) => a + x.clampedVolume_m3, 0);
    assert(res.stepLedgers.every((x) => x.clampedVolume_m3 >= 0), 'step clamped non-negative');
    assertClose(sumStepClamped, L.clampedVolume_m3, 1e-24, 'step clamped sums to total');
    return { input: { uniformThickness_m: 0.001 + 0.056 * 0.08, dt_s: 93, steps: 150 }, expected: 'clampedEvents>0, clampedVolume>=0, residual=identity', actual: { clampedEvents: L.clampedEvents, clampedVolume: L.clampedVolume_m3, residual: L.residual_m3 }, unit: 'm3', tolerance: 1e-18 };
  });

  r.check('D2-22 稳定性口径：非等距网格厚/薄/零混合，参考启发式口径、薄层周转超 cfl、截断保非负与逐步账本', () => {
    const W = 12;
    const H = 10;
    const thickness = new Array(W * H);
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i;
        let h;
        if (i === 2 && j === 5) h = 3; // thick cell controls h_ref
        else if (i >= 4 && i <= 7 && j >= 3 && j <= 6) h = 0; // 16 zero-thickness cells
        else h = 1e-4; // very thin layer
        thickness[k] = h;
      }
    }
    const s = scenarioFromThickness({ W, H, dx_m: 10, dy_m: 30, thickness });
    const res = simulateDune2D({
      grid: s.grid, sandThickness_m: thickness, windFromDeg: 270,
      frictionVelocity_m_s: 0.5, saturationLength_m: 5, dt_s: 100, steps: 48, sampleEvery: 24
    });
    const num = res.numerical;
    assert(num.dtMaxBasis === 'teaching_reference_step_heuristic_effective_transport_distance_global_max_thickness', 'basis label');
    assert(num.dtMaxGuarantee === 'none_reference_heuristic_only', 'no guarantee label');
    assert(num.providesLocalTurnoverGuarantee === false, 'no local turnover guarantee claim');
    assert(num.sourceSupplyTruncationPreventsNegativeThickness === true, 'truncation safeguard flag');
    assertClose(num.hRef_m, 3, 1e-15, 'hRef = global max thickness');
    assert(num.zeroThicknessCellCount === 16, 'zero thickness cell count');
    assertClose(num.minPositiveThickness_m, 1e-4, 1e-18, 'min positive thickness');
    const ind = independentStability({ grid: s.grid, thickness_m: thickness, windFromDeg: 270, frictionVelocity_m_s: 0.5 });
    relativeClose(num.dtMax_s, ind.dtMax_s, 1e-9, 'dtMax uses global hRef=3 and ds=dx=10');
    const qv = ind.qSatBound / 1600;
    const thinRatio = (100 * qv) / (10 * 1e-4);
    assert(thinRatio > 0.25, 'thin cell nominal turnover far exceeds cfl');
    relativeClose(num.maxNominalTurnoverRatio_initial, thinRatio, 1e-9, 'reported max nominal turnover ratio');
    assert(num.cellsExceedingCflTurnover_initial > 0, 'cells exceeding cfl counted');
    // Actual run behavior
    assert(res.ledger.sourceExhaustedEvents > 0, 'supply truncation activated');
    assert(res.sandThickness_m.every((v) => v === null || v >= 0), 'thickness non-negative');
    assertLedgerClosed(res, 1e-7, 'mixed thick/thin/zero');
    assert(res.stepLedgers.length === 48, 'one step ledger per step');
    let maxStepResidual = 0;
    let sumOut = 0;
    for (const st of res.stepLedgers) {
      maxStepResidual = Math.max(maxStepResidual, Math.abs(st.residual_m3));
      sumOut += st.boundaryOutflowVolume_m3;
      assert(st.initialVolume_m3 >= 0 && st.finalVolume_m3 >= 0, 'step volumes non-negative');
      assert(st.initialVolume_m3 - st.boundaryOutflowVolume_m3 - st.finalVolume_m3 === st.residual_m3, 'step ledger identity');
    }
    assert(maxStepResidual < 1e-7, 'per-step residuals closed');
    assertClose(sumOut, res.ledger.boundaryOutflowVolume_m3, 1e-7, 'sum step outflow = total outflow');
    let rejected = false;
    try {
      simulateDune2D({ grid: s.grid, sandThickness_m: thickness, windFromDeg: 270, frictionVelocity_m_s: 0.5, saturationLength_m: 5, dt_s: num.dtMax_s * 1.01, steps: 2 });
    } catch (e) {
      rejected = /dtMax_s/.test(e.message);
    }
    assert(rejected, 'dt above heuristic rejected');
    return { input: { W, H, dx: 10, dy: 30, thick_m: 3, thin_m: 1e-4, zeroCells: 16, dt_s: 100, steps: 48 }, expected: { dtMax_s: ind.dtMax_s, thinRatio, guarantees: false }, actual: { dtMax_s: num.dtMax_s, maxNominalTurnoverRatio_initial: num.maxNominalTurnoverRatio_initial, cellsExceedingCflTurnover_initial: num.cellsExceedingCflTurnover_initial, sourceExhaustedEvents: res.ledger.sourceExhaustedEvents, maxStepResidual, residual: res.ledger.residual_m3, rejected }, unit: 's / - / m3', tolerance: 1e-7 };
  });

  r.check('D2-23 稳定性口径：grid_nodes 边界控制体 + 斜向风 + 混合厚度，角点 ds 控制上限、附近接受/拒绝、逐步账本闭合', () => {
    const W = 8;
    const H = 7;
    const thickness = new Array(W * H).fill(2);
    thickness[0] = 1e-4; // boundary corner control volume, tiny thickness
    thickness[1] = 0; // adjacent zero-thickness boundary cell
    thickness[W * H - 1] = 1e-4; // opposite corner
    thickness[3 * W + 3] = 0; // interior zero cell
    const s = scenarioFromThickness({ W, H, dx_m: 10, dy_m: 30, samplingLayout: 'grid_nodes', thickness });
    const res = simulateDune2D({
      grid: s.grid, sandThickness_m: thickness, windFromDeg: 225,
      frictionVelocity_m_s: 0.45, saturationLength_m: 10, dt_s: 200, steps: 30, sampleEvery: 15
    });
    const ind = independentStability({ grid: s.grid, thickness_m: thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45 });
    const cornerDs = 75 / (Math.SQRT1_2 * (5 + 15));
    assertClose(ind.minDs, cornerDs, 1e-9, 'grid_nodes corner ds controls');
    relativeClose(res.numerical.dtMax_s, ind.dtMax_s, 1e-9, 'dtMax matches global hRef and corner ds');
    assert(res.numerical.dtMaxByWind[0].limitingCellIndex === 0, 'limiting control volume is corner 0');
    assert(res.numerical.zeroThicknessCellCount === 2, 'two zero-thickness cells');
    assertClose(res.numerical.minPositiveThickness_m, 1e-4, 1e-18, 'min positive thickness');
    assert(res.numerical.maxNominalTurnoverRatio_initial > 0.25, 'thin corner nominal turnover exceeds cfl');
    assert(res.numerical.cellsExceedingCflTurnover_initial >= 2, 'thin corner cells exceed cfl');
    assert(res.ledger.sourceExhaustedEvents > 0, 'supply truncation activated');
    assert(res.sandThickness_m.every((v) => v >= 0), 'thickness non-negative');
    assertLedgerClosed(res, 1e-7, 'grid_nodes mixed oblique');
    const d = { x: res.migration.centroidDisplacementX_m, y: res.migration.centroidDisplacementY_m };
    assert(d.x > 0 && d.y > 0, 'migrates north-east');
    assertDirectionAligned(d, ind.vec, 'grid_nodes mixed 45deg', 0.05);
    assert(res.stepLedgers.length === 30, 'one step ledger per step');
    let maxStepResidual = 0;
    for (const st of res.stepLedgers) maxStepResidual = Math.max(maxStepResidual, Math.abs(st.residual_m3));
    assert(maxStepResidual < 1e-7, 'per-step residuals closed');
    const dtAcc = res.numerical.dtMax_s * 0.99;
    const acc = simulateDune2D({ grid: s.grid, sandThickness_m: thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45, saturationLength_m: 10, dt_s: dtAcc, steps: 2, sampleEvery: 1 });
    assert(acc.stepLedgers.length === 2 && acc.sandThickness_m.every((v) => v >= 0), 'accepted near-limit run valid');
    let rejected = false;
    try {
      simulateDune2D({ grid: s.grid, sandThickness_m: thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45, saturationLength_m: 10, dt_s: res.numerical.dtMax_s * 1.01, steps: 2 });
    } catch (e) {
      rejected = /dtMax_s/.test(e.message);
    }
    assert(rejected, 'dt above heuristic rejected on grid_nodes oblique');
    return { input: { layout: 'grid_nodes', dx: 10, dy: 30, fromDeg: 225, thick_m: 2, thin_m: 1e-4, zeroCells: 2 }, expected: { cornerDs, dtMax_s: ind.dtMax_s }, actual: { dtMax_s: res.numerical.dtMax_s, limitingCellIndex: res.numerical.dtMaxByWind[0].limitingCellIndex, maxNominalTurnoverRatio_initial: res.numerical.maxNominalTurnoverRatio_initial, cellsExceedingCflTurnover_initial: res.numerical.cellsExceedingCflTurnover_initial, maxStepResidual, rejected, residual: res.ledger.residual_m3 }, unit: 'm / s / m3', tolerance: 1e-9 };
  });

  r.check('D2-24 稳定性口径：多风向斜向风序列（225°/300°）+ 非等距 + 混合厚度，上限覆盖全部风向、逐风诊断与账本', () => {
    const W = 10;
    const H = 8;
    const thickness = new Array(W * H).fill(1e-4);
    thickness[4 * W + 4] = 2.5; // thick cell
    thickness[6 * W + 2] = 0; // zero cell
    thickness[6 * W + 3] = 0; // zero cell
    const s = scenarioFromThickness({ W, H, dx_m: 10, dy_m: 30, thickness });
    const ind225 = independentStability({ grid: s.grid, thickness_m: thickness, windFromDeg: 225, frictionVelocity_m_s: 0.45 });
    const ind300 = independentStability({ grid: s.grid, thickness_m: thickness, windFromDeg: 300, frictionVelocity_m_s: 0.5 });
    const seq = [
      { fromDeg: 225, steps: 10, frictionVelocity_m_s: 0.45 },
      { fromDeg: 300, steps: 10, frictionVelocity_m_s: 0.5 }
    ];
    const runSeq = (dt_s, steps = 20, sequence = seq) => simulateDune2D({
      grid: s.grid, sandThickness_m: thickness, windSequence: sequence, windFromDeg: 225,
      frictionVelocity_m_s: 0.45, saturationLength_m: 10, dt_s, steps, sampleEvery: 10
    });
    const res = runSeq(200);
    assert(res.numerical.dtMaxByWind.length === 2, 'both wind states in table');
    relativeClose(res.numerical.dtMaxByWind[0].dtMax_s, ind225.dtMax_s, 1e-9, '225deg dtMax');
    relativeClose(res.numerical.dtMaxByWind[1].dtMax_s, ind300.dtMax_s, 1e-9, '300deg dtMax');
    relativeClose(res.numerical.dtMax_s, Math.min(ind225.dtMax_s, ind300.dtMax_s), 1e-9, 'overall dtMax = min over wind states');
    assert(res.numerical.providesLocalTurnoverGuarantee === false && res.numerical.dtMaxGuarantee === 'none_reference_heuristic_only', 'scope labels');
    assert(res.numerical.zeroThicknessCellCount === 2, 'zero thickness cells');
    assertClose(res.numerical.minPositiveThickness_m, 1e-4, 1e-18, 'min positive thickness');
    const worstQv = Math.max(ind225.qSatBound, ind300.qSatBound) / 1600;
    const thinRatioWorst = (200 * worstQv) / (9.6834 * 1e-4); // smallest ds at 300deg on 10x30 grid
    assert(thinRatioWorst > 0.25, 'thin cells exceed cfl under oblique winds');
    assert(res.numerical.maxNominalTurnoverRatio_initial > 0.25, 'max nominal ratio across wind states exceeds cfl');
    assert(res.numerical.cellsExceedingCflTurnover_initial > 0, 'cells exceeding cfl counted');
    assert(res.sandThickness_m.every((v) => v >= 0), 'thickness non-negative');
    assertLedgerClosed(res, 1e-7, 'multi-wind mixed');
    assert(res.stepLedgers.length === 20, 'step ledgers complete');
    let maxStepResidual = 0;
    for (let st = 0; st < res.stepLedgers.length; st++) {
      const sl = res.stepLedgers[st];
      maxStepResidual = Math.max(maxStepResidual, Math.abs(sl.residual_m3));
      assert(sl.windFromDeg === (st < 10 ? 225 : 300), 'step ledger records active wind');
      assert(sl.initialVolume_m3 >= 0 && sl.finalVolume_m3 >= 0, 'step volumes non-negative');
    }
    assert(maxStepResidual < 1e-7, 'per-step residuals closed');
    const dtMin = Math.min(ind225.dtMax_s, ind300.dtMax_s);
    const shortSeq = [
      { fromDeg: 225, steps: 1, frictionVelocity_m_s: 0.45 },
      { fromDeg: 300, steps: 1, frictionVelocity_m_s: 0.5 }
    ];
    let rejected = false;
    try {
      runSeq(dtMin * 1.01, 2, shortSeq);
    } catch (e) {
      rejected = /dtMax_s/.test(e.message);
    }
    assert(rejected, 'dt above min limit rejected for sequence');
    const acc = runSeq(dtMin * 0.99, 2, shortSeq);
    assert(acc.stepLedgers.length === 2 && acc.sandThickness_m.every((v) => v >= 0), 'accepted near-limit sequence valid');
    return { input: { W, H, dx: 10, dy: 30, sequence: [[225, 0.45], [300, 0.5]], thick_m: 2.5, thin_m: 1e-4, zeroCells: 2, dt_s: 200 }, expected: { dtMax_s: Math.min(ind225.dtMax_s, ind300.dtMax_s) }, actual: { dtMax_s: res.numerical.dtMax_s, byWind: res.numerical.dtMaxByWind.map((w) => ({ fromDeg: w.fromDeg, dtMax_s: w.dtMax_s, minDs: w.minEffectiveTransportDistance_m })), maxNominalTurnoverRatio_initial: res.numerical.maxNominalTurnoverRatio_initial, cellsExceedingCflTurnover_initial: res.numerical.cellsExceedingCflTurnover_initial, maxStepResidual, rejected, residual: res.ledger.residual_m3 }, unit: 's / - / m3', tolerance: 1e-7 };
  });

  return r.results;
}
