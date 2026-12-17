// Shared non-negative sand-thickness update with explicit clamp accounting (Stage32 FIX-01).
// Volume convention:
//   erodedVolume_m3 / depositedVolume_m3 = volume actually removed / added by the update.
//   clampedVolume_m3 = non-negative amount of REQUESTED erosion that could not be realized
//                      because the remaining thickness reached zero (|delta| - before) * area.
// clampedVolume_m3 is a diagnostic of the non-negativity clamp only. It is NOT boundary
// inflow, NOT boundary outflow, NOT external sand source, and NOT an extra erosion term;
// it is never added to the conservation ledger formula. The ledger residual
// (initial + inflow - outflow - final) reports the actual mass discrepancy caused by clamping.

function finiteNonNeg(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new RangeError(`${name} must be finite and >= 0`);
  return v;
}
function finitePos(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw new RangeError(`${name} must be finite and > 0`);
  return v;
}

export function applyThicknessDelta({ thickness_m, deltaThickness_m, area_m2 }) {
  finiteNonNeg(thickness_m, 'thickness_m');
  if (typeof deltaThickness_m !== 'number' || !Number.isFinite(deltaThickness_m)) {
    throw new RangeError('deltaThickness_m must be finite');
  }
  finitePos(area_m2, 'area_m2');
  const predicted = thickness_m + deltaThickness_m;
  if (deltaThickness_m < 0) {
    if (predicted < 0) {
      const clampedVolume_m3 = (-deltaThickness_m - thickness_m) * area_m2;
      return {
        thickness_m: 0,
        deltaApplied_m: -thickness_m,
        erodedVolume_m3: thickness_m * area_m2,
        depositedVolume_m3: 0,
        clampedVolume_m3: clampedVolume_m3 > 0 ? clampedVolume_m3 : 0,
        clamped: true
      };
    }
    return {
      thickness_m: predicted,
      deltaApplied_m: deltaThickness_m,
      erodedVolume_m3: -deltaThickness_m * area_m2,
      depositedVolume_m3: 0,
      clampedVolume_m3: 0,
      clamped: false
    };
  }
  if (deltaThickness_m > 0) {
    return {
      thickness_m: predicted,
      deltaApplied_m: deltaThickness_m,
      erodedVolume_m3: 0,
      depositedVolume_m3: deltaThickness_m * area_m2,
      clampedVolume_m3: 0,
      clamped: false
    };
  }
  return {
    thickness_m,
    deltaApplied_m: 0,
    erodedVolume_m3: 0,
    depositedVolume_m3: 0,
    clampedVolume_m3: 0,
    clamped: false
  };
}
