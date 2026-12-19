// WP-02 adapter tests: for each of the six adapters:
//   1 valid real input (build + stage35 validation PASS)
//   2 missing field
//   3 unit or layout error
//   4 hash tamper
//   5 truth label drift
// plus payload round-trip validation for every generated payload.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AdapterError,
  EXPERIMENT_ROOT,
  REPO_ROOT,
  sha256Buffer,
  sha256Hex,
  validatePayload,
} from '../src/adapters/common.mjs';
import * as stage29 from '../src/adapters/stage29_adapter.mjs';
import * as stage30 from '../src/adapters/stage30_research_adapter.mjs';
import * as stage31 from '../src/adapters/stage31_adapter.mjs';
import * as stage32 from '../src/adapters/stage32_adapter.mjs';
import * as stage33 from '../src/adapters/stage33_adapter.mjs';
import * as stage34 from '../src/adapters/stage34_adapter.mjs';
import { ADAPTERS } from '../src/adapters/index.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GENERATED_AT = '2026-12-19T00:00:00.000Z';
const results = [];
const payloadSummaries = [];

function record(id, name, fn) {
  try {
    const detail = fn();
    results.push({ id, name, status: 'PASS', detail: detail ?? 'ok' });
  } catch (e) {
    results.push({ id, name, status: 'FAIL', detail: e && e.message ? e.message : String(e), code: e && e.code ? e.code : null });
  }
}

function expectAdapterError(fn, expectedCodes) {
  try {
    fn();
  } catch (e) {
    if (!(e instanceof AdapterError)) throw new Error(`expected AdapterError, got ${e && e.name}: ${e && e.message}`);
    if (expectedCodes && !expectedCodes.includes(e.code)) {
      throw new Error(`expected error code ${expectedCodes.join('|')}, got ${e.code}: ${e.message}`);
    }
    return { code: e.code, message: e.message };
  }
  throw new Error('expected adapter to reject input, but it succeeded');
}

function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

function loadJson(rel) {
  const abs = path.join(REPO_ROOT, rel);
  const raw = fs.readFileSync(abs);
  return { abs, raw, sha256: sha256Buffer(raw), json: JSON.parse(raw.toString('utf8')) };
}

function ctxFor(rel, extra = {}) {
  const f = loadJson(rel);
  return {
    file_sha256: f.sha256,
    branch: extra.branch || 'test-branch',
    commit_sha: extra.commit_sha || '0123456789abcdef0123456789abcdef01234567',
    source_path: rel,
    generated_at: GENERATED_AT,
    ...extra,
  };
}

function assertValid(payload, label) {
  const res = validatePayload(payload);
  if (res.status !== 'PASS') throw new Error(`${label} failed stage35 validation: ${res.errors.slice(0, 6).join('; ')}`);
  return res;
}

function summarize(payload) {
  return {
    process_id: payload.process_id,
    status: payload.status,
    truth_label: payload.authenticity.truth_label,
    frames: payload.frames.length,
    channels: payload.channels.length,
    source_data_hash: payload.source.source_data_hash,
    payload_hash: payload.provenance.payload_hash,
  };
}

// ---------------------------------------------------------------- Stage29
const s29File = loadJson(stage29.DEFAULT_SOURCE_PATH);
const s29Ctx = ctxFor(stage29.DEFAULT_SOURCE_PATH, { branch: stage29.DEFAULT_BRANCH, commit_sha: stage29.DEFAULT_COMMIT });

record('A29-V', 'stage29 valid real input -> unified payload PASS', () => {
  const p = stage29.adapt(clone(s29File.json), s29Ctx);
  const res = assertValid(p, 'stage29');
  if (p.geometry.grid_layout !== 'grid_nodes' || p.geometry.width !== 17 || p.geometry.height !== 17) throw new Error('grid_nodes 17x17 not preserved');
  if (p.geometry.dx_m !== 190.332348 || p.geometry.dy_m !== 276.35) throw new Error('non-uniform dx/dy not preserved');
  if (!Array.isArray(p.geometry.x_coordinates_m) || p.geometry.x_coordinates_m.length !== 17) throw new Error('x_coordinates_m missing');
  if (p.frames[0].channels.elevation_m.length !== 289) throw new Error('elevation length != 289');
  payloadSummaries.push(summarize(p));
  return { checks: res.checks.length, hash: p.provenance.payload_hash };
});

record('A29-N1', 'stage29 missing field rejected', () => {
  const bad = clone(s29File.json);
  delete bad.scalar_fields.slope_deg;
  return expectAdapterError(() => stage29.adapt(bad, s29Ctx), ['MISSING_FIELD']);
});

record('A29-N2', 'stage29 layout error rejected', () => {
  const bad = clone(s29File.json);
  bad.grid.samplingLayout = 'cell_centered';
  return expectAdapterError(() => stage29.adapt(bad, s29Ctx), ['LAYOUT_ERROR']);
});

record('A29-N3', 'stage29 unit error rejected', () => {
  const bad = clone(s29File.json);
  bad.grid.dx_m = -190.332348;
  return expectAdapterError(() => stage29.adapt(bad, s29Ctx), ['UNIT_ERROR']);
});

record('A29-N4', 'stage29 hash tamper rejected', () => expectAdapterError(() => stage29.adaptFromFile(s29File.abs, { expected_sha256: '0'.repeat(64) }), ['HASH_MISMATCH']));

record('A29-N5', 'stage29 truth drift rejected', () => {
  const bad = clone(s29File.json);
  bad.truthfulness_level = 'P3_PHYSICS_VALIDATED';
  return expectAdapterError(() => stage29.adapt(bad, s29Ctx), ['TRUTH_DRIFT']);
});

// ---------------------------------------------------------------- Stage30
const s30Dir = path.join(REPO_ROOT, 'experiments/TerrainFoundation05');
const s30DocsCheck = loadJson(stage30.DEFAULT_SOURCE_PATH);
const s30Input = { docs_check: s30DocsCheck.json, documents: stage30.loadStage30Documents(s30Dir) };
const s30Ctx = ctxFor(stage30.DEFAULT_SOURCE_PATH, { branch: stage30.DEFAULT_BRANCH, commit_sha: stage30.DEFAULT_COMMIT });

record('A30-V', 'stage30 valid real research input -> research_only payload PASS', () => {
  const p = stage30.adapt(clone(s30Input), s30Ctx);
  const res = assertValid(p, 'stage30');
  if (p.status !== 'research_only' || p.frames.length !== 0 || p.channels.length !== 0) throw new Error('research_only shape wrong');
  if (p.geometry.grid_layout !== 'none') throw new Error('research geometry must be none');
  if (p.authenticity.truth_label !== 'R0_RESEARCH') throw new Error('truth must be R0_RESEARCH');
  const gaps = p.process_metadata.gaps.map((g) => g.id);
  for (const id of ['GAP-208', 'GAP-214']) if (!gaps.includes(id)) throw new Error(`missing ${id}`);
  payloadSummaries.push(summarize(p));
  return { checks: res.checks.length, gaps: gaps.length, tools: p.process_metadata.tools.length };
});

record('A30-N1', 'stage30 missing field rejected', () => {
  const bad = clone(s30Input);
  delete bad.docs_check.truthfulness_level;
  return expectAdapterError(() => stage30.adapt(bad, s30Ctx), ['MISSING_FIELD']);
});

record('A30-N2', 'stage30 layout/numeric claim rejected', () => {
  const bad = clone(s30Input);
  bad.declared_geometry = { grid_layout: 'cell_centered' };
  return expectAdapterError(() => stage30.adapt(bad, s30Ctx), ['RESEARCH_LAYOUT_MUST_BE_NONE']);
});

record('A30-N2b', 'stage30 numeric channel claim rejected', () => {
  const bad = clone(s30Input);
  bad.declared_channels = [{ name: 'elevation_m', units: 'cm', layout: 'cell' }];
  return expectAdapterError(() => stage30.adapt(bad, s30Ctx), ['RESEARCH_NO_NUMERIC_CHANNELS']);
});

record('A30-N3', 'stage30 document hash tamper rejected', () => {
  const bad = clone(s30Input);
  bad.documents[0].content += '\nTAMPERED';
  return expectAdapterError(() => stage30.adapt(bad, s30Ctx), ['DOC_HASH_MISMATCH']);
});

record('A30-N4', 'stage30 file hash tamper rejected', () => expectAdapterError(() => stage30.adaptFromFile(s30DocsCheck.abs, { expected_sha256: 'f'.repeat(64) }), ['HASH_MISMATCH']));

record('A30-N5', 'stage30 truth drift rejected', () => {
  const bad = clone(s30Input);
  bad.docs_check.truthfulness_level = 'P2_EMPIRICAL_PROCESS';
  return expectAdapterError(() => stage30.adapt(bad, s30Ctx), ['TRUTH_DRIFT']);
});

// ---------------------------------------------------------------- Stage31
const s31File = loadJson(stage31.DEFAULT_SOURCE_PATH);
const s31Ctx = ctxFor(stage31.DEFAULT_SOURCE_PATH, { branch: stage31.DEFAULT_BRANCH, commit_sha: stage31.DEFAULT_COMMIT });

record('A31-V', 'stage31 valid real input -> unified payload PASS', () => {
  const p = stage31.adapt(clone(s31File.json), s31Ctx);
  const res = assertValid(p, 'stage31');
  if (p.frames.length !== 1) throw new Error('stage31 must be single frame (no fake time axis)');
  if (p.frames[0].channels.elevation_before_m.length !== 30) throw new Error('grid size != 30');
  if (p.ledger.status !== 'available' || Math.abs(p.ledger.final - 19000) > 1e-6) throw new Error('ledger mismatch');
  payloadSummaries.push(summarize(p));
  return { checks: res.checks.length, hash: p.provenance.payload_hash };
});

record('A31-N1', 'stage31 missing field rejected', () => {
  const bad = clone(s31File.json);
  delete bad.fields.fs;
  return expectAdapterError(() => stage31.adapt(bad, s31Ctx), ['MISSING_FIELD']);
});

record('A31-N2', 'stage31 layout error rejected', () => {
  const bad = clone(s31File.json);
  bad.grid.samplingLayout = 'grid_nodes';
  return expectAdapterError(() => stage31.adapt(bad, s31Ctx), ['LAYOUT_ERROR']);
});

record('A31-N3', 'stage31 unit error rejected', () => {
  const bad = clone(s31File.json);
  bad.grid.cellArea_m2 = 1;
  return expectAdapterError(() => stage31.adapt(bad, s31Ctx), ['UNIT_ERROR']);
});

record('A31-N4', 'stage31 internal elevation hash tamper rejected', () => {
  const bad = clone(s31File.json);
  bad.fields.elevation_before_m[0] += 1;
  return expectAdapterError(() => stage31.adapt(bad, s31Ctx), ['HASH_MISMATCH']);
});

record('A31-N5', 'stage31 truth drift rejected', () => {
  const bad = clone(s31File.json);
  bad.truthfulness_level = 'P1_KINEMATIC_MASS_TRANSFER';
  return expectAdapterError(() => stage31.adapt(bad, s31Ctx), ['TRUTH_DRIFT']);
});

// ---------------------------------------------------------------- Stage32
const s32File = loadJson(stage32.DEFAULT_SOURCE_PATH);
const s32StepFile = loadJson(stage32.DEFAULT_STEP_LEDGER_PATH);
const s32Ctx = ctxFor(stage32.DEFAULT_SOURCE_PATH, {
  branch: stage32.DEFAULT_BRANCH,
  commit_sha: stage32.DEFAULT_COMMIT,
  stepLedgers: s32StepFile.json,
  stepLedgersMeta: { path: stage32.DEFAULT_STEP_LEDGER_PATH, sha256: s32StepFile.sha256 },
});

record('A32-V', 'stage32 valid real input -> unified payload PASS (7 real snapshots)', () => {
  const p = stage32.adapt(clone(s32File.json), s32Ctx);
  const res = assertValid(p, 'stage32');
  if (p.frames.length !== 7) throw new Error('expected 7 real snapshots');
  if (p.frames.some((f) => f.interpolated)) throw new Error('stage32 must not mark frames interpolated');
  if (p.frames[0].channels.sand_thickness_m.length !== 400) throw new Error('grid != 400');
  if (p.frames[6].physical_time_s !== 36000) throw new Error('last physical time != 36000');
  if (p.ledger.status !== 'available' || Math.abs(p.ledger.final - 27178.48502117246) > 1e-6) throw new Error('ledger mismatch');
  if (p.frames[6].ledger_snapshot.step !== 120) throw new Error('last frame ledger step != 120');
  payloadSummaries.push(summarize(p));
  return { checks: res.checks.length, frames: p.frames.length, hash: p.provenance.payload_hash };
});

record('A32-N1', 'stage32 missing field rejected', () => {
  const bad = clone(s32File.json);
  delete bad.ledger;
  return expectAdapterError(() => stage32.adapt(bad, s32Ctx), ['MISSING_FIELD']);
});

record('A32-N2', 'stage32 layout error rejected', () => {
  const bad = clone(s32File.json);
  bad.grid.samplingLayout = 'grid_nodes';
  return expectAdapterError(() => stage32.adapt(bad, s32Ctx), ['LAYOUT_ERROR']);
});

record('A32-N3', 'stage32 unit error rejected', () => {
  const bad = clone(s32File.json);
  bad.grid.dy_m = 31;
  return expectAdapterError(() => stage32.adapt(bad, s32Ctx), ['UNIT_ERROR']);
});

record('A32-N4', 'stage32 internal grid hash tamper rejected', () => {
  const bad = clone(s32File.json);
  bad.snapshots[0].bedElevation_m[0] += 1;
  return expectAdapterError(() => stage32.adapt(bad, s32Ctx), ['HASH_MISMATCH']);
});

record('A32-N5', 'stage32 truth drift rejected', () => {
  const bad = clone(s32File.json);
  bad.truthfulness = 'P3_PHYSICS_VALIDATED';
  return expectAdapterError(() => stage32.adapt(bad, s32Ctx), ['TRUTH_DRIFT']);
});

record('A32-N6', 'stage32 step ledger time mismatch rejected', () => {
  const badStep = clone(s32StepFile.json);
  badStep.two_d.single_east['19'].time_s += 1;
  return expectAdapterError(() => stage32.adapt(clone(s32File.json), { ...s32Ctx, stepLedgers: badStep }), ['LEDGER_INCONSISTENT']);
});

// ---------------------------------------------------------------- Stage33
const s33File = loadJson(stage33.DEFAULT_SOURCE_PATH);
const s33Ctx = ctxFor(stage33.DEFAULT_SOURCE_PATH, { branch: stage33.DEFAULT_BRANCH, commit_sha: stage33.DEFAULT_COMMIT });

record('A33-V', 'stage33 valid real input -> unified payload PASS (60 frames, 14 channels incl. V_ice)', () => {
  const p = stage33.adapt(clone(s33File.json), s33Ctx);
  const res = assertValid(p, 'stage33');
  if (p.frames.length !== 60) throw new Error('expected 60 frames');
  if (p.channels.length !== 14 || !p.channels.some((c) => c.name === 'V_ice')) throw new Error('expected 14 channels including V_ice');
  if (p.geometry.grid_layout !== '1d_profile' || p.geometry.width !== 61) throw new Error('1D profile geometry wrong');
  if (p.physical_time.start_s !== 200 || p.physical_time.end_s !== 12000) throw new Error('physical time wrong');
  if (p.ledger.status !== 'conceptual') throw new Error('Stage33 ledger must be conceptual');
  payloadSummaries.push(summarize(p));
  return { checks: res.checks.length, frames: p.frames.length, channels: p.channels.length };
});

record('A33-N1', 'stage33 missing field rejected', () => {
  const bad = clone(s33File.json);
  delete bad.frames[0].channels.z_b;
  return expectAdapterError(() => stage33.adapt(bad, s33Ctx), ['MISSING_FIELD']);
});

record('A33-N2', 'stage33 unit error rejected', () => {
  const bad = clone(s33File.json);
  bad.data_channels[0].units = 'cm';
  return expectAdapterError(() => stage33.adapt(bad, s33Ctx), ['UNIT_ERROR']);
});

record('A33-N2b', 'stage33 layout error rejected', () => {
  const bad = clone(s33File.json);
  bad.frames[0].channels.q_def = bad.frames[0].channels.q_def.slice(0, 61);
  return expectAdapterError(() => stage33.adapt(bad, s33Ctx), ['LAYOUT_ERROR']);
});

record('A33-N3', 'stage33 hash tamper rejected', () => expectAdapterError(() => stage33.adaptFromFile(s33File.abs, { expected_sha256: '1'.repeat(64) }), ['HASH_MISMATCH']));

record('A33-N4', 'stage33 truth drift rejected', () => {
  const bad = clone(s33File.json);
  bad.truth_label = 'P1_KINEMATIC_MASS_TRANSFER';
  return expectAdapterError(() => stage33.adapt(bad, s33Ctx), ['TRUTH_DRIFT']);
});

// ---------------------------------------------------------------- Stage34
const s34File = loadJson(stage34.DEFAULT_SOURCE_PATH);
const s34Ctx = ctxFor(stage34.DEFAULT_SOURCE_PATH, { branch: stage34.DEFAULT_BRANCH, commit_sha: stage34.DEFAULT_COMMIT });

record('A34-V', 'stage34 valid real input -> unified payload PASS (20 frames)', () => {
  const p = stage34.adapt(clone(s34File.json), s34Ctx);
  const res = assertValid(p, 'stage34');
  if (p.frames.length !== 20) throw new Error('expected 20 frames');
  if (p.channels.length !== 10) throw new Error('expected 10 channels');
  if (p.geometry.grid_layout !== '1d_shoreline' || p.geometry.width !== 41) throw new Error('1D shoreline geometry wrong');
  if (p.frames[0].channels.transport_q_bulk_m3_s.length !== 42) throw new Error('Q_bulk face length != 42');
  if (p.frames[0].channels.beach_profile_xc_m.length !== 17) throw new Error('profile length != 17');
  if (p.ledger.status !== 'available' || p.ledger.final !== 0) throw new Error('ledger mismatch');
  payloadSummaries.push(summarize(p));
  return { checks: res.checks.length, frames: p.frames.length };
});

record('A34-N1', 'stage34 missing field rejected', () => {
  const bad = clone(s34File.json);
  delete bad.frames[0].wave_conditions.Hs;
  return expectAdapterError(() => stage34.adapt(bad, s34Ctx), ['MISSING_FIELD']);
});

record('A34-N2', 'stage34 unit error rejected', () => {
  const bad = clone(s34File.json);
  bad.frames[0].grid.dy = 0;
  return expectAdapterError(() => stage34.adapt(bad, s34Ctx), ['UNIT_ERROR']);
});

record('A34-N2b', 'stage34 layout error rejected', () => {
  const bad = clone(s34File.json);
  bad.frames[0].shoreline.xs = bad.frames[0].shoreline.xs.slice(0, 40);
  return expectAdapterError(() => stage34.adapt(bad, s34Ctx), ['LAYOUT_ERROR']);
});

record('A34-N3', 'stage34 hash tamper rejected', () => expectAdapterError(() => stage34.adaptFromFile(s34File.abs, { expected_sha256: '2'.repeat(64) }), ['HASH_MISMATCH']));

record('A34-N4', 'stage34 truth drift rejected', () => {
  const bad = clone(s34File.json);
  bad.truth_label = 'P3_PHYSICS_VALIDATED';
  return expectAdapterError(() => stage34.adapt(bad, s34Ctx), ['TRUTH_DRIFT']);
});

// ---------------------------------------------------------------- built payload round-trip
record('A-ROUNDTRIP', 'all 6 built payload files round-trip validate PASS', () => {
  const reportPath = path.join(EXPERIMENT_ROOT, 'outputs', 'payloads', 'build_report.json');
  if (!fs.existsSync(reportPath)) throw new Error('build_report.json not found; run scripts/build_payloads.mjs first');
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  if (report.adapters.length !== 6) throw new Error('expected 6 adapters in build report');
  for (const a of report.adapters) {
    const p = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, a.output_path), 'utf8'));
    const res = validatePayload(p);
    if (res.status !== 'PASS') throw new Error(`${a.key} round-trip validation failed: ${res.errors.slice(0, 5).join('; ')}`);
    const fileSha = sha256Hex(fs.readFileSync(path.join(REPO_ROOT, a.output_path), 'utf8'));
    if (fileSha !== a.output_file_sha256) throw new Error(`${a.key} output file sha mismatch`);
    if (p.provenance.payload_hash !== a.payload_hash) throw new Error(`${a.key} payload hash mismatch`);
  }
  return { adapters: report.adapters.length };
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
const summary = { schema: 'stage35-wp02-adapter-tests-v1', generated_at: new Date().toISOString(), total: results.length, passed, failed, results, payload_summaries: payloadSummaries };
fs.mkdirSync(path.join(EXPERIMENT_ROOT, 'outputs'), { recursive: true });
fs.writeFileSync(path.join(EXPERIMENT_ROOT, 'outputs', 'wp02_adapter_tests.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
console.log(`SUMMARY total=${results.length} passed=${passed} failed=${failed}`);
for (const r of results) if (r.status === 'FAIL') console.log(`FAIL ${r.id} ${r.name}: ${r.detail}`);
process.exitCode = failed ? 1 : 0;
