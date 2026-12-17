import { check, grid, assert, approx } from './helpers.mjs';
import { infiniteSlopeFS, fsGrid } from '../src/infinite_slope.js';

export function runFSTests() {
  const out = [];
  const base = { phi_deg: 35, gamma_kN_m3: 20, depth_m: 2, beta_deg: 20 };

  out.push(check('C-01 干燥无限斜坡解析式', () => {
    const fs = infiniteSlopeFS({ ...base, c_kPa: 0, u_kPa: 0 });
    const expected = Math.tan(35 * Math.PI / 180) / Math.tan(20 * Math.PI / 180);
    assert(approx(fs, expected, 1e-12), 'FS must equal tan(phi)/tan(beta)');
    return { fs, expected };
  }));

  out.push(check('C-02 FS=1 临界边界', () => {
    const fs = infiniteSlopeFS({ ...base, c_kPa: 0, u_kPa: 0, beta_deg: 35 });
    assert(approx(fs, 1, 1e-12), 'beta=phi and c=u=0 must give FS=1');
    return fs;
  }));

  out.push(check('C-03 孔隙水压力降低 FS', () => {
    const dry = infiniteSlopeFS({ ...base, c_kPa: 5, u_kPa: 0 });
    const wet = infiniteSlopeFS({ ...base, c_kPa: 5, u_kPa: 10 });
    assert(wet < dry, 'pore pressure must reduce FS');
    return { dry, wet };
  }));

  out.push(check('C-04 有效黏聚力提高 FS（单调）', () => {
    const low = infiniteSlopeFS({ ...base, c_kPa: 1 });
    const high = infiniteSlopeFS({ ...base, c_kPa: 10 });
    assert(high > low, 'cohesion must increase FS');
    return { low, high };
  }));

  out.push(check('C-05 c=0 时深度不影响 FS', () => {
    const a = infiniteSlopeFS({ ...base, c_kPa: 0, u_kPa: 0, depth_m: 1 });
    const b = infiniteSlopeFS({ ...base, c_kPa: 0, u_kPa: 0, depth_m: 10 });
    assert(approx(a, b, 1e-12), 'depth cancels when c=u=0');
    return { shallow: a, deep: b };
  }));

  out.push(check('C-06 非法参数负向测试', () => {
    const bad = [
      { ...base, beta_deg: 90 },
      { ...base, gamma_kN_m3: 0 },
      { ...base, depth_m: -1 },
      { ...base, phi_deg: NaN },
      { ...base, c_kPa: -1 }
    ];
    let rejected = 0;
    for (const input of bad) {
      try { infiniteSlopeFS(input); } catch (e) { rejected++; }
    }
    assert(rejected === bad.length, 'all invalid inputs must be rejected');
    return rejected;
  }));

  out.push(check('C-07 栅格 FS 与 NoData 处理', () => {
    const g = grid(3, 3, [0, 1, 2, 1, 4, 1, 2, 1, null]);
    const r = fsGrid(g, { c_kPa: 0, phi_deg: 35, gamma_kN_m3: 20, depth_m: 2 });
    assert(r.fs[8] === null, 'NoData must stay null');
    assert(r.validCount === 7, 'valid count excludes NoData and zero-slope center');
    assert(r.unstableCount >= 0, 'unstable count numeric');
    return { validCount: r.validCount, unstableCount: r.unstableCount };
  }));

  out.push(check('C-08 FS 仅判据声明', () => {
    const r = fsGrid(grid(2, 2, [0, 5, 5, 0]), { c_kPa: 0, phi_deg: 20, gamma_kN_m3: 18, depth_m: 1 });
    assert(r.truthfulness === 'P2_LIMIT_EQUILIBRIUM_CRITERION', 'must not claim motion model');
    return r.truthfulness;
  }));

  return out;
}
