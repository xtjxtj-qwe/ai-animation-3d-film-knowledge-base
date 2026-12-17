import { check, grid, assert, approx } from './helpers.mjs';
import { relaxRepose } from '../src/relaxation.js';
import { elevationVolume, getSampleAreaWeights } from '../src/grid31.js';

export function runRelaxationTests() {
  const out = [];
  out.push(check('A-01 超限坡度触发物质转移', () => {
    const g = grid(3, 3, [0, 0, 0, 0, 8, 0, 0, 0, 0]);
    const r = relaxRepose(g, { reposeAngleDeg: 34, alpha: 1, maxIterations: 1 });
    assert(r.elevation[4] < 8, 'center must lower');
    assert(r.ledger.transferredVolume_m3 > 0, 'transfer must be positive');
    return { center_m: r.elevation[4], transferred_m3: r.ledger.transferredVolume_m3 };
  }));

  out.push(check('A-02 未超限坡度不转移', () => {
    const g = grid(3, 3, Array(9).fill(4));
    const r = relaxRepose(g, { reposeAngleDeg: 34, maxIterations: 5 });
    assert(r.ledger.transferredVolume_m3 === 0, 'flat grid must not transfer');
    return r.ledger.transferredVolume_m3;
  }));

  out.push(check('A-03 多邻居来源不重复扣减', () => {
    const g = grid(3, 3, [0, 0, 0, 0, 30, 0, 0, 0, 0]);
    const r = relaxRepose(g, { reposeAngleDeg: 34, alpha: 1, maxIterations: 1 });
    const w = getSampleAreaWeights(g);
    const allowed = Math.max(0, (30 - 0) * w[4]);
    assert(r.ledger.transferredVolume_m3 <= allowed + 1e-6, 'source transfer exceeds available volume');
    return { transferred_m3: r.ledger.transferredVolume_m3, allowed_m3: allowed };
  }));

  out.push(check('A-04 封闭边界质量守恒', () => {
    const g = grid(4, 3, [0, 2, 5, 1, 3, 9, 6, 2, 1, 4, 7, 0]);
    const r = relaxRepose(g, { reposeAngleDeg: 30, maxIterations: 20, boundary: 'closed' });
    assert(Math.abs(r.ledger.conservationError_m3) < 1e-6, 'conservation error too large');
    assert(r.ledger.outflowVolume_m3 === 0, 'closed boundary must not export');
    return r.ledger.conservationError_m3;
  }));

  out.push(check('A-05 非等距面积加权（dx≠dy）', () => {
    const g = grid(3, 3, [0, 0, 0, 0, 12, 0, 0, 0, 0], { dx_m: 10, dy_m: 30 });
    const r = relaxRepose(g, { reposeAngleDeg: 20, alpha: 0.5, maxIterations: 1 });
    const xDiff = g.elevation[4] - r.elevation[3];
    const yDiff = g.elevation[4] - r.elevation[1];
    assert(Number.isFinite(xDiff) && Number.isFinite(yDiff), 'diffs must be finite');
    assert(xDiff !== yDiff, 'anisotropic grid should produce different x/y adjustment');
    return { xDrop_m: xDiff, yDrop_m: yDiff };
  }));

  out.push(check('A-06 NoData 隔离', () => {
    const g = grid(3, 3, [0, 0, 0, 0, 9, null, 0, 0, 0]);
    const r = relaxRepose(g, { reposeAngleDeg: 30, maxIterations: 3 });
    assert(r.elevation[5] === null, 'NoData must remain null');
    const finalVolume = elevationVolume(g, r.elevation);
    assert(Number.isFinite(finalVolume), 'volume finite');
    return { nodata_index: 5, final_volume_m3: finalVolume };
  }));

  out.push(check('A-07 开放边界流出量入账', () => {
    const g = grid(3, 3, [20, 20, 20, 20, 20, 20, 20, 20, 20]);
    const r = relaxRepose(g, {
      reposeAngleDeg: 30,
      alpha: 1,
      boundary: 'open',
      boundaryReferenceElevation_m: 0,
      maxIterations: 2
    });
    assert(r.ledger.outflowVolume_m3 > 0, 'open boundary must export');
    assert(Math.abs(r.ledger.conservationError_m3) < 1e-6, 'ledger must balance with outflow');
    return r.ledger.outflowVolume_m3;
  }));

  out.push(check('A-08 重复运行确定性', () => {
    const g = grid(4, 4, [0, 1, 2, 3, 4, 5, 12, 7, 8, 9, 10, 11, 12, 13, 14, 0]);
    const a = relaxRepose(g, { reposeAngleDeg: 32, maxIterations: 10 });
    const b = relaxRepose(g, { reposeAngleDeg: 32, maxIterations: 10 });
    assert(JSON.stringify(a.elevation) === JSON.stringify(b.elevation), 'must be deterministic');
    return 'identical';
  }));

  out.push(check('A-09 同步/顺序更新顺序敏感性报告', () => {
    const g = grid(4, 4, [0, 1, 2, 3, 4, 5, 20, 7, 8, 9, 10, 11, 12, 13, 14, 0]);
    const sync = relaxRepose(g, { reposeAngleDeg: 32, maxIterations: 10, updateMode: 'synchronous' });
    const seq = relaxRepose(g, { reposeAngleDeg: 32, maxIterations: 10, updateMode: 'sequential' });
    const maxDiff = Math.max(...sync.elevation.map((v, k) => Math.abs(v - seq.elevation[k])));
    return { maxDiff_m: maxDiff, note: 'order sensitivity recorded; no pass/fail claim' };
  }));

  out.push(check('A-10 迭代超限逐步下降', () => {
    const g = grid(5, 5, Array.from({ length: 25 }, (_, k) => (k === 12 ? 40 : 0)));
    const r = relaxRepose(g, { reposeAngleDeg: 30, maxIterations: 30, tolerance_m: 1e-3 });
    const h = r.ledger.history;
    assert(h.length > 1, 'history must contain iterations');
    assert(h[h.length - 1].maxExceedance_m <= h[0].maxExceedance_m, 'exceedance must not increase');
    return { first_m: h[0].maxExceedance_m, last_m: h[h.length - 1].maxExceedance_m };
  }));

  out.push(check('A-11 可供物质量下限约束', () => {
    const g = grid(3, 3, [0, 0, 0, 0, 10, 0, 0, 0, 0]);
    const r = relaxRepose(g, { reposeAngleDeg: 30, alpha: 1, maxIterations: 1, floorElevation_m: 9 });
    assert(r.elevation[4] >= 9 - 1e-9, 'source must not drop below floor');
    return r.elevation[4];
  }));

  out.push(check('A-12 八邻域可用且账本守恒', () => {
    const g = grid(4, 4, Array.from({ length: 16 }, (_, k) => (k === 5 ? 25 : 1)));
    const r = relaxRepose(g, { reposeAngleDeg: 35, diagonal: true, maxIterations: 10 });
    assert(Math.abs(r.ledger.conservationError_m3) < 1e-6, 'diagonal ledger must balance');
    return r.ledger.conservationError_m3;
  }));

  return out;
}
