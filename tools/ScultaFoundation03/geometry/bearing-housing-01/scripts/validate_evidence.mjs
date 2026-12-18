#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02-FIX-01 - evidence completeness + SHA256 manifest.
// Runs AFTER stage B. Checks presence, bytes (non-empty), SHA256, GLB header,
// exit code, input hash, stdout observation, downstream report statuses, and
// version policy (Blender 4.5.10 / Three.js 0.160.0).
// FIX-01-A: every REQUIRED file except stderr.txt must have bytes > 0.
// FIX-01-B: downstream JSON reports must carry a matching ACTUAL version, not
//           merely a static comment; mismatches become FAIL.
// PASS requires geometry=PASS, blender=PASS, threejs=PASS, webgl=NOT_TESTED,
// both versions matching, no empty required file, no missing evidence.
// EVIDENCE_ROOT env override exists ONLY for synthetic boundary tests; it never
// changes the default formal evidence directory.
// FIX-02: version checks delegate to version_policy.mjs - the exact functions
//         covered by test_version_policy.mjs, not a local re-implementation.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { REQUIRED_BLENDER, REQUIRED_THREE, normalizeVersion, blenderVersionMatches, threeVersionMatches } from './version_policy.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TASK = process.env.EVIDENCE_ROOT ? path.resolve(process.env.EVIDENCE_ROOT) : DEFAULT_ROOT;
const OUT = path.join(TASK, 'evidence/evidence_manifest.json');
const exists = (rel) => fs.existsSync(path.join(TASK, rel));
const sha = (rel) => createHash('sha256').update(fs.readFileSync(path.join(TASK, rel))).digest('hex');
const bytes = (rel) => fs.statSync(path.join(TASK, rel)).size;

const REQUIRED = [
  'bearing_housing.sculta',
  'evidence/raw/sculta/stdout.txt',
  'evidence/raw/sculta/stderr.txt',
  'evidence/raw/sculta/exit_code.txt',
  'evidence/raw/sculta/run_meta.json',
  'evidence/raw/sculta/bearing_housing.glb',
  'evidence/blender/run.log',
  'evidence/blender_import.json',
  'evidence/threejs/run.log',
  'evidence/threejs_parse.json',
  'evidence/geometry_check.json',
];
// FIX-01-A: stderr is the ONLY evidence file allowed to be empty.
const EMPTY_OK = new Set(['evidence/raw/sculta/stderr.txt']);
const TYPES = {
  'bearing_housing.sculta': 'authored_input',
  'evidence/raw/sculta/stdout.txt': 'raw_machine',
  'evidence/raw/sculta/stderr.txt': 'raw_machine',
  'evidence/raw/sculta/exit_code.txt': 'raw_machine',
  'evidence/raw/sculta/run_meta.json': 'raw_machine',
  'evidence/raw/sculta/bearing_housing.glb': 'raw_machine',
  'evidence/blender/run.log': 'raw_machine',
  'evidence/threejs/run.log': 'raw_machine',
  'evidence/blender_import.json': 'generated_check',
  'evidence/threejs_parse.json': 'generated_check',
  'evidence/geometry_check.json': 'generated_check',
};

const problems = [];
const files = REQUIRED.map((rel) => {
  if (!exists(rel)) {
    problems.push('missing evidence: ' + rel);
    return { rel, type: TYPES[rel], status: 'MISSING', bytes: null, sha256: null, empty_allowed: EMPTY_OK.has(rel) };
  }
  const b = bytes(rel);
  if (b === 0 && !EMPTY_OK.has(rel)) problems.push('empty required evidence: ' + rel);
  return { rel, type: TYPES[rel], status: 'PRESENT', bytes: b, sha256: sha(rel), empty_allowed: EMPTY_OK.has(rel) };
});

// GLB header
const glbRel = 'evidence/raw/sculta/bearing_housing.glb';
let glbHeader = { magic: null, version: null, declared: null, actual: null, ok: false };
if (exists(glbRel)) {
  const b = fs.readFileSync(path.join(TASK, glbRel));
  const magic = b.length >= 4 ? b.toString('ascii', 0, 4) : '';
  const version = b.length >= 8 ? b.readUInt32LE(4) : null;
  const declared = b.length >= 12 ? b.readUInt32LE(8) : null;
  glbHeader = { magic, version, declared, actual: b.length, ok: magic === 'glTF' && version === 2 && declared === b.length };
}
if (!glbHeader.ok) problems.push('GLB header invalid');

// exit code
const exitRel = 'evidence/raw/sculta/exit_code.txt';
let exit = { raw: null, parsed: null, ok: false };
if (exists(exitRel)) {
  const raw = fs.readFileSync(path.join(TASK, exitRel), 'utf8').trim();
  const parsed = Number(raw.match(/-?\d+/)?.[0]);
  exit = { raw, parsed, ok: parsed === 0 };
}
if (!exit.ok) problems.push('Sculta exit code != 0');

// input hash: authored .sculta vs run_meta.input_sha256
let inputHash = { authored: null, meta: null, ok: false };
if (exists('bearing_housing.sculta')) inputHash.authored = sha('bearing_housing.sculta');
if (exists('evidence/raw/sculta/run_meta.json')) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(TASK, 'evidence/raw/sculta/run_meta.json'), 'utf8').replace(/^\uFEFF/, ''));
    inputHash.meta = m.input_sha256 || m.inputSha256 || null;
  } catch {}
}
inputHash.ok = !!(inputHash.authored && inputHash.meta && inputHash.authored === inputHash.meta);
if (!inputHash.ok) problems.push('input SHA mismatch: authored vs run_meta');

// stdout observation
let stdoutOk = false;
if (exists('evidence/raw/sculta/stdout.txt')) {
  const buf = fs.readFileSync(path.join(TASK, 'evidence/raw/sculta/stdout.txt'));
  const txt = (buf[0] === 0xFF && buf[1] === 0xFE) ? buf.toString('utf16le') : buf.toString('utf8');
  stdoutOk = /"ok"\s*:\s*true/.test(txt) && /"parts"/.test(txt);
}
if (!stdoutOk) problems.push('stdout lacks ok:true observation JSON');

// downstream statuses
const readJson = (rel) => {
  try { return JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8').replace(/^\uFEFF/, '')); } catch { return null; }
};
const geo = readJson('evidence/geometry_check.json');
const bl = readJson('evidence/blender_import.json');
const three = readJson('evidence/threejs_parse.json');
const geometry = geo?.overall ?? null;
const blender = bl?.status ?? null;
const threejs = three?.status ?? null;
const webgl = three?.webgl_render ?? 'NOT_TESTED';
if (geometry !== 'PASS') problems.push('geometry_check overall != PASS (got ' + geometry + ')');
if (blender !== 'PASS') problems.push('blender_import status != PASS');
if (threejs !== 'PASS') problems.push('threejs_parse status != PASS');
if (webgl !== 'NOT_TESTED') problems.push('webgl_render must stay NOT_TESTED');

// FIX-02: version policy - call the SAME unit-tested functions used in production.
const blenderActual = normalizeVersion(bl?.blender_version, true);
const threeActual = normalizeVersion(three?.three_version, false);
const blenderVerOk = blenderVersionMatches(bl?.blender_version);
const threeVerOk = threeVersionMatches(three?.three_version);
if (!blenderVerOk) problems.push('blender version mismatch: required ' + REQUIRED_BLENDER + ', got ' + String(bl?.blender_version ?? 'MISSING'));
if (!threeVerOk) problems.push('threejs version mismatch: required ' + REQUIRED_THREE + ', got ' + String(three?.three_version ?? 'MISSING'));

const versions = {
  blender: { required: REQUIRED_BLENDER, actual: bl?.blender_version ?? null, normalized: blenderActual, ok: blenderVerOk, policy: 'version_policy.mjs:blenderVersionMatches' },
  threejs: { required: REQUIRED_THREE, actual: three?.three_version ?? null, normalized: threeActual, ok: threeVerOk, policy: 'version_policy.mjs:threeVersionMatches' },
};

const counts = {
  required: REQUIRED.length,
  present: files.filter((f) => f.status === 'PRESENT').length,
  missing: files.filter((f) => f.status === 'MISSING').length,
  empty: files.filter((f) => f.status === 'PRESENT' && f.bytes === 0).map((f) => f.rel),
  empty_allowed: [...EMPTY_OK],
  problems: problems.length,
};
const overall = counts.missing === 0 && problems.length === 0 && glbHeader.ok && exit.ok
  && inputHash.ok && stdoutOk && blenderVerOk && threeVerOk ? 'PASS' : 'FAIL';
const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-02',
  tool: 'validate_evidence.mjs',
  fix: 'FIX-01',
  evidence_root: TASK === DEFAULT_ROOT ? 'default' : TASK,
  files,
  missing_evidence: files.filter((f) => f.status === 'MISSING').map((f) => f.rel),
  glb_header: glbHeader,
  exit_code: exit,
  input_hash: inputHash,
  stdout_observation_ok: stdoutOk,
  downstream: { geometry, blender, threejs, webgl_render: webgl },
  versions,
  counts,
  overall,
  problems,
  note: 'PASS requires complete non-empty evidence, matching versions, and geometry/blender/threejs PASS. WebGL remains NOT_TESTED; parse is not render.',
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ overall, counts, missing: result.missing_evidence, problems, glb: glbHeader, exit, input: inputHash, versions }));
process.exit(overall === 'PASS' ? 0 : 1);
