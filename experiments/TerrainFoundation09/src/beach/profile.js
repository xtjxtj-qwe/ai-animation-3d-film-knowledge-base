// M4 简化海滩剖面：受一线模型驱动的几何表达层（非水动力学）。
// xc: 横岸坐标，水线 0、向海为负、向陆为正；z: 高程。

export function buildProfile(cfg, xs, t) {
  const { Dc, hc, B, sea_level_m: SL } = cfg;
  // 几何分区：后滨(陆侧) 0..+BwHeight、前滨/滩面 -Wf..0、水下剖面 -Wc..-Wf。
  const Wf = Math.max(1, hc * 3);       // 滩面水平宽（教学值）
  const Wc = Math.max(Wf + 1, hc * 20); // 闭合剖面水平宽（教学值）
  const Bw = Math.max(1, B * 10);       // 后滨/滩肩水平宽（教学值）
  const xc = [], z = [], zones = [];
  const push = (xx, zz, zone) => { xc.push(xx); z.push(zz); zones.push(zone); };
  // 水下剖面（闭合水深 -> 水线）
  const Nsea = 8;
  for (let i = 0; i <= Nsea; i++) {
    const s = i / Nsea;         // 0..1
    const xx = -Wc + s * (Wc - Wf);
    const zz = SL - hc * Math.pow(1 - s, 1.5); // 由 -hc 抬升到 0(相对 SL)
    push(xx, zz, 'subwater');
  }
  // 前滨滩面（-Wf -> 0），线性到水线；加了 xs 位移
  const Nf = 4;
  for (let i = 1; i <= Nf; i++) {
    const s = i / Nf;
    const xx = -Wf + s * Wf;
    const zz = SL + 0 * s; // 滩面近水线，几何简化为近水平到水线
    push(xx, zz, 'foreshore');
  }
  // 后滨（0 -> +Bw），抬升至滩肩 B
  const Nb = 4;
  for (let i = 1; i <= Nb; i++) {
    const s = i / Nb;
    push(s * Bw, SL + B * s, 'backshore');
  }
  return {
    xc, z, zones: zones.map((name, i) => ({ name, xc: xc[i], z: z[i] })),
    sea_level_m: SL, Dc, hc, B,
    // 岸线位移 xs 作为整体横移量：以xs作为显示层平移量（几何表达，不参与物理反馈）。
    shoreline_shift_m: xs,
    driven_by: 'one_line_geometry', is_hydrodynamic: false
  };
}

// Bruun 型条件性几何响应（仅教学讨论，明确不是真实 SLR 预测）。
export function conditionalBruunGeometry(cfg, deltaSL, L, hStar) {
  const denom = Math.max(1e-9, hStar + cfg.B);
  const R = deltaSL * L / denom; // 经验关系：岸线后退量（正=后退）
  return { retreat_m: R, delta_sea_level_m: deltaSL, closure_depth_m: hStar, berm_m: cfg.B, profile_width_m: L, is_real_slr_prediction: false, note: 'Bruun-type conditional empirical relation; NOT a real sea-level-rise prediction' };
}
