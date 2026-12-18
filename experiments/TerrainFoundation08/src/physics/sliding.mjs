// 简化 Weertman 底部滑动：标量大小 u_b 与向量 u_b_vector 严格分离。
// tau_b = rho*g*H*|grad s|; N = rho*g*H - P_w; u_b = C_s*tau_b^p_s / N^q_s
// u_b_vector = u_b * (-grad s / |grad s|); q_slide = H*u_b_vector

import { downslopeUnitVector2D } from '../grid.mjs';

export function slidingAtCenter(H, slope, p, policy = 'reject', minN = 1000) {
  if (!(H >= 0) || !Number.isFinite(H)) throw new Error('H 非法');
  if (!(p.sliding_C >= 0)) throw new Error('sliding_C 必须 >=0');
  if (H === 0) return { tau_b: 0, N: 0, u_b: 0, ux: 0, uy: 0, q_slide_x: 0, q_slide_y: 0, pressureClamped: false };
  if (slope === 0) return { tau_b: 0, N: Math.max(0, p.rho_ice_kg_m3 * p.gravity_m_s2 * H - p.basal_water_pressure_Pa), u_b: 0, ux: 0, uy: 0, q_slide_x: 0, q_slide_y: 0, pressureClamped: false };

  const tau_b = p.rho_ice_kg_m3 * p.gravity_m_s2 * H * Math.abs(slope);
  let N = p.rho_ice_kg_m3 * p.gravity_m_s2 * H - p.basal_water_pressure_Pa;
  let pressureClamped = false;
  if (!(N > 0)) {
    if (policy === 'reject') throw new Error(`有效压力 N<=0 被拒绝 (N=${N})`);
    N = minN;
    pressureClamped = true;
  }
  const u_b = p.sliding_C * Math.pow(tau_b, p.sliding_p_s) / Math.pow(N, p.sliding_q_s);
  if (!Number.isFinite(u_b)) throw new Error('u_b 非有限值');
  const dir = downslopeUnitVector2D(slope, 0);
  // 1D：ux = u_b * (-sign(slope))，uy=0；严禁把标量 u_b 当向量
  const ux = u_b * dir.ux;
  const uy = u_b * dir.uy;
  return { tau_b, N, u_b, ux, uy, q_slide_x: H * ux, q_slide_y: H * uy, pressureClamped };
}

// 2D 通用滑动向量：输入 slopeX,slopeY；输出标量大小与向量分量分离。
export function slidingVector2D(H, slopeX, slopeY, p, policy = 'reject', minN = 1000) {
  if (!(p.sliding_C >= 0)) throw new Error('sliding_C 必须 >=0');
  if (!(H >= 0) || !Number.isFinite(H)) throw new Error('H 非法');
  if (H === 0) return { tau_b: 0, N: 0, u_b: 0, ux: 0, uy: 0, q_slide_x: 0, q_slide_y: 0, pressureClamped: false };
  const mag = Math.hypot(slopeX, slopeY);
  if (!(mag > 0)) return { tau_b: 0, N: Math.max(0, p.rho_ice_kg_m3 * p.gravity_m_s2 * H - p.basal_water_pressure_Pa), u_b: 0, ux: 0, uy: 0, q_slide_x: 0, q_slide_y: 0, pressureClamped: false };
  const tau_b = p.rho_ice_kg_m3 * p.gravity_m_s2 * H * mag;
  let N = p.rho_ice_kg_m3 * p.gravity_m_s2 * H - p.basal_water_pressure_Pa;
  let pressureClamped = false;
  if (!(N > 0)) {
    if (policy === 'reject') throw new Error(`有效压力 N<=0 被拒绝 (N=${N})`);
    N = minN; pressureClamped = true;
  }
  const u_b = p.sliding_C * Math.pow(tau_b, p.sliding_p_s) / Math.pow(N, p.sliding_q_s);
  const dir = downslopeUnitVector2D(slopeX, slopeY);
  const ux = u_b * dir.ux;
  const uy = u_b * dir.uy;
  const vx = H * ux, vy = H * uy;
  if (![u_b, ux, uy, vx, vy].every(Number.isFinite)) throw new Error('滑动向量产生非有限值');
  return { tau_b, N, u_b, ux, uy, q_slide_x: vx, q_slide_y: vy, pressureClamped };
}

// 面滑动通量：对单元中心滑动通量取相邻平均（与面变形通量口径一致）。
export function qSlideFaceFromCenters(qSlideCenter) {
  const n = qSlideCenter.length;
  const f = new Array(n + 1).fill(0);
  for (let j = 1; j < n; j++) f[j] = 0.5 * (qSlideCenter[j - 1] + qSlideCenter[j]);
  return f;
}
