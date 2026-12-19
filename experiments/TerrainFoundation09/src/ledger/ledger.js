// M5 沉积物收支账本：逐步入账、守恒核对、不修改结果掩盖误差。
export function emptyLedger(cfg, xs0) {
  const Dc = cfg.Dc, dy = cfg.grid.dy;
  const V_initial = xs0.reduce((s, x) => s + Dc * dy * x, 0); // 泥沙体积代理 [m^3]
  return {
    V_initial, V_in_boundary: 0, V_out_boundary: 0, V_source_in: 0, V_sink_out: 0,
    V_erosion: 0, V_deposition: 0, V_profile_change: 0, V_error: 0, V_final: V_initial,
    solid_initial: (1 - cfg.lambda) * V_initial, mass_initial: cfg.rho_s * (1 - cfg.lambda) * V_initial,
    steps: 0
  };
}

// 单步入账。Q 为面通量（m^3/s），dt 秒；dV 为单元体积变化数组；qSource 为源强。
export function recordStep(ledger, cfg, stepResult, dt) {
  const dy = cfg.grid.dy;
  const bf = stepResult.boundaryFlux;
  // 左端面 Q0>0 表示沿 +y 流入域，Q0<0 表示流出域；
  // 右端面 Qn>0 表示沿 +y 流出域，Qn<0 表示从右侧流入域。
  const inVol = (Math.max(bf.in_left, 0) + Math.max(-bf.out_right, 0)) * dt;
  const outVol = (Math.max(-bf.in_left, 0) + Math.max(bf.out_right, 0)) * dt;
  const src = stepResult.qSource * dy * cfg.grid.n * dt;
  ledger.V_in_boundary += inVol;
  ledger.V_out_boundary += outVol;
  if (src >= 0) ledger.V_source_in += src; else ledger.V_sink_out += -src;
  let ero = 0, dep = 0;
  for (const v of stepResult.dV) { if (v < 0) ero += -v; else dep += v; }
  ledger.V_erosion += ero; ledger.V_deposition += dep;
  ledger.steps += 1;
  return ledger;
}

// 用当前 xs 实算最终体积与误差（禁止复制）。
export function finalizeLedger(ledger, cfg, xsFinal) {
  const V_final = xsFinal.reduce((s, x) => s + cfg.Dc * cfg.grid.dy * x, 0);
  ledger.V_final = V_final;
  ledger.V_profile_change = V_final - ledger.V_initial;
  const expected = ledger.V_initial + ledger.V_in_boundary - ledger.V_out_boundary + ledger.V_source_in - ledger.V_sink_out;
  ledger.V_error = V_final - expected;
  ledger.solid_final = (1 - cfg.lambda) * V_final;
  ledger.mass_final = cfg.rho_s * (1 - cfg.lambda) * V_final;
  return ledger;
}

export function ledgerView(ledger) {
  const keys = ['V_initial', 'V_in_boundary', 'V_out_boundary', 'V_source_in', 'V_sink_out', 'V_erosion', 'V_deposition', 'V_profile_change', 'V_error', 'V_final'];
  const out = {}; for (const k of keys) out[k] = ledger[k];
  out.solids = { initial: ledger.solid_initial, final: ledger.solid_final, factor: (1 - 0.4) };
  out.mass = { initial: ledger.mass_initial, final: ledger.mass_final };
  return out;
}

// 相对误差判定：封闭/开放边界守恒容差 1e-9。
export function conservationOK(ledger, tol = 1e-9) {
  const scale = Math.max(1, Math.abs(ledger.V_initial), Math.abs(ledger.V_final));
  return Math.abs(ledger.V_error) / scale < tol;
}
