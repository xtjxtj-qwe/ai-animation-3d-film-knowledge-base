#!/usr/bin/env node
// TASK-DOUBAO-WORK-02 independent evidence index verifier.
// Reads every indexed file; checks existence, byte size and recomputed SHA256.
// Checks full coverage of evidence/ + logs/ (excluding index itself), no self-reference,
// task-relative paths, privacy note, and no duplicate rows.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const indexPath = path.join(taskRoot, 'evidence', 'EVIDENCE_INDEX.md');
const relIndex = 'evidence/EVIDENCE_INDEX.md';
const failures = [];
const failedFiles = new Set();

function fail(rel, message) {
  failures.push(`${rel}: ${message}`);
  failedFiles.add(rel);
}
function toPosix(p) { return p.split(path.sep).join('/'); }
function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }
function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

if (!fs.existsSync(indexPath)) {
  console.log('TOTAL=0\nPASS=0\nFAIL=1\nFAILED_FILES=evidence/EVIDENCE_INDEX.md\nRESULT=FAIL');
  console.error('missing index');
  process.exit(1);
}

const text = fs.readFileSync(indexPath, 'utf8');
if (!text.includes('REDACTED_FOR_PRIVACY')) fail(relIndex, 'missing REDACTED_FOR_PRIVACY privacy note');
if (text.includes('| `evidence/EVIDENCE_INDEX.md` |')) fail(relIndex, 'index self-reference row present');
if (/(?:^|\|\s*)`[A-Za-z]:[\\/]/.test(text)) fail(relIndex, 'absolute Windows path present in index');

const rowRegex = /^\|\s*`([^`]+)`\s*\|\s*(\d+)\s*\|\s*`([0-9a-f]{64})`\s*\|/gm;
const rows = [];
for (const m of text.matchAll(rowRegex)) {
  rows.push({ rel: m[1], size: Number(m[2]), sha256: m[3] });
}
if (rows.length === 0) fail(relIndex, 'no evidence rows parsed');

const seen = new Set();
let passCount = 0;
for (const row of rows) {
  const rel = row.rel;
  if (!/^(evidence|logs)\//.test(rel) || path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel) || rel.includes('..') || rel.includes('\\')) {
    fail(rel, 'path is not a safe repository/task relative path');
    continue;
  }
  if (rel === relIndex) {
    fail(rel, 'evidence index must not include itself');
    continue;
  }
  if (seen.has(rel)) {
    fail(rel, 'duplicate index row');
    continue;
  }
  seen.add(rel);
  const full = path.join(taskRoot, rel);
  if (!fs.existsSync(full)) {
    fail(rel, 'file missing');
    continue;
  }
  const buf = fs.readFileSync(full);
  const actualSize = buf.length;
  const actualSha = sha256(buf);
  let rowOk = true;
  if (actualSize !== row.size) { fail(rel, `size mismatch: index=${row.size} actual=${actualSize}`); rowOk = false; }
  if (actualSha !== row.sha256) { fail(rel, `sha256 mismatch: index=${row.sha256} actual=${actualSha}`); rowOk = false; }
  if (rowOk) {
    passCount += 1;
    console.log(`PASS ${rel} bytes=${actualSize} sha256=${actualSha}`);
  }
}

// Coverage: every file under evidence/ and logs/ except the index itself must be indexed.
const expectedFiles = [];
for (const sub of ['evidence', 'logs']) {
  const dir = path.join(taskRoot, sub);
  if (!fs.existsSync(dir)) continue;
  for (const full of walk(dir)) {
    const rel = toPosix(path.relative(taskRoot, full));
    if (rel !== relIndex) expectedFiles.push(rel);
  }
}
expectedFiles.sort();
const indexedSorted = [...seen].sort();
for (const rel of expectedFiles) {
  if (!seen.has(rel)) fail(rel, 'file exists under evidence/logs but is missing from index');
}
for (const rel of indexedSorted) {
  if (!expectedFiles.includes(rel)) fail(rel, 'index row has no corresponding file under evidence/logs');
}

const total = rows.length;
const expectedTotal = expectedFiles.length;
const failCount = failures.length;
if (failCount > 0) {
  console.log('FAILURES:');
  for (const f of failures) console.log(`  - ${f}`);
}
console.log(`TOTAL=${total}`);
console.log(`EXPECTED_TOTAL=${expectedTotal}`);
console.log(`PASS=${passCount}`);
console.log(`FAIL=${failCount}`);
console.log(`FAILED_FILES=${failedFiles.size ? [...failedFiles].sort().join(', ') : 'none'}`);
const ok = total === expectedTotal && passCount === total && failCount === 0;
console.log(`RESULT=${ok ? 'PASS' : 'FAIL'}`);
process.exit(ok ? 0 : 1);