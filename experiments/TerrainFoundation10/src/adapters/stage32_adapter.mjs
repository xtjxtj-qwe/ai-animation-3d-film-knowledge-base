// Stage32 / ERO-04 adapter: aeolian dune 7-snapshot time series -> stage35-visualization-v1.
// This is the WP-03 primary validation case. All 7 snapshots are real upstream solver snapshots
// (step 0/20/40/60/80/100/120, time 0..36000 s); no interpolation is performed.
import path from 'node:path';
import {
  ADAPTER_VERSION,
  REPO_ROOT,
  assertCondition,
  assertNumber,
  assertNumberArray,
  assertNotModifiedByDisplay,
  assertTruthLabel,
  buildProvenance,
  buildSource,
  finalizePayload,
  readUpstream,
  requireContext,
  scanMinMax,
  sha256JsonString,
} from './common.mjs';

export const PROCESS_ID = 'stage32';
export const PROCESS_NAME = 'Stage32 / ERO-04 aeolian dune evolution (Exner-type teaching model, 7 real snapshots)';
export const EXPECTED_SCHEMA = 'stage32-aeolian-visualization-v1';
export const EXPECTED_TRUTH = 'P2_EMPIRICAL_PROCESS';
export const EXPECTED_STEP_LEDGER_SCHEMA = 'stage32-aeolian-step-ledgers-v1';
export const DEFAULT_BRANCH = 'learning/terrain-foundation-07';
export const DEFAULT_COMMIT = 'd264a6674a28d0bae95123f46d2e1d4a3e102282';
export const DEFAULT_SOURCE_PATH = 'experiments/TerrainFoundation07/data/stage32_visualization_payload.json';
export const DEFAULT_STEP_LEDGER_PATH = 'experiments/TerrainFoundation07/validation/stage32_step_ledgers.json';
export const ANIMATION_FPS = 2;

const CHANNELS = [
  { name: 'sand_thickness_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'snapshots[].sandThickness_m', display_transform: 'identity' },
  { name: 'bed_elevation_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'snapshots[].bedElevation_m', display_transform: 'identity' },
  { name: 'surface_elevation_m', units: 'm', layout: 'cell', truth: 'DERIVED', source_field: 'snapshots[].bedElevation_m + snapshots[].sandThickness_m', display_transform: 'identity (bed + sand; derived in adapter)' },
  { name: 'wind_from_deg', units: 'deg', layout: 'scalar', truth: 'PHYSICS', source_field: 'snapshots[].windFromDeg', display_transform: 'identity' },
  { name: 'wind_toward_deg', units: 'deg', layout: 'scalar', truth: 'PHYSICS', source_field: 'snapshots[].windTowardDeg', display_transform: 'identity' },
  { name: 'flux_magnitude_kg_m_s', units: 'kg/(m*s)', layout: 'cell', truth: 'PHYSICS', source_field: 'snapshots[].fluxMagnitude_kg_m_s', display_transform: 'identity' },
  { name: 'erosion_m', units: 'm', layout: 'cell', truth: 'DERIVED', source_field: 'max(previous.sandThickness_m - current.sandThickness_m, 0)', display_transform: 'identity (per-step thickness loss; derived in adapter)' },
  { name: 'deposition_m', units: 'm', layout: 'cell', truth: 'DERIVED', source_field: 'max(current.sandThickness_m - previous.sandThickness_m, 0)', display_transform: 'identity (per-step thickness gain; derived in adapter)' },
  { name: 'centroid_x_m', units: 'm', layout: 'scalar', truth: 'DERIVED', source_field: 'snapshots[].centroid.centroidX_m', display_transform: 'identity' },
  { name: 'centroid_y_m', units: 'm', layout: 'scalar', truth: 'DERIVED', source_field: 'snapshots[].centroid.centroidY_m', display_transform: 'identity' },
];

function stepLedgerMap(stepLedgers) {
  assertCondition(stepLedgers && typeof stepLedgers === 'object', 'MISSING_FIELD', 'Stage32 stepLedgers is required');
  assertCondition(stepLedgers.schema === EXPECTED_STEP_LEDGER_SCHEMA, 'SCHEMA_MISMATCH', `Stage32 step ledger schema ${JSON.stringify(stepLedgers.schema)} != ${EXPECTED_STEP_LEDGER_SCHEMA}`);
  const block = stepLedgers.two_d && stepLedgers.two_d.single_east;
  assertCondition(block && typeof block === 'object', 'MISSING_FIELD', 'Stage32 stepLedgers.two_d.single_east is missing');
  const entries = Object.values(block).map((e) => {
    assertCondition(e && Number.isInteger(e.step) && e.step > 0, 'LAYOUT_ERROR', 'step ledger entry missing integer step');
    return e;
  });
  entries.sort((a, b) => a.step - b.step);
  const map = new Map(entries.map((e) => [e.step, e]));
  assertCondition(map.size === entries.length, 'LAYOUT_ERROR', 'duplicate step in step ledger');
  return { entries, map };
}

function validateStepEntry(entry) {
  for (const k of ['initialVolume_m3', 'finalVolume_m3', 'boundaryInflowVolume_m3', 'boundaryOutflowVolume_m3', 'erosionVolume_m3', 'depositionVolume_m3', 'residual_m3']) {
    assertNumber(entry[k], 'MISSING_FIELD', `stepLedgers entry step ${entry.step} missing ${k}`);
  }
  assertNumber(entry.time_s, 'MISSING_FIELD', `stepLedgers entry step ${entry.step} missing time_s`);
}

export function adapt(input, context = {}) {
  requireContext(context, ['branch', 'commit_sha', 'source_path', 'file_sha256']);
  assertCondition(input && typeof input === 'object', 'INVALID_INPUT', 'Stage32 input must be an object');
  assertCondition(input.schema === EXPECTED_SCHEMA, 'SCHEMA_MISMATCH', `Stage32 schema ${JSON.stringify(input.schema)} != ${EXPECTED_SCHEMA}`);
  assertTruthLabel(input.truthfulness, EXPECTED_TRUTH);
  assertNotModifiedByDisplay(input);

  const grid = input.grid;
  assertCondition(grid && typeof grid === 'object', 'MISSING_FIELD', 'Stage32 grid is missing');
  assertCondition(Number.isInteger(grid.width) && grid.width > 0 && Number.isInteger(grid.height) && grid.height > 0, 'LAYOUT_ERROR', 'grid width/height must be positive integers');
  assertCondition(grid.samplingLayout === 'cell_centered', 'LAYOUT_ERROR', `Stage32 samplingLayout must be cell_centered, got ${JSON.stringify(grid.samplingLayout)}`);
  assertNumber(grid.dx_m, 'UNIT_ERROR', 'grid.dx_m');
  assertNumber(grid.dy_m, 'UNIT_ERROR', 'grid.dy_m');
  assertCondition(grid.dx_m > 0 && grid.dy_m > 0, 'UNIT_ERROR', 'grid dx_m/dy_m must be positive meters');
  const cellArea = assertNumber(grid.cellArea_m2, 'UNIT_ERROR', 'grid.cellArea_m2');
  assertCondition(Math.abs(cellArea - grid.dx_m * grid.dy_m) <= 1e-9 * Math.max(1, cellArea), 'UNIT_ERROR', `cellArea_m2 ${cellArea} != dx_m*dy_m ${grid.dx_m * grid.dy_m}`);

  const n = grid.width * grid.height;
  const snapshots = input.snapshots;
  assertCondition(Array.isArray(snapshots) && snapshots.length >= 2, 'MISSING_FIELD', 'Stage32 snapshots must contain at least 2 real snapshots');

  // Internal upstream grid hash: sha256(JSON.stringify(snapshots[0].bedElevation_m)).
  const dh = grid.dataHash;
  assertCondition(dh && typeof dh === 'object', 'MISSING_FIELD', 'Stage32 grid.dataHash is missing');
  assertCondition(dh.algorithm === 'sha256', 'HASH_ERROR', `grid.dataHash.algorithm must be sha256, got ${JSON.stringify(dh.algorithm)}`);
  const computedBedHash = sha256JsonString(snapshots[0].bedElevation_m);
  assertCondition(dh.value === computedBedHash, 'HASH_MISMATCH', `grid.dataHash.value ${dh.value} != sha256(snapshots[0].bedElevation_m) ${computedBedHash}`);

  // Validate snapshot structure / monotonic time.
  snapshots.forEach((s, i) => {
    assertCondition(s && typeof s === 'object', 'LAYOUT_ERROR', `snapshot[${i}] is not an object`);
    assertCondition(Number.isInteger(s.step) && s.step >= 0, 'LAYOUT_ERROR', `snapshot[${i}].step must be a non-negative integer`);
    assertNumber(s.time_s, 'UNIT_ERROR', `snapshot[${i}].time_s`);
    assertNumberArray(s.sandThickness_m, n, 'LAYOUT_ERROR', `snapshot[${i}].sandThickness_m`);
    assertNumberArray(s.bedElevation_m, n, 'LAYOUT_ERROR', `snapshot[${i}].bedElevation_m`);
    assertNumberArray(s.fluxMagnitude_kg_m_s, n, 'LAYOUT_ERROR', `snapshot[${i}].fluxMagnitude_kg_m_s`);
    assertNumber(s.windFromDeg, 'UNIT_ERROR', `snapshot[${i}].windFromDeg`);
    assertNumber(s.windTowardDeg, 'UNIT_ERROR', `snapshot[${i}].windTowardDeg`);
    assertCondition(s.centroid && typeof s.centroid === 'object', 'MISSING_FIELD', `snapshot[${i}].centroid missing`);
    assertNumber(s.centroid.centroidX_m, 'MISSING_FIELD', `snapshot[${i}].centroid.centroidX_m`);
    assertNumber(s.centroid.centroidY_m, 'MISSING_FIELD', `snapshot[${i}].centroid.centroidY_m`);
    if (i > 0) {
      assertCondition(s.time_s > snapshots[i - 1].time_s, 'TIME_ORDER', `snapshot time not strictly increasing at index ${i}`);
      assertCondition(s.step > snapshots[i - 1].step, 'TIME_ORDER', `snapshot step not strictly increasing at index ${i}`);
    }
  });

  const { entries, map } = stepLedgerMap(context.stepLedgers);
  const stepLedgersMeta = context.stepLedgersMeta || {};
  for (const s of snapshots) {
    if (s.step === snapshots[0].step) continue;
    const entry = map.get(s.step);
    assertCondition(!!entry, 'LEDGER_MISSING', `step ledger entry for snapshot step ${s.step} not found`);
    validateStepEntry(entry);
    assertCondition(Math.abs(entry.time_s - s.time_s) <= 1e-9, 'LEDGER_INCONSISTENT', `step ledger time_s ${entry.time_s} != snapshot time_s ${s.time_s} at step ${s.step}`);
  }

  const L = input.ledger;
  assertCondition(L && typeof L === 'object', 'MISSING_FIELD', 'Stage32 ledger is missing');
  const initialVolume = assertNumber(L.initialVolume_m3, 'MISSING_FIELD', 'ledger.initialVolume_m3');
  const finalVolume = assertNumber(L.finalVolume_m3, 'MISSING_FIELD', 'ledger.finalVolume_m3');
  const inflow = assertNumber(L.boundaryInflowVolume_m3, 'MISSING_FIELD', 'ledger.boundaryInflowVolume_m3');
  const externalIn = L.externalSourceInputVolume_m3 === undefined ? 0 : assertNumber(L.externalSourceInputVolume_m3, 'MISSING_FIELD', 'ledger.externalSourceInputVolume_m3');
  const outflow = assertNumber(L.boundaryOutflowVolume_m3, 'MISSING_FIELD', 'ledger.boundaryOutflowVolume_m3');
  const erosionVolume = assertNumber(L.erosionVolume_m3, 'MISSING_FIELD', 'ledger.erosionVolume_m3');
  const depositionVolume = assertNumber(L.depositionVolume_m3, 'MISSING_FIELD', 'ledger.depositionVolume_m3');
  const residual = assertNumber(L.residual_m3, 'MISSING_FIELD', 'ledger.residual_m3');
  const closure = initialVolume + inflow + externalIn - outflow - finalVolume;
  assertCondition(Math.abs(closure - residual) <= 1e-6 * Math.max(1, initialVolume), 'LEDGER_INCONSISTENT', `ledger closure ${closure} != residual_m3 ${residual}`);

  const dims = input.dimensions || {};
  const expectedExtentX = (grid.width - 1) * grid.dx_m;
  const expectedExtentY = (grid.height - 1) * grid.dy_m;
  if (dims.extentX_m !== undefined) {
    assertCondition(Math.abs(dims.extentX_m - expectedExtentX) <= 1e-6 * Math.max(1, expectedExtentX), 'LAYOUT_ERROR', `dimensions.extentX_m ${dims.extentX_m} != (width-1)*dx_m ${expectedExtentX}`);
  }
  if (dims.extentY_m !== undefined) {
    assertCondition(Math.abs(dims.extentY_m - expectedExtentY) <= 1e-6 * Math.max(1, expectedExtentY), 'LAYOUT_ERROR', `dimensions.extentY_m ${dims.extentY_m} != (height-1)*dy_m ${expectedExtentY}`);
  }

  // Derived surface elevation and per-step erosion/deposition channels.
  const surfaces = snapshots.map((s) => s.sandThickness_m.map((h, i) => s.bedElevation_m[i] + h));
  const range = scanMinMax(surfaces);

  const frames = snapshots.map((s, idx) => {
    const prev = idx > 0 ? snapshots[idx - 1] : null;
    const erosion = new Array(n).fill(0);
    const deposition = new Array(n).fill(0);
    if (prev) {
      for (let i = 0; i < n; i++) {
        const d = prev.sandThickness_m[i] - s.sandThickness_m[i];
        if (d > 0) erosion[i] = d;
        else deposition[i] = -d;
      }
    }
    let ledgerSnapshot;
    if (idx === 0) {
      ledgerSnapshot = {
        step: s.step,
        time_s: s.time_s,
        initial: initialVolume,
        input: 0,
        output: 0,
        erosion: 0,
        deposition: 0,
        final: initialVolume,
        residual: 0,
        derived_zero_step: true,
        note: 'initial snapshot before the first solver step: zero flux/erosion/deposition by definition',
      };
    } else {
      const e = map.get(s.step);
      ledgerSnapshot = {
        step: e.step,
        time_s: e.time_s,
        initial: e.initialVolume_m3,
        input: e.boundaryInflowVolume_m3 + (e.externalSourceInputVolume_m3 || 0),
        output: e.boundaryOutflowVolume_m3,
        erosion: e.erosionVolume_m3,
        deposition: e.depositionVolume_m3,
        final: e.finalVolume_m3,
        residual: e.residual_m3,
        clamped_volume_m3: e.clampedVolume_m3 ?? 0,
        windFromDeg: e.windFromDeg ?? null,
      };
    }
    return {
      frame_index: idx,
      physical_time_s: s.time_s,
      animation_time_s: idx / ANIMATION_FPS,
      channels: {
        sand_thickness_m: s.sandThickness_m,
        bed_elevation_m: s.bedElevation_m,
        surface_elevation_m: surfaces[idx],
        wind_from_deg: s.windFromDeg,
        wind_toward_deg: s.windTowardDeg,
        flux_magnitude_kg_m_s: s.fluxMagnitude_kg_m_s,
        erosion_m: erosion,
        deposition_m: deposition,
        centroid_x_m: s.centroid.centroidX_m,
        centroid_y_m: s.centroid.centroidY_m,
      },
      ledger_snapshot: ledgerSnapshot,
      source_step: s.step,
      interpolated: false,
    };
  });

  const dtFrame = snapshots[1].time_s - snapshots[0].time_s;
  const stepDelta = snapshots[1].step - snapshots[0].step;

  const channels = CHANNELS.map((ch) => ({
    ...ch,
    ...(ch.layout === 'cell' ? { expected_length: n } : {}),
    description: `Stage32 ${ch.name} (${ch.units})`,
  }));

  const payload = {
    schema_version: 'stage35-visualization-v1',
    scene_id: 'stage32-aeolian-dune',
    process_id: PROCESS_ID,
    process_name: PROCESS_NAME,
    status: 'available',
    source: buildSource({
      stage: 32,
      branch: context.branch,
      commit_sha: context.commit_sha,
      source_path: context.source_path,
      source_schema: EXPECTED_SCHEMA,
      file_sha256: context.file_sha256,
      truth_label: EXPECTED_TRUTH,
    }),
    geometry: {
      grid_layout: 'cell_centered',
      width: grid.width,
      height: grid.height,
      dx_m: grid.dx_m,
      dy_m: grid.dy_m,
      origin: { x_m: assertNumber(grid.xOrigin_m, 'MISSING_FIELD', 'grid.xOrigin_m'), y_m: assertNumber(grid.yOrigin_m, 'MISSING_FIELD', 'grid.yOrigin_m') },
      horizontal_extent_m: { x: expectedExtentX, y: expectedExtentY },
      vertical_extent_m: { min: range.min, max: range.max },
      coordinate_system: `${grid.horizontalCrs || 'local_cartesian_meters'}; vertical datum ${grid.verticalDatum || 'local_reference_zero'}`,
      vertical_exaggeration: dims.verticalExaggeration === undefined ? 1 : assertNumber(dims.verticalExaggeration, 'UNIT_ERROR', 'dimensions.verticalExaggeration'),
    },
    physical_time: {
      start_s: snapshots[0].time_s,
      end_s: snapshots[snapshots.length - 1].time_s,
      dt_s: dtFrame,
      time_scale: 1,
      frame_count: snapshots.length,
      time_basis: `real upstream snapshot times; frame interval ${dtFrame} s; solver dt ${input.numerical && input.numerical.dt_s !== undefined ? input.numerical.dt_s : 'unknown'} s; ${stepDelta} solver steps per frame`,
    },
    animation_time: { fps: ANIMATION_FPS, frame_count: snapshots.length, duration_s: snapshots.length / ANIMATION_FPS },
    channels,
    frames,
    ledger: {
      status: 'available',
      unit: 'm^3',
      initial: initialVolume,
      input: inflow + externalIn,
      output: outflow,
      erosion: erosionVolume,
      deposition: depositionVolume,
      final: finalVolume,
      residual,
      closure_equation: 'initial + input - output = final + residual (erosion/deposition are gross process quantities, not closure terms)',
      note: 'Bulk sand volume ledger in m^3. boundaryInflow + externalSourceInput -> input; boundaryOutflow -> output; clampedVolume_m3 is a non-negative diagnostic and is excluded from the closure equation (upstream rule).',
    },
    authenticity: {
      truth_label: EXPECTED_TRUTH,
      calibration_status: 'UNCALIBRATED_SYNTHETIC_TEACHING',
      limitations: [
        input.limitation || 'Teaching-scale empirical model; not physics validation.',
        'Synthetic teaching dune field; parameters uncalibrated; P2_EMPIRICAL_PROCESS is not upgraded by visualization.',
        'erosion_m/deposition_m are per-snapshot thickness differences derived in the adapter, not solver internal step totals; frame 0 is zero by definition (no prior snapshot).',
        'CA comparison channels are P0/P1 teaching approximations and are not mixed into this continuous-model payload.',
        'No physical validation or engineering validation.',
      ],
    },
    provenance: buildProvenance(context.file_sha256),
    process_metadata: {
      adapter: { name: 'stage32_adapter', version: ADAPTER_VERSION },
      scenario: input.scenario ?? null,
      upstream_generated_at_utc: input.generated_at_utc ?? null,
      grid: {
        schema: grid.schema ?? null,
        id: grid.id ?? null,
        name: grid.name ?? null,
        rowOrder: grid.rowOrder ?? null,
        cellArea_m2: cellArea,
        dataHash: dh,
        sourceDataHash_sha256: input.sourceDataHash_sha256 ?? null,
      },
      dimensions: dims,
      wind: input.wind ?? null,
      parameters: input.parameters ?? null,
      numerical: input.numerical ?? null,
      transport: input.transport ?? null,
      migration: input.migration ?? null,
      profiles: input.profiles ?? null,
      ledger_raw: L,
      step_ledgers: {
        schema: context.stepLedgers.schema,
        path: stepLedgersMeta.path || DEFAULT_STEP_LEDGER_PATH,
        sha256: stepLedgersMeta.sha256 || null,
        entries: entries.length,
        used_snapshot_steps: snapshots.filter((s) => s.step !== snapshots[0].step).map((s) => s.step),
        note: 'Per-frame ledger_snapshot uses real upstream step ledger entries at snapshot steps; step 0 is the initial state (zero step).',
      },
      snapshot_steps: snapshots.map((s) => s.step),
      snapshot_times_s: snapshots.map((s) => s.time_s),
      derived_channel_notes: {
        surface_elevation_m: 'bedElevation_m + sandThickness_m per cell per frame (derived, not an upstream field).',
        erosion_m: 'max(previous.sandThickness_m - current.sandThickness_m, 0); frame 0 = 0 by definition.',
        deposition_m: 'max(current.sandThickness_m - previous.sandThickness_m, 0); frame 0 = 0 by definition.',
        no_interpolation: 'All 7 frames are real upstream snapshots; interpolated=false for every frame.',
      },
    },
  };

  return finalizePayload(payload, { generated_at: context.generated_at });
}

export function adaptFromFile(payloadPath, context = {}) {
  const up = readUpstream(payloadPath, { expected_sha256: context.expected_sha256 });
  const stepFilePath = context.step_ledgers_path || path.join(REPO_ROOT, DEFAULT_STEP_LEDGER_PATH);
  const stepUp = readUpstream(stepFilePath, { expected_sha256: context.step_ledgers_expected_sha256 });
  return adapt(up.json, {
    ...context,
    branch: context.branch || DEFAULT_BRANCH,
    commit_sha: context.commit_sha || DEFAULT_COMMIT,
    source_path: context.source_path || up.relative_path,
    file_sha256: up.sha256,
    expected_sha256: undefined,
    stepLedgers: stepUp.json,
    stepLedgersMeta: { path: stepUp.relative_path, sha256: stepUp.sha256 },
  });
}
