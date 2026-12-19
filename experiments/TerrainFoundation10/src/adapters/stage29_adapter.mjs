// Stage29 / ERO-01 adapter: static non-uniform DEM analysis payload -> stage35-visualization-v1.
// Read-only. No erosion time evolution exists in Stage29; the adapter emits one static frame
// and keeps the non-uniform grid (grid_nodes + x/y coordinates + dx/dy) untouched.
import {
  AdapterError,
  ADAPTER_VERSION,
  assertCondition,
  assertNumber,
  assertNumberArray,
  assertNotModifiedByDisplay,
  assertTruthLabel,
  buildGeometry1D,
  buildProvenance,
  buildSource,
  finalizePayload,
  readUpstream,
  requireContext,
  scanMinMax,
} from './common.mjs';

export const PROCESS_ID = 'stage29';
export const PROCESS_NAME = 'Stage29 / ERO-01 static DEM terrain analysis (non-uniform grid_nodes)';
export const EXPECTED_SCHEMA = 'terrain-stage29-visualization-payload-v1';
export const EXPECTED_TRUTH = 'P1_KINEMATIC_MASS_TRANSFER';
export const DEFAULT_BRANCH = 'learning/terrain-foundation-04';
export const DEFAULT_COMMIT = '890cd583d6dbf4b588059095983915e24bcc10f2';
export const DEFAULT_SOURCE_PATH = 'experiments/TerrainFoundation04/data/stage29_visualization_payload.json';

const CHANNELS = [
  { name: 'elevation_m', units: 'm', layout: 'node', truth: 'PHYSICS', source_field: 'elevation_m', display_transform: 'identity' },
  { name: 'slope_deg', units: 'deg', layout: 'node', truth: 'DERIVED', source_field: 'scalar_fields.slope_deg', display_transform: 'identity' },
  { name: 'aspect_deg', units: 'deg', layout: 'node', truth: 'DERIVED', source_field: 'scalar_fields.aspect_deg', display_transform: 'identity' },
  { name: 'd8_direction_code', units: '1', layout: 'node', truth: 'DERIVED', source_field: 'scalar_fields.d8_direction_code', display_transform: 'identity' },
  { name: 'upstream_cell_count', units: '1', layout: 'node', truth: 'DERIVED', source_field: 'scalar_fields.upstream_cell_count', display_transform: 'identity' },
  { name: 'contributing_area_m2', units: 'm^2', layout: 'node', truth: 'DERIVED', source_field: 'scalar_fields.contributing_area_m2', display_transform: 'identity' },
  { name: 'filled_elevation_m', units: 'm', layout: 'node', truth: 'DERIVED', source_field: 'scalar_fields.filled_elevation_m', display_transform: 'identity' },
  { name: 'fill_depth_m', units: 'm', layout: 'node', truth: 'DERIVED', source_field: 'scalar_fields.fill_depth_m', display_transform: 'identity' },
];

const EXTRA_SCALAR_FIELDS = [
  'filled_d8_direction_code',
  'filled_upstream_cell_count',
  'filled_contributing_area_m2',
];

function fieldValue(input, sourceField) {
  if (sourceField === 'elevation_m') return input.elevation_m;
  const parts = sourceField.split('.');
  let cur = input;
  for (const p of parts) {
    assertCondition(cur && Object.prototype.hasOwnProperty.call(cur, p), 'MISSING_FIELD', `upstream missing field ${sourceField}`);
    cur = cur[p];
  }
  return cur;
}

export function adapt(input, context = {}) {
  requireContext(context, ['branch', 'commit_sha', 'source_path', 'file_sha256']);
  assertCondition(input && typeof input === 'object', 'INVALID_INPUT', 'Stage29 input must be an object');
  assertCondition(input.schema === EXPECTED_SCHEMA, 'SCHEMA_MISMATCH', `Stage29 schema ${JSON.stringify(input.schema)} != ${EXPECTED_SCHEMA}`);
  assertTruthLabel(input.truthfulness_level, EXPECTED_TRUTH);
  assertNotModifiedByDisplay(input);

  const grid = input.grid;
  assertCondition(grid && typeof grid === 'object', 'MISSING_FIELD', 'Stage29 grid is missing');
  assertCondition(Number.isInteger(grid.width) && grid.width > 1, 'LAYOUT_ERROR', 'grid.width must be integer > 1');
  assertCondition(Number.isInteger(grid.height) && grid.height > 1, 'LAYOUT_ERROR', 'grid.height must be integer > 1');
  assertCondition(grid.samplingLayout === 'grid_nodes', 'LAYOUT_ERROR', `Stage29 samplingLayout must be grid_nodes, got ${JSON.stringify(grid.samplingLayout)}`);
  assertNumber(grid.dx_m, 'UNIT_ERROR', 'grid.dx_m');
  assertNumber(grid.dy_m, 'UNIT_ERROR', 'grid.dy_m');
  assertCondition(grid.dx_m > 0 && grid.dy_m > 0, 'UNIT_ERROR', 'grid dx_m/dy_m must be positive meters');
  assertNumberArray(grid.xCoordinates_m, grid.width, 'LAYOUT_ERROR', 'grid.xCoordinates_m');
  assertNumberArray(grid.yCoordinates_m, grid.height, 'LAYOUT_ERROR', 'grid.yCoordinates_m');
  assertCondition(grid.xCoordinates_m.every((v, i, a) => i === 0 || v > a[i - 1]), 'LAYOUT_ERROR', 'grid.xCoordinates_m must be strictly increasing');
  assertCondition(grid.yCoordinates_m.every((v, i, a) => i === 0 || v > a[i - 1]), 'LAYOUT_ERROR', 'grid.yCoordinates_m must be strictly increasing');

  const n = grid.width * grid.height;
  assertNumberArray(input.elevation_m, n, 'LAYOUT_ERROR', 'elevation_m');

  for (const ch of CHANNELS) {
    const arr = fieldValue(input, ch.source_field);
    assertNumberArray(arr, n, ch.name === 'elevation_m' ? 'LAYOUT_ERROR' : 'MISSING_FIELD', ch.source_field);
  }

  const extentX = assertNumber(grid.extentX_m, 'MISSING_FIELD', 'grid.extentX_m');
  const extentY = assertNumber(grid.extentY_m, 'MISSING_FIELD', 'grid.extentY_m');
  const expectedExtentX = (grid.width - 1) * grid.dx_m;
  const expectedExtentY = (grid.height - 1) * grid.dy_m;
  assertCondition(Math.abs(extentX - expectedExtentX) <= 1e-3 * Math.max(1, expectedExtentX), 'LAYOUT_ERROR', `extentX_m ${extentX} inconsistent with (width-1)*dx_m ${expectedExtentX}`);
  assertCondition(Math.abs(extentY - expectedExtentY) <= 1e-3 * Math.max(1, expectedExtentY), 'LAYOUT_ERROR', `extentY_m ${extentY} inconsistent with (height-1)*dy_m ${expectedExtentY}`);

  const elevRange = scanMinMax([input.elevation_m]);

  const channels = CHANNELS.map((ch) => ({
    ...ch,
    expected_length: n,
    description: ch.name === 'elevation_m'
      ? 'Stage29 elevation at grid nodes (m); scientific coordinates kept 1:1'
      : `Stage29 derived scalar field ${ch.source_field} at grid nodes`,
  }));

  const frameChannels = {};
  for (const ch of CHANNELS) frameChannels[ch.name] = fieldValue(input, ch.source_field);

  const extraScalarFields = {};
  for (const name of EXTRA_SCALAR_FIELDS) {
    if (input.scalar_fields && Array.isArray(input.scalar_fields[name])) {
      assertNumberArray(input.scalar_fields[name], n, 'LAYOUT_ERROR', `scalar_fields.${name}`);
      extraScalarFields[name] = input.scalar_fields[name];
    }
  }

  const payload = {
    schema_version: 'stage35-visualization-v1',
    scene_id: 'stage29-static-dem',
    process_id: PROCESS_ID,
    process_name: PROCESS_NAME,
    status: 'available',
    source: buildSource({
      stage: 29,
      branch: context.branch,
      commit_sha: context.commit_sha,
      source_path: context.source_path,
      source_schema: EXPECTED_SCHEMA,
      file_sha256: context.file_sha256,
      truth_label: EXPECTED_TRUTH,
    }),
    geometry: {
      grid_layout: 'grid_nodes',
      width: grid.width,
      height: grid.height,
      dx_m: grid.dx_m,
      dy_m: grid.dy_m,
      origin: { x_m: assertNumber(grid.xOrigin_m, 'MISSING_FIELD', 'grid.xOrigin_m'), y_m: assertNumber(grid.yOrigin_m, 'MISSING_FIELD', 'grid.yOrigin_m') },
      horizontal_extent_m: { x: extentX, y: extentY },
      vertical_extent_m: { min: elevRange.min, max: elevRange.max },
      coordinate_system: `${grid.horizontalCrs || 'local meters'}; vertical datum ${grid.verticalDatum || 'unspecified'}`,
      vertical_exaggeration: 1,
      x_coordinates_m: grid.xCoordinates_m,
      y_coordinates_m: grid.yCoordinates_m,
    },
    physical_time: {
      start_s: 0,
      end_s: 0,
      dt_s: 0,
      time_scale: 1,
      frame_count: 1,
      time_basis: 'static_single_state_no_time_evolution',
    },
    animation_time: { fps: 30, frame_count: 1, duration_s: 1 / 30 },
    channels,
    frames: [
      {
        frame_index: 0,
        physical_time_s: 0,
        animation_time_s: 0,
        channels: frameChannels,
        ledger_snapshot: null,
        source_step: null,
        interpolated: false,
      },
    ],
    ledger: {
      status: 'unavailable',
      unit: null,
      initial: null,
      input: null,
      output: null,
      erosion: null,
      deposition: null,
      final: null,
      residual: null,
      closure_equation: null,
      note: 'Stage29 payload has no erosion/deposition mass-conservation ledger. fill_summary only records depression filling diagnostics and is kept in process_metadata.',
    },
    authenticity: {
      truth_label: EXPECTED_TRUTH,
      calibration_status: 'STATIC_DEM_PIPELINE_ONLY_NOT_CALIBRATED_EROSION',
      limitations: [
        'Stage29 is a static DEM analysis / visualization pipeline; no erosion time evolution is represented.',
        'Real DEM is a 17x17 Copernicus GLO-90 sample around Mount Rainier; not a calibrated geomorphology model.',
        'Non-uniform grid: dx=190.332348 m, dy=276.35 m; node control areas differ from equal-weight sample envelope.',
        'Contributing area is geometric D8 catchment area, not water discharge.',
        'No physical validation or engineering validation.',
      ],
    },
    provenance: buildProvenance(context.file_sha256),
    process_metadata: {
      adapter: { name: 'stage29_adapter', version: ADAPTER_VERSION },
      upstream_schema: input.schema,
      upstream_generated_at: input.generated_at ?? null,
      upstream_source: input.source ?? null,
      fill_summary: input.fill_summary ?? null,
      display_convention: input.display_convention ?? null,
      grid_metadata: {
        samplingLayout: grid.samplingLayout,
        cellCountX: grid.cellCountX ?? grid.width - 1,
        cellCountY: grid.cellCountY ?? grid.height - 1,
        cellArea_m2: grid.cellArea_m2 ?? null,
        rowOrder: grid.rowOrder ?? null,
        boundaryPolicy: grid.boundaryPolicy ?? null,
        nodata: grid.nodata ?? null,
        bounds: grid.bounds ?? null,
      },
      codes: input.codes ?? null,
      extra_scalar_fields: extraScalarFields,
      extra_scalar_fields_note: 'These upstream scalar fields exist in Stage29 payload but are not part of stage35 channel identity registry v1; preserved verbatim here so no upstream field is dropped.',
      non_uniform_grid_note: 'x_coordinates_m / y_coordinates_m preserved; geometry must not be resampled to a uniform grid by the presentation layer.',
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
