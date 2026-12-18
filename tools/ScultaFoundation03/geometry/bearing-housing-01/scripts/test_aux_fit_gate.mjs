#!/usr/bin/env node
// FIX-04 gate tests. Reads official evidence/aux_fit_tests.json read-only and
// mutates in-memory clones only. No formal evidence file is forged.

import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateFitBenchmark } from './aux_fit_gate.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(TASK, 'evidence/aux_fit_tests.json');
const OUT_JSON = path.join(TASK, 'evidence/aux_fit_gate_tests.json');
const OUT_LOG = path.join(TASK, 'evidence/aux_fit_gate_tests_run.txt');

const raw = fs.readFileSync(SOURCE);
const sourceSha = crypto.createHash('sha256').update(raw).digest('hex');
const base = JSON.parse(raw.toString('utf8'));

const cases = [];
const add = (id, description, expected, mutate) => {
  cases.push({ id, description, expected, mutate });
};

add('G01.all_valid', 'all rows valid and declared pass=true', true, () => {});
add('G02.null_error', 'one mesh error_mm=null', false, (b) => {
  b.rows[0].error_mm = null;
});
add('G03.nan_error', 'one mesh error_mm=NaN', false, (b) => {
  b.rows[0].error_mm = NaN;
});
add('G04.row_status_fail', 'one mesh row status=FAIL', false, (b) => {
  b.rows[0].status = 'FAIL';
});
add('G05.fail_count_one', 'fail_count=1 while errors stay valid', false, (b) => {
  b.fail_count = 1;
});
add('G06.case_count_short', 'one mesh case missing', false, (b) => {
  b.rows.pop();
});
add('G07.required_centre_missing', 'required centre 48.60 absent', false, (b) => {
  for (const row of b.rows) {
    if (row.true_y_mm === 48.60) row.true_y_mm = 48.61;
  }
});
add('G08.declared_true_row_fail', 'declared pass=true but a row status is FAIL', false, (b) => {
  b.pass = true;
  b.rows[1].status = 'FAIL';
});
add('G09.declared_false_data_pass', 'declared pass=false while all rows are valid', false, (b) => {
  b.pass = false;
});
add('G10.error_over_limit', 'one mesh error_mm=0.11 mm', false, (b) => {
  b.rows[0].error_mm = 0.11;
  b.max_center_error_mm = 0.11;
});
add('G11.geometry_source_false', 'geometry-source assertion fails but row status stays PASS', false, (b) => {
  b.rows[2].geometry_source_pass = false;
});
add('G12.infinity_error', 'one mesh error_mm=Infinity', false, (b) => {
  b.rows[3].error_mm = Infinity;
});
add('G13.centre_quantised_duplicate', '48.10 centre quantised to 48.00', false, (b) => {
  const row = b.rows.find((r) => r.id === 'M2.smooth.48.10');
  row.measured_y_mm = 48.00;
  row.error_mm = 0.10;
  b.max_center_error_mm = 0.10;
});
add('G14.declared_max_mismatch', 'declared max error disagrees with rows', false, (b) => {
  b.max_center_error_mm = 0.05;
});
add('G15.limit_mismatch', 'declared limit differs from gate limit', false, (b) => {
  b.limit_mm = 0.20;
});

const results = [];
let pass = 0, fail = 0;
for (const item of cases) {
  const candidate = structuredClone(base);
  item.mutate(candidate);
  const gate = evaluateFitBenchmark(candidate);
  const ok = gate.pass === item.expected;
  if (ok) pass++; else fail++;
  results.push({
    id: item.id,
    description: item.description,
    expected_pass: item.expected,
    actual_pass: gate.pass,
    ok,
    reasons: gate.reasons,
  });
}

const report = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-04',
  purpose: 'FIX-04 gate positive/negative tests; official benchmark evidence is read-only',
  source: 'evidence/aux_fit_tests.json',
  source_bytes: raw.length,
  source_sha256: sourceSha,
  gate_module: 'scripts/aux_fit_gate.mjs',
  summary: { total: cases.length, pass, fail },
  results,
  note: 'All mutations apply to structuredClone copies in memory. evidence/aux_fit_tests.json was not written by this script.',
};
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));

const lines = [
  'FIX-04 GATE TESTS (official benchmark read-only)',
  'SOURCE=evidence/aux_fit_tests.json',
  'SOURCE_BYTES=' + raw.length,
  'SOURCE_SHA256=' + sourceSha,
  '--- CASES ---',
];
for (const r of results) {
  lines.push([
    r.id,
    'expected=' + r.expected_pass,
    'actual=' + r.actual_pass,
    'result=' + (r.ok ? 'PASS' : 'FAIL'),
    'reasons=' + (r.reasons.length ? r.reasons.join(',') : 'none'),
    r.description,
  ].join(' | '));
}
lines.push('RESULT pass=' + pass + ' fail=' + fail + ' total=' + cases.length);
fs.writeFileSync(OUT_LOG, lines.join('\n') + '\n');
console.log(lines.join('\n'));
process.exit(fail ? 1 : 0);
