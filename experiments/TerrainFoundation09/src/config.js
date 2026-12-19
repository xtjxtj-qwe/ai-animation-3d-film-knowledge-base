// Stage34 配置加载与校验：集中管理默认参数、来源与非法输入拒绝。
// 纯 Node 内置依赖；确定性；不修改输入对象。
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULTS = Object.freeze({
  K: 0.39, rho_w: 1025, rho_s: 2650, lambda: 0.4, g: 9.81,
  gamma_b: 0.78, Dc: 8, hc: 6, B: 2, sea_level_m: 0,
  q_source_max: 0, cfl: 0.4, adaptive_dt: true,
  wave_height_convention: 'Hs', boundary_left: 'closed', boundary_right: 'closed',
  xs_constant_m: 0, xs_bump_amplitude_m: 0, xs_bump_center_y_m: 0, xs_bump_sigma_m: 1,
  t0: 0, dt: 21600, nsteps: 20, transport_law: 'CERC',
  shoreline_model: 'one_line', profile: 'one_line_geometry'
});

export class ConfigError extends Error {
  constructor(field, reason) { super(`REJECTED config[${field}]: ${reason}`); this.field = field; this.reason = reason; this.code = 'REJECTED'; }
}

const isFiniteNum = (v) => typeof v === 'number' && Number.isFinite(v);
function need(field, cond, reason) { if (!cond) throw new ConfigError(field, reason); }

function readJson(file) {
  need('file', typeof file === 'string' && file.length > 0, 'file path required');
  need('file:exists', fs.existsSync(file), `file not found: ${file}`);
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { throw new ConfigError('file:read', String(e.message)); }
  try { return JSON.parse(raw); } catch (e) { throw new ConfigError('file:json', `invalid JSON: ${e.message}`); }
}

// 解析 extends（单层或多层），用户字段覆盖父配置。
export function loadConfig(file, seen = new Set()) {
  const raw = readJson(file);
  need('config:object', raw && typeof raw === 'object' && !Array.isArray(raw), 'config must be object');
  need('extends:cycle', !seen.has(path.resolve(file)), 'circular extends');
  seen.add(path.resolve(file));
  let base = {};
  if (raw.extends) {
    need('extends:type', typeof raw.extends === 'string', 'extends must be a string');
    const parentFile = path.resolve(path.dirname(file), raw.extends);
    base = loadConfig(parentFile, seen);
  }
  const merged = deepMerge(base, raw);
  delete merged.extends;
  return validateConfig(merged);
}

export function deepMerge(a, b) {
  const out = { ...(a || {}) };
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
      out[k] = deepMerge(out[k], v);
    } else out[k] = v;
  }
  return out;
}

export function validateConfig(cfg) {
  need('config', cfg && typeof cfg === 'object' && !Array.isArray(cfg), 'config must be object');
  // 支持两种写法：字段直接置于顶层，或置于 cfg.parameters / cfg.initial / cfg.time 内。
  // 统一提升到顶层作为唯一真值来源；避免嵌套覆盖被忽略（V10/V12 暴露、V4/V11 曾出现 0-vs-0 假通过）。
  const promote = (g) => (cfg[g] && typeof cfg[g] === 'object' && !Array.isArray(cfg[g])) ? cfg[g] : {};
  // 顺序：先嵌套组默认值，后顶层显式字段（顶层显式覆盖优先）。
  const flat = { ...promote('parameters'), ...promote('initial'), ...promote('time'), ...cfg };
  const c = deepMerge(DEFAULTS, flat);
  c.parameters = {
    K: c.K, rho_w: c.rho_w, rho_s: c.rho_s, lambda: c.lambda, g: c.g, gamma_b: c.gamma_b,
    Dc: c.Dc, hc: c.hc, B: c.B, sea_level_m: c.sea_level_m, q_source_max: c.q_source_max,
    wave_height_convention: c.wave_height_convention
  };
  // grid
  need('grid', c.grid && typeof c.grid === 'object', 'grid required');
  need('grid.n', Number.isInteger(c.grid.n) && c.grid.n >= 2, 'n must be integer >= 2');
  need('grid.y0', isFiniteNum(c.grid.y0), 'y0 must be finite');
  need('grid.dy', isFiniteNum(c.grid.dy) && c.grid.dy > 0, 'dy must be > 0');
  for (const b of ['boundary_left', 'boundary_right']) {
    need(`grid.${b}`, ['closed', 'flux', 'open'].includes(c.grid[b]), 'invalid boundary type');
    const qKey = b === 'boundary_left' ? 'q_left' : 'q_right';
    // FIX-D：flux 必须显式提供有限 q；open 不依赖 q（若提供也必须有限，但会被忽略）。
    if (c.grid[qKey] !== undefined && c.grid[qKey] !== null) need(`grid.${qKey}`, isFiniteNum(c.grid[qKey]), 'boundary q must be finite when present');
    if (c.grid[b] === 'flux') need(`grid.${qKey}`, isFiniteNum(c.grid[qKey]), 'flux boundary needs finite q');
  }
  // wave series：FIX-C 严格递增，拒绝重复/倒序/非有限时间。
  need('wave_series', Array.isArray(c.wave_series) && c.wave_series.length >= 1, 'wave_series required');
  c.wave_series.forEach((w, i) => {
    need(`wave_series[${i}].t`, isFiniteNum(w.t), 't finite');
    for (const k of ['Hs', 'T', 'theta_wave_deg', 'theta_shore_deg']) need(`wave_series[${i}].${k}`, isFiniteNum(w[k]), 'finite');
    need(`wave_series[${i}].Hs`, w.Hs >= 0, 'Hs >= 0');
    need(`wave_series[${i}].T`, w.T > 0, 'T > 0');
    need(`wave_series[${i}].theta`, Math.abs(w.theta_wave_deg) <= 360 && Math.abs(w.theta_shore_deg) <= 360, 'angle range');
    if (i > 0) need(`wave_series[${i}].t`, w.t > c.wave_series[i - 1].t, 'wave_series t must be strictly increasing');
  });
  need('wave_height_convention', ['Hs', 'Hrms'].includes(c.wave_height_convention), 'invalid wave height convention');
  need('K:convention', c.wave_height_convention === 'Hs' ? Math.abs(c.K - 0.39) < 0.2 : Math.abs(c.K - 0.78) < 0.3, 'K inconsistent with wave height convention');
  // physics params
  for (const k of ['K', 'rho_w', 'rho_s', 'g', 'gamma_b', 'Dc', 'hc', 'dt']) need(`parameters.${k}`, isFiniteNum(c[k]) && c[k] > 0, 'finite > 0');
  need('parameters.lambda', isFiniteNum(c.lambda) && c.lambda > 0 && c.lambda < 1, 'lambda in (0,1)');
  need('parameters.rho_s>rho_w', c.rho_s > c.rho_w, 'rho_s must exceed rho_w');
  need('parameters.B', isFiniteNum(c.B) && c.B >= 0, 'B >= 0');
  need('parameters.Dc', Math.abs(c.Dc - (c.hc + c.B)) < 1e-6, 'Dc must equal hc + B');
  need('parameters.sea_level_m', isFiniteNum(c.sea_level_m), 'SL finite');
  need('parameters.q_source_max', isFiniteNum(c.q_source_max) && c.q_source_max >= 0, 'q_source_max >= 0');
  // time
  need('time.t0', isFiniteNum(c.t0), 't0 finite');
  need('time.dt', isFiniteNum(c.dt) && c.dt > 0, 'dt > 0');
  need('time.nsteps', Number.isInteger(c.nsteps) && c.nsteps >= 0, 'nsteps integer >= 0');
  need('time.cfl', isFiniteNum(c.cfl) && c.cfl > 0 && c.cfl <= 1, 'cfl in (0,1]');
  // source series：FIX-C 严格递增；所有 t/q 必须有限且受供给上限约束。
  c.source_series = Array.isArray(c.source_series) ? c.source_series : [];
  c.source_series.forEach((s, i) => {
    need(`source_series[${i}].t`, isFiniteNum(s.t), 't finite');
    need(`source_series[${i}].q`, isFiniteNum(s.q), 'q finite');
    need(`source_series[${i}].q`, Math.abs(s.q) <= c.q_source_max + 1e-12, 'q exceeds q_source_max');
    if (i > 0) need(`source_series[${i}].t`, s.t > c.source_series[i - 1].t, 'source_series t must be strictly increasing');
  });
  // FIX-C：初始岸线全部参数必须有限，sigma 额外要求 > 0。
  for (const k of ['xs_constant_m', 'xs_bump_amplitude_m', 'xs_bump_center_y_m', 'xs_bump_sigma_m']) {
    need(`initial.${k}`, isFiniteNum(c[k]), 'initial shoreline parameter must be finite');
  }
  need('initial.xs_bump_sigma_m', c.xs_bump_sigma_m > 0, 'sigma > 0');
  // model identity
  need('simulation', c.transport_law === 'CERC' && c.shoreline_model === 'one_line', 'unsupported model combination');
  need('authenticity', c.authenticity && c.authenticity.truth_label === 'P2_EMPIRICAL_PROCESS' && c.authenticity.calibrated === false, 'authenticity must be P2 uncalibrated');
  need('limitations', Array.isArray(c.limitations) && c.limitations.length >= 5, 'limitations >= 5');
  need('sources', Array.isArray(c.sources) && c.sources.length >= 1, 'sources >= 1');
  return c;
}

export function defaultConfig() { return validateConfig({ ...DEFAULTS, wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: 135, theta_shore_deg: 90 }], grid: { n: 41, y0: 0, dy: 100, boundary_left: 'closed', boundary_right: 'closed' }, authenticity: { truth_label: 'P2_EMPIRICAL_PROCESS', calibrated: false, wave_source: 'SYNTHETIC_TEACHING' }, limitations: ['a', 'b', 'c', 'd', 'e'], sources: [{ id: 'R-16' }] }); }
