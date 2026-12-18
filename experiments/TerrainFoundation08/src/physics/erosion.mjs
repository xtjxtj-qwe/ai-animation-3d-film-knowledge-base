// 经验侵蚀功率律：E = K_g * |u_b|^p_e（标量大小）
// dz_b/dt = -E + D_b；侵蚀只表示基岩下切，不等于冰面下降。

export function erosionRate(ubMagnitude, p) {
  if (!(p.erosion_K >= 0)) throw new Error('erosion_K 必须 >=0');
  if (!(p.erosion_p_e >= 0)) throw new Error('erosion_p_e 必须 >=0');
  if (!(ubMagnitude >= 0) || !Number.isFinite(ubMagnitude)) throw new Error('|u_b| 非法');
  const E = p.erosion_K * Math.pow(ubMagnitude, p.erosion_p_e);
  if (!Number.isFinite(E) || E < 0) throw new Error('侵蚀速率非有限或为负');
  return E; // m s^-1
}

// 概念机制标签：磨蚀/拔蚀分别记账，但不宣称统一物理律。
export function splitByMechanism(volume, abrasionFraction) {
  if (!(abrasionFraction >= 0 && abrasionFraction <= 1)) throw new Error('abrasion_fraction 越界');
  return {
    abrasion: volume * abrasionFraction,
    plucking: volume * (1 - abrasionFraction)
  };
}
