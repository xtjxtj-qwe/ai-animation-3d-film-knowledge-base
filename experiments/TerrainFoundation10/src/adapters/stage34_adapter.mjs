// Stage34 / ERO-06 adapter: 1D one-line shoreline + beach profile + wave + transport + ledger
// (20 frames) -> stage35-visualization-v1.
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

export const PROCESS_ID = 'stage34';
export const PROCESS_NAME = 'Stage34 / ERO-06 one-line shoreline change, wave-driven longshore transport and beach profile';
export const EXPECTED_SCHEMA = 'stage34-coastal-v1';
export const EXPECTED_TRUTH = 'P2_EMPIRICAL_PROCESS';
export const DEFAULT_BRANCH = 'archive/stage34-ero-06';
export const DEFAULT_COMMIT = 'e7b162db3f4c109bdf2e70613b036bd52eaf1685';
export const DEFAULT_SOURCE_PATH = 'experiments/TerrainFoundation09/outputs/example_viz_short.json';
export const ANIMATION_FPS = 4; // 20 frames -> 5.0 s

const CHANNELS = [
  { name: 'shoreline_xs_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'shoreline.xs', display_transform: 'identity' },
  { name: 'shoreline_erosion_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'shoreline.erosion', display_transform: 'identity' },
  { name: 'shoreline_deposition_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'shoreline.deposition', display_transform: 'identity' },
  { name: 'shoreline_dxs_m', units: 'm', layout: 'cell', truth: 'PHYSICS', source_field: 'shoreline.dxs', display_transform: 'identity' },
  { name: 'beach_profile_xc_m', units: 'm', layout: 'profile_points', truth: 'PHYSICS', source_field: 'beach_profile.xc', display_transform: 'identity' },
  { name: 'beach_profile_z_m', units: 'm', layout: 'profile_points', truth: 'PHYSICS', source_field: 'beach_profile.z', display_transform: 'identity' },
  { name: 'wave_hs_m', units: 'm', layout: 'scalar', truth: 'PHYSICS', source_field: 'wave_conditions.Hs', display_transform: 'identity' },
  { name: 'wave_theta_wave_deg', units: 'deg', layout: 'scalar', truth: 'PHYSICS', source_field: 'wave_conditions.theta_wave_deg', display_transform: 'identity' },
  { name: 'wave_alpha_b_deg', units: 'deg', layout: 'scalar', truth: 'PHYSICS', source_field: 'wave_conditions.alpha_b_deg', display_transform: 'identity' },
  { name: 'transport_q_bulk_m3_s', units: 'm^3/s', layout: 'face', truth: 'PHYSICS', source_field: 'transport.Q_bulk', display_transform: 'identity' },
];

function checkLedgerClosure(L, label) {
  for (const k of ['V_initial', 'V_in_boundary', 'V_out_boundary', 'V_source_in', 'V_sink_out', 'V_erosion', 'V_deposition', 'V_profile_change', 'V_error', 'V_final']) {
    assertNumber(L[k], 'MISSING_FIELD', `${label}.${k}`);
  }
  const expected = L.V_initial + L.V_in_boundary - L.V_out_boundary + L.V_source_in - L.V_sink_out;
  assertCondition(Math.abs(L.V_final - expected - L.V_error) <= 1e-6 * Math.max(1, Math.abs(expected) + Math.abs(L.V_final)), 'LEDGER_INCONSISTENT', `${label} closure V_final ${L.V_final} != expected ${expected} + error ${L.V_error}`);
}

export function adapt(input, context = {}) {
  requireContext(context, ['branch', 'commit_sha', 'source_path', 'file_sha256']);
  assertCondition(input && typeof input === 'object', 'INVALID_INPUT', 'Stage34 input must be an object');
  assertCondition(input.schema === EXPECTED_SCHEMA, 'SCHEMA_MISMATCH', `Stage34 schema ${JSON.stringify(input.schema)} != ${EXPECTED_SCHEMA}`);
  assertTruthLabel(input.truth_label, EXPECTED_TRUTH);

  assertCondition(Array.isArray(input.frames) && input.frames.length > 1, 'MISSING_FIELD', 'Stage34 frames missing');
  const frames = input.frames;
  const f0 = frames[0];
  assertCondition(f0 && typeof f0 === 'object', 'LAYOUT_ERROR', 'Stage34 frame[0] invalid');
  const g0 = f0.grid;
  assertCondition(g0 && typeof g0 === 'object', 'MISSING_FIELD', 'Stage34 frame.grid missing');
  assertCondition(Number.isInteger(g0.n) && g0.n > 1, 'LAYOUT_ERROR', 'frame.grid.n must be integer > 1');
  const n = g0.n;
  assertNumber(g0.dy, 'UNIT_ERROR', 'frame.grid.dy');
  assertCondition(g0.dy > 0, 'UNIT_ERROR', 'frame.grid.dy must be positive meters');
  const y0 = assertNumber(g0.y0, 'MISSING_FIELD', 'frame.grid.y0');

  const profLen = Array.isArray(f0.beach_profile && f0.beach_profile.xc) ? f0.beach_profile.xc.length : -1;
  assertCondition(profLen > 1, 'LAYOUT_ERROR', 'beach_profile.xc missing or too short');

  const outFrames = frames.map((f, idx) => {
    assertCondition(f && typeof f === 'object', 'LAYOUT_ERROR', `frames[${idx}] invalid`);
    assertCondition(f.schema === EXPECTED_SCHEMA, 'SCHEMA_MISMATCH', `frames[${idx}].schema ${JSON.stringify(f.schema)} != ${EXPECTED_SCHEMA}`);
    assertCondition(f.time && typeof f.time === 'object', 'MISSING_FIELD', `frames[${idx}].time missing`);
    assertCondition(f.time.frame === idx, 'LAYOUT_ERROR', `frames[${idx}].time.frame ${f.time.frame} != ${idx}`);
    const t = assertNumber(f.time.t, 'UNIT_ERROR', `frames[${idx}].time.t`);
    assertNumber(f.time.dt, 'UNIT_ERROR', `frames[${idx}].time.dt`);
    if (idx > 0) assertCondition(t > frames[idx - 1].time.t, 'TIME_ORDER', `frame time.t not strictly increasing at frame ${idx}`);
    assertCondition(f.grid && f.grid.n === n, 'LAYOUT_ERROR', `frames[${idx}].grid.n ${f.grid && f.grid.n} != ${n}`);
    assertCondition(f.grid && f.grid.dy === g0.dy, 'UNIT_ERROR', `frames[${idx}].grid.dy ${f.grid && f.grid.dy} != ${g0.dy}`);

    const sh = f.shoreline;
    assertCondition(sh && typeof sh === 'object', 'MISSING_FIELD', `frames[${idx}].shoreline missing`);
    for (const k of ['xs', 'erosion', 'deposition', 'dxs']) assertNumberArray(sh[k], n, 'LAYOUT_ERROR', `frames[${idx}].shoreline.${k}`);

    const bp = f.beach_profile;
    assertCondition(bp && typeof bp === 'object', 'MISSING_FIELD', `frames[${idx}].beach_profile missing`);
    assertNumberArray(bp.xc, profLen, 'LAYOUT_ERROR', `frames[${idx}].beach_profile.xc`);
    assertNumberArray(bp.z, profLen, 'LAYOUT_ERROR', `frames[${idx}].beach_profile.z`);
    assertCondition(bp.xc.every((v, i, a) => i === 0 || v > a[i - 1]), 'LAYOUT_ERROR', `frames[${idx}].beach_profile.xc must be strictly increasing`);

    const wc = f.wave_conditions;
    assertCondition(wc && typeof wc === 'object', 'MISSING_FIELD', `frames[${idx}].wave_conditions missing`);
    for (const k of ['Hs', 'theta_wave_deg', 'alpha_b_deg']) {
      assertCondition(Object.prototype.hasOwnProperty.call(wc, k), 'MISSING_FIELD', `frames[${idx}].wave_conditions.${k} missing`);
      assertNumber(wc[k], 'UNIT_ERROR', `frames[${idx}].wave_conditions.${k}`);
    }

    const tr = f.transport;
    assertCondition(tr && typeof tr === 'object', 'MISSING_FIELD', `frames[${idx}].transport missing`);
    assertNumberArray(tr.Q_bulk, n + 1, 'LAYOUT_ERROR', `frames[${idx}].transport.Q_bulk`);

    const L = f.sediment_ledger;
    assertCondition(L && typeof L === 'object', 'MISSING_FIELD', `frames[${idx}].sediment_ledger missing`);
    checkLedgerClosure(L, `frames[${idx}].sediment_ledger`);

    return {
      frame_index: idx,
      physical_time_s: t,
      animation_time_s: idx / ANIMATION_FPS,
      channels: {
        shoreline_xs_m: sh.xs,
        shoreline_erosion_m: sh.erosion,
        shoreline_deposition_m: sh.deposition,
        shoreline_dxs_m: sh.dxs,
        beach_profile_xc_m: bp.xc,
        beach_profile_z_m: bp.z,
        wave_hs_m: wc.Hs,
        wave_theta_wave_deg: wc.theta_wave_deg,
        wave_alpha_b_deg: wc.alpha_b_deg,
        transport_q_bulk_m3_s: tr.Q_bulk,
      },
      ledger_snapshot: {
        initial: L.V_initial,
        input: L.V_in_boundary + L.V_source_in,
        output: L.V_out_boundary + L.V_sink_out,
        erosion: L.V_erosion,
        deposition: L.V_deposition,
        final: L.V_final,
        residual: L.V_error,
        profile_change: L.V_profile_change,
        solids: L.solids,
        mass: L.mass,
        steps: L.steps,
      },
      source_step: idx,
      interpolated: false,
    };
  });

  assertCondition(f0.time.t0 === 0, 'TIME_ORDER', `frame.time.t0 expected 0, got ${f0.time.t0}`);
  const dtFrame = f0.time.dt;
  assertCondition(dtFrame > 0, 'UNIT_ERROR', 'frame.time.dt must be positive');

  const topL = input.ledger;
  assertCondition(topL && typeof topL === 'object', 'MISSING_FIELD', 'Stage34 ledger missing');
  checkLedgerClosure(topL, 'ledger');

  const zRange = scanMinMax(frames.map((f) => f.beach_profile.z));
  const xsRange = scanMinMax(frames.map((f) => f.shoreline.xs));
  const extentY = (n - 1) * g0.dy;

  const channels = CHANNELS.map((ch) => ({
    ...ch,
    ...(ch.layout === 'cell' ? { expected_length: n } : {}),
    ...(ch.layout === 'face' ? { expected_length: n + 1 } : {}),
    ...(ch.layout === 'profile_points' ? { expected_length: profLen } : {}),
    description: `Stage34 ${ch.source_field} (${ch.units})`,
  }));

  const payload = {
    schema_version: 'stage35-visualization-v1',
    scene_id: 'stage34-coastal-shoreline-1d',
    process_id: PROCESS_ID,
    process_name: PROCESS_NAME,
    status: 'available',
    source: buildSource({
      stage: 34,
      branch: context.branch,
      commit_sha: context.commit_sha,
      source_path: context.source_path,
      source_schema: EXPECTED_SCHEMA,
      file_sha256: context.file_sha256,
      truth_label: EXPECTED_TRUTH,
    }),
    geometry: buildGeometry1D({
      gridLayout: '1d_shoreline',
      width: n,
      dx_m: g0.dy,
      originX: y0,
      originY: 0,
      extentX: extentY,
      verticalMin: zRange.min,
      verticalMax: zRange.max,
      coordinateSystem: `1D alongshore y in meters (n=${n}, y0=${y0}, dy=${g0.dy}); shoreline cross-shore displacement xs in meters; beach profile xc/z in meters`,
      verticalExaggeration: 1,
    }),
    physical_time: {
      start_s: outFrames[0].physical_time_s,
      end_s: outFrames[outFrames.length - 1].physical_time_s,
      dt_s: dtFrame,
      time_scale: 1,
      frame_count: frames.length,
      time_basis: `physical_time_s from frame.time.t; t0=${f0.time.t0}; frame interval dt=${dtFrame} s; ${g0.boundary_left}/${g0.boundary_right} boundaries`,
    },
    animation_time: { fps: ANIMATION_FPS, frame_count: frames.length, duration_s: frames.length / ANIMATION_FPS },
    channels,
    frames: outFrames,
    ledger: {
      status: 'available',
      unit: 'm^3',
      initial: topL.V_initial,
      input: topL.V_in_boundary + topL.V_source_in,
      output: topL.V_out_boundary + topL.V_sink_out,
      erosion: topL.V_erosion,
      deposition: topL.V_deposition,
      final: topL.V_final,
      residual: topL.V_error,
      closure_equation: 'initial + input - output = final + residual (erosion/deposition are gross process volumes, not closure terms)',
      note: 'Bulk volume proxy V = Dc * dy * xs (m^3). solids (factor 0.6) and mass (rho_s 2650 kg/m^3) are separate ledgers kept in process_metadata.ledger_raw; do not mix bulk/solid/mass units.',
    },
    authenticity: {
      truth_label: EXPECTED_TRUTH,
      calibration_status: 'UNCALIBRATED_SYNTHETIC_WAVE_TEACHING',
      limitations: [
        ...(Array.isArray(f0.limitations) ? f0.limitations : []),
        'Stage34 V14 cross-stage geometry mapping remains PARTIAL (disclosed limitation); it is not physics validation.',
        'Beach profile is a geometry layer driven by the one-line model, not a hydrodynamic simulation (is_hydrodynamic=false).',
        'No physical validation or engineering validation.',
      ],
    },
    provenance: buildProvenance(context.file_sha256),
    process_metadata: {
      adapter: { name: 'stage34_adapter', version: ADAPTER_VERSION },
      config_id: input.config_id ?? null,
      metadata: input.metadata ?? null,
      wave_conditions_first_frame: f0.wave_conditions,
      wave_series: frames.map((f) => ({ t: f.time.t, Hs: f.wave_conditions.Hs, theta_wave_deg: f.wave_conditions.theta_wave_deg, alpha_b_deg: f.wave_conditions.alpha_b_deg, interpolated_from: f.wave_conditions.interpolated_from ?? null })),
      transport: {
        K: f0.transport.K ?? null,
        parameters: f0.transport.parameters ?? null,
        applicability: f0.transport.applicability ?? null,
        provenance: f0.transport.provenance ?? null,
        Q_solid_first_frame: f0.transport.Q_solid ?? null,
        m_dot_first_frame: f0.transport.m_dot ?? null,
        sign_first_frame: f0.transport.sign ?? null,
        cumulative_volume_m3_last_frame: frames[frames.length - 1].transport.cumulative_volume_m3 ?? null,
        cumulative_mass_kg_last_frame: frames[frames.length - 1].transport.cumulative_mass_kg ?? null,
      },
      beach_profile_meta: {
        zones_first_frame: f0.beach_profile.zones ?? null,
        sea_level_m: f0.beach_profile.sea_level_m ?? null,
        Dc: f0.beach_profile.Dc ?? null,
        hc: f0.beach_profile.hc ?? null,
        B: f0.beach_profile.B ?? null,
        shift_convention: f0.beach_profile.shift_convention ?? null,
        shift_reference: f0.beach_profile.shift_reference ?? null,
        driven_by: f0.beach_profile.driven_by ?? null,
        is_hydrodynamic: f0.beach_profile.is_hydrodynamic ?? null,
        display_scale_x: f0.beach_profile.display_scale_x ?? null,
        display_scale_z: f0.beach_profile.display_scale_z ?? null,
      },
      ledger_raw: {
        ...topL,
        note: 'V_erosion/V_deposition are gross process volumes; closure is initial + in_boundary - out_boundary + source_in - sink_out = final + error. solids/mass are independent unit systems.',
      },
      sources: f0.sources ?? null,
      frame_provenance: f0.provenance ?? null,
      frame_authenticity: f0.authenticity ?? null,
      shoreline_xs_range_m: { min: xsRange.min, max: xsRange.max },
      units: f0.units ?? null,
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
