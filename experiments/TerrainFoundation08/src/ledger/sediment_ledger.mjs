// 碎屑/沉积概念账本（P2，非真实沉积动力学）：
// produced = Δtransit + deposited + exported；来源只有侵蚀或明确外部输入。

export function createSedimentLedger() {
  return {
    debris_produced_m3: 0,
    debris_external_input_m3: 0,
    debris_in_transit_m3: 0,
    deposit_ground_m3: 0,
    deposit_lateral_m3: 0,
    deposit_terminal_m3: 0,
    deposit_outwash_m3: 0,
    deposit_export_m3: 0,
    sediment_residual_m3: 0,
    _steps: 0
  };
}

// 单步：producedThisStep 来自侵蚀体积*debris_fraction（非负）。
// 转移比例与权重来自 config.sediment。约束：沉积/输出不得超过可用存量。
export function transferSediment(L, producedThisStep, cfg) {
  if (!(producedThisStep >= 0)) throw new Error('碎屑产生量必须 >=0');
  const external = 0; // 本轮无外部输入；字段保留供扩展
  L.debris_produced_m3 += producedThisStep;
  L.debris_external_input_m3 += external;
  let transit = L.debris_in_transit_m3 + producedThisStep + external;
  const available = transit;
  const transferFrac = cfg.transit_transfer_fraction;
  const exportFrac = cfg.export_fraction;
  if (!(transferFrac >= 0 && transferFrac <= 1)) throw new Error('transit_transfer_fraction 越界');
  if (!(exportFrac >= 0 && exportFrac <= 1)) throw new Error('export_fraction 越界');
  let moved = available * transferFrac;
  let exported = available * exportFrac;
  if (moved + exported > available + 1e-9) {
    const scale = available / (moved + exported);
    moved *= scale; exported *= scale;
  }
  const w = cfg.weights;
  const wsum = Object.values(w).reduce((a, b) => a + b, 0);
  const deposits = {
    ground: moved * w.ground / wsum,
    lateral: moved * w.lateral / wsum,
    terminal: moved * w.terminal / wsum,
    outwash: moved * w.outwash / wsum
  };
  transit = transit - moved - exported;
  if (transit < -1e-9) throw new Error('碎屑存量变负（凭空沉积）');
  transit = Math.max(0, transit);
  L.debris_in_transit_m3 = transit;
  L.deposit_ground_m3 += deposits.ground;
  L.deposit_lateral_m3 += deposits.lateral;
  L.deposit_terminal_m3 += deposits.terminal;
  L.deposit_outwash_m3 += deposits.outwash;
  L.deposit_export_m3 += exported;
  L._steps++;
  return L;
}

export function finalizeSediment(L) {
  const deposited = L.deposit_ground_m3 + L.deposit_lateral_m3 + L.deposit_terminal_m3 + L.deposit_outwash_m3;
  const sources = L.debris_produced_m3 + L.debris_external_input_m3;
  L.sediment_residual_m3 = sources - (L.debris_in_transit_m3 + deposited + L.deposit_export_m3);
  return L;
}

export function createErosionLedger() {
  return {
    erosion_volume_m3: 0,
    erosion_by_abrasion_m3: 0,
    erosion_by_plucking_m3: 0,
    bed_elevation_change_m: 0,
    _steps: 0
  };
}
