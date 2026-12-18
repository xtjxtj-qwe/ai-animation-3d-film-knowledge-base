// Stage33 FIX-04：非线性冰流通量的显式稳定性界限（完整离散 Jacobian 口径）。
//
// ============ 离散通量依赖范围（A 阶段重新推导） ============
// 网格：单元中心 H[0..n-1]，面 q[0..n]。F_i = -(q[i+1]-q[i])/dx。
//
// [Glen 变形通量] q_def(面 j) = -C H_f^(n+2)|g_f|^(n-1) g_f
//   H_f[j] = min(H[j-1],H[j])（faceThickness）
//   g_f[j] = (s[j]-s[j-1])/dx，s = bed + H（slopeFace1D）
//   => q_def[j] 依赖 H[j-1], H[j]
//   => F_i 依赖 q[i],q[i+1] => H[i-1],H[i],H[i+1]  （三对角，i±1）
//
// [底部滑动通量] 计算链：
//   (1) g_c[i] = slopeCenter1D(s)[i] = (s[i+1]-s[i-1])/(2dx)  => 依赖 H[i-1],H[i+1]
//   (2) q_sc[i] = slidingAtCenter(H[i], g_c[i]) 的 q_slide_x => 依赖 H[i],H[i-1],H[i+1]
//   (3) q_slide(面 j) = 0.5*(q_sc[j-1]+q_sc[j])（qSlideFaceFromCenters）
//       => 依赖中心 j-1,j => H[j-2],H[j-1],H[j],H[j+1]
//   (4) F_i 依赖面 i,i+1 => H[i-2],H[i-1],H[i],H[i+1],H[i+2]  （五点，i±2）
//   注意：滑动链【不是】三对角。FIX-03 仅扰动 i±1，漏掉 i±2，系统性低估行和。
//
// 因此完整依赖模板：有滑动时半径 R=2（五点），仅 Glen 时 R=1（三点）。
// 本模块用【完整扰动所有状态变量 j=0..n-1】构造 J_ij=∂F_i/∂H_j，
// 不预设任何稀疏模板；结构由数值结果自行显现（i±2 非零、i±3 为零）。
//
// ============ 稳定性判据的数学依据（B 阶段审查，见实现文档 §3.7） ============
// 显式 Euler：H^{k+1}=H^k+dt F(H^k)，线性化 δ^{k+1}=(I+dt J)δ^k。
// 稳定需 ρ(I+dt J)≤1。Gershgorin 行和 R_max=max_i Σ_j|J_ij| 给出 |λ|≤R_max 的【模上界】，
// 但 J 因 min 分支、有效压力、边界处理【不保证实谱】，可能存在复特征值；
// 对复特征值，|1+dt λ|≤1 的充分条件并非 dt≤2/R_max。
// 故 dt<=safety*2/R_max（safety=0.2）是【经验性保守步长控制策略】，
// 其适用范围由 fix04_timestep_scan.mjs 的时间步扫描实证界定，
// 不宣称无条件稳定或严格数学保证。
//
// FIX-06 显式源项补充：SMB=beta*(bed+H-ELA) 在子步内以旧 H 计算，
// 对状态的 Jacobian 为对角 beta（bed 固定，basal_melt 与 H 无关；契约 beta>=0）。
// 因此总 Jacobian = J_flux + beta*I；统一行和 R_max=max_i(Σ_j|J_flux,ij|+|beta|)。
// 源项单独作用的放大因子 g=1+beta*dt>1（正反馈增长，非衰减/振荡）；
// 保留 source_dt_cap=1/beta 仅作保守时间分辨率控制（g<=2），
// 默认 safety=0.2 下行和策略更严；不证明耦合系统稳定，非严格/无条件证明。
//
// 割线/切线口径（诊断用，不用于定步长）：
//   D_sec=-q/g；切线 d(-q)/dg=exponent*D_sec（Glen=n，滑动=p_s）。
//   n=3 时割线低估约束约 3 倍，故定步长只用 Jacobian 行和，不用割线。

import { qDefFace, glenCoefficient, faceThickness } from './glen.mjs';
import { slidingAtCenter, qSlideFaceFromCenters } from './sliding.mjs';
import { surfaceFromBedH, slopeCenter1D, slopeFace1D, applyBoundaryFlux } from '../grid.mjs';

// 与 solver._substep 完全同口径的面通量（含边界处理）。
// 仅通量部分：SMB/basal_melt 不进入通量散度 Jacobian。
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
  // FIX-04 B2：与 solver 共用边界函数（closed/flux/open 一致），不再固定置 0。
  applyBoundaryFlux(q, c.boundary, n);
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

// 依赖半径（A 阶段推导）：仅 Glen => 1（三对角）；有滑动 => 2（五点）。
// 供测试交叉核对"结构随过程开关改变"用；生产 Jacobian 仍完整扰动所有变量。
export function dependencyRadius(p, c) {
  return (c.modules.sliding && p.sliding_C > 0) ? 2 : 1;
}

// 完整数值 Jacobian（FIX-04 A3）：扰动 j=0..n-1 全部状态，得到 J_ij = ∂F_i/∂H_j。
// 返回：
//   J             完整矩阵 J[i][j]
//   rowSums       Gershgorin 行和 Σ_j |J_ij|
//   Rmax          max 行和
//   dtLimit       safety * 2 / Rmax（Rmax=0 => Infinity）
//   structure[i]  { deps:[列], maxOffset:|最远依赖列-i| }
//   supportRadius 实际观测到的最大 |j-i|（非零项），应 <= 理论 R（1 或 2）
// 说明：dt=safety*2/R 是经验性保守界限，不是无条件稳定证明（见实现文档 §3.8）。
export function fullJacobian(H, bed, dx, p, c, eps = 1e-7) {
  const n = H.length;
  const base = fluxDivergence(H, bed, dx, p, c);
  const J = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let k = 0; k < n; k++) {
    const d = eps * Math.max(1, Math.abs(H[k]));
    const Hp = H.slice(); Hp[k] += d;
    const Fp = fluxDivergence(Hp, bed, dx, p, c);
    for (let i = 0; i < n; i++) {
      const v = (Fp[i] - base[i]) / d;
      if (!Number.isFinite(v)) throw new Error(`Jacobian 非有限项 (i=${i},k=${k})`);
      J[i][k] = v;
    }
  }
  return J;
}

// 生产稳定性入口：完整通量 Jacobian 行和 + SMB 显式源项对角 + 安全系数。
// 同时给出结构诊断（依赖列、支撑半径），供独立测试核对。
// sourceDiagonal: 源项对 H 的对角导数 beta（配置契约 beta>=0；默认 0）。行和仍取 |beta|。
export function jacobianStability(H, bed, dx, p, c, safety = 0.2, sourceDiagonal = 0) {
  const n = H.length;
  const eps = 1e-7;
  const J = fullJacobian(H, bed, dx, p, c, eps);
  const fluxRowSums = new Array(n).fill(0);
  const rowSums = new Array(n).fill(0);
  const structure = new Array(n);
  const sourceRow = Math.abs(sourceDiagonal);
  let fluxRmax = 0, Rmax = 0, supportRadius = 0;
  const zeroTol = 1e-11 * Math.max(1, Math.max(...J.flat().map(Math.abs)));
  for (let i = 0; i < n; i++) {
    let fluxRow = 0;
    const deps = [];
    for (let j = 0; j < n; j++) {
      const v = J[i][j];
      fluxRow += Math.abs(v);
      if (Math.abs(v) > zeroTol) {
        deps.push(j);
        supportRadius = Math.max(supportRadius, Math.abs(j - i));
      }
    }
    const row = fluxRow + sourceRow;
    fluxRowSums[i] = fluxRow;
    rowSums[i] = row;
    structure[i] = { deps, maxOffset: deps.length ? Math.max(...deps.map(j => Math.abs(j - i))) : 0 };
    fluxRmax = Math.max(fluxRmax, fluxRow);
    Rmax = Math.max(Rmax, row);
  }
  if (!Number.isFinite(Rmax)) throw new Error('Jacobian 行和为非有限值');
  const empiricalDtLimit = Rmax > 0 ? safety * 2 / Rmax : Infinity;
  // source_dt_cap：显式源项的保守时间分辨率上限；不声称防反号/防振荡。
  const sourceDtCap = sourceRow > 0 ? 1 / sourceRow : Infinity;
  const dtLimit = Math.min(empiricalDtLimit, sourceDtCap);
  return {
    J, rowSums, fluxRowSums, fluxRmax, Rmax, dtLimit,
    empiricalDtLimit, sourceDtCap,
    // 兼容 FIX-05 字段名；语义已改为保守时间分辨率上限。
    sourceDtLimit: sourceDtCap,
    sourceDiagonal, sourceRowSum: sourceRow,
    structure, supportRadius, safety
  };
}

// 解析切线扩散系数（诊断/对照：不用于确定 dt，仅用于报告与独立核对）。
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
