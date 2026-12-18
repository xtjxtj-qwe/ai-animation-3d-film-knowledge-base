#!/usr/bin/env node
/**
 * Raw-execution evidence verifier for TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01-FIX-01.
 * READ-ONLY over the raw evidence: existence, byte size, SHA256, GLB header,
 * run_meta input hash, exit code. Never re-runs Sculta/Blender/Three.js.
 * Output: evidence/raw/raw_evidence_validation.json (deterministic, no timestamp).
 * Exit 0 = all required evidence present and valid; non-zero = FAIL.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK_REL = 'tools/ScultaFoundation02/agent_execution/agent-exec-04-local-exec-01';
const TASK = path.join(ROOT, TASK_REL);
const RAW = path.join(TASK, 'evidence/raw');
const OUT = path.join(RAW, 'raw_evidence_validation.json');
const SRC_SCULTA = path.join(ROOT, 'tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/flange_model.sculta');
const TASK_SCULTA = path.join(TASK, 'input/flange_model.sculta');
const EXPECTED_INPUT_SHA = 'f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3';
const EXPECTED_GLB_SHA = '8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837';

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// required = must exist and pass; optional = record UNAVAILABLE when missing (not FAIL)
const REQUIRED = [
  { rel: 'sculta/flange_model.glb', type: 'original-binary', allowEmpty: false, expectSha: EXPECTED_GLB_SHA },
  { rel: 'sculta/stdout.txt',       type: 'original-log',    allowEmpty: false },
  { rel: 'sculta/stderr.txt',       type: 'original-log',    allowEmpty: true  },
  { rel: 'sculta/exit_code.txt',    type: 'original-log',    allowEmpty: false },
  { rel: 'sculta/run_meta.json',    type: 'original-metadata', allowEmpty: false },
];
const OPTIONAL = [
  { rel: 'blender/run.log',  type: 'original-log' },
  { rel: 'threejs/run.log',  type: 'original-log' },
];

const files = [];
const problems = [];
const missing = [];

for (const spec of [...REQUIRED.map(s => ({ ...s, required: true })), ...OPTIONAL.map(s => ({ ...s, required: false }))]) {
  const full = path.join(RAW, spec.rel);
  if (!fs.existsSync(full)) {
    const rec = { rel: `evidence/raw/${spec.rel}`, type: spec.type, required: spec.required, status: 'UNAVAILABLE', size: 0, sha256: null };
    files.push(rec);
    if (spec.required) { problems.push(`missing_required:${spec.rel}`); missing.push(spec.rel); }
    continue;
  }
  const st = fs.statSync(full);
  const size = st.size;
  let status = 'PASS';
  if (size === 0 && !spec.allowEmpty) { status = 'FAIL'; problems.push(`empty_file:${spec.rel}`); }
  const digest = sha(full);
  if (spec.expectSha && digest !== spec.expectSha) { status = 'FAIL'; problems.push(`sha_mismatch:${spec.rel}`); }
  files.push({ rel: `evidence/raw/${spec.rel}`, type: spec.type, required: spec.required, status, size, sha256: digest });
}

// GLB header (real bytes, no model execution)
const glbFull = path.join(RAW, 'sculta/flange_model.glb');
const glbHeader = { present: false, magic: null, version: null, declared_length: null, actual_length: null, ok: false };
if (fs.existsSync(glbFull)) {
  const b = fs.readFileSync(glbFull);
  const magic = b.length >= 4 ? b.toString('ascii', 0, 4) : null;
  const version = b.length >= 8 ? b.readUInt32LE(4) : null;
  const declared = b.length >= 12 ? b.readUInt32LE(8) : null;
  const ok = magic === 'glTF' && version === 2 && declared === b.length;
  Object.assign(glbHeader, { present: true, magic, version, declared_length: declared, actual_length: b.length, ok });
  if (!ok) problems.push('glb_header_invalid');
} else problems.push('glb_header_missing');

// run_meta input_sha256 vs original .sculta (both task copy and EXEC-04 source)
const inputHash = { run_meta_input_sha256: null, task_copy_sha256: null, exec04_source_sha256: null, ok: false };
const metaFull = path.join(RAW, 'sculta/run_meta.json');
if (fs.existsSync(metaFull)) {
  try {
    const rawTxt = fs.readFileSync(metaFull, 'utf8').replace(/^\uFEFF/, '');
    const meta = JSON.parse(rawTxt);
    inputHash.run_meta_input_sha256 = meta.input_sha256 || null;
  } catch (e) { problems.push('run_meta_parse:' + e.message); }
}
if (fs.existsSync(TASK_SCULTA)) inputHash.task_copy_sha256 = sha(TASK_SCULTA);
if (fs.existsSync(SRC_SCULTA)) inputHash.exec04_source_sha256 = sha(SRC_SCULTA);
inputHash.ok = inputHash.run_meta_input_sha256 === EXPECTED_INPUT_SHA
  && inputHash.task_copy_sha256 === EXPECTED_INPUT_SHA
  && inputHash.exec04_source_sha256 === EXPECTED_INPUT_SHA;
if (!inputHash.ok) problems.push('input_sha256_mismatch');

// exit code
const exitFull = path.join(RAW, 'sculta/exit_code.txt');
let exitCode = { raw: null, parsed: null, ok: false };
if (fs.existsSync(exitFull)) {
  const raw = fs.readFileSync(exitFull, 'utf8').replace(/^\uFEFF/, '').trim();
  const n = Number(raw);
  exitCode = { raw, parsed: Number.isFinite(n) ? n : null, ok: n === 0 };
  if (!exitCode.ok) problems.push('exit_code_nonzero');
} else problems.push('exit_code_missing');

// stdout must exist; stderr may be empty (recorded explicitly)
const stdoutExists = fs.existsSync(path.join(RAW, 'sculta/stdout.txt'));
const stderrExists = fs.existsSync(path.join(RAW, 'sculta/stderr.txt'));
if (!stdoutExists) problems.push('stdout_missing');
if (!stderrExists) problems.push('stderr_missing');

const counts = files.reduce((a, f) => { a[f.status] = (a[f.status] || 0) + 1; return a; }, {});
const checks = [
  { id: '1', name: '必需原始文件齐全', status: REQUIRED.every(s => fs.existsSync(path.join(RAW, s.rel))) ? 'PASS' : 'FAIL' },
  { id: '2', name: '文件字节数与 SHA256 重算', status: files.every(f => f.status !== 'FAIL') ? 'PASS' : 'FAIL' },
  { id: '3', name: 'GLB 魔数 glTF / 版本 2', status: (glbHeader.magic === 'glTF' && glbHeader.version === 2) ? 'PASS' : 'FAIL' },
  { id: '4', name: 'GLB 头声明长度 = 实际字节数', status: (glbHeader.declared_length !== null && glbHeader.declared_length === glbHeader.actual_length) ? 'PASS' : 'FAIL' },
  { id: '5', name: 'run_meta 输入 SHA256 = 原始 .sculta', status: inputHash.ok ? 'PASS' : 'FAIL' },
  { id: '6', name: '执行退出码为 0', status: exitCode.ok ? 'PASS' : 'FAIL' },
  { id: '7', name: 'stdout/stderr 真实存在（stderr 可空）', status: (stdoutExists && stderrExists) ? 'PASS' : 'FAIL' },
  { id: '8', name: '缺失证据明确状态', status: 'PASS', detail: missing.length ? 'UNAVAILABLE: ' + missing.join(', ') : '无缺失；可选日志均以实际文件记录' },
];
const failCount = checks.filter(c => c.status === 'FAIL').length;
const summary = {
  task: 'TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01-FIX-01 (raw evidence, read-only)',
  mode: 'raw-evidence-integrity',
  note: '只读校验已有原始证据；未重新执行 Sculta/Blender/Three.js。自动生成的校验结果，非原始执行日志。',
  files,
  counts: { PASS: counts.PASS || 0, FAIL: counts.FAIL || 0, UNAVAILABLE: counts.UNAVAILABLE || 0 },
  glb_header: glbHeader,
  input_hash: inputHash,
  exit_code: exitCode,
  stdout_exists: stdoutExists,
  stderr_exists: stderrExists,
  missing_evidence: missing,
  problems,
  checks,
  overall: (failCount === 0 && problems.length === 0) ? 'PASS' : 'FAIL'
};
fs.mkdirSync(RAW, { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.overall === 'PASS' ? 0 : 1);
