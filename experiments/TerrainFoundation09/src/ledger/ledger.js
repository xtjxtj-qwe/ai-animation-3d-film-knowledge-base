// M5 沉积物收支账本：逐步入账、守恒核对、不修改结果掩盖误差。
// FIX-A：每帧账本为独立快照，按该帧 xs 实算 V_final/V_profile_change/V_error/solid/mass，
// 快照不被后续时间步修改；明确 bulk/solid/mass 三口径；lambda 来自配置而非硬编码。

// 运行账本（累积器）。lambda/rho_s 随配置保存，供快照使用。
export function emptyLedger(cfg, xs0) {
  const Dc = cfg.Dc, dy = cfg.grid.dy;
  const V_initial = xs0.reduce((s, x) => s + Dc * dy * x, 0); // bulk 体积代理 [m^3]
  return {
    lambda: cfg.lambda, rho_s: cfg.rho_s, Dc, dy,
    V_initial, V_in_boundary: 0, V_out_boundary: 0, V_source_in: 0, V_sink_out: 0,
    V_erosion: 0, V_deposition: 0,
    steps: 0
  };
}

// 单步入账（累积器）。Q 为面通量（m^3/s），dt 秒；dV 为单元体积变化数组。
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

// 由当前 xs 实算 bulk 体积（禁止复制）。
export function bulkVolume(ledger, xs) {
  return xs.reduce((s, x) => s + ledger.Dc * ledger.dy * x, 0);
}

// FIX-A 核心：生成一个独立、不可被后续步修改的账本快照。
// 所有 V_final/V_profile_change/V_error/solid_final/mass_final 都按传入 xs 重新计算。
export function ledgerSnapshot(ledger, xs) {
  const lambda = ledger.lambda, rho_s = ledger.rho_s;
  const solidFactor = 1 - lambda; // 真值来自配置，不再硬编码 1-0.4
  const V_final = bulkVolume(ledger, xs);
  const V_profile_change = V_final - ledger.V_initial;
  const expected = ledger.V_initial + ledger.V_in_boundary - ledger.V_out_boundary + ledger.V_source_in - ledger.V_sink_out;
  const V_error = V_final - expected;
  return Object.freeze({
    V_initial: ledger.V_initial,
    V_in_boundary: ledger.V_in_boundary,
    V_out_boundary: ledger.V_out_boundary,
    V_source_in: ledger.V_source_in,
    V_sink_out: ledger.V_sink_out,
    V_erosion: ledger.V_erosion,
    V_deposition: ledger.V_deposition,
    V_profile_change,
    V_error,
    V_final,
    // 三口径：bulk 含孔隙；solid 不含孔隙；mass 为固体质量。
    solids: Object.freeze({ initial: solidFactor * ledger.V_initial, final: solidFactor * V_final, factor: solidFactor }),
    mass: Object.freeze({ initial: rho_s * solidFactor * ledger.V_initial, final: rho_s * solidFactor * V_final }),
    steps: ledger.steps
  });
}

// 兼容旧调用：finalizeLedger 把累积器更新到终值（实际终值由 snapshot 计算）。
export function finalizeLedger(ledger, cfg, xsFinal) {
  const snap = ledgerSnapshot(ledger, xsFinal);
  ledger.V_final = snap.V_final;
  ledger.V_profile_change = snap.V_profile_change;
  ledger.V_error = snap.V_error;
  ledger.solid_final = snap.solids.final;
  ledger.mass_final = snap.mass.final;
  return ledger;
}

// 视图：优先用 xs 实算快照；否则用累积器已 finalize 的值（仍用真实 lambda）。
export function ledgerView(ledger, xs) {
  if (xs) return ledgerSnapshot(ledger, xs);
  const solidFactor = 1 - ledger.lambda;
  return {
    V_initial: ledger.V_initial, V_in_boundary: ledger.V_in_boundary, V_out_boundary: ledger.V_out_boundary,
    V_source_in: ledger.V_source_in, V_sink_out: ledger.V_sink_out, V_erosion: ledger.V_erosion, V_deposition: ledger.V_deposition,
    V_profile_change: ledger.V_profile_change ?? 0, V_error: ledger.V_error ?? 0, V_final: ledger.V_final ?? ledger.V_initial,
    solids: { initial: solidFactor * ledger.V_initial, final: ledger.solid_final ?? solidFactor * (ledger.V_final ?? ledger.V_initial), factor: solidFactor },
    mass: { initial: ledger.rho_s * solidFactor * ledger.V_initial, final: ledger.mass_final ?? ledger.rho_s * solidFactor * (ledger.V_final ?? ledger.V_initial) },
    steps: ledger.steps
  };
}

// 相对误差判定：封闭/开放边界守恒容差 1e-9。
export function conservationOK(ledger, tol = 1e-9) {
  const V_final = ledger.V_final ?? bulkVolume(ledger, ledger._xs || []);
  const scale = Math.max(1, Math.abs(ledger.V_initial), Math.abs(V_final));
  const err = ledger.V_error ?? 0;
  return Math.abs(err) / scale < tol;
}
