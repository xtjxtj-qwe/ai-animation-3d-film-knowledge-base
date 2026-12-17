import { makeRunner, assert, assertClose, assertThrows } from './helpers.mjs';
import { simulateSlabCA, computeShadowMask, mulberry32 } from '../src/ca_compare.js';
import { simulateDune1D, makeDuneProfile } from '../src/exner1d.js';

const PROFILE = makeDuneProfile({ n: 80, dx_m: 2, height_m: 4, halfWidth_m: 10 });

function runCA(overrides = {}) {
  return simulateSlabCA({
    n: 80,
    dx_m: 2,
    initialThickness_m: PROFILE.thickness_m,
    windDirection: 1,
    iterations: 500,
    seed: 42,
    sampleEvery: 100,
    ...overrides
  });
}

export function runCATests() {
  const r = makeRunner();

  r.check('CA-01 质量守恒：整数沙板、初始=最终+流出、残差为 0、厚度非负', () => {
    const res = runCA({ initialThickness_m: makeDuneProfile({ n: 80, dx_m: 2, height_m: 4, halfWidth_m: 10, baselineThickness_m: 1 }).thickness_m });
    assert(res.ledger.initialSlabCount === res.ledger.finalSlabCount + res.ledger.outflowSlabs, 'slab balance');
    assert(res.ledger.erosionSlabs === res.ledger.depositionSlabs + res.ledger.outflowSlabs, 'erosion = deposition + outflow');
    assert(res.ledger.residualSlabs === 0, 'residual slabs zero');
    assertClose(res.ledger.residual_m3, 0, 1e-12, 'residual volume zero');
    assert(res.finalSlabs.every((v) => Number.isInteger(v) && v >= 0), 'non-negative integer slabs');
    assert(res.sandThickness_m.every((v) => v >= 0), 'non-negative thickness');
    return { input: { iterations: res.params.iterations, seed: res.params.seed }, expected: 'residualSlabs=0', actual: { initial: res.ledger.initialSlabCount, final: res.ledger.finalSlabCount, out: res.ledger.outflowSlabs, residual: res.ledger.residualSlabs }, unit: 'slabs', tolerance: 0 };
  });

  r.check('CA-02 风向反转：向下风向迁移且关于中心镜像对称', () => {
    const fwd = runCA({ windDirection: 1 });
    const rev = runCA({ windDirection: -1 });
    assert(fwd.migration.centroidDisplacement_m > 0, 'forward +x');
    assert(rev.migration.centroidDisplacement_m < 0, 'reverse -x');
    // grid and initial condition are symmetric, RNG sequence is identical -> exact mirror expected
    assertClose(rev.migration.centroidDisplacement_m, -fwd.migration.centroidDisplacement_m, 1e-9, 'mirror symmetry');
    return { input: { windDirection: [1, -1] }, expected: 'reverse = -forward', actual: [fwd.migration.centroidDisplacement_m, rev.migration.centroidDisplacement_m], unit: 'm', tolerance: 1e-9 };
  });

  r.check('CA-03 随机种子：同种子确定一致，不同种子结果不同但方向不变', () => {
    const a = runCA({ seed: 7 });
    const b = runCA({ seed: 7 });
    const c = runCA({ seed: 8 });
    assert(JSON.stringify(a.finalSlabs) === JSON.stringify(b.finalSlabs), 'same seed identical');
    assert(JSON.stringify(a.finalSlabs) !== JSON.stringify(c.finalSlabs), 'different seed differs');
    assert(a.migration.centroidDisplacement_m > 0 && c.migration.centroidDisplacement_m > 0, 'direction stable');
    assert(a.ledger.residualSlabs === 0 && c.ledger.residualSlabs === 0, 'both conserve');
    return { input: { seeds: [7, 7, 8] }, expected: 'identical for 7/7, differ for 7/8, both migrate +x', actual: { dx: [a.migration.centroidDisplacement_m, c.migration.centroidDisplacement_m] }, unit: 'm', tolerance: 0 };
  });

  r.check('CA-04 阴影区判定：背风坡落在 15° 阴影角以下', () => {
    // 4 slabs high at index 2, flat elsewhere; dx=2 m, tan(15 deg)*2 = 0.5359 m per slab unit
    const slabs = [0, 1, 4, 1, 1, 1, 1, 0];
    const mask = computeShadowMask(slabs, { dx_m: 2, shadowAngleDeg: 15 });
    assert(mask[0] === false && mask[1] === false && mask[2] === false, 'upwind side not shadowed');
    assert(mask[3] === true, 'first lee cell shadowed');
    // reach at i=4 = max(1, 4-0.5359)-0.5359 = 2.928 > 1 -> shadowed; i=5: 2.392 > 1 shadowed
    assert(mask[4] === true && mask[5] === true, 'lee cells remain shadowed');
    // i=6: reach 1.856 > 1 shadowed; i=7: reach 1.320 > 0 shadowed
    assert(mask[6] === true && mask[7] === true, 'shadow decays linearly with slope');
    const maskFlat = computeShadowMask(new Array(8).fill(2), { dx_m: 2, shadowAngleDeg: 15 });
    assert(maskFlat.every((v) => v === false), 'flat bed has no shadow');
    return { input: { slabs, dx_m: 2, shadowAngleDeg: 15 }, expected: 'lee side shadowed, flat bed not shadowed', actual: mask, unit: 'boolean', tolerance: 0 };
  });

  r.check('CA-05 无沙网格：不发生任何输运，账本为 0', () => {
    const res = simulateSlabCA({ n: 20, dx_m: 2, initialSlabs: new Array(20).fill(0), iterations: 50, seed: 1 });
    assert(res.ledger.initialSlabCount === 0 && res.ledger.finalSlabCount === 0, 'no slabs');
    assert(res.ledger.erosionSlabs === 0 && res.ledger.depositionSlabs === 0 && res.ledger.outflowSlabs === 0, 'no events');
    assert(res.migration.centroidDisplacement_m === null, 'no centroid');
    return { input: { initialSlabs: 'all zero' }, expected: 'zero events', actual: res.ledger, unit: 'slabs', tolerance: 0 };
  });

  r.check('CA-06 与连续模型对照：同风向同沙丘均向下风向迁移，但单位与时间不可直接换算', () => {
    const ca = runCA({ windDirection: 1, iterations: 500 });
    const cont = simulateDune1D({
      sandThickness_m: PROFILE.thickness_m, dx_m: 2, saturationLength_m: 8,
      frictionVelocity_m_s: 0.45, dt_s: 500, steps: 300, sampleEvery: 300
    });
    assert(ca.migration.centroidDisplacement_m > 0, 'CA migrates downwind');
    assert(cont.migration.centroidDisplacement_m > 0, 'continuum migrates downwind');
    assert(ca.truthfulness === 'P0_P1_TEACHING_APPROXIMATION', 'CA truthfulness labelled');
    assert(cont.truthfulness === 'P2_EMPIRICAL_PROCESS', 'continuum truthfulness labelled');
    assert(ca.ledger.residualSlabs === 0, 'CA conserves slabs');
    assert(Math.abs(cont.ledger.residual_m3) < 1e-8, 'continuum conserves volume');
    return { input: { caIterations: 500, continuumSteps: 300 }, expected: 'both dx>0; distinct truthfulness levels', actual: { caDx: ca.migration.centroidDisplacement_m, continuumDx: cont.migration.centroidDisplacement_m }, unit: 'm', tolerance: 0 };
  });

  r.check('CA-07 非法输入拒绝（n/dx/厚度/风向/概率/迭代次数/种子生成器范围）', () => {
    assertThrows(() => simulateSlabCA({ n: 1 }), null, 'n too small');
    assertThrows(() => simulateSlabCA({ n: 10, dx_m: 0 }), null, 'dx zero');
    assertThrows(() => simulateSlabCA({ n: 10, initialThickness_m: new Array(9).fill(0) }), null, 'length mismatch');
    assertThrows(() => simulateSlabCA({ n: 10, initialThickness_m: new Array(10).fill(-1) }), null, 'negative thickness');
    assertThrows(() => simulateSlabCA({ n: 10, initialSlabs: [1, 1.5, 0, 0, 0, 0, 0, 0, 0, 0] }), null, 'non-integer slabs');
    assertThrows(() => simulateSlabCA({ n: 10, windDirection: 0 }), null, 'bad wind direction');
    assertThrows(() => simulateSlabCA({ n: 10, pDepositOnSand: 1.2 }), null, 'probability out of range');
    assertThrows(() => simulateSlabCA({ n: 10, iterations: 0 }), null, 'zero iterations');
    const rng = mulberry32(123);
    const vals = Array.from({ length: 5 }, () => rng());
    assert(vals.every((v) => v >= 0 && v < 1), 'PRNG in [0,1)');
    return { input: 8, expected: 'RangeError x8 + PRNG in [0,1)', actual: 'RangeError x8', unit: '-', tolerance: 0 };
  });

  r.check('CA-08 FIX-03 初始状态：initialThickness=整数沙板×单板厚、原始剖面独立字段、量化误差与输运账本分离', () => {
    const res = runCA({ windDirection: 1 });
    const st = res.slabThickness_m;
    assert(res.initialSlabs.every((v) => Number.isInteger(v) && v >= 0), 'integer slabs');
    for (let i = 0; i < res.initialSlabs.length; i++) {
      assertClose(res.initialThickness_m[i], res.initialSlabs[i] * st, 1e-15, `initialThickness = slabs*thickness @${i}`);
    }
    const slabVol = st * res.dx_m * res.width_m;
    assertClose(res.slabVolume_m3, slabVol, 1e-15, 'slab volume');
    const count = res.initialSlabs.reduce((a, b) => a + b, 0);
    assert(count === res.ledger.initialSlabCount, 'slab count matches ledger');
    assertClose(res.ledger.initialVolume_m3, count * slabVol, 1e-12, 'initial volume = count * slab volume');
    assertClose(res.quantization.discretizedInitialVolume_m3, res.ledger.initialVolume_m3, 1e-12, 'quantized initial volume matches ledger');
    // Requested profile preserved separately and differs from the discretized initial state.
    assert(Array.isArray(res.requestedInitialThickness_m) && res.requestedInitialThickness_m.length === res.initialSlabs.length, 'requested profile kept');
    assertClose(res.requestedInitialThickness_m[10], PROFILE.thickness_m[10], 1e-15, 'requested profile equals input');
    let maxDiff = 0;
    for (let i = 0; i < res.initialSlabs.length; i++) {
      maxDiff = Math.max(maxDiff, Math.abs(res.requestedInitialThickness_m[i] - res.initialThickness_m[i]));
    }
    assert(maxDiff > 0, 'quantization difference exists for the smooth gaussian profile');
    assert(maxDiff <= st / 2 + 1e-12, 'per-cell quantization error within half slab thickness');
    assertClose(res.quantization.maxAbsThicknessError_m, maxDiff, 1e-15, 'reported max thickness error');
    const expectedReqVol = PROFILE.thickness_m.reduce((a, b) => a + b, 0) * res.dx_m * res.width_m;
    assertClose(res.quantization.requestedInitialVolume_m3, expectedReqVol, 1e-12, 'requested initial volume');
    assertClose(res.quantization.quantizationErrorVolume_m3, expectedReqVol - count * slabVol, 1e-12, 'quantization error volume');
    // Quantization error is NOT part of the transport ledger (which closes exactly on the slab state).
    assert(res.ledger.residualSlabs === 0, 'slab ledger residual zero');
    assertClose(res.ledger.residual_m3, 0, 1e-15, 'ledger closes on discretized state, not on requested profile');
    return { input: { n: 80, slabThickness_m: st }, expected: { initialVolume: count * slabVol, maxAbsThicknessError: '<= slab/2' }, actual: { initialSlabCount: count, initialVolume: res.ledger.initialVolume_m3, quantization: res.quantization }, unit: 'slabs / m3 / m', tolerance: 1e-12 };
  });

  r.check('CA-09 FIX-03 整数沙板守恒与复现：最终体积+边界流出=初始体积、同种子逐字段一致', () => {
    const a = runCA({ windDirection: 1, seed: 42, iterations: 500 });
    const b = runCA({ windDirection: 1, seed: 42, iterations: 500 });
    const st = a.slabThickness_m;
    const slabVol = a.slabVolume_m3;
    assert(a.ledger.finalSlabCount === a.finalSlabs.reduce((x, y) => x + y, 0), 'final slab count = sum finalSlabs');
    assert(a.finalSlabs.every((v) => Number.isInteger(v) && v >= 0), 'final slabs non-negative integers');
    for (let i = 0; i < a.finalSlabs.length; i++) {
      assertClose(a.sandThickness_m[i], a.finalSlabs[i] * st, 1e-15, `final thickness = finalSlabs*slab @${i}`);
    }
    assertClose(a.ledger.finalVolume_m3, a.ledger.finalSlabCount * slabVol, 1e-12, 'final volume = final slab count * slab volume');
    assertClose(a.ledger.boundaryOutflowVolume_m3, a.ledger.outflowSlabs * slabVol, 1e-12, 'outflow volume = outflow slabs * slab volume');
    assertClose(a.ledger.finalVolume_m3 + a.ledger.boundaryOutflowVolume_m3, a.ledger.initialVolume_m3, 1e-12, 'final + outflow = initial');
    assert(a.ledger.finalSlabCount + a.ledger.outflowSlabs === a.ledger.initialSlabCount, 'integer slab balance');
    assert(JSON.stringify(a.finalSlabs) === JSON.stringify(b.finalSlabs), 'same seed final slabs identical');
    assert(JSON.stringify(a.snapshots) === JSON.stringify(b.snapshots), 'same seed snapshots identical');
    assert(JSON.stringify(a.quantization) === JSON.stringify(b.quantization), 'same seed quantization identical');
    return { input: { seed: 42, iterations: 500 }, expected: { residualSlabs: 0, reproducible: true }, actual: { initial: a.ledger.initialSlabCount, final: a.ledger.finalSlabCount, out: a.ledger.outflowSlabs, initialVol: a.ledger.initialVolume_m3, finalVol: a.ledger.finalVolume_m3, outVol: a.ledger.boundaryOutflowVolume_m3 }, unit: 'slabs / m3', tolerance: 1e-12 };
  });

  return r.results;
}
