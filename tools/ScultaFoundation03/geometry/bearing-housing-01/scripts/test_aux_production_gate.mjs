#!/usr/bin/env node
// FIX-05 production fail-closed tests. In-memory simulated inputs only.
// Does not read or modify the formal GLB, benchmark JSON or evidence files.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateProductionGate, finalizeProductionResult } from './aux_production_gate.mjs';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_JSON = path.join(TASK, 'evidence/aux_production_gate_tests.json');
const OUT_LOG = path.join(TASK, 'evidence/aux_production_gate_tests_run.txt');

const observedChecks = () => [
  { id: 'G5', status: 'OBSERVED', observed: 70.017 },
  { id: 'G6', status: 'OBSERVED', observed: 47.962 },
  { id: 'G8', status: 'OBSERVED', observed: 50.000 },
];
const deviation = () => ({
  concept: 'simulated model geometric deviation',
  primary: {
    source: 'simulated normal-line LS',
    measured_y_mm: 47.962,
    deviation_mm: -0.038,
    stage_a_tolerance_mm: 0.5,
    status: 'OBSERVED',
  },
  cross_check: { status: 'NOT_TESTED' },
});
const gates = () => ({
  benchmarkGatePass: true,
  algorithmPrecisionPass: true,
  fitStabilityPass: true,
});

const cases = [];
const add = (id, description, run) => cases.push({ id, description, run });

add('P01.full_valid', 'complete measurement + all gates pass -> exit 0', () => {
  const f = finalizeProductionResult({ checks: observedChecks(), modelGeometricDeviation: deviation(), ...gates() });
  return {
    ok: f.productionGate.pass === true && f.productionGate.exit_code === 0 &&
      f.overall === 'OBSERVED' && f.modelGeometricDeviation.primary.status === 'OBSERVED',
    actual: 'pass=' + f.productionGate.pass + ' exit=' + f.productionGate.exit_code + ' overall=' + f.overall +
      ' primary=' + f.modelGeometricDeviation.primary.status,
  };
});
add('P02.benchmark_missing', 'benchmark file missing simulated as gate failure -> non-zero', () => {
  const g = { ...gates(), benchmarkGatePass: false, algorithmPrecisionPass: false };
  const f = finalizeProductionResult({ checks: observedChecks(), modelGeometricDeviation: deviation(), ...g });
  return {
    ok: f.productionGate.exit_code !== 0 && f.productionGate.reasons.includes('benchmark_gate_failed'),
    actual: 'exit=' + f.productionGate.exit_code + ' reasons=' + f.productionGate.reasons.join(','),
  };
});
add('P03.benchmark_unparsable', 'benchmark JSON unparsable simulated as gate failure -> non-zero', () => {
  const g = { ...gates(), benchmarkGatePass: false, algorithmPrecisionPass: false };
  const f = finalizeProductionResult({ checks: observedChecks(), modelGeometricDeviation: deviation(), ...g });
  return {
    ok: f.productionGate.exit_code !== 0 && f.checks.find((c) => c.id === 'G6').status === 'NOT_TESTED',
    actual: 'exit=' + f.productionGate.exit_code + ' G6=' + f.checks.find((c) => c.id === 'G6').status,
  };
});
add('P04.benchmark_gate_failed', 'benchmark gate failed -> non-zero', () => {
  const f = finalizeProductionResult({
    checks: observedChecks(), modelGeometricDeviation: deviation(), ...gates(), benchmarkGatePass: false,
  });
  return {
    ok: f.productionGate.exit_code !== 0 && f.productionGate.reasons.includes('benchmark_gate_failed'),
    actual: 'exit=' + f.productionGate.exit_code + ' reasons=' + f.productionGate.reasons.join(','),
  };
});
add('P05.fit_stability_failed', 'fit stability failed -> non-zero', () => {
  const f = finalizeProductionResult({
    checks: observedChecks(), modelGeometricDeviation: deviation(), ...gates(), fitStabilityPass: false,
  });
  return {
    ok: f.productionGate.exit_code !== 0 && f.productionGate.reasons.includes('fit_stability_failed'),
    actual: 'exit=' + f.productionGate.exit_code + ' reasons=' + f.productionGate.reasons.join(','),
  };
});
add('P06.g6_deviation_sync_downgrade', 'G6 downgraded -> deviation primary NOT_TESTED', () => {
  const f = finalizeProductionResult({
    checks: observedChecks(), modelGeometricDeviation: deviation(), ...gates(), algorithmPrecisionPass: false,
  });
  const g6 = f.checks.find((c) => c.id === 'G6');
  const primary = f.modelGeometricDeviation.primary;
  return {
    ok: g6.status === 'NOT_TESTED' && primary.status === 'NOT_TESTED' &&
      primary.measurement_role === 'diagnostic_only',
    actual: 'G6=' + g6.status + ' primary=' + primary.status + ' role=' + primary.measurement_role,
  };
});
add('P07.g6_deviation_sync_observed', 'G6 observed -> deviation primary OBSERVED', () => {
  const f = finalizeProductionResult({ checks: observedChecks(), modelGeometricDeviation: deviation(), ...gates() });
  const g6 = f.checks.find((c) => c.id === 'G6');
  const primary = f.modelGeometricDeviation.primary;
  return {
    ok: g6.status === 'OBSERVED' && primary.status === 'OBSERVED' &&
      primary.measurement_role === 'validated_measurement',
    actual: 'G6=' + g6.status + ' primary=' + primary.status + ' role=' + primary.measurement_role,
  };
});
add('P08.g5_g8_preserved', 'G6 downgraded while G5/G8 stay unchanged', () => {
  const original = observedChecks();
  const f = finalizeProductionResult({
    checks: original, modelGeometricDeviation: deviation(), ...gates(), benchmarkGatePass: false,
  });
  const before = Object.fromEntries(original.map((c) => [c.id, c]));
  const after = Object.fromEntries(f.checks.map((c) => [c.id, c]));
  return {
    ok: after.G5.status === before.G5.status && after.G5.observed === before.G5.observed &&
      after.G8.status === before.G8.status && after.G8.observed === before.G8.observed,
    actual: 'G5=' + after.G5.status + '/' + after.G5.observed + ' G8=' + after.G8.status + '/' + after.G8.observed,
  };
});
add('P09.overall_not_tested', 'overall=NOT_TESTED -> non-zero even with gates true', () => {
  const g = evaluateProductionGate({ overall: 'NOT_TESTED', checks: observedChecks(), ...gates() });
  return {
    ok: g.exit_code !== 0 && g.reasons.includes('overall_not_observed'),
    actual: 'exit=' + g.exit_code + ' reasons=' + g.reasons.join(','),
  };
});
add('P10.overall_fail', 'overall=FAIL -> non-zero even with gates true', () => {
  const g = evaluateProductionGate({ overall: 'FAIL', checks: observedChecks(), ...gates() });
  return {
    ok: g.exit_code !== 0 && g.reasons.includes('overall_not_observed'),
    actual: 'exit=' + g.exit_code + ' reasons=' + g.reasons.join(','),
  };
});
add('P11.algorithm_precision_failed', 'algorithm precision failed -> non-zero', () => {
  const f = finalizeProductionResult({
    checks: observedChecks(), modelGeometricDeviation: deviation(), ...gates(), algorithmPrecisionPass: false,
  });
  return {
    ok: f.productionGate.exit_code !== 0 && f.productionGate.reasons.includes('algorithm_precision_failed'),
    actual: 'exit=' + f.productionGate.exit_code + ' reasons=' + f.productionGate.reasons.join(','),
  };
});
add('P12.g6_fail_status', 'G6 status FAIL with gates true -> non-zero', () => {
  const checks = observedChecks().map((c) => c.id === 'G6' ? { ...c, status: 'FAIL' } : c);
  const f = finalizeProductionResult({ checks, modelGeometricDeviation: deviation(), ...gates() });
  return {
    ok: f.productionGate.exit_code !== 0 && f.overall === 'FAIL',
    actual: 'exit=' + f.productionGate.exit_code + ' overall=' + f.overall,
  };
});
add('P13.missing_g8', 'missing G8 check -> non-zero', () => {
  const checks = observedChecks().filter((c) => c.id !== 'G8');
  const f = finalizeProductionResult({ checks, modelGeometricDeviation: deviation(), ...gates() });
  return {
    ok: f.productionGate.exit_code !== 0 && f.productionGate.reasons.includes('required_checks_not_all_observed'),
    actual: 'exit=' + f.productionGate.exit_code + ' reasons=' + f.productionGate.reasons.join(','),
  };
});

const results = [];
let pass = 0, fail = 0;
for (const item of cases) {
  const r = item.run();
  const ok = r.ok === true;
  if (ok) pass++; else fail++;
  results.push({ id: item.id, description: item.description, expected: 'non-zero unless stated otherwise', ok, actual: r.actual });
}

const report = {
  task: 'TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01-FIX-05',
  purpose: 'production fail-closed gate tests; in-memory simulated inputs only',
  source: 'scripts/aux_production_gate.mjs',
  summary: { total: cases.length, pass, fail },
  results,
  note: 'No formal GLB, benchmark JSON or evidence file was read or modified by this test.',
};
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
const lines = [
  'FIX-05 PRODUCTION GATE TESTS (in-memory only)',
  '--- CASES ---',
  ...results.map((r) => [r.id, 'result=' + (r.ok ? 'PASS' : 'FAIL'), r.actual, r.description].join(' | ')),
  'RESULT pass=' + pass + ' fail=' + fail + ' total=' + cases.length,
];
fs.writeFileSync(OUT_LOG, lines.join('\n') + '\n');
console.log(lines.join('\n'));
process.exit(fail ? 1 : 0);
