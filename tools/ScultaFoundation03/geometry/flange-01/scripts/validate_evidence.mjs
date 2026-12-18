#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-01 - evidence completeness + SHA256 manifest validator.
// Runs AFTER the user has executed stage B. Checks all raw evidence files are present,
// computes real byte counts and SHA256, verifies GLB header, exit code, input hash
// consistency, and that downstream reports exist. Outputs evidence/evidence_manifest.json.
// Missing key evidence => FAIL with explicit status (never silently pass).

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(TASK, 'evidence/evidence_manifest.json');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const bytes = (f) => fs.statSync(f).size;

// required evidence files (relative to task dir)
const REQUIRED = [
  'flange_model.sculta',
  'evidence/raw/sculta/stdout.txt',
  'evidence/raw/sculta/stderr.txt',
  'evidence/raw/sculta/exit_code.txt',
  'evidence/raw/sculta/flange_model.glb',
  'evidence/raw/sculta/run_meta.json',
  'evidence/geometry_check.json',
  'evidence/blender_import.json',
  'evidence/blender/run.log',
  'evidence/threejs_parse.json',
  'evidence/threejs/run.log',
];
// stderr may be empty; these must be non-empty
const MUST_NONEMPTY = [
  'flange_model.sculta', 'evidence/raw/sculta/stdout.txt',
  'evidence/raw/sculta/flange_model.glb', 'evidence/geometry_check.json',
  'evidence/blender_import.json', 'evidence/threejs_parse.json',
];
// original input SHA (this task's own authored .sculta)
const INPUT_SHA_EXPECTED = null; // computed from local flange_model.sculta

const files = [];
const missing = [];
const problems = [];
for (const rel of REQUIRED) {
  const abs = path.join(TASK, rel);
  if (!fs.existsSync(abs)) {
    missing.push(rel);
    files.push({ rel, status: 'MISSING', bytes: 0, sha256: null });
    continue;
  }
  const b = bytes(abs);
  const h = sha(abs);
  const status = MUST_NONEMPTY.includes(rel) && b === 0 ? 'EMPTY_UNEXPECTED' : 'PRESENT';
  if (status === 'EMPTY_UNEXPECTED') problems.push(`${rel} is empty but must not be`);
  files.push({ rel, status, bytes: b, sha256: h });
}

// GLB header checks
let glbHeader = { magic: null, version: null, declared: null, actual: null, ok: false };
const glbRel = 'evidence/raw/sculta/flange_model.glb';
const glbAbs = path.join(TASK, glbRel);
if (fs.existsSync(glbAbs)) {
  const b = fs.readFileSync(glbAbs);
  glbHeader = {
    magic: b.toString('ascii', 0, 4),
    version: b.readUInt32LE(4),
    declared: b.readUInt32LE(8),
    actual: b.length,
    ok: b.toString('ascii', 0, 4) === 'glTF' && b.readUInt32LE(4) === 2 && b.readUInt32LE(8) === b.length,
  };
  if (!glbHeader.ok) problems.push('GLB header invalid (magic/version/length)');
}

// exit code check
let exitCode = { raw: null, parsed: null, ok: false };
const ecRel = 'evidence/raw/sculta/exit_code.txt';
if (fs.existsSync(path.join(TASK, ecRel))) {
  const raw = fs.readFileSync(path.join(TASK, ecRel), 'utf8').replace(/^\uFEFF/, '').trim();
  const parsed = Number(raw.match(/-?\d+/)?.[0]);
  exitCode = { raw, parsed, ok: parsed === 0 };
  if (!exitCode.ok) problems.push('Sculta exit code != 0');
}

// input hash consistency (authored .sculta == run_meta.input_sha256 if present)
let inputHash = { authored: null, meta: null, ok: false };
const authoredRel = 'flange_model.sculta';
if (fs.existsSync(path.join(TASK, authoredRel))) inputHash.authored = sha(path.join(TASK, authoredRel));
const metaRel = 'evidence/raw/sculta/run_meta.json';
if (fs.existsSync(path.join(TASK, metaRel))) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(TASK, metaRel), 'utf8').replace(/^\uFEFF/, ''));
    inputHash.meta = m.input_sha256 || m.inputSha256 || null;
  } catch {}
}
inputHash.ok = !!(inputHash.authored && inputHash.meta && inputHash.authored === inputHash.meta);
if (!inputHash.ok) problems.push('input SHA mismatch: authored vs run_meta.input_sha256');

// decode stdout observation presence
let stdoutOk = false;
const soRel = 'evidence/raw/sculta/stdout.txt';
if (fs.existsSync(path.join(TASK, soRel))) {
  const buf = fs.readFileSync(path.join(TASK, soRel));
  const txt = (buf[0] === 0xFF && buf[1] === 0xFE) ? buf.toString('utf16le') : buf.toString('utf8');
  stdoutOk = /"ok"\s*:\s*true/.test(txt) && /"parts"/.test(txt);
}
if (!stdoutOk) problems.push('stdout lacks ok:true observation JSON');

// downstream statuses
let geoStatus = null, blenderStatus = null, threeStatus = null, webgl = 'NOT_TESTED';
for (const [rel, key] of [
  ['evidence/geometry_check.json', 'geo'],
  ['evidence/blender_import.json', 'blender'],
  ['evidence/threejs_parse.json', 'three'],
]) {
  if (fs.existsSync(path.join(TASK, rel))) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(TASK, rel), 'utf8'));
      if (key === 'geo') geoStatus = j.overall;
      if (key === 'blender') blenderStatus = j.status;
      if (key === 'three') { threeStatus = j.status; webgl = j.webgl_render || 'NOT_TESTED'; }
    } catch { problems.push(`${rel} is not valid JSON`); }
  }
}
if (geoStatus !== 'PASS') problems.push('geometry_check overall != PASS');
if (blenderStatus !== 'PASS') problems.push('blender_import status != PASS');
if (threeStatus !== 'PASS') problems.push('threejs_parse status != PASS');

const counts = {
  required: REQUIRED.length,
  present: files.filter((f) => f.status === 'PRESENT').length,
  missing: missing.length,
  problems: problems.length,
};
const result = {
  task: 'TASK-SCULTA-03-GEOMETRY-01',
  tool: 'validate_evidence.mjs',
  generated_at: new Date().toISOString(),
  files,
  missing_evidence: missing,
  glb_header: glbHeader,
  exit_code: exitCode,
  input_hash: inputHash,
  stdout_observation_ok: stdoutOk,
  downstream: { geometry: geoStatus, blender: blenderStatus, threejs: threeStatus, webgl_render: webgl },
  counts,
  overall: (missing.length === 0 && problems.length === 0 && glbHeader.ok && exitCode.ok && inputHash.ok && stdoutOk) ? 'PASS' : 'FAIL',
  problems,
  note: 'PASS means evidence package is complete and self-consistent; it does NOT itself prove modeling quality - see geometry_check.json.',
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ overall: result.overall, counts, missing, problems, glb: glbHeader, exit: exitCode, input: inputHash }));
process.exit(result.overall === 'PASS' ? 0 : 1);
