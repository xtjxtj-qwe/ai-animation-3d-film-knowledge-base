// WP-01 contract positive/negative tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePayload, computePayloadHash, CHANNEL_IDENTITY_PATH } from '../visualization/schema/validate_payload.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'outputs');

function validPayload() {
  const p = {
    schema_version: 'stage35-visualization-v1',
    scene_id: 'wp01-test-scene',
    process_id: 'stage32',
    process_name: 'Stage32 aeolian test',
    status: 'available',
    source: {
      stage: 32, branch: 'test-branch', commit_sha: 'b'.repeat(40),
      source_path: 'test/fixture.json', source_schema: 'stage32-aeolian-visualization-v1',
      source_data_hash: 'a'.repeat(64), truth_label: 'P2_EMPIRICAL_PROCESS'
    },
    geometry: {
      grid_layout: 'cell_centered', width: 2, height: 2, dx_m: 10, dy_m: 20,
      origin: { x_m: 0, y_m: 0 }, horizontal_extent_m: { x: 10, y: 20 },
      vertical_extent_m: { min: 0, max: 2 }, coordinate_system: 'test local cartesian meters', vertical_exaggeration: 1
    },
    physical_time: { start_s: 0, end_s: 100, dt_s: 100, time_scale: 1, frame_count: 2 },
    animation_time: { fps: 2, frame_count: 2, duration_s: 1 },
    channels: [{
      name: 'sand_thickness_m', units: 'm', layout: 'cell', truth: 'PHYSICS',
      source_field: 'snapshots[].sandThickness_m', display_transform: 'identity'
    }],
    frames: [
      { frame_index: 0, physical_time_s: 0, animation_time_s: 0, channels: { sand_thickness_m: [1, 1, 1, 1] }, ledger_snapshot: { status: 'available', unit: 'm^3', initial: 10, input: 0, output: 0, erosion: 0, deposition: 0, final: 10, residual: 0, closure_equation: 'final = initial + input - output - erosion + deposition' }, source_step: 0, interpolated: false },
      { frame_index: 1, physical_time_s: 100, animation_time_s: 0.5, channels: { sand_thickness_m: [0.9, 0.9, 1.1, 0.95] }, ledger_snapshot: { status: 'available', unit: 'm^3', initial: 10, input: 0, output: 0, erosion: 1, deposition: 0.5, final: 9.5, residual: 0, closure_equation: 'final = initial + input - output - erosion + deposition' }, source_step: 1, interpolated: false }
    ],
    ledger: { status: 'available', unit: 'm^3', initial: 10, input: 0, output: 0, erosion: 1, deposition: 0.5, final: 9.5, residual: 0, closure_equation: 'final = initial + input - output - erosion + deposition', note: 'fixture only' },
    authenticity: { truth_label: 'P2_EMPIRICAL_PROCESS', calibration_status: 'uncalibrated', limitations: ['fixture only; not a model result'] },
    provenance: { parent_hash: 'a'.repeat(64), payload_hash: '', exporter_version: 'wp01-test', generated_at: '2026-12-19T00:00:00Z' }
  };
  p.provenance.payload_hash = computePayloadHash(p);
  return p;
}
const results = [];
function check(id, name, payload, expect, { error, requireHash = false, identity } = {}) {
  const r = validatePayload(payload, { identity });
  const errorCategories = r.errors.map(e => e.startsWith('schema ') ? 'schema' : e.split(': ')[0]);
  const hashVerified = r.checks.includes('payload_hash_matches');
  const ok = r.status === expect && (!error || errorCategories.length === 1 && errorCategories[0] === error) && (!requireHash || hashVerified);
  results.push({ id, name, expected: expect, actual: r.status, ok, expected_error_category: error ?? null, error_categories: errorCategories, hash_verified: hashVerified, errors: r.errors.slice(0, 6), checks: r.checks.length });
}
const rehash = (p) => { p.provenance.payload_hash = computePayloadHash(p); return p; };

check('CT-P1', '合法 Stage35 payload 通过', validPayload(), 'PASS');
{
  const p = validPayload(); p.schema_version = 'stage35-visualization-v0';
  check('CT-N1', '非法 schema_version 拒绝', p, 'FAIL');
}
{
  const p = validPayload(); delete p.scene_id;
  check('CT-N2', '字段缺失 scene_id 拒绝', p, 'FAIL');
}
{
  const p = validPayload(); p.channels[0].units = 'cm';
  check('CT-N3', '单位错误 cm 拒绝（身份表）', p, 'FAIL');
}
{
  const p = validPayload(); p.channels[0].layout = 'node';
  check('CT-N4', '布局错配 node 拒绝（身份表）', p, 'FAIL');
}
{
  const p = validPayload(); p.frames[1].physical_time_s = -5; p.frames[0].physical_time_s = 0;
  check('CT-N5', '时间倒退拒绝', p, 'FAIL');
}
{
  const p = validPayload(); p.provenance.payload_hash = '0'.repeat(64);
  check('CT-N6', 'payload 哈希错误拒绝', p, 'FAIL');
}
{
  const p = validPayload(); p.ledger.final = 12; rehash(p);
  check('CT-N7', '账本篡改 final 拒绝（与末帧快照不一致）', p, 'FAIL');
}
{
  const p = validPayload(); p.authenticity.truth_label = 'PHYSICS_VALIDATED'; rehash(p);
  check('CT-N8', '真实性标签漂移拒绝', p, 'FAIL');
}
{
  const p = validPayload(); p.provenance.parent_hash = 'c'.repeat(64); rehash(p);
  check('CT-N9', 'parent_hash 与 source hash 不一致拒绝', p, 'FAIL');
}
{
  const p = validPayload(); p.frames[1].interpolated = true; rehash(p);
  check('CT-N10', '插值帧携带账本拒绝', p, 'FAIL');
}
{
  const p = validPayload(); p.frames[0].channels.sand_thickness_m = [1, 1, 1];
  check('CT-N11', '数组长度错配拒绝', p, 'FAIL');
}
{
  const p = validPayload(); p.frames[1].channels.sand_thickness_m[1] = null;
  check('CT-N12', '哈希有效但 cell 元素为 null', rehash(p), 'FAIL', { error: 'channel_values_numeric:sand_thickness_m:1', requireHash: true });
}
for (const [id, value, category] of [
  ['CT-N13', '0.9', 'numeric'], ['CT-N14', false, 'numeric'],
  ['CT-N15', NaN, 'finite'], ['CT-N16', Infinity, 'finite'],
]) {
  const p = validPayload(); p.frames[1].channels.sand_thickness_m[1] = value;
  check(id, `非法 cell 元素 ${String(value)}`, rehash(p), 'FAIL', { error: `channel_values_${category}:sand_thickness_m:1`, requireHash: true });
}
{
  const identity = JSON.parse(fs.readFileSync(CHANNEL_IDENTITY_PATH, 'utf8'));
  const p = validPayload();
  p.channels.push({ name: 'centroid_x_m', ...identity.channels.stage32.centroid_x_m });
  p.frames[0].channels.centroid_x_m = 0;
  p.frames[1].channels.centroid_x_m = null;
  check('CT-N17', '可用 scalar 不接受 null', rehash(p), 'FAIL', { error: 'channel_scalar_numeric:centroid_x_m:1', requireHash: true });
  // Isolate the unavailable rule without changing the production registry.
  const unavailable = { ...identity.channels.stage32.centroid_x_m, truth: 'UNAVAILABLE' };
  identity.channels.stage32.centroid_x_m = unavailable;
  p.channels[1] = { name: 'centroid_x_m', ...unavailable };
  p.frames[0].channels.centroid_x_m = null;
  check('CT-P2', '明确标为 UNAVAILABLE 的 scalar 接受 null', rehash(p), 'PASS', { identity, requireHash: true });
  p.frames[1].channels.centroid_x_m = 1;
  check('CT-N18', 'UNAVAILABLE 通道不接受有值数据', rehash(p), 'FAIL', { identity, error: 'channel_unavailable_null:centroid_x_m:1', requireHash: true });
}

fs.mkdirSync(OUT, { recursive: true });
const summary = { generated_at: new Date().toISOString(), total: results.length, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok).length, results };
fs.writeFileSync(path.join(OUT, 'wp01_contract_tests.json'), JSON.stringify(summary, null, 2));
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id} ${r.name} [${r.actual}]`);
console.log(`SUMMARY total=${summary.total} passed=${summary.passed} failed=${summary.failed}`);
if (summary.failed) process.exitCode = 1;
