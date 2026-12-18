// 冰体积账本 [m^3]：dV/dt = ∫smb dA - ∮q·n dl - ∫basal_melt dA
// 夹零（负冰厚 -> 0）会向系统“补入”体积；该量作为显式诊断单列，不隐藏、
// 不被当作物理源项。守恒残差 = V_end - (V_init + 各项 + 夹零诊断)。

export function createIceLedger(initialVolume, unitWidth = 1) {
  return {
    ice_volume_initial_m3: initialVolume,
    surface_accumulation_m3: 0,   // >0
    surface_ablation_m3: 0,       // <=0（负值）
    basal_melt_m3: 0,             // >=0（作为减项）
    boundary_inflow_m3: 0,        // >=0
    boundary_outflow_m3: 0,       // >=0
    clamp_volume_added_m3: 0,     // >=0，诊断：夹零补入的体积
    clamp_events: 0,
    ice_volume_final_m3: initialVolume,
    ice_residual_m3: 0,
    _unitWidth: unitWidth,
    _steps: 0
  };
}

// 单步累加。qFace[j] 为面 j 的 +x 方向通量（m^2 s^-1），j=0 左边界、j=n 右边界。
export function accumulateIce(L, opts) {
  const { dA, dt, smb, basalMelt, qFace, volumeAfterClamp, clampAdded } = opts;
  const n = smb.length;
  let acc = 0, abl = 0, bm = 0;
  for (let i = 0; i < n; i++) {
    const v = smb[i] * dA * dt;
    if (v > 0) acc += v; else if (v < 0) abl += v;
    bm += basalMelt[i] * dA * dt;
  }
  L.surface_accumulation_m3 += acc;
  L.surface_ablation_m3 += abl;
  L.basal_melt_m3 += bm;
  const ql = qFace[0] * dt * L._unitWidth;
  const qr = qFace[n] * dt * L._unitWidth;
  if (ql > 0) L.boundary_inflow_m3 += ql; else L.boundary_outflow_m3 += -ql;
  if (qr < 0) L.boundary_inflow_m3 += -qr; else L.boundary_outflow_m3 += qr;
  if (clampAdded > 0) { L.clamp_volume_added_m3 += clampAdded; L.clamp_events++; }
  L.ice_volume_final_m3 = volumeAfterClamp;
  L._steps++;
  return L;
}

export function finalizeIce(L) {
  const expected = L.ice_volume_initial_m3
    + L.surface_accumulation_m3 + L.surface_ablation_m3
    - L.basal_melt_m3 + L.boundary_inflow_m3 - L.boundary_outflow_m3
    + L.clamp_volume_added_m3;
  L.ice_residual_m3 = L.ice_volume_final_m3 - expected;
  return L;
}

export function volumeOf(H, cellArea) {
  let v = 0;
  for (const h of H) v += Math.max(0, h) * cellArea;
  return v;
}
