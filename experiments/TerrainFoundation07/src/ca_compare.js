// Simplified 1D Werner-type sand-slab cellular automaton (CA) used ONLY as a
// structural comparison model against the continuum saturation-relaxation model.
// It is a P0/P1 teaching approximation: no wind speed, no flux units, no calibration.
// Reference family: Werner (1995) Geology 23, 1107-1110; Nishimori & Ouchi (1993) PRL 71, 197.
// Rules implemented here are a reduced 1D subset (no avalanche, no vegetation, no lateral coupling)
// and must not be described as a faithful reproduction of the published models.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Shadow zone in 1D: cell i is shadowed if an upwind cell k has z_k - z_i > (i-k)*dx*tan(theta).
// Works in "work" coordinates where index 0 is upwind and index increases downwind.
export function computeShadowMask(slabs, { dx_m, shadowAngleDeg = 15 }) {
  const n = slabs.length;
  const tanTheta = Math.tan((shadowAngleDeg * Math.PI) / 180);
  const mask = new Array(n).fill(false);
  let reach = -Infinity;
  for (let i = 1; i < n; i++) {
    reach = Math.max(slabs[i - 1], reach) - dx_m * tanTheta;
    mask[i] = reach > slabs[i] + 1e-12;
  }
  return mask;
}

export function slabCentroid1D({ x_m, slabs, slabThickness_m, dx_m }) {
  let m = 0;
  let mx = 0;
  for (let i = 0; i < slabs.length; i++) {
    const w = slabs[i] * slabThickness_m * dx_m;
    m += w;
    mx += w * x_m[i];
  }
  if (m <= 0) return { centroid_m: null, volumePerWidth_m2: 0 };
  return { centroid_m: mx / m, volumePerWidth_m2: m };
}

export function simulateSlabCA({
  n = 80,
  dx_m = 2,
  width_m = 1,
  slabThickness_m = 0.2,
  initialThickness_m = null,
  initialSlabs = null,
  windDirection = 1,
  shadowAngleDeg = 15,
  hopLength_cells = 1,
  maxHops = 12,
  pDepositOnSand = 0.6,
  pDepositOnBare = 0.4,
  iterations = 200,
  seed = 42,
  sampleEvery = 50
} = {}) {
  if (!Number.isInteger(n) || n < 2) throw new RangeError('n must be an integer >= 2');
  if (!(dx_m > 0) || !(width_m > 0)) throw new RangeError('dx_m and width_m must be positive');
  if (!(slabThickness_m > 0)) throw new RangeError('slabThickness_m must be positive');
  if (windDirection !== 1 && windDirection !== -1) throw new RangeError('windDirection must be 1 or -1');
  if (!(shadowAngleDeg > 0 && shadowAngleDeg < 90)) throw new RangeError('shadowAngleDeg must be in (0, 90)');
  if (!(pDepositOnSand >= 0 && pDepositOnSand <= 1) || !(pDepositOnBare >= 0 && pDepositOnBare <= 1)) {
    throw new RangeError('deposition probabilities must lie in [0, 1]');
  }
  if (!Number.isInteger(iterations) || iterations < 1) throw new RangeError('iterations must be an integer >= 1');
  if (!Number.isInteger(hopLength_cells) || hopLength_cells < 1) throw new RangeError('hopLength_cells must be >= 1');
  if (!Number.isInteger(maxHops) || maxHops < 1) throw new RangeError('maxHops must be >= 1');

  let slabs;
  let requestedInput;
  if (initialSlabs !== null) {
    if (!Array.isArray(initialSlabs) || initialSlabs.length !== n) throw new RangeError('initialSlabs must have length n');
    slabs = initialSlabs.map((v) => {
      if (!Number.isInteger(v) || v < 0) throw new RangeError('initialSlabs entries must be non-negative integers');
      return v;
    });
    requestedInput = slabs.map((v) => v * slabThickness_m);
  } else if (initialThickness_m !== null) {
    if (!Array.isArray(initialThickness_m) || initialThickness_m.length !== n) throw new RangeError('initialThickness_m must have length n');
    requestedInput = initialThickness_m.slice();
    slabs = initialThickness_m.map((h) => {
      if (!Number.isFinite(h) || h < 0) throw new RangeError('initialThickness_m entries must be finite and non-negative');
      return Math.max(0, Math.round(h / slabThickness_m));
    });
  } else {
    slabs = new Array(n).fill(0);
    requestedInput = new Array(n).fill(0);
  }
  // FIX-03: actual CA state is the integer slab array. initialThickness_m is derived from it;
  // the raw requested profile is kept separately as requestedInitialThickness_m. The
  // discretization difference is reported in `quantization` and is NOT part of the transport ledger.
  const initialThicknessDiscrete_m = slabs.map((v) => v * slabThickness_m);
  const initialSlabCountForQuantization = slabs.reduce((s, v) => s + v, 0);
  const requestedInitialVolume_m3 = requestedInput.reduce((s, h) => s + h * dx_m * width_m, 0);
  const discretizedInitialVolume_m3 = initialSlabCountForQuantization * slabThickness_m * dx_m * width_m;
  const maxAbsThicknessError_m = requestedInput.reduce(
    (m, h, i) => Math.max(m, Math.abs(h - initialThicknessDiscrete_m[i])),
    0
  );
  const quantization = {
    slabThickness_m,
    requestedInitialThicknessSource: initialSlabs !== null ? 'initialSlabs' : initialThickness_m !== null ? 'initialThickness_m' : 'zero',
    requestedInitialVolume_m3,
    discretizedInitialVolume_m3,
    quantizationErrorVolume_m3: requestedInitialVolume_m3 - discretizedInitialVolume_m3,
    absQuantizationErrorVolume_m3: Math.abs(requestedInitialVolume_m3 - discretizedInitialVolume_m3),
    maxAbsThicknessError_m,
    note: 'Initial-condition discretization difference between requested profile and integer slab state; excluded from slab transport ledger.'
  };
  // Work order: index 0 = upwind. For windDirection=-1 mirror the physical array.
  const toWork = (arr) => (windDirection === 1 ? arr.slice() : arr.slice().reverse());
  const fromWork = (arr) => (windDirection === 1 ? arr.slice() : arr.slice().reverse());
  const work = toWork(slabs);
  const xWork = Array.from({ length: n }, (_, i) => (windDirection === 1 ? i * dx_m : (n - 1 - i) * dx_m));
  const slabVolume_m3 = slabThickness_m * dx_m * width_m;

  const rng = mulberry32(seed);
  let slabErosion = 0;
  let slabDeposition = 0;
  let outflowSlabs = 0;
  const initialSlabCount = work.reduce((s, v) => s + v, 0);
  const initialCentroid = slabCentroid1D({ x_m: xWork, slabs: work, slabThickness_m, dx_m });

  const snapshotNow = (iteration) => {
    const thickWork = work.map((v) => v * slabThickness_m);
    const thickOrig = fromWork(thickWork);
    return {
      iteration,
      slabCount: work.reduce((s, v) => s + v, 0),
      sandThickness_m: thickOrig,
      centroid: slabCentroid1D({ x_m: xWork, slabs: work, slabThickness_m, dx_m })
    };
  };
  const snapshots = [snapshotNow(0)];

  for (let it = 1; it <= iterations; it++) {
    const shadow = computeShadowMask(work, { dx_m, shadowAngleDeg });
    for (let poll = 0; poll < n; poll++) {
      const site = Math.floor(rng() * n);
      if (work[site] <= 0 || shadow[site]) continue;
      work[site] -= 1;
      slabErosion += 1;
      let pos = site;
      let deposited = false;
      for (let h = 0; h < maxHops; h++) {
        pos += hopLength_cells;
        if (pos >= n) {
          outflowSlabs += 1;
          deposited = 'outflow';
          break;
        }
        if (shadow[pos]) {
          work[pos] += 1;
          slabDeposition += 1;
          deposited = 'deposit';
          break;
        }
        const p = work[pos] > 0 ? pDepositOnSand : pDepositOnBare;
        if (rng() < p) {
          work[pos] += 1;
          slabDeposition += 1;
          deposited = 'deposit';
          break;
        }
      }
      if (deposited === false) {
        // maxHops exhausted without crossing boundary: deposit at last in-grid position
        work[pos] += 1;
        slabDeposition += 1;
        deposited = 'deposit';
      }
      // sanity: every moved slab is either deposited in-domain or leaves the domain
      if (slabDeposition + outflowSlabs !== slabErosion) {
        throw new Error('internal CA mass accounting mismatch');
      }
    }
    if (it % sampleEvery === 0 || it === iterations) snapshots.push(snapshotNow(it));
  }

  const finalSlabsWork = work.slice();
  const finalThickness_m = fromWork(finalSlabsWork.map((v) => v * slabThickness_m));
  const finalSlabCount = finalSlabsWork.reduce((s, v) => s + v, 0);
  const finalCentroid = slabCentroid1D({ x_m: xWork, slabs: finalSlabsWork, slabThickness_m, dx_m });
  const initialVolume = initialSlabCount * slabVolume_m3;
  const finalVolume = finalSlabCount * slabVolume_m3;
  const outflowVolume = outflowSlabs * slabVolume_m3;
  return {
    model: '1D_slab_cellular_automaton_teaching_subset',
    truthfulness: 'P0_P1_TEACHING_APPROXIMATION',
    processScope:
      'Structural comparison model only: integer sand slabs, probabilistic hopping, shadow-zone deposition. No wind speed, no flux units, no calibration, no avalanche, no lateral coupling.',
    n,
    dx_m,
    width_m,
    slabThickness_m,
    slabVolume_m3,
    windDirection,
    params: { shadowAngleDeg, hopLength_cells, maxHops, pDepositOnSand, pDepositOnBare, iterations, seed },
    initialSlabs: slabs,
    requestedInitialThickness_m: requestedInput,
    initialThickness_m: initialThicknessDiscrete_m,
    quantization,
    sandThickness_m: finalThickness_m,
    finalSlabs: fromWork(finalSlabsWork),
    snapshots,
    migration: {
      initialCentroid_m: initialCentroid.centroid_m,
      finalCentroid_m: finalCentroid.centroid_m,
      centroidDisplacement_m:
        initialCentroid.centroid_m !== null && finalCentroid.centroid_m !== null
          ? finalCentroid.centroid_m - initialCentroid.centroid_m
          : null
    },
    ledger: {
      initialSlabCount,
      finalSlabCount,
      erosionSlabs: slabErosion,
      depositionSlabs: slabDeposition,
      outflowSlabs,
      initialVolume_m3: initialVolume,
      finalVolume_m3: finalVolume,
      boundaryOutflowVolume_m3: outflowVolume,
      residual_m3: initialVolume - outflowVolume - finalVolume,
      residualSlabs: initialSlabCount - outflowSlabs - finalSlabCount
    }
  };
}
