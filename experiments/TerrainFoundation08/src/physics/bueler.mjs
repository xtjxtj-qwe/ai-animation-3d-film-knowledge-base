// Bueler et al. (2005) Result 2：1D 零积累等温 SIA 精确相似解（SI 单位）。
//
// 文献：Bueler, Lingle, Kallen-Brown, Bowman & Covey (2005),
//   Exact solutions and verification of numerical models for isothermal ice sheets,
//   Journal of Glaciology 51(173), 291–306. DOI 10.3189/172756505781829449
//
// 仅实现 1D 条带解（γ=1/(3n+2)），不实现 2D 径向解（γ=1/(2n+2)）。
// 所有时间单位为 s，长度 m，A 为 Pa^-n s^-1，rho kg/m^3，g m/s^2。
//
// 公式（论文 Result 2，1D）：
//   gamma = 1/(3n+2)
//   Gamma = 2 (rho*g)^n A                       [m^-n s^-1]
//   LambdaTilde = [ (n+2)*gamma / Gamma ]^(1/n) * (2n+1)/(n+1)
//   ThetaTilde  = h1^((2n+1)/(n+1)) * LambdaTilde^(-n/(n+1))
//   h(t,x) = t^(-gamma) * [ h1^((2n+1)/n)
//                           - LambdaTilde * (t^(-gamma)*|x|)^((n+1)/n) ]^(n/(2n+1))
//   L(t)   = ThetaTilde * t^gamma
//   |x| >= L(t) 时 h=0。
//
// 单位关键点（本模块核心，见 STAGE33_V12_BUELER_VALIDATION.md §3）：
//  h1 不是纯厚度；由量纲齐次可推出 [h1] = m * s^gamma。
//  证明：Gamma[m^-n s^-1] ⇒ LambdaTilde[m s^(1/n)]；
//        (t^-gamma |x|)^((n+1)/n)[m^((n+1)/n) s^(-gamma(n+1)/n)]；
//        两者乘积需与 h1^((2n+1)/n) 同量纲 ⇒ [h1]=m*s^gamma。
//  故本 API 要求显式传入 h1 的时间单位（h1_time_unit_s），
//  把"以年为单位给出的 h1"乘以 years_to_seconds 后再进入公式。
//  禁止把年制 h1 或年制 A 直接当 SI 使用。

export const SECONDS_PER_YEAR = 365.25 * 24 * 3600; // 儒略年，31557600 s

export function buelerGammaExponent(n) {
  if (!(Number.isFinite(n) && n >= 1)) throw new Error('glen_n 非法');
  return 1 / (3 * n + 2);
}

// Gamma = 2 (rho*g)^n A，SI 单位 m^-n s^-1。
export function buelerGamma(params) {
  const { glen_n: n, rho_ice_kg_m3: rho, gravity_m_s2: g, glen_A: A } = params;
  if (!(Number.isFinite(n) && n >= 1 && rho > 0 && g > 0 && A > 0)) {
    throw new Error('Bueler Gamma 参数非法（A 必须 >0，n>=1）');
  }
  return 2 * Math.pow(rho * g, n) * A;
}

// 与求解器 glenCoefficient 的一致性核对：C_solver = Gamma/(n+2)。
export function buelerCFromParams(params) {
  return buelerGamma(params) / (params.glen_n + 2);
}

export function buelerLambdaTilde(params) {
  const n = params.glen_n;
  const gamma = buelerGammaExponent(n);
  const Gamma = buelerGamma(params);
  return Math.pow(((n + 2) * gamma) / Gamma, 1 / n) * ((2 * n + 1) / (n + 1));
}

// h1 单位换算：h1_SI = h1_value * (unit_seconds)^gamma。
// unit_seconds=1 表示输入已是 SI（h1 单位 m*s^gamma）；
// unit_seconds=SECONDS_PER_YEAR 表示输入是 m*year^gamma。
export function buelerH1ToSI(h1Value, unitSeconds, n) {
  if (!(Number.isFinite(h1Value) && h1Value > 0)) throw new Error('h1 必须为正有限数');
  if (!(Number.isFinite(unitSeconds) && unitSeconds > 0)) throw new Error('h1 时间单位必须为秒数且 >0');
  return h1Value * Math.pow(unitSeconds, buelerGammaExponent(n));
}

// 由 t=0 时的"参考中心厚度 h1_SI"直接构造（等价上式的 SI 口径）。
// 解析解在 t->0+ 时中心厚度发散，故 t 必须 >0。
export function buelerThetaTilde(h1SI, params) {
  if (!(Number.isFinite(h1SI) && h1SI > 0)) throw new Error('h1SI 必须为正有限数（单位 m*s^gamma）');
  const n = params.glen_n;
  const Lam = buelerLambdaTilde(params);
  return Math.pow(h1SI, (2 * n + 1) / (n + 1)) * Math.pow(Lam, -n / (n + 1));
}

export function buelerMargin(t, h1SI, params) {
  if (!(Number.isFinite(t) && t > 0)) throw new Error('t 必须为正有限值（s）');
  return buelerThetaTilde(h1SI, params) * Math.pow(t, buelerGammaExponent(params.glen_n));
}

// 冰厚 h(t,x)；t>0，x 任意（|x| >= L(t) 返回 0）。
export function buelerThickness(t, x, h1SI, params) {
  const n = params.glen_n;
  const gamma = buelerGammaExponent(n);
  if (!(Number.isFinite(t) && t > 0)) throw new Error('t 必须为正有限值（s）');
  const L = buelerMargin(t, h1SI, params);
  if (Math.abs(x) >= L) return 0;
  const Lam = buelerLambdaTilde(params);
  const inner = Math.pow(h1SI, (2 * n + 1) / n)
    - Lam * Math.pow(Math.pow(t, -gamma) * Math.abs(x), (n + 1) / n);
  if (!(inner > 0)) return 0; // 数值边界兜底
  return Math.pow(t, -gamma) * Math.pow(inner, n / (2 * n + 1));
}

export function buelerProfile(t, xs, h1SI, params) {
  return xs.map(x => buelerThickness(t, x, h1SI, params));
}

// 解析解的冰体积（单位宽度）：V(t) = ∫ h dx；零积累 ⇒ 常数。
// 用解析积分：令 u=t^-gamma*x/L(t)∈[-1,1]，h=h1*t^-gamma*(1-u^((n+1)/n))^(n/(2n+1))
// 数值 Simpson 积分即可，无需额外依赖。
export function buelerVolume(t, h1SI, params, nQuad = 2001) {
  const L = buelerMargin(t, h1SI, params);
  if (nQuad < 3 || nQuad % 2 === 0) throw new Error('nQuad 必须为奇数且 >=3');
  let sum = 0;
  const hStep = (2 * L) / (nQuad - 1);
  for (let i = 0; i < nQuad; i++) {
    const x = -L + i * hStep;
    const w = (i === 0 || i === nQuad - 1) ? 1 : (i % 2 === 1 ? 4 : 2);
    sum += w * buelerThickness(t, x, h1SI, params);
  }
  return (hStep / 3) * sum;
}

// 由"参考时刻 tRef 的中心厚度 Hc"反解 h1SI：Hc = tRef^-gamma * h1SI。
export function buelerH1FromCenterThickness(Hc, tRef, params) {
  if (!(Number.isFinite(Hc) && Hc > 0)) throw new Error('参考中心厚度必须为正有限数');
  if (!(Number.isFinite(tRef) && tRef > 0)) throw new Error('参考时刻必须为正有限值（s）');
  return Hc * Math.pow(tRef, buelerGammaExponent(params.glen_n));
}

// SI 一致性自检：Gamma/(n+2) 必须等于求解器 glenCoefficient。
export function buelerSIUnitChecks(params) {
  const gamma = buelerGammaExponent(params.glen_n);
  const Gamma = buelerGamma(params);
  const Lam = buelerLambdaTilde(params);
  const h1SI = buelerH1ToSI(1, 1, params.glen_n);
  const h1Year = buelerH1ToSI(1, SECONDS_PER_YEAR, params.glen_n);
  return {
    gamma, Gamma, lambdaTilde: Lam,
    C_solver_via_Gamma: Gamma / (params.glen_n + 2),
    h1_si_unit_exponent_s: gamma,
    h1_year_to_si_factor: h1Year / h1SI,
    expected_year_factor: Math.pow(SECONDS_PER_YEAR, gamma)
  };
}
