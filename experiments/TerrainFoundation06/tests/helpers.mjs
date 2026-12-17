import { createGrid } from '../src/grid31.js';

export function check(name, fn) {
  try {
    const detail = fn();
    return { name, passed: true, detail: detail ?? 'ok' };
  } catch (e) {
    return { name, passed: false, error: String(e && e.stack ? e.stack : e) };
  }
}

export function approx(a, b, tol = 1e-9) {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
}

export function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

/** 数值型用例的统一记录格式：输入/预期/实际/容差/单位/说明，失败原因由外层 check 捕获。 */
export function numericCase(input, expected, actual, tolerance, unit, note = '') {
  return { input, expected, actual, tolerance, unit, note, fail_reason: null };
}

/** 带容差的相等断言，失败信息含预期/实际/容差，便于直接定位。 */
export function assertClose(actual, expected, tolerance, label = 'value') {
  if (!Number.isFinite(actual) || !Number.isFinite(expected) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, actual ${actual}, tolerance ${tolerance}`);
  }
}

/** 拒绝非法输入的统一负向断言。 */
export function assertRejects(fn, label) {
  let rejected = false;
  try { fn(); } catch (e) { rejected = true; }
  if (!rejected) throw new Error(`${label}: invalid input was not rejected`);
}


export function grid(width, height, elevation, opts = {}) {
  return createGrid({
    id: opts.id || 'stage31-test-grid',
    name: opts.name || 'Stage31 synthetic test grid',
    width,
    height,
    elevation,
    dx_m: opts.dx_m ?? 10,
    dy_m: opts.dy_m ?? 20,
    samplingLayout: opts.samplingLayout || 'cell_centered',
    boundaryPolicy: 'open_edge',
    processScope: 'Stage31 synthetic numerical benchmark; not field data'
  });
}
