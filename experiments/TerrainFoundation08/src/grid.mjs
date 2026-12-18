// 1D 等距单元中心网格（cell-centered）。坐标 ENU，x 单位 m，z 向上。
// 单元 i 中心 x_i = x0 + (i + 0.5) dx；面 j=0..n 位于 x0 + j*dx。

export function makeGrid1D(grid) {
  const { n, x0, dx, unit_width_m } = grid;
  const x = new Array(n);
  const xFace = new Array(n + 1);
  for (let i = 0; i < n; i++) x[i] = x0 + (i + 0.5) * dx;
  for (let j = 0; j <= n; j++) xFace[j] = x0 + j * dx;
  return { n, x0, dx, x, xFace, unitWidth: unit_width_m, cellArea: dx * unit_width_m };
}

// 冰面 s = z_b + H（同基准）
export function surfaceFromBedH(bed, H) {
  if (bed.length !== H.length) throw new Error('bed/H 长度不一致');
  return bed.map((b, i) => b + H[i]);
}

// 坡度：中心差分；边界用单侧差分。返回 ds/dx（无量纲，m/m）。
export function slopeCenter1D(s, dx) {
  const n = s.length;
  const g = new Array(n);
  for (let i = 0; i < n; i++) {
    if (i === 0) g[i] = (s[1] - s[0]) / dx;
    else if (i === n - 1) g[i] = (s[n - 1] - s[n - 2]) / dx;
    else g[i] = (s[i + 1] - s[i - 1]) / (2 * dx);
  }
  return g;
}

// 面坡度（相邻单元中心之差 / dx），用于面通量
export function slopeFace1D(s, dx) {
  const n = s.length;
  const g = new Array(n + 1);
  for (let j = 1; j < n; j++) g[j] = (s[j] - s[j - 1]) / dx;
  g[0] = g[1];
  g[n] = g[n - 1];
  return g;
}

// 2D 下坡单位向量：ê_down = -∇s / |∇s|；|∇s|=0 时返回 [0,0]。
// 该函数独立于 1D 求解器，供单元测试与后续 2D 使用。
export function downslopeUnitVector2D(slopeX, slopeY) {
  const mag = Math.hypot(slopeX, slopeY);
  if (!(mag > 0) || !Number.isFinite(mag)) return { ux: 0, uy: 0, mag: 0 };
  return { ux: -slopeX / mag, uy: -slopeY / mag, mag };
}
