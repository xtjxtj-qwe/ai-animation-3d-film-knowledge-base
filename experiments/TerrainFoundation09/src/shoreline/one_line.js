// M3 一线岸线演化：1D 体积显式推进，面通量散度驱动；边界/沙源入账；守恒。
import { faceFluxes } from '../transport/cerc.js';
import { waveAt, interpolateSeries } from '../wave/wave.js';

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
// FIX-C：复用统一时间序列校验，拒绝重复/倒序/非有限时间与结果。
export function sourceAt(cfg, t) {
  const s = cfg.source_series;
  if (!s || !s.length) return 0;
  const q = interpolateSeries(s, t, ['q']).q;
  if (!Number.isFinite(q)) throw new Error('REJECTED source interpolation non-finite');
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

// FIX-D：closed=零通量；flux=显式外部通量；open=相邻内部面通量的一侧零梯度外推。
// 外推不依赖 q_left/q_right；若配置缺失外部通量也绝不静默回退为零。
function applyBoundary(fluxes, cfg) {
  const f = fluxes.map(x => ({ ...x }));
  const method = {};
  const specs = [
    { side: 'left', idx: 0, key: 'q_left', typeKey: 'boundary_left', interior: 1 },
    { side: 'right', idx: f.length - 1, key: 'q_right', typeKey: 'boundary_right', interior: f.length - 2 }
  ];
  for (const s of specs) {
    const type = cfg.grid[s.typeKey];
    if (type === 'closed') {
      f[s.idx].Q_bulk = 0;
      method[s.side] = 'closed_zero_flux';
    } else if (type === 'flux') {
      if (!Number.isFinite(cfg.grid[s.key])) throw new Error(`REJECTED ${s.typeKey}=flux needs finite ${s.key}`);
      f[s.idx].Q_bulk = cfg.grid[s.key];
      method[s.side] = 'flux_explicit';
    } else if (type === 'open') {
      // 一侧外推：左端取面 1，右端取面 n-1；符号约定与内部面完全一致。
      if (f[s.interior] === undefined || !Number.isFinite(f[s.interior].Q_bulk)) throw new Error(`REJECTED open boundary cannot extrapolate at ${s.side}`);
      f[s.idx].Q_bulk = f[s.interior].Q_bulk;
      method[s.side] = `open_one_sided_extrapolation_from_face_${s.interior}`;
    } else {
      throw new Error(`REJECTED unknown boundary type ${type}`);
    }
  }
  return { fluxes: f, method };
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
  let boundaryMethod = null;
  if (opts.boundary !== false) {
    const applied = applyBoundary(fluxes, cfg);
    fluxes = applied.fluxes;
    boundaryMethod = applied.method;
  }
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
    diagnostics: { dt: opts.dtUsed ?? dt, t, boundary_method: boundaryMethod }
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
