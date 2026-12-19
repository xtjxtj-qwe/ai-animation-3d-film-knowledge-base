// FIX-11：可执行输出数据契约验证器。
// JSON Schema 是静态契约；本模块执行无法由 Schema 表达的跨字段规则（逐帧账本、数组长度、
// 哈希、时间序列、剖面位移等），由 tests/run_all.mjs 真实调用。

import { sha256 } from './metrics.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const bad = (errs, msg) => errs.push(msg);
const need = (ok, errs, msg) => { if (!ok) bad(errs, msg); };
const same = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;

function checkArray(arr, len, label, errs, nonNegative = false) {
  need(Array.isArray(arr) && arr.length === len, errs, `${label} length expected ${len}, got ${Array.isArray(arr) ? arr.length : 'non-array'}`);
  if (!Array.isArray(arr)) return;
  arr.forEach((v, i) => {
    need(isNum(v), errs, `${label}[${i}] non-finite`);
    if (nonNegative) need(v >= 0, errs, `${label}[${i}] negative`);
  });
}

export function validateFrame(frame, expectedFrame, cfg) {
  const errs = [];
  const req = ['schema', 'units', 'time', 'grid', 'shoreline', 'wave_conditions', 'transport', 'beach_profile', 'sediment_ledger', 'sources', 'provenance', 'authenticity', 'limitations'];
  for (const k of req) need(frame[k] !== undefined, errs, `missing field ${k}`);
  if (errs.length) return errs;

  need(frame.schema === 'stage34-coastal-v1', errs, 'schema mismatch');
  const u = frame.units;
  for (const [k, v] of Object.entries({ length: 'm', time: 's', volume: 'm^3', mass: 'kg', angle: 'deg+rad', transport_bulk: 'm^3/s' })) {
    need(u[k] === v, errs, `units.${k} mismatch`);
  }

  const t = frame.time, g = frame.grid;
  for (const k of ['t0', 'dt', 't']) need(isNum(t[k]), errs, `time.${k} non-finite`);
  need(t.dt > 0, errs, 'time.dt must be > 0');
  need(t.frame === expectedFrame, errs, `time.frame expected ${expectedFrame}, got ${t.frame}`);
  need(Number.isInteger(g.n) && g.n >= 2 && isNum(g.dy) && g.dy > 0, errs, 'grid invalid');
  need(['closed', 'flux', 'open'].includes(g.boundary_left) && ['closed', 'flux', 'open'].includes(g.boundary_right), errs, 'boundary type invalid');

  const n = g.n;
  const shore = frame.shoreline;
  for (const k of ['xs', 'xs_initial', 'erosion', 'deposition', 'dxs']) checkArray(shore[k], n, `shoreline.${k}`, errs, k === 'erosion' || k === 'deposition');

  const w = frame.wave_conditions;
  for (const k of ['Hs', 'T', 'theta_wave_deg', 'theta_wave_rad', 'theta_shore_deg', 'alpha_b_deg', 'alpha_b_rad', 'Hb', 'cgb']) need(isNum(w[k]), errs, `wave_conditions.${k} non-finite`);
  need(w.Hs >= 0 && w.T > 0 && Math.abs(w.alpha_b_deg) <= 90.000001, errs, 'wave values out of range');

  const tr = frame.transport;
  for (const k of ['Q_bulk', 'Q_solid', 'm_dot', 'sign']) checkArray(tr[k], n + 1, `transport.${k}`, errs);
  tr.Q_bulk.forEach((q, i) => need(Math.sign(q) === tr.sign[i] || (q === 0 && tr.sign[i] === 0), errs, `transport.sign[${i}] mismatch`));
  for (const k of ['cumulative_volume_m3', 'cumulative_mass_kg', 'K']) need(isNum(tr[k]), errs, `transport.${k} non-finite`);
  const lambda = tr.parameters?.lambda, rhoS = tr.parameters?.rho_s;
  need(isNum(lambda) && lambda > 0 && lambda < 1 && isNum(rhoS) && rhoS > 0, errs, 'transport parameters invalid');

  const p = frame.beach_profile;
  need(Array.isArray(p.xc) && p.xc.length === p.z.length && p.xc.length >= 4, errs, 'profile array lengths invalid');
  p.xc.forEach((v, i) => need(isNum(v) && isNum(p.z[i]), errs, `profile[${i}] non-finite`));
  for (let i = 1; i < p.xc.length; i++) need(p.xc[i] > p.xc[i - 1], errs, `profile.xc not increasing at ${i}`);
  for (const k of ['shoreline_shift_m', 'xs_shift_seaward_m', 'sea_level_m', 'Dc', 'hc', 'B', 'display_scale_x', 'display_scale_z']) need(isNum(p[k]), errs, `beach_profile.${k} non-finite`);
  checkArray(p.shoreline_shift_by_cell_m, n, 'beach_profile.shoreline_shift_by_cell_m', errs);
  need(p.is_hydrodynamic === false && p.driven_by === 'one_line_geometry', errs, 'profile must stay geometry-only');
  need(p.display_scale_x === 1 && p.display_scale_z === 1, errs, 'display scale must be recorded as 1 (SI) in model data');

  // 跨字段：账本按本帧 xs 重算，且三口径一致。
  const L = frame.sediment_ledger;
  for (const k of ['V_initial', 'V_in_boundary', 'V_out_boundary', 'V_source_in', 'V_sink_out', 'V_erosion', 'V_deposition', 'V_profile_change', 'V_error', 'V_final', 'steps']) need(isNum(L[k]), errs, `sediment_ledger.${k} non-finite`);
  const VfromXs = shore.xs.reduce((s, v) => s + p.Dc * g.dy * v, 0);
  need(same(L.V_final, VfromXs, Math.max(1e-6, Math.abs(VfromXs) * 1e-10)), errs, `V_final mismatch with xs: ${L.V_final} vs ${VfromXs}`);
  need(same(L.V_profile_change, L.V_final - L.V_initial, 1e-6), errs, 'V_profile_change mismatch');
  const expected = L.V_initial + L.V_in_boundary - L.V_out_boundary + L.V_source_in - L.V_sink_out;
  need(Math.abs(L.V_error) <= Math.max(1e-6, Math.abs(expected) * 1e-9), errs, `V_error exceeds tolerance: ${L.V_error}`);
  const solidFactor = 1 - lambda;
  need(same(L.solids.factor, solidFactor, 1e-12), errs, 'solids.factor must use configured lambda');
  need(same(L.solids.final, solidFactor * L.V_final, 1e-5) && same(L.mass.final, rhoS * solidFactor * L.V_final, 1e-3), errs, 'solid/mass final mismatch');

  // 哈希：把 sha256 置空后重算，保证契约文件未被手工改写。
  const clone = JSON.parse(JSON.stringify(frame));
  clone.provenance.sha256 = '';
  need(sha256(clone) === frame.provenance.sha256, errs, 'provenance.sha256 mismatch');

  need(frame.authenticity.truth_label === 'P2_EMPIRICAL_PROCESS' && frame.authenticity.calibrated === false, errs, 'authenticity label invalid');
  need(Array.isArray(frame.sources) && frame.sources.length >= 1, errs, 'sources missing');
  need(Array.isArray(frame.limitations) && frame.limitations.length >= 5, errs, 'limitations missing');
  return errs;
}

export function validateBundle(bundle, cfg) {
  const errs = [];
  need(bundle.schema === 'stage34-coastal-v1', errs, 'bundle schema mismatch');
  need(Array.isArray(bundle.frames) && bundle.frames.length > 0, errs, 'bundle frames empty');
  let prevT = -Infinity;
  (bundle.frames || []).forEach((f, i) => {
    errs.push(...validateFrame(f, i, cfg).map(e => `frame[${i}]: ${e}`));
    const t = f.time?.t;
    if (isNum(t)) {
      need(t > prevT, errs, `frame[${i}] time not strictly increasing`);
      prevT = t;
    }
  });
  if (bundle.ledger && bundle.frames?.length) {
    const last = bundle.frames[bundle.frames.length - 1].sediment_ledger;
    for (const k of ['V_final', 'V_error', 'V_in_boundary', 'V_out_boundary', 'V_source_in', 'V_sink_out']) {
      need(same(bundle.ledger[k], last[k], 1e-6), errs, `bundle ledger.${k} differs from final frame`);
    }
  }
  return {
    status: errs.length ? 'FAIL' : 'PASS',
    frames: bundle.frames?.length || 0,
    errors: errs,
    checks: ['required_fields', 'units_SI', 'array_lengths', 'finite_numbers', 'time_strictly_increasing', 'ledger_recomputed_from_xs', 'solid_mass_lambda', 'profile_shift_and_scales', 'frame_sha256', 'authenticity_label']
  };
}
