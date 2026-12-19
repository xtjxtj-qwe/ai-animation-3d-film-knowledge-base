// M1 波浪边界条件：确定性时间序列插值 + 角度/破碎近似。纯函数，无外部依赖。
// 方向约定见 STAGE34_DATA_CONTRACT.md §3：theta 为自 +x 轴逆时针方位角(度)。

const DEG = Math.PI / 180;
export const wrapTo180 = (deg) => { let d = ((deg + 180) % 360 + 360) % 360 - 180; return d; };
export const wrapTo90 = (deg) => { const d = wrapTo180(deg); return d > 90 ? d - 180 : (d < -90 ? d + 180 : d); };

// 在关键点间线性插值；区间外取端点（clamp）；要求 t 有限。
export function interpolateSeries(series, t, keys) {
  if (!Number.isFinite(t)) throw new Error('wave time not finite');
  const s = series;
  if (t <= s[0].t) return pick(s[0], keys, 'first');
  if (t >= s[s.length - 1].t) return pick(s[s.length - 1], keys, 'last');
  let i = 0;
  while (i < s.length - 2 && s[i + 1].t < t) i++;
  const a = s[i], b = s[i + 1];
  const w = (t - a.t) / (b.t - a.t);
  const out = { _segment: `${i}->${i + 1}`, _w: w };
  for (const k of keys) out[k] = a[k] + w * (b[k] - a[k]);
  return out;
}
function pick(pt, keys, tag) { const out = { _segment: tag, _w: 0 }; for (const k of keys) out[k] = pt[k]; return out; }

// 由波浪状态计算 alpha_b / Hb / cgb。theta_wave 为传播方向方位角；
// 陆向法线 = theta_shore + 90；alpha_b = wrapTo90(陆向法线 - theta_wave)。
export function waveState(w, params) {
  const thetaLandward = w.theta_shore_deg + 90;
  const alphaDeg = wrapTo90(thetaLandward - w.theta_wave_deg);
  const alphaRad = alphaDeg * DEG;
  const Hb = params.gamma_b * w.Hs;
  const cgb = Math.sqrt(params.g * Hb / params.gamma_b); // = sqrt(g*Hs)
  return {
    Hs: w.Hs, T: w.T, theta_wave_deg: w.theta_wave_deg, theta_shore_deg: w.theta_shore_deg,
    theta_wave_rad: w.theta_wave_deg * DEG, alpha_b_deg: alphaDeg, alpha_b_rad: alphaRad,
    Hb, cgb, wave_height_convention: params.wave_height_convention || 'Hs',
    source: w.source || 'wave_series', authenticity: w.authenticity || 'SYNTHETIC_TEACHING',
    interpolated_from: w._segment || null
  };
}

export function waveAt(cfg, t) {
  const w = interpolateSeries(cfg.wave_series, t, ['Hs', 'T', 'theta_wave_deg', 'theta_shore_deg']);
  return waveState(w, cfg);
}

// 局部岸线方向：面两侧岸线高差 -> 切线方位角 = atan2(dy, dxs) 度（+y 为 90°）。
export function localShoreAngleDeg(dy, dxs) {
  return Math.atan2(dy, dxs) / DEG;
}
