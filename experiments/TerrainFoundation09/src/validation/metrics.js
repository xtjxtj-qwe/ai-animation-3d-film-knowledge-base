// 验证辅助：误差度量、确定性哈希、解析解。无物理核心依赖。
import crypto from 'node:crypto';

export function canonicalStringify(o) {
  if (o === null || typeof o !== 'object') return JSON.stringify(o);
  if (Array.isArray(o)) return '[' + o.map(canonicalStringify).join(',') + ']';
  const keys = Object.keys(o).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalStringify(o[k])).join(',') + '}';
}
export function sha256(obj) { return crypto.createHash('sha256').update(canonicalStringify(obj)).digest('hex'); }

export function errors(a, b) {
  let l1 = 0, l2 = 0, linf = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    l1 += d; l2 += d * d; if (d > linf) linf = d;
  }
  return { L1: l1 / a.length, L2: Math.sqrt(l2 / a.length), Linf: linf };
}

// 无限岸线高斯扩散解析解：xs(y,t)=A/sqrt(4*pi*eps*t)*exp(-y^2/(4 eps t))。
// 假设：小角度线性化、Dc/eps 常数、无限域、单一主波向；t>0。
export function gaussianAnalytic(y, t, eps, A) {
  if (!(t > 0) || !(eps > 0)) throw new Error('analytic requires t>0 and eps>0');
  return A / Math.sqrt(4 * Math.PI * eps * t) * Math.exp(-(y * y) / (4 * eps * t));
}
