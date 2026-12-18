// Stage33 FIX-03：非线性冰流通量的显式稳定性界限（切线口径 + 离散 Jacobian 行和）。
//
// 背景与推导（详见 STAGE33_IMPLEMENTATION.md §3.1）：
//   q_def(face)  = -C_g H_f^(n+2) |g|^(n-1) g,      C_g = 2A/(n+2)(rho g)^n
//   q_slide(face)= -D_s(g) g,  D_s = H C_s (rho g H)^p_s |g|^(p_s-1) / N^q_s
//   割线扩散系数：D_sec = -q/g = C H^k |g|^(k-1)（halo 平均值）
//   切线扩散系数：T = d(-q)/dg = exponent * D_sec   ← 显式格式真正需要的是切线
//     T_def_g = n * D_def_sec
//     T_slide_g = p_s * D_slide_sec
//   另需计入冰厚依赖（面冰厚 min、滑动前因子 H^(p+1)/N^q）：
//     T_H = |∂(-q)/∂H| * dx （量纲 m²/s，与 T_g 同阶）→ 保守并入。
//
//   离散更新 F_i(H) = -(q_{i+1}-q_i)/dx，Jacobian J_ij = ∂F_i/∂H_j。
//   对显式 Euler，谱半径上界用 Gershgorin 行和 R = max_i Σ_j |J_ij|；
//   稳定条件 dt <= 2/R（特征值实部 <=0），再乘安全系数 safety < 1。
//   这是【经验性保守稳定性界限】，不是无条件稳定证明：非线性项、面冰厚 min、
//   边界通量、SMB/底融均未进入严格全局谱分析。
//
// 数值依据：n=3 时切线是割线的 3 倍；FIX-02 用割线口径会低估 3 倍，
//   本模块改为数值 Jacobian 行和（含切线+冰厚依赖），比割线更保守且不依赖解析简化。

import { qDefFace, glenCoefficient, faceThickness } from './glen.mjs';
import { slidingAtCenter, qSlideFaceFromCenters } from './sliding.mjs';
import { surfaceFromBedH, slopeCenter1D, slopeFace1D } from '../grid.mjs';

// 与 solver._substep 完全同口径的离散面通量（内部面；边界面置 0）。
// 仅通量部分：SMB/basal_melt 不依赖 H 的散度耦合，稳定性只看通量 Jacobian。
export function faceFlux(H, bed, dx, p, c) {
  const n = H.length;
  const s = surfaceFromBedH(bed, H);
  const gf = slopeFace1D(s, dx);
  const qDef = qDefFace(H, gf, p);
  let qSlide = new Array(n + 1).fill(0);
  if (c.modules.sliding && p.sliding_C > 0) {
    const gc = slopeCenter1D(s, dx);
    const centers = H.map((h, i) => slidingAtCenter(h, gc[i], p, c.pressure_policy, p.effective_pressure_min_Pa));
    qSlide = qSlideFaceFromCenters(centers.map(r => r.q_slide_x));
  }
  const q = new Array(n + 1).fill(0);
  for (let j = 1; j < n; j++) q[j] = qDef[j] + qSlide[j];
  return q;
}

// 通量散度取负：dH/dt|_flux = F(H)。
export function fluxDivergence(H, bed, dx, p, c) {
  const q = faceFlux(H, bed, dx, p, c);
  const n = H.length;
  const F = new Array(n);
  for (let i = 0; i < n; i++) F[i] = -(q[i + 1] - q[i]) / dx;
  return F;
}

// 数值 Jacobian 的 Gershgorin 行和（中心差分；只取三对角耦合 i-1,i,i+1）。
// 返回 { rowSums, Rmax, dtLimit, nFinite }。
// dtLimit = safety * 2 / Rmax；Rmax=0 时返回 Infinity（无扩散耦合）。
export function jacobianStability(H, bed, dx, p, c, safety = 0.2) {
  const n = H.length;
  const eps = 1e-7;
  const base = fluxDivergence(H, bed, dx, p, c);
  const rowSums = new Array(n).fill(0);
  let Rmax = 0;
  for (let i = 0; i < n; i++) {
    let row = 0;
    for (const k of [i - 1, i, i + 1]) {
      if (k < 0 || k >= n) continue;
      const d = eps * Math.max(1, Math.abs(H[k]));
      const Hp = H.slice(); Hp[k] += d;
      const Hm = H.slice(); Hm[k] = Math.max(0, Hm[k] - d);
      const span = Hp[k] - Hm[k];
      if (!(span > 0)) continue;
      const Fp = fluxDivergence(Hp, bed, dx, p, c)[i];
      const Fm = fluxDivergence(Hm, bed, dx, p, c)[i];
      if (!Number.isFinite(Fp)) throw new Error(`Jacobian 正扰动产生非有限值 (i=${i},k=${k})`);
      if (!Number.isFinite(Fm)) throw new Error(`Jacobian 负扰动产生非有限值 (i=${i},k=${k})`);
      row += Math.abs((Fp - Fm) / span);
    }
    rowSums[i] = row;
    Rmax = Math.max(Rmax, row);
  }
  if (!(Number.isFinite(Rmax))) throw new Error('Jacobian 行和为非有限值');
  const dtLimit = Rmax > 0 ? safety * 2 / Rmax : Infinity;
  return { rowSums, Rmax, dtLimit };
}

// 解析切线扩散系数（诊断/对照：不用于确定 dt，仅用于报告与独立核对）。
// 返回每个面 j=1..n-1 的分量：D_sec、T_g、T_H(=|∂q/∂H|*dx)、T_total。
export function tangentDiffusivity(H, bed, dx, p, c) {
  const n = H.length;
  const s = surfaceFromBedH(bed, H);
  const gf = slopeFace1D(s, dx);
  const gc = slopeCenter1D(s, dx);
  const Hf = faceThickness(H);
  const Cg = glenCoefficient(p);
  const useSlide = c.modules.sliding && p.sliding_C > 0;
  const rhoG = p.rho_ice_kg_m3 * p.gravity_m_s2;
  const out = [];
  for (let j = 1; j < n; j++) {
    const g = Math.abs(gf[j]);
    const h = Hf[j];
    let DsecDef = 0, TgDef = 0, THDef = 0;
    if (h > 0) {
      DsecDef = Cg * Math.pow(h, p.glen_n + 2) * Math.pow(g, p.glen_n - 1);
      TgDef = p.glen_n * DsecDef;
      THDef = h > 0 ? (p.glen_n + 2) * DsecDef * dx / h : 0;
    }
    let DsecSlide = 0, TgSlide = 0, THSlide = 0;
    if (useSlide) {
      for (const k of [j - 1, j]) {
        if (H[k] <= 0) continue;
        const gk = Math.abs(gc[k]);
        let N = rhoG * H[k] - p.basal_water_pressure_Pa;
        if (!(N > 0)) {
          if (c.pressure_policy === 'reject') throw new Error('切线诊断：有效压力非法');
          N = p.effective_pressure_min_Pa;
        }
        const Dk = H[k] * p.sliding_C * Math.pow(rhoG * H[k], p.sliding_p_s)
          * Math.pow(gk, p.sliding_p_s - 1) / Math.pow(N, p.sliding_q_s);
        const relH = Math.abs((p.sliding_p_s + 1) / H[k] - p.sliding_q_s * rhoG / N);
        DsecSlide += 0.5 * Dk;
        TgSlide += 0.5 * p.sliding_p_s * Dk;
        THSlide += 0.5 * Dk * relH * dx;
      }
    }
    const Dsec = DsecDef + DsecSlide;
    const Tg = TgDef + TgSlide;
    const TH = THDef + THSlide;
    out.push({ face: j, D_sec: Dsec, T_g: Tg, T_H: TH, T_total: Tg + TH });
  }
  return out;
}

// 指数合法性：与 config.validateConfig 一致，供测试独立核对。
export function exponentSupport(p) {
  const reasons = [];
  if (!(Number.isFinite(p.glen_n) && p.glen_n >= 1 && p.glen_n <= 4)) reasons.push('glen_n 支持范围 [1,4]');
  if (!(Number.isFinite(p.sliding_p_s) && p.sliding_p_s >= 1 && p.sliding_p_s <= 4)) reasons.push('sliding_p_s 支持范围 [1,4]（p_s<1 时坡度趋零导数奇异，拒绝）');
  if (!(Number.isFinite(p.sliding_q_s) && p.sliding_q_s >= 0 && p.sliding_q_s <= 2)) reasons.push('sliding_q_s 支持范围 [0,2]');
  return { supported: reasons.length === 0, reasons };
}
