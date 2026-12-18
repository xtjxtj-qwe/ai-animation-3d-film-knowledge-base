#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02-FIX-01 - synthetic boundary tests (FIX-01-C).
// PURE SYNTHETIC DATA ONLY. Never runs Sculta / Blender / Three.js.
// Never generates or inspects a formal GLB. Only exercises validate_evidence.mjs
// via its EVIDENCE_ROOT override against a throwaway directory that is deleted
// after the run. Results are deterministic (no timestamps).
//
// Version gates inside import_blender.py / parse_threejs.mjs require real bpy /
// three and are covered structurally by static_check.mjs A17/A18; the validator's
// cross-check of downstream ACTUAL versions is covered here with synthetic JSON.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VALIDATOR = path.join(TASK, 'scripts', 'validate_evidence.mjs');
const SANDBOX = path.join(TASK, '.synthetic-test');
const OUT = path.join(TASK, '.synthetic_test_output.json');
const sha = (s) => createHash('sha256').update(s).digest('hex');

// Minimal synthetic GLB: glTF magic + version 2 + declared length == actual.
// This is a byte stub for header checks only; NOT a renderable/real GLB.
function makeGlbBytes() {
  const b = Buffer.alloc(20);
  b.write('glTF', 0, 'ascii');
  b.writeUInt32LE(2, 4);
  b.writeUInt32LE(20, 8);
  return b;
}

const AUTH_MODEL = 'units("mm"); // synthetic input not executed\n';
const AUTH_SHA = sha(AUTH_MODEL);
const STDOUT_TXT = '{"ok":true,"parts":[{"name":"synthetic"}]}\n';
const STDERR_TXT = '';
const baseFiles = () => ({
  'bearing_housing.sculta': Buffer.from(AUTH_MODEL, 'utf8'),
  'evidence/raw/sculta/stdout.txt': Buffer.from(STDOUT_TXT, 'utf8'),
  'evidence/raw/sculta/stderr.txt': Buffer.from(STDERR_TXT, 'utf8'),
  'evidence/raw/sculta/exit_code.txt': Buffer.from('0\n', 'utf8'),
  'evidence/raw/sculta/run_meta.json': Buffer.from(JSON.stringify({ input_sha256: AUTH_SHA }), 'utf8'),
  'evidence/raw/sculta/bearing_housing.glb': makeGlbBytes(),
  'evidence/blender/run.log': Buffer.from('[synthetic] blender import log line\n', 'utf8'),
  'evidence/blender_import.json': Buffer.from(JSON.stringify({
    status: 'PASS', blender_version: '4.5.10 LTS', required_version: '4.5.10',
  }), 'utf8'),
  'evidence/threejs/run.log': Buffer.from('[synthetic] threejs parse log line\n', 'utf8'),
  'evidence/threejs_parse.json': Buffer.from(JSON.stringify({
    status: 'PASS', three_version: '0.160.0', required_version: '0.160.0',
    webgl_render: 'NOT_TESTED',
  }), 'utf8'),
  'evidence/geometry_check.json': Buffer.from(JSON.stringify({ overall: 'PASS' }), 'utf8'),
});

function writeScenario(files) {
  fs.rmSync(SANDBOX, { recursive: true, force: true });
  for (const [rel, buf] of Object.entries(files)) {
    const p = path.join(SANDBOX, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, buf);
  }
}

function runValidator() {
  const env = { ...process.env, EVIDENCE_ROOT: SANDBOX };
  const r = spawnSync(process.execPath, [VALIDATOR], { encoding: 'utf8', env, cwd: TASK });
  let json = null;
  try { json = JSON.parse(r.stdout.trim()); } catch {}
  return { exit: r.status, json };
}

function patch(files, rel, value) {
  const next = { ...files };
  next[rel] = typeof value === 'string' ? Buffer.from(value, 'utf8') : value;
  return next;
}
function drop(files, rel) {
  const next = { ...files };
  delete next[rel];
  return next;
}
function jsonEdit(files, rel, mutate) {
  const o = JSON.parse(files[rel].toString('utf8'));
  mutate(o);
  return patch(files, rel, JSON.stringify(o));
}

const scenarios = [];
function expect(name, mutateFiles, expectedExit, targetProblem) {
  const files = baseFiles();
  const built = mutateFiles ? mutateFiles(files) : files;
  writeScenario(built);
  const { exit, json } = runValidator();
  const problems = json?.problems || [];
  const hasTarget = targetProblem ? problems.some((p) => p.includes(targetProblem)) : true;
  const pass = exit === expectedExit && hasTarget;
  scenarios.push({
    name,
    expected_exit: expectedExit,
    actual_exit: exit,
    overall: json?.overall ?? null,
    target_problem: targetProblem ?? null,
    target_found: targetProblem ? hasTarget : null,
    result: pass ? 'PASS' : 'FAIL',
  });
}

// 1. all required files present and non-empty (stderr empty is allowed)
expect('all_required_nonempty_STDERR_empty_allowed', null, 0);
// 2. stderr is explicitly the only empty file and validator still passes
expect('stderr_empty_allowed', (f) => patch(f, 'evidence/raw/sculta/stderr.txt', ''), 0);
// 3. blender log empty -> FAIL
expect('blender_log_empty', (f) => patch(f, 'evidence/blender/run.log', ''), 1, 'empty required evidence: evidence/blender/run.log');
// 4. threejs log empty -> FAIL
expect('threejs_log_empty', (f) => patch(f, 'evidence/threejs/run.log', ''), 1, 'empty required evidence: evidence/threejs/run.log');
// 5. any required file missing -> FAIL (use geometry_check.json as representative)
expect('required_file_missing', (f) => drop(f, 'evidence/geometry_check.json'), 1, 'missing evidence: evidence/geometry_check.json');
// 6. blender wrong version -> FAIL
expect('blender_version_wrong', (f) => jsonEdit(f, 'evidence/blender_import.json', (o) => { o.blender_version = '4.5.11 LTS'; }), 1, 'blender version mismatch');
// 7. threejs wrong version -> FAIL
expect('threejs_version_wrong', (f) => jsonEdit(f, 'evidence/threejs_parse.json', (o) => { o.three_version = '0.161.0'; }), 1, 'threejs version mismatch');
// 8. input SHA mismatch -> FAIL
expect('input_sha_mismatch', (f) => patch(f, 'evidence/raw/sculta/run_meta.json', JSON.stringify({ input_sha256: 'deadbeef' })), 1, 'input SHA mismatch');
// 9. GLB header wrong -> FAIL
expect('glb_header_wrong', (f) => {
  const b = makeGlbBytes(); b.write('xxxx', 0, 'ascii'); return patch(f, 'evidence/raw/sculta/bearing_housing.glb', b);
}, 1, 'GLB header invalid');
// 10. webgl status not NOT_TESTED -> FAIL
expect('webgl_status_not_not_tested', (f) => jsonEdit(f, 'evidence/threejs_parse.json', (o) => { o.webgl_render = 'RENDERED'; }), 1, 'webgl_render must stay NOT_TESTED');

fs.rmSync(SANDBOX, { recursive: true, force: true });

const pass = scenarios.filter((s) => s.result === 'PASS').length;
const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-02',
  fix: 'FIX-01-C',
  mode: 'synthetic-only',
  note: 'Pure synthetic data. No Sculta/Blender/Three.js run, no formal GLB. Validator version cross-check covered here; script-internal gates covered by static_check A17/A18.',
  counts: { total: scenarios.length, pass, fail: scenarios.length - pass },
  scenarios,
  overall: pass === scenarios.length ? 'PASS' : 'FAIL',
};
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ overall: result.overall, counts: result.counts, failed: scenarios.filter((s) => s.result === 'FAIL').map((s) => s.name) }));
process.exit(result.overall === 'PASS' ? 0 : 1);
