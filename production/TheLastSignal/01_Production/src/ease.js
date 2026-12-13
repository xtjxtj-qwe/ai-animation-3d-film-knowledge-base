// TA-001 / FC-001：唯一时间输入是帧号；禁止 Date.now()、Math.random()。
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInCubic = (t) => { t = clamp01(t); return t * t * t; };
export const easeOutCubic = (t) => { t = clamp01(t); return 1 - Math.pow(1 - t, 3); };
export const easeInOutCubic = (t) => {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
export const fovFromFocalLength = (mm) =>
  2 * Math.atan(24 / (2 * mm)) * 180 / Math.PI;

// seeded RNG（仅用于构建期确定性分布，不用于逐帧随机）
export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
