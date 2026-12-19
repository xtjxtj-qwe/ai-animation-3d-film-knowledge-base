// M2 CERC 沿岸输沙：I -> Qbulk/Qsolid/mdot，独立单位与参数检查。纯函数。
import { localShoreAngleDeg, wrapTo90, waveAt } from '../wave/wave.js';
const DEG = Math.PI / 180;

export function checkTransportParams(p) {
  const bad = [];
  const need = (k, ok) => { if (!ok) bad.push(k); };
  need('K', Number.isFinite(p.K) && p.K > 0);
  need('rho_w', Number.isFinite(p.rho_w) && p.rho_w > 0);
  need('rho_s', Number.isFinite(p.rho_s) && p.rho_s > 0 && p.rho_s > p.rho_w);
  need('lambda', Number.isFinite(p.lambda) && p.lambda > 0 && p.lambda < 1);
  need('g', Number.isFinite(p.g) && p.g > 0);
  need('gamma_b', Number.isFinite(p.gamma_b) && p.gamma_b > 0);
  need('wave_height_convention', ['Hs', 'Hrms'].includes(p.wave_height_convention));
  if (p.wave_height_convention === 'Hs') need('K:convention', Math.abs(p.K - 0.39) < 0.2);
  else need('K:convention', Math.abs(p.K - 0.78) < 0.3);
  return { ok: bad.length === 0, bad };
}

// 单点 CERC：ws = waveState。返回含符号的输沙率（全部单位 SI）。
export function cerc(ws, p) {
  const chk = checkTransportParams(p);
  if (!chk.ok) throw new Error(`REJECTED transport params: ${chk.bad.join(',')}`);
  if (!Number.isFinite(ws.Hb) || ws.Hb < 0 || !Number.isFinite(ws.cgb) || ws.cgb < 0) throw new Error('REJECTED wave state for transport');
  const alpha = ws.alpha_b_rad;
  if (Math.abs(ws.alpha_b_deg) > 90.0000001) throw new Error('REJECTED alpha_b > 90deg');
  const I = p.K * (p.rho_w * p.g / 16) * ws.Hb * ws.Hb * ws.cgb * Math.sin(2 * alpha); // N/s
  const Qbulk = I / ((p.rho_s - p.rho_w) * p.g * (1 - p.lambda)); // m^3/s (含孔隙)
  const Qsolid = (1 - p.lambda) * Qbulk; // m^3/s (固体)
  const mdot = p.rho_s * Qsolid; // kg/s
  return {
    I, Q_bulk: Qbulk, Q_solid: Qsolid, m_dot: mdot, sign: Math.sign(Qbulk),
    alpha_b_deg: ws.alpha_b_deg, parameters: { rho_w: p.rho_w, rho_s: p.rho_s, lambda: p.lambda, g: p.g, gamma_b: p.gamma_b, K: p.K },
    applicability: 'sandy coast, long-term average wave climate; P2 empirical, not engineering-validated',
    provenance: 'USACE/CERC SPM 1984 (R-16); one-line continuity Pelnard-Considere 1956 (R-17)'
  };
}

// 计算所有面通量（n+1 个面）。局部岸线方向由相邻 xs 决定；
// 边界端面使用全局 theta_shore（不引入边界外虚拟单元）。
// 局部 alpha = wrapTo90( 陆向法线_local - theta_wave ) = wrapTo90( thetaShoreLocal + 90 - theta_wave )。
export function faceFluxes(cfg, xs, t) {
  const wsGlobal = waveAt(cfg, t);
  const n = cfg.grid.n, dy = cfg.grid.dy;
  const fluxes = [];
  for (let f = 0; f <= n; f++) {
    // 面 f 位于单元 f-1 与 f 之间；其局部岸线切线由岸线高差 xs[f]-xs[f-1] 决定。
    // 边界面 f=0 / f=n 无相邻单元对，退化为全局岸线方向。
    const thetaShoreLocal = (f === 0 || f === n)
      ? wsGlobal.theta_shore_deg
      : localShoreAngleDeg(dy, xs[f] - xs[f - 1]);
    const alphaLocal = wrapTo90(thetaShoreLocal + 90 - wsGlobal.theta_wave_deg);
    const wsLocal = { ...wsGlobal, alpha_b_deg: alphaLocal, alpha_b_rad: alphaLocal * DEG };
    fluxes.push({ face: f, Q_bulk: cerc(wsLocal, cfg).Q_bulk, alpha_b_deg: alphaLocal });
  }
  return { fluxes, wsGlobal };
}
