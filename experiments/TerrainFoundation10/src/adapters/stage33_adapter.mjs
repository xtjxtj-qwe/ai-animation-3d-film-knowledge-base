// Stage33 / ERO-05 adapter: 1D glacier/erosion 60-frame teaching payload -> stage35-visualization-v1.
// Physical time (200..12000 s) and presentation animation time are kept separate. Upstream keeps
// V_ice as an extra channel outside its 13-channel identity table; Stage35 preserves it as a 14th
// declared channel so no upstream field is dropped.
import {
  ADAPTER_VERSION,
  assertCondition,
  assertNumber,
  assertNumberArray,
  assertTruthLabel,
  buildGeometry1D,
  buildProvenance,
  buildSource,
  finalizePayload,
  readUpstream,
  requireContext,
  scanMinMax,
} from './common.mjs';

export const PROCESS_ID = 'stage33';
export const PROCESS_NAME = 'Stage33 / ERO-05 1D glacier-ice and bedrock erosion teaching model (60 frames)';
export const EXPECTED_SCHEMA = 'stage33-visualization-v1';
export const EXPECTED_TRUTH = 'P2_TEACHING_APPROXIMATION';
export const DEFAULT_BRANCH = 'learning/terrain-foundation-08';
export const DEFAULT_COMMIT = 'aa18371ac9c8e5e337bd9c74988d6278c521f034';
export const DEFAULT_SOURCE_PATH = 'experiments/TerrainFoundation08/outputs/visualization/m6_demo_visualization.json';
export const ANIMATION_FPS = 12; // 60 frames -> 5.0 s, consistent with acceleration_ratio=2400 (upstream frame_duration_s=0.2 conflicts; see metadata)

const CHANNELS = [
  { name: 'z_b', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'frames[].channels.z_b', display_transform: 'identity' },
  { name: 's', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'frames[].channels.s', display_transform: 'identity' },
  { name: 'H', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'frames[].channels.H', display_transform: 'identity' },
  { name: 'q_def', units: 'm^2/s', layout: 'face', truth: 'PHYSICS', source_field: 'frames[].channels.q_def', display_transform: 'identity' },
  { name: 'q_slide', units: 'm^2/s', layout: 'face', truth: 'PHYSICS', source_field: 'frames[].channels.q_slide', display_transform: 'identity' },
  { name: 'u_b', units: 'm/s', layout: 'cell', truth: 'PHYSICS', source_field: 'frames[].channels.u_b', display_transform: 'identity' },
  { name: 'SMB', units: 'm/s', layout: 'cell', truth: 'PHYSICS', source_field: 'frames[].channels.SMB', display_transform: 'identity' },
  { name: 'z_ELA', units: 'm', layout: 'scalar', truth: 'PHYSICS', source_field: 'frames[].channels.z_ELA', display_transform: 'identity' },
  { name: 'erosion_rate', units: 'm/s', layout: 'cell', truth: 'PHYSICS', source_field: 'frames[].channels.erosion_rate', display_transform: 'identity' },
  { name: 'delta_z_b', units: 'm', layout: 'cell', truth: 'DERIVED', source_field: 'frames[].channels.delta_z_b', display_transform: 'identity' },
  { name: 'V_transit', units: 'm^3', layout: 'scalar', truth: 'CONCEPTUAL_LEDGER', source_field: 'frames[].channels.V_transit', display_transform: 'identity' },
  { name: 'V_deposit', units: 'm^3', layout: 'categories', truth: 'CONCEPTUAL_LEDGER', source_field: 'frames[].channels.V_deposit', display_transform: 'identity' },
  { name: 'V_export', units: 'm^3', layout: 'scalar', truth: 'CONCEPTUAL_LEDGER', source_field: 'frames[].channels.V_export', display_transform: 'identity' },
  { name: 'V_ice', units: 'm^3', layout: 'scalar', truth: 'PHYSICS', source_field: 'frames[].channels.V_ice', display_transform: 'identity' },
];

function validateChannelValue(ch, v, n, label) {
  if (ch.layout === 'cell') {
    assertNumberArray(v, n, 'LAYOUT_ERROR', label);
  } else if (ch.layout === 'face') {
    assertNumberArray(v, n + 1, 'LAYOUT_ERROR', label);
  } else if (ch.layout === 'scalar') {
    assertNumber(v, 'LAYOUT_ERROR', label);
  } else if (ch.layout === 'categories') {
    assertCondition(v && typeof v === 'object' && !Array.isArray(v), 'LAYOUT_ERROR', `${label} must be a categories object`);
    for (const k of ['ground', 'lateral', 'terminal', 'outwash']) {
      assertNumber(v[k], 'LAYOUT_ERROR', `${label}.${k}`);
    }
  }
}

export function adapt(input, context = {}) {
  requireContext(context, ['branch', 'commit_sha', 'source_path', 'file_sha256']);
  assertCondition(input && typeof input === 'object', 'INVALID_INPUT', 'Stage33 input must be an object');
  assertCondition(input.schema_version === EXPECTED_SCHEMA, 'SCHEMA_MISMATCH', `Stage33 schema ${JSON.stringify(input.schema_version)} != ${EXPECTED_SCHEMA}`);
  assertTruthLabel(input.truth_label, EXPECTED_TRUTH);

  const gd = input.grid_definition;
  assertCondition(gd && typeof gd === 'object', 'MISSING_FIELD', 'Stage33 grid_definition is missing');
  assertCondition(gd.dimension === 1, 'LAYOUT_ERROR', `Stage33 grid_definition.dimension must be 1, got ${JSON.stringify(gd.dimension)}`);
  assertCondition(Number.isInteger(gd.n) && gd.n > 1, 'LAYOUT_ERROR', 'grid_definition.n must be integer > 1');
  assertNumberArray(gd.x, gd.n, 'LAYOUT_ERROR', 'grid_definition.x');
  assertCondition(gd.x.every((v, i, a) => i === 0 || v > a[i - 1]), 'LAYOUT_ERROR', 'grid_definition.x must be strictly increasing');
  assertNumber(gd.dx, 'UNIT_ERROR', 'grid_definition.dx');
  assertCondition(gd.dx > 0, 'UNIT_ERROR', 'grid_definition.dx must be positive meters');
  assertCondition(Math.abs((gd.x[gd.n - 1] - gd.x[0]) - (gd.n - 1) * gd.dx) <= 1e-6 * Math.max(1, (gd.n - 1) * gd.dx), 'LAYOUT_ERROR', 'grid_definition.x extent inconsistent with dx*(n-1)');
  const n = gd.n;

  // Upstream 13 data_channels must match the 13 identity channels exactly (V_ice is extra in upstream).
  assertCondition(Array.isArray(input.data_channels) && input.data_channels.length === 13, 'MISSING_FIELD', 'Stage33 data_channels must contain 13 declared channels');
  const upstreamNames = input.data_channels.map((c) => c.name);
  for (const ch of CHANNELS.slice(0, 13)) {
    assertCondition(upstreamNames.includes(ch.name), 'MISSING_FIELD', `Stage33 data_channels missing ${ch.name}`);
    const upCh = input.data_channels.find((c) => c.name === ch.name);
    assertCondition(upCh.units === ch.units, 'UNIT_ERROR', `Stage33 channel ${ch.name} units ${JSON.stringify(upCh.units)} != expected ${ch.units}`);
    assertCondition(upCh.layout === ch.layout, 'LAYOUT_ERROR', `Stage33 channel ${ch.name} layout ${JSON.stringify(upCh.layout)} != expected ${ch.layout}`);
  }

  assertCondition(Array.isArray(input.frames) && input.frames.length > 1, 'MISSING_FIELD', 'Stage33 frames missing');
  const frames = input.frames;
  const pt = input.physical_time;
  assertCondition(pt && typeof pt === 'object', 'MISSING_FIELD', 'Stage33 physical_time missing');
  assertNumber(pt.t_start_s, 'MISSING_FIELD', 'physical_time.t_start_s');
  assertNumber(pt.t_end_s, 'MISSING_FIELD', 'physical_time.t_end_s');
  const dtS = assertNumber(pt.dt_ice_s, 'MISSING_FIELD', 'physical_time.dt_ice_s');
  assertCondition(dtS > 0, 'UNIT_ERROR', 'physical_time.dt_ice_s must be positive');

  const zArrays = [];
  const sArrays = [];
  const upstreamAnimTimes = [];
  const outFrames = frames.map((f, idx) => {
    assertCondition(f && typeof f === 'object', 'LAYOUT_ERROR', `frames[${idx}] is not an object`);
    assertCondition(f.frame_index === idx, 'LAYOUT_ERROR', `frames[${idx}].frame_index ${f.frame_index} != ${idx}`);
    assertNumber(f.physical_time_s, 'UNIT_ERROR', `frames[${idx}].physical_time_s`);
    assertNumber(f.animation_time_s, 'UNIT_ERROR', `frames[${idx}].animation_time_s`);
    assertCondition(typeof f.interpolated === 'boolean', 'LAYOUT_ERROR', `frames[${idx}].interpolated must be boolean`);
    if (idx > 0) assertCondition(f.physical_time_s > frames[idx - 1].physical_time_s, 'TIME_ORDER', `physical_time_s not strictly increasing at frame ${idx}`);
    const chs = f.channels;
    assertCondition(chs && typeof chs === 'object', 'MISSING_FIELD', `frames[${idx}].channels missing`);
    for (const ch of CHANNELS) {
      assertCondition(Object.prototype.hasOwnProperty.call(chs, ch.name), 'MISSING_FIELD', `frames[${idx}].channels missing ${ch.name}`);
      validateChannelValue(ch, chs[ch.name], n, `frames[${idx}].channels.${ch.name}`);
    }
    zArrays.push(chs.z_b);
    sArrays.push(chs.s);
    upstreamAnimTimes.push(f.animation_time_s);
    const channelsCopy = {};
    for (const ch of CHANNELS) {
      channelsCopy[ch.name] = ch.layout === 'categories' ? { ...chs[ch.name] } : chs[ch.name];
    }
    return {
      frame_index: idx,
      physical_time_s: f.physical_time_s,
      animation_time_s: idx / ANIMATION_FPS,
      channels: channelsCopy,
      ledger_snapshot: f.interpolated
        ? null
        : {
            conceptual: true,
            V_transit: chs.V_transit,
            V_deposit: { ...chs.V_deposit },
            V_export: chs.V_export,
            V_ice: chs.V_ice,
            note: 'conceptual sediment ledger (V_transit/V_deposit/V_export) + ice volume V_ice; not a closed conservation ledger',
          },
      source_step: f.source_step ?? null,
      interpolated: f.interpolated,
    };
  });

  assertCondition(Math.abs(frames[0].physical_time_s - pt.t_start_s) <= 1e-9, 'TIME_ORDER', `frames[0].physical_time_s ${frames[0].physical_time_s} != physical_time.t_start_s ${pt.t_start_s}`);
  assertCondition(Math.abs(frames[frames.length - 1].physical_time_s - pt.t_end_s) <= 1e-9, 'TIME_ORDER', `last frame physical_time_s ${frames[frames.length - 1].physical_time_s} != physical_time.t_end_s ${pt.t_end_s}`);

  const range = scanMinMax([...zArrays, ...sArrays]);
  const extentX = gd.x[gd.n - 1] - gd.x[0];

  const channels = CHANNELS.map((ch) => ({
    ...ch,
    ...(ch.layout === 'cell' ? { expected_length: n } : {}),
    ...(ch.layout === 'face' ? { expected_length: n + 1 } : {}),
    description: `Stage33 ${ch.name} (${ch.units})`,
  }));

  const timeScale = input.time_scale || {};
  const animTimeUpstream = input.animation_time || {};
  const { x: gdX, ...gdWithoutX } = gd;

  const payload = {
    schema_version: 'stage35-visualization-v1',
    scene_id: 'stage33-glacier-erosion-1d',
    process_id: PROCESS_ID,
    process_name: PROCESS_NAME,
    status: 'available',
    source: buildSource({
      stage: 33,
      branch: context.branch,
      commit_sha: context.commit_sha,
      source_path: context.source_path,
      source_schema: EXPECTED_SCHEMA,
      file_sha256: context.file_sha256,
      truth_label: EXPECTED_TRUTH,
    }),
    geometry: buildGeometry1D({
      gridLayout: '1d_profile',
      width: n,
      dx_m: gd.dx,
      originX: gd.x[0],
      originY: 0,
      extentX,
      verticalMin: range.min,
      verticalMax: range.max,
      coordinateSystem: `1D x-profile in meters (x[0]=${gd.x[0]} m, dx=${gd.dx} m); vertical elevation in meters`,
      verticalExaggeration: timeScale.vertical_exaggeration === undefined ? 1 : assertNumber(timeScale.vertical_exaggeration, 'UNIT_ERROR', 'time_scale.vertical_exaggeration'),
    }),
    physical_time: {
      start_s: pt.t_start_s,
      end_s: pt.t_end_s,
      dt_s: dtS,
      time_scale: timeScale.acceleration_ratio === undefined ? 1 : assertNumber(timeScale.acceleration_ratio, 'UNIT_ERROR', 'time_scale.acceleration_ratio'),
      frame_count: frames.length,
      time_basis: `physical_time_s from upstream frames; dt_ice_s=${dtS}, dt_ero_s=${pt.dt_ero_s ?? 'n/a'}; acceleration_ratio=${timeScale.acceleration_ratio ?? 'n/a'}`,
    },
    animation_time: { fps: ANIMATION_FPS, frame_count: frames.length, duration_s: frames.length / ANIMATION_FPS },
    channels,
    frames: outFrames,
    ledger: {
      status: 'conceptual',
      unit: 'm^3',
      initial: null,
      input: null,
      output: null,
      erosion: null,
      deposition: null,
      final: null,
      residual: null,
      closure_equation: null,
      note: 'Stage33 provides only a conceptual sediment ledger (V_transit / V_deposit categories / V_export) plus ice volume V_ice; it is NOT a closed conservation ledger. No initial/input/output/erosion/deposition/final/residual values are fabricated.',
    },
    authenticity: {
      truth_label: EXPECTED_TRUTH,
      calibration_status: 'NOT_CALIBRATED_TEACHING_1D_GLACIER',
      limitations: [
        'Stage33 is a 1D teaching approximation (P2_TEACHING_APPROXIMATION); not calibrated and not physically validated.',
        'Conceptual sediment ledger (V_transit/V_deposit/V_export) must not be interpreted as a closed mass balance.',
        'Physical time and animation time are separate; animation timeline in Stage35 is idx/fps, upstream per-frame animation_time_s is preserved in process_metadata.',
        'Upstream animation_time.frame_duration_s=0.2 s conflicts with per-frame animation_time_s = physical_time_s/2400; Stage35 uses fps=12 (5 s for 60 frames) and discloses the upstream inconsistency.',
        'No physical validation or engineering validation.',
      ],
    },
    provenance: buildProvenance(context.file_sha256),
    process_metadata: {
      adapter: { name: 'stage33_adapter', version: ADAPTER_VERSION },
      model_version: input.model_version ?? null,
      solver_commit: input.solver_commit ?? null,
      parameter_set: input.parameter_set ?? null,
      grid_definition: { ...gdWithoutX, x_sample: [gd.x[0], gd.x[1], gd.x[gd.n - 1]] },
      spatial_units: input.spatial_units ?? null,
      vertical_units: input.vertical_units ?? null,
      time_scale: timeScale,
      validation_status: input.validation_status ?? null,
      upstream_animation_time: animTimeUpstream,
      upstream_frame_animation_time_s: upstreamAnimTimes,
      animation_time_note: 'Stage35 animation_time_s = frame_index / 12 (fps=12, duration 5.0 s). Upstream frame.animation_time_s = physical_time_s/2400 starts at 0.0833 s and ends at 5.0 s (one-frame offset); upstream animation_time.frame_duration_s=0.2 s implies 12 s and conflicts with acceleration_ratio=2400. This upstream inconsistency is disclosed as a GAP; physical_time_s is unchanged.',
      data_channels_upstream: input.data_channels,
      v_ice_note: 'V_ice is kept in upstream frame.channels as an extra channel outside its 13-channel identity table; Stage35 declares it as a 14th channel (PHYSICS, m^3) to avoid dropping data.',
      interpolated_frames: frames.filter((f) => f.interpolated).length,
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
