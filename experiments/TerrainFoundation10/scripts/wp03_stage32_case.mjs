// WP-03: Stage32 primary validation case.
// Reads the Stage32 unified payload (built by stage32_adapter from archived Stage32 output),
// verifies scientific integrity against real snapshots, and emits scene spec, profiles,
// per-frame ledgers, checks and manifest. No solver is run here and no frame is interpolated.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256Hex, validatePayload } from '../src/adapters/common.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(HERE, '..');
const REPO = path.resolve(EXP, '../..');
const OUT = path.join(EXP, 'outputs', 'wp03');
fs.mkdirSync(OUT, { recursive: true });

const payloadPath = path.join(EXP, 'outputs', 'payloads', 'stage32_payload.json');
const raw = fs.readFileSync(payloadPath, 'utf8');
const payload = JSON.parse(raw);
const checks = [];
function check(id, cond, detail) {
  checks.push({ id, status: cond ? 'PASS' : 'FAIL', detail: String(detail) });
  if (!cond) console.error(`FAIL ${id}: ${detail}`);
}

const validation = validatePayload(payload);
check('S32-01', validation.status === 'PASS', `stage35 validator ${validation.status} (${validation.checks.length} checks)`);
check('S32-02', payload.process_id === 'stage32' && payload.status === 'available', `process=${payload.process_id} status=${payload.status}`);
check('S32-03', payload.authenticity.truth_label === 'P2_EMPIRICAL_PROCESS', payload.authenticity.truth_label);
check('S32-04', payload.source.source_data_hash === '4f1378680f91fc3f5c67210f05d9b3755c0aa821ef077642311e5376fe73757b', payload.source.source_data_hash);
check('S32-05', payload.provenance.parent_hash === payload.source.source_data_hash, 'parent_hash == source hash');

const g = payload.geometry;
const n = g.width * g.height;
const cellArea = g.dx_m * g.dy_m;
check('S32-06', g.grid_layout === 'cell_centered' && g.width === 20 && g.height === 20, `${g.grid_layout} ${g.width}x${g.height}`);
check('S32-07', g.dx_m === 10 && g.dy_m === 30 && cellArea === 300, `dx=${g.dx_m} dy=${g.dy_m} cellArea=${cellArea}`);
check('S32-08', g.horizontal_extent_m.x === 190 && g.horizontal_extent_m.y === 570, JSON.stringify(g.horizontal_extent_m));

const frames = payload.frames;
check('S32-09', frames.length === 7, `frames=${frames.length}`);
check('S32-10', frames.every((f) => f.interpolated === false), 'all frames real snapshots (interpolated=false)');
check('S32-11', frames.every((f, i) => i === 0 || f.physical_time_s > frames[i - 1].physical_time_s), 'physical time strictly increasing');
check('S32-12', JSON.stringify(frames.map((f) => f.source_step)) === JSON.stringify([0, 20, 40, 60, 80, 100, 120]), JSON.stringify(frames.map((f) => f.source_step)));
check('S32-13', JSON.stringify(frames.map((f) => f.physical_time_s)) === JSON.stringify([0, 6000, 12000, 18000, 24000, 30000, 36000]), JSON.stringify(frames.map((f) => f.physical_time_s)));

// Per-frame ledger + volume recomputation from sand thickness (m * m^2 = m^3).
const frameLedgers = [];
const tolerances = [];
for (const f of frames) {
  const ch = f.channels;
  const sandVol = ch.sand_thickness_m.reduce((a, b) => a + b, 0) * cellArea;
  const L = f.ledger_snapshot;
  const diffVol = Math.abs(sandVol - L.final);
  const closure = L.initial + L.input - L.output - L.final;
  const diffClosure = Math.abs(closure - L.residual);
  tolerances.push({ frame: f.frame_index, diffVol, diffClosure });
  check(`S32-14-${f.frame_index}`, diffVol <= 1e-6, `sand volume ${sandVol.toFixed(6)} vs ledger.final ${L.final.toFixed(6)} diff ${diffVol.toExponential(3)}`);
  check(`S32-15-${f.frame_index}`, diffClosure <= 1e-6, `closure ${closure.toExponential(3)} vs residual ${L.residual.toExponential(3)} diff ${diffClosure.toExponential(3)}`);
  const ero = ch.erosion_m;
  const dep = ch.deposition_m;
  check(`S32-16-${f.frame_index}`, ero.every((v) => v >= 0) && dep.every((v) => v >= 0), 'erosion/deposition non-negative');
  check(`S32-17-${f.frame_index}`, ero.every((v, i) => v === 0 || dep[i] === 0), 'erosion/deposition mutually exclusive per cell');
  check(`S32-18-${f.frame_index}`, ch.surface_elevation_m.every((v, i) => Math.abs(v - (ch.bed_elevation_m[i] + ch.sand_thickness_m[i])) <= 1e-12), 'surface = bed + sand');
  frameLedgers.push({
    frame_index: f.frame_index,
    source_step: f.source_step,
    physical_time_s: f.physical_time_s,
    animation_time_s: f.animation_time_s,
    interpolated: f.interpolated,
    sand_volume_from_channel_m3: sandVol,
    ledger_snapshot: L,
    volume_abs_diff_m3: diffVol,
    closure_abs_diff_m3: diffClosure,
    erosion_volume_from_channel_m3: ero.reduce((a, b) => a + b, 0) * cellArea,
    deposition_volume_from_channel_m3: dep.reduce((a, b) => a + b, 0) * cellArea,
    max_erosion_m: Math.max(...ero),
    max_deposition_m: Math.max(...dep),
    centroid_x_m: ch.centroid_x_m,
    centroid_y_m: ch.centroid_y_m,
    wind_from_deg: ch.wind_from_deg,
    wind_toward_deg: ch.wind_toward_deg,
    flux_max_kg_m_s: Math.max(...ch.flux_magnitude_kg_m_s),
  });
}
const topL = payload.ledger;
const topClosure = topL.initial + topL.input - topL.output - topL.final;
check('S32-19', Math.abs(topClosure - topL.residual) <= 1e-6, `top ledger closure ${topClosure.toExponential(3)} vs residual ${topL.residual.toExponential(3)}`);
check('S32-20', Math.abs(topL.final - frames[6].ledger_snapshot.final) <= 1e-6, `top final ${topL.final} == last frame final ${frames[6].ledger_snapshot.final}`);
check('S32-21', Math.abs(topL.initial - frameLedgers[0].sand_volume_from_channel_m3) <= 1e-6, 'initial volume == frame 0 sand volume');

// Per-frame profiles sampled from the real grid channels (no new physics).
const profiles = [];
for (const f of frames) {
  const ch = f.channels;
  const along = [];
  for (let i = 0; i < g.width; i++) {
    const idx = 10 * g.width + i; // j=10 row
    along.push({
      distance_m: i * g.dx_m,
      x_m: g.origin.x_m + i * g.dx_m,
      y_m: g.origin.y_m + 10 * g.dy_m,
      i,
      j: 10,
      bed_elevation_m: ch.bed_elevation_m[idx],
      sand_thickness_m: ch.sand_thickness_m[idx],
      surface_elevation_m: ch.surface_elevation_m[idx],
      erosion_m: ch.erosion_m[idx],
      deposition_m: ch.deposition_m[idx],
    });
  }
  const cross = [];
  for (let j = 0; j < g.height; j++) {
    const idx = j * g.width + 10; // i=10 column
    cross.push({
      distance_m: j * g.dy_m,
      x_m: g.origin.x_m + 10 * g.dx_m,
      y_m: g.origin.y_m + j * g.dy_m,
      i: 10,
      j,
      bed_elevation_m: ch.bed_elevation_m[idx],
      sand_thickness_m: ch.sand_thickness_m[idx],
      surface_elevation_m: ch.surface_elevation_m[idx],
      erosion_m: ch.erosion_m[idx],
      deposition_m: ch.deposition_m[idx],
    });
  }
  profiles.push({ frame_index: f.frame_index, source_step: f.source_step, physical_time_s: f.physical_time_s, alongWind: along, crossWind: cross });
}

// Compare last-frame sampled profiles with upstream stored final profiles.
const upstream = JSON.parse(fs.readFileSync(path.join(REPO, 'experiments/TerrainFoundation07/data/stage32_visualization_payload.json'), 'utf8'));
let profileMaxDiff = 0;
for (const key of ['alongWind', 'crossWind']) {
  for (const pt of upstream.profiles[key]) {
    const idx = pt.j * g.width + pt.i;
    const ch = frames[6].channels;
    profileMaxDiff = Math.max(profileMaxDiff, Math.abs(ch.bed_elevation_m[idx] - pt.bedElevation_m), Math.abs(ch.sand_thickness_m[idx] - pt.sandThickness_m));
  }
}
check('S32-22', profileMaxDiff === 0, `last-frame sampled profiles vs upstream stored profiles max diff ${profileMaxDiff}`);

// 3D scene specification derived from payload geometry/channels only.
const sceneSpec = {
  schema: 'stage35-stage32-scene-spec-v1',
  scene_id: payload.scene_id,
  process_id: payload.process_id,
  payload_path: 'experiments/TerrainFoundation10/outputs/payloads/stage32_payload.json',
  payload_hash: payload.provenance.payload_hash,
  truth_label: payload.authenticity.truth_label,
  coordinate_mapping: {
    world_x: 'x_m (0..190 m), grid i=0..19, dx=10 m',
    world_y: 'y_m (0..570 m), grid j=0..19, dy=30 m',
    world_z: 'elevation_m (bed + sand), vertical exaggeration = 1 (no exaggeration)',
    scientific_scale: 1,
    display_scale_note: 'display transforms/colour ramps must never modify channel values; any visual exaggeration is recorded separately and must stay 1 for this case',
  },
  grid: { width: g.width, height: g.height, dx_m: g.dx_m, dy_m: g.dy_m, cell_centered: true, vertex_count_per_layer: n },
  layers: [
    { name: 'bed_surface', source_channel: 'bed_elevation_m', layout: 'cell', truth: 'PHYSICS', render: 'mesh_surface', colour_ramp: 'bed_elevation' },
    { name: 'sand_layer', source_channel: 'sand_thickness_m', layout: 'cell', truth: 'PHYSICS', render: 'separate_thickness_mesh_above_bed', note: 'independent geometry, not merged into bed' },
    { name: 'surface_elevation', source_channel: 'surface_elevation_m', layout: 'cell', truth: 'DERIVED', render: 'mesh_surface', note: 'bed + sand derived in adapter' },
    { name: 'erosion_layer', source_channel: 'erosion_m', layout: 'cell', truth: 'DERIVED', render: 'difference_surface_red', note: 'per-snapshot thickness loss, frame 0 = 0 by definition' },
    { name: 'deposition_layer', source_channel: 'deposition_m', layout: 'cell', truth: 'DERIVED', render: 'difference_surface_blue', note: 'per-snapshot thickness gain, frame 0 = 0 by definition' },
    { name: 'wind_arrow', source_channel: 'wind_from_deg / wind_toward_deg', layout: 'scalar', truth: 'PHYSICS', render: '3d_arrow', note: 'from 270 deg toward 90 deg (eastward transport)' },
    { name: 'centroid_marker', source_channel: 'centroid_x_m / centroid_y_m', layout: 'scalar', truth: 'DERIVED', render: 'sphere_marker' },
    { name: 'profile_line', source_channel: 'process_metadata.profiles.alongWind', layout: 'profile_points', truth: 'PHYSICS', render: 'polyline_at_y=300m' },
  ],
  timeline: {
    frame_count: frames.length,
    physical_times_s: frames.map((f) => f.physical_time_s),
    animation_times_s: frames.map((f) => f.animation_time_s),
    fps: payload.animation_time.fps,
    duration_s: payload.animation_time.duration_s,
    interpolation: 'none (7 real snapshots)',
  },
  ledger_hud: {
    status: payload.ledger.status,
    unit: payload.ledger.unit,
    initial: payload.ledger.initial,
    final: payload.ledger.final,
    residual: payload.ledger.residual,
    closure_equation: payload.ledger.closure_equation,
  },
  authenticity: payload.authenticity,
  source: payload.source,
};

fs.writeFileSync(path.join(OUT, 'stage32_frame_ledgers.json'), JSON.stringify({
  schema: 'stage35-stage32-frame-ledgers-v1',
  payload_hash: payload.provenance.payload_hash,
  cell_area_m2: cellArea,
  ledger: topL,
  frames: frameLedgers,
}, null, 2) + '\n', 'utf8');

fs.writeFileSync(path.join(OUT, 'stage32_profiles.json'), JSON.stringify({
  schema: 'stage35-stage32-profiles-v1',
  payload_hash: payload.provenance.payload_hash,
  note: 'Per-frame profiles sampled from real grid channels (j=10 along-wind row, i=10 cross-wind column); last frame matches upstream stored profiles exactly.',
  upstream_profile_max_abs_diff: profileMaxDiff,
  frames: profiles,
}, null, 2) + '\n', 'utf8');

fs.writeFileSync(path.join(OUT, 'stage32_scene_spec.json'), JSON.stringify(sceneSpec, null, 2) + '\n', 'utf8');

const passed = checks.filter((c) => c.status === 'PASS').length;
const failed = checks.filter((c) => c.status === 'FAIL').length;
const manifest = {
  schema: 'stage35-wp03-stage32-case-manifest-v1',
  generated_at: new Date().toISOString(),
  primary_case: 'Stage32 / ERO-04 aeolian dune real snapshots',
  payload_path: 'experiments/TerrainFoundation10/outputs/payloads/stage32_payload.json',
  payload_file_sha256: sha256Hex(raw),
  payload_hash: payload.provenance.payload_hash,
  source_data_hash: payload.source.source_data_hash,
  truth_label: payload.authenticity.truth_label,
  frames: frames.length,
  real_snapshots_only: true,
  interpolated_frames: frames.filter((f) => f.interpolated).length,
  channels: payload.channels.map((c) => ({ name: c.name, units: c.units, layout: c.layout, truth: c.truth })),
  ledger: topL,
  outputs: {
    scene_spec: 'experiments/TerrainFoundation10/outputs/wp03/stage32_scene_spec.json',
    profiles: 'experiments/TerrainFoundation10/outputs/wp03/stage32_profiles.json',
    frame_ledgers: 'experiments/TerrainFoundation10/outputs/wp03/stage32_frame_ledgers.json',
    checks: 'experiments/TerrainFoundation10/outputs/wp03/stage32_checks.json',
    viewer: 'experiments/TerrainFoundation10/visualization/threejs/stage35_viewer.html',
    screenshots_dir: 'experiments/TerrainFoundation10/outputs/wp04/screenshots',
  },
  checks_total: checks.length,
  checks_passed: passed,
  checks_failed: failed,
  profile_max_abs_diff_vs_upstream: profileMaxDiff,
  max_volume_diff_m3: Math.max(...tolerances.map((t) => t.diffVol)),
  max_closure_diff_m3: Math.max(...tolerances.map((t) => t.diffClosure)),
};
fs.writeFileSync(path.join(OUT, 'stage32_checks.json'), JSON.stringify({ schema: 'stage35-wp03-stage32-checks-v1', total: checks.length, passed, failed, checks }, null, 2) + '\n', 'utf8');
fs.writeFileSync(path.join(OUT, 'stage32_case_manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

const logLines = [
  `[WP-03] Stage32 primary case run`,
  `time=${manifest.generated_at}`,
  `payload=${manifest.payload_path}`,
  `payload_hash=${manifest.payload_hash}`,
  `source_hash=${manifest.source_data_hash}`,
  `truth=${manifest.truth_label}`,
  `frames=${frames.length} (interpolated=0)`,
  `checks=${passed}/${checks.length} PASS, failed=${failed}`,
  `max_volume_diff_m3=${manifest.max_volume_diff_m3}`,
  `max_closure_diff_m3=${manifest.max_closure_diff_m3}`,
  `profile_max_abs_diff_vs_upstream=${profileMaxDiff}`,
];
fs.writeFileSync(path.join(OUT, 'wp03_run.txt'), logLines.join('\n') + '\n', 'utf8');
console.log(logLines.join('\n'));
process.exitCode = failed ? 1 : 0;
