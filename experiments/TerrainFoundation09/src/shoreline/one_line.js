// M3 一线岸线演化：1D 体积显式推进，面通量散度驱动；边界/沙源入账；守恒。
import { faceFluxes } from '../transport/cerc.js';
import { waveAt } from '../wave/wave.js';

export function initialShoreline(cfg) {
  const n = cfg.grid.n, y0 = cfg.grid.y0, dy = cfg.grid.dy;
  const xs = new Array(n);
  for (let i = 0; i < n; i++) {
    const y = y0 + i * dy;
    let v = cfg.xs_constant_m;
    if (cfg.xs_bump_amplitude_m !== 0) {
      const s = cfg.xs_bump_sigma_m;
      v += cfg.xs_bump_amplitude_m * Math.exp(-((y - cfg.xs_bump_center_y_m) ** 2) / (2 * s * s));
    }
    xs[i] = v;
  }
  return xs;
}

// 沙源在 t 时刻的值（线性插值，clamp），并按 q_source_max 截断（供给受限）。
export function sourceAt(cfg, t) {
  const s = cfg.source_series;
  if (!s.length) return 0;
  let q;
  if (t <= s[0].t) q = s[0].q;
  else if (t >= s[s.length - 1].t) q = s[s.length - 1].q;
  else {
    let i = 0; while (i < s.length - 2 && s[i + 1].t < t) i++;
    const w = (t - s[i].t) / (s[i + 1].t - s[i].t);
    q = s[i].q + w * (s[i + 1].q - s[i].q);
  }
  return Math.max(-cfg.q_source_max, Math.min(cfg.q_source_max, q));
}

// 线性化有效扩散系数 epsilon [m^2/s]（经验/教学级，来源 CERC 局部线性化，非理论证明）。
export function epsilonFromWave(cfg, t) {
  const ws = waveAt(cfg, t);
  const C = cfg.K * cfg.rho_w * ws.cgb * ws.Hb * ws.Hb / (16 * (cfg.rho_s - cfg.rho_w) * (1 - cfg.lambda));
  return 2 * C / cfg.Dc;
}

// 显式稳定性上限：dt <= dy^2/(2*epsilon)。
export function stableDt(cfg, t) {
  const eps = epsilonFromWave(cfg, t);
  const cap = cfg.grid.dy * cfg.grid.dy / (2 * Math.max(eps, 1e-30));
  return cap * cfg.cfl;
}

function applyBoundary(fluxes, cfg) {
  const f = fluxes.map(x => ({ ...x }));
  for (const [side, idx, key] of [['left', 0, 'q_left'], ['right', f.length - 1, 'q_right']]) {
    const type = cfg.grid[side === 'left' ? 'boundary_left' : 'boundary_right'];
    if (type === 'closed') f[idx].Q_bulk = 0;
    else if (type === 'flux' || type === 'open') f[idx].Q_bulk = Number.isFinite(cfg.grid[key]) ? cfg.grid[key] : 0;
  }
  return f;
}

// 单步推进。返回 {xs, dV, dxs, fluxes, boundaryFlux, sourceVol, diagnostics}。
export function step(cfg, xs, t, dt, opts = {}) {
  if (!Number.isFinite(dt) || dt <= 0) throw new Error('REJECTED dt');
  for (let i = 0; i < xs.length; i++) if (!Number.isFinite(xs[i])) throw new Error(`FAIL xs[${i}] non-finite`);
  let fluxes;
  if (opts.fluxOverride) {
    fluxes = opts.fluxOverride.map((q, f) => ({ face: f, Q_bulk: q, alpha_b_deg: null }));
  } else {
    fluxes = faceFluxes(cfg, xs, t).fluxes;
  }
  if (opts.boundary !== false) fluxes = applyBoundary(fluxes, cfg);
  const n = xs.length, Dc = cfg.Dc, dy = cfg.grid.dy;
  const qSource = opts.sourceOverride !== undefined ? opts.sourceOverride : sourceAt(cfg, t);
  const dV = new Array(n), dxs = new Array(n), xsNew = new Array(n);
  for (let i = 0; i < n; i++) {
    const Qin = fluxes[i].Q_bulk, Qout = fluxes[i + 1].Q_bulk;
    const vol = (Qin - Qout + qSource * dy) * dt; // m^3
    dV[i] = vol;
    const d = vol / (Dc * dy);
    if (!Number.isFinite(d)) throw new Error(`FAIL dxs[${i}] non-finite`);
    dxs[i] = d;
    xsNew[i] = xs[i] + d;
    if (!Number.isFinite(xsNew[i])) throw new Error(`FAIL xsNew[${i}] non-finite`);
  }
  return {
    xs: xsNew, dV, dxs, fluxes,
    boundaryFlux: { in_left: fluxes[0].Q_bulk, out_right: fluxes[n].Q_bulk },
    sourceVol: qSource * dy * dt * n, qSource,
    diagnostics: { dt: opts.dtUsed ?? dt, t }
  };
}

// 根据配置构造逐步 dt 序列（固定或自适应，确定性）。
export function buildDtSequence(cfg) {
  const dts = [];
  let t = cfg.t0;
  for (let k = 0; k < cfg.nsteps; k++) {
    let dt = cfg.dt;
    if (cfg.adaptive_dt) {
      const cap = stableDt(cfg, t) / cfg.cfl * cfg.cfl; // = stableDt
      dt = Math.min(dt, cap);
      if (!(dt > 0)) throw new Error('REJECTED adaptive dt <= 0');
    }
    dts.push(dt); t += dt;
  }
  return dts;
}
