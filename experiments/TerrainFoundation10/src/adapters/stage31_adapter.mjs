// Stage31 / ERO-03 adapter: single-step before/after fields + FS + deposit volume -> stage35-visualization-v1.
// Stage31 has no continuous time axis; the adapter emits ONE frame carrying both before/after fields
// instead of inventing intermediate time steps.
import {
  ADAPTER_VERSION,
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

export const PROCESS_ID = 'stage31';
export const PROCESS_NAME = 'Stage31 / ERO-03 single-step slope stability and mass-transfer experiment';
export const EXPECTED_SCHEMA = 'stage31-visualization-payload-v1';
export const EXPECTED_TRUTH = 'P2_KINEMATIC_MASS_TRANSFER';
export const DEFAULT_BRANCH = 'learning/terrain-foundation-06';
export const DEFAULT_COMMIT = '65f7b7cabfef39196e46a517c771879da3529188';
export const DEFAULT_SOURCE_PATH = 'experiments/TerrainFoundation06/data/stage31_visualization_payload.json';

const CHANNELS = [
  { name: 'elevation_before_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'fields.elevation_before_m', display_transform: 'identity' },
  { name: 'elevation_after_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'fields.elevation_after_m', display_transform: 'identity' },
  { name: 'fs', units: '1', layout: 'cell', truth: 'PHYSICS', source_field: 'fields.fs', display_transform: 'identity' },
  { name: 'deposit_volume_m3', units: 'm^3', layout: 'cell', truth: 'PHYSICS', source_field: 'fields.depositVolume_m3', display_transform: 'identity' },
];

export function adapt(input, context = {}) {
  requireContext(context, ['branch', 'commit_sha', 'source_path', 'file_sha256']);
  assertCondition(input && typeof input === 'object', 'INVALID_INPUT', 'Stage31 input must be an object');
  assertCondition(input.schema === EXPECTED_SCHEMA, 'SCHEMA_MISMATCH', `Stage31 schema ${JSON.stringify(input.schema)} != ${EXPECTED_SCHEMA}`);
  assertTruthLabel(input.truthfulness_level, EXPECTED_TRUTH);
  assertNotModifiedByDisplay(input);

  const grid = input.grid;
  assertCondition(grid && typeof grid === 'object', 'MISSING_FIELD', 'Stage31 grid is missing');
  assertCondition(Number.isInteger(grid.width) && grid.width > 0 && Number.isInteger(grid.height) && grid.height > 0, 'LAYOUT_ERROR', 'grid width/height must be positive integers');
  assertCondition(grid.samplingLayout === 'cell_centered', 'LAYOUT_ERROR', `Stage31 samplingLayout must be cell_centered, got ${JSON.stringify(grid.samplingLayout)}`);
  assertNumber(grid.dx_m, 'UNIT_ERROR', 'grid.dx_m');
  assertNumber(grid.dy_m, 'UNIT_ERROR', 'grid.dy_m');
  assertCondition(grid.dx_m > 0 && grid.dy_m > 0, 'UNIT_ERROR', 'grid dx_m/dy_m must be positive meters');
  const cellArea = assertNumber(grid.cellArea_m2, 'UNIT_ERROR', 'grid.cellArea_m2');
  assertCondition(Math.abs(cellArea - grid.dx_m * grid.dy_m) <= 1e-9 * Math.max(1, cellArea), 'UNIT_ERROR', `cellArea_m2 ${cellArea} != dx_m*dy_m ${grid.dx_m * grid.dy_m}`);

  const n = grid.width * grid.height;
  const fields = input.fields;
  assertCondition(fields && typeof fields === 'object', 'MISSING_FIELD', 'Stage31 fields is missing');
  for (const ch of CHANNELS) {
    const key = ch.source_field.split('.')[1];
    assertNumberArray(fields[key], n, 'MISSING_FIELD', ch.source_field);
  }

  // Internal upstream hash: grid.dataHash.value = sha256(JSON.stringify(elevation_before_m)).
  const dh = grid.dataHash;
  assertCondition(dh && typeof dh === 'object', 'MISSING_FIELD', 'Stage31 grid.dataHash is missing');
  assertCondition(dh.algorithm === 'sha256', 'HASH_ERROR', `grid.dataHash.algorithm must be sha256, got ${JSON.stringify(dh.algorithm)}`);
  const computedElevHash = sha256JsonString(fields.elevation_before_m);
  assertCondition(dh.value === computedElevHash, 'HASH_MISMATCH', `grid.dataHash.value ${dh.value} != sha256(elevation_before_m) ${computedElevHash}`);
  assertCondition(
    input.sourceDataHash_sha256 === computedElevHash,
    'HASH_MISMATCH',
    `sourceDataHash_sha256 ${input.sourceDataHash_sha256} != sha256(elevation_before_m) ${computedElevHash}`,
  );

  const before = fields.elevation_before_m;
  const after = fields.elevation_after_m;
  const relax = input.ledgers && input.ledgers.relaxation;
  assertCondition(relax && typeof relax === 'object', 'MISSING_FIELD', 'Stage31 ledgers.relaxation is missing');
  const initialVolume = assertNumber(relax.initialElevationVolume_m3, 'MISSING_FIELD', 'ledgers.relaxation.initialElevationVolume_m3');
  const finalVolume = assertNumber(relax.finalElevationVolume_m3, 'MISSING_FIELD', 'ledgers.relaxation.finalElevationVolume_m3');
  const outflow = assertNumber(relax.outflowVolume_m3, 'MISSING_FIELD', 'ledgers.relaxation.outflowVolume_m3');
  const conservationError = assertNumber(relax.conservationError_m3, 'MISSING_FIELD', 'ledgers.relaxation.conservationError_m3');
  const transferred = assertNumber(relax.transferredVolume_m3, 'MISSING_FIELD', 'ledgers.relaxation.transferredVolume_m3');

  // Derive gross erosion / deposition volumes from the actual before/after fields (m * m^2 = m^3).
  let erosionVolume = 0;
  let depositionVolume = 0;
  for (let i = 0; i < n; i++) {
    const dz = after[i] - before[i];
    if (dz < 0) erosionVolume += -dz * cellArea;
    else depositionVolume += dz * cellArea;
  }
  assertCondition(
    Math.abs(erosionVolume - transferred) <= 1e-6 * Math.max(1, transferred),
    'LEDGER_INCONSISTENT',
    `derived erosion volume ${erosionVolume} != upstream transferredVolume_m3 ${transferred}`,
  );
  const residual = initialVolume - erosionVolume + depositionVolume - outflow - finalVolume;
  assertCondition(Math.abs(residual) <= 1e-6 * Math.max(1, initialVolume), 'LEDGER_INCONSISTENT', `derived ledger residual ${residual} too large`);

  const range = scanMinMax([before, after]);

  const channels = CHANNELS.map((ch) => ({
    ...ch,
    expected_length: n,
    description: `Stage31 ${ch.source_field} (${ch.units})`,
  }));

  const frameChannels = {};
  for (const ch of CHANNELS) frameChannels[ch.name] = fields[ch.source_field.split('.')[1]];

  const ledgerSnapshot = {
    initial: initialVolume,
    input: 0,
    output: outflow,
    erosion: erosionVolume,
    deposition: depositionVolume,
    final: finalVolume,
    residual,
    upstream_conservationError_m3: conservationError,
    upstream_transferredVolume_m3: transferred,
    relaxation_iterations: relax.iterations ?? null,
    relaxation_converged: relax.converged ?? null,
  };

  const payload = {
    schema_version: 'stage35-visualization-v1',
    scene_id: 'stage31-single-step-slope',
    process_id: PROCESS_ID,
    process_name: PROCESS_NAME,
    status: 'available',
    source: buildSource({
      stage: 31,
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
      horizontal_extent_m: { x: (grid.width - 1) * grid.dx_m, y: (grid.height - 1) * grid.dy_m },
      vertical_extent_m: { min: range.min, max: range.max },
      coordinate_system: `${grid.id || 'stage31-grid'}; cell_centered sample points x=xOrigin+i*dx, y=yOrigin+j*dy; local meters`,
      vertical_exaggeration: 1,
    },
    physical_time: {
      start_s: 0,
      end_s: 0,
      dt_s: 0,
      time_scale: 1,
      frame_count: 1,
      time_basis: 'single_step_before_after_no_physical_duration',
    },
    animation_time: { fps: 30, frame_count: 1, duration_s: 1 / 30 },
    channels,
    frames: [
      {
        frame_index: 0,
        physical_time_s: 0,
        animation_time_s: 0,
        channels: frameChannels,
        ledger_snapshot: ledgerSnapshot,
        source_step: 'single-step',
        interpolated: false,
      },
    ],
    ledger: {
      status: 'available',
      unit: 'm^3',
      initial: initialVolume,
      input: 0,
      output: outflow,
      erosion: erosionVolume,
      deposition: depositionVolume,
      final: finalVolume,
      residual,
      closure_equation: 'initial - erosion + deposition - output = final + residual',
      note: 'Relaxation elevation-volume ledger (bulk volume = elevation * cellArea). erosion/deposition are derived in the adapter from elevation_before_m/elevation_after_m * cellArea and match upstream transferredVolume_m3. Upstream relaxation and slide ledgers are preserved in process_metadata; slide ledger is a separate kinematic mass-transfer budget and is not merged into this closure.',
    },
    authenticity: {
      truth_label: EXPECTED_TRUTH,
      calibration_status: 'UNCALIBRATED_SYNTHETIC_TEACHING',
      limitations: [
        ...(Array.isArray(input.limitations) ? input.limitations : []),
        'Stage31 is a single-step experiment without continuous physical time; one frame carries both before and after fields.',
        'Per-module truth labels differ (P1 relaxation, P2 linear diffusion, P2_SEMI_EMPIRICAL nonlinear diffusion, P2_LIMIT_EQUILIBRIUM_CRITERION infinite-slope FS, P2_KINEMATIC_MASS_TRANSFER slide-deposit); payload-level label is the highest active module label and the breakdown is kept in process_metadata.',
        'No physical validation or engineering validation.',
      ],
    },
    provenance: buildProvenance(context.file_sha256),
    process_metadata: {
      adapter: { name: 'stage31_adapter', version: ADAPTER_VERSION },
      scenario: input.scenario ?? null,
      generatedBy: input.generatedBy ?? null,
      grid: {
        schema: grid.schema ?? null,
        id: grid.id ?? null,
        rowOrder: grid.rowOrder ?? null,
        cellArea_m2: cellArea,
        dataHash: dh,
      },
      truth_breakdown: {
        relaxation: 'P1_KINEMATIC_MASS_TRANSFER',
        linear_diffusion: 'P2_EMPIRICAL_PROCESS',
        nonlinear_diffusion: 'P2_SEMI_EMPIRICAL',
        infinite_slope_fs: 'P2_LIMIT_EQUILIBRIUM_CRITERION',
        slide_deposit: 'P2_KINEMATIC_MASS_TRANSFER',
      },
      ledgers: input.ledgers,
      profiles: input.profiles ?? null,
      displayLayers: input.displayLayers ?? null,
      extra_fields: {
        sourceMask: fields.sourceMask ?? null,
        pathIndices: fields.pathIndices ?? null,
        note: 'sourceMask/pathIndices are categorical/topological helper fields, not scalar channels in stage35 channel identity registry v1; preserved verbatim.',
      },
      derived_ledger_note: 'erosion/deposition derived from elevation_before_m/elevation_after_m * cellArea; matches upstream relaxation.transferredVolume_m3.',
    },
  };

  return finalizePayload(payload, { generated_at: context.generated_at });
}

export function adaptFromFile(filePath, context = {}) {
  const up = readUpstream(filePath, { expected_sha256: context.expected_sha256 });
  return adapt(up.json, {
    ...context,
    branch: context.branch || DEFAULT_BRANCH,
    commit_sha: context.commit_sha || DEFAULT_COMMIT,
    source_path: context.source_path || up.relative_path,
    file_sha256: up.sha256,
    expected_sha256: undefined,
  });
}
