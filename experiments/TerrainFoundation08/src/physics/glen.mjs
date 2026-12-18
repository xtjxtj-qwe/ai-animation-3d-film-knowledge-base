// SIA + Glen 内部变形通量（1D 有符号面通量）与稳定性估计。
// q_def(face) = -[2A/(n+2)](rho*g)^n * H_face^(n+2) * |gradS|^(n-1) * gradS
// 符号约定：q>0 表示 +x 方向；gradS = ds/dx；沿下坡 => q_def*gradS <= 0。
// 参数字段统一使用 config 命名：glen_A, glen_n, rho_ice_kg_m3, gravity_m_s2。

export function glenCoefficient(p) {
  const { glen_A: A, glen_n: n, rho_ice_kg_m3: rho, gravity_m_s2: g } = p;
  return (2 * A / (n + 2)) * Math.pow(rho * g, n);
}

function assertGlen(p) {
  const { glen_A: A, glen_n: n, rho_ice_kg_m3: rho, gravity_m_s2: g } = p;
  if (!(A >= 0 && n >= 1 && rho > 0 && g > 0)) throw new Error('Glen 参数非法');
}

// 面处冰厚：取相邻单元最小非负（冰缘更稳健，避免无冰区产生虚假通量）
export function faceThickness(H) {
  const n = H.length;
  const f = new Array(n + 1).fill(0);
  for (let j = 1; j < n; j++) f[j] = Math.max(0, Math.min(H[j - 1], H[j]));
  return f;
}

export function qDefFace(H, gradSFace, p) {
  assertGlen(p);
  if (p.glen_A === 0) return new Array(H.length + 1).fill(0);
  const C = glenCoefficient(p);
  const Hf = faceThickness(H);
  const q = new Array(H.length + 1).fill(0);
  for (let j = 1; j < H.length; j++) {
    const gs = gradSFace[j];
    const h = Hf[j];
    if (h <= 0 || gs === 0) { q[j] = 0; continue; }
    // |gs|^(n-1) * gs，n>=1 有定义；n=1 时 |gs|^0=1
    q[j] = -C * Math.pow(h, p.glen_n + 2) * Math.pow(Math.abs(gs), p.glen_n - 1) * gs;
    if (!Number.isFinite(q[j])) throw new Error('q_def 非有限值');
  }
  return q;
}

// 2D 变形通量向量（给方向单测/后续 2D 用）
export function qDefVector2D(H, slopeX, slopeY, p) {
  assertGlen(p);
  if (p.glen_A === 0 || !(H > 0)) return { qx: 0, qy: 0 };
  const C = glenCoefficient(p);
  const mag = Math.hypot(slopeX, slopeY);
  if (!(mag > 0)) return { qx: 0, qy: 0 };
  const k = -C * Math.pow(H, p.glen_n + 2) * Math.pow(mag, p.glen_n - 1);
  return { qx: k * slopeX, qy: k * slopeY };
}

// 显式步长上限：dt <= safety * dx^2 / (2*Dmax)，D=C*H^(n+2)|grad|^(n-1)
export function maxStableDt(H, gradSFace, p, dx, safety = 0.2) {
  assertGlen(p);
  const C = glenCoefficient(p);
  const Hf = faceThickness(H);
  let Dmax = 0;
  for (let j = 1; j < H.length; j++) {
    const d = C * Math.pow(Hf[j], p.glen_n + 2) * Math.pow(Math.abs(gradSFace[j]), p.glen_n - 1);
    if (d > Dmax) Dmax = d;
  }
  if (!(Dmax > 0)) return Infinity;
  return safety * dx * dx / (2 * Dmax);
}

// V1 极限检查：H->0、gradS->0、A->0 => q=0；量纲链在文档中验证。
export function glenLimitChecks(p, H, gradSFace) {
  const base = qDefFace(H, gradSFace, p);
  const zeroH = qDefFace(H.map(() => 0), gradSFace, p);
  const zeroG = qDefFace(H, gradSFace.map(() => 0), p);
  const zeroA = qDefFace(H, gradSFace, { ...p, glen_A: 0 });
  const maxAbs = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return {
    baseNonZero: maxAbs(base) > 0,
    zeroH: maxAbs(zeroH) === 0,
    zeroG: maxAbs(zeroG) === 0,
    zeroA: maxAbs(zeroA) === 0
  };
}
