import { makeRunner, assert, assertClose, assertThrows } from './helpers.mjs';
import { simulateDune1D, makeDuneProfile, sandCentroid1D } from '../src/exner1d.js';
import { thresholdFrictionVelocity } from '../src/wind.js';

const BASE = {
  dx_m: 2,
  saturationLength_m: 8,
  frictionVelocity_m_s: 0.45,
  dt_s: 500,
  steps: 300,
  sampleEvery: 100
};

function profile(shape = 'gaussian', baseline = 0) {
  return makeDuneProfile({ n: 60, dx_m: 2, height_m: 4, halfWidth_m: 10, shape, baselineThickness_m: baseline });
}

function run(overrides = {}) {
  const { shape = 'gaussian', baselineThickness_m = 0, ...rest } = overrides;
  const p = profile(shape, baselineThickness_m);
  return simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, ...rest });
}

function maxAbsResidual(r) {
  return Math.abs(r.ledger.residual_m3);
}

export function runDune1DTests() {
  const r = makeRunner();

  r.check('D1-01 低于起动阈值：床面不变、无流出、账本闭合', () => {
    const res = run({ frictionVelocity_m_s: 0.2, steps: 80 });
    const diff = Math.max(...res.sandThickness_m.map((v, i) => Math.abs(v - res.initialThickness_m[i])));
    assert(res.transport.thresholdExceeded === false, 'threshold not exceeded');
    assert(res.transport.qSat_kg_m_s === 0, 'qSat zero');
    assert(diff < 1e-12, 'thickness unchanged');
    assert(res.ledger.boundaryOutflowVolume_m3 === 0, 'no outflow');
    assertClose(res.ledger.residual_m3, 0, 1e-9, 'ledger closed');
    return { input: { uStar: 0.2, ut: res.transport.thresholdFrictionVelocity_m_s }, expected: { maxDelta: 0, outflow: 0 }, actual: { maxDelta: diff, outflow: res.ledger.boundaryOutflowVolume_m3 }, unit: 'm / m3', tolerance: 1e-12 };
  });

  r.check('D1-02 超过阈值：侵蚀、沉积、向下风向迁移、账本闭合', () => {
    const res = run();
    assert(res.transport.thresholdExceeded === true, 'threshold exceeded');
    assert(res.ledger.erosionVolume_m3 > 0, 'erosion positive');
    assert(res.ledger.depositionVolume_m3 > 0, 'deposition positive (needs slope feedback)');
    assert(res.ledger.boundaryOutflowVolume_m3 > 0, 'outflow positive');
    assert(res.migration.centroidDisplacement_m > 0, '+s migration expected');
    assert(maxAbsResidual(res) < 1e-8, 'ledger closes');
    return { input: { uStar: 0.45, steps: res.numerical.steps, dt_s: res.numerical.dt_s }, expected: 'erosion>0,deposition>0,outflow>0,dx>0,residual~0', actual: { erosion: res.ledger.erosionVolume_m3, deposition: res.ledger.depositionVolume_m3, outflow: res.ledger.boundaryOutflowVolume_m3, dx: res.migration.centroidDisplacement_m, residual: res.ledger.residual_m3 }, unit: 'm3 / m', tolerance: 1e-8 };
  });

  r.check('D1-03 风向反转：迁移方向反向且对称幅度一致（对称沙丘）', () => {
    const fwd = run({ windDirection: 1 });
    const rev = run({ windDirection: -1 });
    assert(fwd.migration.centroidDisplacement_m > 0, 'forward +s');
    assert(rev.migration.centroidDisplacement_m < 0, 'reverse -s');
    assertClose(rev.migration.centroidDisplacement_m, -fwd.migration.centroidDisplacement_m, 1e-9, 'symmetric displacement');
    assert(maxAbsResidual(rev) < 1e-8, 'reverse ledger closed');
    return { input: { windDirection: [-1, 1] }, expected: 'reverse = -forward', actual: [rev.migration.centroidDisplacement_m, fwd.migration.centroidDisplacement_m], unit: 'm', tolerance: 1e-9 };
  });

  r.check('D1-04 增大风力：输沙通量、侵蚀量与边界流出均增大', () => {
    const low = run({ frictionVelocity_m_s: 0.38 });
    const high = run({ frictionVelocity_m_s: 0.5 });
    assert(high.transport.qSat_kg_m_s > low.transport.qSat_kg_m_s, 'qSat increases');
    assert(high.ledger.erosionVolume_m3 > low.ledger.erosionVolume_m3, 'erosion increases');
    assert(high.ledger.boundaryOutflowVolume_m3 > low.ledger.boundaryOutflowVolume_m3, 'outflow increases');
    assert(maxAbsResidual(low) < 1e-8 && maxAbsResidual(high) < 1e-8, 'ledgers closed');
    return { input: { uStar: [0.38, 0.5] }, expected: 'high>low', actual: { erosion: [low.ledger.erosionVolume_m3, high.ledger.erosionVolume_m3], outflow: [low.ledger.boundaryOutflowVolume_m3, high.ledger.boundaryOutflowVolume_m3], qSat: [low.transport.qSat_kg_m_s, high.transport.qSat_kg_m_s] }, unit: 'm3 / kg/(m s)', tolerance: 0 };
  });

  r.check('D1-05 饱和长度响应：Ls 越小越快饱和，相同时间输运更强', () => {
    const shortLs = run({ saturationLength_m: 3 });
    const longLs = run({ saturationLength_m: 40 });
    assert(shortLs.ledger.boundaryOutflowVolume_m3 > longLs.ledger.boundaryOutflowVolume_m3, 'shorter Ls more outflow');
    assert(shortLs.ledger.erosionVolume_m3 > longLs.ledger.erosionVolume_m3, 'shorter Ls more erosion');
    assert(maxAbsResidual(shortLs) < 1e-8 && maxAbsResidual(longLs) < 1e-8, 'ledgers closed');
    return { input: { Ls: [3, 40] }, expected: 'Ls3>Ls40', actual: { outflow: [shortLs.ledger.boundaryOutflowVolume_m3, longLs.ledger.boundaryOutflowVolume_m3] }, unit: 'm3', tolerance: 0 };
  });

  r.check('D1-06 有限沙源耗尽：厚度非负、侵蚀不超初始沙量、账本闭合', () => {
    const thin = new Array(100).fill(0.05);
    const res = simulateDune1D({
      sandThickness_m: thin, dx_m: 2, saturationLength_m: 5, frictionVelocity_m_s: 0.5,
      dt_s: 500, steps: 120, slopeWindFeedbackBeta: 0, sampleEvery: 60
    });
    assert(res.ledger.sourceExhaustedEvents > 0, 'supply cap activated');
    assert(Math.min(...res.sandThickness_m) >= 0, 'no negative thickness');
    assert(res.ledger.erosionVolume_m3 <= res.ledger.initialVolume_m3 + 1e-9, 'erosion limited by available sand');
    assert(res.ledger.boundaryOutflowVolume_m3 <= res.ledger.initialVolume_m3 + 1e-9, 'outflow limited by initial mass');
    assertClose(res.ledger.residual_m3, 0, 1e-8, 'ledger closed');
    return { input: { thickness_m: 0.05, n: 100 }, expected: 'events>0,min>=0,erosion<=initial,residual~0', actual: { events: res.ledger.sourceExhaustedEvents, min: Math.min(...res.sandThickness_m), erosion: res.ledger.erosionVolume_m3, initial: res.ledger.initialVolume_m3, residual: res.ledger.residual_m3 }, unit: 'm / m3', tolerance: 1e-8 };
  });

  r.check('D1-07 充足沙源 vs 有限沙源：充足供给产生更多输运但不破坏守恒', () => {
    const limited = run({ steps: 200, baselineThickness_m: 0.02 });
    const abundant = run({ steps: 200, baselineThickness_m: 5 });
    assert(abundant.ledger.erosionVolume_m3 > limited.ledger.erosionVolume_m3, 'abundant erodes more');
    assert(abundant.ledger.boundaryOutflowVolume_m3 > limited.ledger.boundaryOutflowVolume_m3, 'abundant outflow larger');
    assert(limited.ledger.sourceExhaustedEvents > 0, 'limited supply capped');
    assert(maxAbsResidual(limited) < 1e-8 && maxAbsResidual(abundant) < 1e-8, 'ledgers closed');
    return { input: { baselineThickness: [0.02, 5] }, expected: 'abundant>limited; limited capped', actual: { outflow: [limited.ledger.boundaryOutflowVolume_m3, abundant.ledger.boundaryOutflowVolume_m3], events: [limited.ledger.sourceExhaustedEvents, abundant.ledger.sourceExhaustedEvents] }, unit: 'm3', tolerance: 1e-8 };
  });

  r.check('D1-08 不同初始沙丘形态：均向下风向迁移且账本闭合', () => {
    const g = profile('gaussian');
    const a = profile('asymmetric');
    const rg = run({ sandThickness_m: g.thickness_m, steps: 200 });
    const ra = run({ sandThickness_m: a.thickness_m, steps: 200 });
    const shapeDiff = g.thickness_m.reduce((s, v, i) => s + Math.abs(v - a.thickness_m[i]), 0);
    assert(shapeDiff > 1, 'initial shapes differ');
    assert(rg.migration.centroidDisplacement_m > 0 && ra.migration.centroidDisplacement_m > 0, 'both migrate downwind');
    assert(maxAbsResidual(rg) < 1e-8 && maxAbsResidual(ra) < 1e-8, 'ledgers closed');
    return { input: { shapes: ['gaussian', 'asymmetric'] }, expected: 'shapeDiff>0; both dx>0', actual: { shapeDiff, dx: [rg.migration.centroidDisplacement_m, ra.migration.centroidDisplacement_m] }, unit: 'm3 / m', tolerance: 1e-8 };
  });

  r.check('D1-09 上游边界输入：入流计入账本并影响床面', () => {
    const flat = new Array(50).fill(2);
    const res = simulateDune1D({
      sandThickness_m: flat, dx_m: 2, saturationLength_m: 8, frictionVelocity_m_s: 0.45,
      dt_s: 500, steps: 100, upstreamInflow_kg_m_s: 0.01, slopeWindFeedbackBeta: 0, sampleEvery: 50
    });
    const expectedInflow = (100 * 500 * 0.01) / 1600;
    assertClose(res.ledger.boundaryInflowVolume_m3, expectedInflow, 1e-9, 'inflow volume');
    assert(res.ledger.boundaryInflowVolume_m3 > 0, 'inflow recorded');
    assertClose(res.ledger.residual_m3, 0, 1e-8, 'ledger closed');
    return { input: { upstreamInflow: 0.01, steps: 100, dt: 500 }, expected: expectedInflow, actual: res.ledger.boundaryInflowVolume_m3, unit: 'm3', tolerance: 1e-9 };
  });

  r.check('D1-10 时间步稳定性：超限拒绝，较小 dt 收敛', () => {
    const p = profile();
    let threw = false;
    try {
      simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, dt_s: 20000, steps: 2 });
    } catch (e) {
      threw = /dtMax_s/.test(e.message);
    }
    assert(threw, 'oversized dt rejected');
    const coarse = simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, dt_s: 1000, steps: 60, sampleEvery: 60 });
    const medium = simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, dt_s: 500, steps: 120, sampleEvery: 120 });
    const fine = simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, dt_s: 250, steps: 240, sampleEvery: 240 });
    const d1 = Math.abs(medium.migration.centroidDisplacement_m - coarse.migration.centroidDisplacement_m);
    const d2 = Math.abs(fine.migration.centroidDisplacement_m - medium.migration.centroidDisplacement_m);
    assert(d2 <= d1 + 1e-9, 'refinement reduces difference');
    assert(maxAbsResidual(coarse) < 1e-8 && maxAbsResidual(medium) < 1e-8 && maxAbsResidual(fine) < 1e-8, 'ledgers closed');
    return { input: { dt: [1000, 500, 250], totalTime: 60000 }, expected: 'dt20000 rejected; d2<=d1', actual: { rejected: threw, d1, d2, dtMax: medium.numerical.dtMax_s }, unit: 'm', tolerance: 1e-9 };
  });

  r.check('D1-11 非法输入拒绝（厚度/风向/步长/缺风）', () => {
    const p = profile();
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m.map((v, i) => (i === 0 ? -1 : v)), ...BASE }), null, 'negative thickness');
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m.map(() => NaN), ...BASE }), null, 'NaN thickness');
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, windDirection: 0 }), null, 'bad wind direction');
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, dt_s: 0 }), null, 'dt zero');
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, steps: 0 }), null, 'steps zero');
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, saturationLength_m: -1 }), null, 'negative Ls');
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m, dx_m: 2, frictionVelocity_m_s: null, windSpeed_m_s: null }), null, 'no wind');
    assertThrows(() => simulateDune1D({ sandThickness_m: p.thickness_m, ...BASE, substrate_m: [1, 2] }), null, 'substrate length');
    return { input: 8, expected: 'RangeError x8', actual: 'RangeError x8', unit: '-', tolerance: 0 };
  });

  r.check('D1-12 质心计算函数与守恒关系', () => {
    const x = [0, 2, 4, 6];
    const h = [0, 1, 3, 0];
    const c = sandCentroid1D({ x_m: x, thickness_m: h, dx_m: 2 });
    assert(c !== null, 'centroid exists');
    assertClose(c.centroid_m, (1 * 2 + 3 * 4) / 4, 1e-12, 'weighted centroid');
    assertClose(c.volumePerWidth_m2, 4 * 2, 1e-12, 'thickness*dx sum');
    return { input: { x, h }, expected: 3.5, actual: c.centroid_m, unit: 'm', tolerance: 1e-12 };
  });

  r.check('D1-13 每步沙量收支记录：步数完整、逐步残差闭合、汇总与总账一致', () => {
    const res = run({ steps: 120, sampleEvery: 60 });
    const sl = res.stepLedgers;
    assert(Array.isArray(sl) && sl.length === res.numerical.steps, 'one ledger per step');
    let maxStepResidual = 0;
    let sumOut = 0;
    let sumIn = 0;
    let sumEro = 0;
    let sumDep = 0;
    for (const s of sl) {
      maxStepResidual = Math.max(maxStepResidual, Math.abs(s.residual_m3));
      assert(s.initialVolume_m3 >= 0 && s.finalVolume_m3 >= 0, 'non-negative volumes');
      assert(s.erosionVolume_m3 >= 0 && s.depositionVolume_m3 >= 0, 'non-negative fluxes');
      sumOut += s.boundaryOutflowVolume_m3;
      sumIn += s.boundaryInflowVolume_m3;
      sumEro += s.erosionVolume_m3;
      sumDep += s.depositionVolume_m3;
      assertClose(s.residual_m3, 0, 1e-9, 'step residual closed');
    }
    assertClose(sumOut, res.ledger.boundaryOutflowVolume_m3, 1e-9, 'sum step outflow = total outflow');
    assertClose(sumIn, res.ledger.boundaryInflowVolume_m3, 1e-9, 'sum step inflow = total inflow');
    assertClose(sumEro, res.ledger.erosionVolume_m3, 1e-9, 'sum step erosion = total erosion');
    assertClose(sumDep, res.ledger.depositionVolume_m3, 1e-9, 'sum step deposition = total deposition');
    assertClose(sl[sl.length - 1].finalVolume_m3, res.ledger.finalVolume_m3, 1e-9, 'last step final = ledger final');
    assertClose(sl[0].initialVolume_m3, res.ledger.initialVolume_m3, 1e-9, 'first step initial = ledger initial');
    return { input: { steps: res.numerical.steps }, expected: 'stepLedgers.length=steps; each residual~0; sums match ledger', actual: { length: sl.length, maxStepResidual, outflowSumDiff: sumOut - res.ledger.boundaryOutflowVolume_m3 }, unit: 'm3', tolerance: 1e-9 };
  });

  return r.results;
}
