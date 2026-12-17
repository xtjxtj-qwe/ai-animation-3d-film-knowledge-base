import { check, grid, assert, approx } from './helpers.mjs';
import { diffuseSlope, stableTimeStep } from '../src/diffusion.js';

export function runDiffusionTests() {
  const out = [];
  const line = (v) => grid(5, 2, [...v, ...v], { dx_m: 10, dy_m: 10 });

  out.push(check('B-01 线性扩散产生通量且封闭守恒', () => {
    const g = line([0, 0, 8, 0, 0]);
    const r = diffuseSlope(g, { model: 'linear', D_m2_s: 1, dt_s: 1, steps: 1, boundary: 'closed' });
    assert(r.elevation[2] < 8 && r.elevation[1] > 0, 'diffusion must spread mass');
    assert(Math.abs(r.ledger.conservationError_m3) < 1e-6, 'closed ledger');
    return r.ledger.conservationError_m3;
  }));

  out.push(check('B-02 对称一维剖面保持对称', () => {
    const g = line([0, 0, 8, 0, 0]);
    const r = diffuseSlope(g, { D_m2_s: 1, dt_s: 1, steps: 2, boundary: 'closed' });
    assert(approx(r.elevation[1], r.elevation[3], 1e-12), 'symmetry required');
    return { left_m: r.elevation[1], right_m: r.elevation[3] };
  }));

  out.push(check('B-03 超稳定时间步被拒绝', () => {
    const g = line([0, 0, 8, 0, 0]);
    let rejected = false;
    try {
      diffuseSlope(g, { D_m2_s: 1, dt_s: stableTimeStep(g, 1) * 2, steps: 1 });
    } catch (e) {
      rejected = e instanceof RangeError;
    }
    assert(rejected, 'unstable dt must be rejected');
    return stableTimeStep(g, 1);
  }));

  out.push(check('B-04 非线性临界坡度正则化有限值', () => {
    const g = line([0, 0, 20, 0, 0]);
    const r = diffuseSlope(g, {
      model: 'nonlinear', D_m2_s: 1, dt_s: 0.1, steps: 3, Sc: 0.5, clampRatio: 0.9, boundary: 'closed'
    });
    assert(r.elevation.every(Number.isFinite), 'all elevations finite');
    assert(r.ledger.clampedPairs > 0, 'clamping must be recorded');
    return r.ledger.clampedPairs;
  }));

  out.push(check('B-05 近临界坡度非线性通量大于线性', () => {
    const g = line([0, 0, 6, 0, 0]);
    const lin = diffuseSlope(g, { model: 'linear', D_m2_s: 1, dt_s: 0.1, steps: 1, boundary: 'closed' });
    const non = diffuseSlope(g, { model: 'nonlinear', D_m2_s: 1, dt_s: 0.1, steps: 1, Sc: 0.5, clampRatio: 0.9, boundary: 'closed' });
    assert(non.ledger.absoluteFluxVolume_m3 > lin.ledger.absoluteFluxVolume_m3, 'nonlinear flux should exceed linear');
    return { linear_m3: lin.ledger.absoluteFluxVolume_m3, nonlinear_m3: non.ledger.absoluteFluxVolume_m3 };
  }));

  out.push(check('B-06 dx/dy 方向一致性', () => {
    const gx = grid(3, 3, [0, 0, 0, 0, 10, 0, 0, 0, 0], { dx_m: 10, dy_m: 20 });
    const r = diffuseSlope(gx, { D_m2_s: 1, dt_s: 1, steps: 2, boundary: 'closed' });
    assert(Math.abs(r.ledger.conservationError_m3) < 1e-6, 'anisotropic ledger');
    return r.ledger.conservationError_m3;
  }));

  out.push(check('B-07 开放边界通量入账', () => {
    const g = line([10, 10, 10, 10, 10]);
    const r = diffuseSlope(g, { D_m2_s: 1, dt_s: 1, steps: 2, boundary: 'open', boundaryReferenceElevation_m: 0 });
    assert(r.ledger.outflowVolume_m3 > 0, 'outflow required');
    assert(Math.abs(r.ledger.conservationError_m3) < 1e-6, 'ledger with outflow');
    return r.ledger.outflowVolume_m3;
  }));

  return out;
}
