// Stage32 1D aeolian dune migration teaching model (finite sand supply, conservative ledger).
// Empirical/semi-empirical process model, truthfulness P2_EMPIRICAL_PROCESS; not a physics-validated dune simulator.
import {
  frictionVelocityFromWindSpeed,
  thresholdFrictionVelocity,
  bagnoldMassFlux,
  relaxSaturatedFlux,
  duneMigrationSpeedEstimate,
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

export function sandCentroid1D({ x_m, thickness_m, dx_m }) {
  if (!Array.isArray(x_m) || !Array.isArray(thickness_m) || x_m.length !== thickness_m.length) {
    throw new RangeError('x_m and thickness_m must have equal length');
  }
  finitePos(dx_m, 'dx_m');
  let sum = 0;
  let wx = 0;
  for (let i = 0; i < x_m.length; i++) {
    const h = thickness_m[i];
    if (h === null || h === undefined) continue;
    if (!Number.isFinite(h) || h < 0) throw new RangeError('thickness must be finite non-negative');
    sum += h * dx_m;
    wx += h * dx_m * x_m[i];
  }
  return sum > 0 ? { centroid_m: wx / sum, volumePerWidth_m2: sum, totalThicknessArea_m2: sum } : null;
}

export function makeDuneProfile({
  n = 80,
  dx_m = 2,
  height_m = 4,
  halfWidth_m = 12,
  center_m = null,
  shape = 'gaussian',
  baselineThickness_m = 0,
  xOrigin_m = 0
} = {}) {
  if (!Number.isInteger(n) || n < 3) throw new RangeError('n must be an integer >= 3');
  finitePos(dx_m, 'dx_m');
  finitePos(height_m, 'height_m');
  finitePos(halfWidth_m, 'halfWidth_m');
  finiteNonNeg(baselineThickness_m, 'baselineThickness_m');
  if (!['gaussian', 'asymmetric'].includes(shape)) throw new RangeError('shape must be gaussian|asymmetric');
  const x_m = Array.from({ length: n }, (_, i) => xOrigin_m + i * dx_m);
  const c = center_m === null ? xOrigin_m + (n - 1) * dx_m / 2 : center_m;
  const thickness_m = new Array(n);
  for (let i = 0; i < n; i++) {
    const s = x_m[i] - c;
    let h;
    if (shape === 'gaussian') {
      h = height_m * Math.exp(-0.5 * Math.pow(s / halfWidth_m, 2));
    } else {
      // Gentle upwind side (s<0), steeper lee side (s>0); +s is the +1 wind direction.
      const w = s < 0 ? 2 * halfWidth_m : 0.6 * halfWidth_m;
      h = height_m * Math.exp(-0.5 * Math.pow(s / w, 2));
    }
    thickness_m[i] = baselineThickness_m + h;
  }
  return { x_m, thickness_m, dx_m, n };
}

/**
 * Simulate 1D bed evolution:
 *   dq/ds = (q_sat - q)/L_s
 *   rho_bulk * dz/dt = -dq/ds  (conservative finite-volume update)
 * Sand thickness above an immobile substrate is the state variable; erosion cannot exceed available thickness.
 */
export function simulateDune1D({
  sandThickness_m,
  substrate_m = 0,
  dx_m = 2,
  width_m = 1,
  xOrigin_m = 0,
  windDirection = 1,
  windSpeed_m_s = null,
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
  dt_s = 1,
  steps = 100,
  upstreamInflow_kg_m_s = 0,
  slopeWindFeedbackBeta = 0.5,
  sampleEvery = 10,
  enforceStability = true,
  cfl = 0.25
} = {}) {
  if (!Array.isArray(sandThickness_m) || sandThickness_m.length < 3) {
    throw new RangeError('sandThickness_m must be an array with length >= 3');
  }
  const n = sandThickness_m.length;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(sandThickness_m[i]) || sandThickness_m[i] < 0) {
      throw new RangeError(`sandThickness_m[${i}] must be finite and non-negative`);
    }
  }
  finitePos(dx_m, 'dx_m');
  finitePos(width_m, 'width_m');
  finiteNonNeg(xOrigin_m, 'xOrigin_m');
  if (windDirection !== 1 && windDirection !== -1) throw new RangeError('windDirection must be +1 or -1');
  finiteNegOrPosCheck(saturationLength_m);
  finitePos(dt_s, 'dt_s');
  if (!Number.isInteger(steps) || steps < 1) throw new RangeError('steps must be positive integer');
  if (!Number.isInteger(sampleEvery) || sampleEvery < 1) throw new RangeError('sampleEvery must be positive integer');
  finiteNonNeg(upstreamInflow_kg_m_s, 'upstreamInflow_kg_m_s');
  finiteNonNeg(slopeWindFeedbackBeta, 'slopeWindFeedbackBeta');
  finiteNonNeg(cfl, 'cfl');
  if (cfl <= 0) throw new RangeError('cfl must be > 0');
  finitePos(grainDiameter_m, 'grainDiameter_m');
  finitePos(bulkDensity_kg_m3, 'bulkDensity_kg_m3');

  let substrateArr;
  if (typeof substrate_m === 'number') {
    if (!Number.isFinite(substrate_m)) throw new RangeError('substrate_m must be finite');
    substrateArr = new Array(n).fill(substrate_m);
  } else if (Array.isArray(substrate_m) && substrate_m.length === n && substrate_m.every(Number.isFinite)) {
    substrateArr = substrate_m.slice();
  } else {
    throw new RangeError('substrate_m must be finite number or finite array of equal length');
  }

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

  // Wind-aligned work order: index 0 is upwind. For windDirection=-1 the +s axis is reversed.
  const toWork = (arr) => (windDirection === 1 ? arr.slice() : arr.slice().reverse());
  const fromWork = (arr) => (windDirection === 1 ? arr.slice() : arr.slice().reverse());
  const thick = toWork(sandThickness_m);
  const dx = dx_m;
  const area = dx * width_m;
  const initialVolume = thick.reduce((s, h) => s + h * area, 0);
  const hRef = Math.max(...thick);
  const qvSat = qSat / bulkDensity_kg_m3; // m2/s (uniform-wind base)
  // Conservative stability bound: slope feedback factor is clamped to [0.1, 3].
  const qSatBound = slopeWindFeedbackBeta > 0
    ? bagnoldMassFlux({
        frictionVelocity_m_s: 3 * uStar,
        thresholdFrictionVelocity_m_s: uStarThreshold,
        C_B,
        airDensity_kg_m3
      })
    : qSat;
  // TASK-STAGE32-FIX-02: scientific scope of the reference step heuristic.
  // h_ref is the GLOBAL maximum sand thickness. It does support a uniform reference
  // step bound relative to the thickest cell, but it does NOT bound the single-step
  // turnover of thinner control volumes: for any cell with h_i < h_ref the nominal
  // ratio dt*q_bound/(rho*dx*h_i) exceeds cfl. The finite sand supply truncation
  // (sourceExhaustedEvents) is what prevents negative thickness and clamp events;
  // that is a mass-conservation safeguard, not a local stability proof.
  const qvBound = qSatBound / bulkDensity_kg_m3;
  const zeroThicknessCellCount = thick.reduce((c, h) => c + (h === 0 ? 1 : 0), 0);
  const positiveThickness = thick.filter((h) => h > 0);
  const minPositiveThickness_m = positiveThickness.length > 0 ? Math.min(...positiveThickness) : null;
  let maxNominalTurnoverRatio_initial = 0;
  let cellsExceedingCflTurnover_initial = 0;
  const cellsEverExceedingCflTurnover = new Set();
  if (qvBound > 0) {
    for (let i = 0; i < n; i++) {
      const h = thick[i];
      if (!(h > 0)) continue;
      const ratio = (dt_s * qvBound) / (dx * h);
      if (ratio > maxNominalTurnoverRatio_initial) maxNominalTurnoverRatio_initial = ratio;
      if (ratio > cfl) {
        cellsExceedingCflTurnover_initial++;
        cellsEverExceedingCflTurnover.add(i);
      }
    }
  }
  let maxNominalTurnoverRatio = maxNominalTurnoverRatio_initial;
  const dtMax_s = qSatBound > 0 && hRef > 0 ? (cfl * dx * hRef) / (qSatBound / bulkDensity_kg_m3) : Infinity;
  if (enforceStability && Number.isFinite(dtMax_s) && dt_s > dtMax_s + 1e-12) {
    throw new RangeError(`dt_s=${dt_s} exceeds teaching reference step heuristic dtMax_s=${dtMax_s.toFixed(6)} (cfl=${cfl}; global-max-thickness heuristic, not a local turnover guarantee); reduce dt_s`);
  }

  const xWork = Array.from(
    { length: n },
    (_, i) => (windDirection === 1 ? xOrigin_m + i * dx : xOrigin_m + (n - 1 - i) * dx)
  );
  const snapshotNow = (step, time_s) => {
    const thicknessOrig = fromWork(thick);
    return {
      step,
      time_s,
      sandThickness_m: thicknessOrig,
      bedElevation_m: thicknessOrig.map((h, i) => substrateArr[i] + h),
      centroid: sandCentroid1D({ x_m: xWork, thickness_m: thick, dx_m: dx })
    };
  };

  const snapshots = [snapshotNow(0, 0)];
  const initialCentroid = snapshots[0].centroid?.centroid_m ?? null;
  const initialPeakIndex = thick.indexOf(Math.max(...thick));
  let erosionVolume = 0;
  let depositionVolume = 0;
  let inflowVolume = 0;
  let outflowVolume = 0;
  let sourceExhaustedEvents = 0;
  let clampedVolume = 0;
  let clampedEvents = 0;
  let qBoundaryOutFinal = 0;
  let lastQ = new Array(n).fill(0);
  const stepLedgers = [];
  const substrateWork = toWork(substrateArr);
  const slopeFactorOf = (slope) => Math.min(3, Math.max(0.1, 1 + slopeWindFeedbackBeta * slope));
  let localQSatMeanLast = qSat;

  for (let step = 1; step <= steps; step++) {
    // Local wind-topography feedback: windward speed-up, lee slowdown (empirical teaching closure).
    const zWork = thick.map((h, i) => substrateWork[i] + h);
    const qSatArr = new Array(n);
    let sumQ = 0;
    for (let i = 0; i < n; i++) {
      const slope = i === 0
        ? (zWork[1] - zWork[0]) / dx
        : i === n - 1
          ? (zWork[n - 1] - zWork[n - 2]) / dx
          : (zWork[i + 1] - zWork[i - 1]) / (2 * dx);
      const factor = slopeFactorOf(slope);
      const localU = uStar * factor;
      const qLocal = bagnoldMassFlux({
        frictionVelocity_m_s: localU,
        thresholdFrictionVelocity_m_s: uStarThreshold,
        C_B,
        airDensity_kg_m3
      });
      qSatArr[i] = qLocal;
      sumQ += qLocal;
    }
    localQSatMeanLast = sumQ / n;
    // Diagnostic: nominal single-step turnover ratio of every positive-thickness cell
    // against the conservative flux bound. This is expected to exceed cfl for cells
    // thinner than h_ref; the run relies on finite-supply truncation, not on this heuristic.
    if (qvBound > 0) {
      for (let i = 0; i < n; i++) {
        if (!(thick[i] > 0)) continue;
        const ratio = (dt_s * qvBound) / (dx * thick[i]);
        if (ratio > maxNominalTurnoverRatio) maxNominalTurnoverRatio = ratio;
        if (ratio > cfl) cellsEverExceedingCflTurnover.add(i);
      }
    }
    const stepVolBefore = thick.reduce((s, h) => s + h * area, 0);
    let stepErosion = 0;
    let stepDeposition = 0;
    let stepClamped = 0;

    const qFace = new Array(n + 1).fill(0);
    qFace[0] = upstreamInflow_kg_m_s;
    for (let i = 0; i < n; i++) {
      const qIn = qFace[i];
      const qRelaxed = relaxSaturatedFlux({
        qIn_kg_m_s: qIn,
        qSat_kg_m_s: qSatArr[i],
        distance_m: dx,
        saturationLength_m
      });
      let qOut = qRelaxed;
      if (qRelaxed > qIn) {
        const maxErosionRate_kg_s = (thick[i] * bulkDensity_kg_m3 * area) / dt_s;
        const demand = qRelaxed - qIn;
        if (demand > maxErosionRate_kg_s) {
          qOut = qIn + maxErosionRate_kg_s;
          sourceExhaustedEvents++;
        }
      }
      qFace[i + 1] = qOut;
      const dz = (dt_s * (qIn - qOut)) / (bulkDensity_kg_m3 * dx);
      if (dz !== 0) {
        const upd = applyThicknessDelta({ thickness_m: thick[i], deltaThickness_m: dz, area_m2: area });
        thick[i] = upd.thickness_m;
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
    }
    const stepInflowVol = (dt_s * qFace[0] * width_m) / bulkDensity_kg_m3;
    const stepOutflowVol = (dt_s * qFace[n] * width_m) / bulkDensity_kg_m3;
    inflowVolume += stepInflowVol;
    outflowVolume += stepOutflowVol;
    qBoundaryOutFinal = qFace[n];
    lastQ = qFace.slice();
    const stepVolAfter = thick.reduce((s, h) => s + h * area, 0);
    stepLedgers.push({
      step,
      time_s: step * dt_s,
      initialVolume_m3: stepVolBefore,
      finalVolume_m3: stepVolAfter,
      boundaryInflowVolume_m3: stepInflowVol,
      boundaryOutflowVolume_m3: stepOutflowVol,
      erosionVolume_m3: stepErosion,
      depositionVolume_m3: stepDeposition,
      clampedVolume_m3: stepClamped,
      residual_m3: stepVolBefore + stepInflowVol - stepOutflowVol - stepVolAfter
    });
    if (step % sampleEvery === 0 || step === steps) {
      snapshots.push(snapshotNow(step, step * dt_s));
    }
  }

  const thicknessOrig = fromWork(thick);
  const finalCentroid = sandCentroid1D({ x_m: xWork, thickness_m: thick, dx_m: dx })?.centroid_m ?? null;
  const finalPeakIndex = thick.indexOf(Math.max(...thick));
  const finalVolume = thick.reduce((s, h) => s + h * area, 0);
  const totalTime = steps * dt_s;
  const residual = initialVolume + inflowVolume - outflowVolume - finalVolume;

  return {
    x_m: Array.from({ length: n }, (_, i) => xOrigin_m + i * dx_m),
    dx_m,
    width_m,
    windDirection,
    initialThickness_m: sandThickness_m.slice(),
    sandThickness_m: thicknessOrig,
    substrate_m: substrateArr,
    bedElevation_m: thicknessOrig.map((h, i) => substrateArr[i] + h),
    snapshots,
    transport: {
      frictionVelocity_m_s: uStar,
      thresholdFrictionVelocity_m_s: uStarThreshold,
      thresholdExceeded: uStar > uStarThreshold,
      qSat_kg_m_s: qSat,
      qSatLocalMeanLast_kg_m_s: localQSatMeanLast,
      volumeFluxSat_m2_s: qvSat,
      slopeWindFeedbackBeta,
      saturationLength_m,
      windSpeed_m_s: windSpeed_m_s,
      uStarRelation: frictionVelocity_m_s !== null ? 'frictionVelocity_input' : 'log_law_from_wind_speed',
      qBoundaryOutFinal_kg_m_s: qBoundaryOutFinal,
      finalFaceFlux_kg_m_s: fromWork(lastQ)
    },
    migration: {
      initialCentroid_m: initialCentroid,
      finalCentroid_m: finalCentroid,
      centroidDisplacement_m: initialCentroid !== null && finalCentroid !== null ? finalCentroid - initialCentroid : null,
      centroidVelocity_m_s: initialCentroid !== null && finalCentroid !== null && totalTime > 0
        ? (finalCentroid - initialCentroid) / totalTime
        : null,
      peakIndexInitial: initialPeakIndex,
      peakIndexFinal: finalPeakIndex,
      peakDisplacement_m: windDirection * (finalPeakIndex - initialPeakIndex) * dx,
      estimateSpeed_m_s: hRef > 0 ? duneMigrationSpeedEstimate({ qSat_kg_m_s: qSat, bulkDensity_kg_m3, duneHeight_m: hRef }) : 0
    },
    ledger: {
      initialVolume_m3: initialVolume,
      finalVolume_m3: finalVolume,
      boundaryInflowVolume_m3: inflowVolume,
      boundaryOutflowVolume_m3: outflowVolume,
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
      dtMaxBasis: 'teaching_reference_step_heuristic_global_max_thickness',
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
      timeIntegration: 'explicit_euler_steady_saturation_relaxation_per_step'
    },
    params: {
      grainDiameter_m,
      grainDensity_kg_m3,
      airDensity_kg_m3,
      thresholdA,
      C_B,
      bulkDensity_kg_m3,
      upstreamInflow_kg_m_s,
      slopeWindFeedbackBeta
    },
    truthfulness: 'P2_EMPIRICAL_PROCESS',
    processScope: '1D teaching dune migration with finite sand supply; not a full dune-field or engineering prediction'
  };
}

function finiteNegOrPosCheck(v) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new RangeError('saturationLength_m must be finite and >= 0');
}
