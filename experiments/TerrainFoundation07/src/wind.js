// Stage32 wind, threshold, Bagnold-type flux, saturation length and direction helpers.
// Truthfulness: empirical / semi-empirical process model (P2 for transport closures).
export const KAPPA = 0.4;
export const GRAVITY = 9.81;
export const DEFAULT_AIR_DENSITY = 1.225; // kg/m3
export const DEFAULT_GRAIN_DENSITY = 2650; // kg/m3 quartz sand
export const DEFAULT_BULK_DENSITY = 1600; // kg/m3 dry bulk sand (teaching value, not calibrated)
export const DEFAULT_WIND_REFERENCE_HEIGHT = 10; // m
export const DEFAULT_ROUGHNESS_LENGTH = 0.001; // m (bare sand teaching value)
export const DEFAULT_THRESHOLD_A = 0.1; // Bagnold empirical coefficient
export const DEFAULT_BAGNOLD_CB = 1.5; // empirical, not universal

function finitePositive(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw new RangeError(`${name} must be finite and > 0`);
  return v;
}
function finiteNonNegative(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new RangeError(`${name} must be finite and >= 0`);
  return v;
}

export function frictionVelocityFromShearStress(shearStress_Pa, airDensity_kg_m3 = DEFAULT_AIR_DENSITY) {
  finiteNonNegative(shearStress_Pa, 'shearStress_Pa');
  finitePositive(airDensity_kg_m3, 'airDensity_kg_m3');
  return Math.sqrt(shearStress_Pa / airDensity_kg_m3);
}

export function shearStressFromFrictionVelocity(frictionVelocity_m_s, airDensity_kg_m3 = DEFAULT_AIR_DENSITY) {
  finiteNonNegative(frictionVelocity_m_s, 'frictionVelocity_m_s');
  finitePositive(airDensity_kg_m3, 'airDensity_kg_m3');
  return airDensity_kg_m3 * frictionVelocity_m_s * frictionVelocity_m_s;
}

/** Neutral logarithmic wind profile: U(z) = (u_star/kappa) ln((z-d)/z0). */
export function windSpeedAtHeight({
  frictionVelocity_m_s,
  height_m = DEFAULT_WIND_REFERENCE_HEIGHT,
  roughnessLength_m = DEFAULT_ROUGHNESS_LENGTH,
  displacementHeight_m = 0,
  kappa = KAPPA
}) {
  finiteNonNegative(frictionVelocity_m_s, 'frictionVelocity_m_s');
  finitePositive(height_m, 'height_m');
  finitePositive(roughnessLength_m, 'roughnessLength_m');
  finiteNonNegative(displacementHeight_m, 'displacementHeight_m');
  finitePositive(kappa, 'kappa');
  const arg = (height_m - displacementHeight_m) / roughnessLength_m;
  if (arg <= 1) throw new RangeError('height_m - displacementHeight_m must exceed roughnessLength_m');
  return (frictionVelocity_m_s / kappa) * Math.log(arg);
}

export function frictionVelocityFromWindSpeed({
  windSpeed_m_s,
  referenceHeight_m = DEFAULT_WIND_REFERENCE_HEIGHT,
  roughnessLength_m = DEFAULT_ROUGHNESS_LENGTH,
  displacementHeight_m = 0,
  kappa = KAPPA
}) {
  finiteNonNegative(windSpeed_m_s, 'windSpeed_m_s');
  finitePositive(referenceHeight_m, 'referenceHeight_m');
  finitePositive(roughnessLength_m, 'roughnessLength_m');
  finiteNonNegative(displacementHeight_m, 'displacementHeight_m');
  finitePositive(kappa, 'kappa');
  const arg = (referenceHeight_m - displacementHeight_m) / roughnessLength_m;
  if (arg <= 1) throw new RangeError('referenceHeight_m - displacementHeight_m must exceed roughnessLength_m');
  return (kappa * windSpeed_m_s) / Math.log(arg);
}

/** Bagnold (1941/1937) threshold: u*t = A * sqrt((rho_s - rho_a) g d / rho_a). */
export function thresholdFrictionVelocity({
  grainDiameter_m,
  grainDensity_kg_m3 = DEFAULT_GRAIN_DENSITY,
  airDensity_kg_m3 = DEFAULT_AIR_DENSITY,
  A = DEFAULT_THRESHOLD_A,
  g = GRAVITY
}) {
  finitePositive(grainDiameter_m, 'grainDiameter_m');
  finitePositive(grainDensity_kg_m3, 'grainDensity_kg_m3');
  finitePositive(airDensity_kg_m3, 'airDensity_kg_m3');
  finitePositive(A, 'A');
  finitePositive(g, 'g');
  if (grainDensity_kg_m3 <= airDensity_kg_m3) throw new RangeError('grainDensity_kg_m3 must exceed airDensity_kg_m3');
  return A * Math.sqrt(((grainDensity_kg_m3 - airDensity_kg_m3) * g * grainDiameter_m) / airDensity_kg_m3);
}

/**
 * Stage28 / Bagnold-type saturated mass flux:
 *   q_sat = C_B * (rho_a / g) * u_*^3  for u_* > u_*t, else 0  [kg m^-1 s^-1].
 * Hard threshold gate is kept explicit; the discontinuity at u_* = u_*t is a documented model limitation.
 */
export function bagnoldMassFlux({
  frictionVelocity_m_s,
  thresholdFrictionVelocity_m_s,
  C_B = DEFAULT_BAGNOLD_CB,
  airDensity_kg_m3 = DEFAULT_AIR_DENSITY,
  g = GRAVITY
}) {
  finiteNonNegative(frictionVelocity_m_s, 'frictionVelocity_m_s');
  finitePositive(thresholdFrictionVelocity_m_s, 'thresholdFrictionVelocity_m_s');
  finitePositive(C_B, 'C_B');
  finitePositive(airDensity_kg_m3, 'airDensity_kg_m3');
  finitePositive(g, 'g');
  if (frictionVelocity_m_s <= thresholdFrictionVelocity_m_s) return 0;
  return (C_B * airDensity_kg_m3 / g) * Math.pow(frictionVelocity_m_s, 3);
}

/** Convert mass flux q [kg m^-1 s^-1] to bulk volume flux q/rho_bulk [m^2 s^-1]. */
export function volumeFluxFromMassFlux(massFlux_kg_m_s, bulkDensity_kg_m3 = DEFAULT_BULK_DENSITY) {
  finiteNonNegative(massFlux_kg_m_s, 'massFlux_kg_m_s');
  finitePositive(bulkDensity_kg_m3, 'bulkDensity_kg_m3');
  return massFlux_kg_m_s / bulkDensity_kg_m3;
}

/** AeoLiS-style equilibrium mass per unit area c_sat = q_sat / U_z [kg m^-2]. */
export function equilibriumConcentration(massFlux_kg_m_s, windSpeed_m_s) {
  finiteNonNegative(massFlux_kg_m_s, 'massFlux_kg_m_s');
  finitePositive(windSpeed_m_s, 'windSpeed_m_s');
  return massFlux_kg_m_s / windSpeed_m_s;
}

/**
 * Steady 1D saturation relaxation along wind:
 *   dq/ds = (q_sat - q)/L_s  =>  q_out = q_sat + (q_in - q_sat) exp(-ds/L_s).
 * L_s = 0 is treated as instantaneous saturation (limit).
 */
export function relaxSaturatedFlux({ qIn_kg_m_s, qSat_kg_m_s, distance_m, saturationLength_m }) {
  finiteNonNegative(qIn_kg_m_s, 'qIn_kg_m_s');
  finiteNonNegative(qSat_kg_m_s, 'qSat_kg_m_s');
  finitePositive(distance_m, 'distance_m');
  finiteNonNegative(saturationLength_m, 'saturationLength_m');
  if (saturationLength_m === 0) return qSat_kg_m_s;
  return qSat_kg_m_s + (qIn_kg_m_s - qSat_kg_m_s) * Math.exp(-distance_m / saturationLength_m);
}

/** Analytic q(s) = q_sat (1 - exp(-s/L_s)) for q(0)=0 and constant q_sat. */
export function saturationProfile({ qSat_kg_m_s, saturationLength_m, distance_m }) {
  finiteNonNegative(qSat_kg_m_s, 'qSat_kg_m_s');
  finiteNonNegative(saturationLength_m, 'saturationLength_m');
  finiteNonNegative(distance_m, 'distance_m');
  if (saturationLength_m === 0) return distance_m > 0 ? qSat_kg_m_s : 0;
  return qSat_kg_m_s * (1 - Math.exp(-distance_m / saturationLength_m));
}

/**
 * Convert meteorological wind ("from" direction, degrees clockwise from north)
 * to unit vector toward which sand is transported in local east/north coordinates.
 * x = east, y = north.
 */
export function windVectorFromMeteorological(fromDeg) {
  if (typeof fromDeg !== 'number' || !Number.isFinite(fromDeg)) throw new RangeError('fromDeg must be finite');
  const towardDeg = ((fromDeg + 180) % 360 + 360) % 360;
  const rad = (towardDeg * Math.PI) / 180;
  return {
    fromDeg: ((fromDeg % 360) + 360) % 360,
    towardDeg,
    x: Math.sin(rad),
    y: Math.cos(rad)
  };
}

export function directionVectorFromDegreesToward(towardDeg) {
  if (typeof towardDeg !== 'number' || !Number.isFinite(towardDeg)) throw new RangeError('towardDeg must be finite');
  const rad = (towardDeg * Math.PI) / 180;
  return { towardDeg: ((towardDeg % 360) + 360) % 360, x: Math.sin(rad), y: Math.cos(rad) };
}

/** Stage28 simplified transverse dune migration estimate c_d = q_sat/(rho_bulk H_d) [m/s]. */
export function duneMigrationSpeedEstimate({ qSat_kg_m_s, bulkDensity_kg_m3 = DEFAULT_BULK_DENSITY, duneHeight_m }) {
  finiteNonNegative(qSat_kg_m_s, 'qSat_kg_m_s');
  finitePositive(bulkDensity_kg_m3, 'bulkDensity_kg_m3');
  finitePositive(duneHeight_m, 'duneHeight_m');
  return qSat_kg_m_s / (bulkDensity_kg_m3 * duneHeight_m);
}
