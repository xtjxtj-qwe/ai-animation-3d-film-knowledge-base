// Generate Stage32 1D/2D experiment evidence and the single-source 3D visualization payload.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGrid, getSampleAreaWeights } from '../src/grid32.js';
import { simulateDune1D, makeDuneProfile } from '../src/exner1d.js';
import { simulateDune2D, centroid2D } from '../src/exner2d.js';
import { simulateSlabCA } from '../src/ca_compare.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sha256 = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');

function summarizeStepLedgers(stepLedgers) {
  let maxAbsResidual_m3 = 0;
  let sumOut = 0;
  let sumIn = 0;
  let sumEro = 0;
  let sumDep = 0;
  let sumClamped = 0;
  for (const s of stepLedgers) {
    maxAbsResidual_m3 = Math.max(maxAbsResidual_m3, Math.abs(s.residual_m3));
    sumOut += s.boundaryOutflowVolume_m3;
    sumIn += s.boundaryInflowVolume_m3;
    sumEro += s.erosionVolume_m3;
    sumDep += s.depositionVolume_m3;
    sumClamped += s.clampedVolume_m3 ?? 0;
  }
  return {
    stepCount: stepLedgers.length,
    maxAbsResidual_m3,
    sumBoundaryOutflowVolume_m3: sumOut,
    sumBoundaryInflowVolume_m3: sumIn,
    sumErosionVolume_m3: sumEro,
    sumDepositionVolume_m3: sumDep,
    sumClampedVolume_m3: sumClamped
  };
}

function slim1D(r) {
  return {
    x_m: r.x_m,
    dx_m: r.dx_m,
    windDirection: r.windDirection,
    transport: r.transport,
    migration: r.migration,
    ledger: r.ledger,
    stepLedgerSummary: summarizeStepLedgers(r.stepLedgers),
    numerical: r.numerical,
    params: r.params,
    snapshots: r.snapshots,
    finalThickness_m: r.sandThickness_m,
    truthfulness: r.truthfulness
  };
}

function slim2D(r) {
  return {
    grid: r.grid,
    wind: { base: r.wind.base, uniqueWinds: r.wind.uniqueWinds },
    transport: r.transport,
    migration: r.migration,
    ledger: r.ledger,
    stepLedgerSummary: summarizeStepLedgers(r.stepLedgers),
    numerical: r.numerical,
    params: r.params,
    snapshotCount: r.snapshots.length,
    truthfulness: r.truthfulness
  };
}

// ---------- 1D experiments ----------
const p = makeDuneProfile({ n: 60, dx_m: 2, height_m: 4, halfWidth_m: 10 });
const base1D = {
  sandThickness_m: p.thickness_m,
  dx_m: 2,
  saturationLength_m: 8,
  frictionVelocity_m_s: 0.45,
  dt_s: 500,
  steps: 400,
  sampleEvery: 100
};
const runs1D = {
  baseline: simulateDune1D(base1D),
  subthreshold: simulateDune1D({ ...base1D, frictionVelocity_m_s: 0.2, steps: 100 }),
  high_wind: simulateDune1D({ ...base1D, frictionVelocity_m_s: 0.5 }),
  short_saturation: simulateDune1D({ ...base1D, saturationLength_m: 3 }),
  long_saturation: simulateDune1D({ ...base1D, saturationLength_m: 40 }),
  reverse_wind: simulateDune1D({ ...base1D, windDirection: -1 }),
  asymmetric_dune: simulateDune1D({ ...base1D, sandThickness_m: makeDuneProfile({ n: 60, dx_m: 2, height_m: 4, halfWidth_m: 10, shape: 'asymmetric' }).thickness_m }),
  finite_supply: simulateDune1D({
    sandThickness_m: new Array(100).fill(0.05), dx_m: 2, saturationLength_m: 5,
    frictionVelocity_m_s: 0.5, dt_s: 500, steps: 120, slopeWindFeedbackBeta: 0, sampleEvery: 60
  }),
  abundant_supply: simulateDune1D({ ...base1D, steps: 200, sandThickness_m: makeDuneProfile({ n: 60, dx_m: 2, height_m: 4, halfWidth_m: 10, baselineThickness_m: 5 }).thickness_m }),
  limited_supply: simulateDune1D({ ...base1D, steps: 200, sandThickness_m: makeDuneProfile({ n: 60, dx_m: 2, height_m: 4, halfWidth_m: 10, baselineThickness_m: 0.02 }).thickness_m }),
  // TASK-STAGE32-FIX-02: thick / ultra-thin / zero-thickness contrast under the reference step heuristic.
  mixed_thickness: simulateDune1D({
    sandThickness_m: Array.from({ length: 50 }, (_, i) => (i < 25 ? 2.0 : i === 25 ? 0 : 0.0001)),
    dx_m: 2,
    saturationLength_m: 8,
    frictionVelocity_m_s: 0.45,
    dt_s: 100,
    steps: 40,
    sampleEvery: 20
  })
};
const exp1D = {
  schema: 'stage32-aeolian-1d-experiments-v1',
  generated_at_utc: new Date().toISOString(),
  node_version: process.version,
  test: slim1D(runs1D.baseline),
  runs: Object.fromEntries(Object.entries(runs1D).map(([k, v]) => [k, slim1D(v)]))
};
fs.writeFileSync(path.join(ROOT, 'validation', 'stage32_experiments_1d.json'), JSON.stringify(exp1D, null, 2) + '\n');

// ---------- 2D experiment grid ----------
const W = 20;
const H = 20;
const dx = 10;
const dy = 30;
const baseElev = 20;
const thick = new Array(W * H).fill(null);
const elev = new Array(W * H).fill(null);
const ci = (W - 1) / 2;
const cj = (H - 1) / 2;
for (let j = 0; j < H; j++) {
  for (let i = 0; i < W; i++) {
    const k = j * W + i;
    const h = 3.0 * Math.exp(-0.5 * (Math.pow((i - ci) / 2.2, 2) + Math.pow((j - cj) / 2.2, 2)));
    thick[k] = h;
    elev[k] = baseElev + h;
  }
}
const grid = createGrid({
  id: 'stage32-synthetic-dune-20x20',
  name: 'Stage32 synthetic teaching dune field (20x20, dx=10 m, dy=30 m)',
  width: W,
  height: H,
  dx_m: dx,
  dy_m: dy,
  elevation: elev,
  samplingLayout: 'cell_centered',
  truthfulness_level: 'P2_EMPIRICAL_PROCESS',
  processScope: 'Stage32 2D aeolian sand transport teaching experiment; not dune-field or engineering prediction',
  source: { kind: 'synthetic', name: 'Stage32 gaussian synthetic dune', license: 'CC0-1.0 generated in repository' },
  accuracyScope: 'synthetic/teaching geometry and parameters only; not field survey or calibrated prediction'
});
const base2D = {
  grid,
  sandThickness_m: thick,
  saturationLength_m: 10,
  frictionVelocity_m_s: 0.45,
  dt_s: 300,
  steps: 120,
  sampleEvery: 20
};
const main2D = simulateDune2D({ ...base2D, windFromDeg: 270 });
const rotated2D = simulateDune2D({ ...base2D, windFromDeg: 0, steps: 60, sampleEvery: 60 });
const alternating2D = simulateDune2D({
  ...base2D,
  steps: 40,
  dt_s: 200,
  sampleEvery: 20,
  windSequence: [
    { fromDeg: 270, steps: 20 },
    { fromDeg: 0, steps: 20 }
  ]
});
const experiments2D = {
  schema: 'stage32-aeolian-2d-experiments-v1',
  generated_at_utc: new Date().toISOString(),
  main_single_east: slim2D(main2D),
  rotated_north: slim2D(rotated2D),
  alternating_east_then_north: slim2D(alternating2D),
  mainSnapshots: main2D.snapshots
};
// FIX-02 oblique-wind experiments (same grid, new wind states).
const obliqueNe2D = simulateDune2D({ ...base2D, windFromDeg: 225, steps: 60, sampleEvery: 60 });
const obliqueMixed2D = simulateDune2D({
  ...base2D,
  dt_s: 200,
  steps: 40,
  sampleEvery: 20,
  windSequence: [
    { fromDeg: 225, steps: 20 },
    { fromDeg: 300, steps: 20 }
  ]
});
experiments2D.oblique_ne_225 = slim2D(obliqueNe2D);
experiments2D.oblique_sequence_225_300 = slim2D(obliqueMixed2D);
// TASK-STAGE32-FIX-02: nonuniform grid with thick / ultra-thin / zero-thickness cells and oblique wind.
const mixedW = 12;
const mixedH = 10;
const mixedElev = new Array(mixedW * mixedH).fill(20);
const mixedThick = new Array(mixedW * mixedH).fill(0);
for (let j = 0; j < mixedH; j++) {
  for (let i = 0; i < mixedW; i++) {
    const k = j * mixedW + i;
    if (i < 6) mixedThick[k] = 3.0;
    else if ((i === 6 || i === 7) && (j === 4 || j === 5)) mixedThick[k] = 0;
    else mixedThick[k] = 0.0001;
  }
}
const mixedGrid2D = createGrid({
  id: 'stage32-mixed-thickness-12x10',
  name: 'Stage32 mixed thick/thin/zero thickness 12x10 (dx=10 m, dy=30 m)',
  width: mixedW,
  height: mixedH,
  dx_m: 10,
  dy_m: 30,
  elevation: mixedElev,
  samplingLayout: 'cell_centered',
  truthfulness_level: 'P2_EMPIRICAL_PROCESS',
  processScope: 'Stage32 thick/thin/zero thickness contrast for the reference step heuristic; not a dune-field prediction',
  source: { kind: 'synthetic', name: 'Stage32 mixed-thickness synthetic grid', license: 'CC0-1.0 generated in repository' },
  accuracyScope: 'synthetic/teaching geometry only'
});
const mixed2D = simulateDune2D({
  grid: mixedGrid2D,
  sandThickness_m: mixedThick,
  windFromDeg: 225,
  saturationLength_m: 10,
  frictionVelocity_m_s: 0.45,
  dt_s: 100,
  steps: 48,
  sampleEvery: 24
});
experiments2D.mixed_thickness_oblique_225 = slim2D(mixed2D);
fs.writeFileSync(path.join(ROOT, 'validation', 'stage32_experiments_2d.json'), JSON.stringify(experiments2D, null, 2) + '\n');

// ---------- visualization payload (single source) ----------
function sampleProfile(field, kind, fixedIndex) {
  const points = [];
  if (kind === 'along_wind') {
    const j = fixedIndex;
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      points.push({
        distance_m: i * dx,
        x_m: i * dx,
        y_m: j * dy,
        i, j,
        bedElevation_m: main2D.snapshots.at(-1).bedElevation_m[k],
        sandThickness_m: main2D.snapshots.at(-1).sandThickness_m[k]
      });
    }
  } else {
    const i = fixedIndex;
    for (let j = 0; j < H; j++) {
      const k = j * W + i;
      points.push({
        distance_m: j * dy,
        x_m: i * dx,
        y_m: j * dy,
        i, j,
        bedElevation_m: main2D.snapshots.at(-1).bedElevation_m[k],
        sandThickness_m: main2D.snapshots.at(-1).sandThickness_m[k]
      });
    }
  }
  return points;
}

const payloadBase = {
  schema: 'stage32-aeolian-visualization-v1',
  scenario: 'stage32-synthetic-dune-single-east-wind',
  generated_at_utc: new Date().toISOString(),
  data_source: 'data/stage32_visualization_payload.json',
  scientific_data_modified_by_display: false,
  truthfulness: 'P2_EMPIRICAL_PROCESS',
  limitation: 'Teaching-scale empirical model; Three.js geometry projection is not WebGL raster rendering and not physics validation.',
  grid: {
    schema: grid.schema,
    id: grid.id,
    name: grid.name,
    width: W,
    height: H,
    dx_m: dx,
    dy_m: dy,
    rowOrder: grid.rowOrder,
    samplingLayout: grid.samplingLayout,
    xOrigin_m: grid.xOrigin_m,
    yOrigin_m: grid.yOrigin_m,
    horizontalCrs: grid.horizontalCrs,
    verticalDatum: grid.verticalDatum,
    cellArea_m2: grid.cellArea_m2,
    dataHash: grid.dataHash,
    nodeAreaWeights: getSampleAreaWeights(grid)
  },
  dimensions: {
    extentX_m: (W - 1) * dx,
    extentY_m: (H - 1) * dy,
    verticalExaggeration: 1.0,
    scaleNote: '水平与垂直均为米制 1:1（无垂直夸张）；网格为 cell_centered 单元中心采样，显示的是采样点连线网格'
  },
  wind: {
    fromDeg: main2D.wind.base.fromDeg,
    towardDeg: main2D.wind.base.towardDeg,
    x: main2D.wind.base.x,
    y: main2D.wind.base.y,
    frictionVelocity_m_s: main2D.transport.frictionVelocity_m_s,
    thresholdFrictionVelocity_m_s: main2D.transport.thresholdFrictionVelocity_m_s,
    qSat_kg_m_s: main2D.transport.qSat_kg_m_s
  },
  snapshots: main2D.snapshots,
  final: {
    sandThickness_m: main2D.sandThickness_m,
    bedElevation_m: main2D.bedElevation_m,
    fluxMagnitude_kg_m_s: main2D.finalFlux.fluxMagnitude_kg_m_s
  },
  profiles: {
    alongWind: sampleProfile('along_wind', 'along_wind', 10),
    crossWind: sampleProfile('cross_wind', 'cross_wind', 10)
  },
  migration: main2D.migration,
  ledger: main2D.ledger,
  transport: main2D.transport,
  numerical: main2D.numerical,
  parameters: main2D.params
};
const payload = { ...payloadBase, sourceDataHash_sha256: sha256(payloadBase) };
fs.writeFileSync(path.join(ROOT, 'data', 'stage32_visualization_payload.json'), JSON.stringify(payload, null, 2) + '\n');

// ---------- compact ledgers summary ----------
const ledgers = {
  schema: 'stage32-aeolian-ledgers-v1',
  generated_at_utc: new Date().toISOString(),
  one_d: Object.fromEntries(Object.entries(runs1D).map(([k, v]) => [k, { ledger: v.ledger, stepLedgerSummary: summarizeStepLedgers(v.stepLedgers), migration: v.migration, transport: v.transport }])),
  two_d: {
    single_east: { ledger: main2D.ledger, stepLedgerSummary: summarizeStepLedgers(main2D.stepLedgers), migration: main2D.migration, transport: main2D.transport, numerical: main2D.numerical, wind: main2D.wind },
    rotated_north: { ledger: rotated2D.ledger, stepLedgerSummary: summarizeStepLedgers(rotated2D.stepLedgers), migration: rotated2D.migration, transport: rotated2D.transport, numerical: rotated2D.numerical, wind: rotated2D.wind },
    alternating: { ledger: alternating2D.ledger, stepLedgerSummary: summarizeStepLedgers(alternating2D.stepLedgers), migration: alternating2D.migration, transport: alternating2D.transport, numerical: alternating2D.numerical, wind: alternating2D.wind },
    oblique_ne_225: { ledger: obliqueNe2D.ledger, stepLedgerSummary: summarizeStepLedgers(obliqueNe2D.stepLedgers), migration: obliqueNe2D.migration, transport: obliqueNe2D.transport, numerical: obliqueNe2D.numerical, wind: obliqueNe2D.wind },
    oblique_sequence_225_300: { ledger: obliqueMixed2D.ledger, stepLedgerSummary: summarizeStepLedgers(obliqueMixed2D.stepLedgers), migration: obliqueMixed2D.migration, transport: obliqueMixed2D.transport, numerical: obliqueMixed2D.numerical, wind: obliqueMixed2D.wind },
    mixed_thickness_oblique_225: { ledger: mixed2D.ledger, stepLedgerSummary: summarizeStepLedgers(mixed2D.stepLedgers), migration: mixed2D.migration, transport: mixed2D.transport, numerical: mixed2D.numerical, wind: mixed2D.wind }
  }
};
fs.writeFileSync(path.join(ROOT, 'validation', 'stage32_ledgers.json'), JSON.stringify(ledgers, null, 2) + '\n');

// ---------- per-step mass ledgers (full arrays for representative runs) ----------
const stepLedgers = {
  schema: 'stage32-aeolian-step-ledgers-v1',
  generated_at_utc: new Date().toISOString(),
  note: 'Per-step sand mass budgets. 1D: residual = initial + inflow - outflow - final. 2D: residual = initial - outflow - final (no boundary inflow or external sand source in 2D experiments).',
  one_d: {
    baseline: runs1D.baseline.stepLedgers,
    finite_supply: runs1D.finite_supply.stepLedgers,
    mixed_thickness: runs1D.mixed_thickness.stepLedgers
  },
  two_d: {
    single_east: main2D.stepLedgers,
    rotated_north: rotated2D.stepLedgers,
    alternating_east_then_north: alternating2D.stepLedgers,
    oblique_ne_225: obliqueNe2D.stepLedgers,
    oblique_sequence_225_300: obliqueMixed2D.stepLedgers,
    mixed_thickness_oblique_225: mixed2D.stepLedgers
  }
};
fs.writeFileSync(path.join(ROOT, 'validation', 'stage32_step_ledgers.json'), JSON.stringify(stepLedgers, null, 2) + '\n');

console.log('exported 1D experiments:', Object.keys(runs1D).length);
console.log('1D baseline ledger:', JSON.stringify(runs1D.baseline.ledger));
console.log('2D main ledger:', JSON.stringify(main2D.ledger));
console.log('2D main migration:', JSON.stringify(main2D.migration));
console.log('snapshots:', main2D.snapshots.length, 'payload hash:', payload.sourceDataHash_sha256);
// ---------- CA comparison (TASK-02 item 7) ----------
const caProfile = makeDuneProfile({ n: 80, dx_m: 2, height_m: 4, halfWidth_m: 10 });
const caBase = {
  n: 80,
  dx_m: 2,
  initialThickness_m: caProfile.thickness_m,
  iterations: 500,
  seed: 42,
  sampleEvery: 100
};
const caEast = simulateSlabCA({ ...caBase, windDirection: 1 });
const caReversed = simulateSlabCA({ ...caBase, windDirection: -1 });
const caAltSeed = simulateSlabCA({ ...caBase, windDirection: 1, seed: 8 });
const caComparison = {
  schema: 'stage32-aeolian-ca-comparison-v1',
  generated_at_utc: new Date().toISOString(),
  model: caEast.model,
  truthfulness: caEast.truthfulness,
  processScope: caEast.processScope,
  reference_family: [
    'Werner, B.T. (1995) Eolian dunes: computer simulations and attractor interpretation. Geology 23(12), 1107-1110. doi:10.1130/0091-7613(1995)023<1107:EDCSAA>2.3.CO;2',
    'Nishimori, H. & Ouchi, N. (1993) Formation of ripple patterns and dunes by wind-blown sand. Phys. Rev. Lett. 71, 197. doi:10.1103/PhysRevLett.71.197'
  ],
  warning: 'Reduced 1D slab CA subset implemented in this repository (no avalanche, no vegetation, no lateral coupling, no wind speed, no physical time). It is a structural comparison model, NOT a faithful reproduction of the cited models and NOT calibrated against the continuum model.',
  runs: {
    wind_from_west_toward_plusX: { migration: caEast.migration, ledger: caEast.ledger, quantization: caEast.quantization, initialThickness_m: caEast.initialThickness_m, requestedInitialThickness_m: caEast.requestedInitialThickness_m, initialSlabs: caEast.initialSlabs, params: caEast.params, finalSlabs: caEast.finalSlabs },
    wind_from_east_toward_minusX: { migration: caReversed.migration, ledger: caReversed.ledger, quantization: caReversed.quantization, initialSlabs: caReversed.initialSlabs, params: caReversed.params, finalSlabs: caReversed.finalSlabs },
    seed_8_same_wind: { migration: caAltSeed.migration, ledger: caAltSeed.ledger, quantization: caAltSeed.quantization, initialSlabs: caAltSeed.initialSlabs, params: caAltSeed.params, finalSlabs: caAltSeed.finalSlabs }
  },
  initial_state_discretization: {
    note: 'FIX-03: CA initial state is the integer slab array. initialThickness_m in each run equals initialSlabs * slabThickness_m; the smooth requested profile is stored separately as requestedInitialThickness_m. The quantization difference is an initial-condition representation difference and is NOT part of the slab transport ledger.',
    slabThickness_m: caEast.slabThickness_m,
    slabVolume_m3: caEast.slabVolume_m3,
    requestedInitialVolume_m3: caEast.quantization.requestedInitialVolume_m3,
    discretizedInitialVolume_m3: caEast.quantization.discretizedInitialVolume_m3,
    quantizationErrorVolume_m3: caEast.quantization.quantizationErrorVolume_m3,
    maxAbsThicknessError_m: caEast.quantization.maxAbsThicknessError_m,
    initialSlabCount: caEast.ledger.initialSlabCount
  },
  continuum_comparison: {
    stage32_1d_baseline: {
      continuum_requestedInitialVolume_m3: runs1D.baseline.ledger.initialVolume_m3,
      ca_requestedInitialVolume_m3: caEast.quantization.requestedInitialVolume_m3,
      ca_discretizedInitialVolume_m3: caEast.quantization.discretizedInitialVolume_m3,
      initial_state_difference_note: 'Continuum model starts from the continuous requested profile; CA model starts from the discretized integer slab state. Even at equal requested profile, their initial volumes differ by the CA quantization error.',
      centroidDisplacement_m: runs1D.baseline.migration.centroidDisplacement_m,
      caCentroidDisplacement_m: caEast.migration.centroidDisplacement_m,
      truthfulness: runs1D.baseline.truthfulness,
      note: 'Continuum model has physical wind speed, flux units and time in seconds; CA has none of these. Only migration direction and qualitative morphology may be compared.'
    }
  }
};
fs.writeFileSync(path.join(ROOT, 'validation', 'stage32_ca_comparison.json'), JSON.stringify(caComparison, null, 2) + '\n');

console.log('CA east dx:', caEast.migration.centroidDisplacement_m, 'slabs:', caEast.ledger.initialSlabCount, '->', caEast.ledger.finalSlabCount, 'out:', caEast.ledger.outflowSlabs);
console.log('CA quantization:', JSON.stringify(caEast.quantization));
console.log('2D oblique NE ledger:', JSON.stringify(obliqueNe2D.ledger));
console.log('2D oblique NE migration:', JSON.stringify(obliqueNe2D.migration));
console.log('2D oblique NE dtMaxByWind:', JSON.stringify(obliqueNe2D.numerical.dtMaxByWind));
console.log('files: validation/stage32_experiments_1d.json, validation/stage32_experiments_2d.json, validation/stage32_ledgers.json, validation/stage32_step_ledgers.json, validation/stage32_ca_comparison.json, data/stage32_visualization_payload.json');
