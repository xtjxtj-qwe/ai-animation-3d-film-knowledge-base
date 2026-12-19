// M4 简化海滩剖面：受一线模型驱动的几何表达层（非水动力学）。
// xc: 横岸坐标，水线 0、向海为负、向陆为正；z: 高程（含海平面参数 SL）。
// FIX-H：前滨为从水线到滩肩的线性坡面；水下/前滨/后滨首尾连续；
// 岸线位移 xs（向海为正）映射为剖面坐标的 -xs（向陆为正）。

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;

export function buildProfile(cfg, xs, t, opts = {}) {
  const { Dc, hc, B, sea_level_m: SL } = cfg;
  const xsNow = Array.isArray(xs) && xs.length ? xs : [cfg.xs_constant_m || 0];
  const xsBase = opts.xs0 && opts.xs0.length === xsNow.length ? opts.xs0 : xsNow.map(() => cfg.xs_constant_m || 0);
  const deltaSeaward = xsNow.map((v, i) => v - xsBase[i]);
  const shiftSeaward = mean(deltaSeaward);
  // 剖面 xc 向陆为正，故 xs 向海位移取负号。
  const shiftProfile = -shiftSeaward;

  // 几何分区：水下 -Wc..0；前滨 0..+Wf（线性升至滩肩 B）；后滨 +Wf..+Wf+Bw。
  const Wf = Math.max(1, hc * 3);       // 前滨水平宽（教学值）
  const Wc = Math.max(Wf + 1, hc * 20); // 闭合剖面水平宽（教学值）
  const Bw = Math.max(1, B * 10);       // 后滨水平宽（教学值）
  const xc = [], z = [], zones = [];
  const push = (xx, zz, zone) => { xc.push(xx); z.push(zz); zones.push(zone); };

  // 水下剖面：x=-Wc 处 z=SL-hc，到 x=0 处 z=SL（连续）。
  const Nsea = 8;
  for (let i = 0; i <= Nsea; i++) {
    const s = i / Nsea;
    push(-Wc + s * Wc, SL - hc * Math.pow(1 - s, 1.5), 'subwater');
  }
  // 前滨：x=0 处 z=SL，到 x=Wf 处 z=SL+B，坡度 B/Wf；不再是水平平台。
  const Nf = 4;
  for (let i = 1; i <= Nf; i++) {
    const s = i / Nf;
    push(s * Wf, SL + B * s, 'foreshore');
  }
  // 后滨：滩肩平台从 x=Wf 延伸到 x=Wf+Bw，z=SL+B（与前滨终点连续）。
  const Nb = 4;
  for (let i = 1; i <= Nb; i++) {
    const s = i / Nb;
    push(Wf + s * Bw, SL + B, 'backshore');
  }

  return {
    xc, z, zones: zones.map((name, i) => ({ name, xc: xc[i], z: z[i] })),
    sea_level_m: SL, Dc, hc, B,
    // FIX-H：显示层横移量，使用剖面坐标约定（向陆为正）。
    shoreline_shift_m: shiftProfile,
    shift_convention: 'profile xc, landward positive = -(mean(xs - xs_initial))',
    xs_shift_seaward_m: shiftSeaward,
    shoreline_shift_by_cell_m: deltaSeaward.slice(),
    shift_reference: 'mean over alongshore cells, geometry only',
    display_scale_x: 1,
    display_scale_z: 1,
    driven_by: 'one_line_geometry', is_hydrodynamic: false
  };
}

// Bruun 型条件性几何响应（仅教学讨论，明确不是真实 SLR 预测）。
export function conditionalBruunGeometry(cfg, deltaSL, L, hStar) {
  const denom = Math.max(1e-9, hStar + cfg.B);
  const R = deltaSL * L / denom; // 经验关系：岸线后退量（正=后退）
  return { retreat_m: R, delta_sea_level_m: deltaSL, closure_depth_m: hStar, berm_m: cfg.B, profile_width_m: L, is_real_slr_prediction: false, note: 'Bruun-type conditional empirical relation; NOT a real sea-level-rise prediction' };
}
