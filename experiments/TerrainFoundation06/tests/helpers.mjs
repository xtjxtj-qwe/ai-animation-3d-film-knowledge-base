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
