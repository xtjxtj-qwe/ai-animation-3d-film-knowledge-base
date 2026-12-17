// Stage32 2D aeolian sand transport teaching model on terrain-erosion-grid-v1.
// Directional upwind finite-volume Exner update with saturation relaxation and finite sand supply.
// Empirical/semi-empirical process model, truthfulness P2_EMPIRICAL_PROCESS.
import {
  validateWindGrid,
  validMask,
  controlSpans32,
  getSampleAreaWeights,
  isNoData32
} from './grid32.js';
import {
  frictionVelocityFromWindSpeed,
  thresholdFrictionVelocity,
  bagnoldMassFlux,
  relaxSaturatedFlux,
  windVectorFromMeteorological,
  DEFAULT_AIR_DENSITY,
  DEFAULT_GRAIN_DENSITY,
  DEFAULT_BULK_DENSITY,
  DEFAULT_WIND_REFERENCE_HEIGHT,
  DEFAULT_ROUGHNESS_LENGTH,
  DEFAULT_THRESHOLD_A,
  DEFAULT_BAGNOLD_CB
} from './wind.js';
import { applyThicknessDelta } from './thickness_update.js';

function finiteNonNeg(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new RangeError(`${name} must be finite and >= 0`);
  return v;
}
function finitePos(v, name) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw new RangeError(`${name} must be finite and > 0`);
  return v;
}

export function resolveWindEntry({
  fromDeg,
  frictionVelocity_m_s = null,
  windSpeed_m_s = null,
  referenceHeight_m = DEFAULT_WIND_REFERENCE_HEIGHT,
  roughnessLength_m = DEFAULT_ROUGHNESS_LENGTH,
  grainDiameter_m = 0.00025,
  grainDensity_kg_m3 = DEFAULT_GRAIN_DENSITY,
  airDensity_kg_m3 = DEFAULT_AIR_DENSITY,
  thresholdA = DEFAULT_THRESHOLD_A,
  C_B = DEFAULT_BAGNOLD_CB
}) {
  const vec = windVectorFromMeteorological(fromDeg);
  const uStar = frictionVelocity_m_s !== null
    ? finiteNonNeg(frictionVelocity_m_s, 'frictionVelocity_m_s')
    : frictionVelocityFromWindSpeed({
        windSpeed_m_s: finiteNonNeg(windSpeed_m_s, 'windSpeed_m_s or frictionVelocity_m_s'),
        referenceHeight_m,
        roughnessLength_m
      });
  const uStarThreshold = thresholdFrictionVelocity({
    grainDiameter_m,
    grainDensity_kg_m3,
    airDensity_kg_m3,
    A: thresholdA
  });
  const qSat = bagnoldMassFlux({
    frictionVelocity_m_s: uStar,
    thresholdFrictionVelocity_m_s: uStarThreshold,
    C_B,
    airDensity_kg_m3
  });
  return {
    ...vec,
    windSpeed_m_s,
    frictionVelocity_m_s: uStar,
    thresholdFrictionVelocity_m_s: uStarThreshold,
    qSat_kg_m_s: qSat,
    thresholdExceeded: uStar > uStarThreshold
  };
}

function expandWindSchedule({ steps, baseWind, windSequence }) {
  if (!windSequence) return new Array(steps).fill(baseWind);
  if (!Array.isArray(windSequence) || windSequence.length === 0) {
    throw new RangeError('windSequence must be a non-empty array when provided');
  }
  const expanded = [];
  for (const entry of windSequence) {
    if (typeof entry !== 'object' || entry === null) throw new RangeError('windSequence entries must be objects');
    const count = entry.steps === undefined ? 1 : entry.steps;
    if (!Number.isInteger(count) || count < 1) throw new RangeError('windSequence entry steps must be positive integer');
    for (let s = 0; s < count; s++) expanded.push(entry);
  }
  while (expanded.length < steps) expanded.push(expanded[expanded.length - 1]);
  return expanded.slice(0, steps);
}

export function centroid2D({ grid, thickness_m, mask }) {
  const weights = getSampleAreaWeights(grid);
  let volume = 0;
  let sx = 0;
  let sy = 0;
  for (let k = 0; k < thickness_m.length; k++) {
    if (mask && !mask[k]) continue;
    const h = thickness_m[k];
    if (h === null || h === undefined) continue;
    const i = k % grid.width;
    const j = Math.floor(k / grid.width);
    const x = grid.xOrigin_m + i * grid.dx_m;
    const y = grid.yOrigin_m + j * grid.dy_m;
    const v = h * weights[k];
    volume += v;
    sx += v * x;
    sy += v * y;
  }
  if (volume <= 0) return { centroidX_m: null, centroidY_m: null, volume_m3: 0 };
  return { centroidX_m: sx / volume, centroidY_m: sy / volume, volume_m3: volume };
}

export function simulateDune2D({
  grid,
  sandThickness_m,
  windFromDeg = 270,
  windSequence = null,
  windSpeed_m_s = 10,
  referenceHeight_m = DEFAULT_WIND_REFERENCE_HEIGHT,
  roughnessLength_m = DEFAULT_ROUGHNESS_LENGTH,
  frictionVelocity_m_s = null,
  grainDiameter_m = 0.00025,
  grainDensity_kg_m3 = DEFAULT_GRAIN_DENSITY,
  airDensity_kg_m3 = DEFAULT_AIR_DENSITY,
  thresholdA = DEFAULT_THRESHOLD_A,
  C_B = DEFAULT_BAGNOLD_CB,
  bulkDensity_kg_m3 = DEFAULT_BULK_DENSITY,
  saturationLength_m = 10,
  slopeWindFeedbackBeta = 0.5,
  dt_s = 1,
  steps = 50,
  sampleEvery = 10,
  enforceStability = true,
  cfl = 0.25,
  recordFluxEverySnapshot = true
} = {}) {
  validateWindGrid(grid);
  const mask = validMask(grid, sandThickness_m);
  finiteNonNeg(saturationLength_m, 'saturationLength_m');
  finiteNonNeg(slopeWindFeedbackBeta, 'slopeWindFeedbackBeta');
  finitePos(dt_s, 'dt_s');
  if (!Number.isInteger(steps) || steps < 1) throw new RangeError('steps must be positive integer');
  if (!Number.isInteger(sampleEvery) || sampleEvery < 1) throw new RangeError('sampleEvery must be positive integer');
  finitePos(bulkDensity_kg_m3, 'bulkDensity_kg_m3');
  finitePos(grainDiameter_m, 'grainDiameter_m');
  finiteNonNeg(cfl, 'cfl');
  if (cfl <= 0) throw new RangeError('cfl must be > 0');

  const W = grid.width;
  const H = grid.height;
  const n = W * H;
  const weights = getSampleAreaWeights(grid);
  const areas = weights.map((w, k) => (mask[k] ? w : 0));
  const spans = new Array(n).fill(null);
  for (let k = 0; k < n; k++) if (mask[k]) spans[k] = controlSpans32(grid, k);

  const substrate = new Array(n).fill(null);
  const thickness = new Array(n).fill(null);
  const initialThickness = new Array(n).fill(null);
  for (let k = 0; k < n; k++) {
    if (!mask[k]) continue;
    thickness[k] = sandThickness_m[k];
    initialThickness[k] = sandThickness_m[k];
    substrate[k] = grid.elevation[k] - thickness[k];
  }
  const validIndices = [];
  for (let k = 0; k < n; k++) if (mask[k]) validIndices.push(k);
  if (validIndices.length === 0) throw new RangeError('grid has no valid (non-NoData) cells');

  const baseWind = resolveWindEntry({
    fromDeg: windFromDeg,
    frictionVelocity_m_s,
    windSpeed_m_s,
    referenceHeight_m,
    roughnessLength_m,
    grainDiameter_m,
    grainDensity_kg_m3,
    airDensity_kg_m3,
    thresholdA,
    C_B
  });
  const rawSchedule = expandWindSchedule({ steps, baseWind, windSequence });
  const schedule = rawSchedule.map((entry) => {
    if (entry === baseWind) return baseWind;
    return resolveWindEntry({
      fromDeg: entry.fromDeg,
      frictionVelocity_m_s: entry.frictionVelocity_m_s ?? (entry.windSpeed_m_s !== undefined ? null : frictionVelocity_m_s),
      windSpeed_m_s: entry.windSpeed_m_s ?? (entry.frictionVelocity_m_s !== undefined ? null : windSpeed_m_s),
      referenceHeight_m: entry.referenceHeight_m ?? referenceHeight_m,
      roughnessLength_m: entry.roughnessLength_m ?? roughnessLength_m,
      grainDiameter_m,
      grainDensity_kg_m3,
      airDensity_kg_m3,
      thresholdA,
      C_B
    });
  });

  const initialVolume = validIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
  const initialCentroid = centroid2D({ grid, thickness_m: initialThickness, mask });
  const hRef = Math.max(...validIndices.map((k) => thickness[k]));

  // FIX-02: step reference heuristic uses the ACTUAL effective transport distance
  // ds = A / W_eff, with W_eff = |cx| * Ly + |cy| * Lx, for every wind state in the
  // schedule and the minimum over all valid control volumes (cell_centered, grid_nodes,
  // nonuniform dx/dy and NoData all handled through the control-volume spans/areas).
  // The flux upper bound keeps the slope-feedback factor clamp of 3.
  //
  // TASK-STAGE32-FIX-02: h_ref is the GLOBAL maximum sand thickness. This expression is
  // a teaching reference step heuristic, NOT a stability proof and NOT a guarantee that
  // every control volume's single-step sand turnover stays below cfl: any cell with
  // h_k < h_ref has nominal ratio dt*q_bound/(rho*ds*h_k) > cfl. Negative thickness is
  // prevented by the finite-supply truncation (sourceExhaustedEvents), which is a mass
  // safeguard rather than a stability guarantee.
  let minSpan = Infinity;
  for (const k of validIndices) {
    const sp = spans[k];
    minSpan = Math.min(minSpan, sp.xSpan_m, sp.ySpan_m);
  }
  const windKeyOf = (w) => `${w.fromDeg}|${w.towardDeg}|${w.x}|${w.y}|${w.frictionVelocity_m_s}|${w.qSat_kg_m_s}`;
  const uniqueWindStates = [];
  {
    const seen = new Set();
    for (const w of schedule) {
      const key = windKeyOf(w);
      if (seen.has(key)) continue;
      seen.add(key);
      uniqueWindStates.push(w);
    }
  }
  const qvBoundByWind = new Map();
  const stabilityByWind = uniqueWindStates.map((w) => {
    const acx = Math.abs(w.x);
    const acy = Math.abs(w.y);
    let minDs = Infinity;
    let limitingCellIndex = -1;
    for (const k of validIndices) {
      const sp = spans[k];
      const wEff = acx * sp.ySpan_m + acy * sp.xSpan_m;
      if (!(wEff > 0)) continue;
      const ds = sp.controlArea_m2 / wEff;
      if (ds < minDs) {
        minDs = ds;
        limitingCellIndex = k;
      }
    }
    const qSatBoundWind = slopeWindFeedbackBeta > 0
      ? bagnoldMassFlux({
          frictionVelocity_m_s: 3 * w.frictionVelocity_m_s,
          thresholdFrictionVelocity_m_s: baseWind.thresholdFrictionVelocity_m_s,
          C_B,
          airDensity_kg_m3
        })
      : w.qSat_kg_m_s;
    const qvBoundWind = qSatBoundWind / bulkDensity_kg_m3;
    qvBoundByWind.set(windKeyOf(w), qvBoundWind);
    const dtMaxWind = qvBoundWind > 0 && hRef > 0 && Number.isFinite(minDs)
      ? (cfl * minDs * hRef) / qvBoundWind
      : Infinity;
    return {
      fromDeg: w.fromDeg,
      towardDeg: w.towardDeg,
      frictionVelocity_m_s: w.frictionVelocity_m_s,
      minEffectiveTransportDistance_m: Number.isFinite(minDs) ? minDs : null,
      limitingCellIndex,
      qSatBound_kg_m_s: qSatBoundWind,
      dtMax_s: Number.isFinite(dtMaxWind) ? dtMaxWind : null
    };
  });
  const maxBaseUStar = Math.max(...schedule.map((w) => w.frictionVelocity_m_s));
  const qSatBound = slopeWindFeedbackBeta > 0
    ? bagnoldMassFlux({
        frictionVelocity_m_s: 3 * maxBaseUStar,
        thresholdFrictionVelocity_m_s: baseWind.thresholdFrictionVelocity_m_s,
        C_B,
        airDensity_kg_m3
      })
    : Math.max(...schedule.map((w) => w.qSat_kg_m_s));
  const qvBound = qSatBound / bulkDensity_kg_m3;
  const dtMaxAll = stabilityByWind.map((s) => s.dtMax_s ?? Infinity);
  const dtMax_s = dtMaxAll.length > 0 ? Math.min(...dtMaxAll) : Infinity;
  const minEffectiveTransportDistance_m = stabilityByWind.reduce(
    (m, s) => (s.minEffectiveTransportDistance_m !== null ? Math.min(m, s.minEffectiveTransportDistance_m) : m),
    Infinity
  );
  if (enforceStability && Number.isFinite(dtMax_s) && dt_s > dtMax_s + 1e-12) {
    throw new RangeError(`dt_s=${dt_s} exceeds teaching reference step heuristic dtMax_s=${dtMax_s.toFixed(6)} (cfl=${cfl}; global-max-thickness heuristic, not a local turnover guarantee); reduce dt_s`);
  }

  // TASK-STAGE32-FIX-02 diagnostics: nominal single-step sand turnover ratio per valid
  // control volume, using the conservative flux bound and the actual ds_k(w). Cells
  // thinner than h_ref (or zero-thickness cells) are expected to exceed cfl; they are
  // protected by finite-supply truncation, not by the reference step heuristic.
  const zeroThicknessCellCount = validIndices.reduce((c, k) => c + (thickness[k] === 0 ? 1 : 0), 0);
  const positiveThickness = validIndices.map((k) => thickness[k]).filter((h) => h > 0);
  const minPositiveThickness_m = positiveThickness.length > 0 ? Math.min(...positiveThickness) : null;
  let maxNominalTurnoverRatio_initial = 0;
  let cellsExceedingCflTurnover_initial = 0;
  const cellsEverExceedingCflTurnover = new Set();
  for (const w of uniqueWindStates) {
    const qvBoundWind = qvBoundByWind.get(windKeyOf(w)) ?? 0;
    if (!(qvBoundWind > 0)) continue;
    const acx = Math.abs(w.x);
    const acy = Math.abs(w.y);
    for (const k of validIndices) {
      const h = thickness[k];
      if (!(h > 0)) continue;
      const sp = spans[k];
      const ds = sp.controlArea_m2 / (acx * sp.ySpan_m + acy * sp.xSpan_m);
      const ratio = (dt_s * qvBoundWind) / (ds * h);
      if (ratio > maxNominalTurnoverRatio_initial) maxNominalTurnoverRatio_initial = ratio;
      if (ratio > cfl) cellsEverExceedingCflTurnover.add(k);
    }
  }
  cellsExceedingCflTurnover_initial = cellsEverExceedingCflTurnover.size;
  let maxNominalTurnoverRatio = maxNominalTurnoverRatio_initial;

  const outputThickness = () => {
    const out = new Array(n).fill(null);
    for (const k of validIndices) out[k] = thickness[k];
    return out;
  };
  const outputElevation = () => {
    const out = new Array(n).fill(null);
    for (const k of validIndices) out[k] = substrate[k] + thickness[k];
    return out;
  };

  const snapshots = [];
  const pushSnapshot = (step, time_s, wind, fluxMag) => {
    const th = outputThickness();
    const el = outputElevation();
    const snap = {
      step,
      time_s,
      windFromDeg: wind ? wind.fromDeg : baseWind.fromDeg,
      windTowardDeg: wind ? wind.towardDeg : baseWind.towardDeg,
      sandThickness_m: th,
      bedElevation_m: el,
      centroid: centroid2D({ grid, thickness_m: th, mask })
    };
    if (recordFluxEverySnapshot && fluxMag) snap.fluxMagnitude_kg_m_s = fluxMag;
    snapshots.push(snap);
  };

  let erosionVolume = 0;
  let depositionVolume = 0;
  let boundaryOutflowVolume = 0;
  let sourceExhaustedEvents = 0;
  let clampedVolume = 0;
  let clampedEvents = 0;
  const initialFlux = new Array(n).fill(0);
  pushSnapshot(0, 0, schedule[0], initialFlux);
  let lastFluxMag = initialFlux;
  let localQSatMeanLast = 0;
  const stepLedgers = [];

  const faceXIndex = (j, i) => j * (W - 1) + i; // face between (i,j) and (i+1,j)
  const faceYIndex = (j, i) => j * W + i; // face between (i,j) and (i,j+1)

  for (let step = 0; step < steps; step++) {
    const wind = schedule[step];
    const qSatBase = wind.qSat_kg_m_s;
    const cx = wind.x;
    const cy = wind.y;
    const acx = Math.abs(cx);
    const acy = Math.abs(cy);
    // Diagnostic: nominal turnover ratio for this step's wind against the step-start thickness.
    {
      const qvBoundStep = qvBoundByWind.get(windKeyOf(wind)) ?? 0;
      if (qvBoundStep > 0) {
        for (const k of validIndices) {
          const h = thickness[k];
          if (!(h > 0)) continue;
          const sp = spans[k];
          const ds = sp.controlArea_m2 / (acx * sp.ySpan_m + acy * sp.xSpan_m);
          const ratio = (dt_s * qvBoundStep) / (ds * h);
          if (ratio > maxNominalTurnoverRatio) maxNominalTurnoverRatio = ratio;
          if (ratio > cfl) cellsEverExceedingCflTurnover.add(k);
        }
      }
    }

    // Local wind-topography feedback along wind: speed-up on windward slope, slowdown on lee slope.
    const zNow = new Array(n).fill(null);
    for (const k of validIndices) zNow[k] = substrate[k] + thickness[k];
    const qSatCell = new Array(n).fill(0);
    let sumQ = 0;
    for (const k of validIndices) {
      const i = k % W;
      const j = Math.floor(k / W);
      let gx = 0;
      let gy = 0;
      const left = i > 0 && mask[k - 1];
      const right = i < W - 1 && mask[k + 1];
      if (left && right) gx = (zNow[k + 1] - zNow[k - 1]) / (2 * grid.dx_m);
      else if (right) gx = (zNow[k + 1] - zNow[k]) / grid.dx_m;
      else if (left) gx = (zNow[k] - zNow[k - 1]) / grid.dx_m;
      const south = j > 0 && mask[k - W];
      const north = j < H - 1 && mask[k + W];
      if (south && north) gy = (zNow[k + W] - zNow[k - W]) / (2 * grid.dy_m);
      else if (north) gy = (zNow[k + W] - zNow[k]) / grid.dy_m;
      else if (south) gy = (zNow[k] - zNow[k - W]) / grid.dy_m;
      const slopeAlong = gx * cx + gy * cy;
      const factor = Math.min(3, Math.max(0.1, 1 + slopeWindFeedbackBeta * slopeAlong));
      const localU = wind.frictionVelocity_m_s * factor;
      qSatCell[k] = bagnoldMassFlux({
        frictionVelocity_m_s: localU,
        thresholdFrictionVelocity_m_s: wind.thresholdFrictionVelocity_m_s,
        C_B,
        airDensity_kg_m3
      });
      sumQ += qSatCell[k];
    }
    localQSatMeanLast = sumQ / validIndices.length;
    const stepVolBefore = validIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
    let stepErosion = 0;
    let stepDeposition = 0;
    let stepClamped = 0;
    const Qx = new Array(H * (W - 1)).fill(0);
    const Qy = new Array((H - 1) * W).fill(0);
    const fluxMag = new Array(n).fill(0);
    let boundaryOutRate = 0;

    const order = validIndices.slice().sort((a, b) => {
      const ia = a % W;
      const ja = Math.floor(a / W);
      const ib = b % W;
      const jb = Math.floor(b / W);
      const pa = ia * grid.dx_m * cx + ja * grid.dy_m * cy;
      const pb = ib * grid.dx_m * cx + jb * grid.dy_m * cy;
      return pa - pb || a - b;
    });

    for (const k of order) {
      const i = k % W;
      const j = Math.floor(k / W);
      const sp = spans[k];
      const Lx = sp.xSpan_m;
      const Ly = sp.ySpan_m;
      const A = areas[k];
      const W_eff = acx * Ly + acy * Lx;
      if (W_eff <= 0) throw new Error('zero effective transport width');

      let inX = 0;
      if (cx > 0) {
        if (i > 0 && mask[k - 1]) inX = Qx[faceXIndex(j, i - 1)];
      } else if (cx < 0) {
        if (i < W - 1 && mask[k + 1]) inX = -Qx[faceXIndex(j, i)];
      }
      let inY = 0;
      if (cy > 0) {
        if (j > 0 && mask[k - W]) inY = Qy[faceYIndex(j - 1, i)];
      } else if (cy < 0) {
        if (j < H - 1 && mask[k + W]) inY = -Qy[faceYIndex(j, i)];
      }
      if (inX < -1e-12 || inY < -1e-12) throw new Error('negative incoming face flux (incorrect upwind traversal)');
      inX = Math.max(0, inX);
      inY = Math.max(0, inY);
      const inRate = inX + inY;
      const qInScalar = inRate / W_eff;
      const ds = A / W_eff;
      const qTarget = relaxSaturatedFlux({
        qIn_kg_m_s: qInScalar,
        qSat_kg_m_s: qSatCell[k],
        distance_m: ds,
        saturationLength_m
      });
      const outTargetRate = qTarget * W_eff;
      let outRate = outTargetRate;
      if (outTargetRate > inRate) {
        const demand = outTargetRate - inRate;
        const maxErodeRate = (thickness[k] * bulkDensity_kg_m3 * A) / dt_s;
        if (demand > maxErodeRate) {
          outRate = inRate + maxErodeRate;
          sourceExhaustedEvents++;
        }
      }
      const dV = (dt_s * (inRate - outRate)) / bulkDensity_kg_m3;
      const dThick = dV / A;
      if (dThick !== 0) {
        const upd = applyThicknessDelta({ thickness_m: thickness[k], deltaThickness_m: dThick, area_m2: A });
        thickness[k] = upd.thickness_m;
        if (upd.erodedVolume_m3 > 0) {
          erosionVolume += upd.erodedVolume_m3;
          stepErosion += upd.erodedVolume_m3;
        }
        if (upd.depositedVolume_m3 > 0) {
          depositionVolume += upd.depositedVolume_m3;
          stepDeposition += upd.depositedVolume_m3;
        }
        if (upd.clamped) {
          // Non-negative clamp diagnostic only; never folded into inflow/outflow/erosion/ledger.
          clampedVolume += upd.clampedVolume_m3;
          stepClamped += upd.clampedVolume_m3;
          clampedEvents++;
        }
      }
      fluxMag[k] = outRate / W_eff;

      const fracX = (acx * Ly) / W_eff;
      const fracY = (acy * Lx) / W_eff;
      const outX = outRate * fracX;
      const outY = outRate * fracY;

      if (outX > 0) {
        if (cx > 0) {
          if (i < W - 1 && mask[k + 1]) Qx[faceXIndex(j, i)] = outX;
          else boundaryOutRate += outX;
        } else {
          if (i > 0 && mask[k - 1]) Qx[faceXIndex(j, i - 1)] = -outX;
          else boundaryOutRate += outX;
        }
      }
      if (outY > 0) {
        if (cy > 0) {
          if (j < H - 1 && mask[k + W]) Qy[faceYIndex(j, i)] = outY;
          else boundaryOutRate += outY;
        } else {
          if (j > 0 && mask[k - W]) Qy[faceYIndex(j - 1, i)] = -outY;
          else boundaryOutRate += outY;
        }
      }
    }

    const stepOutflowVol = (dt_s * boundaryOutRate) / bulkDensity_kg_m3;
    boundaryOutflowVolume += stepOutflowVol;
    const stepVolAfter = validIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
    stepLedgers.push({
      step: step + 1,
      time_s: (step + 1) * dt_s,
      windFromDeg: wind.fromDeg,
      initialVolume_m3: stepVolBefore,
      finalVolume_m3: stepVolAfter,
      boundaryInflowVolume_m3: 0,
      boundaryOutflowVolume_m3: stepOutflowVol,
      externalSourceInputVolume_m3: 0,
      erosionVolume_m3: stepErosion,
      depositionVolume_m3: stepDeposition,
      clampedVolume_m3: stepClamped,
      residual_m3: stepVolBefore - stepOutflowVol - stepVolAfter
    });
    lastFluxMag = fluxMag;
    if ((step + 1) % sampleEvery === 0 || step + 1 === steps) {
      pushSnapshot(step + 1, (step + 1) * dt_s, wind, fluxMag);
    }
  }

  const finalThickness = outputThickness();
  const finalElevation = outputElevation();
  const finalVolume = validIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
  const finalCentroid = centroid2D({ grid, thickness_m: finalThickness, mask });
  const residual = initialVolume - boundaryOutflowVolume - finalVolume;
  const totalTime = steps * dt_s;
  const displacementX = initialCentroid.centroidX_m !== null && finalCentroid.centroidX_m !== null
    ? finalCentroid.centroidX_m - initialCentroid.centroidX_m
    : null;
  const displacementY = initialCentroid.centroidY_m !== null && finalCentroid.centroidY_m !== null
    ? finalCentroid.centroidY_m - initialCentroid.centroidY_m
    : null;

  return {
    grid: {
      schema: grid.schema,
      id: grid.id,
      width: W,
      height: H,
      dx_m: grid.dx_m,
      dy_m: grid.dy_m,
      rowOrder: grid.rowOrder,
      samplingLayout: grid.samplingLayout,
      xOrigin_m: grid.xOrigin_m,
      yOrigin_m: grid.yOrigin_m,
      horizontalCrs: grid.horizontalCrs,
      verticalDatum: grid.verticalDatum
    },
    initialThickness_m: initialThickness,
    sandThickness_m: finalThickness,
    substrate_m: substrate,
    bedElevation_m: finalElevation,
    snapshots,
    finalFlux: {
      fluxMagnitude_kg_m_s: lastFluxMag,
      windFromDegLastStep: schedule[schedule.length - 1].fromDeg,
      windTowardDegLastStep: schedule[schedule.length - 1].towardDeg
    },
    wind: {
      base: baseWind,
      uniqueWinds: Array.from(new Map(schedule.map((w) => [w.fromDeg + '|' + w.frictionVelocity_m_s.toFixed(12), w])).values())
    },
    transport: {
      qSat_kg_m_s: baseWind.qSat_kg_m_s,
      qSatLocalMeanLast_kg_m_s: localQSatMeanLast,
      frictionVelocity_m_s: baseWind.frictionVelocity_m_s,
      thresholdFrictionVelocity_m_s: baseWind.thresholdFrictionVelocity_m_s,
      saturationLength_m,
      slopeWindFeedbackBeta,
      qSatBound_kg_m_s: qSatBound,
      thresholdExceededAny: schedule.some((w) => w.thresholdExceeded)
    },
    migration: {
      initialCentroid: initialCentroid,
      finalCentroid: finalCentroid,
      centroidDisplacementX_m: displacementX,
      centroidDisplacementY_m: displacementY,
      centroidVelocityX_m_s: displacementX !== null && totalTime > 0 ? displacementX / totalTime : null,
      centroidVelocityY_m_s: displacementY !== null && totalTime > 0 ? displacementY / totalTime : null
    },
    ledger: {
      initialVolume_m3: initialVolume,
      finalVolume_m3: finalVolume,
      boundaryInflowVolume_m3: 0,
      boundaryOutflowVolume_m3: boundaryOutflowVolume,
      externalSourceInputVolume_m3: 0,
      erosionVolume_m3: erosionVolume,
      depositionVolume_m3: depositionVolume,
      clampedVolume_m3: clampedVolume,
      clampedEvents,
      residual_m3: residual,
      balanceError_m3: residual,
      sourceExhaustedEvents
    },
    stepLedgers,
    numerical: {
      dt_s,
      steps,
      totalTime_s: totalTime,
      dtMax_s: Number.isFinite(dtMax_s) ? dtMax_s : null,
      cfl,
      enforceStability,
      dtMaxBasis: 'teaching_reference_step_heuristic_effective_transport_distance_global_max_thickness',
      dtMaxGuarantee: 'none_reference_heuristic_only',
      providesLocalTurnoverGuarantee: false,
      sourceSupplyTruncationPreventsNegativeThickness: true,
      hRef_m: hRef,
      minPositiveThickness_m,
      zeroThicknessCellCount,
      maxNominalTurnoverRatio_initial,
      cellsExceedingCflTurnover_initial,
      maxNominalTurnoverRatio,
      cellsEverExceedingCflTurnover: cellsEverExceedingCflTurnover.size,
      minEffectiveTransportDistance_m: Number.isFinite(minEffectiveTransportDistance_m) ? minEffectiveTransportDistance_m : null,
      minSpan_m: minSpan,
      dtMaxByWind: stabilityByWind,
      scheme: 'directional_upwind_finite_volume_Exner_steady_relaxation'
    },
    params: {
      grainDiameter_m,
      grainDensity_kg_m3,
      airDensity_kg_m3,
      thresholdA,
      C_B,
      bulkDensity_kg_m3,
      saturationLength_m,
      slopeWindFeedbackBeta
    },
    truthfulness: 'P2_EMPIRICAL_PROCESS',
    processScope: '2D local directional saturation-relaxation teaching model; no full wind-field feedback or dune-field prediction'
  };
}
