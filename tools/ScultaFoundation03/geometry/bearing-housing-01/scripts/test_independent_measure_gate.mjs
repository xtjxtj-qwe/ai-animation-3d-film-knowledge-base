#!/usr/bin/env node
// FIX-07: fail-closed production-gate tests for the independent measurement.
// All inputs are in-memory object clones / synthetic data. The formal GLB and
// the FIX-06 evidence files are NEVER read or modified here.
//
// Two layers:
//   (A) pure-function assertions on evaluateIndependentMeasureGate()
//   (B) REAL PROCESS exit-code checks: this file re-executes itself with
//       --emit-exit=<caseId>, which builds the same in-memory input, runs the
//       same production gate and process.exit(gate.exit_code). The parent
//       spawnSync() asserts the actual OS exit status (0 vs non-zero).
// This proves NOT_TESTED / FAIL simulations really return a non-zero code.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { evaluateIndependentMeasureGate } from './independent_measure_gate.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(TASK, 'evidence/independent_measure_gate_tests.json');

const SPEC = { G5: 70, G6: 48, G8: 50 };
const TOL = { G5: 0.5, G6: 0.5, G8: 0.5 };

function okCheck(id, observed) {
  const error = +(observed - SPEC[id]).toFixed(4);
  return { id, observed, expected: SPEC[id], tolerance: TOL[id], error, status: 'OBSERVED' };
}
function baseGood() {
  const m = { G5: 69.98518, G6: 48.00083, G8: 50 };
  return {
    status: 'PASS',
    reasons: [],
    measurements: { ...m },
    checks: ['G5', 'G6', 'G8'].map((id) => okCheck(id, m[id])),
    counts: { OBSERVED: 3, FAIL: 0, NOT_TESTED: 0 },
    accepted_slices: Array.from({ length: 49 }, (_, i) => i + 1),
  };
}

function buildInput(id) {
  const x = baseGood();
  switch (id) {
    case 'G01.complete_pass': return x;
    case 'G02.out_of_tolerance':
      x.checks[0].observed = 71.2; x.checks[0].error = 1.2; x.checks[0].status = 'FAIL';
      x.measurements.G5 = 71.2; x.status = 'FAIL';
      x.counts = { OBSERVED: 2, FAIL: 1, NOT_TESTED: 0 }; return x;
    case 'G03.insufficient_slices':
      x.status = 'NOT_TESTED'; x.reasons = ['insufficient_accepted_slices'];
      x.accepted_slices = [1, 2]; x.checks = []; x.measurements = null;
      x.counts = { OBSERVED: 0, FAIL: 0, NOT_TESTED: 3 }; return x;
    case 'G04.no_finite_triangles':
      x.status = 'NOT_TESTED'; x.reasons = ['no_finite_triangles'];
      x.measurements = null; x.checks = [];
      x.counts = { OBSERVED: 0, FAIL: 0, NOT_TESTED: 3 }; x.accepted_slices = []; return x;
    case 'G05.measurements_missing': x.measurements = null; return x;
    case 'G06a.non_finite_value':
      x.measurements.G6 = NaN; x.checks[1].observed = NaN; x.checks[1].error = NaN;
      x.checks[1].status = 'NOT_TESTED'; x.status = 'NOT_TESTED';
      x.counts = { OBSERVED: 2, FAIL: 0, NOT_TESTED: 1 }; return x;
    case 'G06b.infinity_error': x.checks[2].error = Infinity; return x;
    case 'G07.missing_g8_check':
      x.checks = x.checks.filter((c) => c.id !== 'G8');
      x.counts = { OBSERVED: 2, FAIL: 0, NOT_TESTED: 0 }; return x;
    case 'G08.status_count_conflict': x.checks[1].status = 'NOT_TESTED'; return x;
    case 'G09.null_result': return null;
    case 'G10.not_tested_preserved': x.status = 'NOT_TESTED'; return x;
    default: return x;
  }
}

const CASE_DEFS = [
  ['G01.complete_pass', 'all three checks OBSERVED, finite, in tolerance', true, false, 'PASS'],
  ['G02.out_of_tolerance', 'G5 observed outside +/-0.5 mm', false, true, 'FAIL'],
  ['G03.insufficient_slices', 'only 2 accepted slices, status NOT_TESTED', false, true, 'NOT_TESTED'],
  ['G04.no_finite_triangles', 'input stage failure: no finite triangles', false, true, 'NOT_TESTED'],
  ['G05.measurements_missing', 'measurements object absent', false, true, 'PASS'],
  ['G06a.non_finite_value', 'G6 measurement is NaN', false, true, 'NOT_TESTED'],
  ['G06b.infinity_error', 'G8 error is Infinity', false, true, 'PASS'],
  ['G07.missing_g8_check', 'required G8 check removed', false, true, 'PASS'],
  ['G08.status_count_conflict', 'G6 NOT_TESTED but counts inconsistent', false, true, 'PASS'],
  ['G09.null_result', 'measurement result object is null', false, true, 'NOT_TESTED'],
  ['G10.not_tested_preserved', 'true NOT_TESTED status preserved verbatim', false, true, 'NOT_TESTED'],
];

// ---- child mode: build ONE input, run the real production gate, exit with its code ----
const emitArg = process.argv.find((a) => a.startsWith('--emit-exit='));
if (emitArg) {
  const id = emitArg.slice('--emit-exit='.length);
  const gate = evaluateIndependentMeasureGate(buildInput(id), { spec: SPEC, tol: TOL });
  process.stdout.write(JSON.stringify(gate));
  process.exit(gate.exit_code);
}

// ---- parent mode: layer A (pure function) + layer B (real process exit) ----
const cases = [];
for (const [id, desc, wantPass, wantNonzero, wantStatus] of CASE_DEFS) {
  const input = buildInput(id);
  const gate = evaluateIndependentMeasureGate(input, { spec: SPEC, tol: TOL });

  // Layer B: re-execute this file -> real OS process -> real exit code.
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--emit-exit=' + id], {
    encoding: 'utf8',
  });
  const processZero = child.status === 0;
  const gateAgreement = gate.exit_code === child.status;

  const fnOk = gate.production_gate_pass === wantPass &&
    (gate.exit_code !== 0) === wantNonzero && gate.exit_status === wantStatus;
  const ok = fnOk && processZero === !wantNonzero && gateAgreement;

  cases.push({
    id,
    description: desc,
    input_summary: {
      status: input ? input.status : null,
      reasons: input ? input.reasons : null,
      check_statuses: input && input.checks ? input.checks.map((c) => [c.id, c.status, c.observed]) : null,
      counts: input ? input.counts : null,
    },
    gate,
    real_process: {
      exit_code: child.status,
      stdout: child.stdout ? child.stdout.slice(0, 400) : null,
      stderr: child.stderr ? child.stderr.slice(0, 400) : null,
      zero: processZero,
      agrees_with_gate: gateAgreement,
    },
    expected: {
      production_gate_pass: wantPass,
      exit_code_nonzero: wantNonzero,
      exit_status: wantStatus,
    },
    status: ok ? 'PASS' : 'FAIL',
  });
}

const pass = cases.filter((c) => c.status === 'PASS').length;
const fail = cases.length - pass;
const output = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-07',
  purpose: 'fail-closed production-gate tests (function + real process exit) for independent_section_measure.mjs',
  gate_source: 'scripts/independent_measure_gate.mjs',
  source_note: 'all inputs are in-memory objects; formal GLB and FIX-06 evidence are not read or modified',
  exit_code_method: 'spawnSync(self, --emit-exit=<case>) re-runs the SAME gate and process.exit(gate.exit_code); parent asserts the real OS exit status',
  summary: { total: cases.length, pass, fail, function_layer: cases.length, process_layer: cases.length },
  cases,
};
fs.writeFileSync(OUT, JSON.stringify(output, null, 2));
console.log('FIX-07 INDEPENDENT MEASURE GATE TESTS (function + real process exit)');
for (const c of cases) {
  console.log(c.id + ' | result=' + c.status +
    ' | gate_pass=' + c.gate.production_gate_pass +
    ' gate_exit=' + c.gate.exit_code +
    ' PROCESS_EXIT=' + c.real_process.exit_code +
    ' exit_status=' + c.gate.exit_status +
    ' | ' + c.description);
}
console.log('RESULT pass=' + pass + ' fail=' + fail + ' total=' + cases.length);
process.exit(fail ? 1 : 0);
