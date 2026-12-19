// WP-06 data preparation: builds the Remotion lesson dataset strictly from the real
// stage35-visualization-v1 payloads and cross-engine evidence. No values are invented or
// resampled: every number shown in the animation comes from this generated JSON.
// Usage: node scripts/wp06_prepare.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validatePayload } from '../visualization/schema/validate_payload.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const sha256File = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const readJson = (p) => JSON.parse(fs.readFileSync(path.resolve(ROOT, p), 'utf8'));

const payloadRel = 'outputs/payloads/stage32_payload.json';
const payloadAbs = path.resolve(ROOT, payloadRel);
const payload = readJson(payloadRel);
const validation = validatePayload(payload);
if (validation.status !== 'PASS') {
  console.error('stage32 payload failed validation', validation.errors.slice(0, 5));
  process.exit(1);
}
const payloadSha = sha256File(payloadAbs);
const manifest = readJson('outputs/wp03/stage32_case_manifest.json');
if (manifest.payload_file_sha256 !== payloadSha) throw new Error('stage32 payload file hash drifted from WP-03 manifest');

const g = payload.geometry;
const frames = payload.frames.map((f) => ({
  frame_index: f.frame_index,
  source_step: f.source_step,
  physical_time_s: f.physical_time_s,
  animation_time_s: f.animation_time_s,
  interpolated: f.interpolated,
  channels: {
    bed_elevation_m: f.channels.bed_elevation_m,
    sand_thickness_m: f.channels.sand_thickness_m,
    surface_elevation_m: f.channels.surface_elevation_m,
    erosion_m: f.channels.erosion_m,
    deposition_m: f.channels.deposition_m,
    flux_magnitude_kg_m_s: f.channels.flux_magnitude_kg_m_s,
    wind_from_deg: f.channels.wind_from_deg,
    wind_toward_deg: f.channels.wind_toward_deg,
    centroid_x_m: f.channels.centroid_x_m,
    centroid_y_m: f.channels.centroid_y_m,
  },
  ledger_snapshot: f.ledger_snapshot,
}));

// Catalog of all six adapted stages (real values read from built payloads).
const CATALOG_FILES = [
  ['stage29_payload.json', '无时间演化（单帧静态地形与填洼）'],
  ['stage30_research_payload.json', '研究阶段：无求解器、无帧、无通道'],
  ['stage31_payload.json', '单步前后态（不虚构时间轴）'],
  ['stage32_payload.json', '风成输运真实快照（主案例）'],
  ['stage33_payload.json', '1D 冰流剖面 60 帧（教学近似，账本 conceptual）'],
  ['stage34_payload.json', '1D 岸线变化 20 帧（教学近似）'],
];
const catalog = CATALOG_FILES.map(([file, note]) => {
  const p = readJson(path.join('outputs/payloads', file));
  return {
    file,
    process_id: p.process_id,
    process_name: p.process_name,
    truth_label: p.authenticity.truth_label,
    status: p.status,
    frame_count: p.frames.length,
    channel_count: p.channels.length,
    ledger_status: p.ledger.status,
    payload_hash: p.provenance.payload_hash,
    source_data_hash: p.source.source_data_hash,
    source_stage: p.source.stage,
    source_schema: p.source.source_schema,
    note,
  };
});

const pm = payload.process_metadata;
const ce = readJson('outputs/wp05/cross_engine_comparison.json');
const qa = readJson('outputs/wp04/wp04_qa.json');

// Visual assets: read-only copies of real engine outputs (hash recorded).
const assetDefs = [
  { id: 'cycles_frame06', from: 'outputs/wp05/cycles_stage32_frame06.png', to: 'cycles_stage32_frame06.png', origin: 'Blender 4.5.10 LTS Cycles GPU render, frame 6 (WP-05)' },
  { id: 'threejs_frame06', from: 'outputs/wp04/screenshots/stage32_frame06_profile.png', to: 'threejs_stage32_frame06.png', origin: 'Three.js WebGL2 viewer screenshot, frame 6 with profile (WP-04)' },
];
const publicDir = path.resolve(ROOT, 'visualization/remotion/public');
fs.mkdirSync(publicDir, { recursive: true });
const visualAssets = assetDefs.map((a) => {
  const src = path.resolve(ROOT, a.from);
  const dst = path.join(publicDir, a.to);
  fs.copyFileSync(src, dst);
  const s1 = sha256File(src);
  const s2 = sha256File(dst);
  if (s1 !== s2) throw new Error('asset copy hash mismatch: ' + a.id);
  return { id: a.id, file: a.to, source_path: a.from, sha256: s2, bytes: fs.statSync(dst).size, origin: a.origin };
});

const lesson = {
  schema: 'stage35-wp06-lesson-data-v1',
  generated_at: new Date().toISOString(),
  source: {
    payload_path: rel(payloadAbs),
    payload_file_sha256: payloadSha,
    payload_hash: payload.provenance.payload_hash,
    source_data_hash: payload.source.source_data_hash,
    parent_hash: payload.provenance.parent_hash,
    exporter_version: payload.provenance.exporter_version,
    payload_generated_at: payload.provenance.generated_at,
    source_stage: payload.source.stage,
    source_branch: payload.source.branch,
    source_commit_sha: payload.source.commit_sha,
    source_path: payload.source.source_path,
    source_schema: payload.source.source_schema,
    process_id: payload.process_id,
    process_name: payload.process_name,
    status: payload.status,
  },
  truth: {
    truth_label: payload.authenticity.truth_label,
    calibration_status: payload.authenticity.calibration_status,
    limitations: payload.authenticity.limitations,
  },
  geometry: {
    width: g.width,
    height: g.height,
    dx_m: g.dx_m,
    dy_m: g.dy_m,
    origin_x_m: g.origin.x_m,
    origin_y_m: g.origin.y_m,
    extent_x_m: g.horizontal_extent_m.x,
    extent_y_m: g.horizontal_extent_m.y,
    z_min_m: g.vertical_extent_m.min,
    z_max_m: g.vertical_extent_m.max,
    vertical_exaggeration: g.vertical_exaggeration,
    cell_area_m2: pm.grid.cellArea_m2,
  },
  time: {
    physical_start_s: payload.physical_time.start_s,
    physical_end_s: payload.physical_time.end_s,
    snapshot_interval_s: payload.physical_time.dt_s,
    solver_dt_s: pm.numerical.dt_s,
    solver_steps: pm.numerical.steps,
    frame_count: payload.physical_time.frame_count,
    snapshot_times_s: payload.physical_time.snapshot_times_s || frames.map((f) => f.physical_time_s),
    animation: payload.animation_time,
  },
  conditions: {
    scenario: pm.scenario,
    wind: pm.wind,
    parameters: pm.parameters,
    numerical: pm.numerical,
    transport: pm.transport,
    migration: pm.migration,
    grid: pm.grid,
  },
  channels: payload.channels.map((c) => ({ name: c.name, units: c.units, layout: c.layout, truth: c.truth, description: c.description })),
  ledger: payload.ledger,
  frames,
  profile: {
    j: 10,
    y_m: 300,
    row: (payload.process_metadata.profiles && payload.process_metadata.profiles.alongWind) ? payload.process_metadata.profiles.alongWind.map((r) => ({ x_m: r.x_m, y_m: r.y_m, bedElevation_m: r.bedElevation_m, sandThickness_m: r.sandThickness_m })) : null,
  },
  catalog,
  cross_engine: {
    threejs: {
      qa_total: qa.summary.total,
      qa_passed: qa.summary.passed,
      qa_failed: qa.summary.failed,
      renderer: qa.final_state.renderer_type,
      display_scale: qa.final_state.display_scale,
      vertical_exaggeration: qa.final_state.vertical_exaggeration,
      evidence: 'experiments/TerrainFoundation10/outputs/wp04/wp04_qa.json',
    },
    blender: {
      version: ce.engines.blender.version,
      validation_total: ce.engines.blender.validation_summary.total,
      validation_passed: ce.engines.blender.validation_summary.passed,
      validation_failed: ce.engines.blender.validation_summary.failed,
      blend_sha256: ce.engines.blender.blend_sha256,
      evidence: 'experiments/TerrainFoundation10/outputs/wp05/blender_validate_report.json',
    },
    cycles: {
      engine: ce.engines.cycles.engine,
      device_used: ce.engines.cycles.device_used,
      device_names: ce.engines.cycles.device_names,
      compute_device_type: ce.engines.cycles.compute_device_type,
      samples: ce.engines.cycles.samples,
      denoiser: ce.engines.cycles.denoiser,
      resolution: ce.engines.cycles.resolution,
      view_transform: ce.engines.cycles.view_transform,
      look: ce.engines.cycles.look,
    },
    comparison: {
      total: ce.summary.total,
      passed: ce.summary.passed,
      failed: ce.summary.failed,
      observed_max_diff: ce.observed_max_diff,
      tolerance: ce.tolerance,
      evidence: 'experiments/TerrainFoundation10/outputs/wp05/cross_engine_comparison.json',
    },
  },
  visual_assets: visualAssets,
};

const lessonOut = path.resolve(ROOT, 'visualization/remotion/src/lesson_data.json');
fs.writeFileSync(lessonOut, JSON.stringify(lesson) + '\n');

const wp06Dir = path.resolve(ROOT, 'outputs/wp06');
fs.mkdirSync(wp06Dir, { recursive: true });
const dataManifest = {
  schema: 'stage35-wp06-lesson-data-manifest-v1',
  generated_at: lesson.generated_at,
  lesson_data_path: rel(lessonOut),
  lesson_data_sha256: sha256File(lessonOut),
  lesson_data_bytes: fs.statSync(lessonOut).size,
  source_payload_path: rel(payloadAbs),
  source_payload_file_sha256: payloadSha,
  source_payload_hash: payload.provenance.payload_hash,
  source_data_hash: payload.source.source_data_hash,
  truth_label: payload.authenticity.truth_label,
  frames: frames.length,
  real_snapshots_only: frames.every((f) => f.interpolated === false),
  interpolated_frames: frames.filter((f) => f.interpolated).length,
  channels: lesson.channels.map((c) => c.name),
  visual_assets: visualAssets,
  catalog: catalog.map((c) => ({ process_id: c.process_id, truth_label: c.truth_label, status: c.status, frames: c.frame_count })),
  note: 'All animation values are read from this JSON, which is extracted from the validated stage32 payload. No value is synthesized, interpolated or smoothed for display.',
};
fs.writeFileSync(path.join(wp06Dir, 'lesson_data_manifest.json'), JSON.stringify(dataManifest, null, 2) + '\n');
console.log('WP06_PREPARE_OK', JSON.stringify({ lesson_bytes: dataManifest.lesson_data_bytes, frames: frames.length, catalog: catalog.length, assets: visualAssets.length, lesson_sha256: dataManifest.lesson_data_sha256 }));
